"use client";

const HANDS_CDN =
  "https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/hands.js";
const FACE_CDN =
  "https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4.1633559619/face_mesh.js";

const FALLBACK_HAND_CONNECTIONS = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [0, 17],
  [17, 18],
  [18, 19],
  [19, 20],
];

function pickCtor(mod, name) {
  if (!mod) return null;
  if (typeof mod[name] === "function") return mod[name];
  if (typeof mod.default === "function") return mod.default;
  if (mod.default && typeof mod.default[name] === "function") {
    return mod.default[name];
  }
  if (typeof window !== "undefined" && typeof window[name] === "function") {
    return window[name];
  }
  return null;
}

function pickConnections(mod, name) {
  return (
    mod?.[name] ||
    mod?.default?.[name] ||
    (typeof window !== "undefined" ? window[name] : null) ||
    null
  );
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (typeof document === "undefined") {
      reject(new Error("MediaPipe requires the browser"));
      return;
    }

    const existing = document.querySelector(`script[data-mp-src="${src}"]`);
    if (existing) {
      if (existing.dataset.mpReady === "1") {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error(`Failed to load ${src}`)),
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.dataset.mpSrc = src;
    script.onload = () => {
      script.dataset.mpReady = "1";
      resolve();
    };
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
}

export async function loadHandsSolution() {
  let Hands = null;
  let HAND_CONNECTIONS = null;

  try {
    const mod = await import("@mediapipe/hands");
    Hands = pickCtor(mod, "Hands");
    HAND_CONNECTIONS = pickConnections(mod, "HAND_CONNECTIONS");
  } catch {
    /* CDN fallback */
  }

  if (typeof Hands !== "function") {
    await loadScript(HANDS_CDN);
    Hands = typeof window.Hands === "function" ? window.Hands : null;
    HAND_CONNECTIONS = window.HAND_CONNECTIONS || HAND_CONNECTIONS;
  }

  if (typeof Hands !== "function") {
    throw new Error("Hands is not a constructor");
  }

  return {
    Hands,
    HAND_CONNECTIONS: HAND_CONNECTIONS || FALLBACK_HAND_CONNECTIONS,
  };
}

export async function loadFaceMeshSolution() {
  let FaceMesh = null;

  try {
    const mod = await import("@mediapipe/face_mesh");
    FaceMesh = pickCtor(mod, "FaceMesh");
  } catch {
    /* CDN fallback */
  }

  if (typeof FaceMesh !== "function") {
    await loadScript(FACE_CDN);
    FaceMesh = typeof window.FaceMesh === "function" ? window.FaceMesh : null;
  }

  if (typeof FaceMesh !== "function") {
    throw new Error("FaceMesh is not a constructor");
  }

  return { FaceMesh };
}
