[CmdletBinding()]
param(
    [string]$SshHost = 'sub',
    [int]$TimeoutSeconds = 150,
    [switch]$SkipInstall
)

$ErrorActionPreference = 'Stop'

& (Join-Path $PSScriptRoot 'dev-stop.ps1')
Start-Sleep -Seconds 1
& (Join-Path $PSScriptRoot 'dev-start.ps1') `
    -SshHost $SshHost `
    -TimeoutSeconds $TimeoutSeconds `
    -SkipInstall:$SkipInstall
