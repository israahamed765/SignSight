# إصلاح تشغيل Strapi (مشاكل node_modules / SWC على OneDrive)
$ErrorActionPreference = "Continue"
Set-Location $PSScriptRoot

Write-Host "Stopping Node processes that may lock Strapi files..." -ForegroundColor Yellow
Get-Process node -ErrorAction SilentlyContinue | Where-Object {
    $_.Path -like "*SignSight*"
} | Stop-Process -Force -ErrorAction SilentlyContinue

Start-Sleep -Seconds 2

$backend = Join-Path $PSScriptRoot "SignSightbackend"
Set-Location $backend

if (Test-Path "node_modules\@swc") {
    Write-Host "Removing corrupted @swc folder..." -ForegroundColor Cyan
    Remove-Item -Recurse -Force "node_modules\@swc" -ErrorAction SilentlyContinue
}

Write-Host "Installing backend dependencies..." -ForegroundColor Cyan
npm install
if ($LASTEXITCODE -ne 0) {
    Write-Host "npm install failed. Try moving the project outside OneDrive." -ForegroundColor Red
    exit 1
}

Write-Host "Rebuilding native modules..." -ForegroundColor Cyan
npm rebuild @swc/core @swc/core-win32-x64-msvc

Write-Host "Testing SWC..." -ForegroundColor Cyan
node -e "try { require('@swc/core'); console.log('SWC OK'); process.exit(0); } catch(e) { console.error('SWC FAIL:', e.message); process.exit(1); }"
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "SWC still broken. Recommended fixes:" -ForegroundColor Red
    Write-Host "  1. Pause OneDrive sync, then run this script again"
    Write-Host "  2. Or move SignSight folder to C:\dev\SignSight (outside OneDrive)"
    Write-Host "  3. Exclude SignSightbackend\node_modules from OneDrive backup"
    exit 1
}

Write-Host "Strapi backend is ready. Run: npm run dev" -ForegroundColor Green
