# -*- coding: utf-8 -*-
"""Build SignSight defense PPT with UX/UI screenshots inserted after LMS (not at start)."""
from copy import deepcopy
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.oxml.ns import qn
from pptx.util import Emu, Inches, Pt

SRC = Path(r"C:\Users\HP\Downloads\SignSight.pptx")
OUT = Path(r"C:\Users\HP\Downloads\SignSight-Defense-with-UXUI.pptx")
OUT2 = Path(r"C:\Users\HP\OneDrive\Desktop\SignSight\docs\SignSight-Defense-with-UXUI.pptx")
ASSETS = Path(r"C:\Users\HP\.cursor\projects\c-Users-HP-OneDrive-Desktop-SignSight\assets")

# Insert UX slides AFTER this 1-based index (LMS = 20)
INSERT_AFTER = 20

# Map screenshot id fragment -> (title, caption)
SHOTS = [
    (
        "8012719e",
        "اختيار الدور عند الدخول",
        "بوابة دخول واضحة: أستاذ أو طالب — فصل المسؤوليات من أول خطوة.",
    ),
    (
        "83a49a21",
        "مسار التعلم الذاتي — الدروس",
        "فئات تعليمية للصم وغير الصم: حروف، أرقام، كلمات، ومسار تقدّم محفوظ.",
    ),
    (
        "4b73bd86",
        "اختبار تفاعلي ضمن مسار التعلم",
        "أسئلة بإشارات حقيقية — تقيس الفهم قبل فتح المستوى التالي.",
    ),
    (
        "fda26d6a",
        "الترجمة المباشرة (إشارة → نص وصوت)",
        "تتبع اليدين + الوجه، ومطابقة مع القاموس المدرَّب، مع عرض الثقة والنطق.",
    ),
    (
        "4107d4dd",
        "لوحة الطالب — الجلسات المباشرة",
        "مواعيد وأرشيف جلسات مع الأستاذ، مع انتقال للتعلم الذاتي.",
    ),
    (
        "6042c497",
        "إشعارات الطالب",
        "واجبات جديدة، فتح جلسة، وجدولة — حلقة تواصل LMS كاملة.",
    ),
    (
        "cecd253f",
        "لوحة الأستاذ — نظرة عامة",
        "إحصائيات الدروس/الواجبات/الطلاب والبث القادم في مكان واحد.",
    ),
    (
        "64592d43",
        "إدارة دروس الأستاذ",
        "نشر محتوى تعليمي بمستويات مبتدئ/متوسط/متقدم للطرفين.",
    ),
    (
        "7bd70fb4",
        "جلسات الأستاذ المباشرة",
        "جدولة وفتح غرفة البث — تفاعل لحظي مع الطلاب.",
    ),
    (
        "bab9bff5",
        "متابعة الطلاب",
        "مستويات، نسب إنجاز، وضم الطلاب — إدارة صف رقمية.",
    ),
    (
        "8250503a",
        "مجتمع الصف (بوابة الأستاذ)",
        "شات صف، حذف رسائل، وكتم — بيئة تعليمية مضبوطة.",
    ),
]


def find_shot(key: str) -> Path:
    matches = list(ASSETS.glob(f"*{key}*.png"))
    if not matches:
        raise FileNotFoundError(key)
    return matches[0]


def blank_layout(prs: Presentation):
    # Prefer a blank layout
    for layout in prs.slide_layouts:
        name = (layout.name or "").lower()
        if "blank" in name or "فارغ" in name:
            return layout
    # fallback: last layout usually blank-ish
    return prs.slide_layouts[min(6, len(prs.slide_layouts) - 1)]


def set_run(run, text, size=18, bold=False, color=RGBColor(255, 255, 255)):
    run.text = text
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    run.font.name = "Arial"


def add_bg(slide, prs):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, 0, 0, prs.slide_width, prs.slide_height
    )
    shape.fill.solid()
    shape.fill.fore_color.rgb = RGBColor(10, 22, 40)
    shape.line.fill.background()
    # send to back
    spTree = slide.shapes._spTree
    sp = shape._element
    spTree.remove(sp)
    spTree.insert(2, sp)


def add_title_bar(slide, prs, title: str, subtitle: str):
    bar = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, Inches(0.4), Inches(0.28), Inches(0.12), Inches(0.55)
    )
    bar.fill.solid()
    bar.fill.fore_color.rgb = RGBColor(20, 184, 166)
    bar.line.fill.background()

    box = slide.shapes.add_textbox(Inches(0.7), Inches(0.22), Inches(8.5), Inches(0.7))
    tf = box.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.RIGHT
    p.text = title
    for run in p.runs:
        run.font.size = Pt(22)
        run.font.bold = True
        run.font.color.rgb = RGBColor(255, 255, 255)
        run.font.name = "Arial"

    cap = slide.shapes.add_textbox(Inches(0.7), Inches(0.72), Inches(8.5), Inches(0.45))
    ctf = cap.text_frame
    ctf.word_wrap = True
    cp = ctf.paragraphs[0]
    cp.alignment = PP_ALIGN.RIGHT
    cp.text = subtitle
    for run in cp.runs:
        run.font.size = Pt(12)
        run.font.bold = False
        run.font.color.rgb = RGBColor(180, 200, 210)
        run.font.name = "Arial"


def fit_picture(slide, prs, img_path: Path, top_in=1.25):
    """Place image centered under title, maximize within margins."""
    from PIL import Image

    with Image.open(img_path) as im:
        iw, ih = im.size
    max_w = prs.slide_width - Inches(0.7)
    max_h = prs.slide_height - Inches(top_in) - Inches(0.35)
    # scale
    scale = min(max_w / iw, max_h / ih)
    w = int(iw * scale)
    h = int(ih * scale)
    left = int((prs.slide_width - w) / 2)
    top = Inches(top_in)
    slide.shapes.add_picture(str(img_path), left, top, width=w, height=h)


def add_section_intro(prs, layout):
    slide = prs.slides.add_slide(layout)
    add_bg(slide, prs)
    add_title_bar(
        slide,
        prs,
        "واجهات النظام — UX/UI من التنفيذ الفعلي",
        "لقطات حقيقية بعد الجزء التقني والـ LMS: دخول، تعلم، ترجمة، وبوابة الأستاذ",
    )
    # bullets
    box = slide.shapes.add_textbox(Inches(0.8), Inches(1.6), Inches(8.4), Inches(3.5))
    tf = box.text_frame
    tf.word_wrap = True
    items = [
        "هذه الشرائح تثبت أن SignSight منتج واجهات حقيقية وليس مخططات فقط.",
        "مسار التعلم: دروس + اختبارات + ترجمة مباشرة للصم وغير الصم.",
        "مسار الأستاذ: لوحة، دروس، جلسات، طلاب، مجتمع صف.",
        "تدريب قاموس الإشارة ورفعه مرتبط وظيفياً ببوابة الأستاذ والترجمة المباشرة.",
        "ملاحظة: بعض اللقطات قد تظهر قائمة قديمة لرفع الفيديوهات؛ المسار الحالي عند الأستاذ.",
    ]
    for i, text in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = PP_ALIGN.RIGHT
        p.space_after = Pt(10)
        r = p.add_run()
        set_run(r, "•  " + text, 16, False, RGBColor(230, 240, 245))
    return slide


def move_slide(prs, old_index: int, new_index: int):
    """Reorder slide in presentation.xml sldIdLst (0-based)."""
    sldIdLst = prs.slides._sldIdLst
    els = list(sldIdLst)
    el = els[old_index]
    sldIdLst.remove(el)
    # insert before new_index element (after removals, indices shift)
    els = list(sldIdLst)
    if new_index >= len(els):
        sldIdLst.append(el)
    else:
        els[new_index].addprevious(el)


def build():
    prs = Presentation(str(SRC))
    layout = blank_layout(prs)

    # Remember current length; we append then move into place after slide 20
    base_count = len(prs.slides)

    # 1) section intro
    add_section_intro(prs, layout)
    # 2) screenshot slides
    for key, title, caption in SHOTS:
        path = find_shot(key)
        slide = prs.slides.add_slide(layout)
        add_bg(slide, prs)
        add_title_bar(slide, prs, title, caption)
        fit_picture(slide, prs, path, top_in=1.2)

    added = 1 + len(SHOTS)
    # Newly added slides are currently at the end: indices base_count .. end-1
    # We want them right after INSERT_AFTER (1-based) => index INSERT_AFTER
    # Move from earliest new slide repeatedly to insertion point.
    insert_at = INSERT_AFTER  # 0-based target start index for first new slide
    for i in range(added):
        # current position of this slide after previous moves:
        # initially at base_count + i, but after moving previous ones forward,
        # the next original new slide is still near the end.
        current = len(prs.slides) - added + i
        # After moving i slides to insert_at..insert_at+i-1, the remaining new slides
        # sit at the end still. Safer: always take last remaining new? Better algorithm:
        # repeatedly move slide at (base_count) to (insert_at + i) for i in range(added)
        # because after each move, the next 'appended' block shifts.
        #
        # After first move: slide that was at base_count goes to insert_at.
        # Then former base_count+1 becomes base_count (shifted?).
        #
        # Practically: for i in range(added): move_slide(prs, len(prs.slides)-added+i? )
        pass

    # Clean reorder approach:
    # Get all sldId elements, rearrange list conceptually.
    sldIdLst = prs.slides._sldIdLst
    ids = list(sldIdLst)
    new_ids = ids[base_count:]  # the ones we added
    old_ids = ids[:base_count]
    # rebuild: old[:INSERT_AFTER] + new + old[INSERT_AFTER:]
    reordered = old_ids[:INSERT_AFTER] + new_ids + old_ids[INSERT_AFTER:]
    # clear and re-append in order
    for el in list(sldIdLst):
        sldIdLst.remove(el)
    for el in reordered:
        sldIdLst.append(el)

    # Light conceptual text fix on slide 10 feature card if present
    # (best-effort; ignore failures)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT2.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(OUT))
    prs.save(str(OUT2))
    print("slides_total", len(prs.slides))
    print("inserted_after", INSERT_AFTER, "added", added)
    print(OUT)
    print(OUT2)


if __name__ == "__main__":
    build()
