# SignSight — رابط عام مجاني (واجهة + باك إند + AI)
# يشغّل: .\deploy\demo-public.ps1

$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root

$LogDir = Join-Path $Root "deploy\.tunnel-logs"
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

function Stop-Port([int]$Port) {
    Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty OwningProcess -Unique |
        ForEach-Object { if ($_ -and $_ -ne 0) { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue } }
}

function Wait-Port([int]$Port, [int]$Seconds = 120) {
    for ($i = 0; $i -lt $Seconds; $i++) {
        $open = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
        if ($open) { return $true }
        Start-Sleep -Seconds 1
    }
    return $false
}

function Get-TunnelUrl([string]$LogFile, [int]$TimeoutSec = 90) {
    for ($i = 0; $i -lt $TimeoutSec; $i++) {
        if (Test-Path $LogFile) {
            $text = Get-Content $LogFile -Raw -ErrorAction SilentlyContinue
            if ($text -match "(https://[a-z0-9-]+\.trycloudflare\.com)") {
                return $Matches[1]
            }
        }
        Start-Sleep -Seconds 1
    }
    return $null
}

Write-Host "=== SignSight — نشر مجاني للعرض ===" -ForegroundColor Cyan

# cloudflared
if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) {
    Write-Host "Installing cloudflared..." -ForegroundColor Yellow
    winget install --id Cloudflare.cloudflared -e --accept-package-agreements --accept-source-agreements
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
}

if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) {
    Write-Host "cloudflared not found. Install from https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/" -ForegroundColor Red
    exit 1
}

Write-Host "Stopping old servers..." -ForegroundColor Yellow
foreach ($p in 3000, 1337, 8000) { Stop-Port $p }
Start-Sleep -Seconds 2

$nextCache = Join-Path $Root "SignSightfront-main\.next"
if (Test-Path $nextCache) { Remove-Item -Recurse -Force $nextCache }

# Start tunnels first (placeholders) — we'll restart frontend after we know URLs
Write-Host "Starting Cloudflare tunnels..." -ForegroundColor Yellow
$feLog = Join-Path $LogDir "frontend.log"
$aiLog = Join-Path $LogDir "fastapi.log"
Remove-Item $feLog, $aiLog -ErrorAction SilentlyContinue

# FastAPI tunnel on 8000
Start-Process -FilePath "cloudflared" -ArgumentList "tunnel","--url","http://localhost:8000" `
    -RedirectStandardError $aiLog -RedirectStandardOutput $aiLog -WindowStyle Hidden

if (-not (Wait-Port 8000)) {
    Write-Host "Starting backend services..." -ForegroundColor Yellow
}

# Start all services with open CORS for demo
$env:CORS_ORIGINS = "*"
$env:ALLOWED_ORIGINS = "*"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root'; `$env:CORS_ORIGINS='*'; `$env:ALLOWED_ORIGINS='*'; npm run dev" -WindowStyle Normal

Write-Host "Waiting for services (up to 2 min)..." -ForegroundColor Yellow
if (-not (Wait-Port 1337 90)) { Write-Host "Strapi slow — continuing..." -ForegroundColor Yellow }
if (-not (Wait-Port 8000 90)) { Write-Host "FastAPI slow — continuing..." -ForegroundColor Yellow }
if (-not (Wait-Port 3000 120)) {
    Write-Host "Frontend failed to start on 3000" -ForegroundColor Red
    exit 1
}

$aiUrl = Get-TunnelUrl $aiLog 60
if (-not $aiUrl) {
    Write-Host "FastAPI tunnel failed — retrying..." -ForegroundColor Yellow
    Start-Process -FilePath "cloudflared" -ArgumentList "tunnel","--url","http://localhost:8000" `
        -RedirectStandardError $aiLog -RedirectStandardOutput $aiLog -WindowStyle Hidden
    $aiUrl = Get-TunnelUrl $aiLog 60
}

# Frontend tunnel on 3000
Start-Process -FilePath "cloudflared" -ArgumentList "tunnel","--url","http://localhost:3000" `
    -RedirectStandardError $feLog -RedirectStandardOutput $feLog -WindowStyle Hidden

$feUrl = Get-TunnelUrl $feLog 90
if (-not $feUrl) {
    Write-Host "Frontend tunnel failed" -ForegroundColor Red
    exit 1
}

# Write demo env for frontend (proxy Strapi through same origin)
$demoEnv = Join-Path $Root "SignSightfront-main\.env.demo"
@"
NEXT_PUBLIC_STRAPI_API_URL=$feUrl/proxy-strapi
NEXT_PUBLIC_FASTAPI_URL=$aiUrl
NEXT_PUBLIC_FASTAPI_WS_URL=$($aiUrl -replace '^https://','wss://')/ws/translate
"@ | Set-Content $demoEnv -Encoding UTF8

Write-Host "Restarting frontend with public URLs..." -ForegroundColor Yellow
Stop-Port 3000
Start-Sleep -Seconds 2

$feProc = Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "cd '$Root\SignSightfront-main'; " +
    "`$env:NEXT_PUBLIC_STRAPI_API_URL='$feUrl/proxy-strapi'; " +
    "`$env:NEXT_PUBLIC_FASTAPI_URL='$aiUrl'; " +
    "`$env:NEXT_PUBLIC_FASTAPI_WS_URL='$($aiUrl -replace '^https://','wss://')/ws/translate'; " +
    "npm run dev"
) -PassThru -WindowStyle Normal

if (-not (Wait-Port 3000 90)) {
    Write-Host "Frontend restart failed" -ForegroundColor Red
    exit 1
}

# Refresh frontend tunnel after restart
Start-Sleep -Seconds 5
$feUrl2 = Get-TunnelUrl $feLog 30
if ($feUrl2) { $feUrl = $feUrl2 }

$outFile = Join-Path $Root "deploy\PUBLIC-LINK.txt"
@"
SignSight — رابط العرض المجاني
==============================
الموقع (أرسليه للجنة):
$feUrl

FastAPI (داخلي):
$aiUrl

تاريخ: $(Get-Date -Format "yyyy-MM-dd HH:mm")

ملاحظات:
- أبقي نوافذ PowerShell مفتوحة أثناء العرض
- أول فتح قد يأخذ 10-20 ثانية
- لإيقاف: أغلقي التيرمينالات وشغّلي start.ps1 للتطوير المحلي
"@ | Set-Content $outFile -Encoding UTF8

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  رابط الموقع للجنة:" -ForegroundColor Green
Write-Host "  $feUrl" -ForegroundColor White
Write-Host "========================================" -ForegroundColor Green
Write-Host "محفوظ في: deploy\PUBLIC-LINK.txt" -ForegroundColor Cyan
Write-Host ""
