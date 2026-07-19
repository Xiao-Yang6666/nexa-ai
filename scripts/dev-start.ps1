[CmdletBinding()]
param(
    [string]$SshHost = 'sub',
    [int]$TimeoutSeconds = 150,
    [switch]$SkipTunnel,
    [switch]$SkipInstall
)

$ErrorActionPreference = 'Stop'

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$BackendDir = Join-Path $RepoRoot 'backend'
$FrontendDir = Join-Path $RepoRoot 'frontend'
$RuntimeDir = Join-Path $RepoRoot 'output\runtime'
$BackendEnv = Join-Path $BackendDir '.env'

New-Item -ItemType Directory -Force -Path $RuntimeDir | Out-Null

function Test-LocalPort {
    param([Parameter(Mandatory)][int]$Port)

    $client = [System.Net.Sockets.TcpClient]::new()
    try {
        $task = $client.ConnectAsync('127.0.0.1', $Port)
        if (-not $task.Wait(500)) { return $false }
        return $client.Connected
    } catch {
        return $false
    } finally {
        $client.Dispose()
    }
}

function Wait-LocalPort {
    param(
        [Parameter(Mandatory)][int]$Port,
        [Parameter(Mandatory)][string]$Name,
        [Parameter(Mandatory)][int]$Timeout,
        [System.Diagnostics.Process]$Process,
        [string]$ErrorLog
    )

    $deadline = [DateTime]::UtcNow.AddSeconds($Timeout)
    while ([DateTime]::UtcNow -lt $deadline) {
        if (Test-LocalPort -Port $Port) { return }
        if ($Process -and $Process.HasExited) {
            $suffix = if ($ErrorLog) { " See $ErrorLog." } else { '' }
            throw "$Name exited before port $Port became ready.$suffix"
        }
        Start-Sleep -Milliseconds 500
    }
    throw "$Name did not become ready on port $Port within $Timeout seconds."
}

function Import-DotEnv {
    param([Parameter(Mandatory)][string]$Path)

    if (-not (Test-Path -LiteralPath $Path)) {
        throw "Missing $Path. Copy backend/.env.example to backend/.env and fill the secrets first."
    }

    foreach ($line in Get-Content -LiteralPath $Path -Encoding UTF8) {
        if ($line -notmatch '^\s*([A-Z][A-Z0-9_]*)=(.*)$') { continue }
        $name = $matches[1]
        $value = $matches[2].Trim()
        if ($value.Length -ge 2) {
            $quoted = ($value.StartsWith('"') -and $value.EndsWith('"')) -or
                ($value.StartsWith("'") -and $value.EndsWith("'"))
            if ($quoted) { $value = $value.Substring(1, $value.Length - 2) }
        }
        [Environment]::SetEnvironmentVariable($name, $value, 'Process')
    }
}

function Get-JavaMajorVersion {
    param([Parameter(Mandatory)][string]$JavaHome)

    $java = Join-Path $JavaHome 'bin\java.exe'
    if (-not (Test-Path -LiteralPath $java)) { return $null }
    $previousErrorAction = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        $versionOutput = (& $java -version 2>&1 | Select-Object -First 1) -join ''
    } finally {
        $ErrorActionPreference = $previousErrorAction
    }
    if ($versionOutput -match 'version "(?<major>\d+)') {
        return [int]$matches['major']
    }
    return $null
}

function Resolve-Java21Home {
    $candidates = [System.Collections.Generic.List[string]]::new()
    if ($env:NEXA_JAVA_HOME) { $candidates.Add($env:NEXA_JAVA_HOME) }
    if ($env:JAVA_HOME) { $candidates.Add($env:JAVA_HOME) }

    $userJdks = Join-Path $HOME '.jdks'
    if (Test-Path -LiteralPath $userJdks) {
        Get-ChildItem -LiteralPath $userJdks -Directory -Filter 'jdk-21*' -ErrorAction SilentlyContinue |
            Sort-Object Name -Descending |
            ForEach-Object { $candidates.Add($_.FullName) }
    }

    foreach ($candidate in $candidates | Select-Object -Unique) {
        if ((Get-JavaMajorVersion -JavaHome $candidate) -eq 21) { return $candidate }
    }

    throw 'JDK 21 was not found. Set NEXA_JAVA_HOME to a JDK 21 installation.'
}

if (-not $SkipTunnel) {
    $postgresReady = Test-LocalPort -Port 15432
    $redisReady = Test-LocalPort -Port 16379

    if ($postgresReady -xor $redisReady) {
        throw 'Only one SSH forwarding port is occupied. Run scripts/dev-stop.ps1, then retry.'
    }

    if (-not ($postgresReady -and $redisReady)) {
        $ssh = (Get-Command ssh.exe -ErrorAction Stop).Source
        & (Join-Path $PSScriptRoot 'dev-configure.ps1') -SshHost $SshHost
        Start-Sleep -Seconds 1

        $powershell = (Get-Command powershell.exe -ErrorAction Stop).Source
        $monitorScript = Join-Path $PSScriptRoot 'dev-tunnel.ps1'
        $monitorArgs = @(
            '-NoProfile',
            '-ExecutionPolicy', 'Bypass',
            '-File', "`"$monitorScript`"",
            '-SshHost', $SshHost
        )
        $monitor = Start-Process -FilePath $powershell -ArgumentList $monitorArgs -WindowStyle Hidden -PassThru
        Set-Content -LiteralPath (Join-Path $RuntimeDir 'tunnel-monitor.pid') -Value $monitor.Id -Encoding ASCII
        Wait-LocalPort -Port 15432 -Name 'PostgreSQL tunnel' -Timeout 45 -Process $monitor
        Wait-LocalPort -Port 16379 -Name 'Redis tunnel' -Timeout 45 -Process $monitor
    }
}

Import-DotEnv -Path $BackendEnv
$javaHome = Resolve-Java21Home
$env:JAVA_HOME = $javaHome
$env:Path = "$(Join-Path $javaHome 'bin');$env:Path"

if (-not (Test-LocalPort -Port 8080)) {
    $maven = (Get-Command mvn.cmd -ErrorAction Stop).Source
    $backendOut = Join-Path $RuntimeDir 'backend.stdout.log'
    $backendErr = Join-Path $RuntimeDir 'backend.stderr.log'
    $backend = Start-Process -FilePath $maven `
        -ArgumentList @('spring-boot:run') `
        -WorkingDirectory $BackendDir `
        -WindowStyle Hidden `
        -RedirectStandardOutput $backendOut `
        -RedirectStandardError $backendErr `
        -PassThru
    Set-Content -LiteralPath (Join-Path $RuntimeDir 'backend.pid') -Value $backend.Id -Encoding ASCII
    Wait-LocalPort -Port 8080 -Name 'Backend' -Timeout $TimeoutSeconds -Process $backend -ErrorLog $backendOut
}

if (-not (Test-Path -LiteralPath (Join-Path $FrontendDir 'node_modules')) -and -not $SkipInstall) {
    Push-Location $FrontendDir
    try { & npm.cmd install } finally { Pop-Location }
    if ($LASTEXITCODE -ne 0) { throw 'npm install failed.' }
}

if (-not (Test-LocalPort -Port 3100)) {
    $npm = (Get-Command npm.cmd -ErrorAction Stop).Source
    $frontendOut = Join-Path $RuntimeDir 'frontend.stdout.log'
    $frontendErr = Join-Path $RuntimeDir 'frontend.stderr.log'
    $frontend = Start-Process -FilePath $npm `
        -ArgumentList @('run', 'dev') `
        -WorkingDirectory $FrontendDir `
        -WindowStyle Hidden `
        -RedirectStandardOutput $frontendOut `
        -RedirectStandardError $frontendErr `
        -PassThru
    Set-Content -LiteralPath (Join-Path $RuntimeDir 'frontend.pid') -Value $frontend.Id -Encoding ASCII
    Wait-LocalPort -Port 3100 -Name 'Frontend' -Timeout 60 -Process $frontend -ErrorLog $frontendErr
}

$status = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:8080/api/status' -TimeoutSec 15
if ($status.StatusCode -ne 200) { throw "Backend status check returned $($status.StatusCode)." }

Write-Host 'Nexa local services are ready:'
Write-Host '  Frontend:   http://localhost:3100'
Write-Host '  Backend:    http://localhost:8080'
Write-Host '  PostgreSQL: 127.0.0.1:15432'
Write-Host '  Redis:      127.0.0.1:16379'
Write-Host "  Logs:       $RuntimeDir"
