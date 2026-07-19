[CmdletBinding()]
param(
    [string]$SshHost = 'sub',
    [int]$RetryDelaySeconds = 2
)

$ErrorActionPreference = 'Continue'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$runtimeDir = Join-Path $repoRoot 'output\runtime'
$logPath = Join-Path $runtimeDir 'tunnel.log'
New-Item -ItemType Directory -Force -Path $runtimeDir | Out-Null

$ssh = (Get-Command ssh.exe -ErrorAction Stop).Source
$sshArgs = @(
    '-N',
    '-T',
    '-o', 'BatchMode=yes',
    '-o', 'ExitOnForwardFailure=yes',
    '-o', 'ConnectTimeout=10',
    '-o', 'ConnectionAttempts=1',
    '-o', 'ServerAliveInterval=10',
    '-o', 'ServerAliveCountMax=2',
    '-o', 'TCPKeepAlive=yes',
    '-L', '15432:127.0.0.1:15432',
    '-L', '16379:127.0.0.1:16379',
    $SshHost
)

while ($true) {
    $startedAt = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    Add-Content -LiteralPath $logPath -Value "$startedAt connecting to SSH host $SshHost"
    & $ssh @sshArgs 1>> $logPath 2>> $logPath
    $exitCode = $LASTEXITCODE
    $endedAt = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    Add-Content -LiteralPath $logPath -Value "$endedAt SSH tunnel exited with code $exitCode; retrying"
    Start-Sleep -Seconds $RetryDelaySeconds
}
