"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast, Toaster } from "react-hot-toast";
import {
  BookOpen,
  CalendarDays,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  Plus,
  Search,
  Sparkles,
  Tag,
  Upload,
  Users,
  Video,
  X,
} from "lucide-react";
import AppImage from "@/components/AppImage";
import TeacherShell from "../_components/TeacherShell";
import {
  LevelBadge,
  TeacherFooter,
  TeacherInput,
  TeacherPageHeader,
  TeacherSelect,
  TeacherTextarea,
  teacherBtnOutline,
  teacherBtnPrimary,
} from "../_components/teacherUi";
import { createTeacherLesson, fetchLessonViews, fetchTeacherLessons } from "@/lib/classroomApi";
import { mediaUrl } from "@/lib/config";
import { deferEffectWork } from "@/src/lib/useIsClient";

const LEVELS = ["مبتدئ", "متوسط", "متقدم"];
const LESSONS_CACHE_PREFIX = "signsight_teacher_lessons_v1_";

const EMPTY_FORM = {
  title: "",
  description: "",
  level: "مبتدئ",
  category: "",
  unit: "عام",
  videoUrl: "",
  scheduledAt: "",
};

function getTeacherCacheKey() {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "null");
    const id = user?.id || user?.documentId || "anon";
    return `${LESSONS_CACHE_PREFIX}${id}`;
  } catch {
    return `${LESSONS_CACHE_PREFIX}anon`;
  }
}

function readLessonsCache() {
  try {
    const raw = localStorage.getItem(getTeacherCacheKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLessonsCache(list) {
  try {
    localStorage.setItem(getTeacherCacheKey(), JSON.stringify(list || []));
  } catch {
    /* ignore quota */
  }
}

function isImageUrl(url) {
  return typeof url === "string" && /\.(png|jpe?g|webp|gif|avif|svg)(\?|$)/i.test(url);
}

function isDirectVideoUrl(url) {
  return (
    typeof url === "string" &&
    (/\.(mp4|webm|mov|m4v|avi|mkv|ogv)(\?|$)/i.test(url) ||
      /\/uploads\/.+\.(mp4|webm|mov|m4v|avi|mkv)/i.test(url))
  );
}

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return "";
  const mb = bytes / (1024 * 1024);
  if (mb < 1024) return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

function formatDate(dateStr) {
  if (!dateStr) return "بدون موعد";
  return new Date(dateStr).toLocaleDateString("ar", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function LessonCover({ lesson }) {
  const cover = isImageUrl(lesson.attachmentUrl) ? mediaUrl(lesson.attachmentUrl) : null;

  return (
    <div className="relative aspect-square w-full overflow-hidden bg-muted">
      {cover ? (
        <AppImage
          src={cover}
          alt={lesson.title}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1280px) 45vw, 300px"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-primary/15 via-primary/5 to-transparent">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-card/70 text-primary shadow-sm">
            {lesson.videoUrl ? <Video size={24} /> : <BookOpen size={24} />}
          </span>
          <p className="text-[11px] font-bold text-muted-foreground">
            {lesson.attachmentName ? "مرفق PDF" : "بدون صورة غلاف"}
          </p>
        </div>
      )}

      <span
        className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-black backdrop-blur ${
          lesson.status === "draft"
            ? "bg-amber-500/90 text-white"
            : "bg-emerald-500/90 text-white"
        }`}
      >
        {lesson.status === "draft" ? "مسودة" : "منشور"}
      </span>

      {lesson.videoUrl ? (
        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-black text-white backdrop-blur">
          <Video size={12} />
          {isDirectVideoUrl(lesson.videoUrl) ? "فيديو مرفوع" : "رابط فيديو"}
        </span>
      ) : null}
    </div>
  );
}

function LessonCard({ lesson, onShowViews }) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10">
      <LessonCover lesson={lesson} />

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <LevelBadge level={lesson.level} />
          {lesson.category ? (
            <span className="inline-flex max-w-[55%] items-center gap-1 truncate text-[11px] font-bold text-muted-foreground">
              <Tag size={12} className="shrink-0" />
              <span className="truncate">{lesson.category}</span>
            </span>
          ) : null}
        </div>

        <h3 className="line-clamp-2 text-base font-black leading-snug text-foreground">
          {lesson.title}
        </h3>

        <p className="line-clamp-3 flex-1 text-[13px] leading-relaxed text-muted-foreground">
          {lesson.description?.trim() || "لا يوجد وصف لهذا الدرس بعد."}
        </p>

        <div className="mt-1 flex items-center justify-between gap-2 border-t border-border pt-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground">
            <CalendarDays size={13} />
            {formatDate(lesson.scheduledAt || lesson.createdAt)}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onShowViews?.(lesson)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-primary transition hover:bg-primary/10"
            >
              <Users size={13} />
              المتابعة
            </button>
            {lesson.videoUrl ? (
              <a
                href={mediaUrl(lesson.videoUrl)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-primary transition hover:bg-primary/10"
              >
                <Video size={13} />
                {isDirectVideoUrl(lesson.videoUrl) ? "تشغيل" : "رابط"}
              </a>
            ) : null}
            {lesson.attachmentUrl ? (
              <a
                href={mediaUrl(lesson.attachmentUrl)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-primary transition hover:bg-primary/10"
              >
                <FileText size={13} />
                المرفق
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}

export default function TeacherLessonsPage() {
  const fileRef = useRef(null);
  const videoRef = useRef(null);
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState("الكل");
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [videoFile, setVideoFile] = useState(null);
  const [viewsLesson, setViewsLesson] = useState(null);
  const [viewsTab, setViewsTab] = useState("opened");
  const [openedStudents, setOpenedStudents] = useState([]);
  const [missingStudents, setMissingStudents] = useState([]);
  const [viewCounts, setViewCounts] = useState({ enrolled: 0, opened: 0, missing: 0 });
  const [videoSource, setVideoSource] = useState("link"); // link | file
  const [previewUrl, setPreviewUrl] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const list = await fetchTeacherLessons();
      setLessons(list);
      writeLessonsCache(list);
    } catch {
      const cached = readLessonsCache();
      if (cached.length) {
        setLessons(cached);
        if (!silent) {
          toast.error("تعذر الاتصال — عرض آخر دروس محفوظة لديك");
        }
      } else if (!silent) {
        toast.error("تعذر جلب الدروس");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    deferEffectWork(() => {
      const cached = readLessonsCache();
      if (cached.length) {
        setLessons(cached);
        setLoading(false);
      }
      void load({ silent: Boolean(cached.length) });
    });
  }, [load]);

  // عند الرجوع للتبويب أو الصفحة — أعد جلب الدروس من السيرفر
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") {
        void load({ silent: true });
      }
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  const openViews = async (lesson) => {
    setViewsLesson(lesson);
    setViewsTab("opened");
    try {
      const roster = await fetchLessonViews(lesson.id);
      setOpenedStudents(roster.opened || []);
      setMissingStudents(roster.missing || []);
      setViewCounts(roster.counts || { enrolled: 0, opened: 0, missing: 0 });
    } catch {
      toast.error("تعذر جلب متابعة الدرس");
      setOpenedStudents([]);
      setMissingStudents([]);
      setViewCounts({ enrolled: 0, opened: 0, missing: 0 });
    }
  };

  useEffect(() => {
    if (!attachmentFile || !attachmentFile.type?.startsWith("image/")) {
      setPreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(attachmentFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [attachmentFile]);

  useEffect(() => {
    if (!modalOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [modalOpen]);

  const publishedCount = useMemo(
    () => lessons.filter((l) => l.status !== "draft").length,
    [lessons]
  );
  const draftCount = useMemo(
    () => lessons.filter((l) => l.status === "draft").length,
    [lessons]
  );

  const visibleLessons = useMemo(() => {
    const q = query.trim();
    return lessons.filter((lesson) => {
      const matchesLevel = levelFilter === "الكل" || lesson.level === levelFilter;
      if (!matchesLevel) return false;
      if (!q) return true;
      return `${lesson.title} ${lesson.description} ${lesson.category}`.includes(q);
    });
  }, [lessons, query, levelFilter]);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setAttachmentFile(null);
    setVideoFile(null);
    setVideoSource("link");
    setUploadPct(0);
    if (fileRef.current) fileRef.current.value = "";
    if (videoRef.current) videoRef.current.value = "";
  };

  const onPickCover = (fileList) => {
    const file = fileList?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error("صورة الغلاف يجب أن تكون 10MB أو أقل");
      return;
    }

    const allowed =
      file.type.startsWith("image/") ||
      file.type === "application/pdf" ||
      /\.(pdf|jpe?g|png|webp|gif)$/i.test(file.name);

    if (!allowed) {
      toast.error("الغلاف: صورة أو PDF فقط");
      return;
    }

    setAttachmentFile(file);
  };

  const onPickVideo = (fileList) => {
    const file = fileList?.[0];
    if (!file) return;

    const allowed =
      file.type.startsWith("video/") ||
      /\.(mp4|webm|mov|m4v|avi|mkv|ogv)$/i.test(file.name);

    if (!allowed) {
      toast.error("اختاري ملف فيديو (mp4, webm, mov...)");
      return;
    }

    // حد عملي ~2GB حتى لا ينهار الرفع المحلي
    if (file.size > 2 * 1024 * 1024 * 1024) {
      toast.error("الحد الأقصى للفيديو حوالي 2 جيجا");
      return;
    }

    setVideoFile(file);
    setVideoSource("file");
    setForm((prev) => ({ ...prev, videoUrl: "" }));
  };

  const onCreate = async (e, asDraft = false) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error("عنوان الدرس مطلوب");
      return;
    }

    if (videoSource === "file" && !videoFile) {
      toast.error("اختاري فيديو من جهازك أو بدّلي إلى خيار الرابط");
      return;
    }

    setSaving(true);
    setUploadPct(0);
    try {
      const created = await createTeacherLesson(
        {
          ...form,
          videoUrl: videoSource === "link" ? form.videoUrl : "",
          scheduledAt: form.scheduledAt || null,
          status: asDraft ? "draft" : "published",
          attachmentFile,
          videoFile: videoSource === "file" ? videoFile : null,
        },
        {
          onUploadProgress: (evt) => {
            if (!evt.total) return;
            setUploadPct(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
          },
        }
      );

      setUploadPct(100);

      setLessons((prev) => {
        const next = created?.id
          ? [created, ...prev.filter((l) => l.id !== created.id)]
          : prev;
        writeLessonsCache(next);
        return next;
      });

      toast.success(
        asDraft
          ? "تم حفظ المسودة بشكل دائم — ستجدينها عند عودتك"
          : "تم نشر الدرس وحفظه بشكل دائم — سيظهر عند عودتك لاحقاً"
      );
      resetForm();
      setModalOpen(false);
      await load({ silent: true });
    } catch (err) {
      toast.error(err.response?.data?.error?.message || "فشل الحفظ");
    } finally {
      setSaving(false);
      setUploadPct(0);
    }
  };

  return (
    <TeacherShell>
      <Toaster position="top-center" />

      <div className="mx-auto w-full max-w-[1300px] space-y-6">
        <TeacherPageHeader
          title="دروسي"
          subtitle="كل درس تنشرينه يُحفظ في قاعدة البيانات بشكل دائم — حتى لو خرجتِ ورجعتِ بعد أيام."
          actions={
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className={`${teacherBtnPrimary} px-6 py-3 text-base`}
            >
              <Plus size={18} />
              إضافة درس جديد
            </button>
          }
        />

        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { label: "إجمالي الدروس", value: lessons.length, icon: LayoutGrid },
            { label: "دروس منشورة", value: publishedCount, icon: Sparkles },
            { label: "مسودات", value: draftCount, icon: FileText },
          ].map(({ label, value, icon: Icon }) => (
            <div
              key={label}
              className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm"
            >
              <div>
                <p className="text-xs font-bold text-muted-foreground">{label}</p>
                <p className="mt-1 text-2xl font-black">{value}</p>
              </div>
              <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon size={20} />
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search
              size={16}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <TeacherInput
              placeholder="ابحث في دروسك..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pr-9"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {["الكل", ...LEVELS].map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setLevelFilter(level)}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  levelFilter === level
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-muted text-muted-foreground hover:bg-muted/70"
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="overflow-hidden rounded-3xl border border-border bg-card"
              >
                <div className="aspect-square w-full animate-pulse bg-muted" />
                <div className="space-y-2 p-4">
                  <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
                  <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-full animate-pulse rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleLessons.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center">
            <span className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <BookOpen size={28} />
            </span>
            <h3 className="text-lg font-black">
              {lessons.length === 0 ? "لا توجد دروس بعد" : "لا نتائج مطابقة"}
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
              {lessons.length === 0
                ? "ابدأ بإضافة أول درس مع صورة غلاف ووصف قصير ليظهر لطلابك."
                : "جرّب تعديل كلمة البحث أو اختيار مستوى آخر."}
            </p>
            {lessons.length === 0 ? (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className={`${teacherBtnPrimary} mx-auto mt-5`}
              >
                <Plus size={16} />
                إضافة درس جديد
              </button>
            ) : null}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleLessons.map((lesson) => (
              <LessonCard key={lesson.id} lesson={lesson} onShowViews={openViews} />
            ))}
          </div>
        )}

        {viewsLesson ? (
          <section className="space-y-4 rounded-3xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-black">متابعة الدرس: {viewsLesson.title}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  فتحوا {viewCounts.opened} من {viewCounts.enrolled} · لم يفتحوا {viewCounts.missing}
                </p>
              </div>
              <button type="button" onClick={() => setViewsLesson(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="flex gap-2 rounded-2xl border border-border bg-muted/30 p-1">
              {[
                { id: "opened", label: `فتحوا (${viewCounts.opened})` },
                { id: "missing", label: `لم يفتحوا (${viewCounts.missing})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewsTab(tab.id)}
                  className={`flex-1 rounded-xl px-3 py-2 text-xs font-black transition ${
                    viewsTab === tab.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            {viewsTab === "missing" ? (
              missingStudents.length === 0 ? (
                <p className="text-sm text-emerald-600">كل الطلاب فتحوا الدرس.</p>
              ) : (
                <ul className="space-y-2">
                  {missingStudents.map((s) => (
                    <li
                      key={s.id}
                      className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-bold"
                    >
                      {s.username || s.email || `طالب #${s.id}`}
                    </li>
                  ))}
                </ul>
              )
            ) : openedStudents.length === 0 ? (
              <p className="text-sm text-muted-foreground">لم يفتح أحد الدرس بعد.</p>
            ) : (
              <ul className="space-y-2">
                {openedStudents.map((s) => (
                  <li
                    key={s.id}
                    className="rounded-2xl border border-border bg-muted/20 px-4 py-3 text-sm font-bold"
                  >
                    {s.username || s.email || `طالب #${s.id}`}
                    {s.view?.lastOpenedAt ? (
                      <span className="mt-0.5 block text-[11px] font-medium text-muted-foreground">
                        آخر فتح: {new Date(s.view.lastOpenedAt).toLocaleString("ar")}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        <TeacherFooter />
      </div>

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-sm sm:items-center">
          <button
            type="button"
            aria-label="إغلاق"
            className="fixed inset-0 cursor-default"
            onClick={() => setModalOpen(false)}
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="إضافة درس جديد"
            className="relative my-auto w-full max-w-2xl rounded-3xl border border-border bg-card shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-border p-5">
              <div>
                <h2 className="text-lg font-black">إضافة درس جديد</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  أضف عنواناً واضحاً، صورة غلاف، ووصفاً مختصراً للدرس.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl p-2 text-muted-foreground transition hover:bg-muted"
                aria-label="إغلاق النافذة"
              >
                <X size={18} />
              </button>
            </div>

            <form
              className="max-h-[70vh] space-y-4 overflow-y-auto p-5"
              onSubmit={(e) => onCreate(e, false)}
            >
              <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") fileRef.current?.click();
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    onPickCover(e.dataTransfer.files);
                  }}
                  className="relative aspect-square cursor-pointer overflow-hidden rounded-2xl border border-dashed border-border bg-muted/30 transition hover:border-primary/50 hover:bg-primary/5"
                >
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".pdf,image/*"
                    className="hidden"
                    onChange={(e) => onPickCover(e.target.files)}
                  />

                  {previewUrl ? (
                    <>
                      <AppImage
                        src={previewUrl}
                        alt="معاينة الغلاف"
                        fill
                        sizes="160px"
                        className="object-cover"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAttachmentFile(null);
                          if (fileRef.current) fileRef.current.value = "";
                        }}
                        className="absolute left-2 top-2 rounded-lg bg-black/60 p-1.5 text-white transition hover:bg-black/80"
                        aria-label="إزالة الصورة"
                      >
                        <X size={14} />
                      </button>
                    </>
                  ) : attachmentFile ? (
                    <div className="flex h-full flex-col items-center justify-center gap-2 p-3 text-center">
                      <FileText size={26} className="text-primary" />
                      <p className="line-clamp-2 text-[11px] font-bold">
                        {attachmentFile.name}
                      </p>
                    </div>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-2 p-3 text-center">
                      <ImageIcon size={26} className="text-muted-foreground" />
                      <p className="text-xs font-bold">صورة الغلاف</p>
                      <p className="text-[10px] text-muted-foreground">
                        صورة أو PDF — حتى 10MB
                      </p>
                      <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-primary">
                        <Upload size={12} />
                        اختيار ملف
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-muted-foreground">
                      عنوان الدرس
                    </label>
                    <TeacherInput
                      placeholder="مثال: تحية الصباح بالإشارة"
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      required
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-muted-foreground">
                      مصدر الفيديو
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setVideoSource("link");
                          setVideoFile(null);
                          if (videoRef.current) videoRef.current.value = "";
                        }}
                        className={`rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                          videoSource === "link"
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "bg-muted text-muted-foreground hover:bg-muted/70"
                        }`}
                      >
                        رابط (YouTube / Vimeo)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setVideoSource("file");
                          setForm((prev) => ({ ...prev, videoUrl: "" }));
                        }}
                        className={`rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                          videoSource === "file"
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "bg-muted text-muted-foreground hover:bg-muted/70"
                        }`}
                      >
                        فيديو من جهازي
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {videoSource === "link" ? (
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-muted-foreground">
                    رابط الفيديو (اختياري)
                  </label>
                  <TeacherInput
                    placeholder="https://youtube.com/... أو https://vimeo.com/..."
                    dir="ltr"
                    value={form.videoUrl}
                    onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                  />
                </div>
              ) : (
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-muted-foreground">
                    رفع فيديو من الجهاز
                  </label>
                  <input
                    ref={videoRef}
                    type="file"
                    accept="video/*,.mp4,.webm,.mov,.m4v,.avi,.mkv"
                    className="hidden"
                    onChange={(e) => onPickVideo(e.target.files)}
                  />
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => videoRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") videoRef.current?.click();
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      onPickVideo(e.dataTransfer.files);
                    }}
                    className="cursor-pointer rounded-2xl border border-dashed border-border bg-muted/30 p-5 text-center transition hover:border-primary/50 hover:bg-primary/5"
                  >
                    <Video className="mx-auto mb-2 text-primary" size={28} />
                    {videoFile ? (
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-foreground">{videoFile.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatBytes(videoFile.size)}
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setVideoFile(null);
                            if (videoRef.current) videoRef.current.value = "";
                          }}
                          className="mt-2 text-xs font-bold text-rose-600 hover:underline"
                        >
                          إزالة الفيديو
                        </button>
                      </div>
                    ) : (
                      <div>
                        <p className="text-sm font-bold">اضغطي لاختيار فيديو أو اسحبيه هنا</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          mp4 / webm / mov — حتى حوالي 2 جيجا
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {saving && uploadPct > 0 ? (
                <div className="rounded-xl border border-primary/20 bg-primary/5 p-3">
                  <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-primary">
                    <span>جاري رفع الملفات...</span>
                    <span>{uploadPct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${uploadPct}%` }}
                    />
                  </div>
                </div>
              ) : null}

              <div>
                <label className="mb-1.5 block text-xs font-bold text-muted-foreground">
                  وصف الدرس
                </label>
                <TeacherTextarea
                  placeholder="اشرح محتوى الدرس وأهدافه..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="min-h-[100px]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-muted-foreground">
                    المستوى
                  </label>
                  <TeacherSelect
                    value={form.level}
                    onChange={(e) => setForm({ ...form, level: e.target.value })}
                  >
                    {LEVELS.map((level) => (
                      <option key={level}>{level}</option>
                    ))}
                  </TeacherSelect>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-muted-foreground">
                    الوحدة
                  </label>
                  <TeacherInput
                    placeholder="الوحدة 1 — التحيات"
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-muted-foreground">
                    الموضوع / الفئة
                  </label>
                  <TeacherInput
                    placeholder="أساسيات التواصل"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-muted-foreground">
                    موعد النشر
                  </label>
                  <TeacherInput
                    type="datetime-local"
                    value={form.scheduledAt}
                    onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                <button type="submit" disabled={saving} className={teacherBtnPrimary}>
                  {saving ? "جاري الحفظ..." : "نشر الدرس الآن"}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={(e) => onCreate(e, true)}
                  className={teacherBtnOutline}
                >
                  حفظ كمسودة
                </button>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl px-4 py-2.5 text-sm font-bold text-muted-foreground transition hover:bg-muted"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </TeacherShell>
  );
}
