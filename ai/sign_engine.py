"""
محرك مشترك لاستخراج نقاط اليد ومطابقة الحركات المُدرَّبة.
يُستخدم من main.py (FastAPI) للتدريب والترجمة المباشرة — يدين (42 مفصل) + قرب الوجه/الفم.
المطابقة: شكل الأصابع + العلاقة بين اليدين + المسافة النسبية لليدين من الوجه.
"""
import json
import os
import numpy as np

HAND_LANDMARKS = 21
FEATURE_SIZE = HAND_LANDMARKS * 3  # 63 لكل يد
DUAL_FEATURE_SIZE = FEATURE_SIZE * 2  # 126 لليدين
INTER_HAND_FEATURE_SIZE = 4
# لكل يد: [سبابة→فم، إبهام→فم، معصم→أنف، قرب_الوجه]
FACE_REL_FEATURE_SIZE = 8
LEGACY_TOTAL_FEATURE_SIZE = DUAL_FEATURE_SIZE + INTER_HAND_FEATURE_SIZE  # 130
TOTAL_FEATURE_SIZE = LEGACY_TOTAL_FEATURE_SIZE + FACE_REL_FEATURE_SIZE  # 138
SEQUENCE_LENGTH = 20
LIVE_SEQUENCE_LENGTH = 12  # توازن بين السرعة والدقة
# مقياس تحويل المسافة → نسبة مئوية
MATCH_THRESHOLD = 2.2
# لا نقبل تخمين عشوائي (مثل 37% بدون يد واضحة) — أعلى نسبة فقط إذا كانت معقولة
MIN_ACCEPT_CONFIDENCE = 55.0
# إذا الفائز أوضح بكثير من الثاني نقبل من 48%
CLEAR_WINNER_CONFIDENCE = 48.0
CLEAR_WINNER_MARGIN = 0.18
# عقوبة صارمة عند اختلاف عدد الأيدي (1 مقابل 2)
HAND_COUNT_MISMATCH_PENALTY = 10.0
FINGER_RULE_TOP_K = 6
FINGER_RULE_CLOSE_DIST = 0.42
FINGER_RULE_PENALTY = 0.52
FINGER_RULE_STRICT_MISMATCH = 0.24
FINE_TUNE_CLOSE_DIST = 0.26
FINE_TUNE_PROFILE_WEIGHT = 0.46
FINE_TUNE_SWITCH_MARGIN = 0.05
FINGER_OPEN_THRESHOLD = 0.45
FINGER_BINARY_WEIGHT = 0.50
FINGER_OPEN_WEIGHT = 0.25
FINGER_DIR_WEIGHT = 0.25
# الإبهام أهم من بقية الأصابع لتمييز أزواج مثل س/ك
_FINGER_IMPORTANCE = {
    "thumb": 2.4,
    "index": 1.15,
    "middle": 1.0,
    "ring": 1.0,
    "pinky": 1.05,
}
LETTER_AMBIGUITY_DTW_MARGIN = 0.12
LETTER_FINGER_REJECT = 0.30
LETTER_FINGER_TIE = 0.045
LETTER_POSE_REJECT = 0.40
LETTER_POSE_TIE = 0.035
# مرشح معكوس: اختلاف مفتوح/مغلق على أصابع متعددة = بصمة كف خاطئة
INVERTED_MIN_FINGER_MISMATCHES = 2
INVERTED_BINARY_PENALTY = 0.78
INVERTED_SINGLE_THUMB_PENALTY = 0.34
CFG_SWITCH_MARGIN = 0.06
# أزواج أبجدية متشابهة الشكل — الفرق الحاسم غالباً الإبهام
_THUMB_CONFUSABLE_PAIRS = frozenset({
    frozenset({"س", "ك"}),
})
THUMB_CONFUSABLE_MARGIN = 0.14
THUMB_OPEN_FOR_SEEN = 0.55
THUMB_CLOSED_FOR_KAF = 0.45
INTER_HAND_RELATION_WEIGHT = 0.12
FACE_RELATION_WEIGHT = 0.28
FACE_ZONE_MISMATCH_PENALTY = 0.55
FACE_NEAR_MEAN_THRESHOLD = 0.35
FACE_NEAR_JOINT_THRESHOLD = 0.55
# Face Mesh indices
_FACE_NOSE = 1
_FACE_UPPER_LIP = 13
_FACE_LOWER_LIP = 14
_FACE_MOUTH_LEFT = 61
_FACE_MOUTH_RIGHT = 291
MOTION_START_THRESHOLD = 0.05
MOTION_STOP_THRESHOLD = 0.022
MOTION_PADDING_FRAMES = 2
# للحروف: الزوايا مهمة للتمييز بين إصبع مفتوح/مغلق
ANGLE_DISTANCE_WEIGHT = 0.38
# نطاق DTW الضيق يسرّع المطابقة المباشرة
DTW_BAND_RADIUS = 3
# حد أدنى لطاقة الحركة قبل قبول ترجمة (يمنع ترجمة الوجه بدون يد)
MIN_LIVE_MOTION_ENERGY = 0.035

# أوزان المفاصل: أطراف الأصابع أعلى بكثير — تمييز الحروف المتشابهة
_JOINT_WEIGHTS = np.ones(HAND_LANDMARKS, dtype=np.float32)
_JOINT_WEIGHTS[0] = 0.10  # معصم
_JOINT_WEIGHTS[[1, 5, 9, 13, 17]] = 1.2  # MCP
_JOINT_WEIGHTS[[2, 6, 10, 14, 18]] = 1.8  # PIP
_JOINT_WEIGHTS[[3, 7, 11, 15, 19]] = 2.4  # DIP
_JOINT_WEIGHTS[[4, 8, 12, 16, 20]] = 3.4  # أطراف الأصابع
_HAND_WEIGHTS = np.repeat(_JOINT_WEIGHTS, 3)
_FINGER_CHAINS = {
    "thumb": (1, 2, 3, 4),
    "index": (5, 6, 7, 8),
    "middle": (9, 10, 11, 12),
    "ring": (13, 14, 15, 16),
    "pinky": (17, 18, 19, 20),
}
_FINGER_NAMES = tuple(_FINGER_CHAINS.keys())


def _rotate_hand_to_canonical(coords):
    """محاذاة اليد في المستوى XY — نفس شكل المفاصل بغضّ النظر عن زاوية الذراع."""
    ref = coords[9]
    norm_xy = float(np.linalg.norm(ref[:2]))
    if norm_xy < 1e-4:
        return coords
    angle = np.arctan2(ref[0], ref[1])
    c, s = np.cos(-angle), np.sin(-angle)
    rotated = coords.copy()
    x, y = coords[:, 0], coords[:, 1]
    rotated[:, 0] = x * c - y * s
    rotated[:, 1] = x * s + y * c
    return rotated


def _canonicalize_hand_flat(flat63):
    """تطبيق المحاذاة على متجه 63 مخزّن مسبقاً."""
    arr = np.array(flat63, dtype=np.float32).reshape(HAND_LANDMARKS, 3)
    return _rotate_hand_to_canonical(arr).flatten().tolist()


def _to_hand_coords(flat63):
    return np.array(flat63, dtype=np.float32).reshape(HAND_LANDMARKS, 3)


def _empty_inter_hand():
    return [0.0] * INTER_HAND_FEATURE_SIZE


def _empty_face_rel():
    return [0.0] * FACE_REL_FEATURE_SIZE


def _split_frame(frame):
    """
    يفك إطاراً إلى: يسار 63، يمين 63، علاقة اليدين 4، قرب الوجه 8.
    يدعم المتجهات القديمة 63 / 126 / 130 بالإضافة إلى 138.
    """
    arr = np.asarray(frame, dtype=np.float32).reshape(-1)
    if arr.size < TOTAL_FEATURE_SIZE:
        padded = np.zeros(TOTAL_FEATURE_SIZE, dtype=np.float32)
        n = min(arr.size, TOTAL_FEATURE_SIZE)
        padded[:n] = arr[:n]
        arr = padded
    hands = arr[:DUAL_FEATURE_SIZE]
    relation = arr[DUAL_FEATURE_SIZE:DUAL_FEATURE_SIZE + INTER_HAND_FEATURE_SIZE]
    face = arr[
        DUAL_FEATURE_SIZE + INTER_HAND_FEATURE_SIZE:
        DUAL_FEATURE_SIZE + INTER_HAND_FEATURE_SIZE + FACE_REL_FEATURE_SIZE
    ]
    left = hands[:FEATURE_SIZE]
    right = hands[FEATURE_SIZE:DUAL_FEATURE_SIZE]
    return left, right, relation, face


def _relation_available(rel):
    return float(np.linalg.norm(np.array(rel, dtype=np.float32))) > 1e-4


def _face_rel_available(face):
    return float(np.linalg.norm(np.array(face, dtype=np.float32))) > 1e-4


def _inter_hand_features(left_landmarks, right_landmarks):
    if left_landmarks is None or right_landmarks is None:
        return _empty_inter_hand()

    left = np.array([[lm.x, lm.y, lm.z] for lm in left_landmarks], dtype=np.float32)
    right = np.array([[lm.x, lm.y, lm.z] for lm in right_landmarks], dtype=np.float32)
    left_wrist = left[0]
    right_wrist = right[0]
    left_scale = float(np.linalg.norm(left[9] - left_wrist))
    right_scale = float(np.linalg.norm(right[9] - right_wrist))
    scale = (left_scale + right_scale) / 2.0 + 1e-6
    delta = (left_wrist - right_wrist) / scale
    distance = float(np.linalg.norm(delta))
    return [float(delta[0]), float(delta[1]), float(delta[2]), distance]


def _lm_xyz(lm):
    return np.array([lm.x, lm.y, getattr(lm, "z", 0.0)], dtype=np.float32)


def _mouth_center_from_face(face_landmarks):
    if not face_landmarks or len(face_landmarks) <= _FACE_MOUTH_RIGHT:
        return None
    pts = [
        face_landmarks[_FACE_UPPER_LIP],
        face_landmarks[_FACE_LOWER_LIP],
        face_landmarks[_FACE_MOUTH_LEFT],
        face_landmarks[_FACE_MOUTH_RIGHT],
    ]
    return np.mean([_lm_xyz(p) for p in pts], axis=0)


def _nose_from_face(face_landmarks):
    if not face_landmarks or len(face_landmarks) <= _FACE_NOSE:
        return None
    return _lm_xyz(face_landmarks[_FACE_NOSE])


def _face_scale(face_landmarks):
    coords = np.array([[lm.x, lm.y] for lm in face_landmarks], dtype=np.float32)
    mins = coords.min(axis=0)
    maxs = coords.max(axis=0)
    return float(np.linalg.norm(maxs - mins)) + 1e-6


def _hand_face_rel(landmarks, mouth, nose, face_scale):
    if landmarks is None or mouth is None or nose is None:
        return [0.0, 0.0, 0.0, 0.0]
    hand = np.array([[lm.x, lm.y, getattr(lm, "z", 0.0)] for lm in landmarks], dtype=np.float32)
    wrist = hand[0]
    thumb = hand[4]
    index = hand[8]
    scale = face_scale
    index_mouth = float(np.linalg.norm(index[:2] - mouth[:2]) / scale)
    thumb_mouth = float(np.linalg.norm(thumb[:2] - mouth[:2]) / scale)
    wrist_nose = float(np.linalg.norm(wrist[:2] - nose[:2]) / scale)
    near = (
        1.0
        if (
            index_mouth < FACE_NEAR_JOINT_THRESHOLD
            or thumb_mouth < FACE_NEAR_JOINT_THRESHOLD
            or wrist_nose < FACE_NEAR_JOINT_THRESHOLD
        )
        else 0.0
    )
    return [index_mouth, thumb_mouth, wrist_nose, near]


def _face_rel_features(left_landmarks, right_landmarks, face_landmarks):
    if not face_landmarks:
        return _empty_face_rel()
    mouth = _mouth_center_from_face(face_landmarks)
    nose = _nose_from_face(face_landmarks)
    if mouth is None or nose is None:
        return _empty_face_rel()
    scale = _face_scale(face_landmarks)
    left = _hand_face_rel(left_landmarks, mouth, nose, scale)
    right = _hand_face_rel(right_landmarks, mouth, nose, scale)
    return left + right


def sequence_face_proximity(sequence):
    """متوسط علم قرب الوجه (مؤشرات 3 و 7 في ملحق الوجه)."""
    flags = []
    for frame in sequence or []:
        _, _, _, face = _split_frame(frame)
        if not _face_rel_available(face):
            continue
        flags.append(float(face[3]))
        flags.append(float(face[7]))
    if not flags:
        return 0.0
    return float(np.mean(flags))


def _angle_between(v1, v2):
    denom = (float(np.linalg.norm(v1)) * float(np.linalg.norm(v2))) + 1e-6
    cosine = float(np.clip(np.dot(v1, v2) / denom, -1.0, 1.0))
    return float(np.arccos(cosine) / np.pi)


def _hand_angle_vector(flat63):
    """
    زوايا المفاصل الداخلية — أكثر ثباتًا من الإحداثيات الخام عند تغيّر الزاوية.
    """
    coords = _to_hand_coords(_canonicalize_hand_flat(flat63))
    wrist = coords[0]
    angles = []

    for chain in _FINGER_CHAINS.values():
        a, b, c, tip = [coords[i] for i in chain]
        angles.append(_angle_between(wrist - a, b - a))
        angles.append(_angle_between(a - b, c - b))
        angles.append(_angle_between(b - c, tip - c))

    return np.array(angles, dtype=np.float32)


def _finger_open_score(coords, chain):
    """
    تقدير صريح لانفتاح الإصبع من 0 إلى 1 — أكثر حِدّة لتمييز الحروف.
    يجمع: استقامة الإصبع + امتداد الطرف + انحناء المفصل الأوسط.
    للإبهام: يُضاف بُعد الالتصاق براحة اليد (مهم للتمييز بين س وك).
    """
    wrist = coords[0]
    a, b, c, tip = [coords[i] for i in chain]
    seg_ab = float(np.linalg.norm(b - a))
    seg_bc = float(np.linalg.norm(c - b))
    seg_ct = float(np.linalg.norm(tip - c))
    path_len = seg_ab + seg_bc + seg_ct + 1e-6
    direct_len = float(np.linalg.norm(tip - a))
    straightness = direct_len / path_len

    base_dist = float(np.linalg.norm(a - wrist)) + 1e-6
    tip_dist = float(np.linalg.norm(tip - wrist))
    extension = tip_dist / base_dist

    # زاوية الانحناء عند المفصل الأوسط (b): مغلقة ≈ 1، مفتوحة مستقيمة ≈ 0
    curl = _angle_between(a - b, tip - b)

    # الإبهام يمتد جانبياً أكثر من باقي الأصابع.
    if chain[-1] == 4:
        straight_score = np.clip((straightness - 0.45) / 0.45, 0.0, 1.0)
        extension_score = np.clip((extension - 0.85) / 0.55, 0.0, 1.0)
        curl_score = np.clip(1.0 - (curl / 0.55), 0.0, 1.0)
        # ك: إبهام مطوي قرب الراحة (~0.13) — س: إبهام مفتوح (~0.37)
        palm = (coords[5] + coords[9] + coords[13] + coords[17]) * 0.25
        palm_dist = float(np.linalg.norm(tip - palm))
        palm_open = float(np.clip((palm_dist - 0.16) / 0.22, 0.0, 1.0))
        reach_open = float(np.clip((tip_dist - 0.92) / 0.30, 0.0, 1.0))
        raw = float(
            0.15 * straight_score
            + 0.12 * extension_score
            + 0.13 * curl_score
            + 0.40 * palm_open
            + 0.20 * reach_open
        )
    else:
        straight_score = np.clip((straightness - 0.50) / 0.40, 0.0, 1.0)
        extension_score = np.clip((extension - 0.95) / 0.60, 0.0, 1.0)
        curl_score = np.clip(1.0 - (curl / 0.50), 0.0, 1.0)
        raw = float(0.35 * straight_score + 0.35 * extension_score + 0.30 * curl_score)
    # تشديد الحواف: قيم وسطى تنحاز نحو 0 أو 1 لتمييز أ/ب/ت...
    if raw < 0.35:
        return float(raw * 0.7)
    if raw > 0.65:
        return float(min(1.0, 0.65 + (raw - 0.65) * 1.4))
    return raw


def _finger_direction(coords, chain):
    """اتجاه الإصبع من MCP إلى الطرف — وحدة متجهة لتمييز أي إصبع مرفوع/مائل."""
    mcp = coords[chain[0]]
    tip = coords[chain[-1]]
    vec = tip - mcp
    norm = float(np.linalg.norm(vec)) + 1e-6
    return vec / norm


def _hand_finger_signature(flat63):
    """حالة كل إصبع في يد واحدة: 0 مغلق تقريبًا .. 1 مفتوح بوضوح."""
    coords = _to_hand_coords(_canonicalize_hand_flat(flat63))
    return {
        name: _finger_open_score(coords, chain)
        for name, chain in _FINGER_CHAINS.items()
    }


def _hand_finger_config(flat63):
    """
    بصمة حرف دقيقة:
    - opens: انفتاح مستمر
    - binary: مفتوح/مغلق لكل إصبع
    - dirs: اتجاه كل إصبع (x,y,z)
    """
    coords = _to_hand_coords(_canonicalize_hand_flat(flat63))
    opens = {}
    binary = {}
    dirs = {}
    for name, chain in _FINGER_CHAINS.items():
        score = _finger_open_score(coords, chain)
        opens[name] = score
        binary[name] = 1 if score >= FINGER_OPEN_THRESHOLD else 0
        dirs[name] = _finger_direction(coords, chain).astype(np.float32)
    return {"opens": opens, "binary": binary, "dirs": dirs}


def _hand_pose_profile(flat63):
    """
    ملف يد دقيق يُستخدم فقط للحالات المتشابهة جدًا:
    - حالة الأصابع
    - اتجاه الكف
    - مسافات دقيقة بين أطراف الأصابع
    - اتجاه كل إصبع
    """
    coords = _to_hand_coords(_canonicalize_hand_flat(flat63))
    fingers = {
        name: _finger_open_score(coords, chain)
        for name, chain in _FINGER_CHAINS.items()
    }
    finger_dirs = {
        name: _finger_direction(coords, chain).tolist()
        for name, chain in _FINGER_CHAINS.items()
    }
    finger_binary = {
        name: (1 if fingers[name] >= FINGER_OPEN_THRESHOLD else 0)
        for name in _FINGER_NAMES
    }

    wrist = coords[0]
    index_mcp = coords[5]
    pinky_mcp = coords[17]
    palm_normal = np.cross(index_mcp - wrist, pinky_mcp - wrist)
    palm_normal_norm = float(np.linalg.norm(palm_normal)) + 1e-6
    palm_normal = (palm_normal / palm_normal_norm).tolist()

    thumb_tip = coords[4]
    index_tip = coords[8]
    middle_tip = coords[12]
    ring_tip = coords[16]
    pinky_tip = coords[20]

    palm_center = (index_mcp + coords[9] + coords[13] + pinky_mcp) * 0.25
    fine_metrics = {
        "thumb_index_gap": float(np.linalg.norm(thumb_tip - index_tip)),
        "index_middle_gap": float(np.linalg.norm(index_tip - middle_tip)),
        "middle_ring_gap": float(np.linalg.norm(middle_tip - ring_tip)),
        "ring_pinky_gap": float(np.linalg.norm(ring_tip - pinky_tip)),
        "index_reach": float(np.linalg.norm(index_tip - wrist)),
        "thumb_reach": float(np.linalg.norm(thumb_tip - wrist)),
        "thumb_palm_gap": float(np.linalg.norm(thumb_tip - palm_center)),
        "pinky_reach": float(np.linalg.norm(pinky_tip - wrist)),
        "middle_reach": float(np.linalg.norm(middle_tip - wrist)),
        "ring_reach": float(np.linalg.norm(ring_tip - wrist)),
    }

    return {
        "fingers": fingers,
        "finger_binary": finger_binary,
        "finger_dirs": finger_dirs,
        "palm_normal": palm_normal,
        "metrics": fine_metrics,
    }


def _weighted_finger_mean(values_by_name):
    """متوسط موزون لحالة الأصابع — الإبهام أثقل لتمييز س/ك."""
    total_w = 0.0
    total = 0.0
    for name in _FINGER_NAMES:
        w = float(_FINGER_IMPORTANCE.get(name, 1.0))
        total += w * float(values_by_name[name])
        total_w += w
    return float(total / (total_w + 1e-6))


def _hand_config_distance(c1, c2):
    """مسافة بصمة الأصابع بين يدين — عقوبة قوية لاختلاف مفتوح/مغلق."""
    if c1 is None and c2 is None:
        return 0.0
    if c1 is None or c2 is None:
        return 1.0

    bin_diff = _weighted_finger_mean(
        {n: abs(c1["binary"][n] - c2["binary"][n]) for n in _FINGER_NAMES}
    )
    open_diff = _weighted_finger_mean(
        {n: abs(c1["opens"][n] - c2["opens"][n]) for n in _FINGER_NAMES}
    )
    dir_diffs = []
    dir_weights = []
    for n in _FINGER_NAMES:
        # إذا الإصبع مغلق في الطرفين اتجاهه غير موثوق — نخفض وزنه
        if c1["binary"][n] == 0 and c2["binary"][n] == 0:
            continue
        d1 = np.asarray(c1["dirs"][n], dtype=np.float32)
        d2 = np.asarray(c2["dirs"][n], dtype=np.float32)
        cos = float(np.clip(np.dot(d1, d2), -1.0, 1.0))
        dir_diffs.append(0.5 * (1.0 - cos))
        dir_weights.append(float(_FINGER_IMPORTANCE.get(n, 1.0)))
    if dir_diffs:
        dir_diff = float(np.average(dir_diffs, weights=dir_weights))
    else:
        dir_diff = 0.0

    return float(
        FINGER_BINARY_WEIGHT * bin_diff
        + FINGER_OPEN_WEIGHT * open_diff
        + FINGER_DIR_WEIGHT * dir_diff
    )


def _config_distance(cfg1, cfg2):
    normal = (
        _hand_config_distance(cfg1["left"], cfg2["left"])
        + _hand_config_distance(cfg1["right"], cfg2["right"])
    ) / 2.0
    swapped = (
        _hand_config_distance(cfg1["left"], cfg2["right"])
        + _hand_config_distance(cfg1["right"], cfg2["left"])
    ) / 2.0
    return min(normal, swapped)


def _sequence_finger_signature(sequence):
    """
    يلخص حالة الأصابع في الحركة اعتمادًا على آخر الإطارات النشطة
    لأنها غالبًا تمثل وضعية الحرف النهائية.
    """
    left_scores = {name: [] for name in _FINGER_CHAINS}
    right_scores = {name: [] for name in _FINGER_CHAINS}

    active_frames = [
        np.array(frame, dtype=np.float32)
        for frame in sequence
        if frame is not None and len(frame) >= DUAL_FEATURE_SIZE
    ]
    if not active_frames:
        return {"left": None, "right": None}

    for arr in active_frames[-5:]:
        left, right, _, _ = _split_frame(arr)
        if _hand_active(left):
            sig = _hand_finger_signature(left)
            for name, score in sig.items():
                left_scores[name].append(score)
        if _hand_active(right):
            sig = _hand_finger_signature(right)
            for name, score in sig.items():
                right_scores[name].append(score)

    def _avg(scores):
        if not any(scores.values()):
            return None
        return {
            name: float(np.mean(values)) if values else 0.0
            for name, values in scores.items()
        }

    return {"left": _avg(left_scores), "right": _avg(right_scores)}


def _sequence_pose_profile(sequence):
    left_profiles = []
    right_profiles = []

    active_frames = [
        np.array(frame, dtype=np.float32)
        for frame in sequence
        if frame is not None and len(frame) >= DUAL_FEATURE_SIZE
    ]
    if not active_frames:
        return {"left": None, "right": None}

    # للحروف الثابتة: آخر الإطارات تمثّل الوضعية النهائية
    for arr in active_frames[-6:]:
        left, right, _, _ = _split_frame(arr)
        if _hand_active(left):
            left_profiles.append(_hand_pose_profile(left))
        if _hand_active(right):
            right_profiles.append(_hand_pose_profile(right))

    def _merge(hand_profiles):
        if not hand_profiles:
            return None
        finger_names = list(_FINGER_CHAINS.keys())
        metric_names = list(hand_profiles[0]["metrics"].keys())
        binary = {
            name: int(
                round(float(np.mean([p["finger_binary"][name] for p in hand_profiles])))
            )
            for name in finger_names
        }
        return {
            "fingers": {
                name: float(np.mean([p["fingers"][name] for p in hand_profiles]))
                for name in finger_names
            },
            "finger_binary": binary,
            "finger_dirs": {
                name: [
                    float(np.mean([p["finger_dirs"][name][i] for p in hand_profiles]))
                    for i in range(3)
                ]
                for name in finger_names
            },
            "palm_normal": [
                float(np.mean([p["palm_normal"][i] for p in hand_profiles]))
                for i in range(3)
            ],
            "metrics": {
                name: float(np.mean([p["metrics"][name] for p in hand_profiles]))
                for name in metric_names
            },
        }

    return {"left": _merge(left_profiles), "right": _merge(right_profiles)}


def _sequence_finger_config(sequence):
    """بصمة أصابع التسلسل من آخر الإطارات (مناسبة للحروف الأبجدية)."""
    left_cfgs = []
    right_cfgs = []
    active_frames = [
        np.array(frame, dtype=np.float32)
        for frame in sequence
        if frame is not None and len(frame) >= DUAL_FEATURE_SIZE
    ]
    if not active_frames:
        return {"left": None, "right": None}

    for arr in active_frames[-6:]:
        left, right, _, _ = _split_frame(arr)
        if _hand_active(left):
            left_cfgs.append(_hand_finger_config(left))
        if _hand_active(right):
            right_cfgs.append(_hand_finger_config(right))

    def _merge(cfgs):
        if not cfgs:
            return None
        opens = {
            n: float(np.mean([c["opens"][n] for c in cfgs])) for n in _FINGER_NAMES
        }
        binary = {
            n: 1 if opens[n] >= FINGER_OPEN_THRESHOLD else 0 for n in _FINGER_NAMES
        }
        dirs = {
            n: np.mean([c["dirs"][n] for c in cfgs], axis=0).astype(np.float32)
            for n in _FINGER_NAMES
        }
        for n in _FINGER_NAMES:
            norm = float(np.linalg.norm(dirs[n])) + 1e-6
            dirs[n] = dirs[n] / norm
        return {"opens": opens, "binary": binary, "dirs": dirs}

    return {"left": _merge(left_cfgs), "right": _merge(right_cfgs)}


def _hand_signature_distance(sig1, sig2):
    if sig1 is None and sig2 is None:
        return 0.0
    if sig1 is None or sig2 is None:
        return 1.0
    diffs = [abs(float(sig1[name]) - float(sig2[name])) for name in _FINGER_CHAINS]
    return float(np.mean(diffs))


def _signature_distance(sig1, sig2):
    normal = (
        _hand_signature_distance(sig1["left"], sig2["left"]) +
        _hand_signature_distance(sig1["right"], sig2["right"])
    ) / 2.0
    swapped = (
        _hand_signature_distance(sig1["left"], sig2["right"]) +
        _hand_signature_distance(sig1["right"], sig2["left"])
    ) / 2.0
    return min(normal, swapped)


def _hand_pose_distance(p1, p2):
    if p1 is None and p2 is None:
        return 0.0
    if p1 is None or p2 is None:
        return 1.0

    finger_diff = _weighted_finger_mean(
        {
            name: abs(float(p1["fingers"][name]) - float(p2["fingers"][name]))
            for name in _FINGER_CHAINS
        }
    )
    binary_diff = 0.0
    if "finger_binary" in p1 and "finger_binary" in p2:
        binary_diff = _weighted_finger_mean(
            {
                name: abs(
                    int(p1["finger_binary"][name]) - int(p2["finger_binary"][name])
                )
                for name in _FINGER_NAMES
            }
        )
    dir_diff = 0.0
    if "finger_dirs" in p1 and "finger_dirs" in p2:
        parts = []
        weights = []
        for name in _FINGER_NAMES:
            if p1.get("finger_binary", {}).get(name, 1) == 0 and p2.get("finger_binary", {}).get(name, 1) == 0:
                continue
            a = np.asarray(p1["finger_dirs"][name], dtype=np.float32)
            b = np.asarray(p2["finger_dirs"][name], dtype=np.float32)
            cos = float(np.clip(np.dot(a, b) / ((np.linalg.norm(a) * np.linalg.norm(b)) + 1e-6), -1.0, 1.0))
            parts.append(0.5 * (1.0 - cos))
            weights.append(float(_FINGER_IMPORTANCE.get(name, 1.0)))
        dir_diff = float(np.average(parts, weights=weights)) if parts else 0.0

    palm_diff = np.mean([
        abs(float(a) - float(b))
        for a, b in zip(p1["palm_normal"], p2["palm_normal"])
    ])
    metric_keys = set(p1["metrics"].keys()) & set(p2["metrics"].keys())
    # قرب الإبهام من الراحة يميّز س (مفتوح) عن ك (مطوي)
    metric_weights = {
        "thumb_palm_gap": 2.6,
        "thumb_reach": 2.0,
        "thumb_index_gap": 1.4,
    }
    if metric_keys:
        m_vals = []
        m_ws = []
        for name in metric_keys:
            m_vals.append(abs(float(p1["metrics"][name]) - float(p2["metrics"][name])))
            m_ws.append(float(metric_weights.get(name, 1.0)))
        metric_diff = float(np.average(m_vals, weights=m_ws))
    else:
        metric_diff = 0.0

    return float(
        (finger_diff * 0.28)
        + (binary_diff * 0.32)
        + (dir_diff * 0.18)
        + (palm_diff * 0.08)
        + (metric_diff * 0.14)
    )


def _pose_profile_distance(profile1, profile2):
    normal = (
        _hand_pose_distance(profile1["left"], profile2["left"]) +
        _hand_pose_distance(profile1["right"], profile2["right"])
    ) / 2.0
    swapped = (
        _hand_pose_distance(profile1["left"], profile2["right"]) +
        _hand_pose_distance(profile1["right"], profile2["left"])
    ) / 2.0
    return min(normal, swapped)


def landmarks_to_features(landmark_list):
    """تحويل نقاط MediaPipe إلى متجه 63 — معصم في الأصل + محاذاة المفاصل."""
    coords = np.array([[lm.x, lm.y, lm.z] for lm in landmark_list], dtype=np.float32)
    wrist = coords[0]
    coords = coords - wrist
    scale = float(np.linalg.norm(coords[9])) + 1e-6
    coords = coords / scale
    coords = _rotate_hand_to_canonical(coords)
    return coords.flatten().tolist()


def _empty_hand():
    return [0.0] * FEATURE_SIZE


def extract_hands_from_frame(frame_rgb, hands_detector, face_detector=None):
    """استخراج متجه اليدين + العلاقة المكانية + قرب الوجه/الفم من إطار واحد."""
    detected = hands_detector.process_all(frame_rgb)
    if not detected:
        return None

    left = None
    right = None
    left_landmarks = None
    right_landmarks = None

    for hand in detected:
        feat = landmarks_to_features(hand["landmarks"])
        if hand["label"] == "Left":
            left = feat
            left_landmarks = hand["landmarks"]
        else:
            right = feat
            right_landmarks = hand["landmarks"]

    if left is None and right is None:
        return None

    face_landmarks = None
    if face_detector is not None:
        try:
            face_landmarks = face_detector.process(frame_rgb)
        except Exception:
            face_landmarks = None

    face_feat = _face_rel_features(left_landmarks, right_landmarks, face_landmarks)

    # يد واحدة فقط — نضعها في مكانها الصحيح
    if left is None and right is not None:
        return _empty_hand() + right + _empty_inter_hand() + face_feat
    if right is None and left is not None:
        return left + _empty_hand() + _empty_inter_hand() + face_feat

    return left + right + _inter_hand_features(left_landmarks, right_landmarks) + face_feat


def extract_hand_from_frame(frame_rgb, hands_detector):
    """توافق مع كود قديم — يد واحدة."""
    features = extract_hands_from_frame(frame_rgb, hands_detector)
    if features is None:
        return None
    arr = np.array(features, dtype=np.float32)
    left, right, _, _ = _split_frame(arr)
    if np.linalg.norm(left) > np.linalg.norm(right):
        return left.tolist()
    return right.tolist()


def normalize_stored_frame(frame):
    """توافق: 63 / 126 / 130 (قديم) → 138 مع ملحق وجه فارغ إن لزم."""
    if frame is None:
        return None
    arr = np.array(frame, dtype=np.float32)
    if arr.size == TOTAL_FEATURE_SIZE:
        return arr.tolist()
    if arr.size == LEGACY_TOTAL_FEATURE_SIZE:
        return arr.tolist() + _empty_face_rel()
    if arr.size == DUAL_FEATURE_SIZE:
        return arr.tolist() + _empty_inter_hand() + _empty_face_rel()
    if arr.size == FEATURE_SIZE:
        return _empty_hand() + arr.tolist() + _empty_inter_hand() + _empty_face_rel()
    # تنسيق Holistic قديم
    if arr.size >= 1404 + FEATURE_SIZE:
        lh = arr[1404 : 1404 + FEATURE_SIZE]
        rh = arr[1404 + FEATURE_SIZE : 1404 + 2 * FEATURE_SIZE]
        left = lh if np.linalg.norm(lh) > 0.01 else _empty_hand()
        right = rh if np.linalg.norm(rh) > 0.01 else _empty_hand()
        if np.linalg.norm(left) > 0.01 or np.linalg.norm(right) > 0.01:
            return left.tolist() + right.tolist() + _empty_inter_hand() + _empty_face_rel()
    return None


def resample_sequence(sequence, target_len=SEQUENCE_LENGTH):
    if not sequence:
        return []
    if len(sequence) == target_len:
        return sequence
    if len(sequence) < 2:
        return sequence * target_len

    normalized = []
    for frame in sequence:
        f = normalize_stored_frame(frame)
        if f is not None:
            normalized.append(f)
    if not normalized:
        return []
    if len(normalized) == target_len:
        return normalized

    # Adaptive sampling: يوزّع العينات وفق طاقة الحركة بدل الزمن فقط.
    energies = [0.0]
    for prev, curr in zip(normalized, normalized[1:]):
        energies.append(_motion_energy_between_frames(prev, curr) + 1e-4)

    cumulative = np.cumsum(energies, dtype=np.float32)
    total = float(cumulative[-1])
    if total <= 1e-5:
        indices = np.linspace(0, len(normalized) - 1, target_len)
        return [normalized[min(int(round(i)), len(normalized) - 1)] for i in indices]

    targets = np.linspace(0.0, total, target_len)
    sampled = []
    for target in targets:
        idx = int(np.searchsorted(cumulative, target, side="left"))
        idx = min(max(idx, 0), len(normalized) - 1)
        sampled.append(normalized[idx])
    return sampled


def _hand_active(flat63):
    return float(np.linalg.norm(np.array(flat63, dtype=np.float32))) > 0.05


def frame_hand_count(frame):
    """عدد الأيدي النشطة في إطار واحد (0 / 1 / 2)."""
    arr = np.array(frame, dtype=np.float32)
    if arr.size < DUAL_FEATURE_SIZE:
        return 0
    left, right, _, _ = _split_frame(arr)
    return int(_hand_active(left)) + int(_hand_active(right))


def sequence_hand_count(sequence):
    """
    عدد الأيدي للحركة.
    إذا ظهرت يدان في جزء واضح من الإطارات → 2 (حتى لو تعثّر الرصد أحياناً).
    """
    counts = [frame_hand_count(f) for f in sequence]
    active = [c for c in counts if c > 0]
    if not active:
        return 0
    twos = sum(1 for c in active if c == 2)
    # ≥15% من الإطارات (أو إطارين على الأقل) فيها يدان → الحركة بيدَين
    if twos >= max(2, int(round(len(active) * 0.15))):
        return 2
    if twos >= 1 and len(active) <= 8:
        # تسلسل قصير: أي ظهور ليدين يكفي
        return 2
    return 1


def _partial_one_vs_two_frame_distance(f1, f2):
    """
    مقارنة تشخيصية فقط: يد واحدة مقابل يدين.
    تُستخدم لكشف أن المستخدم قد يعمل حركة بيدَين بينما الرصد رأى يداً واحدة.
    """
    l1, r1, _, _ = _split_frame(f1)
    l2, r2, _, _ = _split_frame(f2)
    hands1 = [h for h in (l1, r1) if _hand_active(h)]
    hands2 = [h for h in (l2, r2) if _hand_active(h)]
    if len(hands1) != 1 or len(hands2) < 1:
        return float("inf")
    return min(_single_hand_distance(hands1[0], h2) for h2 in hands2)


def dtw_partial_one_vs_two(live_one_hand, template_two_hand):
    """DTW تشخيصي: هل اليد الواحدة الحية تشبه جزءاً من قالب بيدَين؟"""
    n, m = len(live_one_hand), len(template_two_hand)
    if n == 0 or m == 0:
        return float("inf")
    dtw = np.full((n + 1, m + 1), np.inf)
    dtw[0, 0] = 0.0
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            cost = _partial_one_vs_two_frame_distance(
                live_one_hand[i - 1], template_two_hand[j - 1]
            )
            dtw[i, j] = cost + min(dtw[i - 1, j], dtw[i, j - 1], dtw[i - 1, j - 1])
    return float(dtw[n, m] / max(n, m))


def gesture_hands(gesture):
    """عدد الأيدي المحفوظ للحركة (مع إعادة حساب إن ناقص)."""
    h = gesture.get("hands")
    if h in (1, 2):
        return int(h)
    return sequence_hand_count(gesture.get("sequence") or [])


def _single_hand_distance(h1, h2, use_angles=True):
    """مسافة بين يدين — مُركّزة على المفاصل والأصابع."""
    a = np.array(_canonicalize_hand_flat(h1), dtype=np.float32)
    b = np.array(_canonicalize_hand_flat(h2), dtype=np.float32)
    diff = (a - b) * _HAND_WEIGHTS
    coord_dist = float(np.linalg.norm(diff) / np.sqrt(len(diff)))
    if not use_angles:
        return coord_dist

    angles_a = _hand_angle_vector(h1)
    angles_b = _hand_angle_vector(h2)
    angle_dist = float(np.mean(np.abs(angles_a - angles_b)))

    return coord_dist + (angle_dist * ANGLE_DISTANCE_WEIGHT)


def _single_hand_distance_fast(h1, h2):
    """مسافة سريعة للترجمة المباشرة — بدون زوايا وبدون إعادة محاذاة ثقيلة."""
    a = np.asarray(h1, dtype=np.float32).reshape(-1)
    b = np.asarray(h2, dtype=np.float32).reshape(-1)
    if a.size != FEATURE_SIZE or b.size != FEATURE_SIZE:
        a = np.array(_canonicalize_hand_flat(h1), dtype=np.float32)
        b = np.array(_canonicalize_hand_flat(h2), dtype=np.float32)
    diff = (a - b) * _HAND_WEIGHTS
    return float(np.linalg.norm(diff) / np.sqrt(len(diff)))


def _dual_frame_distance(f1, f2, fast=False):
    """
    مقارنة إطارين — يرفض اختلاف عدد الأيدي (يد واحدة ≠ يدين).
    يجرب تبديل اليمين/اليسار فقط عند وجود يدين في الطرفين.
    ويضيف مسافة ملامح قرب الوجه/الفم عند توفرها.
    """
    l1, r1, rel1, face1 = _split_frame(f1)
    l2, r2, rel2, face2 = _split_frame(f2)

    active1 = (_hand_active(l1), _hand_active(r1))
    active2 = (_hand_active(l2), _hand_active(r2))
    n1 = int(active1[0]) + int(active1[1])
    n2 = int(active2[0]) + int(active2[1])

    if n1 == 0 or n2 == 0:
        return float("inf")

    # قلب (يدين) لا يُقارَن مع ج (يد واحدة) — هذا كان سبب الخلط
    if n1 != n2:
        return HAND_COUNT_MISMATCH_PENALTY

    hand_dist_fn = _single_hand_distance_fast if fast else _single_hand_distance

    hands1 = [h for h, on in zip((l1, r1), active1) if on]
    hands2 = [h for h, on in zip((l2, r2), active2) if on]

    # يد واحدة مقابل يد واحدة — قارن اليدين النشطتين فقط
    if n1 == 1:
        hand_dist = hand_dist_fn(hands1[0], hands2[0])
    else:
        # يدين — جرّب الترتيبين (مرآة الكاميرا)
        d_normal = hand_dist_fn(l1, l2) + hand_dist_fn(r1, r2)
        d_swapped = hand_dist_fn(l1, r2) + hand_dist_fn(r1, l2)
        hand_dist = min(d_normal, d_swapped) / 2.0

    if _relation_available(rel1) and _relation_available(rel2):
        relation_dist = float(
            np.linalg.norm(np.array(rel1, dtype=np.float32) - np.array(rel2, dtype=np.float32))
            / np.sqrt(INTER_HAND_FEATURE_SIZE)
        )
        hand_dist += relation_dist * INTER_HAND_RELATION_WEIGHT

    if _face_rel_available(face1) and _face_rel_available(face2):
        # قارن المسافات النسبية (تجاهل علم قرب الوجه في مسافة L2 الخاملة — له وزن عبر العقوبة أدناه)
        a = np.array(face1, dtype=np.float32).copy()
        b = np.array(face2, dtype=np.float32).copy()
        # خفّض وزن العلم المنطقي في المسافة الإقليدية — يُعالَج كمنطقة
        a[[3, 7]] *= 0.35
        b[[3, 7]] *= 0.35
        face_dist = float(np.linalg.norm(a - b) / np.sqrt(FACE_REL_FEATURE_SIZE))
        hand_dist += face_dist * FACE_RELATION_WEIGHT

        near1 = max(float(face1[3]), float(face1[7]))
        near2 = max(float(face2[3]), float(face2[7]))
        # عقوبة جغرافية: إشارة قرب الفم مقابل حركة بعيدة عن الوجه
        if near1 >= 0.5 and near2 < 0.2:
            hand_dist += FACE_ZONE_MISMATCH_PENALTY
        elif near2 >= 0.5 and near1 < 0.2:
            hand_dist += FACE_ZONE_MISMATCH_PENALTY

    return hand_dist


def frame_distance(f1, f2):
    return _dual_frame_distance(f1, f2, fast=False)


def dtw_distance(seq1, seq2, fast=False, band=None):
    n, m = len(seq1), len(seq2)
    if n == 0 or m == 0:
        return float("inf")
    radius = band if band is not None else (DTW_BAND_RADIUS if fast else None)
    dtw = np.full((n + 1, m + 1), np.inf)
    dtw[0, 0] = 0.0
    for i in range(1, n + 1):
        j_start = 1
        j_end = m
        if radius is not None:
            # نطاق ساكوي–تشيبا: لا نحسب كل المصفوفة
            j_start = max(1, int(i * m / n) - radius)
            j_end = min(m, int(i * m / n) + radius)
        for j in range(j_start, j_end + 1):
            cost = _dual_frame_distance(seq1[i - 1], seq2[j - 1], fast=fast)
            dtw[i, j] = cost + min(dtw[i - 1, j], dtw[i, j - 1], dtw[i - 1, j - 1])
    return float(dtw[n, m] / max(n, m))


def _motion_energy_between_frames(prev_frame, curr_frame):
    if prev_frame is None or curr_frame is None:
        return 0.0

    l1, r1, rel1, face1 = _split_frame(prev_frame)
    l2, r2, rel2, face2 = _split_frame(curr_frame)
    parts = []

    if _hand_active(l1) and _hand_active(l2):
        parts.append(_single_hand_distance(l1, l2))
    if _hand_active(r1) and _hand_active(r2):
        parts.append(_single_hand_distance(r1, r2))
    if _relation_available(rel1) and _relation_available(rel2):
        parts.append(
            float(
                np.linalg.norm(np.array(rel1, dtype=np.float32) - np.array(rel2, dtype=np.float32))
                / np.sqrt(INTER_HAND_FEATURE_SIZE)
            )
        )
    if _face_rel_available(face1) and _face_rel_available(face2):
        parts.append(
            float(
                np.linalg.norm(np.array(face1, dtype=np.float32) - np.array(face2, dtype=np.float32))
                / np.sqrt(FACE_REL_FEATURE_SIZE)
            )
            * 0.5
        )

    return float(np.mean(parts)) if parts else 0.0


def trim_sequence_to_stroke(sequence, min_frames=8):
    """
    يزيل بداية/نهاية الحركة الهادئة:
    - التحضير قبل الإشارة
    - الرجوع بعد انتهائها
    """
    normalized = []
    for frame in sequence:
        f = normalize_stored_frame(frame)
        if f is not None:
            normalized.append(f)

    if len(normalized) <= min_frames:
        return normalized

    energies = [0.0]
    for prev, curr in zip(normalized, normalized[1:]):
        energies.append(_motion_energy_between_frames(prev, curr))

    active_indices = [i for i, energy in enumerate(energies) if energy >= MOTION_START_THRESHOLD]
    if not active_indices:
        return normalized

    peak_index = int(np.argmax(energies))
    start = max(0, active_indices[0] - MOTION_PADDING_FRAMES)
    end = min(len(normalized), active_indices[-1] + MOTION_PADDING_FRAMES + 1)

    if end - start < min_frames:
        half = max(min_frames // 2, 1)
        start = max(0, peak_index - half)
        end = min(len(normalized), start + min_frames)
        start = max(0, end - min_frames)

    trimmed = normalized[start:end]
    while len(trimmed) > min_frames:
        first_energy = _motion_energy_between_frames(trimmed[0], trimmed[1])
        if first_energy >= MOTION_STOP_THRESHOLD:
            break
        trimmed = trimmed[1:]

    while len(trimmed) > min_frames:
        last_energy = _motion_energy_between_frames(trimmed[-2], trimmed[-1])
        if last_energy >= MOTION_STOP_THRESHOLD:
            break
        trimmed = trimmed[:-1]

    return trimmed if len(trimmed) >= min_frames else normalized


def _refine_top_with_angles(live_sequence, ranked_word_entries, top_k=5):
    """
    إعادة تقييم أقرب المرشحين بمسافة فيها زوايا الأصابع
    (المسار السريع في DTW الحي يتجاهل الزوايا فيخلط الحروف المتشابهة).
    """
    if not ranked_word_entries:
        return ranked_word_entries

    k = min(top_k, len(ranked_word_entries))
    live_tail = live_sequence[-5:] if len(live_sequence) >= 5 else live_sequence
    refined = []
    for word, dist, gesture in ranked_word_entries[:k]:
        template = gesture.get("_live_seq")
        if not template:
            template = resample_sequence(gesture["sequence"], LIVE_SEQUENCE_LENGTH)
            gesture["_live_seq"] = template
        tpl_tail = template[-5:] if len(template) >= 5 else template
        n = min(len(live_tail), len(tpl_tail))
        if n == 0:
            refined.append((word, dist, gesture))
            continue
        fine = 0.0
        for i in range(n):
            fine += _dual_frame_distance(live_tail[-(i + 1)], tpl_tail[-(i + 1)], fast=False)
        fine /= float(n)
        blended = (0.50 * float(dist)) + (0.50 * float(fine))
        refined.append((word, blended, gesture))

    refined.sort(key=lambda x: x[1])
    rest = list(ranked_word_entries[k:])
    # أعد دمج الباقي مع الحفاظ على ترتيب غير المُنقَّح تقريباً
    seen = {w for w, _, _ in refined}
    for item in rest:
        if item[0] not in seen:
            refined.append(item)
    return refined


def _gesture_post_cache(gesture):
    """
    كاش بصمات الأصابع/الوضع لكل عيّنة تدريب — يتجنّب إعادة الحساب
    في كل طلب ترجمة مباشرة.
    """
    if gesture.get("_post_cache_ready"):
        return gesture
    seq = gesture.get("sequence") or []
    gesture["_finger_cfg"] = _sequence_finger_config(seq)
    gesture["_finger_sig"] = _sequence_finger_signature(seq)
    gesture["_pose_profile"] = _sequence_pose_profile(seq)
    gesture["_post_cache_ready"] = True
    return gesture


def _binary_mismatch_stats(live_hand, sample_hand):
    """عدد واختلافات أصابع مفتوح/مغلق بين يدين."""
    if live_hand is None or sample_hand is None:
        return 5, 5.0, {"thumb": 1}
    hard = 0
    weighted = 0.0
    per_finger = {}
    for name in _FINGER_NAMES:
        diff = abs(int(live_hand["binary"][name]) - int(sample_hand["binary"][name]))
        per_finger[name] = diff
        hard += diff
        weighted += diff * float(_FINGER_IMPORTANCE.get(name, 1.0))
    return hard, float(weighted), per_finger


def _inverted_finger_penalty(live_cfg, sample_cfg):
    """
    عقوبة المرشح المعكوس:
    إذا اختلفت ثنائية مفتوح/مغلق على أصبعين أو أكثر، أو على الإبهام وحده بقوة،
    نرفع المسافة حتى لا يفوز DTW على بصمة كف خاطئة.
    """
    live_hand = _active_hand_from_cfg(live_cfg)
    sample_hand = _active_hand_from_cfg(sample_cfg)
    hard, weighted, per_finger = _binary_mismatch_stats(live_hand, sample_hand)

    penalty = 0.0
    if hard >= INVERTED_MIN_FINGER_MISMATCHES:
        penalty += INVERTED_BINARY_PENALTY * (weighted / 7.0)
    elif per_finger.get("thumb", 0) == 1:
        # فرق إبهام وحده مهم جداً (س/ك وأشباههما)
        live_open = float(live_hand["opens"]["thumb"]) if live_hand else 0.5
        sample_open = float(sample_hand["opens"]["thumb"]) if sample_hand else 0.5
        penalty += INVERTED_SINGLE_THUMB_PENALTY * abs(live_open - sample_open)

    # فرق انفتاح مستمر على الأصابع المهمة — حتى لو binary لم ينقلب بعد
    if live_hand and sample_hand:
        soft = 0.0
        soft_w = 0.0
        for name in _FINGER_NAMES:
            w = float(_FINGER_IMPORTANCE.get(name, 1.0))
            soft += w * abs(
                float(live_hand["opens"][name]) - float(sample_hand["opens"][name])
            )
            soft_w += w
        soft_avg = soft / (soft_w + 1e-6)
        if soft_avg >= 0.28:
            penalty += soft_avg * 0.22

    return float(penalty)


def _active_hand_from_cfg(cfg):
    """أفضل يد نشطة من بصمة التسلسل."""
    right = cfg.get("right")
    left = cfg.get("left")
    if right is not None and left is not None:
        # يد ذات أصابع أوضح (مجموع انفتاح أعلى غالباً اليد الحقيقية)
        r_sum = sum(float(v) for v in right["opens"].values())
        l_sum = sum(float(v) for v in left["opens"].values())
        return right if r_sum >= l_sum else left
    return right or left


def _live_thumb_openness(live_cfg):
    hand = _active_hand_from_cfg(live_cfg)
    if not hand:
        return None
    return float(hand["opens"].get("thumb", 0.5))


def _prefer_letter_by_thumb(pair_words, thumb_open):
    """
    س: كل الأصابع مرفوعة بما فيها الإبهام.
    ك: الأصابع مرفوعة والإبهام مطوي/مغلق.
    """
    words = set(pair_words)
    if words != {"س", "ك"}:
        return None
    if thumb_open is None:
        return None
    if thumb_open >= THUMB_OPEN_FOR_SEEN:
        return "س"
    if thumb_open <= THUMB_CLOSED_FOR_KAF:
        return "ك"
    return None


def _apply_thumb_confusable_boost(rescored, live_cfg):
    """
    إذا س وك متقاربان، ادفع المسافة حسب حالة الإبهام الحية
    حتى لا يفوز DTW العام على الفرق الحقيقي.
    """
    words_present = {item["word"] for item in rescored}
    thumb_open = _live_thumb_openness(live_cfg)
    if thumb_open is None:
        return rescored

    for pair in _THUMB_CONFUSABLE_PAIRS:
        if not pair.issubset(words_present):
            continue
        preferred = _prefer_letter_by_thumb(pair, thumb_open)
        if not preferred:
            # حالة وسطى: ارفع عقوبة المرشح غير المتوافق مع ثنائية الإبهام قليلاً
            for item in rescored:
                if item["word"] not in pair:
                    continue
                sample_thumb = None
                hand = _active_hand_from_cfg(item["cfg"])
                if hand:
                    sample_thumb = float(hand["opens"].get("thumb", 0.5))
                if sample_thumb is None:
                    continue
                # عقوبة تناسب فرق الإبهام عن الإشارة الحية
                item["adjusted_dist"] = float(
                    item["adjusted_dist"]
                    + abs(thumb_open - sample_thumb) * 0.55
                )
                item["final_score"] = item["adjusted_dist"]
            continue

        for item in rescored:
            if item["word"] not in pair:
                continue
            if item["word"] == preferred:
                item["adjusted_dist"] = float(item["adjusted_dist"] - THUMB_CONFUSABLE_MARGIN)
            else:
                item["adjusted_dist"] = float(
                    item["adjusted_dist"] + THUMB_CONFUSABLE_MARGIN * 1.45
                )
            item["final_score"] = item["adjusted_dist"]

    rescored.sort(key=lambda item: item["final_score"])
    return rescored


def _rerank_with_finger_rules(live_sequence, ranked_word_entries):
    """
    طبقة Post-Processing لقواعد الأصابع الصريحة بعد DTW:
    1) درجة انفتاح كل إصبع 0→1 + ثنائية مفتوح/مغلق + اتجاه
    2) Pose Profile (اتجاه الكف + فجوات الأطراف + thumb_palm_gap)
    3) عقوبة المرشح المعكوس عند تعارض بصمة الكف
    4) إعادة ترتيب المرشحين المتقاربين أو تبديل الفائز
    """
    if not ranked_word_entries:
        return ranked_word_entries

    best_word, best_dist, _ = ranked_word_entries[0]
    close_candidates = [
        item for item in ranked_word_entries[:FINGER_RULE_TOP_K]
        if item[1] <= best_dist + FINGER_RULE_CLOSE_DIST
    ]
    live_cfg = _sequence_finger_config(live_sequence)
    live_signature = _sequence_finger_signature(live_sequence)
    live_pose_profile = _sequence_pose_profile(live_sequence)

    if len(close_candidates) < 2:
        word, dist, gesture = ranked_word_entries[0]
        _gesture_post_cache(gesture)
        cfg_dist = _config_distance(live_cfg, gesture["_finger_cfg"])
        inv = _inverted_finger_penalty(live_cfg, gesture["_finger_cfg"])
        pose_dist = _pose_profile_distance(live_pose_profile, gesture["_pose_profile"])
        adjusted = (
            float(dist)
            + cfg_dist * FINGER_RULE_PENALTY
            + inv
            + pose_dist * (FINE_TUNE_PROFILE_WEIGHT * 0.35)
        )
        return [(word, adjusted, gesture)] + list(ranked_word_entries[1:])

    rescored = []
    for word, dist, gesture in close_candidates:
        _gesture_post_cache(gesture)
        sample_cfg = gesture["_finger_cfg"]
        sample_signature = gesture["_finger_sig"]
        sample_pose_profile = gesture["_pose_profile"]

        signature_dist = _signature_distance(live_signature, sample_signature)
        pose_profile_dist = _pose_profile_distance(live_pose_profile, sample_pose_profile)
        config_dist = _config_distance(live_cfg, sample_cfg)
        inverted_penalty = _inverted_finger_penalty(live_cfg, sample_cfg)

        fine_tune_penalty = 0.0
        if dist <= best_dist + FINE_TUNE_CLOSE_DIST:
            fine_tune_penalty = pose_profile_dist * FINE_TUNE_PROFILE_WEIGHT
        else:
            fine_tune_penalty = pose_profile_dist * (FINE_TUNE_PROFILE_WEIGHT * 0.45)

        config_penalty = config_dist * (FINGER_RULE_PENALTY * 1.40)
        signature_penalty = signature_dist * FINGER_RULE_PENALTY

        final_score = (
            float(dist)
            + signature_penalty
            + config_penalty
            + fine_tune_penalty
            + inverted_penalty
        )
        rescored.append({
            "word": word,
            "dist": float(dist),
            "adjusted_dist": final_score,
            "gesture": gesture,
            "cfg": sample_cfg,
            "signature_dist": signature_dist,
            "pose_profile_dist": pose_profile_dist,
            "config_dist": config_dist,
            "inverted_penalty": inverted_penalty,
            "final_score": final_score,
        })

    rescored = _apply_thumb_confusable_boost(rescored, live_cfg)
    winner = rescored[0]
    original_best = next(item for item in rescored if item["word"] == best_word)

    reranked = [
        (item["word"], item["adjusted_dist"], item["gesture"])
        for item in rescored
    ]
    seen = {w for w, _, _ in reranked}
    for word, dist, gesture in ranked_word_entries:
        if word not in seen:
            reranked.append((word, dist, gesture))

    # بدّل الفائز إذا كان DTW يميل لمرشح معكوس الأصابع
    should_switch = winner["word"] != best_word and (
        original_best["config_dist"] - winner["config_dist"] >= CFG_SWITCH_MARGIN
        or original_best["signature_dist"] - winner["signature_dist"] >= CFG_SWITCH_MARGIN
        or original_best["pose_profile_dist"] - winner["pose_profile_dist"]
        >= FINE_TUNE_SWITCH_MARGIN
        or original_best["inverted_penalty"] - winner["inverted_penalty"] >= 0.18
        or frozenset({winner["word"], best_word}) in _THUMB_CONFUSABLE_PAIRS
    )
    if should_switch:
        return reranked

    if original_best["config_dist"] >= FINGER_RULE_STRICT_MISMATCH and len(rescored) > 1:
        rescored_by_cfg = sorted(
            rescored,
            key=lambda x: (
                x["inverted_penalty"],
                x["config_dist"],
                x["pose_profile_dist"],
            ),
        )
        better = rescored_by_cfg[0]
        if better["word"] != original_best["word"] and (
            original_best["config_dist"] - better["config_dist"] >= CFG_SWITCH_MARGIN
            or original_best["inverted_penalty"] > better["inverted_penalty"] + 0.12
        ):
            head = [(better["word"], better["adjusted_dist"], better["gesture"])]
            for word, dist, gesture in reranked:
                if word != better["word"]:
                    head.append((word, dist, gesture))
            return head

    return reranked


def _letter_ambiguity_should_reject(live_sequence, ranked):
    """
    رفض التخمين عند:
    - بصمة أصابع ضعيفة للمرشح الأول
    - Pose Profile بعيد
    - تعادل أصابع/وضع بين أفضل مرشحين
    - مرشح أول معكوس الأصابع بينما الثاني أوضح
    """
    if not ranked:
        return True

    live_cfg = _sequence_finger_config(live_sequence)
    live_pose = _sequence_pose_profile(live_sequence)
    best_word, best_dist, best_g = ranked[0]
    _gesture_post_cache(best_g)

    best_cfg_dist = _config_distance(live_cfg, best_g["_finger_cfg"])
    best_pose_dist = _pose_profile_distance(live_pose, best_g["_pose_profile"])
    best_inv = _inverted_finger_penalty(live_cfg, best_g["_finger_cfg"])

    if best_cfg_dist >= LETTER_FINGER_REJECT:
        return True
    if best_pose_dist >= LETTER_POSE_REJECT and best_cfg_dist >= 0.18:
        return True
    if best_inv >= INVERTED_BINARY_PENALTY * 0.55:
        return True

    if len(ranked) < 2:
        return False

    second_dist = ranked[1][1]
    if second_dist - best_dist > LETTER_AMBIGUITY_DTW_MARGIN:
        # فائز واضح بالمسافة المعدَّلة — لا نرفض إلا إذا بصمته معكوسة بقوة
        return False

    second_g = ranked[1][2]
    _gesture_post_cache(second_g)
    second_cfg_dist = _config_distance(live_cfg, second_g["_finger_cfg"])
    second_pose_dist = _pose_profile_distance(live_pose, second_g["_pose_profile"])
    second_inv = _inverted_finger_penalty(live_cfg, second_g["_finger_cfg"])

    if abs(best_cfg_dist - second_cfg_dist) < LETTER_FINGER_TIE:
        return True
    if abs(best_pose_dist - second_pose_dist) < LETTER_POSE_TIE and (
        abs(best_cfg_dist - second_cfg_dist) < LETTER_FINGER_TIE * 2.0
    ):
        return True
    if best_cfg_dist > second_cfg_dist + 0.07:
        return True
    if best_pose_dist > second_pose_dist + 0.08 and best_inv >= second_inv:
        return True
    if best_inv > second_inv + 0.16:
        return True
    return False



class GestureDatabase:
    def __init__(self, db_path):
        self.db_path = db_path
        self.gestures = []
        self.load()

    def load(self):
        if os.path.exists(self.db_path):
            try:
                with open(self.db_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    self.gestures = data.get("gestures", [])
            except (json.JSONDecodeError, OSError):
                self.gestures = []
        self._ensure_hands_metadata()

    def _ensure_hands_metadata(self):
        """يحفظ hands=1|2 لكل عينة — ويوحّد عدد الأيدي على مستوى الكلمة."""
        changed = False
        for g in self.gestures:
            computed = sequence_hand_count(g.get("sequence") or [])
            if g.get("hands") != computed and computed in (1, 2):
                g["hands"] = computed
                changed = True
            elif g.get("hands") not in (1, 2) and computed in (1, 2):
                g["hands"] = computed
                changed = True

        # توحيد: إذا أغلب عينات الكلمة بيدَين → كل عيناتها hands=2
        by_word = {}
        for g in self.gestures:
            by_word.setdefault(g.get("word"), []).append(g)
        for word, samples in by_word.items():
            counts = [gesture_hands(s) for s in samples]
            twos = sum(1 for c in counts if c == 2)
            ones = sum(1 for c in counts if c == 1)
            required = 2 if twos >= ones and twos > 0 else 1
            for s in samples:
                if s.get("hands") != required:
                    s["hands"] = required
                    changed = True
        if changed:
            self.save()

    def word_required_hands(self, word):
        samples = [g for g in self.gestures if g.get("word") == word]
        if not samples:
            return 0
        counts = [gesture_hands(s) for s in samples]
        twos = sum(1 for c in counts if c == 2)
        ones = sum(1 for c in counts if c == 1)
        return 2 if twos >= ones and twos > 0 else 1

    def save(self):
        folder = os.path.dirname(self.db_path)
        if folder:
            os.makedirs(folder, exist_ok=True)
        with open(self.db_path, "w", encoding="utf-8") as f:
            json.dump({"gestures": self.gestures}, f, ensure_ascii=False)

    def add_gesture(self, word, sequence, entry_id=None, near_face_override=None):
        normalized = trim_sequence_to_stroke(sequence, min_frames=8)
        if not normalized:
            return False

        resampled = resample_sequence(normalized, SEQUENCE_LENGTH)
        hands = sequence_hand_count(resampled)
        near_face_score = sequence_face_proximity(resampled)
        if near_face_override is True:
            near_face = True
        elif near_face_override is False:
            near_face = False
        else:
            near_face = near_face_score >= FACE_NEAR_MEAN_THRESHOLD

        # وحّد مع باقي عينات نفس الكلمة
        same = [g for g in self.gestures if g.get("word") == word]
        if same:
            existing = [gesture_hands(g) for g in same]
            twos = sum(1 for c in existing if c == 2)
            if twos >= len(existing) / 2:
                hands = 2
            elif hands == 2:
                # عينة جديدة بيدَين → حدّث الكلمة كلها لـ 2
                for g in same:
                    g["hands"] = 2
                hands = 2

        self.gestures = [
            g for g in self.gestures
            if not (entry_id and g.get("entry_id") == entry_id)
        ]
        self.gestures.append({
            "word": word,
            "sequence": resampled,
            "entry_id": entry_id,
            "hands": hands,
            "near_face": near_face,
            "near_face_score": round(near_face_score, 3),
        })
        self.save()
        return True

    def load_from_strapi_entries(self, entries):
        """تحميل الحركات المُحلَّلة من Strapi."""
        added = 0
        for item in entries:
            attrs = item.get("attributes") or item
            if not attrs.get("is_analyzed"):
                continue
            word = attrs.get("word")
            keypoints = attrs.get("extracted_keypoints")
            entry_id = item.get("documentId") or item.get("id")
            if not word or not keypoints:
                continue
            if self.add_gesture(word, keypoints, entry_id=str(entry_id)):
                added += 1
        self._ensure_hands_metadata()
        return added

    def rebuild_from_entries(self, entries):
        """إعادة بناء القاعدة بالكامل من Strapi."""
        self.gestures = []
        self.load_from_strapi_entries(entries)
        self.save()

    def match(self, live_sequence):
        """
        يقارن الحركة الحية مع كل العينات المدربة (كل فيديو)،
        يختار أعلى نسبة — ويرفض التخمين الضعيف حتى لا تطلع كلمة غلط.
        """
        live = trim_sequence_to_stroke(live_sequence, min_frames=6)
        live = resample_sequence(live, LIVE_SEQUENCE_LENGTH)

        if len(live) < max(5, LIVE_SEQUENCE_LENGTH // 2) or not self.gestures:
            return None, 0.0, None

        live_hands = sequence_hand_count(live)
        if live_hands == 0:
            return None, 0.0, None

        # لازم يكون في حركة حقيقية — مو وجه ثابت بدون إشارة
        energies = []
        for prev, curr in zip(live, live[1:]):
            energies.append(_motion_energy_between_frames(prev, curr))
        mean_energy = float(np.mean(energies)) if energies else 0.0
        if mean_energy < MIN_LIVE_MOTION_ENERGY and live_hands == 1:
            # الحروف الثابتة (مثل أ) طاقتها أقل — نسمح إذا اليد واضحة ومستقرة
            tip_activity = 0.0
            for frame in live[::2]:
                left, right, _, _ = _split_frame(frame)
                hand = left if _hand_active(left) else right
                if not _hand_active(hand):
                    continue
                coords = np.array(hand, dtype=np.float32).reshape(HAND_LANDMARKS, 3)
                tip_activity += float(np.linalg.norm(coords[8] - coords[0]))
            if tip_activity < 0.8:
                return None, 0.0, None

        live_face_prox = sequence_face_proximity(live)
        live_has_face = any(
            _face_rel_available(_split_frame(f)[3]) for f in live[::2]
        )

        # مرّ على كل العينات — أفضل مسافة لكل كلمة
        best_by_word = {}
        for gesture in self.gestures:
            word = gesture["word"]
            stored_hands = gesture_hands(gesture)
            if stored_hands != live_hands:
                continue

            # وزن جغرافي سريع (قرب الوجه) قبل/مع DTW — بدون إسقاط قاسٍ
            zone_penalty = 0.0
            tpl_near = gesture.get("near_face")
            if tpl_near is None:
                tpl_prox = sequence_face_proximity(gesture.get("sequence") or [])
                tpl_near = tpl_prox >= FACE_NEAR_MEAN_THRESHOLD

            if live_has_face:
                if tpl_near and live_face_prox < 0.12:
                    zone_penalty = FACE_ZONE_MISMATCH_PENALTY * 1.15
                elif (not tpl_near) and live_face_prox >= 0.75:
                    zone_penalty = FACE_ZONE_MISMATCH_PENALTY * 0.75

            template = gesture.get("_live_seq")
            if not template:
                template = resample_sequence(gesture["sequence"], LIVE_SEQUENCE_LENGTH)
                gesture["_live_seq"] = template
            dist = dtw_distance(live, template, fast=True, band=DTW_BAND_RADIUS) + zone_penalty
            if word not in best_by_word or dist < best_by_word[word][0]:
                best_by_word[word] = (dist, gesture)

        if not best_by_word:
            return None, 0.0, None

        ranked = sorted(
            [(word, data[0], data[1]) for word, data in best_by_word.items()],
            key=lambda x: x[1],
        )

        # 1) تنقيح أقرب المرشحين بمسافة الزوايا (مهم للحروف)
        ranked = _refine_top_with_angles(live, ranked, top_k=5)
        # 2) إعادة ترتيب بقواعد الأصابع (مفتوح/مغلق + اتجاه)
        ranked = _rerank_with_finger_rules(live, ranked)

        best_word, best_dist, _ = ranked[0]

        confidence = max(
            0.0,
            min(100.0, round((1.0 - best_dist / MATCH_THRESHOLD) * 100.0, 1)),
        )

        # رفض التخمين بين حروف متشابهة الأصابع
        if _letter_ambiguity_should_reject(live, ranked):
            return None, confidence, best_word

        accepted = confidence >= MIN_ACCEPT_CONFIDENCE and best_dist <= MATCH_THRESHOLD
        if (
            not accepted
            and confidence >= CLEAR_WINNER_CONFIDENCE
            and best_dist <= MATCH_THRESHOLD
            and len(ranked) >= 2
            and ranked[1][1] - best_dist >= CLEAR_WINNER_MARGIN
        ):
            accepted = True

        if not accepted:
            # نُرجع المرشح للواجهة كـ searching بدون فرض كلمة غلط
            return None, confidence, best_word

        return best_word, confidence, best_word

    def vocabulary(self):
        return sorted({g["word"] for g in self.gestures})

    def count(self):
        return len(self.gestures)

    def remove_by_entry_id(self, entry_id):
        if not entry_id:
            return 0
        entry_id = str(entry_id)
        before = len(self.gestures)
        self.gestures = [
            g for g in self.gestures if str(g.get("entry_id") or "") != entry_id
        ]
        if len(self.gestures) != before:
            self.save()
        return before - len(self.gestures)

    def remove_by_word(self, word):
        if not word:
            return 0
        word = str(word).strip()
        before = len(self.gestures)
        self.gestures = [g for g in self.gestures if g.get("word") != word]
        if len(self.gestures) != before:
            self.save()
        return before - len(self.gestures)
