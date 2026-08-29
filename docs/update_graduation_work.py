# -*- coding: utf-8 -*-
"""Update the in-progress graduation DOCX to current SignSight, keeping styles."""
from docx import Document

SRC = r"C:\Users\HP\OneDrive\Desktop\SignSight\docs\graduation-work-original.docx"
DST_DOCS = r"C:\Users\HP\OneDrive\Desktop\SignSight\docs\جاري العمل مشروع تخرج 2 استكمال - SignSight.docx"
DST_DL = r"C:\Users\HP\Downloads\جاري العمل مشروع تخرج 2 استكمال - SignSight.docx"


def set_text(p, text):
    runs = p.runs
    if not runs:
        p.add_run(text)
        return
    runs[0].text = text
    for r in runs[1:]:
        r.text = ""


def rewrite_if(p, pred, new):
    t = p.text or ""
    if pred(t):
        set_text(p, new)
        return True
    return False


# Exact full-paragraph replacements (after .strip())
EXACT = {
    "Sign Language Assistant": "SignSight",
    "SLA": "SignSight",
    "Abstract ": "Abstract",
    "This project presents the development of an interactive web-based platform designed to translate Arabic text into sign language, with the objective of enhancing accessibility and communication for individuals who are deaf or hard of hearing. The proposed “Sign Language Assistant” functions as an intuitive educational and assistive tool that leverages a structured dictionary containing essential vocabulary, each linked to corresponding sign language video representations.":
        "This project presents SignSight, an interactive web platform that supports two-way communication in Arabic Sign Language. The primary capability is real-time camera translation: the user performs a sign, and the system recognizes it and displays Arabic text (with optional speech). In parallel, SignSight provides a smart dictionary, structured lessons, practice and quizzes, saved translation sessions, and a student–teacher LMS with live classes. The platform is designed to enhance accessibility, independent learning, and classroom inclusion for deaf and hard-of-hearing users.",
    "The system features a user-friendly interface inspired by the familiar design of WhatsApp to ensure an accessible and seamless user experience. Developed using modern web technologies, including React and JavaScript, the platform provides full support for the Arabic language and right-to-left (RTL) orientation.":
        "The system provides a modern Arabic RTL interface that works on laptop and mobile browsers. It is implemented as a three-service architecture: Next.js 16 (React 19) for the user experience and on-device MediaPipe tracking, Strapi 5 for identity and educational content, and FastAPI for the live matching engine (WebSocket + Dynamic Time Warping). Accessibility options (contrast, text size, dark mode) and responsive lesson cards are included so the same platform remains usable on phones.",
    "By facilitating equal access to written content, this project contributes to advancing digital inclusion and reducing communication barriers for the hearing-impaired community.":
        "By combining live sign-to-text recognition with learning and classroom tools, SignSight advances digital inclusion: deaf users can communicate instantly, learn new signs, and join teacher-led sessions without depending on a human interpreter for every interaction.",
    "React": "Next.js / React",
    "Arabic Text Translation": "Real-Time Sign-to-Text Translation",
    "         2.4       Instant Translation and Video Upload Screen…………………………………….…………..63":
        "         Instant Translation (Camera) and Training Screen ……………………………………. 63",
    "           Instant Translation and Video Upload Screen…………………………………….…………..63":
        "           Instant Translation (Camera) and Training …………………………………….…………..63",
    "    2.5       React Native ___________________________________________________ 19":
        "    2.5       Next.js Web Platform ____________________________________________ 19",
    "    2.7       Express.js ______________________________________________________25":
        "    2.7       Strapi CMS and FastAPI _________________________________________ 25",
    "    2.8       MongoDB _____________________________________________________  27":
        "    2.8       Strapi Data Layer (SQLite / PostgreSQL) ___________________________  27",
    "    2.9       Language Processing ____________________________________________  29":
        "    2.9       Computer Vision AI Engine (MediaPipe & DTW) ____________________  29",
    "Figure 17 : Instant Translation and Video Upload Screen ………………………………… 63":
        "Figure 17 : Instant Translation (Camera) Screen ………………………………… 63",
    "This project aims to develop a simple platform that helps deaf users understand Arabic texts by converting them into sign language. The main objectives are as follows:":
        "This project aims to develop SignSight as an integrated platform that helps deaf users communicate and learn Arabic Sign Language. The main objectives are as follows:",
    "To create a digital tool that converts Arabic text into sign language videos.":
        "To create a real-time digital tool that recognizes Arabic Sign Language from the webcam and converts it into Arabic text (with confidence and optional speech).",
    "To provide a dictionary containing a set of essential words in sign language.":
        "To provide a smart dictionary and lesson library (letters, words, numbers) with sign videos, search, and a daily sign feature.",
    "To design a user-friendly interface suitable for all user groups.":
        "To design a user-friendly Arabic RTL interface for learners and teachers, including mobile-responsive screens and accessibility controls.",
    "To support the Arabic language and right-to-left (RTL) text direction.":
        "To support Arabic RTL, secure login (including social login), role-based student/teacher portals, live classes, assignments, chat, and custom gesture training (up to five videos per word).",
    "Facilitating the understanding of written Arabic content through sign language.":
        "Facilitating two-way communication: sign-to-text in live translation, and text/word-to-sign video in the dictionary and lessons.",
    "Supporting communication between deaf individuals and their surrounding community in a simple and fast manner.":
        "Supporting communication between deaf individuals, hearing users, and teachers through instant translation, learning paths, and live classroom sessions.",
    "Providing an initial digital solution that can be expanded later to include more words and functionalities.":
        "Providing a trainable vocabulary: teachers or trainers can upload new sign videos; FastAPI extracts keypoints and adds the word to the live recognition engine.",
    "Raising awareness about the importance of developing technological tools for people with special needs.":
        "Raising awareness about accessible technology and inclusive digital education for people with hearing disabilities.",
    "Opening the door for future development of a more advanced digital assistant capable of recognizing hand gestures and converting them into text, enabling two-way communication between deaf and hearing individuals.":
        "Enabling two-way communication today: camera-based hand and face tracking (two hands, 21 landmarks each, plus face proximity) converts gestures into text, while the LMS supports continuous learning.",
    "2.5 Programming languages:": "2.5 Programming languages and frameworks:",
    "React Native": "Next.js (Web Platform)",
    "2.6 ReactJs": "2.6 ReactJS / Next.js",
    " 2.7 Express.js :": "2.7 Strapi CMS and FastAPI:",
    "2.8 Database: MongoDB": "2.8 Database and CMS: Strapi (SQLite / PostgreSQL)",
    "2.9 Language Processing and AI Engine (Python & NLP Libraries)":
        "2.9 Computer Vision AI Engine (Python, MediaPipe, and DTW)",
    "Increment 1: Basic text-to-sign visualization":
        "Increment 1: Marketing site, authentication, smart dictionary, and lesson content (word-to-sign videos).",
    "Increment 2: Speech input and improved media structure":
        "Increment 2: Live camera translation (MediaPipe Hands + Face Mesh, WebSocket, DTW matching) and gesture training.",
    "Increment 3: Enhanced interface and content organization":
        "Increment 3: Student/teacher LMS (lessons, assignments, chat, Jitsi live rooms), accessibility, and mobile-responsive UI.",
    "*Instant Translation and Video Upload Screen:":
        "*Instant Translation (Camera) Screen:",
    "*Training Screen:": "*Training Screen:",
    "Sign Language Assistant (SLA)": "SignSight",
    "النظام المراد تقييمه ": "النظام المراد تقييمه",
    ")SLA( تقييم النموذج الأولي لنظام لغة الإشارة ":
        ")SignSight( تقييم النموذج الأولي لمنصة لغة الإشارة ",
    "(SLA)": "(SignSight)",
    "الحصول على وجهة نظرك حول نظام لغة الإشارة ":
        "الحصول على وجهة نظرك حول منصة SignSight للترجمة الفورية والتعلم",
    " * تقييم النموذج الأولي لنظام لغة الإشارة.":
        " * تقييم النموذج الأولي لمنصة SignSight (ترجمة الكاميرا، القاموس، الدروس، بوابة المعلم).",
    " الغرض من هذا المقطع هو الحصول على وجهة نظرك حول النموذج الأولى لنظام لغة الإشارة ":
        " الغرض من هذا المقطع هو الحصول على وجهة نظرك حول النموذج الأولي لمنصة SignSight ",
    "• Adding support for multiple sign languages, including American Sign Language (ASL) and other regional sign languages.":
        "• Expanding the Arabic trained vocabulary and adding optional support for other sign languages (e.g., ASL) after the local dictionary is sufficiently large.",
    "• Integrating speech-to-sign translation to convert spoken language directly into sign language animations.":
        "• Improving optional text-to-speech of recognized words and exploring speech-to-sign playback from the dictionary for hearing users.",
    "• Improving the artificial intelligence model to increase translation accuracy and recognition performance.":
        "• Improving DTW thresholds, lighting robustness, and optionally training a sequence model (e.g., Transformer) after collecting a larger labeled dataset.",
    "• Developing a real-time camera-based sign language recognition feature.":
        "• Extending the already implemented camera recognition from isolated trained words toward short phrases and continuous signing.",
    "• Expanding the application to support both Android and iOS platforms.":
        "• Packaging the current responsive web app as a native Android/iOS wrapper while keeping the same FastAPI engine.",
    "• Adding educational modules to help users learn sign language interactively.":
        "• Enriching the existing lessons, quizzes, and teacher assignments with adaptive learning paths and richer progress analytics.",
}


def main():
    doc = Document(SRC)
    n_exact = 0
    n_logic = 0

    for p in doc.paragraphs:
        raw = p.text or ""
        key = raw.strip()
        if key in EXACT:
            set_text(p, EXACT[key])
            n_exact += 1
            continue

        # --- long / startswith rewrites ---
        if raw.startswith("The motivation behind this project"):
            set_text(
                p,
                "The motivation behind this project arises from the growing need for inclusive digital communication for individuals who are deaf or hard of hearing. Most online tools are text-only, while many users rely on sign language. Existing solutions are often limited to static video dictionaries, lack Arabic customization, ignore hand location relative to the face, or separate recognition from education. SignSight addresses this gap by combining real-time webcam recognition, a trainable Arabic vocabulary, and a full learning/classroom platform.",
            )
            n_logic += 1
            continue

        if raw.startswith("Deaf and hard-of-hearing individuals often face"):
            set_text(
                p,
                "Deaf and hard-of-hearing individuals often face significant challenges when others do not understand sign language, and when digital tools do not support Arabic Sign Language in real time. Current platforms usually offer only static dictionaries, non-Arabic models, or learning content without live recognition. They also rarely consider that two signs may share the same hand shape but differ by location (near the mouth versus the chest). SignSight closes this gap with: (1) live camera translation to Arabic text using MediaPipe Hands (two hands / 42 joints) and Face Mesh proximity features; (2) custom training of new words from up to five videos; (3) a smart dictionary, lessons, practice, and quizzes; and (4) student and teacher portals with live classes (Jitsi), assignments, and chat. The goal is independence in daily communication plus continuous learning in one platform.",
            )
            n_logic += 1
            continue

        if raw.startswith("The incremental development methodology helped us define"):
            set_text(
                p,
                "The incremental development methodology helped define a clear scope for SignSight, which is composed of three main components. The first is a web learning interface that teaches Arabic Sign Language through categorized video lessons (letters, words, numbers), a smart dictionary, practice, and quizzes. The second is the live translation engine: the browser extracts hand and face landmarks, sends a 138-dimensional feature vector over WebSocket, and FastAPI matches the motion sequence using Dynamic Time Warping against trained gestures, returning Arabic text and confidence. The third is the classroom LMS: students join schedules, notifications, and live rooms; teachers manage lessons, students, assignments, chat, and dictionary training. Target users are deaf and hard-of-hearing learners, hearing learners of sign language, and sign-language teachers. The current scope covers isolated trained signs (not full natural-language sentence translation) and camera-based recognition without external sensors.",
            )
            n_logic += 1
            continue

        if "Events Organizer System" in raw:
            set_text(
                p,
                "The background of this study and a brief description of the study settings were introduced in the previous chapter. This chapter continues the discussion of previous work related to sign-language accessibility platforms and the technologies adopted in SignSight. The discussion covers site importance, services, artificial intelligence, the web stack, and related commercial systems.",
            )
            n_logic += 1
            continue

        if raw.startswith("The Sign Language Assistant website is an important digital tool"):
            set_text(
                p,
                "The SignSight website is an important digital tool that supports deaf and hard-of-hearing individuals by improving both live communication and learning. Many people who rely on sign language face barriers when technology only offers text or non-Arabic dictionaries. SignSight reduces these barriers by linking camera-based recognition, a visual dictionary, and classroom tools in one Arabic RTL platform.",
            )
            n_logic += 1
            continue

        if raw.startswith("The website plays a significant role in enhancing accessibility"):
            set_text(
                p,
                "The platform enhances accessibility and digital inclusion. By converting performed signs into Arabic text in real time, users can communicate without depending on an interpreter in every situation. Dictionary and lesson videos still help users learn and review signs. This is useful in educational, social, and public environments.",
            )
            n_logic += 1
            continue

        if raw.startswith("In addition, the site supports learning Arabic Sign Language"):
            set_text(
                p,
                "In addition, SignSight supports learning Arabic Sign Language through organized visual content, quizzes, and teacher-led live sessions. Hearing users can also learn basic signs, which improves communication with deaf peers. Overall, the importance of the site lies in offering an accessible, practical solution that uses modern web and computer-vision technologies.",
            )
            n_logic += 1
            continue

        if raw.startswith("The Sign Language Assistant system offers a set of technical"):
            set_text(
                p,
                "The SignSight system offers technical and educational services designed to support sign-language users: "
                "1) Live Sign-to-Text Translation — webcam + MediaPipe Hands/Face Mesh + WebSocket + DTW matching returns Arabic text and confidence, with optional speech. "
                "2) Gesture Training — up to five videos per word are uploaded to Strapi, analyzed by FastAPI, and added to the live vocabulary. "
                "3) Smart Dictionary — searchable sign videos, categories, and Sign of the Day. "
                "4) Learning Path — categorized lessons, practice levels, and quizzes. "
                "5) Saved Sessions — users can store translation results for later review. "
                "6) Student LMS — schedule, teachers, lessons, assignments, chat, notifications, and Jitsi rooms. "
                "7) Teacher LMS — dashboard, student management, sessions, assignments, chat, live translate, and dictionary training. "
                "8) Accessible UI — Arabic RTL, dark mode, accessibility toolbar, and mobile-responsive cards. "
                "9) Secure Accounts — registration, login, password reset, optional OAuth, and role-based route protection.",
            )
            n_logic += 1
            continue

        if raw.startswith("Artificial Intelligence (AI) represents the core foundation"):
            set_text(
                p,
                "Artificial Intelligence is the core of SignSight’s live translation. "
                "1) Hand tracking: MediaPipe Hands detects up to two hands (21 landmarks × 3 coordinates each). "
                "2) Face proximity: Face Mesh estimates mouth/nose location so signs near the face are distinguished from signs at the chest. "
                "3) Feature vector: each frame is encoded as 138 values (canonical two-hand shape + inter-hand relation + face-relative features), with backward compatibility for older 63/126/130 samples. "
                "4) Sequence matching: FastAPI applies Dynamic Time Warping (DTW) with finger-pose and face-zone rules, then returns a word only if confidence is sufficient. "
                "5) Training pipeline: uploaded videos are processed frame-by-frame (OpenCV + MediaPipe) and stored as keypoints in Strapi / gesture_db. "
                "6) Personalization: lessons, quizzes, saved sessions, and teacher assignments adapt learning to the user. "
                "This AI stack is explainable and suitable for a customizable Arabic vocabulary without requiring a large GPU training pipeline.",
            )
            n_logic += 1
            continue

        if raw.startswith("A Sign Language Learning Website is an online platform"):
            set_text(
                p,
                "SignSight is implemented as a web platform (not a separate native app in the current increment) so users can open it from any modern browser on laptop or phone. The frontend is built with Next.js 16 and React 19, styled with Tailwind CSS, and supports Arabic RTL. This approach reaches a wide audience without installing store applications, while still allowing camera access for live translation.",
            )
            n_logic += 1
            continue

        if raw.startswith("ReactJS is one of the most popular JavaScript libraries"):
            set_text(
                p,
                "ReactJS, used inside Next.js App Router, is the library behind SignSight’s user interfaces. It is adopted for its component-based architecture, performance, and flexibility. In this graduation project it is used to build responsive pages, the live translation studio, dictionary and lesson cards, quizzes, and student/teacher portals.",
            )
            n_logic += 1
            continue

        if raw.startswith("A Sign Language Assistant website typically includes:"):
            set_text(p, "A SignSight website typically includes:")
            n_logic += 1
            continue

        if "Real-time translation (text ↔ sign language animations/videos)" in raw:
            set_text(
                p,
                "Real-time translation (sign → Arabic text via camera; dictionary videos for word → sign)",
            )
            n_logic += 1
            continue

        if raw.startswith("Express.js is a fast, minimalist web framework"):
            set_text(
                p,
                "Instead of Express.js/MongoDB, SignSight uses Strapi 5 as the CMS/API for users, lessons, dictionary videos, assignments, chat, and uploads, and FastAPI (Python/Uvicorn) as the AI microservice. "
                "Strapi handles authentication (JWT/users-permissions), content types, and file storage. "
                "FastAPI exposes /health, /process-video, /reload-gestures, and the WebSocket endpoint /ws/translate for live matching. "
                "This separation of concerns keeps educational content independent from the computer-vision engine and simplifies testing and deployment (ports 3000 / 1337 / 8000). "
                "Advantages: structured content modeling, role-based access, Python scientific stack (NumPy/OpenCV/MediaPipe), and low-latency WebSockets. "
                "Trade-off: three services must run together in development, which is managed by a single npm run dev orchestrator.",
            )
            n_logic += 1
            continue

        if raw.startswith("MongoDB is selected as the primary database"):
            set_text(
                p,
                "Strapi is the primary data layer of SignSight. In development it uses SQLite; production can use PostgreSQL. Content types store users, lessons, saved translations (word, video, extracted keypoints, analysis status, near-face flags), assignments, live classes, chat, and notifications. FastAPI also keeps an in-memory/JSON gesture database synchronized from analyzed Strapi entries.",
            )
            n_logic += 1
            continue

        if raw.startswith("Importance of MongoDB to the Project") or raw.startswith(
            "1. Handling Unstructured Data:"
        ):
            pass  # handled below via contains

        if raw.startswith("The Natural Language Processing (NLP) Engine is the most critical"):
            set_text(
                p,
                "The computer-vision engine is the most critical component of live translation. Python (FastAPI) is used because it integrates MediaPipe/OpenCV/NumPy and implements DTW sequence matching. Unlike a pure NLP text-to-sign mapper, SignSight recognizes performed signs from video/webcam. Arabic text is the output of recognition and the label of trained gestures, not the main input of the live engine.",
            )
            n_logic += 1
            continue

        if raw.startswith("The Sign Language Assistant project aims to provide a fully integrated"):
            set_text(
                p,
                "SignSight aims to provide an integrated digital platform for Arabic Sign Language: live sign-to-text recognition, a trainable dictionary, and a student–teacher LMS. A modern stack was selected for efficiency and maintainability. Computer vision runs with MediaPipe in the browser and FastAPI on the server; Strapi manages identity and educational content; Next.js delivers the Arabic RTL interface. This component separation allows the vocabulary to grow through training without rewriting the whole application.",
            )
            n_logic += 1
            continue

        if raw.startswith("This chapter presents the research and development methodology adopted in the Sign Language Assistant"):
            set_text(
                p,
                "This chapter presents the research and development methodology adopted in the SignSight project. The methodology integrates an applied research approach with an Incremental Software Development Model to investigate accessibility requirements and implement the system in successive functional increments: content/dictionary, live recognition/training, and LMS/accessibility.",
            )
            n_logic += 1
            continue

        if "For our Sign Language Assistant Web Project" in raw:
            set_text(
                p,
                "The analysis phase is a crucial part of the project methodology. This phase involves understanding and defining requirements and identifying risks. For SignSight, target users were identified as deaf and hard-of-hearing learners, hearing learners of sign language, and teachers. Interviews and reviews of similar platforms informed functional and non-functional requirements. A prototype was refined iteratively to keep the design inclusive, efficient, and usable on both laptop and mobile.",
            )
            n_logic += 1
            continue

        if raw.startswith("The Sequence Diagram illustrates the time-ordered interaction"):
            set_text(
                p,
                "The Sequence Diagram illustrates the time-ordered interaction in SignSight live translation. A registered user opens the camera. The browser runs MediaPipe Hands and Face Mesh, builds a 138-D feature vector, and sends it over WebSocket to FastAPI. The engine buffers frames, applies DTW against trained gestures, and returns a word with confidence when thresholds are met. The interface displays the result, optional speech, and save-session actions. Teachers follow a separate sequence: upload training videos to Strapi → FastAPI /process-video → keypoints stored → vocabulary reload. Admins manage educational content in Strapi without participating in the per-frame loop.",
            )
            n_logic += 1
            continue

        if raw.startswith("This phase represents the actual construction of the system"):
            set_text(
                p,
                "This phase represents the actual construction of the system, where designs are translated into a functional product using the Incremental Model. "
                "Development environment: Cursor/VS Code, Next.js, Strapi, Python 3/FastAPI, Chrome DevTools (including mobile emulation). "
                "Modular coding: HandSkeletonOverlay and feature extraction on the client; sign_engine.py (normalization + DTW) on the server; Strapi content types for LMS and dictionary; role-based portals. "
                "Version control: increments progressed from dictionary/lessons, to live recognition and training, then to teacher/student LMS, accessibility, and responsive UI.",
            )
            n_logic += 1
            continue

        if raw.startswith("In this chapter, we will explain the implementation process of the SLA"):
            set_text(
                p,
                "In this chapter, we explain the implementation of SignSight, designed for real-time Arabic Sign Language recognition and digital learning. It presents the main interfaces and functionalities offered to learners and teachers. The chapter also covers testing and evaluation through questionnaires and user feedback to measure whether the system facilitates communication and learning for deaf and hard-of-hearing individuals.",
            )
            n_logic += 1
            continue

        if raw.startswith("Implementation is the process of transforming"):
            set_text(
                p,
                "Implementation is the process of transforming the theoretical design into a working system. SignSight was developed using Next.js, Strapi, and FastAPI. User interfaces were connected to the CMS and the AI engine to ensure efficient performance for both learning content and live camera translation.",
            )
            n_logic += 1
            continue

        if raw.startswith("The system is based on converting text input"):
            set_text(
                p,
                "The live engine converts a performed sign captured by the camera into Arabic text. The dictionary and lessons still present sign videos for each word. A simple Arabic RTL interface was designed for a comfortable experience on desktop and mobile.",
            )
            n_logic += 1
            continue

        if "wib application" in raw or "Our project is divided into two main parts" in raw:
            set_text(
                p,
                "Our project is divided into a public/marketing website, a learner dashboard (dictionary, live translation, training, lessons, practice, quiz, saved sessions, profile), and administrative/teacher portals (Strapi admin + teacher LMS).",
            )
            n_logic += 1
            continue

        if raw.strip() == "*Smart Dictionary Screen :":
            set_text(p, "*Smart Dictionary Screen:")
            n_logic += 1
            continue

        if raw.startswith("Through the Home Screen, users can access"):
            set_text(
                p,
                "Through the Home Screen (learner dashboard), users can access live translation, smart dictionary, lessons, practice, quizzes, saved sessions, profile, and the invitation to join a teacher. Teachers and students also have dedicated LMS portals for schedules, live rooms, assignments, and chat.",
            )
            n_logic += 1
            continue

        if raw.startswith("The account registration screen is one of the most important"):
            set_text(
                p,
                "The account registration screen allows users to sign up and access the system. Users register with name, email, and a strong password, or use social login (e.g., Google/Gmail) when enabled. Account type distinguishes student and teacher roles, which later gate the LMS routes.",
            )
            n_logic += 1
            continue

        if key == "Figure  17 : Instant Translation and Video Upload Screen":
            set_text(p, "Figure  17 : Instant Translation (Camera) Screen")
            n_logic += 1
            continue

        if key == "Figure  17 : Instant Translation and Video Upload Screen ":
            set_text(p, "Figure  17 : Instant Translation (Camera) Screen")
            n_logic += 1
            continue

        if "Figure  17" in raw and "Instant Translation" in raw:
            set_text(p, "Figure  17 : Instant Translation (Camera) Screen")
            n_logic += 1
            continue

        if raw.strip().startswith("*Instant Translation"):
            set_text(
                p,
                "*Instant Translation (Camera) Screen: the user starts the webcam, waits until Hands tracking is ready, performs a trained sign, and receives Arabic text with confidence. Hand skeleton and optional face overlay show that the system is reading joints and face proximity. A health check ensures the FastAPI engine is running before WebSocket translation starts.",
            )
            n_logic += 1
            continue

        if raw.strip() in ("*Training Screen:", "*Training Screen"):
            set_text(
                p,
                "*Training Screen: teachers/trainers select an Arabic word, record or upload up to five short videos, and submit them to Strapi. FastAPI analyzes each video (hands + face), stores keypoints, and reloads the live vocabulary so the new word can be recognized in instant translation.",
            )
            n_logic += 1
            continue

        if raw.strip() == "*Smart Dictionary Screen:":
            set_text(
                p,
                "*Smart Dictionary Screen: a searchable library of signs with category filters and Sign of the Day. Each card shows a sign image/video in a consistent media box (16:9) on both laptop and mobile.",
            )
            n_logic += 1
            continue

        if raw.strip() == "*Saved Session Screen:":
            set_text(
                p,
                "*Saved Session Screen: users can store live translation results (recognized words) to review later as part of their learning history.",
            )
            n_logic += 1
            continue

        if raw.startswith("We propose a software evaluation checklist") and "Sign Language Application" in raw:
            set_text(
                p,
                "We propose a software evaluation checklist that demonstrates whether SignSight meets the defined standards. Evaluation is a systematic process aimed at determining relevance, value, and effectiveness using predefined criteria.",
            )
            n_logic += 1
            continue

        if raw.startswith("Evaluation helps measure the success of the system") and "converting text into visual sign language" in raw:
            set_text(
                p,
                "Evaluation helps measure whether SignSight achieves its main goal: facilitating communication and learning for deaf and hard-of-hearing individuals through live sign-to-text translation and educational tools. It supports decision-making and identifies strengths and weaknesses for future versions.",
            )
            n_logic += 1
            continue

        if raw.startswith("It refers to the degree to which a user believes that using the Sign Language Application"):
            set_text(
                p,
                "It refers to the degree to which a user believes that using SignSight will improve communication with deaf and hard-of-hearing individuals and speed up understanding of signs and Arabic text.",
            )
            n_logic += 1
            continue

        if raw.startswith("It refers to the extent to which the user feels that the Sign Language Application is easy"):
            set_text(
                p,
                "It refers to the extent to which the user feels that SignSight is easy to use on laptop or mobile and does not require significant effort during camera translation or learning.",
            )
            n_logic += 1
            continue

        if raw.startswith("This chapter begins with a brief description of the design and implementation plan of the Sign Language Application"):
            set_text(
                p,
                "This chapter described the design and implementation of SignSight, developed to recognize performed signs and support learning through dictionary, lessons, and teacher/student portals. It presented the main interfaces, integration of Next.js, Strapi, and FastAPI, testing, and user/expert evaluation toward the objective of improving communication and inclusion.",
            )
            n_logic += 1
            continue

        if raw.startswith("In this chapter, we summarize the achievements of the Sign Language Translation System"):
            set_text(
                p,
                "In this chapter, we summarize the achievements of SignSight presented in the previous chapters. The chapter also discusses future improvements. User feedback will continue to guide accuracy, usability, and classroom features for deaf and hard-of-hearing users.",
            )
            n_logic += 1
            continue

        if "In conclusion, the Sign Language Translation System" in raw:
            set_text(
                p,
                "In conclusion, SignSight has been successfully developed and implemented as a full-stack platform. It provides real-time camera recognition of Arabic Sign Language into text, a trainable smart dictionary, structured learning (lessons, practice, quizzes), and student/teacher LMS with live classes. Computer-vision techniques (MediaPipe + DTW) and modern web engineering support accessibility and inclusion, and they provide a strong foundation for expanding vocabulary and continuous signing in future work.",
            )
            n_logic += 1
            continue

        if raw.startswith("The system must provide structured sign language learning content"):
            set_text(
                p,
                "The system must provide structured sign language learning content, including videos, exercises, and quizzes, plus live camera translation and gesture training.",
            )
            n_logic += 1
            continue

        if raw.startswith("The user must be able to complete quizzes"):
            set_text(
                p,
                "The user must be able to complete quizzes, use live translation, save sessions, and (if a teacher) train new dictionary words and manage classroom sessions.",
            )
            n_logic += 1
            continue

        if raw.startswith("The system should respond quickly to user actions"):
            set_text(
                p,
                "The system should respond quickly to user actions. Lesson videos must load efficiently, and live translation should stream landmarks over WebSocket with acceptable latency while the FastAPI engine is healthy.",
            )
            n_logic += 1
            continue

        if raw.startswith("The system must ensure secure handling of user data"):
            set_text(
                p,
                "The system must ensure secure handling of user data. Authentication (JWT / optional OAuth) and role-based route protection must separate student, teacher, and public pages. Internal tokens protect AI processing endpoints.",
            )
            n_logic += 1
            continue

        if raw.startswith("The system should be capable of handling future expansion"):
            set_text(
                p,
                "The system should handle future expansion—new trained words, lessons, users, and LMS features—without major redesign, by keeping UI, CMS, and AI engine separated.",
            )
            n_logic += 1
            continue

        if raw.startswith("This chapter presented the research methodology adopted for the development of the Sign Language Assistant"):
            set_text(
                p,
                "This chapter presented the research methodology adopted for SignSight. It combined applied research with an incremental model so that user needs and technical requirements (recognition, training, LMS) were addressed together.",
            )
            n_logic += 1
            continue

        if raw.startswith("Overall, the chosen methodology supports the development of a user-centered"):
            set_text(
                p,
                "Overall, the chosen methodology supports a user-centered, accessible, and scalable sign-language platform, ensuring quality, usability, and potential for future enhancement of vocabulary and classroom tools.",
            )
            n_logic += 1
            continue

        if raw.startswith("Testing is a critical phase") and "Sign Language Assistant" in raw:
            set_text(
                p,
                "Testing is a critical phase in SignSight, as it ensures reliability of live translation and learning features. Since the project is incremental, testing is performed at the end of each increment.",
            )
            n_logic += 1
            continue

        if "speech-to-text module or the video rendering engine" in raw:
            set_text(
                p,
                "• Unit Testing: verifying components such as feature-vector construction (138-D), DTW distance, face-proximity flags, and authentication helpers.",
            )
            n_logic += 1
            continue

        if "recognized spoken word correctly triggers the corresponding sign video" in raw:
            set_text(
                p,
                "• Integration Testing: ensuring modules work together—for example, FastAPI /health, WebSocket translation, Strapi video upload → /process-video → vocabulary reload, and lesson playback.",
            )
            n_logic += 1
            continue

        if raw.startswith("• Functional Testing: Validating that the system meets the accessibility"):
            set_text(
                p,
                "• Functional Testing: validating accessibility and core user flows: camera start, hand tracking overlay, recognition of a trained word, dictionary search, quiz completion, and teacher/student room access.",
            )
            n_logic += 1
            continue

        if '"Express - Node.js web application framework."' in raw or raw.strip().startswith('"Express - Node.js'):
            set_text(
                p,
                'Strapi Documentation. (n.d.). Retrieved from https://docs.strapi.io/',
            )
            n_logic += 1
            continue

        if "expressjs.com/en/starter" in raw:
            set_text(
                p,
                'FastAPI Documentation. (n.d.). Retrieved from https://fastapi.tiangolo.com/',
            )
            n_logic += 1
            continue

        if raw.strip().startswith("MongoDB. (n.d.). MongoDB documentation"):
            set_text(
                p,
                "MediaPipe. (n.d.). MediaPipe Hands / Face Mesh documentation. Retrieved from https://ai.google.dev/edge/mediapipe",
            )
            n_logic += 1
            continue

        if raw.strip().startswith("React Documentation. (n.d.)"):
            set_text(
                p,
                "Next.js Documentation. (n.d.). Retrieved from https://nextjs.org/docs ; React Documentation. (n.d.). Retrieved from https://react.dev/",
            )
            n_logic += 1
            continue

        # generic remaining name swaps inside otherwise-unmatched paragraphs
        updated = raw
        updated = updated.replace("Sign Language Assistant (SLA)", "SignSight")
        updated = updated.replace("Sign Language Assistant", "SignSight")
        updated = updated.replace("Sign Language Application", "SignSight")
        updated = updated.replace("Sign Language Translation System", "SignSight")
        updated = updated.replace("SLA application", "SignSight platform")
        updated = updated.replace("SLA system", "SignSight system")
        if updated != raw:
            set_text(p, updated)
            n_logic += 1

    doc.save(DST_DOCS)
    doc.save(DST_DL)
    print("exact", n_exact, "logic", n_logic)
    print("saved", DST_DOCS)
    print("saved", DST_DL)


if __name__ == "__main__":
    main()
