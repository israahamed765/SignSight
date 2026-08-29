"""
راصد الوجه عبر MediaPipe Face Mesh — لاستخراج مركز الفم والأنف ومقياس الوجه.
"""
import mediapipe as mp


class FaceDetector:
    def __init__(self, min_detection=0.5, min_tracking=0.45):
        self._mesh = None
        self._use_legacy = False

        if hasattr(mp, "solutions") and hasattr(mp.solutions, "face_mesh"):
            self._use_legacy = True
            self._mesh = mp.solutions.face_mesh.FaceMesh(
                static_image_mode=False,
                max_num_faces=1,
                refine_landmarks=True,
                min_detection_confidence=min_detection,
                min_tracking_confidence=min_tracking,
            )
            return

        # MediaPipe Tasks FaceLandmarker — اختياري إن توفّر لاحقاً
        self._mesh = None

    def process(self, frame_rgb):
        """يرجع قائمة نقاط الوجه أو None."""
        if self._mesh is None:
            return None

        if self._use_legacy:
            results = self._mesh.process(frame_rgb)
            if not results.multi_face_landmarks:
                return None
            return results.multi_face_landmarks[0].landmark

        return None

    def close(self):
        if self._mesh is not None:
            try:
                self._mesh.close()
            except Exception:
                pass
            self._mesh = None
