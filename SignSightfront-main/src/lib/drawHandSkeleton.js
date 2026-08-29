const HAND_PALETTES = {
  right: {
    wrist: "#a855f7",
    finger: "#f97316",
    tip: "#ec4899",
    line: "rgba(168, 85, 247, 0.75)",
  },
  left: {
    wrist: "#06b6d4",
    finger: "#22c55e",
    tip: "#eab308",
    line: "rgba(6, 182, 212, 0.75)",
  },
};

const DEFAULT_PALETTE = HAND_PALETTES.right;

const TIP_INDICES = new Set([4, 8, 12, 16, 20]);

function toCanvasPoint(landmark, width, height, mirrored) {
  const x = (mirrored ? 1 - landmark.x : landmark.x) * width;
  const y = landmark.y * height;
  return { x, y };
}

function drawSphere(ctx, x, y, radius, fill, glow = false) {
  if (glow) {
    ctx.save();
    ctx.shadowColor = fill;
    ctx.shadowBlur = radius * 1.8;
  }

  const gradient = ctx.createRadialGradient(
    x - radius * 0.35,
    y - radius * 0.35,
    radius * 0.1,
    x,
    y,
    radius
  );
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.35, fill);
  gradient.addColorStop(1, fill);

  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = Math.max(1, radius * 0.18);
  ctx.stroke();

  if (glow) ctx.restore();
}

export function drawHandSkeleton(
  ctx,
  landmarks,
  connections,
  width,
  height,
  mirrored = true,
  palette = DEFAULT_PALETTE
) {
  if (!landmarks?.length) return;

  const points = landmarks.map((lm) => toCanvasPoint(lm, width, height, mirrored));
  const scale = Math.min(width, height);

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  (connections || []).forEach(([start, end]) => {
    const a = points[start];
    const b = points[end];
    if (!a || !b) return;

    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = Math.max(2, scale * 0.006);
    ctx.stroke();
  });

  points.forEach((point, index) => {
    const isWrist = index === 0;
    const isTip = TIP_INDICES.has(index);
    const radius = isWrist
      ? scale * 0.022
      : isTip
        ? scale * 0.016
        : scale * 0.011;
    const color = isWrist
      ? palette.wrist
      : isTip
        ? palette.tip
        : palette.finger;

    drawSphere(ctx, point.x, point.y, radius, color, isWrist || isTip);
  });

  ctx.restore();
}

export function getHandPalette(handednessLabel) {
  return handednessLabel === "Left" ? HAND_PALETTES.left : HAND_PALETTES.right;
}

/**
 * إطار خفيف حول الوجه + نقاط الشفاه/الأنف — لإظهار أن النظام يقرأ الوجه مع اليد.
 */
export function drawFaceOverlay(
  ctx,
  faceLandmarks,
  drawIndices,
  mouthCenter,
  bounds,
  width,
  height,
  mirrored = true
) {
  if (!faceLandmarks?.length || !bounds) return;

  const scale = Math.min(width, height);
  const padX = bounds.width * 0.08;
  const padY = bounds.height * 0.1;

  const x1 = (mirrored ? 1 - (bounds.maxX + padX) : bounds.minX - padX) * width;
  const x2 = (mirrored ? 1 - (bounds.minX - padX) : bounds.maxX + padX) * width;
  const y1 = (bounds.minY - padY) * height;
  const y2 = (bounds.maxY + padY) * height;
  const left = Math.min(x1, x2);
  const right = Math.max(x1, x2);
  const top = y1;
  const bottom = y2;
  const boxW = right - left;
  const boxH = bottom - top;

  ctx.save();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
  ctx.lineWidth = Math.max(1.5, scale * 0.0035);
  ctx.setLineDash([scale * 0.012, scale * 0.008]);
  ctx.strokeRect(left, top, boxW, boxH);
  ctx.setLineDash([]);

  // منطقة الشفاه — بيضاوي شفاف
  if (mouthCenter) {
    const mx = (mirrored ? 1 - mouthCenter.x : mouthCenter.x) * width;
    const my = mouthCenter.y * height;
    const rx = Math.max(boxW * 0.18, scale * 0.028);
    const ry = Math.max(boxH * 0.08, scale * 0.014);
    ctx.beginPath();
    ctx.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(244, 114, 182, 0.65)";
    ctx.lineWidth = Math.max(1.2, scale * 0.0028);
    ctx.stroke();
    ctx.fillStyle = "rgba(244, 114, 182, 0.12)";
    ctx.fill();
  }

  const points = Array.isArray(drawIndices) ? drawIndices : [];
  points.forEach((idx) => {
    const lm = faceLandmarks[idx];
    if (!lm) return;
    const { x, y } = toCanvasPoint(lm, width, height, mirrored);
    const isMouth = idx === 13 || idx === 14 || idx === 61 || idx === 291;
    const radius = isMouth ? scale * 0.0065 : scale * 0.0045;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = isMouth
      ? "rgba(244, 114, 182, 0.9)"
      : "rgba(125, 211, 252, 0.75)";
    ctx.fill();
  });

  ctx.restore();
}

export function getVideoElement(ref) {
  const node = ref?.current;
  if (!node) return null;
  if (node instanceof HTMLVideoElement) return node;
  return node.video || null;
}
