# -*- coding: utf-8 -*-
"""Generate SignSight keypoints pipeline report (Word, RTL Arabic)."""

from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

OUTPUT = (
    Path(__file__).resolve().parent.parent
    / "SignSight-تقرير-إحداثيات-اليد.docx"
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


def add_para_rtl(doc, text, bold=False, size=11, align=WD_ALIGN_PARAGRAPH.RIGHT):
    p = doc.add_paragraph()
    p.alignment = align
    run = p.add_run(text)
    run.font.name = "Arial"
    run._element.rPr.rFonts.set(qn("w:cs"), "Arial")
    run.font.size = Pt(size)
    run.bold = bold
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


def add_code_rtl(doc, text, size=9):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    run = p.add_run(text)
    run.font.name = "Consolas"
    run._element.rPr.rFonts.set(qn("w:cs"), "Consolas")
    run.font.size = Pt(size)
    run.font.color.rgb = RGBColor(30, 30, 30)
    shading = OxmlElement("w:shd")
    shading.set(qn("w:fill"), "F3F4F6")
    run._element.get_or_add_rPr().append(shading)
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

    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    tr = title.add_run("SignSight")
    tr.bold = True
    tr.font.size = Pt(28)
    tr.font.color.rgb = RGBColor(13, 148, 136)
    tr.font.name = "Arial"

    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sr = sub.add_run("تقرير تقني: كيف تُخزَّن إحداثيات اليد من MediaPipe")
    sr.font.size = Pt(16)
    sr.font.name = "Arial"

    meta = doc.add_paragraph()
    meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
    mr = meta.add_run(
        "التطبيع، التخزين في Strapi، والترجمة المباشرة — دليل شامل للمطورين"
    )
    mr.font.size = Pt(11)
    mr.font.color.rgb = RGBColor(100, 100, 100)
    mr.font.name = "Arial"

    doc.add_paragraph()

    add_heading_rtl(doc, "ملخص سريع", level=1)
    add_para_rtl(
        doc,
        "SignSight يستخدم MediaPipe لكن لا يخزّن الإحداثيات الخام. "
        "بدلاً من CSV، يحفظ تسلسلاً رقمياً (JSON) يمثل شكل وحركة اليد بعد تطبيع ذكي.",
    )

    add_table(
        doc,
        ["المرحلة", "المدخل", "المخرج"],
        [
            ["MediaPipe", "صورة / فيديو", "21 نقطة × (x, y, z) لكل يد"],
            ["التطبيع", "21 × 3", "63 رقم لكل يد"],
            ["يدين", "63 + 63", "126 رقم لكل إطار"],
            ["التسلسل", "عدة إطارات", "20 إطاراً (بعد resample)"],
            ["التخزين", "التسلسل", "extracted_keypoints في Strapi"],
        ],
        col_widths=[4, 5.5, 7],
    )

    add_heading_rtl(doc, "1. ماذا يعطيك MediaPipe؟", level=1)
    add_para_rtl(
        doc,
        "لكل يد، MediaPipe يكتشف 21 landmark (مفصل): المعصم، الإبهام، السبابة، "
        "الوسطى، البنصر، والخنصر.",
    )
    add_bullets_rtl(
        doc,
        [
            "0 = المعصم (Wrist)",
            "1–4 = الإبهام",
            "5–8 = السبابة",
            "9–12 = الوسطى",
            "13–16 = البنصر",
            "17–20 = الخنصر",
        ],
    )
    add_para_rtl(doc, "لكل نقطة ثلاث قيم:", bold=True)
    add_bullets_rtl(
        doc,
        [
            "x — موقع أفقي (0 → 1 نسبة لعرض الصورة)",
            "y — موقع عمودي (0 → 1 نسبة لارتفاع الصورة)",
            "z — عمق تقريبي (مسافة نسبية عن الكاميرا)",
        ],
    )
    add_para_rtl(doc, "مثال خام من MediaPipe (نقطة واحدة):", bold=True)
    add_code_rtl(doc, '{ "x": 0.51, "y": 0.44, "z": -0.02 }')
    add_para_rtl(
        doc,
        "ملاحظة: هذه القيم معيارية بالنسبة لحجم الإطار، لكنها ليست كافية للتدريب "
        "لأن موضع اليد في الكادر يغيّر الأرقام.",
    )

    add_heading_rtl(doc, "2. ما الذي تفعله SignSight؟ (التطبيع)", level=1)
    add_para_rtl(doc, "المنطق موجود في:", bold=True)
    add_bullets_rtl(
        doc,
        [
            "ai/sign_engine.py → landmarks_to_features()",
            "SignSightfront-main/lib/handFeatures.js → landmarksToFeatures()",
        ],
    )

    add_heading_rtl(doc, "الخطوة 1 — جعل المعصم نقطة الأصل", level=2)
    add_code_rtl(doc, "coords = coords - wrist  # النقطة 0 تصبح (0, 0, 0)")
    add_para_rtl(
        doc,
        "الهدف: لا يهم إذا كانت اليد يمين أو يسار الشاشة — المهم شكل الأصابع.",
    )

    add_heading_rtl(doc, "الخطوة 2 — تطبيع الحجم (Scale)", level=2)
    add_code_rtl(
        doc,
        "scale = distance(landmark_9)\ncoords = coords / scale",
    )
    add_para_rtl(
        doc,
        "الهدف: لا يهم إذا كانت اليد قريبة من الكاميرا أو بعيدة.",
    )

    add_heading_rtl(doc, "الخطوة 3 — محاذاة الزاوية", level=2)
    add_code_rtl(doc, "coords = rotate_hand_to_canonical(coords)")
    add_para_rtl(
        doc,
        "تدور اليد في مستوى XY حتى يصبح اتجاه الإصبع الوسطى ثابتاً.",
    )

    add_para_rtl(doc, "النتيجة لكل يد:", bold=True)
    add_code_rtl(doc, "63 رقم = 21 نقطة × 3 (x, y, z بعد التطبيع)")

    add_heading_rtl(doc, "3. يد واحدة أم يدين؟", level=1)
    add_table(
        doc,
        ["الحالة", "الشكل"],
        [
            ["يد يمين فقط", "[0×63] + [63]"],
            ["يد يسار فقط", "[63] + [0×63]"],
            ["يدان", "[63 يسار] + [63 يمين]"],
        ],
        col_widths=[5, 11.5],
    )
    add_code_rtl(
        doc,
        "FEATURE_SIZE = 63\nDUAL_FEATURE_SIZE = 126\nSEQUENCE_LENGTH = 20",
    )

    add_heading_rtl(doc, "4. من الكاميرا إلى Strapi", level=1)
    add_bullets_rtl(
        doc,
        [
            "كاميرا / فيديو → MediaPipe → 21 نقطة",
            "تطبيع → 63 أو 126 رقم لكل إطار",
            "تدريب: FastAPI → resample 20 إطار → Strapi JSON",
            "ترجمة: WebSocket → DTW → كلمة + ثقة",
        ],
    )

    add_heading_rtl(doc, "5. مسار التدريب", level=1)
    add_bullets_rtl(
        doc,
        [
            "تسجيل فيديو من صفحة التدريب",
            "رفع إلى Strapi + saved-translation",
            "POST /api/process-video على FastAPI",
            "حفظ extracted_keypoints في Strapi",
        ],
    )

    add_heading_rtl(doc, "6. الترجمة المباشرة", level=1)
    add_bullets_rtl(
        doc,
        [
            "MediaPipe في المتصفح → handFeatures.js → 126 رقم",
            "WebSocket يرسل features إلى FastAPI",
            "DTW match → { word, confidence }",
        ],
    )

    add_heading_rtl(doc, "7. لماذا لا CSV والقيم الخام؟", level=1)
    add_table(
        doc,
        ["الطريقة", "المشكلة", "SignSight"],
        [
            ["x,y,z خام", "تتغير مع موضع اليد", "❌ لا"],
            ["CSV بإطار واحد", "لا يلتقط الحركة", "❌ لا"],
            ["معصم + scale + دوران", "ثبات ضد الموقع والزاوية", "✅ نعم"],
            ["20 إطار + DTW", "يلتقط شكل الحركة", "✅ نعم"],
        ],
        col_widths=[5, 6, 2.5],
    )

    add_heading_rtl(doc, "8. أوزان المفاصل", level=1)
    add_table(
        doc,
        ["المفصل", "الوزن", "السبب"],
        [
            ["المعصم (0)", "0.15", "أقل أهمية"],
            ["مفاصل الوسط", "1.6", "مهمة للشكل"],
            ["أطراف الأصابع", "2.2", "الأهم للإشارة"],
        ],
        col_widths=[5.5, 2, 8.5],
    )

    add_heading_rtl(doc, "9. الملفات المرجعية", level=1)
    add_table(
        doc,
        ["الملف", "الدور"],
        [
            ["ai/sign_engine.py", "التطبيع + DTW"],
            ["ai/hand_detector.py", "MediaPipe Python"],
            ["SignSightbackend/main.py", "فيديو + WebSocket"],
            ["lib/handFeatures.js", "تطبيع المتصفح"],
            ["saved-translation/schema.json", "extracted_keypoints"],
        ],
        col_widths=[7, 9.5],
    )

    add_heading_rtl(doc, "10. مخطط البيانات النهائي", level=1)
    add_code_rtl(
        doc,
        "MediaPipe (21×3)\n"
        "  ↓ تطبيع\n"
        "63/126 لكل إطار\n"
        "  ↓ 20 إطار\n"
        "Strapi JSON\n"
        "  ↓ DTW\n"
        "كلمة + ثقة",
    )

    doc.add_paragraph()
    add_para_rtl(
        doc,
        "آخر تحديث: sign_engine.py و handFeatures.js",
        size=9,
        align=WD_ALIGN_PARAGRAPH.CENTER,
    )

    return doc


def main():
    doc = build_document()
    doc.save(OUTPUT)
    print(f"Saved: {OUTPUT}")


if __name__ == "__main__":
    main()
