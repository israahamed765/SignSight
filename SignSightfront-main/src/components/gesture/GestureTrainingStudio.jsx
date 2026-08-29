"use client";
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from "next/link";
import Webcam from 'react-webcam';
import { Upload, Video, ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import HandSkeletonOverlay from "@/components/HandSkeletonOverlay";
import { STRAPI_URL, FASTAPI_URL } from "@/lib/config";
import { getAuthHeaders } from "@/lib/authSession";

const RECORD_SECONDS = 5;
const VIDEOS_PER_WORD = 5;

/** موقع الإشارة بالنسبة للوجه — يُمرَّر للتدريب */
const SIGN_LOCATION = {
  AUTO: "auto",
  OPEN: "open_space",
  NEAR_FACE: "near_face",
};

/** كلمات/جذور غالباً تتطلّب اليد قرب الفم أو الوجه */
const MOUTH_NEAR_HINT_KEYS = [
  "فم",
  "أكل",
  "ياكل",
  "آكل",
  "شرب",
  "يشرب",
  "ماء",
  "أم",
  "امي",
  "أمي",
  "قبلة",
  "أسنان",
  "لسان",
  "صوت",
  "كلام",
  "يقول",
  "قول",
  "قهوة",
  "شاي",
  "طعام",
  "تفاحة",
  "تفاح",
  "خبز",
  "حلوي",
  "حليب",
  "إفطار",
  "غداء",
  "عشاء",
  "صيام",
  "رمضان",
  "وجه",
  "خد",
  "ذقن",
  "أنف",
  "عين",
];

function wordNeedsFaceVisible(word) {
  const w = String(word || "").trim().toLowerCase();
  if (!w) return false;
  return MOUTH_NEAR_HINT_KEYS.some((key) => w.includes(key.toLowerCase()));
}

function groupVideosByWord(videos) {
  const map = new Map();
  for (const video of videos) {
    const key = video.word?.trim();
    if (!key) continue;
    if (!map.has(key)) map.set(key, { word: key, videos: [] });
    map.get(key).videos.push(video);
  }
  return Array.from(map.values()).sort((a, b) =>
    a.word.localeCompare(b.word, "ar")
  );
}

export default function GestureTrainingStudio({ liveTranslateHref = "/teacher/live-translate" } = {}) {
  const [targetWord, setTargetWord] = useState('');
  const [status, setStatus] = useState('مستشعرات الكاميرا جاهزة لتسجيل الفيديو الحركي');
  const [isRecording, setIsRecording] = useState(false);
  const [progress, setProgress] = useState(0);
  const [canSave, setCanSave] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [videoBlob, setVideoBlob] = useState(null);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [videosList, setVideosList] = useState([]); // تبدأ مصفوفة فارغة لتُعبأ من الباك آند
  const [expandedWords, setExpandedWords] = useState({});
  const [sessionWord, setSessionWord] = useState("");
  const [localVideoCounts, setLocalVideoCounts] = useState({});
  const [deletingId, setDeletingId] = useState(null);
  const [signLocation, setSignLocation] = useState(SIGN_LOCATION.AUTO);

  const timerRef = useRef(null);
  const webcamRef = useRef(null);
  const previewVideoRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const fileInputRef = useRef(null);
  const reprocessBusyRef = useRef(false);

  const getWordVideoCount = (word) => {
    const w = word.trim();
    const fromServer = videosList.filter((v) => v.word?.trim() === w).length;
    const fromLocal = localVideoCounts[w] || 0;
    return Math.max(fromServer, fromLocal);
  };

  const groupedWords = groupVideosByWord(videosList);
  const activeWord = (sessionWord || targetWord).trim();
  const activeWordCount = activeWord ? getWordVideoCount(activeWord) : 0;
  const sessionComplete =
    activeWord.length > 0 && activeWordCount >= VIDEOS_PER_WORD;
  const nextVideoNumber = Math.min(activeWordCount + 1, VIDEOS_PER_WORD);
  const showFaceHint =
    signLocation === SIGN_LOCATION.NEAR_FACE ||
    (signLocation === SIGN_LOCATION.AUTO && wordNeedsFaceVisible(activeWord));

  const toggleWordExpanded = (word) => {
    setExpandedWords((prev) => ({ ...prev, [word]: !prev[word] }));
  };

  const startWordTraining = () => {
    const trimmed = targetWord.trim();
    if (!trimmed) {
      setStatus("⚠️ اكتبي اسم الكلمة أولاً ثم اضغطي «بدء تدريب الكلمة».");
      return;
    }
    const existing = getWordVideoCount(trimmed);
    if (existing >= VIDEOS_PER_WORD) {
      setStatus(
        `✅ «${trimmed}» لديها ${VIDEOS_PER_WORD} فيديوهات — اكتبي كلمة جديدة للتدريب.`
      );
      return;
    }
    setSessionWord(trimmed);
    setStatus(
      existing > 0
        ? `📹 تدريب «${trimmed}» — فيديو ${existing + 1} من ${VIDEOS_PER_WORD}`
        : `📹 ابدئي تدريب «${trimmed}» — سجّلي ${VIDEOS_PER_WORD} فيديوهات مختلفة (زوايا/سرعات)`
    );
  };

  const endWordTraining = () => {
    setSessionWord("");
    setVideoBlob(null);
    setUploadedFileName("");
    setCanSave(false);
    setProgress(0);
    setStatus("تم إيقاف جلسة التدريب — يمكنك اختيار كلمة أخرى.");
  };

  const discardRecording = () => {
    setVideoBlob(null);
    setUploadedFileName("");
    setCanSave(false);
    setProgress(0);
    const trimmed = (sessionWord || targetWord).trim();
    const count = getWordVideoCount(trimmed);
    setStatus(
      trimmed
        ? `📹 جاهز لتسجيل فيديو ${count + 1}/${VIDEOS_PER_WORD} لـ «${trimmed}»`
        : "📹 الكاميرا جاهزة — سجّلي فيديو جديد"
    );
  };

  const mapEntryToRow = useCallback((item) => {
    const attrs = item.attributes || item;
    let vName = "sign_video.webm";
    const video = attrs.video?.data || attrs.video;
    if (video) {
      const videoItem = Array.isArray(video) ? video[0] : video;
      vName = videoItem?.attributes?.name || videoItem?.name || vName;
    }
    return {
      id: item.documentId || item.id,
      word: attrs.word,
      videoName: vName,
      isSavedInBackend: true,
      isSignAnalyzed: attrs.is_analyzed || false,
      isFaceAnalyzed: attrs.is_analyzed || false,
      analysisError: attrs.analysis_error || null,
    };
  }, []);

  const reprocessPendingVideos = async () => {
    if (reprocessBusyRef.current) return null;
    reprocessBusyRef.current = true;
    try {
      const response = await fetch(
        `${STRAPI_URL}/api/saved-translations/reprocess-pending`,
        { method: "POST", headers: getAuthHeaders() }
      );
      if (!response.ok) return null;
      const json = await response.json();
      return json.data || null;
    } catch {
      return null;
    } finally {
      reprocessBusyRef.current = false;
    }
  };

  const syncAiAfterDelete = async ({ entryId, word, removeAllForWord = false }) => {
    try {
      if (removeAllForWord && word) {
        await fetch(`${FASTAPI_URL}/remove-word`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ word }),
        });
      } else if (entryId) {
        await fetch(`${FASTAPI_URL}/remove-gesture`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ entry_id: String(entryId), word }),
        });
      }
      // أعد تحميل القاموس من Strapi حتى يختفي المحذوف من شريط الترجمة
      await fetch(`${FASTAPI_URL}/reload-gestures`, { method: "POST" });
    } catch {
      /* Strapi أيضاً يُزامن مع FastAPI */
    }
  };

  const deleteVideo = async (video) => {
    if (!video?.id) return;

    const label = video.word?.trim() || "هذا الفيديو";
    if (!window.confirm(`حذف فيديو تدريب «${label}»؟\nسيتم إزالته من الذكاء الاصطناعي أيضاً.`)) {
      return;
    }

    if (!video.isSavedInBackend) {
      setVideosList((prev) => prev.filter((v) => v.id !== video.id));
      return;
    }

    setDeletingId(video.id);
    try {
      const response = await fetch(`${STRAPI_URL}/api/saved-translations/delete-sign`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ documentId: video.id }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err?.error?.message || `خطأ ${response.status}`);
      }

      setLocalVideoCounts((prev) => {
        const next = { ...prev };
        const w = label;
        if (next[w]) next[w] = Math.max(0, next[w] - 1);
        if (next[w] === 0) delete next[w];
        return next;
      });

      if (sessionWord === label) {
        setSessionWord("");
      }

      await fetchUploadedVideos();
      await syncAiAfterDelete({ entryId: video.id, word: label });
      setStatus(`🗑️ تم حذف فيديو «${label}» من السجل والترجمة المباشرة.`);
    } catch (error) {
      setStatus(`⚠️ تعذر الحذف: ${error.message || "خطأ غير معروف"}`);
    } finally {
      setDeletingId(null);
    }
  };

  const deleteWordGroup = async (word) => {
    const trimmed = word?.trim();
    if (!trimmed) return;

    if (
      !window.confirm(
        `حذف كل فيديوهات «${trimmed}» (${getWordVideoCount(trimmed)} فيديو)؟\nلن تُترجم هذه الحركة بعد الحذف.`
      )
    ) {
      return;
    }

    setDeletingId(`word:${trimmed}`);
    try {
      const response = await fetch(`${STRAPI_URL}/api/saved-translations/delete-word`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ word: trimmed }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err?.error?.message || `خطأ ${response.status}`);
      }

      setLocalVideoCounts((prev) => {
        const next = { ...prev };
        delete next[trimmed];
        return next;
      });

      if (sessionWord === trimmed || targetWord === trimmed) {
        setSessionWord("");
        setTargetWord("");
      }

      await fetchUploadedVideos();
      await syncAiAfterDelete({ word: trimmed, removeAllForWord: true });
      setStatus(`🗑️ تم حذف «${trimmed}» من السجل والترجمة المباشرة.`);
    } catch (error) {
      setStatus(`⚠️ تعذر حذف الكلمة: ${error.message || "خطأ غير معروف"}`);
    } finally {
      setDeletingId(null);
    }
  };

  // 1. جلب البيانات المخزنة فعلياً في Strapi عند تحميل أو تحديث الصفحة
  const fetchUploadedVideos = useCallback(async () => {
    try {
      const response = await fetch(`${STRAPI_URL}/api/saved-translations/list-all`, {
        headers: getAuthHeaders(),
      });
      if (response.ok) {
        const json = await response.json();
        if (json.data) {
          const formattedVideos = json.data.map(mapEntryToRow);
          setVideosList(formattedVideos);
          const counts = {};
          for (const v of formattedVideos) {
            const w = v.word?.trim();
            if (w) counts[w] = (counts[w] || 0) + 1;
          }
          setLocalVideoCounts((prev) => {
            const merged = { ...prev };
            for (const [w, c] of Object.entries(counts)) {
              merged[w] = Math.max(merged[w] || 0, c);
            }
            return merged;
          });
          return formattedVideos;
        }
      }

      // fallback للمسار القديم
      const fallback = await fetch(`${STRAPI_URL}/api/saved-translations?populate=*`, {
        headers: getAuthHeaders(),
      });
      if (fallback.ok) {
        const json = await fallback.json();
        if (json.data) {
          const formattedVideos = json.data.map(mapEntryToRow);
          setVideosList(formattedVideos);
          const counts = {};
          for (const v of formattedVideos) {
            const w = v.word?.trim();
            if (w) counts[w] = (counts[w] || 0) + 1;
          }
          setLocalVideoCounts((prev) => {
            const merged = { ...prev };
            for (const [w, c] of Object.entries(counts)) {
              merged[w] = Math.max(merged[w] || 0, c);
            }
            return merged;
          });
          return formattedVideos;
        }
      }
    } catch {
      console.log("⚠️ تعذر جلب السجل الحقيقي، سيتم الاعتماد على العرض المحلي.");
    }
    return null;
  }, [mapEntryToRow]);

  const syncPendingAnalysis = useCallback(async () => {
    const videos = await fetchUploadedVideos();
    const hasPending = (videos || []).some(
      (v) => v.isSavedInBackend && !v.isSignAnalyzed
    );
    if (!hasPending) return;

    setStatus("🔄 جاري إعادة تحليل الفيديوهات المعلّقة...");
    const result = await reprocessPendingVideos();
    await fetchUploadedVideos();

    if (result?.processed?.length) {
      setStatus(`✅ تم تحليل ${result.processed.length} فيديو بنجاح`);
    } else if (result?.failed?.length) {
      setStatus(
        `⚠️ فشل التحليل — تأكدي أن FastAPI يعمل (npm run dev) ثم اضغطي «إعادة المعالجة»`
      );
    }
  }, [fetchUploadedVideos]);

  useEffect(() => {
    void fetchUploadedVideos().then((videos) => {
      const pending = (videos || []).some((v) => v.isSavedInBackend && !v.isSignAnalyzed);
      if (pending) void syncPendingAnalysis();
    });
    const interval = setInterval(() => void fetchUploadedVideos(), 15000);
    return () => {
      clearInterval(interval);
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [fetchUploadedVideos, syncPendingAnalysis]);

  useEffect(() => {
    const video = previewVideoRef.current;
    if (!video || !videoBlob) return undefined;

    const url = URL.createObjectURL(videoBlob);
    video.src = url;
    video.load();
    video.play().catch(() => {});

    return () => URL.revokeObjectURL(url);
  }, [videoBlob]);

  const pollAnalysisStatus = async (word, maxAttempts = 30) => {
    for (let i = 0; i < maxAttempts; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      try {
        const response = await fetch(`${STRAPI_URL}/api/saved-translations/list-all`, {
        headers: getAuthHeaders(),
      });
        if (!response.ok) continue;
        const json = await response.json();
        const found = (json.data || []).find((item) => {
          const attrs = item.attributes || item;
          return attrs.word === word && attrs.is_analyzed;
        });
        if (found) {
          await fetchUploadedVideos();
          try {
            await fetch(`${FASTAPI_URL}/reload-gestures`, { method: "POST" });
          } catch {
            /* ignore */
          }
          setStatus(`🤖 تم تعليم الحركة "${word}" بنجاح! يمكنك تجربتها الآن من «الترجمة المباشرة» في لوحة الأستاذ.`);
          return;
        }
      } catch {
        /* retry */
      }
    }
    setStatus('⚠️ التحليل يستغرق وقتاً — تأكد من تشغيل FastAPI (main.py) ثم حدّث الصفحة.');
  };

  const startRecordingVideo = () => {
    const trimmed = (sessionWord || targetWord).trim();
    if (!trimmed) {
      setStatus('⚠️ فضلاً، اكتب اسم الحركة أولاً ثم اضغطي «بدء تدريب الكلمة».');
      return;
    }

    const count = getWordVideoCount(trimmed);
    if (count >= VIDEOS_PER_WORD) {
      setStatus(
        `✅ «${trimmed}» مكتملة (${VIDEOS_PER_WORD}/${VIDEOS_PER_WORD}) — ابدئي كلمة جديدة.`
      );
      return;
    }

    setSessionWord(trimmed);
    setTargetWord(trimmed);

    if (videoBlob) {
      setVideoBlob(null);
      setUploadedFileName("");
      setCanSave(false);
    }

    const stream = webcamRef.current?.video?.srcObject;
    if (!stream) {
      setStatus('⚠️ فشل الوصول إلى بث الكاميرا الحية.');
      return;
    }

    chunksRef.current = [];
    let options = { mimeType: 'video/webm;codecs=vp9' };
    if (!MediaRecorder.isTypeSupported(options.mimeType)) {
      options = { mimeType: 'video/webm' };
    }

    try {
      const mediaRecorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        setVideoBlob(blob);
        setCanSave(true);
        const n = getWordVideoCount(trimmed) + 1;
        setStatus(`✅ تم التقاط فيديو ${n}/${VIDEOS_PER_WORD} — اضغطي «رفع وحفظ» للمتابعة.`);
      };

      mediaRecorder.start();
      setIsRecording(true);
      setProgress(0);
      setCanSave(false);
      setStatus('🔴 جاري تسجيل فيديو الحركة الحية كاملاً الآن...');

      const startTime = Date.now();
      timerRef.current = setInterval(() => {
        const elapsed = (Date.now() - startTime) / 1000;
        const pct = Math.min(100, Math.round((elapsed / RECORD_SECONDS) * 100));
        setProgress(pct);

        if (elapsed >= RECORD_SECONDS) {
          if (timerRef.current) clearInterval(timerRef.current);
          if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
          }
          setIsRecording(false);
        }
      }, 100);

    } catch {
      setStatus('⚠️ المتصفح واجه مشكلة في تهيئة مسجل الفيديو.');
    }
  };

  const handleVideoFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const trimmed = (sessionWord || targetWord).trim();
    if (!trimmed) {
      setStatus('⚠️ اكتبي اسم الكلمة واضغطي «بدء تدريب الكلمة» قبل رفع الفيديو.');
      e.target.value = '';
      return;
    }

    if (!file.type.startsWith('video/')) {
      setStatus('⚠️ يرجى اختيار ملف فيديو صالح.');
      return;
    }

    setSessionWord(trimmed);
    setTargetWord(trimmed);
    setVideoBlob(file);
    setUploadedFileName(file.name);
    setCanSave(true);
    const n = getWordVideoCount(trimmed) + 1;
    setStatus(`✅ «${file.name}» — فيديو ${n}/${VIDEOS_PER_WORD} جاهز للرفع.`);
    e.target.value = '';
  };

  const handleUploadToStrapi = async () => {
    if (!videoBlob) return;
    const trimmed = (sessionWord || targetWord).trim();
    if (!trimmed) {
      setStatus('⚠️ فضلاً، اكتب اسم الحركة قبل الرفع.');
      return;
    }

    const countBefore = getWordVideoCount(trimmed);
    if (countBefore >= VIDEOS_PER_WORD) {
      setStatus(`✅ «${trimmed}» لديها ${VIDEOS_PER_WORD} فيديوهات بالفعل.`);
      return;
    }

    const fileName = uploadedFileName || `sign_${trimmed}_${countBefore + 1}.webm`;
    const tempId = Date.now();
    setIsSaving(true);
    setStatus('⚡ جاري رفع الملف وحفظ البيانات...');

    const temporaryRecord = {
      id: tempId,
      word: trimmed,
      videoName: fileName,
      isSavedInBackend: false,
      isSignAnalyzed: false,
      isFaceAnalyzed: false
    };
    setVideosList(prev => [temporaryRecord, ...prev]);

    const token = getAuthHeaders();
    const authHeaders = token.Authorization ? token : {};

    try {
      const formData = new FormData();
      formData.append('files', videoBlob, fileName);

      const uploadResponse = await fetch(`${STRAPI_URL}/api/upload`, {
        method: 'POST',
        headers: authHeaders,
        body: formData,
      });

      if (!uploadResponse.ok) {
        throw new Error('فشل رفع ملف الفيديو إلى السيرفر');
      }

      const uploadData = await uploadResponse.json();
      const videoId = uploadData[0]?.id;
      const videoUrl = uploadData[0]?.url;
      if (!videoId) throw new Error('لم يتم استلام معرف الفيديو من السيرفر');

      const response = await fetch(`${STRAPI_URL}/api/saved-translations/save-sign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({
          word: trimmed,
          videoId,
          videoUrl,
          details: {
            note: 'تم التسجيل عبر المتصفح',
            source: 'teacher_training',
            videoIndex: countBefore + 1,
            totalVideos: VIDEOS_PER_WORD,
            signLocation,
            nearFace:
              signLocation === SIGN_LOCATION.NEAR_FACE
                ? true
                : signLocation === SIGN_LOCATION.OPEN
                  ? false
                  : null,
          },
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        const msg = errData?.error?.message || `خطأ ${response.status}`;
        throw new Error(msg);
      }

      const saveResult = await response.json();
      const updatedList = await fetchUploadedVideos();
      const serverCount = (updatedList || []).filter(
        (v) => v.word?.trim() === trimmed
      ).length;
      const wordCount = Math.max(serverCount, countBefore + 1);

      setLocalVideoCounts((prev) => ({
        ...prev,
        [trimmed]: wordCount,
      }));

      if (saveResult.analysis?.ok) {
        try {
          await fetch(`${FASTAPI_URL}/reload-gestures`, { method: "POST" });
        } catch {
          /* الترجمة ستحدّث عند فتح الصفحة */
        }
        if (wordCount >= VIDEOS_PER_WORD) {
          setStatus(
            `🎉 اكتمل تدريب «${trimmed}» — جاهزة للترجمة المباشرة! اضغطي «جرّب الترجمة المباشرة».`
          );
          setSessionWord("");
          setTargetWord("");
        } else {
          setSessionWord(trimmed);
          setTargetWord(trimmed);
          setStatus(
            `✅ فيديو ${wordCount}/${VIDEOS_PER_WORD} لـ «${trimmed}» — سجّلي فيديو ${wordCount + 1} بزاوية أو سرعة مختلفة`
          );
        }
      } else {
        setSessionWord(trimmed);
        setTargetWord(trimmed);
        setStatus(
          `✅ تم حفظ فيديو ${wordCount}/${VIDEOS_PER_WORD} — التحليل جاري في الخلفية. يمكنك تسجيل فيديو ${Math.min(wordCount + 1, VIDEOS_PER_WORD)}/${VIDEOS_PER_WORD} الآن`
        );
        pollAnalysisStatus(trimmed);
        syncPendingAnalysis();
      }

      setCanSave(false);
      setVideoBlob(null);
      setUploadedFileName("");
      setProgress(0);
    } catch (error) {
      setVideosList(prev => prev.filter(v => v.id !== tempId));
      setStatus(`⚠️ ${error.message || 'حدث خطأ أثناء عملية الرفع.'}`);
    } finally {
      setIsSaving(false);
      setProgress(0);
    }
  };

  return (
    <div className="space-y-8" dir="rtl">
        
        <header className="bg-card p-8 rounded-3xl border border-border shadow-sm">
          <div className="flex items-center gap-3 mb-3">
             <div className="w-2 h-8 bg-primary rounded-full"></div>
             <span className="text-sm font-bold text-primary uppercase tracking-wider">وحدة المزامنة الذكية</span>
          </div>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-3xl font-extrabold text-foreground">تدريب القاموس — رفع فيديوهات الإشارات</h1>
              <p className="text-sm text-muted-foreground mt-2">
                بصفتك أستاذاً: سجّلي {VIDEOS_PER_WORD} فيديوهات لكل كلمة لتدريب الذكاء الاصطناعي. بعد التحليل تصبح الحركة جاهزة فوراً في الترجمة المباشرة للصم وغير الصم.
              </p>
            </div>
            <Link
              href={liveTranslateHref}
              className="inline-flex shrink-0 items-center justify-center rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-md hover:opacity-90"
            >
              جرّب الترجمة المباشرة
            </Link>
          </div>
        </header>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
          <div className="bg-card p-8 rounded-3xl border border-border shadow-sm space-y-6">
            <div>
              <label className="block text-sm font-bold text-foreground mb-2">اسم الكلمة / الحركة</label>
              <input
                type="text"
                value={targetWord}
                onChange={(e) => setTargetWord(e.target.value)}
                disabled={Boolean(sessionWord) && !sessionComplete}
                className="w-full rounded-2xl border border-border bg-input text-foreground px-5 py-4 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none disabled:opacity-60"
                placeholder='مثال: "مرحبا"'
              />

              <div className="mt-4 space-y-2">
                <label className="block text-sm font-bold text-foreground">
                  موقع اليد بالنسبة للوجه / الفم
                </label>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  اختاري إن كانت الحركة تُؤدَّى قرب الفم أو الوجه، أم في الفضاء المفتوح أمام الجسم. هذا يساعد الذكاء الاصطناعي على التمييز بين إشارات متشابهة بالأصابع مختلفة بالموقع.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setSignLocation(SIGN_LOCATION.AUTO)}
                    className={`rounded-xl px-3 py-2.5 text-xs font-bold border transition-all ${
                      signLocation === SIGN_LOCATION.AUTO
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted/40 text-foreground border-border hover:bg-muted"
                    }`}
                  >
                    تلقائي من التحليل
                  </button>
                  <button
                    type="button"
                    onClick={() => setSignLocation(SIGN_LOCATION.NEAR_FACE)}
                    className={`rounded-xl px-3 py-2.5 text-xs font-bold border transition-all ${
                      signLocation === SIGN_LOCATION.NEAR_FACE
                        ? "bg-sky-600 text-white border-sky-600"
                        : "bg-muted/40 text-foreground border-border hover:bg-muted"
                    }`}
                  >
                    قرب الوجه / الفم
                  </button>
                  <button
                    type="button"
                    onClick={() => setSignLocation(SIGN_LOCATION.OPEN)}
                    className={`rounded-xl px-3 py-2.5 text-xs font-bold border transition-all ${
                      signLocation === SIGN_LOCATION.OPEN
                        ? "bg-amber-600 text-white border-amber-600"
                        : "bg-muted/40 text-foreground border-border hover:bg-muted"
                    }`}
                  >
                    فضاء مفتوح (صدر/أمام الجسم)
                  </button>
                </div>
              </div>

              {activeWord && (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
                    <span>تقدّم تدريب «{activeWord}»</span>
                    <span className={sessionComplete ? "text-emerald-600" : "text-primary"}>
                      {activeWordCount}/{VIDEOS_PER_WORD} فيديو
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    {Array.from({ length: VIDEOS_PER_WORD }).map((_, i) => (
                      <div
                        key={i}
                        className={`h-2 flex-1 rounded-full transition-all ${
                          i < activeWordCount
                            ? "bg-emerald-500"
                            : i === activeWordCount && sessionWord
                              ? "bg-primary animate-pulse"
                              : "bg-muted"
                        }`}
                      />
                    ))}
                  </div>
                  {sessionWord && !sessionComplete && (
                    <p className="text-xs text-primary font-semibold">
                      📹 التالي: فيديو {nextVideoNumber} — غيّري الزاوية أو السرعة قليلاً
                    </p>
                  )}
                  {showFaceHint && (
                    <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2.5 text-xs font-semibold text-sky-800 dark:text-sky-200 leading-relaxed">
                      💡 هذه الإشارة غالباً قرب الفم — أظهري وجهك بوضوح أثناء التسجيل حتى يستخرج السيرفر ملامح الوجه واليد معاً بدقة.
                    </div>
                  )}
                </div>
              )}
              <div className="flex gap-2 mt-3">
                <button
                  type="button"
                  onClick={startWordTraining}
                  disabled={isSaving || sessionComplete}
                  className="flex-1 py-3 rounded-xl font-bold bg-primary hover:opacity-90 text-primary-foreground transition-all disabled:opacity-50"
                >
                  {sessionWord ? `متابعة تدريب «${sessionWord}»` : "بدء تدريب الكلمة (5 فيديوهات)"}
                </button>
                {sessionWord && (
                  <button
                    type="button"
                    onClick={endWordTraining}
                    disabled={isSaving}
                    className="px-4 py-3 rounded-xl font-bold border border-border text-muted-foreground hover:bg-muted transition-all"
                  >
                    إيقاف
                  </button>
                )}
              </div>
            </div>
            
            <div className="rounded-2xl border-2 border-dashed border-border bg-muted/30 p-5 text-center space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*"
                onChange={handleVideoFileSelect}
                className="hidden"
              />
              <Video className="size-10 text-primary mx-auto" />
              <p className="text-sm font-bold text-foreground">رفع فيديو من الجهاز</p>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isSaving}
                className="w-full py-3 rounded-xl font-bold bg-primary hover:opacity-90 text-primary-foreground flex items-center justify-center gap-2 transition-all"
              >
                <Upload size={18} />
                اختر ملف فيديو
              </button>
              {uploadedFileName && (
                <p className="text-xs font-semibold text-primary truncate">{uploadedFileName}</p>
              )}
            </div>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-border" />
              <span className="px-3 text-xs font-bold text-muted-foreground">أو</span>
              <div className="flex-grow border-t border-border" />
            </div>

            <button
              onClick={startRecordingVideo}
              disabled={isRecording || isSaving}
              className={`w-full py-4 rounded-2xl font-bold transition-all ${
                isRecording
                  ? "bg-muted text-muted-foreground"
                  : "bg-secondary text-secondary-foreground hover:opacity-90 shadow-md"
              }`}
            >
              {isRecording ? "جاري التسجيل..." : sessionWord ? `تسجيل فيديو ${nextVideoNumber}/${VIDEOS_PER_WORD}` : "تسجيل بالكاميرا (5 ثوانٍ)"}
            </button>

            <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
               <div className="bg-primary h-full transition-all duration-300" style={{ width: `${progress}%` }}></div>
            </div>

            <button
              onClick={handleUploadToStrapi}
              disabled={!canSave || isSaving}
              className={`w-full py-4 rounded-2xl font-bold transition-all ${
                !canSave || isSaving
                  ? "bg-muted text-muted-foreground"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/20"
              }`}
            >
              {isSaving ? "جاري الرفع..." : sessionWord ? `رفع فيديو ${nextVideoNumber}/${VIDEOS_PER_WORD}` : "🚀 رفع وحفظ البيانات للتحليل"}
            </button>

            {videoBlob && !isSaving && (
              <button
                type="button"
                onClick={discardRecording}
                className="w-full py-3 rounded-xl font-bold border border-border text-muted-foreground hover:bg-muted transition-all"
              >
                ↩ إعادة التسجيل (تجاهل هذا الفيديو)
              </button>
            )}
            
            <p className="text-center text-xs font-semibold text-muted-foreground p-3 bg-muted/30 rounded-xl border border-border">{status}</p>
          </div>

          <div className="bg-input rounded-3xl p-3 shadow-xl border border-border overflow-hidden min-h-[350px] relative">
            {/* الكاميرا تبقى شغّالة دائماً حتى لا تتعطل عند تسجيل الفيديو التالي */}
            <Webcam
              ref={webcamRef}
              className={`w-full h-full min-h-[320px] rounded-2xl object-cover ${videoBlob ? "hidden" : ""}`}
              mirrored
              audio={false}
            />
            {videoBlob ? (
              <>
                <video
                  ref={previewVideoRef}
                  className="w-full h-full min-h-[320px] rounded-2xl object-cover -scale-x-100"
                  playsInline
                  muted
                  loop
                  onVolumeChange={(e) => {
                    e.currentTarget.muted = true;
                    e.currentTarget.volume = 0;
                  }}
                />
                <HandSkeletonOverlay videoRef={previewVideoRef} active mirrored />
              </>
            ) : (
              <HandSkeletonOverlay videoRef={webcamRef} active mirrored />
            )}
            <div className="absolute top-4 right-4 rounded-full bg-background/60 backdrop-blur-sm px-3 py-1 text-[10px] font-bold text-primary border border-primary/30">
              ● تتبّع اليدين + الوجه/الفم
            </div>
            {showFaceHint && (
              <div className="absolute top-14 left-4 right-4 rounded-xl bg-background/75 backdrop-blur-sm px-3 py-2 text-[11px] font-semibold text-foreground border border-sky-500/25 text-center leading-snug z-10">
                أبقِ الوجه والشفتين ظاهرين في الإطار — النظام يقرأ قرب اليد من الفم
              </div>
            )}
          </div>
        </div>

        <section className="bg-card rounded-3xl border border-border shadow-sm overflow-hidden">
          <div className="p-6 border-b border-border bg-muted/30 flex flex-wrap justify-between items-center gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-foreground">سجل الكلمات المُدرَّبة</h2>
              <p className="text-xs font-medium text-muted-foreground mt-1">
                كل كلمة تظهر مرة واحدة — مع عدد الفيديوهات التي تعلّم منها الذكاء الاصطناعي
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 bg-primary/10 text-primary font-bold text-xs rounded-full border border-primary/20">
                {groupedWords.length} كلمة
              </span>
              <span className="px-3 py-1 bg-muted text-muted-foreground font-bold text-xs rounded-full border border-border">
                {videosList.length} فيديو
              </span>
              <button
                onClick={syncPendingAnalysis}
                className="px-4 py-1.5 text-xs font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 rounded-full hover:bg-amber-500/15 transition-all"
              >
                🔄 إعادة معالجة المعلّقة
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-muted/40 text-muted-foreground text-xs font-bold uppercase border-b border-border">
                  <th className="p-4 w-10"></th>
                  <th className="p-4">اسم الكلمة</th>
                  <th className="p-4 text-center">عدد الفيديوهات</th>
                  <th className="p-4 text-center">حالة التعلّم</th>
                  <th className="p-4 text-center">تحليل الإشارة</th>
                  <th className="p-4 text-center w-28">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm font-medium text-foreground">
                {groupedWords.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-8 text-center text-muted-foreground italic">
                      لا توجد كلمات مُدرَّبة بعد. اكتبي كلمة وسجّلي {VIDEOS_PER_WORD} فيديوهات!
                    </td>
                  </tr>
                ) : (
                  groupedWords.map((group) => {
                    const total = group.videos.length;
                    const analyzed = group.videos.filter((v) => v.isSignAnalyzed).length;
                    const allSaved = group.videos.every((v) => v.isSavedInBackend);
                    const allAnalyzed = analyzed === total && total > 0;
                    const trainingComplete = total >= VIDEOS_PER_WORD;
                    const isExpanded = expandedWords[group.word];

                    return (
                      <React.Fragment key={group.word}>
                        <tr className="hover:bg-muted/30 transition-colors">
                          <td className="p-4">
                            <button
                              type="button"
                              onClick={() => toggleWordExpanded(group.word)}
                              className="p-1 rounded-lg hover:bg-muted text-muted-foreground"
                              aria-label={isExpanded ? "إخفاء الفيديوهات" : "عرض الفيديوهات"}
                            >
                              {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                            </button>
                          </td>
                          <td className="p-4 font-bold text-foreground">{group.word}</td>
                          <td className="p-4 text-center">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 text-xs font-bold rounded-full border ${
                                trainingComplete
                                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                  : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30"
                              }`}
                            >
                              {total}/{VIDEOS_PER_WORD} فيديو
                            </span>
                          </td>
                          <td className="p-4 text-center">
                            {trainingComplete && allAnalyzed ? (
                              <span className="inline-flex items-center px-2.5 py-1 text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 rounded-full">
                                ✅ جاهزة للترجمة
                              </span>
                            ) : trainingComplete ? (
                              <span className="inline-flex items-center px-2.5 py-1 text-xs font-bold bg-primary/10 text-primary border border-primary/20 rounded-full animate-pulse">
                                🔄 جاري التحليل...
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-1 text-xs font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 rounded-full">
                                ⏳ {VIDEOS_PER_WORD - total} فيديو متبقّي
                              </span>
                            )}
                          </td>
                          <td className="p-4 text-center">
                            {allAnalyzed ? (
                              <span className="inline-flex items-center px-2.5 py-1 text-xs font-bold bg-primary/10 text-primary border border-primary/20 rounded-full">
                                🧠 {analyzed}/{total} مُحلَّل
                              </span>
                            ) : allSaved ? (
                              <span className="inline-flex items-center px-2.5 py-1 text-xs font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 rounded-full">
                                🔄 {analyzed}/{total} مُحلَّل
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">جاري الحفظ...</span>
                            )}
                          </td>
                          <td className="p-4 text-center">
                            <button
                              type="button"
                              onClick={() => deleteWordGroup(group.word)}
                              disabled={deletingId === `word:${group.word}`}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-full border border-rose-500/30 text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/15 disabled:opacity-50"
                              title={`حذف كل فيديوهات ${group.word}`}
                            >
                              <Trash2 size={14} />
                              حذف الكلمة
                            </button>
                          </td>
                        </tr>
                        {isExpanded &&
                          group.videos.map((video, idx) => (
                            <tr
                              key={video.id}
                              className="bg-muted/20 text-xs text-muted-foreground"
                            >
                              <td className="p-3"></td>
                              <td className="p-3 pr-8" colSpan={2}>
                                <span className="font-mono">فيديو {idx + 1}: {video.videoName}</span>
                              </td>
                              <td className="p-3 text-center">
                                {video.isSavedInBackend ? (
                                  <span className="text-emerald-600 font-bold">محفوظ</span>
                                ) : (
                                  <span className="text-amber-600 font-bold">جاري...</span>
                                )}
                              </td>
                              <td className="p-3 text-center">
                                {video.isSignAnalyzed ? (
                                  <span className="text-primary font-bold">✓ مُحلَّل</span>
                                ) : (
                                  <span className="text-amber-600 font-bold">بانتظار</span>
                                )}
                              </td>
                              <td className="p-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => deleteVideo(video)}
                                  disabled={deletingId === video.id}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 disabled:opacity-50"
                                  title="حذف هذا الفيديو"
                                >
                                  <Trash2 size={13} />
                                  حذف
                                </button>
                              </td>
                            </tr>
                          ))}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

    </div>
  );
}