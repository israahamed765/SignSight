# -*- coding: utf-8 -*-
"""Generate first-person Arabic project presentation script (Word)."""

from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

OUTPUT = (
    Path(__file__).resolve().parent.parent
    / "SignSight-شرح-المشروع-للعرض.docx"
)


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


def add_para_rtl(doc, text, bold=False, size=11, align=WD_ALIGN_PARAGRAPH.RIGHT, italic=False):
    p = doc.add_paragraph()
    p.alignment = align
    run = p.add_run(text)
    run.font.name = "Arial"
    run._element.rPr.rFonts.set(qn("w:cs"), "Arial")
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    set_rtl(p)
    return p


def add_quote_rtl(doc, text):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run = p.add_run(f"«{text}»")
    run.font.name = "Arial"
    run._element.rPr.rFonts.set(qn("w:cs"), "Arial")
    run.font.size = Pt(11)
    run.italic = True
    run.font.color.rgb = RGBColor(13, 148, 136)
    set_rtl(p)
    return p


def add_bullets_rtl(doc, items, size=11):
    for item in items:
        p = doc.add_paragraph(style="List Bullet")
        p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        run = p.add_run(item)
        run.font.name = "Arial"
        run._element.rPr.rFonts.set(qn("w:cs"), "Arial")
        run.font.size = Pt(size)
        set_rtl(p)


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

    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    tr = title.add_run("SignSight")
    tr.bold = True
    tr.font.size = Pt(28)
    tr.font.color.rgb = RGBColor(13, 148, 136)
    tr.font.name = "Arial"

    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sr = sub.add_run("نص عرض تقديمي — أشرح مشروعي بنفسي")
    sr.font.size = Pt(16)
    sr.font.name = "Arial"

    meta = doc.add_paragraph()
    meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
    mr = meta.add_run(
        "منصة ذكية لترجمة وتعلّم لغة الإشارة العربية | جاهز للقراءة أمام اللجنة"
    )
    mr.font.size = Pt(11)
    mr.font.color.rgb = RGBColor(100, 100, 100)
    mr.font.name = "Arial"
    doc.add_paragraph()

    # --- Opening ---
    add_heading_rtl(doc, "المقدمة — ماذا أقول في البداية؟", 1)
    add_quote_rtl(
        doc,
        "السلام عليكم. اسم مشروعي SignSight، وهو منصة ويب ذكية تهدف إلى "
        "ترجمة وتعلّم لغة الإشارة العربية باستخدام الذكاء الاصطناعي والكاميرا. "
        "فكرت في هذا المشروع لأن التواصل بين السامعين وذوي الإعاقة السمعية "
        "يحتاج أدوات عربية عملية وسهلة الوصول.",
    )
    add_para_rtl(
        doc,
        "أنا بنيت المشروع كمنصة متكاملة وليس مجرد صفحة واحدة: فيها تسجيل دخول، "
        "دروس، اختبارات، قاموس، وترجمة مباشرة من الكاميرا. "
        "المستخدم يقدر يتعلّم الإشارات ويجرّب الترجمة الحية في نفس المكان.",
    )

    # --- Problem ---
    add_heading_rtl(doc, "1. لماذا اخترت هذا المشروع؟", 1)
    add_para_rtl(doc, "المشكلة التي حاولت أحلّها:", bold=True)
    add_bullets_rtl(
        doc,
        [
            "قلة المنصات العربية المتخصصة في لغة الإشارة.",
            "صعوبة التواصل اليومي بين السامعين وغير السامعين.",
            "اعتماد بعض الحلول على ترجمة نصية فقط بدون فهم حركة اليد.",
            "غياب نظام يسمح للمستخدم بتدريب إشاراته الخاصة واستخدامها لاحقاً.",
        ],
    )
    add_quote_rtl(
        doc,
        "لذلك قررت أبني SignSight: منصة تجمع بين التعلّم والترجمة المباشرة، "
        "وتعتمد على تحليل حركة اليد وليس فقط على الصورة.",
    )

    # --- Goals ---
    add_heading_rtl(doc, "2. أهداف مشروعي", 1)
    add_bullets_rtl(
        doc,
        [
            "بناء واجهة عربية سهلة وحديثة (RTL + Dark Mode).",
            "تمكين المستخدم من تعلّم الإشارات عبر دروس واختبارات.",
            "توفير ترجمة مباشرة من الكاميرا إلى كلمة/حرف.",
            "السماح بتدريب النظام على إشارات جديدة عبر رفع فيديو.",
            "حفظ تقدّم المستخدم وجلساته في قاعدة بيانات.",
        ],
    )

    # --- Architecture ---
    add_heading_rtl(doc, "3. كيف بنيت المشروع؟ (البنية العامة)", 1)
    add_para_rtl(
        doc,
        "قسمت المشروع إلى ثلاث طبقات تعمل معاً. هذا القرار كان مقصوداً "
        "لأن كل جزء له مهمة مختلفة:",
    )
    add_table(
        doc,
        ["الطبقة", "التقنية", "لماذا اخترتها؟"],
        [
            [
                "الواجهة",
                "Next.js 16 + React 19",
                "سريعة، حديثة، وتدعم SSR وApp Router — مناسبة لتطبيق ويب كبير",
            ],
            [
                "الباك إند",
                "Strapi 5",
                "CMS جاهز للمستخدمين والصلاحيات والفيديوهات بدون بناء API من الصفر",
            ],
            [
                "الذكاء الاصطناعي",
                "FastAPI + Python",
                "أفضل لمعالجة الفيديو وMediaPipe وWebSocket للترجمة الحية",
            ],
        ],
        col_widths=[3, 4.5, 8.5],
    )
    add_quote_rtl(
        doc,
        "أشغّل الثلاثة معاً بأمر واحد: npm run dev — "
        "الواجهة على 3000، Strapi على 1337، وFastAPI على 8000.",
    )

    # --- Frontend ---
    add_heading_rtl(doc, "4. الواجهة الأمامية — ماذا استخدمت؟", 1)

    add_heading_rtl(doc, "Next.js و React", 2)
    add_para_rtl(
        doc,
        "استخدمت Next.js لأنه يعطيني تنظيم واضح للصفحات (App Router)، "
        "وأداء جيد، وسهولة في نشر المشروع لاحقاً. "
        "React 19 استخدمته لبناء واجهة تفاعلية: كاميرا، نماذج، لوحة تحكم.",
    )

    add_heading_rtl(doc, "Tailwind CSS + shadcn", 2)
    add_para_rtl(
        doc,
        "Tailwind سرّعت تصميم الواجهة بدون كتابة CSS طويل. "
        "shadcn و lucide-react أعطوني مكوّنات جاهزة وأيقونات احترافية. "
        "next-themes أضفتها لدعم الوضع الفاتح والداكن.",
    )

    add_heading_rtl(doc, "React Query + Axios", 2)
    add_para_rtl(
        doc,
        "Axios للاتصال بـ Strapi API. "
        "React Query لإدارة البيانات القادمة من السيرفر (الدروس، القاموس، التقدّم) "
        "بحيث الصفحة تتحدّث بدون إعادة تحميل كاملة.",
    )

    add_heading_rtl(doc, "React Hook Form + Zod", 2)
    add_para_rtl(
        doc,
        "استخدمتهم في تسجيل الدخول، إنشاء الحساب، وصفحة التواصل — "
        "للتحقق من صحة البيانات قبل الإرسال وعرض رسائل خطأ واضحة بالعربي.",
    )

    add_heading_rtl(doc, "MediaPipe في المتصفح", 2)
    add_para_rtl(
        doc,
        "في صفحة الترجمة المباشرة، الكاميرا تعمل في المتصفح وMediaPipe Hands "
        "يكتشف 21 نقطة على كل يد. أنا لا أرسل الفيديو كاملاً للسيرفر — "
        "أرسل أرقام المفاصل فقط (126 رقم) عبر WebSocket. "
        "هذا أسرع وأخف على الشبكة.",
    )

    # --- Backend ---
    add_heading_rtl(doc, "5. الباك إند — لماذا Strapi؟", 1)
    add_para_rtl(
        doc,
        "بدل ما أبني باك إند من الصفر، استخدمت Strapi 5 كـ Headless CMS:",
    )
    add_bullets_rtl(
        doc,
        [
            "نظام مستخدمين وجلسات JWT جاهز (Users & Permissions).",
            "رفع وإدارة الفيديوهات من لوحة Admin.",
            "Content Types مرنة: دروس، اختبارات، قاموس، رسائل تواصل.",
            "REST API جاهز للواجهة الأمامية.",
            "SQLite محلياً للتطوير، مع دعم PostgreSQL للنشر.",
        ],
    )
    add_para_rtl(doc, "أهم الجداول التي أنشأتها:", bold=True)
    add_table(
        doc,
        ["الجدول", "الوظيفة"],
        [
            ["saved-translation", "فيديوهات التدريب + نقاط اليد المستخرجة"],
            ["user-progress", "تقدّم المستخدم في الدروس"],
            ["lesson / quiz", "محتوى التعلّم والاختبارات"],
            ["contact", "رسائل صفحة تواصل معنا"],
        ],
        col_widths=[5, 11.5],
    )

    # --- AI ---
    add_heading_rtl(doc, "6. الذكاء الاصطناعي — قلب المشروع", 1)

    add_heading_rtl(doc, "لماذا MediaPipe؟", 2)
    add_quote_rtl(
        doc,
        "MediaPipe مكتبة Google لرؤية الحاسوب. اخترتها لأنها دقيقة في تتبّع "
        "21 مفصل لليد، وتعمل في المتصفح وفي Python، ومجانية.",
    )

    add_heading_rtl(doc, "لماذا لا أستخدم صورة خام أو CSV؟", 2)
    add_para_rtl(
        doc,
        "في البداية فكرت أخزّن x,y,z مباشرة من MediaPipe في CSV، "
        "لكن اكتشفت مشكلة: لو تحركت يدي يمين أو يسار الكادر تتغير الأرقام "
        "مع أن الإشارة نفسها. لذلك طبّقت تطبيعاً:",
    )
    add_bullets_rtl(
        doc,
        [
            "المعصم = نقطة الأصل (0,0,0).",
            "قسمة على حجم اليد — ثبات ضد البعد عن الكاميرا.",
            "محاذاة زاوية اليد — ثبات ضد دوران الذراع.",
            "63 رقم لكل يد، 126 لليدين.",
            "20 إطاراً لكل حركة (sequence).",
        ],
    )

    add_heading_rtl(doc, "لماذا DTW وليس نموذج Deep Learning ضخم؟", 2)
    add_para_rtl(
        doc,
        "استخدمت DTW (Dynamic Time Warping) لمقارنة تسلسل الحركة الحية "
        "مع الفيديوهات المُدرَّبة. اخترت هذا النهج لأنه:",
    )
    add_bullets_rtl(
        doc,
        [
            "لا يحتاج GPU قوي أو dataset ضخم في البداية.",
            "يسمح للمستخدم بتدريب إشارة جديدة برفع فيديو فقط.",
            "شفاف — أقدر أشرح للجنة كيف يتم التطابق.",
            "مناسب لمشروع تخرج عملي يمكن توسيعه لاحقاً.",
        ],
    )

    add_heading_rtl(doc, "مسار التدريب", 2)
    add_bullets_rtl(
        doc,
        [
            "المستخدم يسجّل فيديو إشارة من صفحة التدريب.",
            "Strapi يحفظ الفيديو ويرسل رابطه لـ FastAPI.",
            "FastAPI يحلّل كل إطار بـ MediaPipe ويستخرج الميزات.",
            "النتيجة تُحفظ في Strapi كـ extracted_keypoints (JSON).",
            "عند الترجمة المباشرة، أقارن الحركة الحية مع كل المحفوظ.",
        ],
    )

    # --- Features ---
    add_heading_rtl(doc, "7. ميزات المشروع — أشرحها واحدة واحدة", 1)

    features = [
        (
            "الصفحة الرئيسية ومن نحن",
            "تعريف بالمشروع وأهدافه — واجهة عربية RTL.",
        ),
        (
            "تسجيل الدخول وإنشاء حساب",
            "Strapi JWT + نماذج محمية. دعمت Google/Facebook OAuth.",
        ),
        (
            "لوحة التحكم",
            "مركز المستخدم: دروس، تمرين، اختبار، قاموس، ملف شخصي.",
        ),
        (
            "التعلّم (Learning)",
            "دروس منظمة مع تتبّع التقدّم في user-progress.",
        ),
        (
            "الاختبارات (Quiz)",
            "أسئلة تفاعلية لقياس فهم الإشارات.",
        ),
        (
            "الترجمة المباشرة",
            "كاميرا + MediaPipe + WebSocket → كلمة + نسبة ثقة.",
        ),
        (
            "صفحة التدريب",
            "رفع 5 فيديوهات لكل كلمة لتعليم النظام إشارة جديدة.",
        ),
        (
            "القاموس الذكي",
            "عرض الإشارات المحفوظة مع فيديو وصورة.",
        ),
        (
            "النطق الصوتي",
            "Web Speech API ينطق الكلمة المترجمة بالعربية.",
        ),
        (
            "تواصل معنا",
            "نموذج يرسل رسائل للإدارة عبر Strapi.",
        ),
    ]
    for name, desc in features:
        add_para_rtl(doc, name, bold=True)
        add_para_rtl(doc, desc)

    # --- Demo script ---
    add_heading_rtl(doc, "8. سيناريو العرض التوضيحي (Demo)", 1)
    add_para_rtl(doc, "هذا ترتيب مقترح أثناء العرض أمام اللجنة:", bold=True)

    demo_steps = [
        (
            "الخطوة 1 — الصفحة الرئيسية",
            "«هذه الواجهة الرئيسية لـ SignSight. المنصة عربية بالكامل وتدعم الوضع الداكن.»",
        ),
        (
            "الخطوة 2 — تسجيل الدخول",
            "«أنشأت حساباً مسبقاً. نظام المصادقة مبني على Strapi مع JWT.»",
        ),
        (
            "الخطوة 3 — لوحة التحكم",
            "«من هنا يصل المستخدم للدروس، الاختبارات، والترجمة المباشرة.»",
        ),
        (
            "الخطوة 4 — التدريب",
            "«سجّلت فيديوهات لحروف وكلمات. FastAPI يحلّلها ويستخرج 21 مفصل لكل يد.»",
        ),
        (
            "الخطوة 5 — الترجمة المباشرة",
            "«أفتح الكاميرا وأؤدي الإشارة. النظام يطابق الحركة ويعرض الكلمة ونسبة الثقة.»",
        ),
        (
            "الخطوة 6 — الشرح التقني",
            "«لا نرسل الفيديو — نرسل 126 رقم يمثل شكل اليد بعد تطبيع. المطابقة بـ DTW.»",
        ),
    ]
    for step, quote in demo_steps:
        add_para_rtl(doc, step, bold=True)
        add_quote_rtl(doc, quote)

    # --- Challenges ---
    add_heading_rtl(doc, "9. تحديات واجهتها وكيف حلّيتها", 1)
    add_table(
        doc,
        ["التحدي", "الحل"],
        [
            ["تكرار نفس الحرف في الترجمة", "cooldown + انتظار إنزال اليد بين الإشارات"],
            ["403 في نموذج التواصل", "فصل مسارات API العامة عن JWT"],
            ["موضع اليد يغيّر الأرقام", "تطبيع: معصم + scale + محاذاة"],
            ["تشغيل 3 سيرفرات", "concurrently + start.ps1"],
            ["عرض المشروع للجمهور", "Cloudflare Tunnel مجاني"],
        ],
        col_widths=[5.5, 11],
    )

    # --- Tech summary table ---
    add_heading_rtl(doc, "10. ملخص التقنيات (للسؤال: ماذا استخدمت؟)", 1)
    add_table(
        doc,
        ["المجال", "التقنيات"],
        [
            ["Frontend", "Next.js, React, Tailwind, shadcn, React Query, Axios"],
            ["Backend", "Strapi 5, SQLite/PostgreSQL, JWT, Nodemailer"],
            ["AI", "Python, FastAPI, MediaPipe, OpenCV, NumPy, DTW"],
            ["Realtime", "WebSocket, react-webcam, MediaPipe Hands"],
            ["Auth", "Strapi Users, Google/Facebook OAuth"],
            ["Deploy", "Docker, GCP scripts, Cloudflare Tunnel"],
        ],
        col_widths=[3.5, 13],
    )

    # --- Future ---
    add_heading_rtl(doc, "11. التطوير المستقبلي", 1)
    add_bullets_rtl(
        doc,
        [
            "توسيع dataset الإشارات العربية.",
            "دمج نموذج Deep Learning لاحقاً مع DTW.",
            "تطبيق موبايل (React Native).",
            "نشر كامل على سحابة (GCP / Railway).",
            "دعم جمل كاملة وليس حروفاً فقط.",
        ],
    )

    # --- Closing ---
    add_heading_rtl(doc, "12. الخاتمة — ماذا أقول في النهاية؟", 1)
    add_quote_rtl(
        doc,
        "في الختام، SignSight منصة عربية تجمع التعلّم والترجمة المباشرة "
        "بلغة الإشارة. استخدمت Next.js للواجهة، Strapi للبيانات، "
        "وFastAPI مع MediaPipe للذكاء الاصطناعي. "
        "المشروع قابل للتوسع ويمكن نشره واستخدامه فعلياً. "
        "شكراً لاستماعكم — يسعدني الإجابة عن أي سؤال.",
    )

    add_heading_rtl(doc, "13. أسئلة متوقعة من اللجنة + إجابات جاهزة", 1)
    qa = [
        (
            "لماذا لم تستخدم TensorFlow فقط؟",
            "MediaPipe متخصص في تتبّع اليد وأسرع للتطبيق. "
            "TensorFlow موجود في المشروع لكن DTW أنسب لمرحلة التدريب بالفيديو.",
        ),
        (
            "كيف تضمن الدقة؟",
            "تدريب بعدة فيديوهات لكل إشارة + تطبيع المفاصل + DTW + عرض نسبة الثقة.",
        ),
        (
            "هل يعمل بدون إنترنت؟",
            "محلياً نعم. للنشر يحتاج سيرفر للـ API وFastAPI.",
        ),
        (
            "كم مفصل تتتبعه؟",
            "21 مفصل لكل يد — 42 لليدين — نخزّن 126 رقم بعد التطبيع.",
        ),
        (
            "أين تُحفظ البيانات؟",
            "Strapi SQLite/PostgreSQL + JSON للـ keypoints + ملفات .npy في FastAPI.",
        ),
    ]
    for q, a in qa:
        add_para_rtl(doc, f"س: {q}", bold=True)
        add_para_rtl(doc, f"ج: {a}")

    doc.add_paragraph()
    add_para_rtl(
        doc,
        "ملاحظة: عدّلي اسمك وجامعتك في الصفحة الأولى قبل الطباعة.",
        size=9,
        italic=True,
        align=WD_ALIGN_PARAGRAPH.CENTER,
    )

    return doc


def main():
    doc = build_document()
    doc.save(OUTPUT)
    print(f"Saved: {OUTPUT}")


if __name__ == "__main__":
    main()
