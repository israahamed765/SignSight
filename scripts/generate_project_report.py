# -*- coding: utf-8 -*-
"""Generate SignSight project technical report as Word document."""

from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

OUTPUT = Path(__file__).resolve().parent.parent / "SignSight-Project-Report.docx"


def set_rtl(paragraph):
    p_pr = paragraph._p.get_or_add_pPr()
    bidi = OxmlElement("w:bidi")
    bidi.set(qn("w:val"), "1")
    p_pr.append(bidi)


def add_heading_rtl(doc, text, level=1):
    h = doc.add_heading(text, level=level)
    h.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    for run in h.runs:
        run.font.name = "Arial"
        run._element.rPr.rFonts.set(qn("w:cs"), "Arial")
    set_rtl(h)
    return h


def add_para_rtl(doc, text, bold=False, size=11):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run = p.add_run(text)
    run.font.name = "Arial"
    run._element.rPr.rFonts.set(qn("w:cs"), "Arial")
    run.font.size = Pt(size)
    run.bold = bold
    set_rtl(p)
    return p


def style_table(table):
    table.style = "Table Grid"
    for row in table.rows:
        for cell in row.cells:
            for p in cell.paragraphs:
                p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
                set_rtl(p)
                for run in p.runs:
                    run.font.name = "Arial"
                    run._element.rPr.rFonts.set(qn("w:cs"), "Arial")
                    run.font.size = Pt(10)


def add_table(doc, headers, rows, col_widths=None):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    style_table(table)
    hdr = table.rows[0].cells
    for i, h in enumerate(headers):
        hdr[i].text = h
        for run in hdr[i].paragraphs[0].runs:
            run.bold = True
            run.font.color.rgb = RGBColor(255, 255, 255)
        shading = OxmlElement("w:shd")
        shading.set(qn("w:fill"), "0D9488")
        hdr[i]._tc.get_or_add_tcPr().append(shading)
    for ri, row in enumerate(rows):
        cells = table.rows[ri + 1].cells
        for ci, val in enumerate(row):
            cells[ci].text = str(val)
    if col_widths:
        for i, w in enumerate(col_widths):
            for row in table.rows:
                row.cells[i].width = Cm(w)
    doc.add_paragraph()
    return table


def build_document():
    doc = Document()
    section = doc.sections[0]
    section.page_height = Cm(29.7)
    section.page_width = Cm(21.0)
    section.left_margin = Cm(2)
    section.right_margin = Cm(2)
    section.top_margin = Cm(2)
    section.bottom_margin = Cm(2)

    # Title
    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    tr = title.add_run("SignSight")
    tr.bold = True
    tr.font.size = Pt(28)
    tr.font.color.rgb = RGBColor(13, 148, 136)
    tr.font.name = "Arial"

    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sr = sub.add_run("تقرير تقني شامل — التقنيات والمكتبات المستخدمة")
    sr.font.size = Pt(16)
    sr.font.name = "Arial"

    meta = doc.add_paragraph()
    meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
    mr = meta.add_run("منصة ترجمة وتعلّم لغة الإشارة العربية بالذكاء الاصطناعي")
    mr.font.size = Pt(11)
    mr.font.color.rgb = RGBColor(100, 100, 100)
    mr.font.name = "Arial"
    doc.add_paragraph()

    add_heading_rtl(doc, "1. نظرة عامة على المشروع", 1)
    add_para_rtl(
        doc,
        "مشروع SignSight منصة ويب لترجمة وتعلّم لغة الإشارة العربية باستخدام الذكاء الاصطناعي. "
        "يعتمد على ثلاث خدمات تعمل معاً: الواجهة الأمامية (Next.js)، الباك إند (Strapi)، ومحرك الذكاء الاصطناعي (FastAPI + Python).",
    )
    add_table(
        doc,
        ["الخدمة", "التقنية", "المنفذ", "المجلد"],
        [
            ["الواجهة الأمامية", "Next.js 16 + React 19", "3000", "SignSightfront-main"],
            ["الباك إند / API", "Strapi 5 (Headless CMS)", "1337", "SignSightbackend"],
            ["محرك الذكاء الاصطناعي", "FastAPI + Python", "8000", "SignSightbackend/main.py + ai/"],
        ],
        [4, 5, 2.5, 5],
    )
    add_para_rtl(doc, "التشغيل: npm run dev أو start.ps1 عبر concurrently و wait-on", bold=True)

    add_heading_rtl(doc, "2. الواجهة الأمامية (Frontend)", 1)
    add_heading_rtl(doc, "2.1 الإطار واللغة", 2)
    add_table(
        doc,
        ["التقنية", "الإصدار", "الاستخدام"],
        [
            ["Next.js", "16.2.9", "إطار React مع App Router"],
            ["React", "19.2.3", "واجهة المستخدم"],
            ["React DOM", "19.2.3", "عرض الصفحات"],
            ["JavaScript (JSX)", "—", "لغة البرمجة"],
        ],
    )

    add_heading_rtl(doc, "2.2 التصميم والواجهة", 2)
    add_table(
        doc,
        ["المكتبة", "الإصدار", "الاستخدام"],
        [
            ["Tailwind CSS", "4", "التنسيق والألوان"],
            ["@tailwindcss/postcss", "4", "معالجة CSS"],
            ["tw-animate-css", "1.4.0", "حركات CSS"],
            ["shadcn", "4.0.6", "مكوّنات UI"],
            ["@base-ui/react", "1.3.0", "مكوّنات تفاعلية"],
            ["@radix-ui/react-slot", "1.2.4", "تركيب المكوّنات"],
            ["class-variance-authority", "0.7.1", "أنماط المكوّنات"],
            ["clsx", "2.1.1", "دمج classes"],
            ["tailwind-merge", "3.5.0", "دمج Tailwind"],
            ["lucide-react", "0.577.0", "الأيقونات"],
            ["next-themes", "0.4.6", "الوضع الفاتح/الداكن"],
        ],
    )

    add_heading_rtl(doc, "2.3 النماذج والتحقق", 2)
    add_table(
        doc,
        ["المكتبة", "الإصدار", "الاستخدام"],
        [
            ["react-hook-form", "7.71.2", "نماذج (تسجيل، دخول، تواصل)"],
            ["@hookform/resolvers", "5.2.2", "ربط Zod مع النماذج"],
            ["zod", "4.3.6", "التحقق من المدخلات"],
        ],
    )

    add_heading_rtl(doc, "2.4 الاتصال بالسيرفر", 2)
    add_table(
        doc,
        ["المكتبة", "الإصدار", "الاستخدام"],
        [
            ["axios", "1.13.6", "طلبات HTTP لـ Strapi"],
            ["@tanstack/react-query", "5.90.21", "إدارة بيانات السيرفر"],
            ["@tanstack/react-query-devtools", "5.91.3", "أدوات تطوير React Query"],
        ],
    )

    add_heading_rtl(doc, "2.5 الذكاء الاصطناعي في المتصفح", 2)
    add_table(
        doc,
        ["المكتبة", "الإصدار", "الاستخدام"],
        [
            ["@mediapipe/hands", "0.4.x", "تتبّع 21 مفصل لليد"],
            ["@mediapipe/camera_utils", "0.3.x", "الكاميرا مع MediaPipe"],
            ["@mediapipe/pose", "0.5.x", "تتبّع الجسم"],
            ["@tensorflow/tfjs", "4.22.0", "TensorFlow في المتصفح"],
            ["@tensorflow/tfjs-core", "4.22.0", "نواة TF.js"],
            ["@tensorflow/tfjs-converter", "4.22.0", "تحويل النماذج"],
            ["@tensorflow/tfjs-backend-webgpu", "4.22.0", "تسريع WebGPU"],
            ["@tensorflow-models/pose-detection", "2.1.3", "كشف الوضعية"],
        ],
    )

    add_heading_rtl(doc, "2.6 الكاميرا والتسجيل والصوت", 2)
    add_table(
        doc,
        ["التقنية", "الإصدار / النوع", "الاستخدام"],
        [
            ["react-webcam", "7.2.0", "بث الكاميرا الحية"],
            ["MediaRecorder API", "متصفح", "تسجيل فيديو WebM"],
            ["Web Speech API", "متصفح", "نطق الترجمة بالعربية"],
            ["react-hot-toast", "2.6.0", "إشعارات"],
            ["sonner", "2.0.7", "إشعارات إضافية"],
            ["next-intl", "4.8.3", "دعم اللغات"],
        ],
    )

    add_heading_rtl(doc, "2.7 أدوات التطوير", 2)
    add_table(
        doc,
        ["المكتبة", "الإصدار"],
        [["eslint", "9"], ["eslint-config-next", "16.2.9"]],
    )

    add_heading_rtl(doc, "3. الباك إند — Strapi", 1)
    add_heading_rtl(doc, "3.1 الإطار الأساسي", 2)
    add_table(
        doc,
        ["التقنية", "الإصدار", "الاستخدام"],
        [
            ["Strapi", "5.45.0", "Headless CMS + REST API"],
            ["Node.js", "≥ 20.0.0", "بيئة التشغيل"],
            ["React", "18.x", "لوحة تحكم Strapi Admin"],
        ],
    )

    add_heading_rtl(doc, "3.2 إضافات Strapi", 2)
    add_table(
        doc,
        ["الإضافة", "الإصدار", "الاستخدام"],
        [
            ["@strapi/plugin-users-permissions", "5.45.0", "تسجيل دخول، JWT، صلاحيات"],
            ["@strapi/plugin-cloud", "5.18.0", "نشر Strapi Cloud"],
            ["@strapi/provider-email-nodemailer", "5.40.0", "إرسال البريد (OTP)"],
        ],
    )

    add_heading_rtl(doc, "3.3 مكتبات مساعدة", 2)
    add_table(
        doc,
        ["المكتبة", "الإصدار", "الاستخدام"],
        [
            ["better-sqlite3", "12.6.2", "قاعدة بيانات SQLite"],
            ["fs-extra", "10.0.0", "عمليات الملفات"],
            ["mime-types", "2.1.27", "أنواع الملفات"],
            ["styled-components", "6.0.0", "تنسيق Admin"],
            ["react-router-dom", "6.0.0", "توجيه Admin"],
        ],
    )

    add_heading_rtl(doc, "3.4 قاعدة البيانات", 2)
    add_table(
        doc,
        ["التقنية", "التفاصيل"],
        [
            ["SQLite", "الافتراضي — ملف SignSightbackend/data/data.db"],
            ["PostgreSQL", "مدعوم عبر DATABASE_CLIENT=postgres"],
            ["better-sqlite3", "محرك SQLite لـ Strapi"],
        ],
    )

    add_heading_rtl(doc, "3.5 جداول المحتوى (Content Types)", 2)
    add_table(
        doc,
        ["الاسم", "الجدول", "الوظيفة"],
        [
            ["saved-translation", "saved_translations", "فيديوهات التدريب + نقاط اليد"],
            ["user-progress", "user_progresses", "تقدّم المستخدم في الدروس"],
            ["lesson", "lessons", "مستويات/دروس التعلّم"],
            ["dictionary", "—", "قاموس الإشارات"],
            ["sign", "—", "إشارات"],
            ["quiz", "quizzes", "أسئلة الاختبارات"],
            ["contact", "contacts", "رسائل صفحة التواصل"],
            ["article", "—", "مقالات"],
            ["category", "—", "تصنيفات"],
            ["author", "—", "كُتّاب"],
            ["about", "—", "محتوى من نحن"],
            ["global", "—", "إعدادات عامة"],
            ["user (plugin)", "—", "حسابات المستخدمين"],
        ],
    )

    add_heading_rtl(doc, "3.6 مسارات API مخصصة", 2)
    add_table(
        doc,
        ["المسار", "الوظيفة"],
        [
            ["POST /api/saved-translations/save-sign", "حفظ فيديو تدريبي + إرساله للـ AI"],
            ["GET /api/saved-translations/list-all", "قائمة كل الفيديوهات"],
            ["POST /api/saved-translations/reprocess-pending", "إعادة تحليل الفيديوهات المعلّقة"],
            ["POST /api/upload", "رفع ملفات الوسائط"],
            ["POST /api/auth/local", "تسجيل الدخول"],
            ["POST /api/auth/local/register", "إنشاء حساب"],
        ],
    )

    add_heading_rtl(doc, "4. محرك الذكاء الاصطناعي (FastAPI + Python)", 1)
    add_heading_rtl(doc, "4.1 الإطار والسيرفر", 2)
    add_table(
        doc,
        ["التقنية", "الإصدار", "الاستخدام"],
        [
            ["Python", "3.x", "لغة البرمجة"],
            ["FastAPI", "≥ 0.110.0", "REST API + WebSocket"],
            ["Uvicorn", "≥ 0.27.0", "سيرفر ASGI"],
            ["websockets", "≥ 12.0", "اتصال WebSocket للترجمة المباشرة"],
            ["Pydantic", "مع FastAPI", "التحقق من الطلبات"],
            ["Flask", "≥ 3.0.0", "مذكور في requirements"],
        ],
    )

    add_heading_rtl(doc, "4.2 رؤية الحاسوب ومعالجة الفيديو", 2)
    add_table(
        doc,
        ["المكتبة", "الإصدار", "الاستخدام"],
        [
            ["MediaPipe", "≥ 0.10.31", "كشف 21 مفصل لكل يد (42 لليدين)"],
            ["OpenCV (cv2)", "≥ 4.8.0", "قراءة الفيديو ومعالجة الإطارات"],
            ["NumPy", "≥ 1.24.0", "حسابات المصفوفات"],
            ["requests", "≥ 2.31.0", "الاتصال بـ Strapi"],
        ],
    )

    add_heading_rtl(doc, "4.3 ملفات AI الأساسية", 2)
    add_table(
        doc,
        ["الملف", "الوظيفة"],
        [
            ["ai/hand_detector.py", "كشف اليدين عبر MediaPipe Hand Landmarker"],
            ["ai/sign_engine.py", "مطابقة الحركات بخوارزمية DTW"],
            ["ai/gesture_db.json", "قاعدة الحركات المُدرَّبة"],
            ["ai/ai_dataset/", "نسخ .npy من التسلسلات"],
            ["ai/models/hand_landmarker.task", "نموذج MediaPipe لليد"],
        ],
    )

    add_heading_rtl(doc, "4.4 خوارزميات AI", 2)
    add_table(
        doc,
        ["الخوارزمية", "الوصف"],
        [
            ["DTW (Dynamic Time Warping)", "مقارنة تسلسل حركة حية مع فيديوهات مُدرَّبة"],
            ["Canonical hand alignment", "محاذاة اليد بغضّ النظر عن الزاوية"],
            ["Joint weighting", "أوزان أعلى لأطراف الأصابع"],
            ["Resampling", "توحيد الطول إلى 20 إطاراً"],
            ["Best similarity match", "اختيار أعلى تشابه بدون حد أدنى ثابت"],
        ],
    )

    add_heading_rtl(doc, "4.5 نقاط API (FastAPI)", 2)
    add_table(
        doc,
        ["المسار", "النوع", "الوظيفة"],
        [
            ["/health", "GET", "حالة السيرفر + عدد الحركات"],
            ["/vocabulary", "GET", "قائمة الكلمات المُدرَّبة"],
            ["/reload-gestures", "POST", "إعادة تحميل من Strapi"],
            ["/api/process-video", "POST", "تحليل فيديو تدريبي"],
            ["/api/new-video", "POST", "فيديو جديد"],
            ["/ws/translate", "WebSocket", "ترجمة مباشرة من الكاميرا"],
        ],
    )

    add_heading_rtl(doc, "5. هيكل الصفحات", 1)
    add_heading_rtl(doc, "5.1 صفحات عامة", 2)
    add_table(
        doc,
        ["المسار", "الصفحة"],
        [
            ["/", "الصفحة الرئيسية"],
            ["/about", "من نحن"],
            ["/features", "المميزات"],
            ["/contact", "تواصل معنا"],
        ],
    )
    add_heading_rtl(doc, "5.2 صفحات المصادقة", 2)
    add_table(
        doc,
        ["المسار", "الصفحة"],
        [
            ["/login", "تسجيل الدخول"],
            ["/register", "إنشاء حساب"],
            ["/forgot-password", "نسيت كلمة المرور"],
            ["/verify-reset-code", "التحقق من OTP"],
            ["/reset-password", "إعادة تعيين كلمة المرور"],
        ],
    )
    add_heading_rtl(doc, "5.3 لوحة التحكم", 2)
    add_table(
        doc,
        ["المسار", "الصفحة"],
        [
            ["/dashboard", "الرئيسية"],
            ["/dashboard/DictionaryPage", "الترجمة المباشرة"],
            ["/dashboard/DictionaryPage/TrainingPage", "رفع وتسجيل 5 فيديوهات"],
            ["/dashboard/SavedSessions", "الجلسات المحفوظة"],
            ["/dashboard/Learning", "التعلّم"],
            ["/dashboard/Practice", "التمرين"],
            ["/dashboard/Quiz", "الاختبارات"],
            ["/dashboard/SmartDictionary", "القاموس الذكي"],
            ["/dashboard/profile", "الملف الشخصي"],
        ],
    )

    add_heading_rtl(doc, "6. مكتبات الجذر (Root)", 1)
    add_table(
        doc,
        ["المكتبة", "الإصدار", "الاستخدام"],
        [
            ["concurrently", "9.1.2", "تشغيل 3 سيرفرات معاً"],
            ["wait-on", "8.0.3", "انتظار Strapi قبل تشغيل FastAPI"],
        ],
    )

    add_heading_rtl(doc, "7. متغيرات البيئة", 1)
    add_heading_rtl(doc, "Frontend (.env.local)", 2)
    add_para_rtl(doc, "NEXT_PUBLIC_STRAPI_API_URL=http://localhost:1337")
    add_para_rtl(doc, "NEXT_PUBLIC_FASTAPI_URL=http://localhost:8000")
    add_para_rtl(doc, "NEXT_PUBLIC_FASTAPI_WS_URL=ws://localhost:8000/ws/translate")
    add_heading_rtl(doc, "Strapi (.env)", 2)
    add_para_rtl(doc, "APP_KEYS, JWT_SECRET, DATABASE_CLIENT=sqlite, CORS_ORIGINS, SMTP_*, STRAPI_INTERNAL_TOKEN")
    add_heading_rtl(doc, "FastAPI", 2)
    add_para_rtl(doc, "PORT=8000, STRAPI_URL, AI_API_KEY, ALLOWED_ORIGINS, STRAPI_INTERNAL_TOKEN")

    add_heading_rtl(doc, "8. الأمان المُطبَّق", 1)
    add_table(
        doc,
        ["الطبقة", "الآلية"],
        [
            ["Frontend", "Middleware لحماية /dashboard + cookie signsight_auth"],
            ["Strapi", "JWT، rate limiting، CORS مقيّد، تحقق OTP"],
            ["FastAPI", "API Key، فحص SSRF، CORS، WebSocket origin check"],
            ["Next.js", "Security headers في next.config.mjs"],
        ],
    )

    add_heading_rtl(doc, "9. لغات البرمجة المستخدمة", 1)
    add_table(
        doc,
        ["اللغة", "أين تُستخدم"],
        [
            ["JavaScript / JSX", "Frontend (Next.js)"],
            ["JavaScript (Node)", "Strapi Backend"],
            ["Python", "FastAPI + AI Engine"],
            ["JSON", "Schemas، gesture_db، configs"],
            ["CSS", "Tailwind + globals.css"],
            ["PowerShell", "start.ps1 للتشغيل"],
        ],
    )

    add_heading_rtl(doc, "10. مخطط البنية المعمارية", 1)
    arch = (
        "المستخدم (متصفح)\n"
        "  ↓ Next.js + React + Tailwind + MediaPipe + TensorFlow.js\n"
        "  ↓ Webcam + MediaRecorder + Web Speech API\n"
        "  ├─ HTTP/REST → Strapi 5 (Port 1337) — SQLite/Postgres — JWT + Nodemailer\n"
        "  └─ WebSocket → FastAPI (Port 8000) — MediaPipe + OpenCV — DTW Matching\n"
        "                    ↕ gesture_db.json"
    )
    add_para_rtl(doc, arch, size=10)

    footer = doc.add_paragraph()
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    fr = footer.add_run("— نهاية التقرير — SignSight © 2026")
    fr.font.size = Pt(9)
    fr.font.color.rgb = RGBColor(150, 150, 150)
    fr.font.name = "Arial"

    doc.save(OUTPUT)
    return OUTPUT


if __name__ == "__main__":
    path = build_document()
    print(f"Created: {path}")
