# تشغيل كل خدمات SignSight من تيرمينال واحد

Set-Location $PSScriptRoot

function Stop-Port {
    param([int]$Port)
    Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty OwningProcess -Unique |
        ForEach-Object {
            if ($_ -and $_ -ne 0) {
                Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue
            }
        }
}

Write-Host "Stopping old dev servers (ports 3000, 1337, 8000)..." -ForegroundColor Yellow
foreach ($port in 3000, 1337, 8000) { Stop-Port $port }
Start-Sleep -Seconds 1

$nextCache = "SignSightfront-main\.next"
if (Test-Path $nextCache) {
    Write-Host "Clearing Next.js cache (.next) to prevent 404..." -ForegroundColor Cyan
    Remove-Item -Recurse -Force $nextCache -ErrorAction SilentlyContinue
}

if (-not (Test-Path "node_modules")) {
    Write-Host "Installing root dependencies..." -ForegroundColor Cyan
    npm install
}

if (-not (Test-Path "SignSightbackend\node_modules")) {
    Write-Host "Installing Strapi backend dependencies..." -ForegroundColor Cyan
    npm install --prefix SignSightbackend
}

if (-not (Test-Path "SignSightfront-main\node_modules")) {
    Write-Host "Installing frontend dependencies..." -ForegroundColor Cyan
    npm install --prefix SignSightfront-main
}

# Allow LAN access (same Wi-Fi) on ports 3000, 1337, 8000
foreach ($port in 3000, 1337, 8000) {
    $ruleName = "SignSight Port $port"
    if (-not (Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue)) {
        New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -LocalPort $port -Protocol TCP -Action Allow -ErrorAction SilentlyContinue | Out-Null
    }
}

$lanIp = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object {
    $_.IPAddress -notlike '127.*' -and $_.PrefixOrigin -ne 'WellKnown'
} | Select-Object -First 1 -ExpandProperty IPAddress)

Write-Host "Starting SignSight (frontend, strapi, fastapi)..." -ForegroundColor Green
Write-Host "Local:  http://localhost:3000" -ForegroundColor Green
if ($lanIp) {
    Write-Host "LAN:    http://${lanIp}:3000  (same Wi-Fi only)" -ForegroundColor Cyan
}
npm run dev

