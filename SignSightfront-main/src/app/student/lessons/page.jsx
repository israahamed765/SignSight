"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast, Toaster } from "react-hot-toast";
import {
  BookOpen,
  Eye,
  Download,
  Search,
  Play,
} from "lucide-react";
import StudentShell from "../_components/StudentShell";
import AppImage from "@/components/AppImage";
import {
  enrollWithTeacher,
  fetchStudentLessons,
  fetchStudentSchedule,
  openStudentLesson,
} from "@/lib/classroomApi";
import { mediaUrl } from "@/lib/config";
import { deferEffectWork } from "@/src/lib/useIsClient";

const FILTERS = ["الكل", "مبتدئ", "متوسط", "متقدم"];

function isImageUrl(url) {
  return typeof url === "string" && /\.(png|jpe?g|webp|gif|avif|svg)(\?|$)/i.test(url);
}

export default function StudentLessonsPage() {
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("الكل");
  const [hasEnrollment, setHasEnrollment] = useState(false);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [list, schedule] = await Promise.all([
          fetchStudentLessons(),
          fetchStudentSchedule().catch(() => ({ enrollments: [] })),
        ]);
        setLessons(Array.isArray(list) ? list : []);
        setHasEnrollment(Boolean((schedule.enrollments || []).length));
      } catch {
        toast.error("تعذر جلب مستودع الدروس");
      } finally {
        setLoading(false);
      }
    }

    deferEffectWork(() => {
      void load();
    });
  }, []);

  const filtered = useMemo(() => {
    let list = [...lessons];
    if (filter !== "الكل") {
      list = list.filter((l) => (l.level || "") === filter);
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (l) =>
          l.title?.toLowerCase().includes(q) ||
          l.teacher?.username?.toLowerCase().includes(q) ||
          l.category?.toLowerCase().includes(q) ||
          l.unit?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [lessons, filter, query]);

  const byUnit = useMemo(() => {
    const map = new Map();
    for (const lesson of filtered) {
      const unit = String(lesson.unit || "عام").trim() || "عام";
      if (!map.has(unit)) map.set(unit, []);
      map.get(unit).push(lesson);
    }
    return [...map.entries()];
  }, [filtered]);

  const bookLesson = async (lesson) => {
    const teacherId = lesson.teacher?.id || lesson.teacher;
    if (!teacherId) return;
    setBusyId(lesson.id);
    try {
      await enrollWithTeacher({
        teacherId,
        teacherLessonId: lesson.documentId || lesson.id,
      });
      toast.success("تم حجز الدرس — يظهر في جدولك");
      setHasEnrollment(true);
    } catch (err) {
      toast.error(err.response?.data?.error?.message || "فشل الحجز");
    } finally {
      setBusyId(null);
    }
  };

  const watchLesson = async (lesson) => {
    const url = mediaUrl(lesson.videoUrl || lesson.attachmentUrl);
    if (!url) return;
    try {
      await openStudentLesson(lesson.id);
    } catch {
      /* لا نمنع المشاهدة إذا فشل التسجيل */
    }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <StudentShell
      title="الدروس المسجّلة"
      subtitle="فيديوهات أستاذك مقسّمة حسب الوحدات — شاهديها في أي وقت"
      icon={BookOpen}
    >
      <Toaster position="top-center" />

      <div className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-l from-primary to-primary/75 p-6 text-primary-foreground shadow-lg shadow-primary/20 sm:p-8">
        <div className="relative z-10 max-w-xl">
          <h2 className="text-2xl font-black sm:text-3xl">الدروس المسجّلة</h2>
          <p className="mt-2 text-sm opacity-90">
            محتوى منظّم حسب الوحدات من أساتذة SignSight — مشاهدة في أي وقت.
          </p>
        </div>
        <span className="absolute left-5 top-5 rounded-full bg-card/20 px-3 py-1 text-xs font-black backdrop-blur">
          {lessons.length} درس
        </span>
      </div>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحثي عن درس أو أستاذ..."
            className="h-11 w-full rounded-2xl border border-border bg-card pr-10 pl-4 text-sm outline-none transition focus:border-primary/40 focus:ring-2 focus:ring-primary/15"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-full px-3.5 py-2 text-xs font-bold transition ${
                filter === f
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-card text-muted-foreground hover:bg-muted"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="py-16 text-center text-sm text-muted-foreground">جاري التحميل...</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-muted/20 p-12 text-center">
          <BookOpen className="mx-auto mb-3 text-muted-foreground/40" size={40} />
          <p className="text-sm text-muted-foreground">
            {hasEnrollment
              ? "لا دروس منشورة من أستاذك بعد"
              : "لا توجد دروس منشورة حالياً — سجّلي عند أستاذ أو انتظري نشر محتوى جديد"}
          </p>
          <Link
            href="/student/teachers"
            className="mt-4 inline-flex text-sm font-bold text-primary hover:underline"
          >
            الذهاب للأساتذة
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {byUnit.map(([unit, unitLessons]) => (
            <section key={unit}>
              <h3 className="mb-4 text-sm font-black text-muted-foreground">
                الوحدة: <span className="text-foreground">{unit}</span>
                <span className="mr-2 text-xs font-bold">({unitLessons.length})</span>
              </h3>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {unitLessons.map((lesson) => {
            const thumb = isImageUrl(lesson.attachmentUrl)
              ? mediaUrl(lesson.attachmentUrl)
              : mediaUrl(lesson.teacher?.teacherAvatarUrl);
            const hasMedia = Boolean(lesson.videoUrl || lesson.attachmentUrl);

            return (
              <article
                key={`${lesson.teacher?.id || "t"}-${lesson.id}`}
                className="flex flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-sm transition hover:shadow-md"
              >
                <div className="relative aspect-square bg-muted">
                  {thumb ? (
                    <AppImage
                      src={thumb}
                      alt={lesson.title || ""}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center bg-primary/10 text-primary">
                      <Play size={36} />
                    </div>
                  )}
                  {lesson.level ? (
                    <span className="absolute right-3 top-3 rounded-full bg-card/90 px-2.5 py-1 text-[10px] font-black text-foreground backdrop-blur">
                      {lesson.level}
                    </span>
                  ) : null}
                  {lesson.category ? (
                    <span className="absolute bottom-3 right-3 rounded-full bg-primary/90 px-2.5 py-1 text-[10px] font-black text-primary-foreground">
                      {lesson.category}
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="mb-2 flex items-center gap-2">
                    <div className="flex size-7 items-center justify-center rounded-full bg-primary/15 text-[10px] font-black text-primary">
                      {(lesson.teacher?.username || "أ").slice(0, 1)}
                    </div>
                    <span className="text-xs font-bold text-muted-foreground">
                      أ. {lesson.teacher?.username || "—"}
                    </span>
                  </div>

                  <h3 className="line-clamp-2 text-base font-black leading-snug">
                    {lesson.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 flex-1 text-xs leading-relaxed text-muted-foreground">
                    {lesson.description || "درس من مستودع الأساتذة على SignSight."}
                  </p>

                  <div className="mt-4 flex items-center gap-2">
                    {hasMedia ? (
                      <button
                        type="button"
                        onClick={() => watchLesson(lesson)}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-3 py-2.5 text-xs font-black text-primary-foreground"
                      >
                        <Eye size={14} />
                        مشاهدة الآن
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === lesson.id}
                        onClick={() => bookLesson(lesson)}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-3 py-2.5 text-xs font-black text-primary-foreground disabled:opacity-50"
                      >
                        <Eye size={14} />
                        {busyId === lesson.id ? "جاري الحجز..." : "حجز الدرس"}
                      </button>
                    )}
                    {lesson.attachmentUrl ? (
                      <a
                        href={mediaUrl(lesson.attachmentUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="flex size-10 items-center justify-center rounded-2xl border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground"
                        aria-label="تحميل"
                      >
                        <Download size={16} />
                      </a>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
              </div>
            </section>
          ))}
        </div>
      )}
    </StudentShell>
  );
}
