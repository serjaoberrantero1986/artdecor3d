$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
if (!(Test-Path -LiteralPath 'package.json')) { throw 'Execute dentro do projeto ArtDecor3D.' }
if (!(Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker Desktop nao encontrado neste Windows. Instale e abra o Docker Desktop ou configure PostgreSQL local conforme o README.' }
$context = docker context show
if ($LASTEXITCODE -ne 0 -or ($context -notin @('desktop-linux','default'))) { throw 'Contexto Docker nao reconhecido como local. Nao execute em um servidor remoto.' }
if ($env:DOCKER_HOST -or $env:DOCKER_CONTEXT) { throw 'Variaveis DOCKER_HOST/DOCKER_CONTEXT definidas. Confira se o Docker e local.' }
$endpoint = docker context inspect $context --format '{{.Endpoints.docker.Host}}'
if ($LASTEXITCODE -ne 0 -or $endpoint -notlike 'npipe://*') { throw 'O endpoint Docker nao e um named pipe local do Windows.' }
$engine = docker info --format '{{.OSType}}'
if ($LASTEXITCODE -ne 0 -or $engine -ne 'linux') { throw 'Abra o Docker Desktop e use o modo Linux containers.' }
foreach ($name in @('DATABASE_URL','ADMIN_DATABASE_URL','POSTGRES_PASSWORD','DATABASE_APP_PASSWORD','APP_ORIGIN','ALLOW_REGISTRATION')) { if ([Environment]::GetEnvironmentVariable($name)) { throw "Variavel de ambiente $name ja definida. Abra um terminal limpo antes de configurar o banco." } }
$hasApp = Test-Path -LiteralPath '.env.local'
$hasAdmin = Test-Path -LiteralPath '.env.db-admin'
if ($hasApp -ne $hasAdmin) { throw 'Apenas um dos arquivos .env existe. Preserve-o e confira o README; nao gere senhas sobre um banco existente.' }
if (!$hasApp) {
  $owner = [Guid]::NewGuid().ToString('N') + [Guid]::NewGuid().ToString('N')
  $app = [Guid]::NewGuid().ToString('N') + [Guid]::NewGuid().ToString('N')
  @("APP_ORIGIN=http://localhost:3000", "ALLOW_REGISTRATION=true", "DATABASE_URL=postgresql://artdecor_app:${app}@127.0.0.1:55432/artdecor3d_dev") | Set-Content -LiteralPath '.env.local' -Encoding ascii
  @("POSTGRES_PASSWORD=$owner", "DATABASE_APP_PASSWORD=$app", "ADMIN_DATABASE_URL=postgresql://artdecor_owner:${owner}@127.0.0.1:55432/artdecor3d_dev") | Set-Content -LiteralPath '.env.db-admin' -Encoding ascii
  Write-Host 'Configuracao local criada. Nao compartilhe os arquivos .env.'
} else { Write-Host 'Configuracao local existente preservada.' }
docker compose --env-file .env.db-admin -p artdecor3d-dev -f deploy/compose.dev.yml up -d --wait
if ($LASTEXITCODE -ne 0) { throw 'Falha ao iniciar PostgreSQL local. Nao exclua volumes; envie apenas o erro, sem credenciais.' }
npm.cmd run db:migrate
if ($LASTEXITCODE -ne 0) { throw 'Migracao falhou. Nao prossiga; envie o erro sem credenciais.' }
Write-Host 'PostgreSQL de desenvolvimento pronto.'
