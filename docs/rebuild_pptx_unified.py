# -*- coding: utf-8 -*-
"""Rebuild SignSight PPTX with unified dark/teal card design."""
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN

DST = r"C:\Users\HP\Downloads\بوربوينت مشروعنا - Unified.pptx"
DST2 = r"C:\Users\HP\OneDrive\Desktop\SignSight\docs\بوربوينت مشروعنا - Unified.pptx"

NAVY = RGBColor(11, 18, 32)
CARD = RGBColor(20, 32, 52)
TEAL = RGBColor(20, 184, 166)
WHITE = RGBColor(248, 250, 252)
MUTED = RGBColor(148, 163, 184)
ACCENT = RGBColor(45, 212, 191)
LINE = RGBColor(30, 58, 78)

prs = Presentation()
prs.slide_width = Emu(12192000)
prs.slide_height = Emu(6858000)
blank = prs.slide_layouts[6]
W, H = prs.slide_width, prs.slide_height


def set_run(run, size=18, bold=False, color=WHITE):
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    run.font.name = "Arial"


def new_slide():
    slide = prs.slides.add_slide(blank)
    bg = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, W, H)
    bg.fill.solid()
    bg.fill.fore_color.rgb = NAVY
    bg.line.fill.background()
    sp_tree = slide.shapes._spTree
    sp = bg._element
    sp_tree.remove(sp)
    sp_tree.insert(2, sp)
    return slide


def title_bar(slide, text, subtitle=None):
    box = slide.shapes.add_textbox(Inches(0.5), Inches(0.28), Inches(12.2), Inches(0.65))
    tf = box.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    r = p.add_run()
    r.text = text
    set_run(r, 26, True, WHITE)
    bar = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, Inches(0.5), Inches(0.92), Inches(2.0), Inches(0.055)
    )
    bar.fill.solid()
    bar.fill.fore_color.rgb = TEAL
    bar.line.fill.background()
    if subtitle:
        sb = slide.shapes.add_textbox(Inches(0.5), Inches(1.05), Inches(12.2), Inches(0.4))
        stf = sb.text_frame
        stf.word_wrap = True
        sp = stf.paragraphs[0]
        sr = sp.add_run()
        sr.text = subtitle
        set_run(sr, 13, False, MUTED)


def card(slide, left, top, width, height, title=None, lines=None, body=None, title_size=15):
    sh = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
    sh.fill.solid()
    sh.fill.fore_color.rgb = CARD
    sh.line.color.rgb = LINE
    try:
        sh.adjustments[0] = 0.1
    except Exception:
        pass
    box = slide.shapes.add_textbox(
        left + Inches(0.18),
        top + Inches(0.16),
        width - Inches(0.36),
        height - Inches(0.28),
    )
    tf = box.text_frame
    tf.word_wrap = True
    first = True
    if title:
        p = tf.paragraphs[0]
        r = p.add_run()
        r.text = title
        set_run(r, title_size, True, ACCENT)
        first = False
    if body:
        p = tf.paragraphs[0] if first else tf.add_paragraph()
        if not first:
            p.space_before = Pt(8)
        r = p.add_run()
        r.text = body
        set_run(r, 13, False, WHITE)
        first = False
    if lines:
        for i, line in enumerate(lines):
            p = tf.paragraphs[0] if first and i == 0 else tf.add_paragraph()
            if not (first and i == 0):
                p.space_before = Pt(6)
            r = p.add_run()
            r.text = line
            set_run(r, 13, False, WHITE)
            first = False
    return sh


def numbered_badge(slide, left, top, num):
    badge = slide.shapes.add_shape(
        MSO_SHAPE.OVAL, left, top, Inches(0.36), Inches(0.36)
    )
    badge.fill.solid()
    badge.fill.fore_color.rgb = TEAL
    badge.line.fill.background()
    tb = slide.shapes.add_textbox(left, top + Inches(0.02), Inches(0.36), Inches(0.36))
    tf = tb.text_frame
    tf.paragraphs[0].alignment = PP_ALIGN.CENTER
    r = tf.paragraphs[0].add_run()
    r.text = str(num)
    set_run(r, 12, True, NAVY)


def flow_row(slide, items, top=Inches(1.55), height=Inches(2.5)):
    n = len(items)
    gap = Inches(0.16)
    margin = Inches(0.45)
    box_w = (W - margin * 2 - gap * (n - 1)) / n
    for i, (title, desc) in enumerate(items):
        left = margin + i * (box_w + gap)
        card(slide, left, top, box_w, height, title=title, body=desc, title_size=14)
        numbered_badge(slide, left + Inches(0.14), top + Inches(0.14), i + 1)


def grid_cards(slide, items, top=Inches(1.45), cols=2, card_h=Inches(1.35)):
    gap_x, gap_y = Inches(0.22), Inches(0.2)
    margin = Inches(0.5)
    rows = (len(items) + cols - 1) // cols
    box_w = (W - margin * 2 - gap_x * (cols - 1)) / cols
    for i, (title, body) in enumerate(items):
        r, c = divmod(i, cols)
        left = margin + c * (box_w + gap_x)
        t = top + r * (card_h + gap_y)
        card(slide, left, t, box_w, card_h, title=title, body=body)


def footer_note(slide, text, top=Inches(5.55)):
    box = slide.shapes.add_textbox(Inches(0.5), top, Inches(12.2), Inches(0.7))
    tf = box.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    r = p.add_run()
    r.text = text
    set_run(r, 12, False, MUTED)


# ========== SLIDES ==========

# 1 Title
s = new_slide()
box = s.shapes.add_textbox(Inches(0.8), Inches(1.6), Inches(11.5), Inches(1.0))
tf = box.text_frame
p = tf.paragraphs[0]
p.alignment = PP_ALIGN.CENTER
r = p.add_run()
r.text = "SignSight"
set_run(r, 44, True, TEAL)
box2 = s.shapes.add_textbox(Inches(1.0), Inches(2.6), Inches(11.2), Inches(0.8))
tf2 = box2.text_frame
tf2.word_wrap = True
p2 = tf2.paragraphs[0]
p2.alignment = PP_ALIGN.CENTER
r2 = p2.add_run()
r2.text = "Real-Time Arabic Sign Language Translation & Digital Learning Platform"
set_run(r2, 16, False, WHITE)
card(
    s,
    Inches(2.2),
    Inches(3.6),
    Inches(9.0),
    Inches(2.3),
    title="Prepared by",
    lines=[
        "Rania Akram Abu Odeh  ·  Israa Nael Hamad  ·  Ahed Jihad Al Shaer",
        "Khetam Akram Al Masri  ·  Jamil Ibrahim Al Masri  ·  Karim Hamada Al Bayari",
        "Supervision: Dr. Sameh Abu Hasira",
        "2025 – 2026",
    ],
)

# 2 What is
s = new_slide()
title_bar(s, "What is SignSight?")
card(
    s,
    Inches(0.5),
    Inches(1.5),
    Inches(12.2),
    Inches(2.0),
    title="Live Communication",
    body="A web platform that analyzes Arabic Sign Language through a camera and converts recognized signs into understandable text and speech for deaf and hard-of-hearing users.",
)
card(
    s,
    Inches(0.5),
    Inches(3.7),
    Inches(12.2),
    Inches(2.0),
    title="Digital Learning Platform",
    body="An integrated LMS that supports sign-language education for both students and teachers — lessons, dictionary, quizzes, live sessions, and classroom tools.",
)

# 3 Problem
s = new_slide()
title_bar(s, "Problem Statement")
grid_cards(
    s,
    [
        ("Communication Barriers", "Daily interaction fails when others do not understand sign language."),
        ("Limited Interpreters", "Human interpreters are costly, scarce, and not always available."),
        ("Barriers in Education", "Learning environments often lack accessible sign-language support."),
        ("Healthcare & Public Services", "Critical settings need fast, reliable understanding without delay."),
    ],
    top=Inches(1.45),
    cols=2,
    card_h=Inches(1.7),
)

# 4 Objectives
s = new_slide()
title_bar(s, "Project Objectives")
grid_cards(
    s,
    [
        ("01  Facilitate Communication", "Help deaf users communicate with non-signers in real situations."),
        ("02  Sign → Text & Speech", "Convert recognized signs into clear Arabic text and optional speech."),
        ("03  Interactive Learning", "Make learning Arabic Sign Language easier through structured content."),
        ("04  Support Students & Teachers", "Provide tools for teaching, assignments, sessions, and progress tracking."),
    ],
    card_h=Inches(1.7),
)

# 5 Users
s = new_slide()
title_bar(s, "Target Users")
flow_row(
    s,
    [
        ("Deaf & Hard of Hearing", "Need live communication and continuous learning support."),
        ("Non-Sign Users", "Need to understand signs through text/speech output."),
        ("Students & Learners", "Need lessons, practice, quizzes, and progress paths."),
        ("Teachers & Trainers", "Need content management, sessions, and student follow-up."),
    ],
    top=Inches(1.8),
    height=Inches(3.2),
)

# 6 In Scope
s = new_slide()
title_bar(s, "Project Scope — In Scope")
grid_cards(
    s,
    [
        ("Camera Recognition", "Arabic Sign Language recognition using a webcam."),
        ("Sign-to-Text / Speech", "Convert recognized gestures into Arabic text and speech."),
        ("Digital Learning Platform", "Dictionary, lessons, practice, and quizzes."),
        ("Student Support", "Progress path, notifications, and live class access."),
        ("Teacher Management", "Lessons, assignments, sessions, chat moderation, and students."),
        ("Trainable Vocabulary", "Add new words through video training and analysis."),
    ],
    cols=3,
    card_h=Inches(1.85),
)

# 7 Out of Scope
s = new_slide()
title_bar(s, "Project Scope — Out of Scope")
grid_cards(
    s,
    [
        ("Standalone Mobile App", "Native iOS/Android apps are not the current deliverable."),
        ("Full Sentence Translation", "Continuous NLP-level sentence understanding is future work."),
        ("Text-to-Sign Avatar", "3D avatar generation is outside the current scope."),
        ("All Sign Languages", "Focus is Arabic Sign Language, not every global variant."),
    ],
    card_h=Inches(1.7),
)
footer_note(s, "Clear boundaries improve credibility: we deliver a focused, working system — not every possible feature.")

# 8 Architecture
s = new_slide()
title_bar(s, "System Architecture", "Separation of concerns across five layers")
flow_row(
    s,
    [
        ("Browser", "Camera + MediaPipe\nclient-side CV"),
        ("Frontend", "Next.js / React\nUI & WebSocket client"),
        ("Backend", "Strapi 5\nCMS / Auth / LMS APIs"),
        ("Database", "SQLite (dev)\nPostgreSQL (prod)"),
        ("AI Engine", "FastAPI\nDTW matching"),
    ],
    top=Inches(1.7),
    height=Inches(3.0),
)
footer_note(s, "Ports in development: Frontend :3000  ·  Strapi :1337  ·  FastAPI :8000")

# 9 Stack
s = new_slide()
title_bar(s, "Technology Stack")
card(s, Inches(0.5), Inches(1.5), Inches(3.9), Inches(4.0), "Frontend", [
    "Next.js 16",
    "React 19",
    "Tailwind CSS 4",
    "MediaPipe Hands / Face Mesh",
])
card(s, Inches(4.65), Inches(1.5), Inches(3.9), Inches(4.0), "Backend / CMS", [
    "Strapi 5",
    "Users & roles (JWT)",
    "Uploads & content types",
    "LMS data (lessons, chat, sessions)",
])
card(s, Inches(8.8), Inches(1.5), Inches(3.9), Inches(4.0), "AI Service", [
    "FastAPI + Uvicorn",
    "OpenCV + NumPy",
    "Dynamic Time Warping (DTW)",
    "WebSocket /ws/translate",
])

# 10 Intro
s = new_slide()
title_bar(s, "How It Works — 1. Introduction")
card(
    s,
    Inches(0.5),
    Inches(1.6),
    Inches(12.2),
    Inches(3.6),
    title="Marketing / Landing Experience",
    lines=[
        "On entering the site, users see an introductory interface.",
        "It explains the project concept, objectives, and available services.",
        "Pages include Home, About, Features, and Contact.",
        "Goal: help visitors understand the value before registration.",
    ],
)

# 11 Login
s = new_slide()
title_bar(s, "How It Works — 2. Login & User Type")
card(
    s,
    Inches(0.5),
    Inches(1.6),
    Inches(12.2),
    Inches(3.6),
    title="Role-Based Access",
    lines=[
        "Users log in and are identified as Student or Teacher.",
        "Routes are protected by authentication and role checks.",
        "Students access learning + classroom portals.",
        "Teachers access dashboard, lessons, assignments, sessions, chat, and students.",
    ],
)

# 12 Student path
s = new_slide()
title_bar(s, "How It Works — 3. Student Learning Path")
card(
    s,
    Inches(0.5),
    Inches(1.6),
    Inches(12.2),
    Inches(3.6),
    title="Structured Learning Content",
    lines=[
        "Educational categories for letters, numbers, and words.",
        "Saved progress path for continuous learning.",
        "Useful for both deaf learners and hearing students learning sign language.",
        "Connects dictionary content with interactive practice.",
    ],
)

# 13 Quiz
s = new_slide()
title_bar(s, "How It Works — 4. Interactive Tests")
card(
    s,
    Inches(0.5),
    Inches(1.6),
    Inches(12.2),
    Inches(3.6),
    title="Assessment Inside the Learning Path",
    lines=[
        "Tests assess understanding before unlocking the next level.",
        "Questions use real sign cues (image/video-based).",
        "Supports measurable learning progress — not just content browsing.",
    ],
)

# 14 Live sessions student
s = new_slide()
title_bar(s, "How It Works — 5. Live Sessions (Student)")
card(
    s,
    Inches(0.5),
    Inches(1.6),
    Inches(12.2),
    Inches(3.6),
    title="Scheduled Classes & Archives",
    lines=[
        "Students view scheduled sessions with their teacher.",
        "Session archives remain available for review.",
        "A quick path remains open to self-learning tools (dictionary / translation).",
    ],
)

# 15 Notifications
s = new_slide()
title_bar(s, "How It Works — 6. Student Notifications")
card(
    s,
    Inches(0.5),
    Inches(1.6),
    Inches(12.2),
    Inches(3.6),
    title="Stay Updated",
    lines=[
        "Notifications for new lessons, activities, and updates.",
        "Alerts when a live session starts or is scheduled.",
        "New assignment alerts with open / mark-as-read actions.",
        "Scoped to the student’s registered teachers only.",
    ],
)

# 16 Teacher dashboard
s = new_slide()
title_bar(s, "How It Works — 7. Teacher Dashboard")
card(
    s,
    Inches(0.5),
    Inches(1.6),
    Inches(12.2),
    Inches(3.6),
    title="One Place for Classroom Operations",
    lines=[
        "Overview of students, upcoming broadcasts, and assignments.",
        "Lesson statistics and grading reminders.",
        "Shortcut to open the next live room and class chat.",
    ],
)

# 17 Teacher lessons
s = new_slide()
title_bar(s, "How It Works — 8. Teacher Lesson Management")
card(
    s,
    Inches(0.5),
    Inches(1.6),
    Inches(12.2),
    Inches(3.6),
    title="Publish Educational Content",
    lines=[
        "Create and publish lessons at Beginner / Intermediate / Advanced levels.",
        "Search and filter lessons quickly.",
        "Content is stored permanently in the database.",
    ],
)

# 18 Assignments
s = new_slide()
title_bar(s, "How It Works — 9. Assignments")
card(
    s,
    Inches(0.5),
    Inches(1.6),
    Inches(12.2),
    Inches(3.6),
    title="Create, Submit, and Grade",
    lines=[
        "Teachers create assignments (e.g., upload a video of common signs).",
        "Students receive notifications and submit work.",
        "Teachers review submissions from the teacher portal.",
    ],
)

# 19 Sessions
s = new_slide()
title_bar(s, "How It Works — 10. Live Sessions (Teacher)")
card(
    s,
    Inches(0.5),
    Inches(1.6),
    Inches(12.2),
    Inches(3.6),
    title="Schedule and Run Live Classes",
    lines=[
        "Schedule a new session with title, level, date, and capacity.",
        "Open the room immediately when class starts.",
        "Track attendance and keep a session history.",
        "Note: these are online live sessions via the platform (not physical-only).",
    ],
)

# 20 Class community
s = new_slide()
title_bar(s, "How It Works — 11. Class Community")
card(
    s,
    Inches(0.5),
    Inches(1.6),
    Inches(12.2),
    Inches(3.6),
    title="Moderated Classroom Chat",
    lines=[
        "Teacher-controlled chat for class members only.",
        "Send text, images, and videos.",
        "Delete inappropriate messages.",
        "Temporarily mute a participant to keep a safe learning environment.",
    ],
)

# 21 My students
s = new_slide()
title_bar(s, "How It Works — 12. My Students")
card(
    s,
    Inches(0.5),
    Inches(1.6),
    Inches(12.2),
    Inches(3.6),
    title="Monitor Learner Progress",
    lines=[
        "Active students, average achievement, and new enrollments.",
        "Search / filter by status and level.",
        "Progress bars, last-seen dates, group actions, and mass messaging.",
    ],
)

# 22 Techniques overview
s = new_slide()
title_bar(s, "Techniques Used in Live Translation")
flow_row(
    s,
    [
        ("Frontend", "Next.js (React)\nWeb interface"),
        ("Backend", "Strapi\nAPIs & content"),
        ("Recognition API", "FastAPI + Python\nAI processing"),
        ("Computer Vision", "MediaPipe\nHand landmarks"),
        ("Matching", "DTW\nGesture matching"),
        ("Database", "Persistent\nstorage"),
    ],
    top=Inches(1.7),
    height=Inches(3.2),
)

# 23 Pipeline
s = new_slide()
title_bar(s, "Real-Time Sign Language Translation")
flow_row(
    s,
    [
        ("Camera", "Capture the\nperformed sign"),
        ("MediaPipe / CV", "Extract hand\nlandmarks"),
        ("WebSocket", "Real-time feature\ntransfer"),
        ("FastAPI + DTW", "Match against\ntrained gestures"),
        ("Text / Speech", "Show translation\n+ optional speech"),
    ],
    top=Inches(1.8),
    height=Inches(3.2),
)

# 24 Feature vector (keep style)
s = new_slide()
title_bar(
    s,
    "What Does the System See in Each Frame?",
    "Feature Vector Design — from MediaPipe landmarks to a 138-D representation",
)
flow_row(
    s,
    [
        ("Two Hands × 21 Points", "21 landmarks per hand\n× (x, y, z)\n= 63 values / hand"),
        ("Shape Normalization", "Wrist-origin\nScale invariance\nCanonical palm rotation"),
        ("Inter-Hand Relation", "Wrist delta (x,y,z)\n+ distance\n= 4 dimensions"),
        ("Face / Mouth Proximity", "Relative distances\nfinger & wrist to face\n= 8 dimensions"),
    ],
    top=Inches(1.55),
    height=Inches(2.4),
)
card(
    s,
    Inches(0.5),
    Inches(4.2),
    Inches(12.2),
    Inches(1.7),
    title="Total per frame: 63 + 63 + 4 + 8 = 138 dimensions",
    lines=[
        "Why mouth proximity? Two signs may share finger shape but differ by location (mouth vs chest).",
        "Backward compatible: older samples (63 / 126 / 130) expand automatically to 138.",
    ],
)

# 25 DTW
s = new_slide()
title_bar(s, "Matching Motion Across Time", "Why Dynamic Time Warping (DTW)? — same sign, different speed")
card(s, Inches(0.45), Inches(1.55), Inches(4.0), Inches(3.9), "1) The Problem", [
    "The same sign may be performed faster or slower.",
    "Frame-by-frame comparison fails when timing differs.",
    "We need flexible temporal alignment with the trained template.",
])
card(s, Inches(4.65), Inches(1.55), Inches(4.0), Inches(3.9), "2) DTW Solution", [
    "Aligns two sequences with unequal speed.",
    "Frame cost includes both-hand shape + face proximity.",
    "Sakoe–Chiba band speeds up live matching.",
    "Resample sequences (~20 frames in training).",
])
card(s, Inches(8.85), Inches(1.55), Inches(4.0), Inches(3.9), "3) Accepting a Result", [
    "We do not show just the nearest word.",
    "Confidence threshold required (e.g. ≥ ~55%).",
    "Weak guesses / low motion energy are rejected.",
    "Hand-count or face-zone conflict adds a penalty.",
])

# 26 Training
s = new_slide()
title_bar(
    s,
    "How Does a New Word Enter the System?",
    "Custom Vocabulary Training Pipeline — teach SignSight a new Arabic sign",
)
flow_row(
    s,
    [
        ("Select a Word", "New Arabic word\nin the Training page"),
        ("Up to 5 Videos", "Record or upload\ndifferent angles/speeds"),
        ("Strapi Upload", "Store video +\nword metadata"),
        ("FastAPI Analysis", "/process-video\nHands + Face → keypoints"),
        ("Live Translation", "Reload vocabulary\nword ready immediately"),
    ],
    top=Inches(1.55),
    height=Inches(2.4),
)
card(
    s,
    Inches(0.5),
    Inches(4.2),
    Inches(12.2),
    Inches(1.7),
    title="Academic value: locally trainable vocabulary",
    lines=[
        "No need to rebuild a large model from scratch for every Arabic word.",
        "Near-mouth words: keep the face visible during recording for better Face Mesh features.",
    ],
)

# 27 Direct translation summary
s = new_slide()
title_bar(s, "Direct Translation in Practice")
card(
    s,
    Inches(0.5),
    Inches(1.6),
    Inches(12.2),
    Inches(3.6),
    title="Sign → Text and Audio",
    lines=[
        "Track hands and face in the browser.",
        "Match the motion sequence with the trained dictionary.",
        "Display Arabic text with optional pronunciation.",
        "Confidence and cooldown reduce weak or repeated false matches.",
    ],
)

# 28 Performance
s = new_slide()
title_bar(s, "Performance Optimization Strategies")
grid_cards(
    s,
    [
        ("01  Data Transfer", "Client-side feature extraction — send 138 features instead of raw video."),
        ("02  Processing Speed", "Real-time client-side CV up to ~60 FPS with reduced server load."),
        ("03  Network Latency", "WebSocket real-time transfer targeting low end-to-end delay."),
        ("04  Matching Efficiency", "Optimized DTW, temporal resampling (~20 frames), Sakoe–Chiba band, in-memory cache."),
    ],
    card_h=Inches(1.7),
)

# 29 Results metrics
s = new_slide()
title_bar(s, "Testing Results & Validation Metrics")
grid_cards(
    s,
    [
        ("Single-Hand Gestures", "Accuracy: 94.2%"),
        ("Dual-Hand Gestures", "Accuracy: 91.8%"),
        ("Face-Proximity Signs", "Accuracy: 89.5%"),
        ("Average Latency", "~68 ms"),
    ],
    card_h=Inches(1.55),
)
footer_note(
    s,
    "Face Mesh improved recognition of signs involving hand–face proximity. Metrics depend on lighting, camera angle, and training quality.",
    top=Inches(5.0),
)

# 30 Challenges
s = new_slide()
title_bar(s, "Challenges We Faced")
grid_cards(
    s,
    [
        ("Real-Time Recognition", "Keep latency low while streaming continuous motion."),
        ("Recognition Accuracy", "Handle similar shapes and variable user performance."),
        ("Lighting & Background", "Detection quality changes with environment conditions."),
        ("System Integration", "Coordinate Frontend, Strapi, and FastAPI reliably."),
        ("Response Time", "Avoid heavy processing that blocks the live experience."),
        ("Trainable Vocabulary", "Support new words without retraining a huge model."),
    ],
    cols=3,
    card_h=Inches(1.7),
)

# 31 Solutions
s = new_slide()
title_bar(s, "How We Solved Challenges")
grid_cards(
    s,
    [
        ("AI Pipeline", "Optimized processing and confidence-based acceptance."),
        ("Preprocessing", "Normalization, resampling, and face-proximity features."),
        ("Hand Detection", "MediaPipe Hands with practical detection thresholds."),
        ("APIs", "Clear REST + WebSocket contracts between services."),
        ("Less Data on Wire", "Send feature vectors instead of continuous raw video."),
        ("Faster Matching", "Sakoe–Chiba band and in-memory gesture cache."),
    ],
    cols=3,
    card_h=Inches(1.7),
)

# 32 Results
s = new_slide()
title_bar(s, "Results")
grid_cards(
    s,
    [
        ("Real-Time Sign Recognition", "Camera-based Arabic sign matching is operational."),
        ("AI-Based Translation", "DTW engine returns text with confidence."),
        ("Interactive Learning", "Dictionary, lessons, practice, and quizzes."),
        ("System Integration", "Next.js + Strapi + FastAPI work as one product."),
        ("Classroom LMS", "Teacher/student portals with sessions and chat."),
        ("Performance Evaluation", "Measured accuracy categories and latency."),
    ],
    cols=3,
    card_h=Inches(1.7),
)

# 33 Future
s = new_slide()
title_bar(s, "Future Development")
grid_cards(
    s,
    [
        ("Larger Dataset", "Expand trained Arabic vocabulary with more samples."),
        ("Higher Accuracy", "Tune thresholds and improve lighting robustness."),
        ("More Sign Languages", "Optional support beyond Arabic after local maturity."),
        ("Voice-to-Sign", "Richer playback paths for hearing users."),
        ("Advanced AI Models", "Sequence models when more labeled data is available."),
        ("Large-Scale Deployment", "Cloud deployment with stronger production ops."),
    ],
    cols=3,
    card_h=Inches(1.7),
)

# 34 Business
s = new_slide()
title_bar(s, "Business Model & Monetization Plan")
grid_cards(
    s,
    [
        ("Freemium Model", "Core learning and basic translation remain accessible."),
        ("Premium Subscription", "Advanced features and expanded training capacity."),
        ("Institutional Plans", "Schools, centers, and associations licenses."),
        ("B2B Partnerships", "Integrations with education and accessibility providers."),
        ("Future Revenue", "Analytics, content packs, and enterprise support."),
        ("Social Impact First", "Accessibility remains a core product principle."),
    ],
    cols=3,
    card_h=Inches(1.7),
)

# 35 Thank you
s = new_slide()
box = s.shapes.add_textbox(Inches(0.8), Inches(2.0), Inches(11.5), Inches(1.0))
tf = box.text_frame
p = tf.paragraphs[0]
p.alignment = PP_ALIGN.CENTER
r = p.add_run()
r.text = "Thank You"
set_run(r, 44, True, TEAL)
box2 = s.shapes.add_textbox(Inches(1.2), Inches(3.2), Inches(10.8), Inches(1.2))
tf2 = box2.text_frame
tf2.word_wrap = True
p2 = tf2.paragraphs[0]
p2.alignment = PP_ALIGN.CENTER
r2 = p2.add_run()
r2.text = "SignSight — Breaking Communication Barriers Through Technology"
set_run(r2, 16, False, WHITE)
p3 = tf2.add_paragraph()
p3.alignment = PP_ALIGN.CENTER
p3.space_before = Pt(14)
r3 = p3.add_run()
r3.text = "Questions & Discussion"
set_run(r3, 14, False, MUTED)

prs.save(DST)
prs.save(DST2)
print("slides", len(prs.slides))
print("saved", DST)
print("saved", DST2)
