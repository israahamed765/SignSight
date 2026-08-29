# SignSight — خريطة الواجهة الأمامية

> مرجع سريع: أي URL → أي ملف.  
> المشروع: `SignSightfront-main` · Next.js App Router

---

## 1) المناطق الأربع

| المنطقة | المسار | الغرض |
|---------|--------|--------|
| **تسويق** | `src/app/(Basic)/` | الصفحة الرئيسية، عن الموقع، الميزات، تواصل |
| **تسجيل/دخول** | `src/app/(auth)/` | طالب: login, register, reset password |
| **طالب — تعلّم** | `src/app/dashboard/` | قاموس، ترجمة، تدريب، اختبارات |
| **طالب — أستاذ** | `src/app/student/` | جدول، أساتذة، إشعارات، غرفة بث |
| **أستاذ** | `src/app/teacher/` | لوحة، دروس، جلسات، طلاب، غرفة بث |

---

## 2) جدول الصفحات (URL → ملف)

### تسويق
| URL | ملف الكود |
|-----|-----------|
| `/` | `src/app/(Basic)/page.jsx` |
| `/about` | `src/app/(Basic)/about/page.jsx` |
| `/features` | `src/app/(Basic)/features/page.jsx` |
| `/contact` | `src/app/(Basic)/contact/page.jsx` |
| Layout | `src/app/(Basic)/layout.jsx` → `src/components/layout/Navbar.jsx` + `Footer.jsx` |

### تسجيل ودخول (طالب)
| URL | ملف الكود |
|-----|-----------|
| `/login` | `src/app/(auth)/login/page.jsx` |
| `/register` | `src/app/(auth)/register/page.jsx` |
| `/forgot-password` | `src/app/(auth)/forgot-password/page.jsx` |
| `/verify-reset-code` | `src/app/(auth)/verify-reset-code/page.jsx` |
| `/reset-password` | `src/app/(auth)/reset-password/page.jsx` |
| OAuth | `src/app/(auth)/auth/callback/[provider]/page.jsx` |

### طالب — لوحة التعلّم
| URL | ملف الكود |
|-----|-----------|
| `/dashboard` | `src/app/dashboard/page.jsx` |
| `/dashboard/DictionaryPage` | `src/app/dashboard/DictionaryPage/page.jsx` |
| `/dashboard/DictionaryPage/TrainingPage` | `src/app/dashboard/DictionaryPage/TrainingPage/page.jsx` |
| `/dashboard/Learning` | `src/app/dashboard/Learning/page.jsx` |
| `/dashboard/Learning/lessonpage` | `src/app/dashboard/Learning/lessonpage/page.jsx` |
| `/dashboard/Practice` | `src/app/dashboard/Practice/page.jsx` |
| `/dashboard/Quiz` | `src/app/dashboard/Quiz/page.jsx` |
| `/dashboard/SmartDictionary` | `src/app/dashboard/SmartDictionary/page.jsx` |
| `/dashboard/SavedSessions` | `src/app/dashboard/SavedSessions/page.jsx` |
| `/dashboard/profile` | `src/app/dashboard/profile/page.jsx` |
| **Navbar مشترك** | `src/components/layout/DashboardNavbar.jsx` |

### طالب — منصة الأستاذ
| URL | ملف الكود |
|-----|-----------|
| `/student/schedule` | `src/app/student/schedule/page.jsx` |
| `/student/teachers` | `src/app/student/teachers/page.jsx` |
| `/student/lessons` | `src/app/student/lessons/page.jsx` |
| `/student/notifications` | `src/app/student/notifications/page.jsx` |
| `/student/room/[id]` | `src/app/student/room/[id]/page.jsx` → `SessionRoomPage` |
| Layout | `src/app/student/_components/StudentShell.jsx` → `PortalShell` |

### أستاذ
| URL | ملف الكود |
|-----|-----------|
| `/teacher/login` | `src/app/teacher/login/page.jsx` |
| `/teacher/register` | `src/app/teacher/register/page.jsx` |
| `/teacher/dashboard` | `src/app/teacher/dashboard/page.jsx` |
| `/teacher/lessons` | `src/app/teacher/lessons/page.jsx` |
| `/teacher/sessions` | `src/app/teacher/sessions/page.jsx` |
| `/teacher/students` | `src/app/teacher/students/page.jsx` |
| `/teacher/room/[id]` | `src/app/teacher/room/[id]/page.jsx` → `SessionRoomPage` |
| Layout + UI | `TeacherShell` + `teacherUi.jsx` → `src/components/layout/PortalShell.jsx` |

---

## 3) مكوّنات وخدمات مشتركة

| ماذا | أين |
|------|-----|
| شعار SignSight | `components/SignSightLogo.jsx` |
| غرفة Jitsi | `components/JitsiRoom.jsx` |
| غرفة الجلسة (مشتركة) | `src/components/session/SessionRoomPage.jsx` |
| نموذج الدخول | `src/components/auth/LoginForm.jsx` |
| زر «انضم لتعلّم مع أستاذ» | `components/StudentLearnInvite.jsx` |
| هيكل اليد (AI) | `components/HandSkeletonOverlay.jsx` + `src/lib/handFeatures.js` |
| API أستاذ/طالب | `src/lib/classroomApi.js` |
| جلسة JWT | `src/lib/authSession.js` |
| إعدادات Strapi/FastAPI | `src/lib/config.js` |
| Axios | `src/lib/axios.js` |
| Auth Context | `src/app/providers/AuthProvider.jsx` |
| Portal layouts | `src/components/layout/PortalShell.jsx` + `src/lib/usePortalGate.js` |
| صور | `components/AppImage.jsx` |
| حماية المسارات | `src/middleware.js` |
| Backend classroom | `SignSightbackend/.../classroom-custom.js` |

---

## 4) مجلد lib الموحّد

| المسار | محتوى |
|--------|--------|
| `src/lib/` | axios, auth, classroom, config, dictionary, quiz, hand AI |
| `@/lib/*` | alias في `jsconfig.json` → `src/lib/*` |

---

## 5) خطة التنظيف (مراحل)

### المرحلة 1 — آمن ✅
- [x] حذف dead code: theme-provider, AccessibilityToolbar, useDarkMode, i18n

### المرحلة 2 — نقل بدون حذف ✅
- [x] `Sidebar/page.jsx` → `src/components/layout/DashboardNavbar.jsx`
- [x] `SearchSection/page.jsx` → `src/components/dashboard/SearchSection.jsx`
- [x] redirects من `/dashboard/Sidebar` و `/dashboard/SearchSection`

### المرحلة 3 — دمج مشترك ✅
- [x] `teacher/room` + `student/room` → `src/components/session/SessionRoomPage.jsx`
- [x] `teacher/login` + `(auth)/login` → `src/components/auth/LoginForm.jsx`
- [x] توحيد `lib/` في `src/lib/` + alias `@/lib/*`
- [x] حذف `src/i18n/*` (غير مستخدم)

### المرحلة 4 — توثيق للفريق ✅
- [x] README قصير لكل مجلد `_components` (`teacher/`, `student/`)
- [x] ESLint: `unused-imports/no-unused-imports` + `npm run lint` → `eslint .`
- [x] إصلاح 22 خطأ ESLint (`set-state-in-effect`, `immutability`, `no-unescaped-entities`)
- [x] `src/lib/useIsClient.js` — `useIsClient` + `deferEffectWork`

### المرحلة 5 — تحسينات اختيارية ✅
- [x] `TeacherShell` + `StudentShell` → `src/components/layout/PortalShell.jsx`
- [x] `usePortalGate.js` — حماية دور أستاذ/طالب
- [x] توحيد imports → `@/lib/*` و `@/src/lib/axios`
- [x] حذف `next-intl` من dependencies
- [x] `components/AppImage.jsx` — wrapper لـ next/image

---

## 6) Dead code — مرشّح للحذف (Phase 1)

| ملف | السبب |
|-----|--------|
| `src/components/theme-provider.jsx` | مكرر — المستخدم: `src/app/providers/ThemeProvider.jsx` |
| `src/components/AccessibilityToolbar.jsx` | لا import له في المشروع |
| `src/hooks/useDarkMode.js` | لا import له في المشروع |
| `src/i18n/*` | ~~محذوف~~ — next-intl غير مفعّل |

---

## 7) تكرار — مرشّح للدمج (Phase 3)

| الملفان | الدمج المقترح |
|---------|----------------|
| `teacher/room/[id]` + `student/room/[id]` | `components/SessionRoomLayout.jsx` |
| `teacher/login` + `(auth)/login` | `components/auth/LoginForm.jsx` + role prop |
| `TeacherShell` + `StudentShell` | ~~`PortalShell.jsx`~~ ✅ |
