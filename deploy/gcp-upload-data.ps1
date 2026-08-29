# SignSight — رفع الفيديوهات والبيانات إلى Google Cloud Storage
# الاستخدام بعد تفعيل الفوترة:
#   .\deploy\gcp-upload-data.ps1
#   .\deploy\gcp-upload-data.ps1 -ProjectId studio-3525239585-4ab75

param(
    [string]$ProjectId = "",
    [string]$Region = "us-central1",
    [string]$BucketName = ""
)

$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root

if (-not $ProjectId) {
    $ProjectId = (gcloud config get-value project 2>$null).Trim()
}
if (-not $ProjectId) {
    Write-Host "حدّدي مشروع GCP أولاً: gcloud config set project YOUR_PROJECT_ID" -ForegroundColor Red
    exit 1
}

if (-not $BucketName) {
    $safe = ($ProjectId -replace '[^a-z0-9-]', '-').ToLower()
    $BucketName = "signsight-data-$safe"
}

Write-Host "=== رفع بيانات SignSight إلى GCS ===" -ForegroundColor Cyan
Write-Host "Project: $ProjectId"
Write-Host "Bucket:  gs://$BucketName"

$billing = (gcloud billing projects describe $ProjectId --format="value(billingEnabled)" 2>$null)
if ($billing -ne "True") {
    Write-Host ""
    Write-Host "الفوترة غير مفعّلة على هذا المشروع — لا يمكن إنشاء Bucket." -ForegroundColor Red
    Write-Host "فعّليها من: https://console.cloud.google.com/billing?project=$ProjectId" -ForegroundColor Yellow
    exit 1
}

gcloud services enable storage.googleapis.com --project=$ProjectId | Out-Null

$exists = gcloud storage buckets describe "gs://$BucketName" --project=$ProjectId 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "إنشاء الـ Bucket..." -ForegroundColor Yellow
    gcloud storage buckets create "gs://$BucketName" `
        --project=$ProjectId `
        --location=$Region `
        --uniform-bucket-level-access
}

$UploadsDir = Join-Path $Root "SignSightbackend\public\uploads"
$DataDb = Join-Path $Root "SignSightbackend\data\data.db"
$DataJson = Join-Path $Root "SignSightbackend\data\data.json"
$GestureDb = Join-Path $Root "ai\gesture_db.json"
$AiDataset = Join-Path $Root "ai\ai_dataset"
$Stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$Prefix = "backups/$Stamp"

Write-Host "رفع الفيديوهات (uploads)..." -ForegroundColor Yellow
if (Test-Path $UploadsDir) {
    gcloud storage cp -r "$UploadsDir\*" "gs://$BucketName/$Prefix/uploads/" --project=$ProjectId
} else {
    Write-Host "لا يوجد مجلد uploads" -ForegroundColor DarkYellow
}

Write-Host "رفع قاعدة البيانات المحلية (نسخة احتياطية SQLite)..." -ForegroundColor Yellow
if (Test-Path $DataDb) {
    gcloud storage cp $DataDb "gs://$BucketName/$Prefix/db/data.db" --project=$ProjectId
}
if (Test-Path $DataJson) {
    gcloud storage cp $DataJson "gs://$BucketName/$Prefix/db/data.json" --project=$ProjectId
}

Write-Host "رفع gesture_db.json..." -ForegroundColor Yellow
if (Test-Path $GestureDb) {
    gcloud storage cp $GestureDb "gs://$BucketName/$Prefix/ai/gesture_db.json" --project=$ProjectId
    # نسخة "أحدث" ثابتة ليسهل ربط FastAPI لاحقاً
    gcloud storage cp $GestureDb "gs://$BucketName/latest/ai/gesture_db.json" --project=$ProjectId
}

if (Test-Path $AiDataset) {
    Write-Host "رفع ai_dataset..." -ForegroundColor Yellow
    gcloud storage cp -r "$AiDataset\*" "gs://$BucketName/$Prefix/ai/ai_dataset/" --project=$ProjectId
}

$manifest = Join-Path $env:TEMP "signsight-gcs-manifest-$Stamp.txt"
@"
SignSight GCS backup
====================
Project: $ProjectId
Bucket:  gs://$BucketName
Prefix:  $Prefix
When:    $Stamp

Videos:     gs://$BucketName/$Prefix/uploads/
SQLite DB:  gs://$BucketName/$Prefix/db/data.db
gesture_db: gs://$BucketName/latest/ai/gesture_db.json

بعد نشر Cloud Run:
1) أنشئي أدمن Strapi على السحابة
2) أعدي رفع/استيراد الفيديوهات أو انسخي uploads إلى خدمة التخزين المرتبطة بـ Strapi
3) gesture_db موجود أيضاً داخل صورة FastAPI من مجلد ai/ عند البناء
"@ | Set-Content -Path $manifest -Encoding UTF8

Copy-Item $manifest (Join-Path $Root "deploy\gcs-backup-$Stamp.txt") -Force

Write-Host ""
Write-Host "=== تم الرفع ===" -ForegroundColor Green
Write-Host "Bucket: gs://$BucketName/$Prefix/"
Write-Host "سجل النسخة: deploy\gcs-backup-$Stamp.txt"
Write-Host ""
Write-Host "ملاحظة: النشر على Cloud Run يستخدم PostgreSQL جديدة — SQLite المحلي نسخة احتياطية فقط." -ForegroundColor Yellow
Write-Host "الفيديوهات في GCS كنسخة آمنة؛ لإظهارها في الموقع أعيدي رفعها من صفحة التدريب أو اربطي Strapi بـ GCS لاحقاً." -ForegroundColor Yellow
