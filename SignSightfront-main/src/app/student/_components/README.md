# Student `_components`

مكوّنات مشتركة لصفحات منصة الطالب مع الأستاذ (`/student/*`).

## الملفات

| ملف | الغرض |
|-----|--------|
| `StudentShell.jsx` | re-export من `src/components/layout/PortalShell.jsx` |

## التخطيط

- **هيدر علوي فقط:** شعار SignSight + روابط (الجدول / أستاذي / مستودع الدروس / الإشعارات)
- **بدون شريط جانبي** — التنقل من القائمة العلوية
- على الموبايل: قائمة منسدلة من زر القائمة

## الصفحات

| URL | الصفحة |
|-----|--------|
| `/student/schedule` | جدولي |
| `/student/teachers` | الأساتذة |
| `/student/lessons` | مستودع الدروس |
| `/student/notifications` | الإشعارات |
