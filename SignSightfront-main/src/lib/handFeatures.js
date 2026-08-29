const FEATURE_SIZE = 63;
const INTER_HAND_FEATURE_SIZE = 4;
/** مسافات اليد↔الوجه: لكل يد [index→فم، إبهام→فم، معصم→أنف، قرب_الوجه] */
const FACE_REL_FEATURE_SIZE = 8;
const NEAR_FACE_THRESHOLD = 0.55;

/** نقاط MediaPipe Face Mesh */
export const FACE_MESH = {
  nose: 1,
  upperLip: 13,
  lowerLip: 14,
  mouthLeft: 61,
  mouthRight: 291,
  /** نقاط خفيفة للرسم فقط */
  drawPoints: [1, 33, 133, 362, 263, 61, 291, 13, 14, 78, 308],
};

const emptyHand = () => Array(FEATURE_SIZE).fill(0);
const emptyInterHand = () => Array(INTER_HAND_FEATURE_SIZE).fill(0);
const emptyFaceRel = () => Array(FACE_REL_FEATURE_SIZE).fill(0);

/** محاذاة المفاصل — نفس المنطق في sign_engine.py */
function rotateHandToCanonical(coords) {
  const ref = coords[9];
  const normXy = Math.hypot(ref[0], ref[1]);
  if (normXy < 1e-4) return coords;

  const angle = Math.atan2(ref[0], ref[1]);
  const c = Math.cos(-angle);
  const s = Math.sin(-angle);

  return coords.map(([x, y, z]) => [x * c - y * s, x * s + y * c, z]);
}

export function landmarksToFeatures(landmarkList) {
  if (!landmarkList?.length) return null;

  const coords = landmarkList.map((lm) => [lm.x, lm.y, lm.z ?? 0]);
  const wrist = coords[0];
  let normalized = coords.map((c) => [
    c[0] - wrist[0],
    c[1] - wrist[1],
    c[2] - wrist[2],
  ]);
  const scale =
    Math.hypot(normalized[9][0], normalized[9][1], normalized[9][2]) + 1e-6;
  normalized = normalized.map((c) => [c[0] / scale, c[1] / scale, c[2] / scale]);
  normalized = rotateHandToCanonical(normalized);

  return normalized.flatMap((c) => c);
}

function interHandFeatures(leftLandmarks, rightLandmarks) {
  if (!leftLandmarks?.length || !rightLandmarks?.length) return emptyInterHand();

  const leftWrist = leftLandmarks[0];
  const rightWrist = rightLandmarks[0];
  const leftScale = Math.hypot(
    (leftLandmarks[9]?.x ?? 0) - leftWrist.x,
    (leftLandmarks[9]?.y ?? 0) - leftWrist.y,
    (leftLandmarks[9]?.z ?? 0) - (leftWrist.z ?? 0)
  );
  const rightScale = Math.hypot(
    (rightLandmarks[9]?.x ?? 0) - rightWrist.x,
    (rightLandmarks[9]?.y ?? 0) - rightWrist.y,
    (rightLandmarks[9]?.z ?? 0) - (rightWrist.z ?? 0)
  );
  const scale = (leftScale + rightScale) / 2 + 1e-6;

  const dx = (leftWrist.x - rightWrist.x) / scale;
  const dy = (leftWrist.y - rightWrist.y) / scale;
  const dz = ((leftWrist.z ?? 0) - (rightWrist.z ?? 0)) / scale;
  const distance = Math.hypot(dx, dy, dz);
  return [dx, dy, dz, distance];
}

export function getMouthCenter(faceLandmarks) {
  if (!faceLandmarks?.length) return null;
  const upper = faceLandmarks[FACE_MESH.upperLip];
  const lower = faceLandmarks[FACE_MESH.lowerLip];
  const left = faceLandmarks[FACE_MESH.mouthLeft];
  const right = faceLandmarks[FACE_MESH.mouthRight];
  if (!upper || !lower) return null;
  const pts = [upper, lower, left, right].filter(Boolean);
  return {
    x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
    y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
    z: pts.reduce((s, p) => s + (p.z ?? 0), 0) / pts.length,
  };
}

export function getNoseTip(faceLandmarks) {
  if (!faceLandmarks?.length) return null;
  const nose = faceLandmarks[FACE_MESH.nose];
  if (!nose) return null;
  return { x: nose.x, y: nose.y, z: nose.z ?? 0 };
}

export function getFaceBounds(faceLandmarks) {
  if (!faceLandmarks?.length) return null;
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  for (const lm of faceLandmarks) {
    if (lm.x < minX) minX = lm.x;
    if (lm.y < minY) minY = lm.y;
    if (lm.x > maxX) maxX = lm.x;
    if (lm.y > maxY) maxY = lm.y;
  }
  const width = Math.max(maxX - minX, 1e-6);
  const height = Math.max(maxY - minY, 1e-6);
  return {
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    scale: Math.hypot(width, height),
  };
}

function handFaceRel(landmarks, mouth, nose, faceScale) {
  if (!landmarks?.length || !mouth || !nose || !faceScale) {
    return [0, 0, 0, 0];
  }

  const wrist = landmarks[0];
  const thumb = landmarks[4];
  const index = landmarks[8];
  const scale = faceScale + 1e-6;

  const indexMouth =
    Math.hypot(index.x - mouth.x, index.y - mouth.y) / scale;
  const thumbMouth =
    Math.hypot(thumb.x - mouth.x, thumb.y - mouth.y) / scale;
  const wristNose =
    Math.hypot(wrist.x - nose.x, wrist.y - nose.y) / scale;
  const nearFace =
    indexMouth < NEAR_FACE_THRESHOLD ||
    thumbMouth < NEAR_FACE_THRESHOLD ||
    wristNose < NEAR_FACE_THRESHOLD
      ? 1
      : 0;

  return [indexMouth, thumbMouth, wristNose, nearFace];
}

function faceRelFeatures(leftLandmarks, rightLandmarks, faceLandmarks) {
  if (!faceLandmarks?.length) return emptyFaceRel();

  const mouth = getMouthCenter(faceLandmarks);
  const nose = getNoseTip(faceLandmarks);
  const bounds = getFaceBounds(faceLandmarks);
  if (!mouth || !nose || !bounds) return emptyFaceRel();

  const left = handFaceRel(leftLandmarks, mouth, nose, bounds.scale);
  const right = handFaceRel(rightLandmarks, mouth, nose, bounds.scale);
  return [...left, ...right];
}

/**
 * متجه الإطار: 63 يسار + 63 يمين + 4 علاقة اليدين + 8 مسافة/قرب الوجه = 138
 * يبقى شكل اليد (126) معصم-معياري؛ ملامح الوجه إضافية متوافقة مع الإصدارات القديمة.
 */
export function extractHandsFeatures(
  multiHandLandmarks,
  multiHandedness = [],
  faceLandmarks = null
) {
  if (!multiHandLandmarks?.length) return null;

  let left = null;
  let right = null;
  let leftLandmarks = null;
  let rightLandmarks = null;

  multiHandLandmarks.forEach((landmarks, index) => {
    const feat = landmarksToFeatures(landmarks);
    if (!feat) return;
    const label = multiHandedness[index]?.label || "Right";
    if (label === "Left") {
      left = feat;
      leftLandmarks = landmarks;
    } else {
      right = feat;
      rightLandmarks = landmarks;
    }
  });

  if (!left && !right) return null;

  const face = faceRelFeatures(leftLandmarks, rightLandmarks, faceLandmarks);

  if (!left && right) {
    return [...emptyHand(), ...right, ...emptyInterHand(), ...face];
  }
  if (left && !right) {
    return [...left, ...emptyHand(), ...emptyInterHand(), ...face];
  }
  return [
    ...left,
    ...right,
    ...interHandFeatures(leftLandmarks, rightLandmarks),
    ...face,
  ];
}

export { FEATURE_SIZE, INTER_HAND_FEATURE_SIZE, FACE_REL_FEATURE_SIZE };
