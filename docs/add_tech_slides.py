# -*- coding: utf-8 -*-
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN

SRC = r"C:\Users\HP\Downloads\بوربوينت مشروعنا.pptx"
DST = r"C:\Users\HP\Downloads\بوربوينت مشروعنا - تقني.pptx"
DST2 = r"C:\Users\HP\OneDrive\Desktop\SignSight\docs\بوربوينت مشروعنا - تقني.pptx"

NAVY = RGBColor(11, 18, 32)
CARD = RGBColor(20, 32, 52)
TEAL = RGBColor(20, 184, 166)
WHITE = RGBColor(248, 250, 252)
MUTED = RGBColor(148, 163, 184)
ACCENT = RGBColor(45, 212, 191)

prs = Presentation(SRC)
blank = prs.slide_layouts[6]
W, H = prs.slide_width, prs.slide_height


def set_run(run, size=18, bold=False, color=WHITE):
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    run.font.name = "Arial"


def add_bg(slide):
    shape = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, W, H)
    shape.fill.solid()
    shape.fill.fore_color.rgb = NAVY
    shape.line.fill.background()
    sp_tree = slide.shapes._spTree
    sp = shape._element
    sp_tree.remove(sp)
    sp_tree.insert(2, sp)


def add_title(slide, text):
    box = slide.shapes.add_textbox(Inches(0.5), Inches(0.28), Inches(12.2), Inches(0.7))
    tf = box.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    run = p.add_run()
    run.text = text
    set_run(run, 28, True, WHITE)
    bar = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, Inches(0.5), Inches(0.95), Inches(2.2), Inches(0.06)
    )
    bar.fill.solid()
    bar.fill.fore_color.rgb = TEAL
    bar.line.fill.background()


def add_subtitle(slide, text):
    box = slide.shapes.add_textbox(Inches(0.5), Inches(1.1), Inches(12.2), Inches(0.4))
    tf = box.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    run = p.add_run()
    run.text = text
    set_run(run, 14, False, MUTED)


def add_card(slide, left, top, width, height, title, lines, emoji=""):
    card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
    card.fill.solid()
    card.fill.fore_color.rgb = CARD
    card.line.color.rgb = RGBColor(30, 58, 78)
    try:
        card.adjustments[0] = 0.08
    except Exception:
        pass

    box = slide.shapes.add_textbox(
        left + Inches(0.18),
        top + Inches(0.15),
        width - Inches(0.36),
        height - Inches(0.25),
    )
    tf = box.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    run = p.add_run()
    run.text = f"{emoji} {title}".strip()
    set_run(run, 16, True, ACCENT)
    for line in lines:
        p = tf.add_paragraph()
        p.space_before = Pt(6)
        run = p.add_run()
        run.text = line
        set_run(run, 13, False, WHITE)


def add_flow_boxes(slide, items, top=Inches(1.7)):
    n = len(items)
    gap = Inches(0.18)
    margin = Inches(0.45)
    box_w = (W - margin * 2 - gap * (n - 1)) / n
    box_h = Inches(2.35)
    for i, (title, desc) in enumerate(items):
        left = margin + i * (box_w + gap)
        card = slide.shapes.add_shape(
            MSO_SHAPE.ROUNDED_RECTANGLE, left, top, box_w, box_h
        )
        card.fill.solid()
        card.fill.fore_color.rgb = CARD
        card.line.color.rgb = RGBColor(30, 58, 78)
        try:
            card.adjustments[0] = 0.1
        except Exception:
            pass

        badge = slide.shapes.add_shape(
            MSO_SHAPE.OVAL,
            left + Inches(0.15),
            top + Inches(0.18),
            Inches(0.38),
            Inches(0.38),
        )
        badge.fill.solid()
        badge.fill.fore_color.rgb = TEAL
        badge.line.fill.background()
        tb = slide.shapes.add_textbox(
            left + Inches(0.15), top + Inches(0.2), Inches(0.38), Inches(0.38)
        )
        tfp = tb.text_frame
        tfp.paragraphs[0].alignment = PP_ALIGN.CENTER
        r = tfp.paragraphs[0].add_run()
        r.text = str(i + 1)
        set_run(r, 12, True, NAVY)

        box = slide.shapes.add_textbox(
            left + Inches(0.12),
            top + Inches(0.65),
            box_w - Inches(0.24),
            box_h - Inches(0.8),
        )
        tf = box.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        run = p.add_run()
        run.text = title
        set_run(run, 14, True, ACCENT)
        p2 = tf.add_paragraph()
        p2.space_before = Pt(8)
        run2 = p2.add_run()
        run2.text = desc
        set_run(run2, 12, False, WHITE)


def slide_title(slide):
    for sh in slide.shapes:
        if sh.has_text_frame:
            t = sh.text_frame.text.strip()
            if t:
                return t.split("\n")[0].strip()
    return ""


# ---- Slide A: Feature Vector ----
sA = prs.slides.add_slide(blank)
add_bg(sA)
add_title(sA, "ماذا يرى النظام في كل إطار؟")
add_subtitle(
    sA,
    "Feature Vector Design — from MediaPipe landmarks to a 138-D representation",
)
add_flow_boxes(
    sA,
    [
        ("يدان × 21 نقطة", "لكل يد 21 مفصلاً\n× (x, y, z)\n= 63 قيمة / يد"),
        ("تطبيع الشكل", "أصل عند المعصم\nمقياس ثابت\nدوران قانوني للكف"),
        ("علاقة اليدين", "فرق المعصمين\n+ المسافة\n= 4 أبعاد"),
        ("قرب الوجه/الفم", "مسافات نسبية\nللإصبع والمعصم\n= 8 أبعاد"),
    ],
)
note = sA.shapes.add_textbox(Inches(0.5), Inches(4.35), Inches(12.2), Inches(1.3))
tf = note.text_frame
tf.word_wrap = True
p = tf.paragraphs[0]
r = p.add_run()
r.text = "المجموع لكل إطار: 63 + 63 + 4 + 8 = 138 بُعداً"
set_run(r, 16, True, TEAL)
p2 = tf.add_paragraph()
p2.space_before = Pt(8)
r2 = p2.add_run()
r2.text = (
    "لماذا قرب الفم؟ إشارتان قد تتطابقان في شكل الأصابع وتختلفان فقط لأن الأولى عند الفم "
    "والثانية عند الصدر. ملامح الوجه تحفظ هذا الفرق بعد تطبيع المعصم."
)
set_run(r2, 13, False, MUTED)
p3 = tf.add_paragraph()
p3.space_before = Pt(6)
r3 = p3.add_run()
r3.text = (
    "توافق عكسي: العينات القديمة (63 / 126 / 130) تُوسَّع تلقائياً إلى 138 "
    "حتى لا نُسقط القاموس المدرَّب سابقاً."
)
set_run(r3, 13, False, MUTED)

# ---- Slide B: DTW ----
sB = prs.slides.add_slide(blank)
add_bg(sB)
add_title(sB, "مطابقة الحركة عبر الزمن")
add_subtitle(sB, "Why Dynamic Time Warping (DTW)? — same sign, different speed")
add_card(
    sB,
    Inches(0.45),
    Inches(1.55),
    Inches(4.0),
    Inches(3.9),
    "المشكلة",
    [
        "نفس الإشارة تُؤدَّى أسرع أو أبطأ.",
        "المقارنة إطاراً بإطار تفشل مع اختلاف الإيقاع.",
        "نحتاج محاذاة زمنية مرنة بين الحي والقالب المدرَّب.",
    ],
    "1)",
)
add_card(
    sB,
    Inches(4.65),
    Inches(1.55),
    Inches(4.0),
    Inches(3.9),
    "حل DTW",
    [
        "يحادي تسلسلين غير متساويي السرعة.",
        "تكلفة الإطار تشمل شكل اليدين + قرب الوجه.",
        "نطاق Sakoe–Chiba يسرّع الحساب للبث الحي.",
        "إعادة عيّنة التسلسل (~20 إطار تدريب).",
    ],
    "2)",
)
add_card(
    sB,
    Inches(8.85),
    Inches(1.55),
    Inches(4.0),
    Inches(3.9),
    "قبول النتيجة",
    [
        "لا نعرض أي أقرب كلمة.",
        "نطبّق عتبة ثقة (مثلاً ≥ ~55%).",
        "نرفض التخمين الضعيف / الطاقة المنخفضة.",
        "تعارض عدد الأيدي أو منطقة الوجه → عقوبة.",
    ],
    "3)",
)

# ---- Slide C: Training pipeline ----
sC = prs.slides.add_slide(blank)
add_bg(sC)
add_title(sC, "كيف تدخل كلمة جديدة للنظام؟")
add_subtitle(
    sC,
    "Custom Vocabulary Training Pipeline — teach SignSight a new Arabic sign",
)
add_flow_boxes(
    sC,
    [
        ("اختيار كلمة", "كلمة عربية جديدة\nفي صفحة التدريب"),
        ("حتى 5 فيديوهات", "تسجيل أو رفع\nزوايا/سرعات مختلفة"),
        ("Strapi Upload", "حفظ الفيديو +\nبيانات الكلمة"),
        ("FastAPI تحليل", "/process-video\nHands + Face\n→ keypoints"),
        ("ترجمة حية", "Reload vocabulary\nالكلمة جاهزة فوراً"),
    ],
    top=Inches(1.65),
)
foot = sC.shapes.add_textbox(Inches(0.5), Inches(4.35), Inches(12.2), Inches(1.25))
tf = foot.text_frame
tf.word_wrap = True
p = tf.paragraphs[0]
r = p.add_run()
r.text = (
    "القيمة الأكاديمية: النظام قابل للتدريب محلياً — "
    "لا نحتاج إعادة بناء نموذج ضخم من الصفر لكل مفردة عربية."
)
set_run(r, 14, True, TEAL)
p2 = tf.add_paragraph()
p2.space_before = Pt(8)
r2 = p2.add_run()
r2.text = (
    "تلميح UX: إذا كانت الكلمة قرب الفم، نطلب إظهار الوجه بوضوح أثناء التسجيل "
    "لتحسين ملامح Face Mesh."
)
set_run(r2, 13, False, MUTED)
p3 = tf.add_paragraph()
p3.space_before = Pt(6)
r3 = p3.add_run()
r3.text = (
    "بعد التحليل تُزامَن الحركة مع gesture database "
    "وتظهر ضمن قاموس المطابقة في WebSocket /ws/translate."
)
set_run(r3, 13, False, MUTED)

titles_wanted = [
    "ماذا يرى النظام في كل إطار؟",
    "مطابقة الحركة عبر الزمن",
    "كيف تدخل كلمة جديدة للنظام؟",
]

sld_id_lst = prs.slides._sldIdLst
els = list(sld_id_lst)
tech_els = []
for want in titles_wanted:
    for i, slide in enumerate(prs.slides):
        if slide_title(slide) == want:
            tech_els.append(els[i])
            break

tech_set = set(id(e) for e in tech_els)
non_tech = [e for e in els if id(e) not in tech_set]
# After original slide 23 (index 22) => insert at position 23
new_order = non_tech[:23] + tech_els + non_tech[23:]

for e in list(sld_id_lst):
    sld_id_lst.remove(e)
for e in new_order:
    sld_id_lst.append(e)

print("final slides", len(prs.slides))
for i in range(22, 27):
    print(i + 1, slide_title(prs.slides[i])[:70])

prs.save(DST)
prs.save(DST2)
print("saved", DST)
print("saved", DST2)
