# Run from PowerShell: powershell -ExecutionPolicy Bypass -File .\START-DEMO.ps1
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$nodeMajor = node -p "process.versions.node.split('.')[0]"
if ($LASTEXITCODE -ne 0 -or $nodeMajor -ne '24') {
    throw 'This project requires Node.js 24. Install it and reopen PowerShell.'
}
if (-not (Test-Path 'server/.env')) {
    $secret = node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
    $pass = 'demo-' + (node -e "console.log(require('node:crypto').randomBytes(6).toString('hex'))")
    @(
        'PORT=4000'
        'HOST=127.0.0.1'
        'NODE_ENV=development'
        "JWT_SECRET=$secret"
        "ADMIN_PASSWORD=$pass"
        'DB_PATH=./data/marudheeswara.db'
    ) | Set-Content -Encoding ASCII 'server/.env'
    Write-Host "New local demo admin password: $pass" -ForegroundColor Yellow
} else {
    Write-Host 'Using existing server/.env and admin password.'
}
if (-not (Test-Path 'server/node_modules/express/package.json')) {
    npm --prefix server ci --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw 'Server install failed.' }
}
if (-not (Test-Path 'dist/index.html')) {
    if (-not (Test-Path 'node_modules/vite/package.json')) {
        npm ci --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw 'Frontend install failed.' }
    }
    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
}
npm run seed
if ($LASTEXITCODE -ne 0) { throw 'Database setup failed.' }
Write-Host 'Open http://localhost:4000 (site) or http://localhost:4000/admin (staff)' -ForegroundColor Cyan
Write-Host 'If you changed PORT in server/.env, use that port instead.'
npm start
