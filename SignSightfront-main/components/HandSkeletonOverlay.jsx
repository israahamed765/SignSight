"use client";

import { useEffect, useRef, useState } from "react";
import {
  drawHandSkeleton,
  drawFaceOverlay,
  getHandPalette,
  getVideoElement,
} from "@/lib/drawHandSkeleton";
import {
  extractHandsFeatures,
  getMouthCenter,
  getFaceBounds,
  FACE_MESH,
} from "@/lib/handFeatures";
import { loadHandsSolution, loadFaceMeshSolution } from "@/lib/loadMediapipe";

/**
 * Hands أولاً (إلزامي) ثم Face Mesh اختيارياً.
 * لا نمنع اليد إذا فشل تحميل الوجه — هذا كان سبب اختفاء النقاط.
 */
export default function HandSkeletonOverlay({
  videoRef,
  active = true,
  mirrored = true,
  maxHands = 2,
  className = "",
  onFeatures,
  onReady,
}) {
  const canvasRef = useRef(null);
  const handsRef = useRef(null);
  const faceMeshRef = useRef(null);
  const latestFaceRef = useRef(null);
  const rafRef = useRef(null);
  const busyRef = useRef(false);
  const onFeaturesRef = useRef(onFeatures);
  const onReadyRef = useRef(onReady);
  const [ready, setReady] = useState(false);
  const [faceReady, setFaceReady] = useState(false);
  const [trackHint, setTrackHint] = useState("جاري تهيئة MediaPipe…");

  useEffect(() => {
    onFeaturesRef.current = onFeatures;
  }, [onFeatures]);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    if (!active) return undefined;

    let cancelled = false;

    async function initTrackers() {
      setTrackHint("جاري تهيئة تتبّع اليد…");

      const { Hands, HAND_CONNECTIONS } = await loadHandsSolution();
      if (cancelled) return;

      const hands = new Hands({
        locateFile: (file) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/${file}`,
      });

      // عتبات أخف للإضاءة المنخفضة
      hands.setOptions({
        maxNumHands: maxHands,
        modelComplexity: 1,
        minDetectionConfidence: 0.35,
        minTrackingConfidence: 0.35,
      });

      hands.onResults((results) => {
        const faceLandmarks = latestFaceRef.current;
        const feats = extractHandsFeatures(
          results.multiHandLandmarks,
          results.multiHandedness,
          faceLandmarks
        );
        onFeaturesRef.current?.(feats);

        const handCount = results.multiHandLandmarks?.length || 0;
        const hasFace = Boolean(faceLandmarks?.length);
        if (handCount > 0) {
          setTrackHint(
            hasFace
              ? `✓ يد (${handCount}) + وجه`
              : `✓ يد (${handCount}) — الوجه غير مرصود`
          );
        } else {
          setTrackHint(
            hasFace
              ? "وجه مرصود — ارفعي اليد أوضح داخل الكادر / حسّني الإضاءة"
              : "لم يُرصد يد — قرّبي الكاميرا وحسّني الإضاءة"
          );
        }

        const video = getVideoElement(videoRef);
        const canvasEl = canvasRef.current;
        if (!video || !canvasEl) return;

        const width = video.videoWidth || video.clientWidth;
        const height = video.videoHeight || video.clientHeight;
        if (!width || !height) return;

        if (canvasEl.width !== width) canvasEl.width = width;
        if (canvasEl.height !== height) canvasEl.height = height;

        const ctx = canvasEl.getContext("2d");
        if (!ctx) return;

        ctx.clearRect(0, 0, width, height);

        if (faceLandmarks?.length) {
          drawFaceOverlay(
            ctx,
            faceLandmarks,
            FACE_MESH.drawPoints,
            getMouthCenter(faceLandmarks),
            getFaceBounds(faceLandmarks),
            width,
            height,
            mirrored
          );
        }

        const allHands = results.multiHandLandmarks || [];
        const handedness = results.multiHandedness || [];

        allHands.forEach((landmarks, index) => {
          const label =
            handedness[index]?.label || (index === 0 ? "Right" : "Left");
          drawHandSkeleton(
            ctx,
            landmarks,
            HAND_CONNECTIONS,
            width,
            height,
            mirrored,
            getHandPalette(label)
          );
        });
      });

      await hands.initialize();
      if (cancelled) {
        hands.close();
        return;
      }

      handsRef.current = { hands, connections: HAND_CONNECTIONS };
      setReady(true);
      setTrackHint("الكاميرا جاهزة — ارفعي اليد داخل الكادر");
      onReadyRef.current?.();

      // Face Mesh اختياري — لا يوقف اليد عند الفشل
      try {
        const { FaceMesh } = await loadFaceMeshSolution();
        if (cancelled) return;

        const faceMesh = new FaceMesh({
          locateFile: (file) =>
            `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4.1633559619/${file}`,
        });
        faceMesh.setOptions({
          maxNumFaces: 1,
          refineLandmarks: false,
          minDetectionConfidence: 0.4,
          minTrackingConfidence: 0.4,
        });
        faceMesh.onResults((results) => {
          latestFaceRef.current = results.multiFaceLandmarks?.[0] || null;
        });

        await faceMesh.initialize();
        if (cancelled) {
          faceMesh.close();
          return;
        }
        faceMeshRef.current = faceMesh;
        setFaceReady(true);
      } catch (err) {
        console.warn("[SignSight] Face Mesh unavailable — hands only:", err);
        faceMeshRef.current = null;
        setFaceReady(false);
      }
    }

    initTrackers().catch((err) => {
      console.error("[SignSight] MediaPipe Hands failed:", err);
      setReady(false);
      setTrackHint("فشل تحميل MediaPipe — تحققي من الإنترنت (CDN)");
    });

    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      handsRef.current?.hands?.close();
      handsRef.current = null;
      faceMeshRef.current?.close?.();
      faceMeshRef.current = null;
      latestFaceRef.current = null;
      setReady(false);
      setFaceReady(false);
    };
  }, [active, mirrored, maxHands, videoRef]);

  useEffect(() => {
    if (!active || !ready) return undefined;

    let running = true;
    let faceEvery = 0;

    const tick = async () => {
      if (!running) return;

      const video = getVideoElement(videoRef);
      const hands = handsRef.current?.hands;
      const faceMesh = faceMeshRef.current;

      if (video && hands && video.readyState >= 2 && !busyRef.current) {
        busyRef.current = true;
        try {
          // اليد كل إطار؛ الوجه كل إطارين لتخفيف الحمل
          faceEvery += 1;
          if (faceMesh && faceEvery % 2 === 0) {
            await faceMesh.send({ image: video });
          }
          await hands.send({ image: video });
        } catch {
          /* frame skipped — لا نكدّس الاستدعاءات */
        } finally {
          busyRef.current = false;
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      running = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [active, ready, videoRef]);

  if (!active) return null;

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`absolute inset-0 h-full w-full pointer-events-none object-cover ${className}`}
      />
      <div className="absolute bottom-3 left-3 right-3 flex flex-wrap gap-2 pointer-events-none z-10">
        <span className="rounded-full bg-background/75 backdrop-blur-sm px-3 py-1 text-[10px] font-bold border border-border text-foreground">
          {trackHint}
        </span>
        {ready && (
          <span className="rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 text-[10px] font-bold border border-emerald-500/30">
            Hands ✓
          </span>
        )}
        {faceReady ? (
          <span className="rounded-full bg-sky-500/15 text-sky-800 dark:text-sky-300 px-2.5 py-1 text-[10px] font-bold border border-sky-500/30">
            Face ✓
          </span>
        ) : ready ? (
          <span className="rounded-full bg-muted/80 text-muted-foreground px-2.5 py-1 text-[10px] font-bold border border-border">
            Face …
          </span>
        ) : null}
      </div>
    </>
  );
}
