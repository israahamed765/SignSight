# SignSight — رابط عام مجاني (Cloudflare Tunnel)
# 1) شغّلي المشروع: .\start.ps1   أو   npm run dev
# 2) شغّلي هذا الملف: .\deploy\demo-tunnel.ps1
# الرابط يظهر هنا في التيرمينال + يُحفظ في deploy\PUBLIC-LINK.txt

$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
$LinkFile = Join-Path $Root "deploy\PUBLIC-LINK.txt"
$EnvFile = Join-Path $Root "SignSightfront-main\.env.local"

function Test-PortOpen([int]$Port) {
    try {
        $c = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
        return $null -ne $c
    } catch {
        return $false
    }
}

function Find-Cloudflared {
    $cmd = Get-Command cloudflared -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    foreach ($p in @(
        "${env:ProgramFiles}\cloudflared\cloudflared.exe",
        "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe"
    )) {
        if (Test-Path $p) { return $p }
    }
    return $null
}

function Set-EnvVar([string]$Key, [string]$Value) {
    $lines = @()
    if (Test-Path $EnvFile) {
        $lines = Get-Content $EnvFile -ErrorAction SilentlyContinue
        if (-not $lines) { $lines = @() }
    }
    $found = $false
    $out = foreach ($line in $lines) {
        if ($line -match "^$([regex]::Escape($Key))=") {
            $found = $true
            "$Key=$Value"
        } else {
            $line
        }
    }
    if (-not $found) { $out = @($out) + "$Key=$Value" }
    Set-Content -Path $EnvFile -Value $out -Encoding UTF8
}

function Show-PublicLink([string]$Url) {
    Write-Host ""
    Write-Host "============================================================" -ForegroundColor Green
    Write-Host "  انسخي هذا الرابط من التيرمينال (رابطك العام):" -ForegroundColor Green
    Write-Host ""
    Write-Host "  $Url" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "  تم حفظه أيضاً في: deploy\PUBLIC-LINK.txt" -ForegroundColor Cyan
    Write-Host "  اتركِ هذه النافذة مفتوحة أثناء العرض." -ForegroundColor Yellow
    Write-Host "  بعد ذلك أعيدي تشغيل: npm run dev" -ForegroundColor Cyan
    Write-Host "============================================================" -ForegroundColor Green
    Write-Host ""

    @"
SignSight - رابط العرض العام
============================
الرابط (انسخي من هنا أو من التيرمينال):

$Url

نفس الجهاز:
http://localhost:3000

ملاحظات:
- الرابط يتغيّر في كل تشغيل جديد للنفق.
- لا تسكّري نافذة demo-tunnel أثناء العرض.
- بعد ظهور الرابط: أعيدي تشغيل npm run dev مرة واحدة.
"@ | Set-Content -Path $LinkFile -Encoding UTF8
}

Write-Host ""
Write-Host "=== SignSight — رابط عام من التيرمينال ===" -ForegroundColor Cyan
Write-Host ""

if (-not (Test-PortOpen 3000)) {
    Write-Host "الواجهة غير شغّالة على المنفذ 3000." -ForegroundColor Yellow
    Write-Host "شغّلي أولاً: .\start.ps1   أو   npm run dev" -ForegroundColor Yellow
    Write-Host ""
    $start = Read-Host "تشغيل start.ps1 الآن؟ (y/n)"
    if ($start -eq "y" -or $start -eq "Y") {
        Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root'; .\start.ps1"
        Write-Host "انتظار 45 ثانية..." -ForegroundColor Cyan
        Start-Sleep -Seconds 45
    } else {
        exit 1
    }
}

$cloudflaredPath = Find-Cloudflared
if (-not $cloudflaredPath) {
    Write-Host "cloudflared غير موجود — جاري التثبيت..." -ForegroundColor Yellow
    $winget = Get-Command winget -ErrorAction SilentlyContinue
    if ($winget) {
        winget install --id Cloudflare.cloudflared -e --accept-package-agreements --accept-source-agreements
        $cloudflaredPath = Find-Cloudflared
    }
}

if (-not $cloudflaredPath) {
    Write-Host "ثبّتي cloudflared من:" -ForegroundColor Red
    Write-Host "https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/" -ForegroundColor White
    exit 1
}

Write-Host "جاري فتح النفق... انتظري حتى يظهر الرابط الأصفر بالأسفل." -ForegroundColor Green
Write-Host "للإيقاف: Ctrl+C" -ForegroundColor Gray
Write-Host ""

$announced = $false
$urlPattern = 'https://[a-z0-9-]+\.trycloudflare\.com'

$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $cloudflaredPath
$psi.Arguments = "tunnel --url http://localhost:3000"
$psi.UseShellExecute = $false
$psi.RedirectStandardOutput = $true
$psi.RedirectStandardError = $true
$psi.CreateNoWindow = $true
$psi.WorkingDirectory = $Root

$proc = New-Object System.Diagnostics.Process
$proc.StartInfo = $psi

$handler = {
    param($sender, $e)
    if (-not $e.Data) { return }
    Write-Host $e.Data
    if ($script:announced) { return }
    if ($e.Data -match $script:urlPattern) {
        $script:announced = $true
        $url = $Matches[0]
        Set-EnvVar "NEXT_PUBLIC_STRAPI_API_URL" "$url/proxy-strapi"
        Set-EnvVar "NEXT_PUBLIC_FASTAPI_URL" "$url/proxy-fastapi"
        Show-PublicLink $url
    }
}

$proc.add_OutputDataReceived($handler)
$proc.add_ErrorDataReceived($handler)
[void]$proc.Start()
$proc.BeginOutputReadLine()
$proc.BeginErrorReadLine()
$proc.WaitForExit()
