# -*- coding: utf-8 -*-
"""Fix remaining PPT concept text with per-shape matching."""
from pathlib import Path
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

SRC = Path(r"C:\Users\HP\Downloads\SignSight-Defense-Concept-Updated.pptx")
OUTS = [
    Path(r"C:\Users\HP\Downloads\SignSight-Defense-Concept-Updated.pptx"),
    Path(r"C:\Users\HP\OneDrive\Desktop\SignSight\docs\SignSight-Defense-Concept-Updated.pptx"),
    Path(r"C:\Users\HP\Downloads\SignSight.pptx"),  # overwrite original if writable
]


def iter_shapes(shapes):
    for sh in shapes:
        if sh.shape_type == MSO_SHAPE_TYPE.GROUP:
            yield from iter_shapes(sh.shapes)
        else:
            yield sh


def write_shape(shape, text: str):
    if not shape.has_text_frame:
        return False
    tf = shape.text_frame
    paras = tf.paragraphs
    if not paras:
        return False
    first = paras[0]
    if first.runs:
        first.runs[0].text = text
        for r in first.runs[1:]:
            r.text = ""
    else:
        first.text = text
    for p in paras[1:]:
        for r in p.runs:
            r.text = ""
    return True


def reshape_multiline(shape, lines: list[str]):
    """Put each line into successive paragraphs if enough exist; else one block."""
    if not shape.has_text_frame:
        return False
    tf = shape.text_frame
    paras = list(tf.paragraphs)
    if len(paras) >= len(lines):
        for i, line in enumerate(lines):
            p = paras[i]
            if p.runs:
                p.runs[0].text = line
                for r in p.runs[1:]:
                    r.text = ""
            else:
                p.text = line
        for p in paras[len(lines) :]:
            for r in p.runs:
                r.text = ""
        return True
    return write_shape(shape, "\n".join(lines))


def clean_vt(text: str) -> str:
    return text.replace("\x0b", "").replace("_x000B_", "").strip()


def main():
    prs = Presentation(str(SRC))

    # Slide 1: fix English subtitle mangling
    for sh in iter_shapes(prs.slides[0].shapes):
        if not getattr(sh, "has_text_frame", False):
            continue
        t = sh.text_frame.text
        if "Learning for Deaf" in t or "Bridg" in t or "Digital Learning" in t:
            write_shape(sh, "For Deaf & Hearing — Sign → Text & Voice + LMS")
        if "منصة لتعليم الصم" in t and "ترجمة مباشرة" in t:
            write_shape(
                sh,
                "منصة لتعليم الصم وغير الصم + ترجمة مباشرة إشارة → نص وصوت",
            )

    # Slide 2: three body lines as separate shapes usually
    slide2_repl = [
        (
            "ملايين الصم",
            "ملايين الصم وغير الصم يواجهون حاجز تواصل يومي؛ العدد يتصاعد، والحاجة لجسر تعليمي مشترك تكبر.",
        ),
        (
            "الأدوات الحالية",
            "الأدوات مشتتة بين منصات، والمترجم البشري مكلف، والنماذج العامة ضعيفة عربياً—فيفصل التعليم عن الترجمة بين الطرفين.",
        ),
        (
            "SignSight",
            "SignSight يعالج الفجوة: تعليم للصم ولغير الصم + ترجمة إشارة→نص وصوت + تدريب القاموس بيد الأستاذ.",
        ),
    ]
    for sh in iter_shapes(prs.slides[1].shapes):
        if not getattr(sh, "has_text_frame", False):
            continue
        t = clean_vt(sh.text_frame.text)
        for key, new in slide2_repl:
            if key in t:
                write_shape(sh, new)
                break

    # Clean VT chars on all slides and apply a few more targeted fixes
    for si, slide in enumerate(prs.slides):
        for sh in iter_shapes(slide.shapes):
            if not getattr(sh, "has_text_frame", False):
                continue
            t = sh.text_frame.text
            if "\x0b" in t or "_x000B_" in t:
                write_shape(sh, clean_vt(t))

    # Slide 5 stakeholders
    for sh in iter_shapes(prs.slides[4].shapes):
        if not getattr(sh, "has_text_frame", False):
            continue
        t = clean_vt(sh.text_frame.text)
        if t.strip() == "المتعلم الأصم" or t.strip() == "المتعلم الأصم وغير الأصم":
            write_shape(sh, "المتعلم الأصم وغير الأصم")
        if "ترجمة فورية" in t or "تعلّم مشترك" in t:
            write_shape(sh, "تعلّم مشترك + ترجمة إشارة→نص/صوت + قاموس يدرّبه الأستاذ")
        if "معلم لغة الإشارة" in t or t.strip() == "المعلم":
            # leave role name; enrich description shapes nearby later
            pass
        if "إنشاء محتوى" in t or "تدريب القاموس" in t:
            write_shape(sh, "تدريس + رفع فيديوهات تدريب الـ AI + متابعة الطرفين")

    # Slide 20 portals – rewrite whole portal bodies if found
    for sh in iter_shapes(prs.slides[19].shapes):
        if not getattr(sh, "has_text_frame", False):
            continue
        t = sh.text_frame.text
        if "Student Portal" in t or "Course enrollment" in t:
            reshape_multiline(
                sh,
                [
                    "Student Portal (/student)",
                    "للصم وغير الصم: دروس مشتركة وتتبع تقدّم",
                    "ممارسة مع ترجمة مباشرة إشارة→نص وصوت",
                    "أنشطة بالكاميرا وتمارين تواصل",
                    "تحليلات أداء للمتعلمين من الطرفين",
                ],
            )
        if "Teacher Portal" in t or "Course creation and content" in t:
            reshape_multiline(
                sh,
                [
                    "Teacher Portal (/teacher)",
                    "رفع فيديوهات تدريب القاموس (تدريب الـ AI)",
                    "إدارة المحتوى والدروس للطرفين",
                    "مراجعة التسليمات والجلسات المباشرة",
                    "ملاحظات فورية تساعد التواصل بين الصم وغير الصم",
                ],
            )

    # Slide 3 challenge 4 description if present
    for sh in iter_shapes(prs.slides[2].shapes):
        if not getattr(sh, "has_text_frame", False):
            continue
        t = clean_vt(sh.text_frame.text)
        if "أدوات متفرقة" in t or "انفصال الترجمة" in t or "بدون مسار" in t:
            write_shape(
                sh,
                "لا مسار موحّد للصم وغير الصم؛ وتدريب القاموس يجب أن يكون بيد الأستاذ لا أدوات عشوائية.",
            )
        if t.strip() == "انفصال الترجمة عن التعليم" or "انفصال التعليم عن الترجمة" in t:
            write_shape(sh, "انفصال التعليم عن الترجمة وغياب جسر بين الطرفين")

    # Slide 26
    for sh in iter_shapes(prs.slides[25].shapes):
        if not getattr(sh, "has_text_frame", False):
            continue
        t = sh.text_frame.text
        if "نحو تواصل" in t or "تواصل بين الصم" in t:
            write_shape(sh, "SignSight — تواصل بين الصم وغير الصم بلا حواجز")

    saved = []
    for out in OUTS:
        try:
            prs.save(str(out))
            saved.append(str(out))
        except PermissionError:
            alt = out.with_name(out.stem + "-v2.pptx")
            prs.save(str(alt))
            saved.append(str(alt))
    print("saved:")
    for s in saved:
        print(s)


if __name__ == "__main__":
    main()
