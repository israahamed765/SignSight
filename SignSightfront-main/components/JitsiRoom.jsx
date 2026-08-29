"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { Camera, Hand, Mic, ShieldAlert, Users } from "lucide-react";

const JITSI_DOMAIN = "meet.jit.si";

function formatDisplayName(name, isTeacher) {
  const clean = String(name || "").trim() || (isTeacher ? "أستاذ" : "طالب");
  if (isTeacher) {
    return clean.startsWith("الأستاذ") ? clean : `الأستاذ ${clean}`;
  }
  return clean;
}

function isTeacherName(name) {
  return /أستاذ|Teacher/i.test(String(name || ""));
}

const IFRAME_ALLOW =
  "camera *; microphone *; display-capture *; autoplay *; clipboard-write *; speaker-selection *; fullscreen *";

const MEDIA_MESSAGES = {
  denied:
    "المتصفح مانع الكاميرا/الميكروفون — اضغطي القفل 🔒 بجانب العنوان واسمحي بهما ثم حدّثي الصفحة",
  missing: "ما في كاميرا أو ميكروفون متصلين بالجهاز",
  busy: "الكاميرا مشغولة من نافذة/تبويب آخر (طالب+أستاذ معاً على نفس الجهاز) — أغلقي النافذة الثانية ثم أعيدي المحاولة",
  unsupported: "المتصفح لا يدعم الكاميرا — استخدمي Chrome بدون وضع الجوال في أدوات المطوّر",
  other: "تعذر الوصول للكاميرا — أغلقي كل نوافذ الجلسة الأخرى وحدّثي الصفحة",
};

function classifyMediaError(err) {
  const name = String(err?.name || "");
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "denied";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "missing";
  }
  if (
    name === "NotReadableError" ||
    name === "TrackStartError" ||
    name === "AbortError"
  ) {
    return "busy";
  }
  return "other";
}

async function requestMediaAccess() {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return { ok: false, reason: "unsupported" };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: { facingMode: "user" },
    });
    // نترك المسارات لحظة قصيرة ثم نحرّرها حتى لا تبقى الكاميرا «محجوزة»
    // قبل ما Jitsi يطلبها (مهم على Windows مع نافذتين)
    await new Promise((r) => setTimeout(r, 150));
    stream.getTracks().forEach((t) => t.stop());
    await new Promise((r) => setTimeout(r, 200));
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: classifyMediaError(err) };
  }
}

function hardenJitsiIframe(iframe) {
  if (!iframe) return;
  iframe.setAttribute("allow", IFRAME_ALLOW);
  iframe.setAttribute("allowfullscreen", "true");
  iframe.setAttribute("referrerpolicy", "no-referrer-when-downgrade");
}

function readParticipants(api, localName) {
  const list = api.getParticipantsInfo?.() || [];
  const byId = new Map();

  for (const p of list) {
    const id = String(p.participantId || p.id || "");
    if (!id) continue;
    const name = String(p.displayName || p.formattedDisplayName || "").trim() || "مشارك";
    // استبعاد نفسك إن وُجدت في القائمة
    if (localName && name === localName) continue;
    byId.set(id, { id, name, isTeacher: isTeacherName(name) });
  }

  return Array.from(byId.values());
}

export default function JitsiRoom({
  roomCode,
  displayName,
  isTeacher = false,
  sessionTitle = "جلسة SignSight",
}) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const knownIdsRef = useRef(new Set());
  const [scriptReady, setScriptReady] = useState(
    () => typeof window !== "undefined" && Boolean(window.JitsiMeetExternalAPI)
  );
  const [raisedHands, setRaisedHands] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [booting, setBooting] = useState(true);
  const [joined, setJoined] = useState(false);
  const [mediaOk, setMediaOk] = useState(null);
  const [mediaReason, setMediaReason] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.JitsiMeetExternalAPI) return;

    const existing = document.querySelector('script[data-jitsi-external-api="1"]');
    if (existing) {
      existing.addEventListener("load", () => setScriptReady(true), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = `https://${JITSI_DOMAIN}/external_api.js`;
    script.async = true;
    script.dataset.jitsiExternalApi = "1";
    script.onload = () => setScriptReady(true);
    script.onerror = () => toast.error("تعذر تحميل غرفة الفيديو");
    document.body.appendChild(script);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await new Promise((r) => setTimeout(r, 300));
      if (cancelled) return;
      const result = await requestMediaAccess();
      if (cancelled) return;
      setMediaOk(result.ok);
      setMediaReason(result.reason || "");
      if (!result.ok) {
        toast.error(MEDIA_MESSAGES[result.reason] || MEDIA_MESSAGES.other);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!scriptReady || !containerRef.current || !roomCode || !window.JitsiMeetExternalAPI) {
      return undefined;
    }

    // انتظر نتيجة فحص الكاميرا حتى لا تُحجز قبل Jitsi
    if (mediaOk === null) {
      return undefined;
    }

    const joinName = formatDisplayName(displayName, isTeacher);
    const logoUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/signsight-brand.png`
        : "";

    setBooting(true);
    setJoined(false);
    knownIdsRef.current = new Set();

    const observer = new MutationObserver(() => {
      const frame = containerRef.current?.querySelector("iframe");
      if (frame) hardenJitsiIframe(frame);
    });
    observer.observe(containerRef.current, { childList: true, subtree: true });

    const api = new window.JitsiMeetExternalAPI(JITSI_DOMAIN, {
      roomName: roomCode,
      parentNode: containerRef.current,
      width: "100%",
      height: "100%",
      userInfo: {
        displayName: joinName,
      },
      configOverwrite: {
        // دخول مباشر بدون شاشة انتظار طويلة — يقلل دخول الطرفين لغرف «فارغة»
        prejoinPageEnabled: false,
        prejoinConfig: { enabled: false },
        startWithAudioMuted: false,
        startWithVideoMuted: false,
        disableDeepLinking: true,
        enableWelcomePage: false,
        enableClosePage: false,
        enableRaiseHand: true,
        disableModeratorIndicator: false,
        startSilent: false,
        // استقبال فيديو كل المشاركين دائماً (مهم للجوال)
        channelLastN: -1,
        enableLayerSuspension: false,
        notifications: {
          enabled: true,
          disabledNotifications: [],
        },
        constraints: {
          video: {
            height: { ideal: 720, max: 1080, min: 240 },
          },
        },
      },
      interfaceConfigOverwrite: {
        APP_NAME: "SignSight",
        NATIVE_APP_NAME: "SignSight",
        PROVIDER_NAME: "SignSight",
        DEFAULT_LOGO_URL: logoUrl,
        DEFAULT_WELCOME_PAGE_LOGO_URL: logoUrl,
        JITSI_WATERMARK_LINK: "",
        BRAND_WATERMARK_LINK: "",
        SHOW_JITSI_WATERMARK: false,
        SHOW_WATERMARK_FOR_GUESTS: false,
        SHOW_BRAND_WATERMARK: false,
        SHOW_POWERED_BY: false,
        SHOW_PROMOTIONAL_CLOSE_PAGE: false,
        SHOW_CHROME_EXTENSION_BANNER: false,
        MOBILE_APP_PROMO: false,
        HIDE_DEEP_LINKING_LOGO: true,
        HIDE_INVITE_MORE_HEADER: true,
        DISPLAY_WELCOME_PAGE_CONTENT: false,
        DISPLAY_WELCOME_FOOTER: false,
        DEFAULT_REMOTE_DISPLAY_NAME: "مشارك",
        TOOLBAR_BUTTONS: [
          "microphone",
          "camera",
          "desktop",
          "raisedhand",
          "chat",
          "participants-pane",
          "tileview",
          "settings",
          "videoquality",
          "fullscreen",
          "hangup",
        ],
      },
    });

    apiRef.current = api;
    hardenJitsiIframe(api.getIFrame?.());

    const readyTimer = window.setTimeout(() => setBooting(false), 800);

    const syncRaisedHand = (participantId, raisedHand) => {
      const list = api.getParticipantsInfo?.() || [];
      const participant = list.find((p) => p.participantId === participantId);
      const name = participant?.displayName || "مشارك";

      if (raisedHand) {
        setRaisedHands((prev) => {
          const next = prev.filter((item) => item.id !== participantId);
          return [...next, { id: participantId, name }];
        });
        toast(`${name} رفع يده ✋`, { duration: 3500 });
      } else {
        setRaisedHands((prev) => prev.filter((item) => item.id !== participantId));
      }
    };

    const refreshParticipants = ({ announceNew = false } = {}) => {
      const list = readParticipants(api, joinName);
      setParticipants(list);

      if (!announceNew) {
        knownIdsRef.current = new Set(list.map((p) => p.id));
        return;
      }

      for (const person of list) {
        if (knownIdsRef.current.has(person.id)) continue;
        knownIdsRef.current.add(person.id);
        if (person.isTeacher) {
          toast(`🎓 ${person.name} داخل الجلسة`, { duration: 4500, icon: "👀" });
        } else {
          toast.success(`👋 ${person.name} انضم للجلسة`, { duration: 4000 });
        }
      }

      // تنظيف من غادروا
      const currentIds = new Set(list.map((p) => p.id));
      for (const id of Array.from(knownIdsRef.current)) {
        if (!currentIds.has(id)) knownIdsRef.current.delete(id);
      }
    };

    api.addListener("videoConferenceJoined", () => {
      setBooting(false);
      setJoined(true);
      api.executeCommand("subject", `SignSight — ${sessionTitle}`);
      api.executeCommand("displayName", joinName);
      api.executeCommand("setTileView", true);

      // أولاً نسجّل الموجودين بدون إشعار مزعج، ثم نعلن عنهم مرة واحدة
      const alreadyHere = readParticipants(api, joinName);
      knownIdsRef.current = new Set(alreadyHere.map((p) => p.id));
      setParticipants(alreadyHere);

      if (alreadyHere.length === 0) {
        toast.success(
          isTeacher
            ? "أنتِ داخل الجلسة — بانتظار انضمام الطلاب"
            : "انضممتِ للجلسة — بانتظار ظهور الأستاذ",
          { duration: 3500 }
        );
      } else {
        const teachers = alreadyHere.filter((p) => p.isTeacher);
        const others = alreadyHere.filter((p) => !p.isTeacher);
        if (teachers.length) {
          toast(`🎓 ${teachers.map((t) => t.name).join("، ")} داخل الجلسة`, {
            duration: 5000,
          });
        }
        if (others.length) {
          toast.success(
            `👋 داخل الجلسة أيضاً: ${others.map((o) => o.name).join("، ")}`,
            { duration: 4500 }
          );
        }
      }

      // أحياناً قائمة المشاركين تتأخر على الجوال — نعيد الجلب بعد ثوانٍ
      window.setTimeout(() => refreshParticipants({ announceNew: true }), 1200);
      window.setTimeout(() => refreshParticipants({ announceNew: true }), 3000);
    });

    api.addListener("raiseHandUpdated", ({ id, raisedHand }) => {
      syncRaisedHand(id, raisedHand);
    });

    api.addListener("participantRaisedHand", (payload) => {
      const participantId =
        typeof payload === "string" ? payload : payload?.id || payload?.participantId;
      if (participantId) syncRaisedHand(participantId, true);
    });

    api.addListener("participantJoined", (participant) => {
      const id = String(participant?.id || participant?.participantId || "");
      const name = String(participant?.displayName || "").trim() || "مشارك";

      if (id && !knownIdsRef.current.has(id)) {
        knownIdsRef.current.add(id);
        if (isTeacherName(name)) {
          toast(`🎓 ${name} انضم للجلسة`, { duration: 4500 });
        } else {
          toast.success(`👋 ${name} انضم للجلسة`, { duration: 4000 });
        }
      }
      refreshParticipants({ announceNew: false });
      // تحديث بعد لحظة لأن الاسم أحياناً يصل فارغاً أولاً
      window.setTimeout(() => refreshParticipants({ announceNew: true }), 800);
    });

    api.addListener("participantLeft", (participant) => {
      const participantId = String(
        participant?.id || participant?.participantId || ""
      );
      const leftName = String(participant?.displayName || "").trim() || "مشارك";

      if (participantId) {
        knownIdsRef.current.delete(participantId);
        setRaisedHands((prev) => prev.filter((item) => item.id !== participantId));
      }
      toast(`${leftName} غادر الجلسة`, { duration: 2500, icon: "🚪" });
      refreshParticipants({ announceNew: false });
    });

    api.addListener("displayNameChange", () => {
      refreshParticipants({ announceNew: false });
    });

    api.addListener("videoConferenceLeft", () => {
      setJoined(false);
      setParticipants([]);
      knownIdsRef.current = new Set();
    });

    // تحديث دوري — أحداث الجوال قد تفوت أحياناً
    const poll = window.setInterval(() => {
      if (!apiRef.current) return;
      refreshParticipants({ announceNew: true });
    }, 2500);

    return () => {
      observer.disconnect();
      window.clearTimeout(readyTimer);
      window.clearInterval(poll);
      api.dispose();
      apiRef.current = null;
      setRaisedHands([]);
      setParticipants([]);
      knownIdsRef.current = new Set();
      setBooting(true);
      setJoined(false);
    };
    // participants متعمد تركه خارج التبعيات حتى لا يُعاد إنشاء الغرفة
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scriptReady, roomCode, displayName, isTeacher, sessionTitle, mediaOk]);

  const retryPermissions = async () => {
    const result = await requestMediaAccess();
    setMediaOk(result.ok);
    setMediaReason(result.reason || "");
    if (result.ok) {
      toast.success("تم تفعيل الكاميرا — أعيدي تحميل الصفحة إن بقي الفيديو أسود");
      // إعادة بناء الغرفة بعد نجاح الصلاحية
      if (apiRef.current) {
        try {
          apiRef.current.dispose();
        } catch {
          /* ignore */
        }
        apiRef.current = null;
      }
      setJoined(false);
      setBooting(true);
      // تبديل mediaOk يفعّل useEffect لإعادة إنشاء Jitsi
      setMediaOk(null);
      window.setTimeout(async () => {
        const again = await requestMediaAccess();
        setMediaOk(again.ok);
        setMediaReason(again.reason || "");
      }, 250);
    } else {
      toast.error(MEDIA_MESSAGES[result.reason] || MEDIA_MESSAGES.other);
    }
  };

  const teachersInRoom = participants.filter((p) => p.isTeacher);
  const studentsInRoom = participants.filter((p) => !p.isTeacher);
  const totalInRoom = participants.length + (joined ? 1 : 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2 text-sm font-bold text-primary">
        <span>
          {isTeacher ? (
            <>
              أنتِ داخل الجلسة كـ <span className="font-black">أستاذ</span>
            </>
          ) : (
            <>
              أنتِ داخل الجلسة كـ <span className="font-black">طالب</span>
            </>
          )}
        </span>
        {joined ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-black">
            <Users size={13} />
            الحاضرون: {totalInRoom}
          </span>
        ) : null}
      </div>

      {joined ? (
        <div className="rounded-xl border border-border bg-card px-4 py-3">
          <p className="mb-2 text-xs font-black text-muted-foreground">
            من داخل الجلسة الآن
          </p>

          <div className="mb-2">
            <p className="mb-1 text-[11px] font-bold text-muted-foreground">الأستاذ</p>
            <div className="flex flex-wrap gap-2">
              {isTeacher ? (
                <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-black text-primary">
                  أنتِ (الأستاذ)
                </span>
              ) : null}
              {teachersInRoom.map((p) => (
                <span
                  key={p.id}
                  className="rounded-full bg-primary/15 px-3 py-1 text-xs font-black text-primary"
                >
                  {p.name}
                </span>
              ))}
              {!isTeacher && teachersInRoom.length === 0 ? (
                <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-200">
                  بانتظار انضمام الأستاذ…
                </span>
              ) : null}
            </div>
          </div>

          <div>
            <p className="mb-1 text-[11px] font-bold text-muted-foreground">الطلاب</p>
            <div className="flex flex-wrap gap-2">
              {!isTeacher ? (
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-black">
                  أنتِ
                </span>
              ) : null}
              {studentsInRoom.map((p) => (
                <span
                  key={p.id}
                  className="rounded-full bg-muted px-3 py-1 text-xs font-bold"
                >
                  {p.name}
                </span>
              ))}
              {studentsInRoom.length === 0 && isTeacher ? (
                <span className="text-xs font-bold text-muted-foreground">
                  لا طلاب بعد — سيظهرون هنا فور دخولهم
                </span>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {mediaOk === false ? (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
          <p className="flex items-center gap-2 text-sm font-black text-amber-900 dark:text-amber-200">
            <ShieldAlert size={18} />
            {MEDIA_MESSAGES[mediaReason] || MEDIA_MESSAGES.other}
          </p>
          {mediaReason === "busy" ? (
            <ol className="mt-2 list-decimal space-y-1 pr-5 text-xs font-bold leading-relaxed text-amber-900/90 dark:text-amber-100/90">
              <li>الكاميرا الواحدة لا تعمل في نافذتين معاً على نفس الجهاز</li>
              <li>أغلقي أي تطبيق أو تبويب يستخدم الكاميرا</li>
              <li>للتجربة الكاملة: الطرف الثاني على جهاز أو جوال آخر</li>
            </ol>
          ) : (
            <ol className="mt-2 list-decimal space-y-1 pr-5 text-xs font-bold leading-relaxed text-amber-900/90 dark:text-amber-100/90">
              <li>اضغطي أيقونة القفل 🔒 بجانب عنوان الموقع</li>
              <li>اسمحي بالـ Camera والـ Microphone</li>
              <li>أعيدي تحميل الصفحة</li>
            </ol>
          )}
          <button
            type="button"
            onClick={retryPermissions}
            className="mt-3 inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-xs font-black text-white transition hover:bg-amber-700"
          >
            <Camera size={14} />
            <Mic size={14} />
            إعادة المحاولة
          </button>
        </div>
      ) : null}

      {!joined ? (
        <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          <span className="font-bold text-foreground">جاري الدخول للغرفة… </span>
          فعّلي الكاميرا والميكروفون إن ظهرت رسالة المتصفح. بعد الدخول سيظهر كل من
          ينضم هنا مباشرة.
        </div>
      ) : null}

      {raisedHands.length > 0 ? (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3">
          <p className="mb-2 flex items-center gap-2 text-sm font-black text-amber-800 dark:text-amber-300">
            <Hand size={16} />
            طلبات رفع اليد ({raisedHands.length})
          </p>
          <ul className="space-y-1 text-sm font-bold">
            {raisedHands.map((item) => (
              <li key={item.id} className="text-amber-900 dark:text-amber-200">
                ✋ {item.name}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="relative overflow-hidden rounded-2xl border border-border bg-black min-h-[70vh]">
        {booting ? (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center bg-black/70 px-3 py-2 text-xs text-white/90">
            جاري تجهيز الغرفة…
          </div>
        ) : null}

        <div ref={containerRef} className="h-[70vh] min-h-[480px] w-full" />
      </div>
    </div>
  );
}
