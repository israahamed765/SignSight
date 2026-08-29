# -*- coding: utf-8 -*-
"""SignSight graduation presentation — clean RTL layout."""

from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Inches, Pt

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "SignSight-Presentation-Final.pptx"
SCREENSHOTS = ROOT / "docs" / "ui-screenshots"
LOGO = ROOT / "SignSightfront-main" / "public" / "signsight-brand.png"

# ── Brand colors ──
TEAL = RGBColor(13, 148, 136)
TEAL_SOFT = RGBColor(204, 251, 241)
TEAL_LIGHT = RGBColor(94, 234, 212)
NAVY = RGBColor(21, 28, 40)
TEXT = RGBColor(30, 41, 59)
MUTED = RGBColor(100, 116, 139)
WHITE = RGBColor(255, 255, 255)
BG = RGBColor(248, 250, 252)

SLIDE_W = Inches(13.333)
SLIDE_H = Inches(7.5)
MX = Inches(0.55)
HEADER_H = Inches(0.95)
BODY_TOP = Inches(1.05)
BODY_H = Inches(6.25)
CONTENT_W = Inches(12.22)
FONT = "Arial"


class Deck:
    def __init__(self):
        self.prs = Presentation()
        self.prs.slide_width = SLIDE_W
        self.prs.slide_height = SLIDE_H

    def save(self):
        self.prs.save(OUTPUT)
        return OUTPUT

    def slide(self):
        return self.prs.slides.add_slide(self.prs.slide_layouts[6])

    def bg(self, slide, color=BG):
        r = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, SLIDE_W, SLIDE_H)
        r.fill.solid()
        r.fill.fore_color.rgb = color
        r.line.fill.background()

    def header(self, slide, title, subtitle=""):
        bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, SLIDE_W, HEADER_H)
        bar.fill.solid()
        bar.fill.fore_color.rgb = NAVY
        bar.line.fill.background()
        accent = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, HEADER_H, SLIDE_W, Inches(0.06))
        accent.fill.solid()
        accent.fill.fore_color.rgb = TEAL
        accent.line.fill.background()

        tb = slide.shapes.add_textbox(MX, Inches(0.14), CONTENT_W, Inches(0.42))
        p = tb.text_frame.paragraphs[0]
        p.text = title
        p.font.name = FONT
        p.font.size = Pt(26)
        p.font.bold = True
        p.font.color.rgb = WHITE
        p.alignment = PP_ALIGN.RIGHT

        if subtitle:
            sb = slide.shapes.add_textbox(MX, Inches(0.54), CONTENT_W, Inches(0.32))
            sp = sb.text_frame.paragraphs[0]
            sp.text = subtitle
            sp.font.name = FONT
            sp.font.size = Pt(12)
            sp.font.color.rgb = TEAL_LIGHT
            sp.alignment = PP_ALIGN.RIGHT

    def textbox(self, slide, left, top, width, height):
        box = slide.shapes.add_textbox(left, top, width, height)
        box.text_frame.word_wrap = True
        box.text_frame.vertical_anchor = MSO_ANCHOR.TOP
        return box.text_frame

    def bullets(self, slide, items, left, top, width, height, size=15, spacing=6):
        tf = self.textbox(slide, left, top, width, height)
        for i, item in enumerate(items):
            p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
            p.text = item
            p.font.name = FONT
            p.font.size = Pt(size)
            p.font.color.rgb = TEXT
            p.alignment = PP_ALIGN.RIGHT
            p.space_after = Pt(spacing)
            p.level = 0

    def quote(self, slide, text, left, top, width):
        card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, Inches(0.85))
        card.fill.solid()
        card.fill.fore_color.rgb = TEAL_SOFT
        card.line.color.rgb = TEAL
        tf = self.textbox(slide, left + Inches(0.15), top + Inches(0.12), width - Inches(0.3), Inches(0.7))
        p = tf.paragraphs[0]
        p.text = text
        p.font.name = FONT
        p.font.size = Pt(13)
        p.font.italic = True
        p.font.color.rgb = RGBColor(15, 118, 110)
        p.alignment = PP_ALIGN.RIGHT

    def pic(self, slide, path, left, top, width=None, height=None):
        p = Path(path)
        if not p.exists():
            ph = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width or Inches(3), height or Inches(2))
            ph.fill.solid()
            ph.fill.fore_color.rgb = RGBColor(226, 232, 240)
            ph.line.color.rgb = MUTED
            tf = self.textbox(slide, left, top + (height or Inches(2)) / 2 - Inches(0.2), width or Inches(3), Inches(0.4))
            tf.paragraphs[0].text = "صورة غير متوفرة"
            tf.paragraphs[0].alignment = PP_ALIGN.CENTER
            return None
        kw = {}
        if width:
            kw["width"] = width
        if height:
            kw["height"] = height
        pic = slide.shapes.add_picture(str(p), left, top, **kw)
        return pic

    def pic_frame(self, slide, path, left, top, frame_w, frame_h, caption=None):
        """Image centered inside a fixed frame with optional caption below."""
        frame = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, frame_w, frame_h)
        frame.fill.solid()
        frame.fill.fore_color.rgb = WHITE
        frame.line.color.rgb = RGBColor(203, 213, 225)
        frame.line.width = Pt(1)

        pad = Inches(0.08)
        img_area_w = frame_w - pad * 2
        img_area_h = frame_h - Inches(0.35) - pad * 2
        img_top = top + pad
        img_left = left + pad

        if Path(path).exists():
            pic = slide.shapes.add_picture(str(path), img_left, img_top, width=img_area_w)
            # scale down if too tall
            if pic.height > img_area_h:
                ratio = img_area_h / pic.height
                pic.width = int(pic.width * ratio)
                pic.height = int(pic.height * ratio)
                pic.left = int(left + (frame_w - pic.width) / 2)
                pic.top = int(img_top + (img_area_h - pic.height) / 2)
            else:
                pic.left = int(left + (frame_w - pic.width) / 2)

        if caption:
            cap = slide.shapes.add_textbox(left, top + frame_h - Inches(0.32), frame_w, Inches(0.28))
            cp = cap.text_frame.paragraphs[0]
            cp.text = caption
            cp.font.name = FONT
            cp.font.size = Pt(10)
            cp.font.bold = True
            cp.font.color.rgb = TEAL
            cp.alignment = PP_ALIGN.CENTER

    def card_col(self, slide, title, items, left, top, width, height):
        card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
        card.fill.solid()
        card.fill.fore_color.rgb = WHITE
        card.line.color.rgb = RGBColor(203, 213, 225)

        th = slide.shapes.add_textbox(left + Inches(0.12), top + Inches(0.12), width - Inches(0.24), Inches(0.38))
        tp = th.text_frame.paragraphs[0]
        tp.text = title
        tp.font.name = FONT
        tp.font.size = Pt(17)
        tp.font.bold = True
        tp.font.color.rgb = TEAL
        tp.alignment = PP_ALIGN.CENTER

        bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, left + Inches(0.2), top + Inches(0.52), width - Inches(0.4), Inches(0.03))
        bar.fill.solid()
        bar.fill.fore_color.rgb = TEAL_SOFT
        bar.line.fill.background()

        self.bullets(
            slide, [f"• {x}" for x in items],
            left + Inches(0.12), top + Inches(0.62),
            width - Inches(0.24), height - Inches(0.72),
            size=13, spacing=4,
        )


def build_title(d):
    s = d.slide()
    d.bg(s, NAVY)
    accent = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, Inches(6.9), SLIDE_W, Inches(0.6))
    accent.fill.solid()
    accent.fill.fore_color.rgb = TEAL
    accent.line.fill.background()

    if LOGO.exists():
        d.pic(s, LOGO, Inches(6.05), Inches(0.55), width=Inches(1.25))

    for y, text, size, color, bold in [
        (Inches(2.05), "SignSight", 48, WHITE, True),
        (Inches(2.95), "منصة ذكية لترجمة وتعلّم لغة الإشارة العربية", 20, TEAL_LIGHT, False),
        (Inches(4.05), "مشروع تخرج", 16, RGBColor(203, 213, 225), False),
        (Inches(4.45), "[أسماء الفريق]", 15, WHITE, False),
        (Inches(4.85), "المشرف: [اسم المشرف]", 15, WHITE, False),
        (Inches(5.25), "[اسم الجامعة]  •  2026", 15, WHITE, False),
    ]:
        tb = s.shapes.add_textbox(Inches(0.5), y, Inches(12.33), Inches(0.55))
        p = tb.text_frame.paragraphs[0]
        p.text = text
        p.font.name = FONT
        p.font.size = Pt(size)
        p.font.bold = bold
        p.font.color.rgb = color
        p.alignment = PP_ALIGN.CENTER


def build_problem(d):
    s = d.slide()
    d.bg(s)
    d.header(s, "المشكلة", "Problem Statement")
    d.bullets(
        s,
        [
            "صعوبة التواصل بين مستخدمي لغة الإشارة والمجتمع المحيط.",
            "نقص المحتوى العربي التفاعلي لتعلّم لغة الإشارة.",
            "غياب أنظمة ذكية عربية للترجمة الفورية (إشارة → نص → صوت).",
            "الاعتماد على مترجم بشري في المواقف اليومية.",
            "قلة المنصات التي تجمع التعلّم والترجمة والتقييم معاً.",
        ],
        MX, BODY_TOP + Inches(0.15), Inches(7.2), Inches(4.8), size=16, spacing=10,
    )
    d.pic_frame(s, SCREENSHOTS / "02-about.png", Inches(8.1), BODY_TOP + Inches(0.1), Inches(4.65), Inches(5.5))
    d.quote(
        s,
        "«يعاني مستخدمو لغة الإشارة من حواجز تواصل مستمرة، بينما تبقى الحلول العربية الذكية محدودة.»",
        MX, Inches(6.35), Inches(7.2),
    )


def build_solution(d):
    s = d.slide()
    d.bg(s)
    d.header(s, "الحل المقترح", "SignSight — Proposed Solution")
    d.bullets(
        s,
        [
            "ترجمة الإشارة العربية إلى نص مباشر عبر الكاميرا.",
            "تعليم تفاعلي: دروس، تمارين، واختبارات.",
            "تدريب النظام بـ 5 فيديوهات لكل كلمة.",
            "قاموس ذكي + إخراج صوتي عربي.",
            "تتبّع تقدّم المستخدم وحفظ الجلسات.",
        ],
        MX, BODY_TOP + Inches(0.15), Inches(6.0), Inches(5.5), size=16, spacing=10,
    )
    d.pic_frame(s, SCREENSHOTS / "01-home.png", Inches(6.85), BODY_TOP + Inches(0.1), Inches(5.9), Inches(5.55), "الصفحة الرئيسية")


def build_objectives(d):
    s = d.slide()
    d.bg(s)
    d.header(s, "أهداف المشروع", "Objectives")
    items = [
        "تمكين الترجمة الفورية للإشارات العربية.",
        "توفير بيئة تعلّم تفاعلية ومنظّمة.",
        "بناء قاموس عربي قابل للتوسّع.",
        "استخدام AI ورؤية الحاسوب للتعرف على الحركات.",
        "حفظ تقدّم المستخدم ونتائج التعلّم.",
        "تسهيل رفع فيديوهات تدريب جديدة.",
    ]
    col_w = Inches(5.85)
    d.bullets(s, [f"{i+1}. {t}" for i, t in enumerate(items[:3])], Inches(7.0), BODY_TOP + Inches(0.2), col_w, Inches(5.5), 16, 12)
    d.bullets(s, [f"{i+4}. {t}" for i, t in enumerate(items[3:])], MX, BODY_TOP + Inches(0.2), col_w, Inches(5.5), 16, 12)


def build_features(d):
    s = d.slide()
    d.bg(s)
    d.header(s, "مميزات النظام", "Key Features")
    left_feats = [
        "ترجمة فورية (Real-Time)",
        "قاموس ذكي (Smart Dictionary)",
        "دروس تعليمية (Lessons)",
        "تمارين عملية (Practice)",
    ]
    right_feats = [
        "اختبارات (Quizzes)",
        "تتبّع التقدّم (Progress)",
        "إخراج صوتي عربي (TTS)",
        "تدريب بالفيديو (5 فيديو/كلمة)",
    ]
    icons_l = ["⚡", "📖", "🎓", "🏋️"]
    icons_r = ["✅", "📈", "🔊", "🎬"]
    y = BODY_TOP + Inches(0.15)
    for i, (ic, t) in enumerate(zip(icons_l, left_feats)):
        row = s.shapes.add_textbox(Inches(6.9), y + Inches(i * 1.15), Inches(5.85), Inches(0.9))
        p = row.text_frame.paragraphs[0]
        p.text = f"{ic}  {t}"
        p.font.name = FONT
        p.font.size = Pt(17)
        p.font.color.rgb = TEXT
        p.alignment = PP_ALIGN.RIGHT
    for i, (ic, t) in enumerate(zip(icons_r, right_feats)):
        row = s.shapes.add_textbox(MX, y + Inches(i * 1.15), Inches(5.85), Inches(0.9))
        p = row.text_frame.paragraphs[0]
        p.text = f"{ic}  {t}"
        p.font.name = FONT
        p.font.size = Pt(17)
        p.font.color.rgb = TEXT
        p.alignment = PP_ALIGN.RIGHT
    d.pic_frame(s, SCREENSHOTS / "03-features.png", Inches(4.0), BODY_TOP + Inches(1.0), Inches(2.6), Inches(4.8))


def build_architecture(d):
    s = d.slide()
    d.bg(s)
    d.header(s, "معمارية النظام", "System Architecture — تدفق البيانات")

    flow_items = [
        "① المستخدم يحرّك يده أمام الكاميرا",
        "② المتصفح يستخرج 42 مفصل (MediaPipe)",
        "③ الإحداثيات تُرسل عبر WebSocket",
        "④ FastAPI يقارن الحركة بقاعدة التدريب",
        "⑤ خوارزمية DTW تختار أعلى تشابه",
        "⑥ النص يُعرض ويُنطق بالعربية",
    ]
    d.bullets(s, flow_items, Inches(7.1), BODY_TOP + Inches(0.15), Inches(5.75), Inches(5.8), 15, 8)

    layers = [
        ("المستخدم", "متصفح + كاميرا"),
        ("Frontend — Next.js :3000", "React · Tailwind · MediaPipe"),
        ("Backend — Strapi :1337", "JWT · SQLite · REST API"),
        ("AI Engine — FastAPI :8000", "MediaPipe · OpenCV · DTW"),
        ("gesture_db.json", "قاعدة الحركات المُدرَّبة"),
    ]
    y = BODY_TOP + Inches(0.2)
    for title, sub in layers:
        box = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, MX, y, Inches(6.2), Inches(0.82))
        box.fill.solid()
        box.fill.fore_color.rgb = WHITE
        box.line.color.rgb = TEAL
        tf = d.textbox(s, MX + Inches(0.12), y + Inches(0.08), Inches(5.9), Inches(0.7))
        p = tf.paragraphs[0]
        p.text = title
        p.font.name = FONT
        p.font.size = Pt(13)
        p.font.bold = True
        p.font.color.rgb = NAVY
        p.alignment = PP_ALIGN.CENTER
        p2 = tf.add_paragraph()
        p2.text = sub
        p2.font.name = FONT
        p2.font.size = Pt(10)
        p2.font.color.rgb = MUTED
        p2.alignment = PP_ALIGN.CENTER
        # arrow
        if y < BODY_TOP + Inches(4.2):
            arr = s.shapes.add_shape(MSO_SHAPE.DOWN_ARROW, MX + Inches(2.85), y + Inches(0.82), Inches(0.35), Inches(0.22))
            arr.fill.solid()
            arr.fill.fore_color.rgb = TEAL
            arr.line.fill.background()
        y += Inches(1.05)


def build_tech(d):
    s = d.slide()
    d.bg(s)
    d.header(s, "التقنيات المستخدمة", "Technology Stack")
    cw = Inches(3.85)
    gap = Inches(0.22)
    x0 = MX
    d.card_col(s, "Frontend", ["Next.js 16", "React 19", "Tailwind CSS 4", "React Query", "MediaPipe / TF.js"], x0, BODY_TOP + Inches(0.1), cw, Inches(5.7))
    d.card_col(s, "Backend", ["Strapi 5", "Node.js", "SQLite", "JWT Auth", "Nodemailer"], x0 + cw + gap, BODY_TOP + Inches(0.1), cw, Inches(5.7))
    d.card_col(s, "AI Engine", ["FastAPI", "Python 3", "MediaPipe", "OpenCV", "DTW + NumPy"], x0 + (cw + gap) * 2, BODY_TOP + Inches(0.1), cw, Inches(5.7))


def build_database(d):
    s = d.slide()
    d.bg(s)
    d.header(s, "قاعدة البيانات", "Database Design")
    tables = [
        ("Users", "حسابات المستخدمين وتسجيل الدخول"),
        ("Lessons", "مستويات ودروس التعلّم"),
        ("User Progress", "تقدّم المستخدم في الدروس"),
        ("Saved Translations", "فيديوهات التدريب + نقاط اليد"),
        ("Quizzes", "أسئلة الاختبارات"),
        ("Dictionary", "قاموس الإشارات"),
    ]
    y = BODY_TOP + Inches(0.15)
    for name, desc in tables:
        row = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, MX, y, Inches(7.5), Inches(0.72))
        row.fill.solid()
        row.fill.fore_color.rgb = WHITE
        row.line.color.rgb = RGBColor(203, 213, 225)
        tf = d.textbox(s, MX + Inches(0.15), y + Inches(0.1), Inches(7.2), Inches(0.55))
        p = tf.paragraphs[0]
        p.text = f"{name}  —  {desc}"
        p.font.name = FONT
        p.font.size = Pt(14)
        p.font.color.rgb = TEXT
        p.alignment = PP_ALIGN.RIGHT
        y += Inches(0.82)
    d.pic_frame(s, SCREENSHOTS / "10-training.png", Inches(8.35), BODY_TOP + Inches(0.15), Inches(4.4), Inches(5.4), "جدول التدريب")


def build_ai(d):
    s = d.slide()
    d.bg(s)
    d.header(s, "وحدة الذكاء الاصطناعي", "AI Module — كيف تعمل الترجمة؟")
    steps = [
        "فتح الكاميرا والتقاط حركة اليد",
        "استخراج 21 مفصل × 2 يد = 42 مفصل",
        "تطبيع الإحداثيات (محاذاة + قياس نسبي)",
        "بناء تسلسل حركي من عدة إطارات",
        "مقارنة DTW مع فيديوهات التدريب",
        "اختيار أعلى تشابه → إرجاع الكلمة",
        "عرض النص + نطق عربي (Web Speech)",
    ]
    d.bullets(s, [f"{'①②③④⑤⑥⑦'[i]} {t}" for i, t in enumerate(steps)], Inches(6.85), BODY_TOP + Inches(0.1), Inches(5.9), Inches(4.8), 15, 7)
    d.quote(s, "المطابقة تركّز على شكل وحركة المفاصل — لا على موضع الجسم.", MX, Inches(6.2), Inches(6.1))
    d.pic_frame(s, SCREENSHOTS / "09-live-translation.png", MX, BODY_TOP + Inches(0.1), Inches(6.1), Inches(5.0), "الترجمة المباشرة")


def build_ui(d):
    s = d.slide()
    d.bg(s)
    d.header(s, "واجهات النظام", "UI Screens")
    shots = [
        ("01-home.png", "الرئيسية"),
        ("05-login.png", "تسجيل الدخول"),
        ("09-live-translation.png", "الترجمة المباشرة"),
        ("10-training.png", "التدريب"),
        ("14-quiz.png", "الاختبارات"),
        ("16-profile.png", "الملف الشخصي"),
    ]
    fw = Inches(3.9)
    fh = Inches(2.55)
    gx = [MX, MX + Inches(4.1), MX + Inches(8.2)]
    gy = [BODY_TOP + Inches(0.1), BODY_TOP + Inches(2.85)]
    for idx, (fname, cap) in enumerate(shots):
        col, row = idx % 3, idx // 3
        d.pic_frame(s, SCREENSHOTS / fname, gx[col], gy[row], fw, fh, cap)


def build_challenges(d):
    s = d.slide()
    d.bg(s)
    d.header(s, "التحديات", "Challenges")
    d.bullets(
        s,
        [
            "جمع وتنظيم بيانات تدريب لغة الإشارة العربية.",
            "اختلاف سرعة وزاوية تنفيذ الإشارة بين المستخدمين.",
            "تحسين دقة المطابقة بعدد محدود من فيديوهات التدريب.",
            "التعامل مع الكاميرا والتسجيل داخل المتصفح.",
            "ربط ثلاث خدمات: Next.js + Strapi + FastAPI.",
            "ضمان أمان المستخدمين (JWT، CORS، حماية المسارات).",
        ],
        MX, BODY_TOP + Inches(0.2), CONTENT_W, Inches(5.5), 17, 11,
    )


def build_results(d):
    s = d.slide()
    d.bg(s)
    d.header(s, "النتائج", "Results")
    results = [
        "منصة ويب متكاملة (Frontend + Backend + AI).",
        "ترجمة فورية عبر الكاميرا مع نص وصوت.",
        "نظام تدريب: 5 فيديوهات لكل كلمة.",
        "إدارة محتوى ومستخدمين عبر Strapi.",
        "دروس، تمارين، اختبارات، وقاموس ذكي.",
        "واجهة عربية RTL بوضع فاتح وداكن.",
    ]
    y = BODY_TOP + Inches(0.2)
    for r in results:
        row = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, MX, y, Inches(7.8), Inches(0.68))
        row.fill.solid()
        row.fill.fore_color.rgb = WHITE
        row.line.color.rgb = TEAL
        tf = d.textbox(s, MX + Inches(0.15), y + Inches(0.12), Inches(7.5), Inches(0.5))
        p = tf.paragraphs[0]
        p.text = f"✅  {r}"
        p.font.name = FONT
        p.font.size = Pt(15)
        p.font.color.rgb = TEXT
        p.alignment = PP_ALIGN.RIGHT
        y += Inches(0.78)
    d.pic_frame(s, SCREENSHOTS / "12-learning.png", Inches(8.55), BODY_TOP + Inches(0.2), Inches(4.2), Inches(5.3), "صفحة التعلّم")


def build_future(d):
    s = d.slide()
    d.bg(s)
    d.header(s, "الأعمال المستقبلية", "Future Work")
    d.bullets(
        s,
        [
            "دعم المزيد من الإشارات والمفردات العربية.",
            "تدريب نموذج Deep Learning على بيانات أكبر.",
            "تطبيق Android و iOS.",
            "تحسين الصوت ودعم لهجات عربية متعددة.",
            "دعم إشارات الوجه والتعبيرات المصاحبة.",
            "نشر سحابي مع PostgreSQL.",
        ],
        MX, BODY_TOP + Inches(0.2), CONTENT_W, Inches(5.5), 17, 11,
    )


def build_conclusion(d):
    s = d.slide()
    d.bg(s)
    d.header(s, "الخاتمة", "Conclusion")
    card = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, MX, BODY_TOP + Inches(0.2), Inches(7.6), Inches(3.2))
    card.fill.solid()
    card.fill.fore_color.rgb = WHITE
    card.line.color.rgb = TEAL
    tf = d.textbox(s, MX + Inches(0.2), BODY_TOP + Inches(0.45), Inches(7.2), Inches(2.8))
    p = tf.paragraphs[0]
    p.text = (
        "نجح مشروع SignSight في بناء منصة ذكية تساعد على تعلّم وترجمة "
        "لغة الإشارة العربية باستخدام الذكاء الاصطناعي ورؤية الحاسوب، "
        "مما يساهم في تعزيز التواصل ودمج مستخدمي لغة الإشارة في المجتمع."
    )
    p.font.name = FONT
    p.font.size = Pt(20)
    p.font.color.rgb = TEXT
    p.alignment = PP_ALIGN.RIGHT
    p.line_spacing = 1.5
    d.pic_frame(s, SCREENSHOTS / "04-contact.png", Inches(8.4), BODY_TOP + Inches(0.2), Inches(4.35), Inches(5.3), "صفحة التواصل")


def build_thanks(d):
    s = d.slide()
    d.bg(s, NAVY)
    if LOGO.exists():
        d.pic(s, LOGO, Inches(6.05), Inches(1.2), width=Inches(1.2))
    for y, text, size, color in [
        (Inches(2.85), "شكراً لحسن استماعكم", 40, WHITE),
        (Inches(3.85), "هل لديكم أي أسئلة؟", 24, TEAL_LIGHT),
        (Inches(5.5), "SignSight — تواصل بلا حدود", 16, MUTED),
    ]:
        tb = s.shapes.add_textbox(Inches(0.5), y, Inches(12.33), Inches(0.7))
        p = tb.text_frame.paragraphs[0]
        p.text = text
        p.font.name = FONT
        p.font.size = Pt(size)
        p.font.bold = y == Inches(2.85)
        p.font.color.rgb = color
        p.alignment = PP_ALIGN.CENTER


def build():
    d = Deck()
    build_title(d)
    build_problem(d)
    build_solution(d)
    build_objectives(d)
    build_features(d)
    build_architecture(d)
    build_tech(d)
    build_database(d)
    build_ai(d)
    build_ui(d)
    build_challenges(d)
    build_results(d)
    build_future(d)
    build_conclusion(d)
    build_thanks(d)
    return d.save()


if __name__ == "__main__":
    path = build()
    print(f"Created: {path}")
