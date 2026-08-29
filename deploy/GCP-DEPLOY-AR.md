# نشر SignSight على Google Cloud

## المتطلبات

1. حساب Google Cloud مع **تفعيل الفوترة** (Billing) — **إلزامي**
   - مشروعك الحالي: `studio-3525239585-4ab75`
   - حالياً الفوترة غالباً **غير مفعّلة** — بدونها سيفشل النشر
   - من [console.cloud.google.com/billing](https://console.cloud.google.com/billing?project=studio-3525239585-4ab75) اربطي بطاقة (رصيد مجاني ~300$ غالباً للحسابات الجديدة)
2. `gcloud` مثبّت ومسجّل:
   ```powershell
   gcloud auth login
   gcloud config set project studio-3525239585-4ab75
   ```

## الترتيب الصحيح (اتّبعيه بالترتيب)

### الخطوة 1 — تفعيل الفوترة
افتحي الرابط أعلاه واربطي حساب فوترة بالمشروع، ثم تحققي:

```powershell
gcloud billing projects describe studio-3525239585-4ab75 --format="value(billingEnabled)"
```

يجب أن تظهر: `True`

### الخطوة 2 — نسخة احتياطية للبيانات والفيديوهات (موصى بها قبل النشر)

```powershell
cd C:\Users\HP\OneDrive\Desktop\SignSight
.\deploy\gcp-upload-data.ps1
```

يرفع إلى Google Cloud Storage:
- `SignSightbackend/public/uploads` (الفيديوهات)
- `SignSightbackend/data/data.db` (نسخة احتياطية SQLite)
- `ai/gesture_db.json` + `ai/ai_dataset`

### الخطوة 3 — نشر الموقع على Cloud Run

```powershell
.\deploy\gcp-deploy.ps1
```

السكربت يقوم بـ:
- تفعيل APIs اللازمة
- إنشاء قاعدة PostgreSQL (Cloud SQL)
- بناء ونشر 3 خدمات على **Cloud Run**:
  - `signsight-frontend` — الواجهة (Next.js)
  - `signsight-strapi` — الباك إند
  - `signsight-fastapi` — الذكاء الاصطناعي

**المدة:** 20–40 دقيقة في أول مرة.

بعد النجاح يظهر رابط الموقع ويُحفظ ملف الأسرار في:
`deploy/gcp-secrets-PROJECT_ID.txt`

### الخطوة 4 — بعد النشر

1. افتحي `https://YOUR-STRAPI-URL/admin` وأنشئي حساب أدمن Strapi
2. من لوحة Strapi → Settings → Users & Permissions → Roles → Authenticated  
   - تأكدي أن `saved-translation` لديه صلاحيات create/find
3. الفيديوهات المحلية **لا تُنسخ تلقائياً** إلى Cloud Run (التخزين هناك مؤقت)  
   - أعيدي رفع الفيديوهات المهمة من صفحة التدريب  
   - أو احتفظي بالنسخة الآمنة في GCS من الخطوة 2
4. أول زيارة للموقع قد تكون بطيئة (تشغيل بارد)

## التكلفة التقريبية

| الخدمة | تقدير شهري |
|--------|------------|
| Cloud Run (3 خدمات) | 0–15$ حسب الاستخدام |
| Cloud SQL (db-f1-micro) | ~7–10$ |
| Cloud Storage (نسخ الفيديوهات) | غالباً أقل من 1$ |
| **المجموع** | ~10–25$ شهرياً |

لإيقاف التكاليف: احذفي خدمات Cloud Run وقاعدة Cloud SQL من لوحة GCP.

## إعادة النشر بعد تعديل الكود

```powershell
.\deploy\gcp-deploy.ps1
```

## استكشاف الأخطاء

| المشكلة | الحل |
|---------|------|
| `Billing must be enabled` | فعّلي الفوترة في GCP |
| `Permission denied` | `gcloud auth login` |
| الترجمة المباشرة لا تعمل | تأكدي أن WebSocket يستخدم `wss://` من رابط FastAPI |
| 403 على API | راجعي CORS في Strapi و FastAPI |
| لا تظهر الفيديوهات القديمة | طبيعي بعد أول نشر — أعيدي الرفع أو استرجعي من GCS |

## الملفات

- `SignSightfront-main/Dockerfile` — الواجهة
- `SignSightbackend/Dockerfile` — Strapi
- `SignSightbackend/Dockerfile.fastapi` — FastAPI
- `deploy/gcp-deploy.ps1` — سكربت النشر
- `deploy/gcp-upload-data.ps1` — رفع الفيديوهات و`gesture_db` والـ DB إلى GCS
