[CmdletBinding()]
param(
    [string]$SshHost = 'sub'
)

$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$envPath = Join-Path $repoRoot 'backend\.env'
if (-not (Test-Path -LiteralPath $envPath)) {
    Copy-Item -LiteralPath (Join-Path $repoRoot 'backend\.env.example') -Destination $envPath
}

$ssh = (Get-Command ssh.exe -ErrorAction Stop).Source
$remoteCommand = "docker start nexa-test-postgres nexa-test-redis >/dev/null 2>&1 || true; " +
    "docker inspect nexa-test-postgres --format '{{range .Config.Env}}{{println .}}{{end}}'"
$remoteLines = @(& $ssh $SshHost $remoteCommand)
if ($LASTEXITCODE -ne 0) { throw "Failed to inspect nexa-test-postgres through SSH host '$SshHost'." }

$postgres = @{}
foreach ($line in $remoteLines) {
    if ($line -match '^([^=]+)=(.*)$') { $postgres[$matches[1]] = $matches[2] }
}

foreach ($required in 'POSTGRES_USER', 'POSTGRES_PASSWORD', 'POSTGRES_DB') {
    if (-not $postgres.ContainsKey($required)) {
        throw "Remote PostgreSQL container is missing $required."
    }
}

$updates = [ordered]@{
    DB_URL = "jdbc:postgresql://127.0.0.1:15432/$($postgres.POSTGRES_DB)"
    DB_USERNAME = $postgres.POSTGRES_USER
    DB_PASSWORD = $postgres.POSTGRES_PASSWORD
    DB_CONNECTION_TIMEOUT_MS = '5000'
    REDIS_HOST = '127.0.0.1'
    REDIS_PORT = '16379'
    REDIS_PASSWORD = ''
    CACHE_TYPE = 'redis'
    ACCOUNT_STORE_TYPE = 'redis'
    APP_CORS_ALLOWED_ORIGINS = 'http://localhost:3100,http://127.0.0.1:3100'
    SERVER_PORT = '8080'
}

$seen = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
$result = [System.Collections.Generic.List[string]]::new()
foreach ($line in Get-Content -LiteralPath $envPath -Encoding UTF8) {
    if ($line -match '^\s*([A-Z][A-Z0-9_]*)=') {
        $name = $matches[1]
        if ($updates.Contains($name)) {
            $result.Add("$name=$($updates[$name])")
            $null = $seen.Add($name)
            continue
        }
    }
    $result.Add($line)
}

foreach ($entry in $updates.GetEnumerator()) {
    if (-not $seen.Contains($entry.Key)) { $result.Add("$($entry.Key)=$($entry.Value)") }
}

[IO.File]::WriteAllLines($envPath, $result, [Text.UTF8Encoding]::new($false))
Write-Host 'Updated backend/.env from remote test containers (credentials redacted).'
