# -*- coding: utf-8 -*-
"""Generate Word report for committee presentation (upload + live translation)."""
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import os

doc = Document()

for section in doc.sections:
    section.top_margin = Cm(2)
    section.bottom_margin = Cm(2)
    section.left_margin = Cm(2.2)
    section.right_margin = Cm(2.2)
    sectPr = section._sectPr
    sectPr.append(OxmlElement("w:bidi"))


def set_run_font(run, size=12, bold=False, color=None):
    run.font.name = "Traditional Arabic"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "Traditional Arabic")
    run._element.rPr.rFonts.set(qn("w:cs"), "Traditional Arabic")
    run.font.size = Pt(size)
    run.bold = bold
    if color:
        run.font.color.rgb = color
    rPr = run._element.get_or_add_rPr()
    rPr.append(OxmlElement("w:rtl"))


def add_heading_ar(text, level=1):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    p._p.get_or_add_pPr().append(OxmlElement("w:bidi"))
    sizes = {0: 22, 1: 18, 2: 15, 3: 13}
    run = p.add_run(text)
    set_run_font(run, size=sizes.get(level, 14), bold=True, color=RGBColor(0x0B, 0x5F, 0x6B))
    return p


def add_para(text, bold=False, size=12, space_after=8):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.35
    p._p.get_or_add_pPr().append(OxmlElement("w:bidi"))
    run = p.add_run(text)
    set_run_font(run, size=size, bold=bold)
    return p


def add_bullet(text, size=12):
    p = doc.add_paragraph(style="List Bullet")
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.3
    p._p.get_or_add_pPr().append(OxmlElement("w:bidi"))
    for r in list(p.runs):
        r.text = ""
    if p.runs:
        p.runs[0].text = text
        set_run_font(p.runs[0], size=size)
    else:
        run = p.add_run(text)
        set_run_font(run, size=size)
    return p


add_heading_ar(
    "تقرير تقني — رفع الفيديوهات والترجمة المباشرة في نظام SignSight",
    0,
)
add_para("مخصص للعرض أمام لجنة المناقشة", size=13, bold=True)
add_para(
    "يشمل هذا الملف الشرح التقني الكامل، التقنيات والمكتبات، تدفق العمل، "
    "المشاكل والحلول، ونصّاً شفهياً جاهزاً كأنكِ واقفة أمام اللجنة.",
    size=12,
)

# ========== ORAL SCRIPT ==========
add_heading_ar("أولاً: نص الشرح الشفهي أمام اللجنة (اقرئيه كما هو)", 1)

add_para(
    "السلام عليكم أعضاء اللجنة المحترمين. اليوم راح أشرح الجزء التقني المسؤول عن "
    "تدريب الإشارات وترجمتها مباشرة داخل نظام SignSight، وهو من أهم أجزاء المشروع "
    "لأنه يحوّل حركة اليد إلى نص مفهوم.",
    size=13,
)

add_para(
    "ببساطة، النظام يشتغل على مرحلتين مترابطتين. المرحلة الأولى هي صفحة رفع الفيديوهات، "
    "وفيها المستخدم أو المعلّم يدخل الكلمة أو الحرف بلغة الإشارة، مثل حرف «ع» أو كلمة «قلب»، "
    "ثم يسجّل عدة فيديوهات قصيرة لهذه الإشارة. إحنا خلّينا حتى خمس فيديوهات لكل كلمة عشان "
    "النظام يتعلّم الإشارة بأشكال وأوقات مختلفة، مو من عينة وحدة بس. بعد الرفع، الفيديو ما "
    "ينحفظ وخلاص؛ يُرسل إلى سيرفر الذكاء الاصطناعي، والسيرفر يستخدم مكتبة MediaPipe مع "
    "OpenCV عشان يستخرج مفاصل اليد من كل إطار في الفيديو. النتيجة تكون تسلسلاً رقمياً يمثّل "
    "شكل الأصابع والمفاصل عبر الزمن، ويُحفظ في قاعدة البيانات مع عدد الأيدي المستخدمة في "
    "الحركة، يعني هل الإشارة بيد واحدة ولا بيدين. هذا مهم جداً لأن بعض الحروف تحتاج يد وحدة "
    "وبعض الكلمات تحتاج يدين.",
    size=13,
)

add_para(
    "المرحلة الثانية هي الترجمة المباشرة. المستخدم يفتح الكاميرا، والنظام يرصد اليد لحظياً "
    "بنفس فكرة المفاصل، ويرسل هذه الملامح عبر اتصال WebSocket إلى سيرفر FastAPI. السيرفر "
    "يجمع سلسلة الإطارات الحية ويقارنها مع كل الحركات المُدرَّبة باستخدام خوارزمية اسمها "
    "Dynamic Time Warping أو DTW. ليش DTW؟ لأن الشخص ممكن يعمل الإشارة أسرع أو أبطأ من "
    "الفيديو المُدرَّب، فـ DTW يطابق التسلسلين حتى لو اختلف التوقيت. بعد المقارنة نحسب نسبة "
    "ثقة، وما نقبل الترجمة إلا إذا كانت الثقة عالية وكافية، ولو كانت النتيجة ضعيفة أو غامضة "
    "النظام يرفض يفرض كلمة غلط.",
    size=13,
)

add_para(
    "من الناحية المعمارية، فصلنا النظام لثلاث طبقات: واجهة Next.js للمستخدم، وStrapi لحفظ "
    "الفيديوهات والبيانات، وFastAPI بلغة Python لمعالجة الرؤية والمطابقة. هذا الفصل يخلّي "
    "كل جزء مسؤول عن مهمة واضحة، ويسهّل الصيانة والتطوير. اللغات المستخدمة هي JavaScript "
    "وJSX في الواجهة، وJavaScript في Strapi، وPython في محرك الذكاء، مع JSON لتخزين تسلسل المفاصل.",
    size=13,
)

add_para(
    "واجهتنا أثناء التطوير مشكلة حقيقية ومهمة: أحياناً النظام يخلط بين حركة بيدَين مثل «قلب» "
    "وحرف بيد واحدة مثل «ع». السبب إن الكاميرا أحياناً ترصد يداً واحدة فقط أثناء حركة تحتاج يدين، "
    "فكان النظام يبحث ضمن حروف اليد الواحدة ويختار أقرب حرف بالغلط. عالجنا الموضوع بحفظ عدد "
    "الأيدي لكل حركة، والمطابقة تصير فقط بين حركات بنفس عدد الأيدي، ومع عتبات ثقة أصارم لليد "
    "الواحدة، ولو النظام شك إن الحركة ناقصة يطلب من المستخدم إظهار اليدين معاً بدل ما يترجم "
    "ترجمة خاطئة. كمان ضبطنا موضوع التكرار: بعد كل ترجمة ناجحة في فترة تهدئة قصيرة حتى ما "
    "تتكرر نفس الكلمة فوراً، والمستخدم يقدر يعمل الحركة التالية بوضوح.",
    size=13,
)

add_para(
    "في الختام، الجزء هذا ما يعتمد على تخمين عشوائي، يعتمد على استخراج مفاصل اليد، وتطبيع "
    "الشكل حتى ما تتأثر المقارنة بموقع الجسم في الكادر، ثم مطابقة زمنية ذكية مع قواعد قبول "
    "ورفض واضحة. وبهذا نقدر نقول إن التدريب يعلّم النظام الإشارة، والترجمة المباشرة تحوّل "
    "الإشارة الحية إلى نص، مع حماية من الأخطاء الشائعة بين الإشارات المتشابهة. شكراً لكم، "
    "ومستعدة لأي أسئلة.",
    size=13,
)

add_para("مدة مقترحة لهذا النص: حوالي 2.5 إلى 3.5 دقائق.", size=12, bold=True)

add_heading_ar("نسخة أقصر (حوالي دقيقة ونصف) إن طلبوا اختصاراً", 2)
add_para(
    "نظام SignSight في هذا الجزء يعمل على مرحلتين: أولاً تدريب الإشارات عبر رفع فيديوهات، "
    "حيث نستخرج مفاصل اليد بـ MediaPipe ونحفظ تسلسلاً رقمياً مع عدد الأيدي. ثانياً الترجمة "
    "المباشرة عبر الكاميرا وWebSocket، حيث نقارن الحركة الحية مع القوالب المُدرَّبة باستخدام "
    "DTW ونقبل النتيجة فقط إذا تجاوزت عتبة الثقة. المعمارية مقسومة إلى Next.js وStrapi و"
    "FastAPI، وحللنا مشكلة خلط الحركات أحادية اليد مع ثنائية اليد بحفظ hands لكل إشارة "
    "ومنع المطابقة عبر أعداد أيدي مختلفة.",
    size=13,
)

# ========== Q&A ==========
add_heading_ar("أسئلة متوقعة من اللجنة وإجابات قصيرة", 1)

add_para("س: ليش MediaPipe مو شبكة عصبية كاملة لتصنيف الإشارة؟", bold=True)
add_para(
    "ج: لأن قاموسنا مخصص وقابل للتوسعة من المستخدم. استخراج المفاصل + DTW أوضح وأسهل "
    "للشرح والصيانة، ويعطي نتائج جيدة مع عينات تدريب قليلة نسبياً."
)

add_para("س: ليش WebSocket مو HTTP عادي؟", bold=True)
add_para(
    "ج: الترجمة المباشرة تحتاج بثاً مستمراً لإطارات اليد. WebSocket يفتح قناة دائمة أسرع "
    "وأقل تكلفة من طلب HTTP لكل إطار."
)

add_para("س: ليش التطبيع؟", bold=True)
add_para(
    "ج: حتى نقارن شكل الأصابع والمفاصل، مو مكان الشخص في الكادر أو بُعده عن الكاميرا."
)

add_para("س: كيف منعتِ خلط قلب مع ع؟", bold=True)
add_para(
    "ج: كل حركة محفوظة بعدد الأيدي، والمطابقة فقط داخل نفس العدد، مع رفض الترجمة إذا "
    "رُصدت يد واحدة والحركة تشبه قالباً بيدين."
)

add_para("س: وين تُحفظ بيانات التدريب؟", bold=True)
add_para(
    "ج: المصدر الرسمي في Strapi مع الفيديو ونقاط المفاصل، وهناك كاش تشغيلي gesture_db.json "
    "يستخدمه FastAPI للمطابقة السريعة أثناء الترجمة المباشرة."
)

# ========== FULL TECHNICAL ==========
add_heading_ar("ثانياً: الشرح التقني الكامل", 1)

add_heading_ar("1) الصورة الكبيرة", 2)
add_para(
    "النظام يتعلّم إشارة اليد من فيديوهات مُدرَّبة، ثم يقارن حركة المفاصل من الكاميرا "
    "المباشرة مع القوالب المحفوظة باستخدام Dynamic Time Warping، ويرجع الكلمة إذا تجاوزت "
    "نسبة الثقة الحد الأدنى — مع احترام عدد الأيدي (يد واحدة أو يدين)."
)

add_para("ثلاث خدمات تعمل معاً:", bold=True)
add_bullet(
    "Next.js (الواجهة) — المنفذ 3000: صفحة رفع الفيديوهات + صفحة الترجمة المباشرة."
)
add_bullet(
    "Strapi (قاعدة البيانات والملفات) — المنفذ 1337: حفظ الفيديو، الكلمة، نقاط المفاصل بعد التحليل."
)
add_bullet(
    "FastAPI (محرك الذكاء) — المنفذ 8000: تحليل الفيديو + مطابقة الحركة المباشرة عبر WebSocket."
)

add_heading_ar("2) اللغات المستخدمة ولماذا", 2)
add_bullet(
    "JavaScript / JSX — الواجهة (Next.js + React): بناء واجهات تفاعلية، كاميرا، رفع ملفات، WebSocket."
)
add_bullet("JavaScript (Node) — Strapi: CMS جاهز لرفع الميديا وإدارة السجلات.")
add_bullet(
    "Python — FastAPI وsign_engine.py: معالجة فيديو، MediaPipe، NumPy، خوارزمية DTW."
)
add_bullet("JSON — gesture_db.json وحقول Strapi: تخزين تسلسل المفاصل بين الخدمات.")
add_bullet("WebSocket — بروتوكول /ws/translate: بث مستمر لإطارات اليد.")

add_heading_ar("3) قاموس التقنيات والمكتبات", 2)

add_para("أ) الواجهة", bold=True)
add_bullet("Next.js: إطار React لصفحات التطبيق.")
add_bullet("React: مكوّنات واجهة تفاعلية.")
add_bullet("react-webcam: الوصول لكاميرا الجهاز.")
add_bullet("MediaRecorder: تسجيل فيديو WebM للتدريب.")
add_bullet("@mediapipe/hands: رصد 21 مفصل لكل يد في المتصفح.")
add_bullet("WebSocket: اتصال حي مع FastAPI.")
add_bullet(
    "handFeatures.js: تحويل نقاط MediaPipe إلى متجه أرقام (63 لكل يد / 126 لليدين)."
)

add_para("ب) التخزين", bold=True)
add_bullet("Strapi: إدارة المحتوى ورفع الفيديو وربطه بكلمة.")
add_bullet(
    "saved-translation: نموذج بيانات (كلمة + فيديو + نقاط مفاصل + حالة التحليل)."
)

add_para("ج) محرك الذكاء", bold=True)
add_bullet("FastAPI: API بايثون لـ HTTP وWebSocket.")
add_bullet("Uvicorn: تشغيل سيرفر FastAPI.")
add_bullet("OpenCV: قراءة إطارات فيديو التدريب.")
add_bullet("MediaPipe Hands (Python): استخراج مفاصل اليد من فيديو التدريب.")
add_bullet("NumPy: حسابات المتجهات والمسافات وإعادة أخذ العينات.")
add_bullet("DTW: مقارنة تسلسلين بسرعات مختلفة (مُنفَّذ داخل sign_engine.py).")
add_bullet("gesture_db.json: كاش محلي للحركات الجاهزة للمطابقة السريعة.")

add_para("د) مفاهيم مهمة", bold=True)
add_bullet("Landmark / مفصل: نقطة على اليد — أساس المقارنة.")
add_bullet("Feature vector: تمثيل رقمي لشكل اليد بعد التطبيع.")
add_bullet(
    "التطبيع: طرح المعصم + تحجيم + محاذاة زاوية — المقارنة على شكل الأصابع لا موقع الجسم."
)
add_bullet("Sequence: سلسلة إطارات عبر الزمن.")
add_bullet("SEQUENCE_LENGTH = 20: كل حركة تُعاد عيّناتها إلى 20 إطاراً.")
add_bullet("Confidence: نسبة تطابق مشتقة من مسافة DTW.")
add_bullet("Hand count: عدد الأيدي (1 أو 2) لمنع خلط الإشارات.")

add_heading_ar("4) جزء رفع الفيديوهات (التدريب)", 2)
add_para("المسار: /dashboard/DictionaryPage/TrainingPage")
add_para("الملف: SignSightfront-main/.../TrainingPage/page.jsx")

add_para("تدفق العمل:", bold=True)
add_bullet("المستخدم يدخل الكلمة/الحرف.")
add_bullet(
    "يسجّل حتى 5 فيديوهات لكل كلمة (حوالي 5 ثوانٍ لكل تسجيل) أو يرفع ملفاً."
)
add_bullet("رفع الفيديو إلى Strapi عبر /api/upload.")
add_bullet("إنشاء سجل عبر /api/saved-translations/save-sign.")
add_bullet("Strapi يستدعي FastAPI: POST /api/process-video.")
add_bullet("FastAPI يفتح الفيديو بـ OpenCV ويستخرج المفاصل بـ MediaPipe.")
add_bullet("يبني تسلسلاً بطول 20 إطاراً × 126 رقم، مع hands=1 أو 2.")
add_bullet(
    "يحفظ في gesture_db.json ويرجع النقاط لـ Strapi (is_analyzed = true)."
)

add_para(
    "ملاحظة: هيكل اليد على صفحة التدريب للعرض فقط. التحليل الحقيقي للتدريب يتم على السيرفر (Python)."
)

add_heading_ar("5) جزء الترجمة المباشرة", 2)
add_para("المسار: /dashboard/DictionaryPage")
add_para("الاتصال: ws://localhost:8000/ws/translate")

add_para("التدفق:", bold=True)
add_bullet("تشغيل الكاميرا واتصال WebSocket.")
add_bullet("MediaPipe في المتصفح يرصد اليدين.")
add_bullet("handFeatures.js يحوّل النقاط إلى متجه 126.")
add_bullet("الإرسال عبر WebSocket كل حوالي 80–100ms.")
add_bullet("عند وصول ≥ 14 إطاراً تبدأ المطابقة.")
add_bullet("match(): فلترة بعدد الأيدي + DTW + فحص الثقة والغموض.")
add_bullet("عند النجاح: كلمة + ثقة + نطق عربي اختياري.")
add_bullet("بعدها تهدئة قصيرة + طلب إنزال اليدين قبل الحركة التالية.")

add_para("حالات الرسائل:", bold=True)
add_bullet("ready: متصل وجاهز.")
add_bullet("hand_detected: رصد يد ويجمع إطارات.")
add_bullet("searching: يقارن مع القوالب.")
add_bullet("success: ترجمة مقبولة.")
add_bullet("low_confidence: مرشح ضعيف / ناقص (مثل: تحتاج يدين).")
add_bullet("cooldown / ready_for_next: انتظار بين حركتين.")

add_heading_ar("6) محرك المطابقة", 2)
add_para("الملف: ai/sign_engine.py")
add_bullet("كل يد: 21 مفصل × 3 = 63؛ يدين = 126.")
add_bullet("التطبيع يمنع تأثر المقارنة بموقع الجسم.")
add_bullet("DTW يطابق الإشارة حتى لو اختلفت السرعة.")
add_bullet("كل عينة تحفظ hands؛ المطابقة فقط مع نفس العدد.")
add_bullet(
    "حدود مهمة: MATCH_THRESHOLD=1.55؛ قبول يدين ≥72%؛ قبول يد واحدة ≥88%؛ "
    "هامش غموض SECOND_BEST_MARGIN=0.18."
)

add_heading_ar("7) المشاكل وكيف حُلّت", 2)
add_bullet(
    "خلط قلب ↔ ع/ج: فلترة عدد الأيدي + عقوبة عدم التطابق + حماية partial DTW + عتبة أصارم لليد الواحدة."
)
add_bullet("ترجمة خاطئة بثقة عالية: رفض الضعيف/الغامض وإرسال low_confidence.")
add_bullet("عدم ترجمة الحركة الثانية: تهدئة + إعادة ضبط بعد إنزال اليدين.")
add_bullet("مطابقة مبكرة: MIN_MATCH_FRAMES = 14.")
add_bullet("فيديوهات عالقة بالتحليل: إصلاح FastAPI + إعادة معالجة المعلّق.")
add_bullet("حذف فيديو لكن المطابقة القديمة تبقى: POST /reload-gestures.")

add_heading_ar("8) علاقة Strapi وgesture_db.json", 2)
add_para(
    "المصدر الرسمي: Strapi (فيديو + كلمة + keypoints). عند التحليل أو الإقلاع أو الحذف "
    "تُحدَّث نسخة التشغيل السريع: ai/gesture_db.json التي يقرأها FastAPI أثناء الترجمة المباشرة."
)

add_heading_ar("9) مخطط التدفق", 2)
add_para(
    "التدريب: كاميرا/ملف → Next.js → Strapi (حفظ الفيديو) → FastAPI (OpenCV + MediaPipe) "
    "→ keypoints + hands → Strapi + gesture_db.json"
)
add_para(
    "الترجمة: كاميرا → MediaPipe (متصفح) → متجه 126 → WebSocket → FastAPI → DTW مقابل "
    "gesture_db → كلمة + ثقة أو رفض/تلميح"
)

add_heading_ar("10) ملفات أساسية", 2)
add_bullet("TrainingPage/page.jsx — رفع/تسجيل فيديوهات التدريب.")
add_bullet("DictionaryPage/page.jsx — الترجمة المباشرة.")
add_bullet("HandSkeletonOverlay.jsx — MediaPipe ورسم الهيكل.")
add_bullet("handFeatures.js — تحويل المفاصل لمتجه.")
add_bullet("SignSightbackend/main.py — FastAPI: تحليل فيديو + WebSocket.")
add_bullet("ai/sign_engine.py — DTW والمطابقة وعدد الأيدي.")
add_bullet("ai/hand_detector.py — غلاف MediaPipe في بايثون.")
add_bullet("saved-translation (Strapi) — نموذج بيانات التدريب.")

add_heading_ar("خاتمة التقرير", 2)
add_para(
    "لم نعتمد في هذا الجزء على تصنيف شبكة عصبية ثقيلة؛ اعتمدنا استخراج مفاصل MediaPipe "
    "ومطابقة زمنية DTW مع قواعد قبول صارمة. هذا يناسب قاموساً مخصصاً قابلاً للتوسعة، "
    "ويبقى واضحاً وقابلاً للتفسير أمام اللجنة."
)

out = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "تقرير_رفع_الفيديوهات_والترجمة_المباشرة_SignSight.docx",
)
doc.save(out)
print("SAVED", out)
