# -*- coding: utf-8 -*-
"""Generate SignSight color palette report as Word document."""

from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

OUTPUT = Path(__file__).resolve().parent.parent / "SignSight-Colors-Report.docx"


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

    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    tr = title.add_run("SignSight")
    tr.bold = True
    tr.font.size = Pt(26)
    tr.font.color.rgb = RGBColor(13, 148, 136)
    tr.font.name = "Arial"

    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sr = sub.add_run("تقرير نظام الألوان — الوضع الفاتح والداكن")
    sr.font.size = Pt(15)
    sr.font.name = "Arial"
    doc.add_paragraph()

    add_para_rtl(
        doc,
        "مصدر الألوان: SignSightfront-main/src/app/globals.css — نظام OKLCH + Tailwind CSS 4",
        size=10,
    )

    add_heading_rtl(doc, "1. الهوية البصرية (ملخص)", 1)
    add_table(
        doc,
        ["الدور", "اللون", "الاستخدام"],
        [
            ["رئيسي", "تركواز / Cyan-Teal", "أزرار، روابط، شعار، عناصر تفاعلية"],
            ["ثانوي", "Navy / أزرق داكن", "خلفيات داكنة، نصوص، هوية الموقع"],
            ["زخرفي", "بنفسجي Purple", "تدرجات، صفحة التواصل، بطاقات"],
            ["نجاح", "أخضر زمردي Emerald", "اكتمال، حفظ، تحليل ناجح"],
            ["تحذير", "كهرماني Amber", "انتظار، معالجة، تنبيهات"],
            ["خطأ", "أحمر Destructive", "أخطاء النماذج والتحذيرات"],
        ],
        [3.5, 4.5, 7],
    )

    add_heading_rtl(doc, "2. الوضع الفاتح (Light Mode)", 1)
    add_heading_rtl(doc, "2.1 الألوان الرئيسية", 2)
    add_table(
        doc,
        ["الاسم", "OKLCH", "Hex تقريبي", "الاستخدام"],
        [
            ["Primary", "oklch(0.78 0.14 195)", "#5EEAD4", "أزرار، روابط، شعار"],
            ["Primary Foreground", "oklch(0.16 0.04 250)", "#1A2332", "نص على الأزرار"],
            ["Background", "oklch(0.985 0.008 250)", "#F7F9FC", "خلفية الصفحة"],
            ["Foreground", "oklch(0.22 0.045 250)", "#1E293B", "النص الأساسي"],
        ],
        [3.5, 4.5, 2.5, 5],
    )

    add_heading_rtl(doc, "2.2 الألوان الفرعية", 2)
    add_table(
        doc,
        ["الاسم", "OKLCH", "Hex تقريبي", "الاستخدام"],
        [
            ["Secondary", "oklch(0.94 0.028 195)", "#E5F5F3", "خلفيات ثانوية فاتحة"],
            ["Secondary Foreground", "oklch(0.38 0.10 195)", "#0D6B63", "نص ثانوي"],
            ["Accent", "oklch(0.92 0.045 195)", "#D9F2EF", "تمييز خفيف، hover"],
            ["Accent Foreground", "oklch(0.42 0.12 195)", "#0F766E", "نص accent"],
            ["Muted", "oklch(0.955 0.012 250)", "#F1F3F8", "خلفيات باهتة"],
            ["Muted Foreground", "oklch(0.48 0.04 250)", "#64748B", "نصوص ثانوية"],
            ["Card", "oklch(1 0 0)", "#FFFFFF", "بطاقات ونماذج"],
            ["Border", "oklch(0.90 0.025 200)", "#DCE8EA", "حدود الحقول"],
            ["Input", "oklch(0.97 0.012 250)", "#F5F7FA", "حقول الإدخال"],
            ["Ring (Focus)", "oklch(0.78 0.14 195 / 35%)", "تركواز 35%", "حلقة التركيز"],
            ["Destructive", "oklch(0.55 0.2 25)", "#DC2626", "أخطاء النماذج"],
        ],
        [3.2, 4.2, 2.3, 5],
    )

    add_heading_rtl(doc, "2.3 تدرجات الخلفية", 2)
    add_table(
        doc,
        ["الموقع", "اللون (Hue)", "الشفافية"],
        [
            ["أعلى الصفحة", "تركواز 195", "7%"],
            ["يمين أسفل", "أزرق 250", "5%"],
            ["يسار أسفل", "تركواز 195", "4%"],
        ],
    )

    add_heading_rtl(doc, "3. الوضع الداكن (Dark Mode)", 1)
    add_heading_rtl(doc, "3.1 الألوان الرئيسية", 2)
    add_table(
        doc,
        ["الاسم", "OKLCH", "Hex تقريبي", "الاستخدام"],
        [
            ["Primary", "oklch(0.78 0.14 195)", "#5EEAD4", "نفس التركواز — أزرار وروابط"],
            ["Primary Foreground", "oklch(0.16 0.04 250)", "#1A2332", "نص على الأزرار"],
            ["Background", "oklch(0.19 0.045 250)", "#151C28", "خلفية Navy عميقة"],
            ["Foreground", "oklch(0.98 0.005 250)", "#F8FAFC", "نص أبيض"],
        ],
        [3.5, 4.5, 2.5, 5],
    )

    add_heading_rtl(doc, "3.2 الألوان الفرعية", 2)
    add_table(
        doc,
        ["الاسم", "OKLCH", "Hex تقريبي", "الاستخدام"],
        [
            ["Secondary", "oklch(0.30 0.055 248)", "#2D3A4F", "خلفيات ثانوية"],
            ["Secondary Foreground", "oklch(0.88 0.06 195)", "#A7F3EC", "نص ثانوي فاتح"],
            ["Accent", "oklch(0.33 0.075 195)", "#2A4550", "تمييز، hover"],
            ["Accent Foreground", "oklch(0.84 0.10 195)", "#99F6E4", "نص accent"],
            ["Muted", "oklch(0.32 0.05 248)", "#2A3548", "خلفيات باهتة"],
            ["Muted Foreground", "oklch(0.74 0.04 250)", "#94A3B8", "نصوص ثانوية"],
            ["Card", "oklch(0.26 0.058 248)", "#243044", "بطاقات وsidebar"],
            ["Border", "oklch(0.38 0.075 200)", "#3D5566", "حدود"],
            ["Input", "oklch(0.22 0.05 250)", "#1E2A3A", "حقول الإدخال"],
            ["Ring (Focus)", "oklch(0.78 0.14 195 / 45%)", "تركواز 45%", "حلقة التركيز"],
            ["Destructive", "oklch(0.62 0.2 25)", "#EF4444", "أخطاء"],
        ],
        [3.2, 4.2, 2.3, 5],
    )

    add_heading_rtl(doc, "3.3 تدرجات الخلفية", 2)
    add_table(
        doc,
        ["الموقع", "اللون (Hue)", "الشفافية"],
        [
            ["أعلى الصفحة", "تركواز 195", "18%"],
            ["يمين أسفل", "أزرق 250", "12%"],
            ["يسار أسفل", "ذهبي/برتقالي 55", "8%"],
        ],
    )

    add_heading_rtl(doc, "4. مقارنة سريعة: فاتح vs داكن", 1)
    add_table(
        doc,
        ["العنصر", "فاتح", "داكن"],
        [
            ["خلفية الصفحة", "#F7F9FC", "#151C28"],
            ["البطاقات", "#FFFFFF", "#243044"],
            ["النص الرئيسي", "#1E293B", "#F8FAFC"],
            ["اللون الرئيسي Primary", "#5EEAD4 (ثابت)", "#5EEAD4 (ثابت)"],
            ["الحدود", "#DCE8EA", "#3D5566"],
            ["التوهج الخلفي", "خفيف 4–7%", "أقوى 8–18%"],
        ],
        [4, 4.5, 4.5],
    )

    add_heading_rtl(doc, "5. ألوان وظيفية إضافية (Tailwind)", 1)
    add_table(
        doc,
        ["اللون", "Tailwind", "Hex", "الاستخدام"],
        [
            ["نجاح", "emerald-500/600", "#10B981 / #059669", "رفع ناجح، تحليل مكتمل"],
            ["تحذير", "amber-500/600", "#F59E0B / #D97706", "انتظار، معالجة"],
            ["بنفسجي", "purple-500/600", "#A855F7 / #9333EA", "التواصل، تدرجات"],
            ["أزرق", "blue-400/500", "#60A5FA / #3B82F6", "بطاقة الحروف الأبجدية"],
            ["برتقالي Toast", "مخصص", "#F67D31", "إشعارات تسجيل الدخول"],
        ],
        [2.5, 3.5, 3.5, 5],
    )

    add_heading_rtl(doc, "6. ألوان فئات الدروس", 1)
    add_table(
        doc,
        ["الفئة", "اللون"],
        [
            ["الحروف الأبجدية", "أزرق blue-500"],
            ["الأرقام والعد", "زمردي emerald-500"],
            ["كلمات شائعة", "بنفسجي purple-500"],
            ["الأطعمة والمشروبات", "وردي/أحمر"],
            ["المشاعر والأحاسيس", "بنفسجي"],
            ["السفر والسياحة", "سماوي"],
            ["التسوق", "برتقالي"],
            ["الصحة والطب", "أحمر"],
            ["الرياضة والنشاط", "أخضر"],
            ["العائلة والأصدقاء", "نيلي"],
            ["الوقت والطقس", "سماوي فاتح"],
            ["المهن والعمل", "رمادي/أزرق"],
            ["الألوان", "وردي"],
        ],
        [6, 8],
    )

    add_heading_rtl(doc, "7. ملاحظات التصميم", 1)
    notes = [
        "• اللون الرئيسي Primary ثابت في الوضعين: oklch(0.78 0.14 195) — تركواز/cyan.",
        "• Hue 195 = تركواز، Hue 250 = navy أزرق — هوية المشروع.",
        "• زوايا العناصر: --radius: 1.25rem (20px).",
        "• الوضع الافتراضي في التطبيق: Dark Mode.",
        "• نظام الألوان مبني على متغيرات CSS قابلة للتبديل عبر class .dark على html.",
    ]
    for note in notes:
        add_para_rtl(doc, note, size=10)

    footer = doc.add_paragraph()
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    fr = footer.add_run("— نهاية تقرير الألوان — SignSight © 2026")
    fr.font.size = Pt(9)
    fr.font.color.rgb = RGBColor(150, 150, 150)
    fr.font.name = "Arial"

    doc.save(OUTPUT)
    return OUTPUT


if __name__ == "__main__":
    path = build_document()
    print(f"Created: {path}")
