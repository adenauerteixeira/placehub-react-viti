$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$docker = (Get-Command docker.exe -ErrorAction SilentlyContinue).Source
if (-not $docker) { $docker = 'C:\Program Files\Docker\Docker\resources\bin\docker.exe' }
$name = 'placehub-billing-test-' + [guid]::NewGuid().ToString('N')
$id = $null
try {
  $id = (& $docker run -d --rm --pull never --network none --tmpfs /var/lib/postgresql/data -e POSTGRES_PASSWORD=local-test-only --name $name postgres:16-alpine).Trim()
  if ($LASTEXITCODE -ne 0 -or $id -notmatch '^[a-f0-9]{64}$') { throw 'Falha ao iniciar PostgreSQL descartável.' }
  $ready = $false
  for ($i = 0; $i -lt 40; $i++) {
    & $docker exec $id pg_isready -U postgres *> $null
    if ($LASTEXITCODE -eq 0) { $ready = $true; break }
    Start-Sleep -Seconds 1
  }
  if (-not $ready) { throw 'PostgreSQL não iniciou.' }
  $files = @('scripts/test-billing-postgres-bootstrap.sql', 'supabase/migrations/20261220130000_tenant_billing.sql', 'supabase/tests/tenant_billing.sql', 'supabase/migrations/20261220140000_billing_plan_details.sql', 'supabase/tests/billing_plan_details.sql', 'supabase/migrations/20261220150000_billing_delete_plan.sql', 'supabase/tests/billing_delete_plan.sql')
  foreach ($file in $files) {
    & $docker cp (Join-Path $root $file) "${id}:/tmp/billing-test.sql"
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao copiar SQL.' }
    & $docker exec $id psql -U postgres -v ON_ERROR_STOP=1 -f /tmp/billing-test.sql
    if ($LASTEXITCODE -ne 0) { throw "Falha em $file" }
  }
} finally {
  if ($id -match '^[a-f0-9]{64}$') { & $docker stop $id *> $null }
}
