# Teacher `_components`

مكوّنات مشتركة لكل صفحات `/teacher/*` — لا تُعرض كـ routes.

## الملفات

| ملف | الغرض |
|-----|--------|
| `TeacherShell.jsx` | re-export من `src/components/layout/PortalShell.jsx` |
| `teacherUi.jsx` | عناصر UI: أbuttons، بطاقات، حقول نموذج |

## `TeacherShell`

```jsx
import TeacherShell from "../_components/TeacherShell";

export default function Page() {
  return (
    <TeacherShell>
      {/* محتوى الصفحة — عرض أقصى ~690px */}
    </TeacherShell>
  );
}
```

- المصدر الفعلي: `src/components/layout/PortalShell.jsx`
- حماية الدور: `src/lib/usePortalGate.js`
- روابط: لوحة الأستاذ، دروسي، الجلسات، طلابي

## `teacherUi`

```jsx
import {
  TeacherPageHeader,
  TeacherStatCard,
  teacherBtnPrimary,
} from "../_components/teacherUi";
```
