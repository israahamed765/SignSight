# -*- coding: utf-8 -*-
"""Fill the university graduation-guide DOCX with SignSight content, keeping styles."""
from copy import deepcopy
from docx import Document
from docx.oxml.ns import qn

SRC = r"C:\Users\HP\OneDrive\Desktop\SignSight\docs\graduation-guide-original.docx"
DST = r"C:\Users\HP\OneDrive\Desktop\SignSight\docs\دليل مشروع تخرج SignSight.docx"
DST_DOWNLOADS = r"C:\Users\HP\Downloads\دليل مشروع تخرج لهندسة البرمجيات - SignSight.docx"


def set_el_text(el, text):
    """Replace visible text of a paragraph/cell while keeping the first run style."""
    text = text if text is not None else ""
    runs = el.runs
    if not runs:
        el.add_run(text)
        return
    runs[0].text = text
    for run in runs[1:]:
        run.text = ""


def set_cell_text(cell, text):
    paragraphs = cell.paragraphs
    if not paragraphs:
        cell.text = text
        return
    set_el_text(paragraphs[0], text)
    for p in paragraphs[1:]:
        set_el_text(p, "")


REPLACEMENTS = {
    "دليل إعداد تقرير مشروع التخرج": "دليل إعداد تقرير مشروع التخرج — SignSight",
    "قسم هندسة البرمجيات وقسم هندسة الذكاء الإصطناعي": "قسم هندسة البرمجيات وقسم هندسة الذكاء الاصطناعي — مشروع SignSight",
    "الإصدار: 1.0": "الإصدار: 1.1 (مواءَم لمشروع SignSight بعد تطوير المنظومة)",
    "مقدمة الدليل :": "مقدمة الدليل — تطبيقًا على مشروع SignSight:",
    "في عالم هندسة البرمجيات والذكاء الاصطناعي، لا يُقاس نجاح المشروع بجودة الكود المكتوب فحسب، بل بمدى قابليته للفهم، الصيانة، والتطوير. إن كودًا برمجياً ممتازاً بدون توثيق صحيح وكافٍ هو بمثابة وصفة فشل للمشروع، لإننا دون توثيق صحيح فلن نستطيع استخدامه أو البناء عليه.": "في عالم هندسة البرمجيات والذكاء الاصطناعي، لا يُقاس نجاح المشروع بجودة الكود فحسب، بل بقابلية الفهم والصيانة والتطوير. مشروع SignSight يجسّد هذا المبدأ: منصة متكاملة لترجمة لغة الإشارة العربية المباشرة، مع محرك رؤية حاسوبية قابل للتدريب، ومنصة تعليم رقمي (LMS) للطالب والمعلم. بدون توثيق صحيح لن يمكن تشغيل المنظومة أو البناء عليها بعد التسليم.",
    "يمثل مشروع التخرج الجسر الحقيقي الذي يعبر به الطالب من البيئة الأكاديمية النظرية إلى البيئة المهنية العملية، وخلال هذه الرحلة لا يقتصر دور مهندس البرمجيات على حل المشكلات التقنية وكتابة الخوارزميات، بل يمتد ليشمل القدرة على صياغة الأفكار، وتحليل المتطلبات، وهندسة المعمارية البرمجية بشكل منظم ومقروء للآخرين.": "يمثل مشروع التخرج الجسر من البيئة الأكاديمية إلى المهنية. في SignSight لا يقتصر العمل على خوارزمية تعرّف الإشارة، بل يشمل هندسة المتطلبات متعددة أصحاب المصلحة، ومعمارية ثلاثية الخدمات (Next.js + Strapi + FastAPI)، وتصميم تجربة استخدام عربية متجاوبة، ومسار تدريب قاموس مخصص، وأمن الهوية، واختبارات تشغيل حية للكاميرا وWebSocket.",
    "تم إعداد هذا الدليل ليكون البوصلة التي توجّه طلاب هندسة البرمجيات في توثيق مشاريع تخرجهم خطوة بخطوة. ويهدف الدليل إلى مساعدة الطالب على:": "يُستخدم هذا الدليل لتوثيق SignSight خطوة بخطوة، ويهدف إلى مساعدة الفريق على:",
    "تجسيد الأفكار: تحويل المفاهيم المجردة إلى وثائق تقنية رصينة تفهمها الهيئات التحكيمية والفرق الفنية.": "تجسيد الأفكار: تحويل فكرة «ترجمة الإشارة» إلى وثائق تقنية: مسار الترجمة الحية، متجه الملامح 138، DTW، وبوابتي الطالب/المعلم.",
    "تنظيم المنهجية: اتباع المعايير العالمية في هندسة المتطلبات (Requirements Engineering) وتصميم الأنظمة.": "تنظيم المنهجية: هندسة متطلبات وظيفية وغير وظيفية لـ SignSight (FR/NFR)، وحالات استخدام، وفصل الاهتمامات بين الواجهة وCMS ومحرك الذكاء.",
    "ضمان الاستدامة: إخراج منتج برمجي قابل للتطوير والصيانة مستقبلاً، وهو المحك الحقيقي لجودة أي نظام برمجي.": "ضمان الاستدامة: منتج قابل للتوسعة (كلمات جديدة بالتدريب، توافق عينات قديمة 63/126/130→138، إعدادات بيئة مركزية، ومسار نشر محلي/سحابي).",
    "إن التوثيق الاحترافي ليس مجرد متطلب أكاديمي للحصول على الدرجة العلمية، بل هو المهارة الأساسية التي تميز مهندس البرمجيات المحترف في سوق العمل، والبطاقة التعريفية الأولى التي تقدمها للمجتمع التقني.": "التوثيق الاحترافي لـ SignSight هو بطاقة التعريف أمام اللجنة التقنية: يشرح لماذا MediaPipe في المتصفح، لماذا DTW بدل شبكة عميقة من الصفر، وكيف يرتبط التعلّم بالترجمة.",
    "لذلك يهدف هذا الدليل إلى توحيد طريقة إعداد تقارير مشاريع التخرج لطلبة قسم هندسة البرمجيات وهندسة الذكاء الاصطناعي في جامعة فلسطين، بحيث تجمع بين:": "لذلك يوثَّق SignSight وفق دليل جامعة فلسطين لقسمي هندسة البرمجيات وهندسة الذكاء الاصطناعي، بحيث يجمع التقرير بين:",
    "ملاحظة : يتم كتابة الأبحاث باللغة الإنجليزية": "ملاحظة: يُكتب البحث الأكاديمي باللغة الإنجليزية عند الطلب الرسمي للقسم، مع الإبقاء على واجهة SignSight بالعربية (RTL) لأنها لغة المستخدم النهائي.",
    "عنوان المشروع": "عنوان المشروع: SignSight — نظام ذكي لترجمة لغة الإشارة العربية المباشرة + منصة تعليم رقمي (LMS)",
    "العام الأكاديمي": "العام الأكاديمي: 2025–2026",
    "ملخص بسيط عن المشروع في حدود 150 -300 كلمة": "ملخص SignSight (150–300 كلمة) — يُكتب عربيًا وإنجليزيًا كما يلي:",
    "مشكلة المشروع.": "مشكلة المشروع: فجوة التواصل والتعليم بلغة الإشارة؛ الاعتماد على مترجم بشري؛ أنظمة تعرّف عامة غير مخصصة للعربية؛ تجاهل قرب اليد من الوجه؛ غياب منصة تعليم مربوطة بالترجمة.",
    "الهدف.": "الهدف: بناء منظومة لحظية قابلة للتدريب تترجم الإشارة من الكاميرا إلى نص عربي، مع قاموس ذكي ودروس واختبارات وبوابتي طالب/معلم.",
    "المنهجية.": "المنهجية: Agile/Scrum تكراري؛ استخراج ملامح MediaPipe Hands + Face Mesh في المتصفح؛ مطابقة تسلسلات DTW على FastAPI؛ إدارة المحتوى والهوية عبر Strapi 5.",
    "الأدوات المستخدمة.": "الأدوات: Next.js 16، React 19، Tailwind 4، Strapi 5، FastAPI/Uvicorn، MediaPipe، OpenCV، NumPy، WebSocket، Jitsi للحصص الحية، JWT/OAuth.",
    "النتائج.": "النتائج: ترجمة حية بيدين (42 مفصلاً)، متجه إطار 138 بُعدًا، قاموس مدرَّب (~50 حركة في بيئة التطوير)، LMS متكامل، واجهات متجاوبة للجوال، شريط إتاحة، وحفظ جلسات الترجمة.",
    "Keywords:": "Keywords (SignSight):",
    "Software Engineering,": "Software Engineering, Real-Time Sign Language Recognition,",
    "Web Application,": "Next.js Web Application, Learning Management System (LMS),",
    "Artificial Intelligence,": "Computer Vision, MediaPipe Hands/Face Mesh, Dynamic Time Warping (DTW),",
    "Database,": "Strapi CMS, Gesture Database, WebSocket,",
    "Cloud Computing": "Accessibility, Arabic RTL UI, OAuth, Cloud Deployment",
    '"أدى التطور المتسارع في الأنظمة الرقمية إلى زيادة الحاجة إلى تطوير أنظمة ذكية لإدارة العمليات "...': '"أدى التوسع الرقمي إلى حاجة ملحّة لجسور تواصل مع مجتمع الصم وضعاف السمع. معظم الحلول إما تعتمد مترجمًا بشريًا مكلفًا، أو نماذج تعرّف عامة لا تُدرَّب على المفردات العربية المحلية، أو تتجاهل موضع اليد نسبةً إلى الوجه والفم — وهو فارق دلالي أساسي في الإشارة العربية. لذلك طُوّر SignSight كمنصة متكاملة: ترجمة مباشرة من الكاميرا، تدريب قاموس مخصص (حتى 5 فيديوهات/كلمة)، قاموس ذكي، دروس وتمارين واختبارات، وبوابتا طالب ومعلم مع حصص حية (Jitsi)، مع مراعاة الإتاحة والتصميم المتجاوب."',
    "ما المشكلة؟": "ما المشكلة؟ صعوبة فهم الإشارة العربية لغير المتخصصين، وغياب أداة لحظية قابلة للتدريب ومربوطة بتعليم مستمر.",
    "لماذا تحتاج إلى حل؟": "لماذا تحتاج إلى حل؟ لأنها مشكلة تواصل يومي وتعليم ودمج مجتمعي؛ الحلول البشرية محدودة التوفر والخصوصية.",
    "ما أوجه القصور في الحلول الحالية؟": "أوجه القصور: أنظمة عامة غير عربية؛ نماذج تحتاج بيانات ضخمة/GPU؛ إهمال قرب الوجه؛ فصل أداة التعرّف عن منصة LMS؛ ضعف التجربة على الجوال والإتاحة.",
    "الهدف الرئيسي": "الهدف الرئيسي (SignSight)",
    '"تطوير نظام إلكتروني لإدارة..."': '"تطوير نظام SignSight لترجمة لغة الإشارة العربية المباشرة عبر الكاميرا، مع قاموس قابل للتدريب ومنصة تعليم رقمي للطالب والمعلم."',
    "تصميم قاعدة البيانات.": "تصميم نماذج Strapi: المستخدمون، الدروس، الواجبات، الجلسات الحية، القاموس، saved-translations، keypoints، الإشعارات والدردشة.",
    "تطوير واجهات المستخدم.": "تطوير واجهات عربية RTL متجاوبة: تسويق، دخول/OAuth، لوحة تعلّم، ترجمة حية مع هيكل اليد، تدريب، قاموس ذكي، بوابتا طالب/معلم، شريط إتاحة.",
    "تطبيق نظام أمان.": "تطبيق أمان: JWT، تمييز أدوار student/teacher، حماية /dashboard و/student و/teacher، فحص Origin لـ WebSocket، توكنات داخلية بين Strapi وFastAPI.",
    "اختبار النظام.": "اختبار النظام: صحة FastAPI /health، اتصال WebSocket، تتبّع اليد (MediaPipe)، مطابقة DTW، رفع فيديو التدريب، تدفق الدروس والاختبارات، وتجاوب الجوال.",
    "ما الذي سيقدمه النظام.": "ما يقدّمه النظام: ترجمة حية (نص+ثقة+نطق اختياري)، تدريب كلمات، قاموس ذكي وإشارة اليوم، دروس/تمرين/اختبار، حفظ الجلسات، LMS (دروس، جدول، واجبات، دردشة، غرف Jitsi)، ملف شخصي ووضع داكن وإتاحة.",
    "المستخدمون المستهدفون.": "المستخدمون: أصم/ضعيف سمع ومتعلّم إشارة؛ معلم لغة إشارة؛ مطوّر محتوى تدريبي؛ زائر للموقع التعريفي.",
    "حدود المشروع.": "حدود المشروع الحالية: مطابقة كلمات/حركات مدرَّبة (ليست ترجمة جملة لغوية كاملة)؛ بدون قفازات/حساسات؛ العرض الحي يُفضَّل محليًا لضمان الكاميرا وFastAPI.",
    "مثلاً:": "منهجية SignSight:",
    "Agile": "Agile — تطوير تكراري للوحدات (ترجمة، تدريب، LMS، إتاحة، تجاوب).",
    "Scrum": "Scrum خفيف — مهام قصيرة: إصلاح الكاميرا/WebSocket، توحيد البطاقات، تتبّع يدين، Face Mesh.",
    "Waterfall": "Waterfall غير معتمد كمنهج أساسي (غير مناسب لتجربة كاميرا وAI).",
    "DevOps": "DevOps مبسّط: npm run dev (Frontend:3000 + Strapi:1337 + FastAPI:8000)، أنفاق Cloudflare/ngrok، وثائق نشر Vercel/Railway.",
    "إثبات أن الطالب فهم:": "في SignSight يُثبت التقرير فهم:",
    "الأنظمة المشابهة.": "الأنظمة المشابهة: تطبيقات ترجمة إشارة عامة، قواميس فيديو ثابتة، LMS تقليدي بدون رؤية حاسوبية.",
    "التقنيات المستخدمة.": "التقنيات: MediaPipe Hands/Face Mesh، DTW، FastAPI WebSocket، Strapi CMS، Next.js App Router.",
    "الفرق بين مشروعه والحلول الموجودة.": "الفرق: قاموس عربي قابل للتدريب؛ ملامح قرب الوجه (8 أبعاد)؛ يدان 42 مفصلاً؛ متجه 138 مع توافق عكسي؛ LMS مربوط بالترجمة؛ تجربة جوال وإتاحة.",
    "Administrator": "Administrator / مشرف محتوى (Strapi Admin) — إدارة الدروس والمستخدمين والملفات.",
    "Student": "Student / متعلّم أصم أو دارس إشارة — ترجمة، قاموس، دروس، اختبارات، حصص، واجبات.",
    "Customer": "Teacher / معلم لغة إشارة — تدريب القاموس، إدارة الطلاب والجلسات والواجبات والدردشة والترجمة الحية.",
    "FR-01:": "FR-01: يجب أن يسمح النظام بتسجيل الدخول/التسجيل وإعادة تعيين كلمة المرور وOAuth (عند التفعيل) مع تمييز دور طالب/معلم.",
    "يجب أن يسمح النظام للمستخدم بتسجيل الدخول.": "FR-02: يجب أن يترجم النظام إشارة حية من الكاميرا إلى كلمة عربية مع درجة ثقة عبر WebSocket، مع عرض هيكل اليد والوجه.",
    "FR-02:": "FR-03: يجب أن يتيح تدريب كلمة جديدة برفع/تسجيل حتى 5 فيديوهات وتحليلها تلقائيًا (Hands+Face → keypoints → gesture_db).",
    "يجب أن يسمح النظام بإدارة البيانات.": "FR-04: يجب أن يوفّر قاموسًا ذكيًا ودروسًا وتمارين واختبارات وحفظ جلسات، وبوابتي طالب/معلم (جدول، واجبات، دردشة، غرف Jitsi).",
    "Security": "Security — JWT/أدوار، حماية المسارات، Origin check لـ WebSocket، توكنات داخلية Strapi↔FastAPI، عدم الاعتماد على أسرار في العميل فقط.",
    "Performance": "Performance — استخراج الملامح في المتصفح؛ إرسال متجه كل ~55–70ms؛ DTW بنطاق Sakoe–Chiba في الوضع الحي؛ MIN_MATCH_FRAMES مناسب للاستجابة.",
    "Reliability": "Reliability — /health لمحرك الترجمة؛ إعادة تحميل الحركات من Strapi؛ توافق عينات قديمة؛ تهدئة (cooldown) بعد التعرف لتقليل التكرار الخاطئ.",
    "Usability": "Usability — واجهة عربية RTL، تجاوب جوال (aspect-video للبطاقات)، تلميحات رفع/إنزال اليد، نطق عربي اختياري، وضع داكن، شريط إتاحة.",
    "Maintainability": "Maintainability — فصل UI/CMS/AI، إعدادات بيئة مركزية (lib/config.js)، توثيق المسارات والنشر، تحميل MediaPipe مع سقوط احتياطي CDN.",
    "User Interface": "Next.js Frontend (:3000) — واجهات + MediaPipe Hands/Face Mesh + WebSocket client",
    "Application Layer": "FastAPI AI Engine (:8000) — DTW + gesture_db + /ws/translate + /process-video",
    "Database Layer": "Strapi 5 CMS/API (:1337) — مستخدمون، دروس، قاموس، فيديوهات، keypoints، LMS (SQLite تطوير / PostgreSQL إنتاج)",
    "ER Diagram": "ER / Content-Types: User, Lesson, SavedTranslation (word, video, keypoints, is_analyzed, near_face), Assignment, LiveClass, Chat, Notification.",
    "Tables": "علاقات: المستخدم ↔ تقدم الدروس/المحفوظات؛ الكلمة ↔ عدة فيديوهات تدريبية؛ الجلسة الحية ↔ معلم وطلاب.",
    "Relationships": "مزامنة: FastAPI يحمّل العينات المحلَّلة من Strapi عند الإقلاع، مع احتياطي ai/gesture_db.json.",
    "Class Diagram": "Class Diagram مقترح: LiveTranslationStudio, HandSkeletonOverlay, GestureDatabase, SignEngine, HandDetector, FaceDetector, AuthProvider, PortalShell.",
    "Sequence Diagram": "Sequence (ترجمة حية): Camera → Hands/FaceMesh → extractHandsFeatures(138) → WS /ws/translate → DTW match → word+confidence → UI/TTS.",
    "Activity Diagram": "Activity (تدريب): اختيار كلمة → 5 فيديوهات → Strapi Upload → FastAPI /process-video → trim+resample(20) → حفظ keypoints → Reload vocabulary.",
    "Screenshots": "Screenshots مطلوبة: الرئيسية، عن المشروع، الميزات، الدخول، الترجمة الحية (هيكل اليد)، التدريب، القاموس الذكي، الدروس، بوابة المعلم، غرفة Jitsi.",
    "Wireframes": "Wireframes: تدفق الزائر→تسجيل→لوحة→كاميرا؛ تدفق المعلم→تدريب القاموس→حصة حية.",
    "Navigation Flow": "Navigation: /(Basic) تسويق؛ /(auth) دخول؛ /dashboard تعلّم وترجمة؛ /student LMS طالب؛ /teacher بوابة معلم.",
    "لغات البرمجة": "لغات البرمجة في SignSight: JavaScript/JSX (Next.js/React) + Python 3 (FastAPI/AI).",
    "IDE": "IDE: Cursor / VS Code + Chrome DevTools (اختبار الجوال).",
    "Framework": "Framework: Next.js 16 App Router، Strapi 5، FastAPI/Uvicorn، Tailwind CSS 4.",
    "Libraries": "Libraries: @mediapipe/hands، @mediapipe/face_mesh، OpenCV، NumPy، TanStack Query، react-webcam، react-hot-toast، Jitsi Meet External API.",
    "APIs": "APIs: Strapi REST (/api/*)، FastAPI REST (/health, /process-video, /reload-gestures)، WebSocket /ws/translate، OAuth callback.",
    "وصف أهم أجزاء النظام": "أهم أجزاء SignSight: (1) HandSkeletonOverlay + loadMediapipe — تتبّع يدين ووجه في المتصفح. (2) extractHandsFeatures — متجه 138 (63+63+4 علاقة اليدين+8 قرب الوجه). (3) sign_engine.py — تطبيع، DTW، قواعد الأصابع ومنطقة الوجه. (4) LiveTranslationStudio — كاميرا وWebSocket ونطق. (5) TrainingPage — تدريب 5 فيديوهات/كلمة. (6) SmartDictionary/Learning/Quiz. (7) بوابتا student/teacher + Jitsi. (8) أمن الأدوار وconfig المركزي.",
    "مع إضافة صور للكود عند الحاجة فقط.": "تُضاف لقطات كود قصيرة فقط عند الحاجة (مثل extractHandsFeatures أو dtw_distance) مع الإحالة إلى المستودع.",
    " Unit Testing اختبار الوحدات.": "Unit Testing: دوال التطبيع ومتجه 138، توسيع العينات القديمة، حساب قرب الوجه، تحويل المسافة إلى ثقة.",
    "Integration Testing اختبار التكامل.": "Integration Testing: Strapi↔FastAPI (تحميل الحركات، process-video)، Frontend↔/health، فتح WebSocket بعد جاهزية المحرك.",
    "System Testing اختبار النظام الكامل": "System Testing: سيناريو كامل من تسجيل الدخول → تشغيل كاميرا → إشارة مدرَّبة → ظهور الكلمة → حفظ الجلسة → فتح درس/اختبار.",
    ".User Acceptance Testing اختبار المستخدم": "User Acceptance Testing: تجربة أصم/معلم على جوال ولابتوب؛ وضوح التلميحات؛ تجاوب البطاقات؛ شريط الإتاحة؛ عدم انقطاع المحرك عند فتح الكاميرا.",
    "نتائج التشغيل.": "نتائج التشغيل: تشغيل ثلاثي الخدمات محليًا؛ تحميل قاموس مدرَّب (مثال التطوير: ~50 حركة)؛ ترجمة حية عند اتصال WS؛ تتبّع يدين بعد إصلاح تحميل MediaPipe؛ صفحات تسويق/تعلّم متجاوبة.",
    "تقييم الأداء.": "تقييم الأداء: زمن استجابة المطابقة الحية (إطارات دنيا + فترة مطابقة ~0.15ث)؛ استقرار التتبّع مع عتبات كشف مخفّفة للإضاءة المنخفضة؛ عقوبات عدد الأيدي ومنطقة الوجه لتقليل الخطأ.",
    "مقارنة النتائج بالأهداف.": "مقارنة بالأهداف: تحقّقت الترجمة الحية، التدريب المخصص، LMS، المعمارية المفصولة، وملامح قرب الوجه — مع حدود واضحة (ليست ترجمة جمل NLP كاملة).",
    "ملخص لما تم إنجازه .": "أُنجز SignSight كمنتج Full-stack: واجهة عربية، محرك ترجمة لحظي (Hands+Face+DTW)، تدريب قاموس، محتوى تعليمي، بوابتا طالب/معلم، أمن أدوار، إتاحة وتجاوب، وتوثيق تشغيل ونشر.",
    "التطويرات المستقبلية. Future Work": "Future Work: توسيع المفردات العربية؛ نموذج تسلسلي اختياري (Transformer) بعد جمع بيانات أكبر؛ ترجمة جملة/سياق؛ تحسين الإضاءة المنخفضة؛ نشر سحابي كامل مع GPU اختياري؛ تطبيق جوال أصلي.",
    "دليل المستخدم.": "دليل المستخدم: تشغيل الكاميرا، انتظار Hands ✓، أداء الإشارة، إنزال اليد للحركة التالية؛ تدريب كلمة؛ استخدام القاموس والدروس؛ انضمام حصة معلم.",
    "صور إضافية.": "صور إضافية: لقطات الترجمة، هيكل اليد، بطاقات الدروس على الجوال، لوحة المعلم، /health.",
    "جداول كبيرة.": "جداول: قائمة الكلمات المدرَّبة، متطلبات FR/NFR، حالات الاختبار.",
    "استبيانات.": "استبيانات قبول مستخدم (UAT) لطلاب ومعلمين لغة إشارة إن توفّرت.",
    "أجزاء من الكود.": "ملاحق كود: handFeatures.js، sign_engine.py (DTW)، مسار /ws/translate، loadMediapipe.js.",
}


# Longer replacements that may not match due to spacing — handled exactly above.

TABLE_UPDATES = {
    1: [
        ["القيود", "المميزات", "التقنية", "السنة", "الدراسة / النظام"],
        [
            "يحتاج بيانات ضخمة وGPU؛ ضعيف على المفردات المحلية",
            "دقة عالية على مجموعات عامة كبيرة",
            "Deep Learning / CNN-RNN",
            "2023",
            "أنظمة تعرّف إشارة عامة (غير عربية مخصصة)",
        ],
        [
            "قاموس ثابت؛ لا تدريب محلي؛ لا LMS",
            "سهل الاستخدام للشرح المرئي",
            "فيديو + ويب",
            "2022",
            "قواميس إشارة تقليدية بدون محرك لحظي",
        ],
    ],
    2: [
        ["Use Case", "Actor", "Description"],
        [
            "Live Translate",
            "Learner / Teacher",
            "كاميرا + Hands/Face Mesh + WebSocket → كلمة عربية + ثقة",
        ],
    ],
    3: [
        ["Technology", "Version"],
        ["Next.js + React", "16 / 19"],
        ["Strapi CMS", "5.x"],
        ["FastAPI + MediaPipe + DTW", "Python 3 / Uvicorn"],
    ],
    4: [
        ["ID", "Test", "Expected", "Result"],
        ["T01", "Login + role gate", "دخول طالب/معلم ووصول المسار الصحيح", "Pass"],
        ["T02", "Live WS translate", "Hands ✓ ثم كلمة عند أداء إشارة مدرَّبة", "Pass*"],
    ],
}


def main():
    doc = Document(SRC)
    replaced = 0
    for p in doc.paragraphs:
        key = (p.text or "").strip()
        if key in REPLACEMENTS:
            set_el_text(p, REPLACEMENTS[key])
            replaced += 1

    # Update tables (keep geometry; only cell text)
    for ti, rows in TABLE_UPDATES.items():
        table = doc.tables[ti]
        for ri, row_vals in enumerate(rows):
            for ci, val in enumerate(row_vals):
                set_cell_text(table.rows[ri].cells[ci], val)

    # Note under literature table — find "نموذج المقارنة" next empty? keep.
    # Add a clarifying sentence after literature goal if exact paragraph exists.
    extra_note_done = False
    for p in doc.paragraphs:
        if (p.text or "").strip() == "نموذج المقارنة":
            set_el_text(
                p,
                "نموذج المقارنة (SignSight مقابل الحلول المرتبطة)",
            )
            extra_note_done = True
            break

    doc.save(DST)
    doc.save(DST_DOWNLOADS)
    print("replaced_paragraphs", replaced)
    print("saved", DST)
    print("saved", DST_DOWNLOADS)
    print("literature_header", extra_note_done)


if __name__ == "__main__":
    main()
