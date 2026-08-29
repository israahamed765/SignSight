import asyncio
import json
import base64
import os
import re
import shutil
import sys
import time
import cv2
import numpy as np
import requests
from pathlib import Path
from typing import Any, Optional
from urllib.parse import urlparse

from fastapi import Depends, FastAPI, Header, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel


def _load_backend_env():
    """حمّل مفاتيح AI فقط من SignSightbackend/.env (بدون PORT الخاص بـ Strapi)."""
    env_path = Path(__file__).resolve().parent / ".env"
    if not env_path.is_file():
        return
    allow = {
        "STRAPI_INTERNAL_TOKEN",
        "STRAPI_URL",
        "AI_API_KEY",
        "ALLOWED_ORIGINS",
        "AI_SERVER_URL",
        "PUBLIC_URL",
        "STRAPI_PUBLIC_URL",
    }
    try:
        for raw in env_path.read_text(encoding="utf-8").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            if key in allow and key not in os.environ:
                os.environ[key] = value
    except OSError:
        pass


_load_backend_env()

try:
    import websockets  # noqa: F401

    WS_LIBS_OK = True
except ImportError:
    WS_LIBS_OK = False

AI_DIR = os.path.join(os.path.dirname(__file__), "..", "ai")
sys.path.insert(0, AI_DIR)

from hand_detector import HandDetector  # noqa: E402
from face_detector import FaceDetector  # noqa: E402
from sign_engine import (  # noqa: E402
    GestureDatabase,
    extract_hands_from_frame,
    resample_sequence,
    normalize_stored_frame,
    SEQUENCE_LENGTH,
    FEATURE_SIZE,
    DUAL_FEATURE_SIZE,
    LEGACY_TOTAL_FEATURE_SIZE,
    TOTAL_FEATURE_SIZE,
)

app = FastAPI()

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.environ.get("ALLOWED_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]
# أنفاق التطوير تأخذ نطاقًا جديدًا في كل تشغيل، فتُقبل بالنمط.
TUNNEL_ORIGIN_REGEX = r"https://[a-z0-9-]+\.(trycloudflare\.com|ngrok-free\.app|ngrok\.io)"
AI_API_KEY = os.environ.get("AI_API_KEY", "")
STRAPI_INTERNAL_TOKEN = os.environ.get("STRAPI_INTERNAL_TOKEN", "")


def is_allowed_origin(origin: str) -> bool:
    if origin in ALLOWED_ORIGINS:
        return True
    return bool(re.fullmatch(TUNNEL_ORIGIN_REGEX, origin))


app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=TUNNEL_ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

STRAPI_URL = os.environ.get("STRAPI_URL", "http://localhost:1337")
DB_PATH = os.path.join(AI_DIR, "gesture_db.json")
DATA_PATH = os.path.join(AI_DIR, "ai_dataset")
os.makedirs(DATA_PATH, exist_ok=True)

hands = HandDetector(
    num_hands=2,
    min_detection=0.55,
    min_tracking=0.45,
)
faces = FaceDetector(min_detection=0.5, min_tracking=0.45)

gesture_db = GestureDatabase(DB_PATH)
# أقل إطارات قبل أول محاولة — كانت 14 (~1.5 ثانية) فتتعب اليد
MIN_MATCH_FRAMES = 8
GESTURE_COOLDOWN_SEC = 0.4
HAND_RESET_FRAMES = 5
HAND_GAP_CLEAR_FRAMES = 8
# لا تشغّل DTW على كل إطار — كان يبطّئ الرد كثيراً
MATCH_INTERVAL_SEC = 0.15
# بعد الترجمة: انتظر إنزال اليد قبل الحركة التالية (رسائل نصية فقط بدون صوت)
REQUIRE_HAND_LOWER = True


class ProcessVideoRequest(BaseModel):
    word: str
    video_url: str
    entry_id: Optional[str] = None
    near_face: Optional[bool] = None


class RemoveGestureRequest(BaseModel):
    entry_id: str
    word: Optional[str] = None


class RemoveWordRequest(BaseModel):
    word: str


def require_api_key(x_api_key: Optional[str] = Header(default=None, alias="X-API-Key")):
    if not AI_API_KEY:
        return
    if x_api_key != AI_API_KEY:
        raise HTTPException(status_code=401, detail="Invalid API key")


def sanitize_word_label(label: str) -> str:
    safe = os.path.basename(str(label or "").strip())
    if not safe or not re.match(r"^[\w\u0600-\u06FF\s\-]+$", safe, re.UNICODE):
        raise HTTPException(status_code=400, detail="Invalid word label")
    return safe


def validate_video_url(video_url: str) -> str:
    full_url = (
        video_url
        if video_url.startswith("http")
        else f"{STRAPI_URL}{video_url if video_url.startswith('/') else f'/{video_url}'}"
    )
    parsed = urlparse(full_url)
    strapi_parsed = urlparse(STRAPI_URL)

    if parsed.scheme not in ("http", "https"):
        raise HTTPException(status_code=400, detail="Invalid video URL scheme")
    if not parsed.hostname:
        raise HTTPException(status_code=400, detail="Invalid video URL")

    # الوسائط تصل عبر نفق التطوير على المسار /proxy-strapi — تُعاد إلى
    # عنوان Strapi الداخلي حتى يجري التنزيل محليًا بدل المرور بالنفق.
    if is_allowed_origin(f"{parsed.scheme}://{parsed.hostname}") and parsed.path.startswith(
        "/proxy-strapi/"
    ):
        return f"{STRAPI_URL}{parsed.path[len('/proxy-strapi'):]}"

    if parsed.hostname != strapi_parsed.hostname:
        raise HTTPException(status_code=400, detail="Video URL must come from Strapi media")

    return full_url


def clear_word_dataset(word_label: str) -> bool:
    """حذف عيّنات التدريب المحلية للكلمة من ai/ai_dataset."""
    try:
        safe = sanitize_word_label(word_label)
    except HTTPException:
        return False
    word_folder = os.path.join(DATA_PATH, safe)
    if os.path.isdir(word_folder):
        shutil.rmtree(word_folder, ignore_errors=True)
        return True
    return False


def load_gestures_from_strapi():
    """تحميل الحركات المُدرَّبة من Strapi عند بدء التشغيل."""
    headers = {}
    if STRAPI_INTERNAL_TOKEN:
        headers["X-Internal-Token"] = STRAPI_INTERNAL_TOKEN
    try:
        res = requests.get(
            f"{STRAPI_URL}/api/saved-translations/list-all",
            headers=headers,
            timeout=5,
        )
        if res.ok:
            entries = res.json().get("data", [])
            gesture_db.rebuild_from_entries(entries)
            print(f"[OK] Loaded {gesture_db.count()} trained gestures from Strapi")
            return True
        print(f"[WARN] Strapi list-all returned {res.status_code}")
    except Exception as e:
        print(f"[WARN] Could not connect to Strapi: {e}")

    # لا نستبدل قاعدة الذاكرة بملف قديم إن كانت غير فارغة (بعد حذف مثلاً).
    if gesture_db.count() == 0:
        gesture_db.load()
        print(f"[OK] Loaded {gesture_db.count()} gestures from local file")
    else:
        print(f"[OK] Keeping {gesture_db.count()} gestures already in memory")
    return False


def process_video_url(
    video_url: str,
    word_label: str,
    entry_id: Optional[str] = None,
    near_face: Optional[bool] = None,
):
    """استخراج نقاط اليد من فيديو وحفظها في قاعدة الحركات."""
    safe_label = sanitize_word_label(word_label)
    validated_url = validate_video_url(video_url)
    cap = cv2.VideoCapture(validated_url)
    raw_keypoints = []

    while cap.isOpened():
        ret, frame = cap.read()
        if not ret:
            break
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        features = extract_hands_from_frame(rgb, hands, faces)
        if features is not None:
            raw_keypoints.append(features)

    cap.release()

    if not raw_keypoints:
        return None, "لم يتم رصد يد في الفيديو — تأكد من وضوح الإشارة (اليدين) أمام الكاميرا"

    sequence = resample_sequence(raw_keypoints, SEQUENCE_LENGTH)
    gesture_db.add_gesture(
        safe_label,
        sequence,
        entry_id=entry_id,
        near_face_override=near_face,
    )

    word_folder = os.path.join(DATA_PATH, safe_label)
    os.makedirs(word_folder, exist_ok=True)
    file_count = len(os.listdir(word_folder))
    np.save(os.path.join(word_folder, f"{file_count}.npy"), sequence)

    print(f"[OK] Learned gesture: '{safe_label}' ({len(raw_keypoints)} frames)")
    return sequence, None


@app.on_event("startup")
async def startup():
    if not WS_LIBS_OK:
        print(
            "[ERROR] WebSocket غير مدعوم — نفّذ: py -3 -m pip install \"uvicorn[standard]\" websockets"
        )
    load_gestures_from_strapi()


@app.post("/reload-gestures")
async def reload_gestures(_: None = Depends(require_api_key)):
    synced = load_gestures_from_strapi()
    return {
        "status": "ok" if synced else "partial",
        "synced_from_strapi": synced,
        "count": gesture_db.count(),
        "words": gesture_db.vocabulary(),
    }


@app.post("/remove-gesture")
async def remove_gesture(
    body: RemoveGestureRequest,
    _: None = Depends(require_api_key),
):
    """إزالة عيّنة واحدة من قاعدة الترجمة المباشرة بعد حذف فيديو."""
    removed = gesture_db.remove_by_entry_id(body.entry_id)
    word = (body.word or "").strip()
    dataset_cleared = False
    if word and word not in gesture_db.vocabulary():
        dataset_cleared = clear_word_dataset(word)
    return {
        "status": "ok",
        "removed": removed,
        "dataset_cleared": dataset_cleared,
        "count": gesture_db.count(),
        "words": gesture_db.vocabulary(),
    }


@app.post("/remove-word")
async def remove_word(
    body: RemoveWordRequest,
    _: None = Depends(require_api_key),
):
    """إزالة كل عيّنات كلمة من الترجمة المباشرة بعد حذفها من السجل."""
    word = sanitize_word_label(body.word)
    removed = gesture_db.remove_by_word(word)
    dataset_cleared = clear_word_dataset(word)
    return {
        "status": "ok",
        "word": word,
        "removed": removed,
        "dataset_cleared": dataset_cleared,
        "count": gesture_db.count(),
        "words": gesture_db.vocabulary(),
    }


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "gestures": gesture_db.count(),
        "words": gesture_db.vocabulary(),
        "match_mode": "best_of_all_saved",
    }


@app.get("/vocabulary")
async def get_vocabulary():
    return {
        "count": gesture_db.count(),
        "words": gesture_db.vocabulary(),
    }


@app.post("/api/process-video")
def process_video(body: ProcessVideoRequest, _: None = Depends(require_api_key)):
    """يُستدعى من Strapi بعد رفع فيديو تدريبي."""
    full_url = validate_video_url(body.video_url)
    sequence, error = process_video_url(
        full_url,
        body.word,
        entry_id=body.entry_id,
        near_face=body.near_face,
    )

    if error:
        raise HTTPException(status_code=422, detail=error)

    return {
        "status": "success",
        "word": body.word,
        "keypoints": sequence,
        "frames_detected": len(sequence),
    }


@app.post("/api/new-video")
def process_strapi_webhook(body: dict[str, Any], _: None = Depends(require_api_key)):
    """دعم webhook قديم من Strapi."""
    entry = body.get("entry", {})
    entry_id = entry.get("documentId") or entry.get("id")
    word_label = entry.get("word")
    video_data = entry.get("video", {})

    video_relative_url = None
    if isinstance(video_data, dict):
        video_relative_url = video_data.get("url")
    elif isinstance(video_data, list) and video_data:
        video_relative_url = video_data[0].get("url")

    if not entry_id or not video_relative_url or not word_label:
        raise HTTPException(status_code=400, detail="بيانات الـ Webhook غير مكتملة")

    full_url = validate_video_url(video_relative_url)
    sequence, error = process_video_url(full_url, word_label, entry_id=str(entry_id))

    if error:
        raise HTTPException(status_code=422, detail=error)

    return {
        "status": "success",
        "message": f"تمت معالجة الحركة: {word_label}",
        "keypoints": sequence,
    }


@app.websocket("/ws/translate")
async def websocket_endpoint(websocket: WebSocket):
    origin = websocket.headers.get("origin")
    if origin and not is_allowed_origin(origin):
        await websocket.close(code=1008)
        return

    await websocket.accept()
    print("[WS] Camera connected — live translation active")

    await websocket.send_json({
        "status": "ready",
        "count": gesture_db.count(),
        "vocabulary": gesture_db.vocabulary(),
    })

    motion_sequence = []
    last_status_sent = 0.0
    frames_without_hand = 0
    cooldown_until = 0.0
    last_translated_word = ""
    awaiting_hand_reset = False
    last_match_at = 0.0
    match_busy = False

    async def process_motion_frame(features):
        nonlocal last_status_sent, frames_without_hand, cooldown_until, last_translated_word, awaiting_hand_reset, last_match_at, match_busy

        now = time.monotonic()

        if features is None:
            frames_without_hand += 1
            # لا نفرّغ التسلسل من ومضة واحدة أو اثنتين — MediaPipe يفقد الإطار أحياناً
            if frames_without_hand >= HAND_GAP_CLEAR_FRAMES:
                motion_sequence.clear()

            if frames_without_hand >= HAND_RESET_FRAMES:
                if awaiting_hand_reset or last_translated_word:
                    awaiting_hand_reset = False
                    cooldown_until = 0.0
                    last_translated_word = ""
                    motion_sequence.clear()
                    if now - last_status_sent > 0.15:
                        last_status_sent = now
                        await websocket.send_json({
                            "status": "ready_for_next",
                            "vocabulary": gesture_db.vocabulary(),
                        })
                return

            if awaiting_hand_reset and now - last_status_sent > 0.6:
                last_status_sent = now
                await websocket.send_json({
                    "status": "cooldown",
                    "hint": "lower_hands",
                    "after_word": last_translated_word,
                })
            return

        frames_without_hand = 0

        if awaiting_hand_reset:
            # اليد لسا مرفوعة — ذكّر نصياً فقط بإنزالها
            if now - last_status_sent > 0.7:
                last_status_sent = now
                await websocket.send_json({
                    "status": "cooldown",
                    "hint": "lower_hands",
                    "after_word": last_translated_word,
                })
            return

        if now < cooldown_until:
            return

        motion_sequence.append(features)
        if len(motion_sequence) > SEQUENCE_LENGTH:
            motion_sequence.pop(0)

        if len(motion_sequence) < MIN_MATCH_FRAMES:
            if now - last_status_sent > 0.25:
                last_status_sent = now
                await websocket.send_json({
                    "status": "hand_detected",
                    "frames": len(motion_sequence),
                    "needed": MIN_MATCH_FRAMES,
                    "hint": "joints",
                })
            return

        # تجميع سريع + مطابقة في خيط منفصل حتى لا تتجمّد القناة
        if match_busy or now - last_match_at < MATCH_INTERVAL_SEC:
            return
        last_match_at = now
        match_busy = True

        seq_snapshot = list(motion_sequence)
        try:
            predicted_word, confidence, best_candidate = await asyncio.to_thread(
                gesture_db.match, seq_snapshot
            )
        finally:
            match_busy = False

        if predicted_word:
            last_translated_word = predicted_word
            motion_sequence.clear()
            cooldown_until = now + GESTURE_COOLDOWN_SEC
            awaiting_hand_reset = REQUIRE_HAND_LOWER
            frames_without_hand = 0
            print(f"[WS] Matched: {predicted_word} ({confidence}%)")
            await websocket.send_json({
                "status": "success",
                "word": predicted_word,
                "confidence": confidence,
                "isMoving": True,
                "source": "trained",
                "compared": gesture_db.count(),
            })
            last_status_sent = now
            if REQUIRE_HAND_LOWER:
                await websocket.send_json({
                    "status": "cooldown",
                    "hint": "lower_hands",
                    "after_word": predicted_word,
                })
            return

        # أقرب كلمة لكن تحت حد الجودة — لا نفرضها
        if best_candidate and now - last_status_sent > 0.45:
            last_status_sent = now
            await websocket.send_json({
                "status": "low_confidence",
                "candidate": best_candidate,
                "confidence": confidence,
                "vocabulary": gesture_db.vocabulary(),
                "hint": "ambiguous_or_weak",
            })
            return

        if now - last_status_sent > 0.5:
            last_status_sent = now
            await websocket.send_json({
                "status": "searching",
                "frames": len(motion_sequence),
                "vocabulary": gesture_db.vocabulary(),
                "hint": "joints",
            })

    def parse_client_features(raw):
        if raw is None:
            return None
        arr = np.array(raw, dtype=np.float32)
        if arr.size in (
            FEATURE_SIZE,
            DUAL_FEATURE_SIZE,
            LEGACY_TOTAL_FEATURE_SIZE,
            TOTAL_FEATURE_SIZE,
        ):
            return normalize_stored_frame(arr.tolist())
        return None

    try:
        while True:
            try:
                data = await websocket.receive_text()
                payload = json.loads(data)
                features = None

                if "features" in payload:
                    features = parse_client_features(payload["features"])
                elif payload.get("image"):
                    base64_image = str(payload["image"]).split(",")[-1]
                    if base64_image:
                        img_bytes = base64.b64decode(base64_image)
                        if len(img_bytes) > 0:
                            np_arr = np.frombuffer(img_bytes, np.uint8)
                            frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
                            if frame is not None:
                                frame_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                                features = extract_hands_from_frame(frame_rgb, hands, faces)

                await process_motion_frame(features)
            except Exception as e:
                print(f"[WARN] Frame error: {e}")
            await asyncio.sleep(0.001)

    except WebSocketDisconnect:
        print("[WS] Camera disconnected.")
    except Exception as e:
        print(f"[WARN] Processing error: {e}")


if __name__ == "__main__":
    import uvicorn
    # لا تستخدم PORT من .env الخاص بـ Strapi (1337)
    port = int(os.environ.get("FASTAPI_PORT") or os.environ.get("AI_PORT") or 8000)
    uvicorn.run(app, host="0.0.0.0", port=port)
