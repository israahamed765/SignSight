# -*- coding: utf-8 -*-
"""Insert new LMS screenshots into the SignSight graduation DOCX."""
from docx import Document
from docx.oxml import OxmlElement
from docx.shared import Inches, Pt, Emu
from docx.text.paragraph import Paragraph
from docx.enum.text import WD_ALIGN_PARAGRAPH

SRC = r"C:\Users\HP\OneDrive\Desktop\SignSight\docs\جاري العمل مشروع تخرج 2 استكمال - SignSight.docx"
DST = SRC
DST_DL = r"C:\Users\HP\Downloads\جاري العمل مشروع تخرج 2 استكمال - SignSight.docx"
IMG = r"C:\Users\HP\OneDrive\Desktop\SignSight\docs\thesis-screens"

SCREENS = [
    {
        "title": "*Teacher Dashboard Screen:",
        "desc": "The teacher dashboard welcomes the certified teacher and summarizes assignments waiting for grading, number of students, published lessons, and assignments. It also shows the next live broadcast with a button to open the room, and the latest class-community messages so the teacher can jump into chat quickly.",
        "caption": "Figure 21 : Teacher Dashboard Screen",
        "file": "fig26-teacher-dashboard.png",
        "toc": "           Teacher Dashboard Screen …………………………………………………………………….67",
        "lof": "Figure 21 : Teacher Dashboard Screen …………………………………………………………. 67",
    },
    {
        "title": "*Teacher Lessons Screen:",
        "desc": "In My Lessons, the teacher can add a new lesson, search and filter by level (beginner / intermediate / advanced), and see totals for all, published, and draft lessons. Each card stores the lesson permanently in the database with title, description, sign illustrations, publication status, and attachments.",
        "caption": "Figure 22 : Teacher Lessons Screen",
        "file": "fig25-teacher-lessons.png",
        "toc": "           Teacher Lessons Screen ……………………………………………………………………….68",
        "lof": "Figure 22 : Teacher Lessons Screen ……………………………………………………………. 68",
    },
    {
        "title": "*My Students Screen:",
        "desc": "The My Students page lets the teacher monitor enrolled learners: active-student count, average achievement, and new students. The teacher can search/filter, add students to a group, send a mass message, and view each student’s level, progress bar, last seen date, and join status.",
        "caption": "Figure 23 : My Students Screen",
        "file": "fig24-teacher-students.png",
        "toc": "           My Students Screen …………………………………………………………………………….69",
        "lof": "Figure 23 : My Students Screen …………………………………………………………………. 69",
    },
    {
        "title": "*Live Sessions Screen:",
        "desc": "Live Sessions allows the teacher to schedule a new session, browse upcoming sessions or history, and open a room immediately. Each session card shows title, level, topic, date/time, student capacity, attendance, and a reminder bell.",
        "caption": "Figure 24 : Live Sessions Screen",
        "file": "fig23-teacher-sessions.png",
        "toc": "           Live Sessions Screen …………………………………………………………………………..70",
        "lof": "Figure 24 : Live Sessions Screen ……………………………………………………………….. 70",
    },
    {
        "title": "*Class Community Screen:",
        "desc": "Class Community is a teacher-moderated chat for the class only. The teacher can send text, images, or video, delete inappropriate messages, and temporarily mute a student from the sidebar list. This keeps the classroom communication safe and supervised.",
        "caption": "Figure 25 : Class Community Screen",
        "file": "fig21-teacher-chat.png",
        "toc": "           Class Community Screen …………………………………………………………………….71",
        "lof": "Figure 25 : Class Community Screen …………………………………………………………. 71",
    },
    {
        "title": "*Student Notifications Screen:",
        "desc": "On the student portal, Notifications lists alerts from the student’s registered teachers only: new assignments, a live session that just started, or a newly scheduled session. The student can open the item, mark it as read, or mark all as read. A self-learning shortcut remains available.",
        "caption": "Figure 26 : Student Notifications Screen",
        "file": "fig22-student-notifications.png",
        "toc": "           Student Notifications Screen ………………………………………………………………..72",
        "lof": "Figure 26 : Student Notifications Screen …………………………………………………….. 72",
    },
]


def insert_paragraph_after(paragraph):
    new_p = OxmlElement("w:p")
    paragraph._element.addnext(new_p)
    return Paragraph(new_p, paragraph._parent)


def copy_run_font(src_run, dst_run):
    if src_run is None:
        return
    dst_run.bold = src_run.bold
    dst_run.italic = src_run.italic
    if src_run.font.size:
        dst_run.font.size = src_run.font.size
    if src_run.font.name:
        dst_run.font.name = src_run.font.name


def main():
    doc = Document(SRC)

    # Update chapter-4 screen list in TOC (after Training Screen line)
    toc_anchor = None
    lof_anchor = None
    impl_anchor = None
    for p in doc.paragraphs:
        t = (p.text or "").strip()
        if "Training Screen" in t and "…………" in t and toc_anchor is None:
            toc_anchor = p
        if t.startswith("Figure 20") or (t.startswith("Figure  20") and "Training" in t):
            if "………………" in t or "..." in t or "…" in t:
                lof_anchor = p
        if t.startswith("Figure") and "Training" in t and impl_anchor is None:
            # chapter 4 caption near implementation, not TOC
            if "………………" not in t and "…" not in t[20:]:
                impl_anchor = p
        if "*Training Screen" in t:
            impl_anchor = p

    # Prefer the last Figure 20 caption in body
    last_fig20 = None
    last_training_title = None
    for p in doc.paragraphs:
        t = p.text or ""
        if t.strip().startswith("*Training Screen"):
            last_training_title = p
        if "Figure" in t and "Training" in t and "………………" not in t:
            last_fig20 = p
    if last_fig20 is not None:
        impl_anchor = last_fig20
    elif last_training_title is not None:
        impl_anchor = last_training_title

    if toc_anchor is not None:
        cursor = toc_anchor
        sample = toc_anchor.runs[0] if toc_anchor.runs else None
        for item in SCREENS:
            np = insert_paragraph_after(cursor)
            np.style = toc_anchor.style
            r = np.add_run(item["toc"])
            copy_run_font(sample, r)
            cursor = np

    if lof_anchor is not None:
        cursor = lof_anchor
        sample = lof_anchor.runs[0] if lof_anchor.runs else None
        for item in SCREENS:
            np = insert_paragraph_after(cursor)
            np.style = lof_anchor.style
            r = np.add_run(item["lof"])
            copy_run_font(sample, r)
            cursor = np

    if impl_anchor is None:
        raise SystemExit("Could not find Training Screen / Figure 20 insertion point")

    cursor = impl_anchor
    sample_title = last_training_title.runs[0] if last_training_title and last_training_title.runs else (
        impl_anchor.runs[0] if impl_anchor.runs else None
    )

    for item in SCREENS:
        p_blank = insert_paragraph_after(cursor)
        p_blank.style = impl_anchor.style
        cursor = p_blank

        p_title = insert_paragraph_after(cursor)
        p_title.style = impl_anchor.style
        r = p_title.add_run(item["title"])
        copy_run_font(sample_title, r)
        if sample_title is None:
            r.bold = True
        cursor = p_title

        p_desc = insert_paragraph_after(cursor)
        p_desc.style = impl_anchor.style
        r = p_desc.add_run(item["desc"])
        copy_run_font(sample_title, r)
        cursor = p_desc

        p_img = insert_paragraph_after(cursor)
        p_img.style = impl_anchor.style
        p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = p_img.add_run()
        run.add_picture(f"{IMG}\\{item['file']}", width=Inches(5.7))
        cursor = p_img

        p_cap = insert_paragraph_after(cursor)
        p_cap.style = impl_anchor.style
        p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p_cap.add_run(item["caption"])
        copy_run_font(sample_title, r)
        cursor = p_cap

    doc.save(DST)
    try:
        doc.save(DST_DL)
        dl_ok = True
    except Exception as e:
        dl_ok = False
        print("downloads_save_failed", e)
    print("inserted", len(SCREENS), "screens")
    print("toc", bool(toc_anchor), "lof", bool(lof_anchor), "impl", bool(impl_anchor))
    print("saved", DST)
    if dl_ok:
        print("saved", DST_DL)


if __name__ == "__main__":
    main()
