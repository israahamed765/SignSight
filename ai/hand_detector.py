"""
راصد اليد — يدعم MediaPipe Tasks API (0.10.31+) والـ API القديم.
"""
import os
import urllib.request

import mediapipe as mp

MODEL_URL = (
    "https://storage.googleapis.com/mediapipe-models/"
    "hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"
)
MODEL_DIR = os.path.join(os.path.dirname(__file__), "models")
MODEL_PATH = os.path.join(MODEL_DIR, "hand_landmarker.task")


def ensure_model():
    os.makedirs(MODEL_DIR, exist_ok=True)
    if os.path.exists(MODEL_PATH):
        return MODEL_PATH
    print("Downloading hand_landmarker model (one-time)...")
    try:
        urllib.request.urlretrieve(MODEL_URL, MODEL_PATH)
    except Exception as e:
        raise FileNotFoundError(
            "Could not download hand_landmarker.task. "
            f"Download from {MODEL_URL} and save to {MODEL_PATH}"
        ) from e
    return MODEL_PATH


class HandDetector:
    def __init__(self, num_hands=2, min_detection=0.6, min_tracking=0.5):
        self._num_hands = num_hands
        self._landmarker = None
        self._legacy_hands = None
        self._use_legacy = False

        if hasattr(mp, "solutions"):
            self._use_legacy = True
            self._legacy_hands = mp.solutions.hands.Hands(
                static_image_mode=False,
                max_num_hands=num_hands,
                min_detection_confidence=min_detection,
                min_tracking_confidence=min_tracking,
            )
            return

        from mediapipe.tasks import python
        from mediapipe.tasks.python import vision

        model_path = ensure_model()
        options = vision.HandLandmarkerOptions(
            base_options=python.BaseOptions(model_asset_path=model_path),
            num_hands=num_hands,
            min_hand_detection_confidence=min_detection,
            min_tracking_confidence=min_tracking,
            running_mode=vision.RunningMode.IMAGE,
        )
        self._landmarker = vision.HandLandmarker.create_from_options(options)

    def process_all(self, frame_rgb):
        """يرجع قائمة {label: Left|Right, landmarks: [...]}."""
        hands = []

        if self._use_legacy:
            results = self._legacy_hands.process(frame_rgb)
            if not results.multi_hand_landmarks:
                return hands
            for i, lm in enumerate(results.multi_hand_landmarks):
                label = "Right"
                if results.multi_handedness and i < len(results.multi_handedness):
                    label = results.multi_handedness[i].classification[0].label
                hands.append({"label": label, "landmarks": lm.landmark})
            return hands

        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=frame_rgb)
        result = self._landmarker.detect(mp_image)
        if not result.hand_landmarks:
            return hands

        for i, lm in enumerate(result.hand_landmarks):
            label = "Right"
            if result.handedness and i < len(result.handedness):
                label = result.handedness[i][0].category_name
            hands.append({"label": label, "landmarks": lm})
        return hands

    def process(self, frame_rgb):
        """يد واحدة — للتوافق مع كود قديم."""
        hands = self.process_all(frame_rgb)
        if not hands:
            return None
        return hands[0]["landmarks"]

    def close(self):
        if self._landmarker:
            self._landmarker.close()
        if self._legacy_hands:
            self._legacy_hands.close()
