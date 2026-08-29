# -*- coding: utf-8 -*-
"""إكمال ملف الشرح التقني SignSight (عربي RTL) للنسخة المنسّقة الناقصة."""
from __future__ import annotations

import os
import shutil
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

OUT_DOWNLOADS = r"C:\Users\HP\Downloads\SignSight_الشرح_التقني_منسق_مكتمل.docx"
OUT_DOCS = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "SignSight_الشرح_التقني_منسق_مكتمل.docx",
)
# تحديث الملف الأصلي أيضاً بنسخة احتياطية
SRC_ORIGINAL = r"C:\Users\HP\Downloads\SignSight_الشرح_التقني_منسق.docx"


def set_run_rtl(run):
    r_pr = run._element.get_or_add_rPr()
    rtl = OxmlElement("w:rtl")
    r_pr.append(rtl)


def set_para_rtl(paragraph):
    p_pr = paragraph._element.get_or_add_pPr()
    bidi = OxmlElement("w:bidi")
    bidi.set(qn("w:val"), "1")
    p_pr.append(bidi)
    paragraph.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    paragraph.paragraph_format.space_after = Pt(8)
    paragraph.paragraph_format.line_spacing = 1.35


def style_run(run, size=12, bold=False, color=None):
    run.bold = bold
    run.font.size = Pt(size)
    run.font.name = "Arial"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "Arial")
    if color:
        run.font.color.rgb = color
    set_run_rtl(run)


def add_heading(doc, text, level=1):
    p = doc.add_heading(text, level=level)
    set_para_rtl(p)
    for run in p.runs:
        set_run_rtl(run)
        run.font.name = "Arial"
    return p


def add_para(doc, text, bold=False, size=12):
    p = doc.add_paragraph()
    set_para_rtl(p)
    run = p.add_run(text)
    style_run(run, size=size, bold=bold)
    return p


def add_bullet(doc, text, size=12):
    p = doc.add_paragraph(style="List Bullet")
    set_para_rtl(p)
    # امسح النص الافتراضي وأعد كتابته بخط عربي
    for r in list(p.runs):
        r.text = ""
    run = p.add_run(text)
    style_run(run, size=size)
    return p


def add_table(doc, headers, rows):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.style = "Table Grid"
    for i, h in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.text = ""
        p = cell.paragraphs[0]
        set_para_rtl(p)
        run = p.add_run(h)
        style_run(run, size=11, bold=True)
    for r_i, row in enumerate(rows):
        for c_i, val in enumerate(row):
            cell = table.rows[r_i + 1].cells[c_i]
            cell.text = ""
            p = cell.paragraphs[0]
            set_para_rtl(p)
            run = p.add_run(val)
            style_run(run, size=10)
    doc.add_paragraph()


def build():
    doc = Document()
    for section in doc.sections:
        section.top_margin = Cm(2)
        section.bottom_margin = Cm(2)
        section.left_margin = Cm(2.2)
        section.right_margin = Cm(2.2)

    # —— العنوان ——
    add_heading(doc, "شرح مشروع SignSight والمصطلحات التقنية — نسخة مكتملة", 0)
    add_para(
        doc,
        "ملف مخصّص للجنة المناقشة: يشرح الترجمة المباشرة، التدريب، المعمارية، منصة الصفوف، الجلسات المباشرة، المشاكل والحلول، وأسئلة متوقعة.",
        bold=True,
        size=12,
    )
    add_para(doc, "SignSight | شرح تقني شامل للعرض الشفهي أمام اللجنة", size=11)

    # —— 1 مقدمة (من الملف الأصلي موسّعة) ——
    add_heading(doc, "1. افتتاحية العرض أمام اللجنة", 1)
    add_para(
        doc,
        "السلام عليكم أعضاء اللجنة المحترمين. اليوم سأشرح الجزء التقني المسؤول عن تدريب الإشارات وترجمتها مباشرة داخل نظام SignSight، "
        "وهو من أهم أجزاء المشروع لأنه يحوّل حركة اليد إلى نص مفهوم باستخدام الذكاء الاصطناعي وتقنيات رؤية الحاسوب (Computer Vision). "
        "يعمل النظام على مرحلتين مترابطتين: (أ) تدريب الإشارة عبر رفع فيديوهات، و(ب) الترجمة المباشرة من الكاميرا. "
        "إلى جانب ذلك يوفّر المشروع منصة تعليمية متكاملة (LMS) لأستاذ وطالب: دروس، قاموس، اختبارات، واجبات، إشعارات، مجتمع صف، وجلسات مباشرة.",
    )

    # —— 2 فكرة المشروع ——
    add_heading(doc, "2. فكرة المشروع باختصار", 1)
    add_para(
        doc,
        "SignSight منصة ويب لتمكين التواصل وفهم لغة الإشارة العربية. الاتجاه الأساسي في الترجمة هو: من الإشارة (فيديو/كاميرا) إلى نص عربي (وأحياناً نطق)، "
        "وليس من نص إلى فيديو إشارة. الهدف العملي: مساعدة غير الأصم على فهم ما يقوله الأصم عبر الكاميرا، ومساعدة المتعلمين عبر محتوى تعليمي منظم.",
    )
    add_bullet(doc, "ترجمة مباشرة: كاميرا → ميزات → مطابقة → كلمة + نسبة ثقة.")
    add_bullet(doc, "تدريب قوالب: رفع فيديوهات لكل كلمة/حرف وتحويلها إلى تسلسل ميزات محفوظ.")
    add_bullet(doc, "منصة صفوف: إدارة تعليم ومتابعة بين أستاذ وطلاب.")

    # —— 3 المعمارية ——
    add_heading(doc, "3. البنية المعمارية (ثلاث طبقات)", 1)
    add_para(doc, "فصلنا النظام إلى ثلاث طبقات مستقلة تقريباً، كل طبقة لها مسؤولية واضحة:", bold=True)
    add_table(
        doc,
        ["الطبقة", "التقنية", "المسؤولية"],
        [
            [
                "Frontend",
                "Next.js / React",
                "الواجهات، الكاميرا، MediaPipe في المتصفح، إرسال الميزات، لوحات الطالب/الأستاذ",
            ],
            [
                "CMS / Backend",
                "Strapi (Node.js)",
                "المستخدمون، JWT، المحتوى، القاموس، الواجبات، الإشعارات، الجلسات، API",
            ],
            [
                "AI Engine",
                "FastAPI (Python)",
                "استخراج/تطبيع الميزات من الفيديو، DTW، الترجمة عبر WebSocket /ws/translate",
            ],
        ],
    )
    add_para(
        doc,
        "لماذا هذا الفصل؟ لأن رؤية الحاسوب تحتاج Python ومكتبات رقمية، بينما إدارة المحتوى والمستخدمين أنسب في CMS، والواجهة تحتاج أداء وتجربة استخدام حديثة. "
        "هذا يقلل التعقيد ويسهّل الصيانة والتطوير.",
    )
    add_para(doc, "منافذ التشغيل المحلية المعتادة:", bold=True)
    add_bullet(doc, "الواجهة: http://localhost:3000")
    add_bullet(doc, "Strapi: http://localhost:1337")
    add_bullet(doc, "FastAPI: http://localhost:8000  (فحص الصحة: /health ، الترجمة: WebSocket /ws/translate)")

    # —— 4 مسار التدريب ——
    add_heading(doc, "4. المرحلة الأولى — تدريب الإشارة (رفع الفيديوهات)", 1)
    add_para(
        doc,
        "في صفحة رفع/تدريب الإشارات يقوم المستخدم أو المعلّم بإدخال الكلمة أو الحرف بلغة الإشارة (مثل حرف «ع» أو كلمة «قلب»)، "
        "ثم يسجّل عدة فيديوهات قصيرة لنفس الإشارة. السماح بعدة عينات (حتى حوالي خمسة فيديوهات للكلمة) يجعل النظام يتعلّم أشكالاً وسرعات مختلفة وليس عينة واحدة فقط.",
    )
    add_para(doc, "ماذا يحدث بعد الرفع؟", bold=True)
    add_bullet(doc, "لا يُعتمد الفيديو الخام وحده كقالب نهائي للمطابقة.")
    add_bullet(doc, "يُرسل للمعالجة على محرك الذكاء الاصطناعي (FastAPI).")
    add_bullet(doc, "MediaPipe يكتشف اليد ويستخرج Hand Landmarks (21 نقطة لكل يد).")
    add_bullet(doc, "يُطبَّق Normalization (تطبيع) على الإحداثيات.")
    add_bullet(doc, "يُبنى Sequence من إطارات متتالية (حوالي 20 إطاراً بعد إعادة أخذ العينات).")
    add_bullet(doc, "تُحفظ البيانات (JSON / قاعدة القوالب) مع الكلمة وعدد الأيدي (يد واحدة أو يدان).")
    add_para(
        doc,
        "ملاحظة مهمة للجنة: المسار الحالي ليس شبكة عصبية عميقة ثقيلة تتدرّب لأيام؛ هو مطابقة قوالب حركية (Template Matching) باستخدام DTW مع طبقات قواعد هندسية. "
        "هذا اختيار عملي لمشروع تخرج يشتغل محلياً بسرعة ويمكن شرحه بوضوح.",
    )

    # —— 5 MediaPipe والتطبيع ——
    add_heading(doc, "5. MediaPipe ونقاط اليد والتطبيع", 1)
    add_para(
        doc,
        "MediaPipe (من Google) مكتبة رؤية حاسوب. نموذج Hands يستخرج حتى 21 نقطة مرجعية لكل يد تمثل المفاصل (أطراف الأصابع، العقد، المعصم). "
        "لكل نقطة إحداثيات x و y و z. لكن القيم الخام تتأثر بمكان اليد في الإطار، قربها من الكاميرا، وزاوية الدوران؛ لذلك لا نخزّنها كما هي.",
    )
    add_para(doc, "أنواع التطبيع التي نشرحها للجنة:", bold=True)
    add_bullet(doc, "Translation Normalization: جعل المعصم (Wrist) نقطة الأصل لإلغاء مكان اليد داخل الصورة.")
    add_bullet(doc, "Scale Normalization: قسمة الإحداثيات على مقياس اليد لإلغاء تأثير القرب/البُعد.")
    add_bullet(doc, "Rotation Normalization (Canonical): تدوير اليد لاتجاه موحّد لتقليل أثر ميلان الكاميرا.")
    add_para(
        doc,
        "بعد التطبيع نركّز على «شكل الإشارة» لا على أين ظهرت في الشاشة. ولأن لغة الإشارة حركة عبر الزمن، لا نعتمد إطاراً واحداً (Frame) بل Sequence.",
    )

    # —— 6 متجه 138 ——
    add_heading(doc, "6. متجه الميزات Feature Vector — لماذا 138 بُعداً؟", 1)
    add_para(
        doc,
        "في الواجهة الأمامية (handFeatures.js) يُحوَّل كل إطار كاميرا إلى متجه رقمي واحد يُرسل عبر WebSocket بدل إرسال صور خام. هذا أخف وأسرع ويحمي الخصوصية نسبياً (نرسل أرقاماً لا فيديو كاملاً).",
    )
    add_table(
        doc,
        ["المكوّن", "الحجم", "المعنى"],
        [
            ["يد يسار مطبّعة", "63", "21 نقطة × 3 إحداثيات (x,y,z)"],
            ["يد يمين مطبّعة", "63", "21 نقطة × 3"],
            ["علاقة بين اليدين Inter-Hand", "4", "فرق مواقع المعصمين + مسافة تقريبية"],
            ["علاقة اليد بالوجه Face-Relative", "8", "قرب اليد من الفم/الأنف ومقياس الوجه"],
            ["المجموع", "138", "متجه إطار واحد للترجمة المباشرة"],
        ],
    )
    add_para(
        doc,
        "إذا وُجدت يد واحدة فقط تُملأ يد الأخرى بالأصفار. ميزات الوجه تساعد في تمييز إشارات تعتمد على موقع اليد بالنسبة للوجه (قريبة من الفم مثلاً).",
    )

    # —— 7 الترجمة المباشرة ——
    add_heading(doc, "7. المرحلة الثانية — الترجمة المباشرة (Real-Time)", 1)
    add_para(doc, "مسار البيانات الذي يُفضَّل قوله للجنة جملة واحدة:", bold=True)
    add_para(
        doc,
        "الكاميرا → MediaPipe (يد ± وجه) → تطبيع → متجه 138 → WebSocket → تجميع Sequence → قص السكون → إعادة أخذ عينات → DTW مقابل القوالب → قواعد أصابع/ثقة → عرض الكلمة أو رفض النتيجة.",
        bold=True,
        size=11,
    )
    add_para(doc, "تفاصيل الخطوات على الخادم:", bold=True)
    add_bullet(doc, "WebSocket /ws/translate يستقبل الميزات بشكل متكرر (حوالي كل 80–100ms) دون إعادة تحميل الصفحة.")
    add_bullet(doc, "تجميع إطارات كافية قبل المطابقة (حد أدنى عملي قبل محاولة DTW).")
    add_bullet(doc, "قص بدايات/نهايات هادئة (التحضير والرجوع) حتى لا تدخل كضجيج.")
    add_bullet(doc, "ضغط/إعادة أخذ عينات إلى طول ثابت تقريباً 20 إطاراً وفق طاقة الحركة (Motion Energy) وليس الزمن فقط.")
    add_bullet(doc, "مقارنة بـ Dynamic Time Warping (DTW) مع القوالب المخزّنة.")
    add_bullet(doc, "حساب Confidence Score؛ إن انخفضت الثقة لا تُعرض ترجمة خاطئة.")
    add_bullet(doc, "طبقة Post-Processing: قواعد انفتاح الأصابع واتجاه الكف لإعادة ترتيب المرشحين المتشابهين (مثل ألف/باء).")
    add_bullet(doc, "Cooldown قصير بعد ترجمة ناجحة حتى لا تتكرر نفس الكلمة أثناء استمرار الحركة.")
    add_bullet(doc, "فلتر عدد الأيدي: لا نقارن إشارة «يدين» مع قوالب «يد واحدة» إن أمكن، لتقليل الخلط (مثل قلب × ع).")

    # —— 8 DTW ——
    add_heading(doc, "8. لماذا DTW وليس مقارنة إطار بإطار؟", 1)
    add_para(
        doc,
        "المستخدم قد يؤدي الإشارة أسرع أو أبطأ من فيديو التدريب. المقارنة الصلبة زمنياً تفشل بسهولة. "
        "DTW يسمح بمطابقة مسارين مختلفين في السرعة عبر «تمديد/ضغط» الزمن ديناميكياً، لذلك مناسب جداً للحركات الإيمائية.",
    )

    # —— 9 مشاكل وحلول ——
    add_heading(doc, "9. مشاكل حقيقية ظهرت أثناء التطوير والحلول", 1)
    add_table(
        doc,
        ["المشكلة", "السبب التقني", "الحل"],
        [
            [
                "خلط حرف الألف والباء",
                "تشابه شكلي كبير (فرق إصبع) + اعتماد DTW وحده على الشكل العام",
                "قواعد أصابع صريحة + بصمة كف بعد DTW",
            ],
            [
                "خلط إشارة يدين مع يد واحدة",
                "الكاميرا ترى يداً واحدة فيبدأ البحث في قوالب اليد الواحدة",
                "حفظ عدد الأيدي + فلترة المرشحين + عتبة ثقة أصرم",
            ],
            [
                "ترجمة أثناء التحضير/الرجوع",
                "إطارات السكون تدخل التسلسل",
                "قص حسب طاقة الحركة",
            ],
            [
                "حساسية زاوية التصوير",
                "تغيّر إحداثيات مطلقة",
                "تطبيع دوران + زوايا مفاصل داخلية",
            ],
            [
                "تكرار نفس الكلمة",
                "استمرارية الحركة بعد النجاح",
                "Cooldown + طلب إنزال اليد قبل التالية",
            ],
            [
                "ضياع لحظة سريعة عند الضغط لـ 20 إطاراً",
                "أخذ عينات منتظم زمنياً فقط",
                "Adaptive sampling حسب طاقة الحركة",
            ],
        ],
    )

    # —— 10 LMS ——
    add_heading(doc, "10. منصة الصفوف التعليمية (LMS) — الجزء الناقص غالباً في الشرح", 1)
    add_para(
        doc,
        "SignSight ليست صفحة ترجمة فقط؛ فيها نظام تعلّم متكامل يخدم مسارين: تعلّم ذاتي، وصفّ بإشراف أستاذ.",
    )
    add_para(doc, "صلاحيات رئيسية:", bold=True)
    add_bullet(doc, "الأستاذ: دروس، واجبات، جلسات مباشرة، قاموس تدريب، ترجمة مباشرة، مجتمع صف، متابعة الطلاب.")
    add_bullet(doc, "الطالب: تسجيل عند أستاذ، جدول، دروس، واجبات، إشعارات، دخول الجلسة عند كونها Live، مجتمع الصف.")
    add_para(doc, "متابعة تعليمية مهمة للجنة:", bold=True)
    add_bullet(doc, "الواجبات: من سلّم / من لم يسلّم من المسجّلين.")
    add_bullet(doc, "الدروس: من فتح المشاهدة / من لم يفتح.")
    add_bullet(doc, "الجلسات: تسجيل حضور عند دخول الغرفة أثناء الحالة live.")
    add_bullet(doc, "الإشعارات: جلسة مجدولة، جلسة بدأت، واجب جديد…")

    # —— 11 جلسات Jitsi ——
    add_heading(doc, "11. الجلسات المباشرة (شبيهة بـ Zoom داخل المنصة)", 1)
    add_para(
        doc,
        "مهم جداً قولها للجنة: ليست Zoom التجاري. هي غرفة فيديو مباشرة مدمجة باستخدام Jitsi Meet External API داخل صفحات SignSight.",
        bold=True,
    )
    add_para(doc, "التدفق:", bold=True)
    add_bullet(doc, "الأستاذ ينشئ جلسة (عنوان + موعد) → حالة scheduled + roomCode فريد.")
    add_bullet(doc, "عند الفتح → حالة live + إشعار للطلاب المسجّلين.")
    add_bullet(doc, "الطالب يدخل فقط إذا الجلسة live ومرتبط بالأستاذ.")
    add_bullet(doc, "الواجهة تضمّن غرفة meet.jit.si داخل الصفحة (كاميرا/ميكروفون/رفع يد/دردشة/عرض شبكي).")
    add_bullet(doc, "عند الإنهاء → حالة ended ولا يعود الدخول كجلسة مباشرة.")
    add_para(
        doc,
        "التقسيم: SignSight يدير الصلاحيات والحالة والإشعارات؛ Jitsi ينقل الصوت والصورة عبر WebRTC. هذا دمج عملي دون بناء سيرفر مؤتمرات من الصفر.",
    )

    # —— 12 أمن وصلاحيات ——
    add_heading(doc, "12. المستخدمون والأمان باختصار", 1)
    add_bullet(doc, "المصادقة عبر Strapi Users-Permissions مع JWT.")
    add_bullet(doc, "فصل أدوار (أستاذ / طالب) ومسارات API محمية حسب الدور.")
    add_bullet(doc, "دعوة/تسجيل أستاذ عبر آلية دعوة في نظام الصفوف.")
    add_bullet(doc, "الطالب يرى محتوى وإشعارات مرتبطة بأساتذته المسجّل عندهم.")

    # —— 13 مصطلحات ——
    add_heading(doc, "13. وظيفة المصطلحات الإنجليزية (جدول شامل)", 1)
    add_para(doc, "أكثر مصطلحات قد تُسأل عنها اللجنة (الخمسة الأهم أولاً):", bold=True)
    add_bullet(doc, "MediaPipe: استخراج 21 نقطة من اليد (وأدوات وجه عند الحاجة).")
    add_bullet(doc, "Normalization: توحيد الإحداثيات لتقليل أثر المكان/الحجم/الزاوية.")
    add_bullet(doc, "DTW: مقارنة الحركات مع اختلاف السرعة.")
    add_bullet(doc, "WebSocket: إرسال الميزات لحظياً بدون إعادة تحميل.")
    add_bullet(doc, "Confidence Score: نسبة الثقة قبل قبول الترجمة.")
    add_table(
        doc,
        ["المصطلح", "الوظيفة داخل SignSight"],
        [
            ["MediaPipe", "اكتشاف اليد/الوجه واستخراج النقاط المرجعية."],
            ["Hand Landmarks", "21 نقطة لمفاصل اليد."],
            ["Coordinates (x,y,z)", "موقع كل نقطة."],
            ["Wrist", "المعصم؛ أصل التطبيع."],
            ["Normalization", "توحيد الإحداثيات."],
            ["Translation / Scale / Rotation Norm.", "إلغاء المكان / الحجم / اتجاه اليد."],
            ["Frame", "إطار صورة واحد."],
            ["Sequence", "سلسلة إطارات تمثل الحركة."],
            ["Feature Vector (138-D)", "متجه رقمي لكل إطار يُرسل للمطابقة."],
            ["Inter-Hand Features", "علاقة مكانية بين اليدين."],
            ["Face-Relative Features", "قرب اليد من الفم/الأنف."],
            ["JSON", "صيغة حفظ/نقل البيانات."],
            ["Strapi", "CMS لإدارة البيانات وAPI."],
            ["API / REST", "ربط الواجهة بالخادم الإداري."],
            ["WebSocket", "قناة حية للترجمة."],
            ["DTW", "مطابقة زمنية مرنة."],
            ["Post-Processing", "قواعد بعد DTW لتحسين القرار."],
            ["Confidence Score", "نسبة الثقة."],
            ["Real-Time", "ترجمة مباشرة."],
            ["Frontend / Backend", "واجهة المستخدم / المعالجة والخوادم."],
            ["Next.js / React.js", "بناء وتنظيم الواجهة."],
            ["Node.js", "تشغيل Strapi."],
            ["FastAPI", "محرك الذكاء الاصطناعي والـ WebSocket."],
            ["Computer Vision / AI", "فهم الصورة والحركة وتحويلها لكلمة."],
            ["LMS", "نظام إدارة تعلّم (دروس/واجبات/جلسات)."],
            ["Jitsi Meet", "غرفة فيديو مباشرة مدمجة داخل المنصة."],
            ["WebRTC", "نقل صوت وصورة بين المتصفحات."],
            ["JWT", "رمز مصادقة للمستخدم."],
            ["Cooldown", "تهدئة بعد ترجمة ناجحة لمنع التكرار."],
        ],
    )

    # —— 14 ملفات ——
    add_heading(doc, "14. أهم الملفات إن سُئلتِ أين التنفيذ؟", 1)
    add_bullet(doc, "SignSightfront-main/src/lib/handFeatures.js — بناء متجه 138.")
    add_bullet(doc, "SignSightfront-main/components/HandSkeletonOverlay.jsx — تتبّع اليد ورسم الهيكل.")
    add_bullet(doc, "SignSightfront-main/components/JitsiRoom.jsx — غرفة الجلسة المباشرة.")
    add_bullet(doc, "SignSightbackend/main.py — FastAPI + WebSocket الترجمة ومعالجة الفيديو.")
    add_bullet(doc, "محرك المطابقة (sign_engine وأدوات اليد) — DTW والقواعد والتحسينات.")
    add_bullet(doc, "SignSightbackend/src/api/classroom/... — منطق الصفوف والجلسات والمتابعة.")

    # —— 15 عرض شفهي ——
    add_heading(doc, "15. نص مختصر للعرض الشفهي (حوالي دقيقة ونصف)", 1)
    add_para(
        doc,
        "«SignSight منصة لترجمة لغة الإشارة العربية إلى نص، مع منصة تعليم للأستاذ والطالب. "
        "نستخرج نقاط اليد عبر MediaPipe ونطبّعها ثم نكوّن متجه ميزات يُرسل لحظياً عبر WebSocket. "
        "على FastAPI نطابق الحركة مع قوالب درّبناها من فيديوهات باستخدام DTW، ثم نتحقق بنسبة ثقة وقواعد أصابع حتى لا نعرض ترجمة خاطئة. "
        "واجهتنا مشكلة خلط حروف متشابهة مثل الألف والباء، فحليناها بطبقة قواعد بعد المطابقة وبقص فريمات التحضير. "
        "وفي الجانب التعليمي يدير Strapi المحتوى والصلاحيات، والجلسات المباشرة مدمجة عبر Jitsi داخل الموقع.»",
    )

    # —— 16 أسئلة ——
    add_heading(doc, "16. أسئلة متوقعة من اللجنة وإجابات قصيرة", 1)
    add_para(doc, "س: هل تستخدمون Deep Learning؟", bold=True)
    add_para(
        doc,
        "ج: المسار الحالي مطابقة قوالب بـ DTW مع هندسة ميزات وقواعد. MediaPipe نفسه نموذج مدرّب مسبقاً لاستخراج النقاط، لكن قرار الكلمة عندنا ليس شبكة تصنيف ثقيلة منفصلة.",
    )
    add_para(doc, "س: لماذا WebSocket؟", bold=True)
    add_para(doc, "ج: الترجمة تحتاج تدفقاً مستمراً لعشرات الإطارات في الثانية مع رد فوري؛ طلب/رد HTTP لكل إطار أثقل وأبطأ.")
    add_para(doc, "س: لماذا لا ترسلون الفيديو للسيرفر دائماً؟", bold=True)
    add_para(doc, "ج: نرسل متجه أرقام (138) أخف على الشبكة وأسرع، والاستخراج يتم محلياً في المتصفح.")
    add_para(doc, "س: هل الجلسات Zoom؟", bold=True)
    add_para(doc, "ج: لا؛ Jitsi Meet مدمج داخل SignSight. المنصة تدير الجلسة والصلاحيات، وJitsi ينقل الصوت والصورة.")
    add_para(doc, "س: ما حدود النظام؟", bold=True)
    add_para(
        doc,
        "ج: الدقة تعتمد على الإضاءة ووضوح اليد وجودة العينات؛ ليس مترجماً لجمل لغوية كاملة؛ هو تعرّف قوالب حركات محفوظة. الجلسات المباشرة تحتاج إذناً للكاميرا من المتصفح.",
    )

    # —— 17 خاتمة ——
    add_heading(doc, "17. خاتمة", 1)
    add_para(
        doc,
        "SignSight يجمع رؤية حاسوبية عملية (MediaPipe + تطبيع + متجه 138) مع مطابقة زمنية (DTW) وطبقات قواعد لتحسين الدقة، "
        "إضافة إلى منصة تعليمية حقيقية للمتابعة بين الأستاذ والطالب وجلسات مباشرة مدمجة. "
        "الشرح التقني أمام اللجنة يرتكز على: مسار البيانات، سبب اختيار كل تقنية، والمشاكل التي ظهرت وكيف عُولجت بهندسة واضحة.",
    )
    add_para(doc, "— نهاية الشرح التقني المكتمل —", bold=True)
    add_para(doc, "مشروع SignSight | للجنة المناقشة")

    # حفظ
    os.makedirs(os.path.dirname(OUT_DOCS), exist_ok=True)
    doc.save(OUT_DOWNLOADS)
    shutil.copy2(OUT_DOWNLOADS, OUT_DOCS)

    # نسخة احتياطية للأصلي ثم استبدال بمحتوى مكتمل إن أمكن
    if os.path.isfile(SRC_ORIGINAL):
        bak = SRC_ORIGINAL.replace(".docx", "_نسخة_قديمة.docx")
        try:
            if not os.path.isfile(bak):
                shutil.copy2(SRC_ORIGINAL, bak)
            shutil.copy2(OUT_DOWNLOADS, SRC_ORIGINAL)
        except PermissionError:
            print("ORIGINAL_LOCKED", SRC_ORIGINAL)

    print("SAVED", OUT_DOWNLOADS)
    print("SAVED", OUT_DOCS)
    print("SIZE", os.path.getsize(OUT_DOWNLOADS))


if __name__ == "__main__":
    build()
