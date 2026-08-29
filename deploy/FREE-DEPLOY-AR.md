# SignSight — نشر مجاني 100% (بدون فلوس)

## الخيار 1: عرض التخرج (الأسهل — مجاني تماماً)

شغّلي المشروع محلياً واعرضيه للجنة عبر رابط عام **مجاني**:

```powershell
# 1) شغّلي المشروع
.\start.ps1

# 2) في تيرمينال ثاني — افتحي رابط عام
.\deploy\demo-tunnel.ps1
```

يظهر رابط مثل: `https://xxxx.trycloudflare.com`  
أرسليه للجنة — يشوفوا الموقع كامل (واجهة + Strapi + AI) من جهازك.

> **ملاحظة:** جهازك لازم يبقى شغّال أثناء العرض. مناسب ليوم التخرج، مش للموقع الدائم.

---

## الخيار 2: موقع دائم مجاني (واجهة فقط على Vercel)

الواجهة تشتغل 24/7 مجاناً. الباك إند يبقى محلي أو على خطة مجانية محدودة.

### الخطوات

1. سجّلي في [vercel.com](https://vercel.com) (مجاني)
2. اربطي GitHub أو ارفعي المشروع:
   ```powershell
   cd SignSightfront-main
   npx vercel
   ```
3. في إعدادات Vercel → Environment Variables:
   - `NEXT_PUBLIC_STRAPI_API_URL` = رابط Strapi (من الخيار 3 أو tunnel)
   - `NEXT_PUBLIC_FASTAPI_URL` = رابط FastAPI

**قيود:** الترجمة المباشرة والتدريب تحتاج FastAPI شغّال — بدون باك إند سحابي مجاني قوي، هالجزء يضل محلي.

---

## الخيار 3: باك إند مجاني (Strapi)

| الخدمة | السعر | رابط |
|--------|-------|------|
| **Neon** | PostgreSQL مجاني | [neon.tech](https://neon.tech) |
| **Render** | خدمة ويب مجانية | [render.com](https://render.com) |

### Strapi على Render + Neon

1. أنشئي قاعدة PostgreSQL مجانية على Neon وانسخي `DATABASE_URL`
2. في Render → New → Web Service → اربطي repo مجلد `SignSightbackend`
3. Environment:
   ```
   NODE_ENV=production
   DATABASE_CLIENT=postgres
   DATABASE_URL=<من Neon>
   DATABASE_SSL=true
   APP_KEYS=key1,key2,key3,key4
   JWT_SECRET=<سلسلة عشوائية طويلة>
   ADMIN_JWT_SECRET=<سلسلة عشوائية>
   API_TOKEN_SALT=<سلسلة عشوائية>
   TRANSFER_TOKEN_SALT=<سلسلة عشوائية>
   ENCRYPTION_KEY=<سلسلة عشوائية>
   ```
4. Build: `npm install && npm run build`
5. Start: `npm run start`

> Render المجاني **ينام** بعد 15 دقيقة بدون زيارات — أول فتح بطيء (~1 دقيقة).

---

## الخيار 4: FastAPI (الذكاء الاصطناعي) — الأصعب مجاناً

محرك الترجمة يحتاج RAM كبير (MediaPipe + OpenCV). الخطط المجانية (512MB) غالباً **ما تكفي**.

**حلول مجانية:**
- **عرض التخرج:** شغّله محلياً + `demo-tunnel.ps1` (الأفضل)
- **Hugging Face Spaces** (مجاني): يمكن رفع FastAPI كـ Docker Space — يحتاج إعداد يدوي
- **تعطيل الترجمة المباشرة** في النسخة السحابية وعرض باقي الموقع فقط

---

## مقارنة سريعة

| الطريقة | التكلفة | دائم؟ | ترجمة مباشرة؟ |
|---------|---------|-------|----------------|
| Cloudflare Tunnel + محلي | 0$ | أثناء التشغيل فقط | ✅ |
| Vercel (واجهة) | 0$ | ✅ | ❌ بدون باك إند |
| Render + Neon (Strapi) | 0$ | ✅ (نوم بعد خمول) | جزئي |
| Google Cloud | ~10$+ | ✅ | ✅ |

---

## توصيتنا لمشروع التخرج

1. **يوم العرض:** `start.ps1` + `demo-tunnel.ps1` → رابط مجاني للجنة
2. **بعد التخرج:** ارفعي الواجهة على Vercel للportfolio
3. **لا تحتاجي** Google Cloud ولا بطاقة بنكية

---

## توليد مفاتيح Strapi (مجاناً)

```powershell
-join ((48..57)+(65..90)+(97..122) | Get-Random -Count 32 | % {[char]$_})
```
شغّلي الأمر 6 مرات لـ APP_KEYS (4 مفاتيح) وباقي الأسرار.
