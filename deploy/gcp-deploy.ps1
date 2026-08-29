# SignSight — نشر على Google Cloud Run
# يشغّل: .\deploy\gcp-deploy.ps1

param(
    [string]$ProjectId = "",
    [string]$Region = "us-central1"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root

if (-not $ProjectId) {
    $ProjectId = (gcloud config get-value project 2>$null).Trim()
}
if (-not $ProjectId) {
    Write-Host "حدّدي مشروع GCP: gcloud config set project YOUR_PROJECT_ID" -ForegroundColor Red
    exit 1
}

Write-Host "=== SignSight GCP Deploy ===" -ForegroundColor Cyan
Write-Host "Project: $ProjectId | Region: $Region"

function New-RandomSecret {
    return -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 40 | ForEach-Object { [char]$_ })
}

$AppKey1 = New-RandomSecret
$AppKey2 = New-RandomSecret
$AppKey3 = New-RandomSecret
$AppKey4 = New-RandomSecret
$JwtSecret = New-RandomSecret
$ApiTokenSalt = New-RandomSecret
$AdminJwt = New-RandomSecret
$TransferSalt = New-RandomSecret
$EncryptionKey = New-RandomSecret
$AiApiKey = New-RandomSecret
$StrapiInternal = New-RandomSecret
$DbPassword = New-RandomSecret
$SqlInstance = "signsight-db"
$DbName = "signsight"
$DbUser = "signsight"
$ArRepo = "signsight"
$Registry = "$Region-docker.pkg.dev/$ProjectId/$ArRepo"

Write-Host "Enabling Google Cloud APIs..." -ForegroundColor Yellow
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com sqladmin.googleapis.com --project=$ProjectId

Write-Host "Creating Artifact Registry..." -ForegroundColor Yellow
gcloud artifacts repositories describe $ArRepo --location=$Region --project=$ProjectId 2>$null
if ($LASTEXITCODE -ne 0) {
    gcloud artifacts repositories create $ArRepo --repository-format=docker --location=$Region --project=$ProjectId
}
gcloud auth configure-docker "$Region-docker.pkg.dev" --quiet

Write-Host "Creating Cloud SQL if missing (5-10 min first time)..." -ForegroundColor Yellow
gcloud sql instances describe $SqlInstance --project=$ProjectId 2>$null
if ($LASTEXITCODE -ne 0) {
    gcloud sql instances create $SqlInstance `
        --database-version=POSTGRES_15 `
        --tier=db-f1-micro `
        --region=$Region `
        --storage-size=10GB `
        --project=$ProjectId
}
gcloud sql databases describe $DbName --instance=$SqlInstance --project=$ProjectId 2>$null
if ($LASTEXITCODE -ne 0) {
    gcloud sql databases create $DbName --instance=$SqlInstance --project=$ProjectId
}
$existingUsers = gcloud sql users list --instance=$SqlInstance --project=$ProjectId --format="value(name)"
if ($existingUsers -notcontains $DbUser) {
    gcloud sql users create $DbUser --instance=$SqlInstance --password=$DbPassword --project=$ProjectId
} else {
    gcloud sql users set-password $DbUser --instance=$SqlInstance --password=$DbPassword --project=$ProjectId
}

$CloudSqlConn = "${ProjectId}:${Region}:${SqlInstance}"
$DatabaseUrl = "postgresql://${DbUser}:${DbPassword}@/${DbName}?host=/cloudsql/${CloudSqlConn}"

$strapiEnvFile = Join-Path $env:TEMP "signsight-strapi-env.yaml"
@"
NODE_ENV: production
HOST: "0.0.0.0"
DATABASE_CLIENT: postgres
DATABASE_SSL: "false"
DATABASE_URL: "$DatabaseUrl"
APP_KEYS: "$AppKey1,$AppKey2,$AppKey3,$AppKey4"
API_TOKEN_SALT: "$ApiTokenSalt"
ADMIN_JWT_SECRET: "$AdminJwt"
TRANSFER_TOKEN_SALT: "$TransferSalt"
JWT_SECRET: "$JwtSecret"
ENCRYPTION_KEY: "$EncryptionKey"
AI_API_KEY: "$AiApiKey"
STRAPI_INTERNAL_TOKEN: "$StrapiInternal"
PUBLIC_URL: "https://placeholder"
AI_SERVER_URL: "https://placeholder"
CORS_ORIGINS: "https://placeholder"
"@ | Set-Content -Path $strapiEnvFile -Encoding UTF8

Write-Host "Building FastAPI image..." -ForegroundColor Yellow
gcloud builds submit $Root `
    --config="$Root/deploy/cloudbuild-fastapi.yaml" `
    --substitutions="_IMAGE=$Registry/signsight-fastapi:latest" `
    --project=$ProjectId `
    --timeout=1200

Write-Host "Building Strapi image..." -ForegroundColor Yellow
gcloud builds submit "$Root/SignSightbackend" `
    --tag "$Registry/signsight-strapi:latest" `
    --project=$ProjectId `
    --timeout=1800

Write-Host "Deploying Strapi..." -ForegroundColor Yellow
gcloud run deploy signsight-strapi `
    --image "$Registry/signsight-strapi:latest" `
    --region $Region `
    --project $ProjectId `
    --platform managed `
    --allow-unauthenticated `
    --port 8080 `
    --memory 1Gi `
    --cpu 1 `
    --max-instances 3 `
    --add-cloudsql-instances $CloudSqlConn `
    --env-vars-file $strapiEnvFile `
    --quiet

$StrapiUrl = (gcloud run services describe signsight-strapi --region $Region --project $ProjectId --format="value(status.url)").Trim()

$fastapiEnvFile = Join-Path $env:TEMP "signsight-fastapi-env.yaml"
@"
STRAPI_URL: "$StrapiUrl"
AI_API_KEY: "$AiApiKey"
STRAPI_INTERNAL_TOKEN: "$StrapiInternal"
ALLOWED_ORIGINS: "https://placeholder"
"@ | Set-Content -Path $fastapiEnvFile -Encoding UTF8

Write-Host "Deploying FastAPI..." -ForegroundColor Yellow
gcloud run deploy signsight-fastapi `
    --image "$Registry/signsight-fastapi:latest" `
    --region $Region `
    --project $ProjectId `
    --platform managed `
    --allow-unauthenticated `
    --port 8080 `
    --memory 2Gi `
    --cpu 2 `
    --max-instances 3 `
    --session-affinity `
    --env-vars-file $fastapiEnvFile `
    --quiet

$FastApiUrl = (gcloud run services describe signsight-fastapi --region $Region --project $ProjectId --format="value(status.url)").Trim()
$FastApiWs = ($FastApiUrl -replace "^https://", "wss://") + "/ws/translate"

Write-Host "Building Frontend image..." -ForegroundColor Yellow
gcloud builds submit "$Root/SignSightfront-main" `
    --config="$Root/SignSightfront-main/cloudbuild.yaml" `
    --substitutions="_IMAGE=$Registry/signsight-frontend:latest,_STRAPI_URL=$StrapiUrl,_FASTAPI_URL=$FastApiUrl,_FASTAPI_WS=$FastApiWs" `
    --project=$ProjectId `
    --timeout=1800

Write-Host "Deploying Frontend..." -ForegroundColor Yellow
gcloud run deploy signsight-frontend `
    --image "$Registry/signsight-frontend:latest" `
    --region $Region `
    --project $ProjectId `
    --platform managed `
    --allow-unauthenticated `
    --port 8080 `
    --memory 1Gi `
    --cpu 1 `
    --max-instances 5 `
    --quiet

$FrontendUrl = (gcloud run services describe signsight-frontend --region $Region --project $ProjectId --format="value(status.url)").Trim()

gcloud run services update signsight-strapi `
    --region $Region --project $ProjectId `
    --update-env-vars "PUBLIC_URL=$StrapiUrl,CORS_ORIGINS=$FrontendUrl,AI_SERVER_URL=$FastApiUrl" `
    --quiet

gcloud run services update signsight-fastapi `
    --region $Region --project $ProjectId `
    --update-env-vars "ALLOWED_ORIGINS=$FrontendUrl" `
    --quiet

$secretsFile = Join-Path $Root "deploy\gcp-secrets-$ProjectId.txt"
@"
SignSight Production
====================
Frontend:  $FrontendUrl
Strapi:    $StrapiUrl/admin
FastAPI:   $FastApiUrl

AI_API_KEY=$AiApiKey
STRAPI_INTERNAL_TOKEN=$StrapiInternal
DB_PASSWORD=$DbPassword
"@ | Set-Content -Path $secretsFile -Encoding UTF8

Write-Host ""
Write-Host "=== تم النشر ===" -ForegroundColor Green
Write-Host "الموقع: $FrontendUrl" -ForegroundColor Green
Write-Host "الأسرار: $secretsFile" -ForegroundColor Yellow
