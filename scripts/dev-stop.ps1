[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$monitorPidPath = Join-Path $repoRoot 'output\runtime\tunnel-monitor.pid'
if (Test-Path -LiteralPath $monitorPidPath) {
    $monitorProcessId = [int](Get-Content -LiteralPath $monitorPidPath)
    $monitor = Get-CimInstance Win32_Process -Filter "ProcessId=$monitorProcessId" -ErrorAction SilentlyContinue
    if ($monitor) {
        $isExpected = $monitor.Name -ieq 'powershell.exe' -and $monitor.CommandLine -match 'dev-tunnel\.ps1'
        if (-not $isExpected) {
            throw "Refusing to stop unexpected process stored in tunnel-monitor.pid (PID $monitorProcessId)."
        }
        Stop-Process -Id $monitorProcessId -Force
        Write-Host "Stopped SSH tunnel monitor (PID $monitorProcessId)."
    }
    Remove-Item -LiteralPath $monitorPidPath -Force
}

function Get-ListeningProcessIds {
    param([Parameter(Mandatory)][int]$Port)

    $pattern = '^\s*TCP\s+\S+:' + $Port + '\s+\S+\s+LISTENING\s+(?<pid>\d+)\s*$'
    return @(netstat -ano -p tcp | ForEach-Object {
        if ($_ -match $pattern) { [int]$matches['pid'] }
    } | Select-Object -Unique)
}

$targets = @(
    @{ Port = 3100; Names = @('node'); Label = 'Frontend' },
    @{ Port = 8080; Names = @('java'); Label = 'Backend' },
    @{ Port = 15432; Names = @('ssh'); Label = 'SSH tunnel' },
    @{ Port = 16379; Names = @('ssh'); Label = 'SSH tunnel' }
)

$stopped = [System.Collections.Generic.HashSet[int]]::new()
foreach ($target in $targets) {
    foreach ($processId in Get-ListeningProcessIds -Port $target.Port) {
        if ($stopped.Contains($processId)) { continue }
        $process = Get-Process -Id $processId -ErrorAction SilentlyContinue
        if (-not $process) { continue }
        if ($target.Names -notcontains $process.ProcessName.ToLowerInvariant()) {
            throw "Refusing to stop unexpected process '$($process.ProcessName)' on port $($target.Port)."
        }
        Stop-Process -Id $processId -Force
        $null = $stopped.Add($processId)
        Write-Host "Stopped $($target.Label) (PID $processId)."
    }
}

Write-Host 'Nexa local services are stopped.'
