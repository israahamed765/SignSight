# SignSight — رفع الكود فقط على GitHub (بدون Word/PPT/PDF/صور توثيق)
$ErrorActionPreference = "Stop"
Set-Location "C:\Projects\SignSight"

Write-Host "==> GitHub auth (إذا طلب كود، افتحي الرابط وأدخلي الكود)" -ForegroundColor Cyan
gh auth status 2>$null
if ($LASTEXITCODE -ne 0) { gh auth login -h github.com -p https -w }

Write-Host "==> إعداد commit نظيف (كود فقط)..." -ForegroundColor Cyan
git checkout --orphan github-push 2>$null
git rm -rf --cached . 2>$null
git add -A

$docs = git diff --cached --name-only | Select-String '\.(docx|pptx|pdf)$'
if ($docs) {
  Write-Host "تحذير: ما زالت ملفات توثيق في الـ staging — أزيلها..." -ForegroundColor Yellow
  git diff --cached --name-only | Select-String '\.(docx|pptx|pdf)$' | ForEach-Object { git rm --cached $_.Line }
  git add -A
}

git commit -m "SignSight source code (frontend, backend, AI) — no local docs binaries."
git branch -D main 2>$null
git branch -m main

Write-Host "==> إعدادات رفع الشبكة..." -ForegroundColor Cyan
git config http.postBuffer 524288000
git config http.version HTTP/1.1
git config http.lowSpeedLimit 0
git config http.lowSpeedTime 999999

if (-not (git remote get-url origin 2>$null)) {
  git remote add origin "https://github.com/israahamed765/SignSight.git"
}

Write-Host "==> رفع على GitHub..." -ForegroundColor Cyan
git push -u origin main

if ($LASTEXITCODE -eq 0) {
  Write-Host "`nنجح الرفع: https://github.com/israahamed765/SignSight" -ForegroundColor Green
} else {
  Write-Host "`nفشل الرفع — جرّبي GitHub Desktop أو شبكة أخرى." -ForegroundColor Red
  exit 1
}
