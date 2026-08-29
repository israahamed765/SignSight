# إعداد تسجيل الدخول عبر Google و Facebook

## نظرة عامة

SignSight يستخدم **Strapi Users & Permissions** مع OAuth (Grant):

1. المستخدم يضغط «جوجل» أو «فيسبوك» في صفحة الدخول/التسجيل
2. يُوجَّه إلى Strapi: `/api/connect/{provider}`
3. بعد الموافقة، يعود إلى: `/auth/callback/{provider}?access_token=...`
4. الواجهة تستبدل الرمز بـ JWT من Strapi وتفتح لوحة التحكم

---

## 1. Google Cloud Console

1. افتح [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials)
2. أنشئ **OAuth 2.0 Client ID** (نوع: Web application)
3. **Authorized redirect URIs** — أضف:

```
http://localhost:1337/api/connect/google/callback
```

4. للنشر العام (Cloudflare tunnel مثلاً) أضف أيضاً:

```
https://YOUR-TUNNEL.trycloudflare.com/proxy-strapi/api/connect/google/callback
```

> Strapi يجب أن يكون reachable من Google. محلياً يكفي `localhost:1337`.

5. انسخ **Client ID** و **Client Secret** إلى `SignSightbackend/.env`:

```env
GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxx
FRONTEND_URL=http://localhost:3000
```

---

## 2. Facebook Developers

1. افتح [developers.facebook.com](https://developers.facebook.com/) → **Create App** → Consumer
2. أضف منتج **Facebook Login**
3. **Valid OAuth Redirect URIs**:

```
http://localhost:1337/api/connect/facebook/callback
```

4. في `SignSightbackend/.env`:

```env
FACEBOOK_APP_ID=123456789
FACEBOOK_APP_SECRET=abcdef...
FRONTEND_URL=http://localhost:3000
```

5. للتجربة المحلية: في Facebook App → Roles → أضف حسابك كـ **Tester** أو **Developer**

---

## 3. إعادة تشغيل Strapi

بعد حفظ `.env`، أعد تشغيل Strapi. عند الإقلاع سترى في السجل:

```
[SignSight] OAuth providers synced from environment variables
```

يمكنك أيضاً التحقق من لوحة Strapi:

**Settings → Users & Permissions → Providers**

يجب أن يكون Google/Facebook **Enabled** مع Callback:

- `http://localhost:3000/auth/callback/google`
- `http://localhost:3000/auth/callback/facebook`

---

## 4. Cloudflare Tunnel (رابط عام)

إذا استخدمت `deploy/demo-tunnel.ps1`:

1. في `.env` للـ backend:

```env
FRONTEND_URL=https://YOUR-TUNNEL.trycloudflare.com
PUBLIC_URL=http://localhost:1337
CORS_ORIGINS=http://localhost:3000,https://YOUR-TUNNEL.trycloudflare.com
```

2. في Google/Facebook أضف redirect URI للـ Strapi العام (إن كان Strapi معرّضاً) أو استخدم OAuth محلياً فقط.

> **ملاحظة:** النفق المجاني يعرض الواجهة فقط (منفذ 3000). OAuth يعمل أفضل على `localhost` حيث Strapi على 1337 مباشرة.

---

## 5. استكشاف الأخطاء

| المشكلة | الحل |
|---------|------|
| «This provider is disabled» | أضف المفاتيح في `.env` وأعد تشغيل Strapi |
| «Invalid callback URL» | `FRONTEND_URL` يجب أن يطابق الرابط في المتصفح |
| «Email was not available» | فعّلي مشاركة البريد في Google/Facebook |
| «Email is already taken» | سجّلي دخولاً بالبريد أولاً أو استخدمي حساباً آخر |
| redirect_uri_mismatch | تأكدي أن URI في Google/Facebook = `http://localhost:1337/api/connect/{provider}/callback` |

---

## 6. اختبار سريع

1. `.\start.ps1` أو `npm run dev`
2. افتح `http://localhost:3000/login`
3. اضغط **جوجل** أو **فيسبوك**
4. بعد الموافقة → `/dashboard`
