"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast, Toaster } from "react-hot-toast";
import {
  GraduationCap,
  CalendarPlus,
  CheckCircle2,
  Info,
  Star,
  Award,
  Zap,
} from "lucide-react";
import StudentShell from "../_components/StudentShell";
import AppImage from "@/components/AppImage";
import {
  enrollWithTeacher,
  fetchStudentSchedule,
  fetchTeachers,
} from "@/lib/classroomApi";
import { STRAPI_URL } from "@/lib/config";
import { deferEffectWork } from "@/src/lib/useIsClient";

function avatarUrl(t) {
  if (!t?.teacherAvatarUrl) return null;
  return t.teacherAvatarUrl.startsWith("http")
    ? t.teacherAvatarUrl
    : `${STRAPI_URL}${t.teacherAvatarUrl}`;
}

export default function StudentTeachersPage() {
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [myTeacherId, setMyTeacherId] = useState(null);
  const [myTeacherName, setMyTeacherName] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const [list, schedule] = await Promise.all([
        fetchTeachers().catch(() => []),
        fetchStudentSchedule().catch(() => ({ enrollments: [] })),
      ]);
      setTeachers(list);
      const first = (schedule.enrollments || [])[0];
      if (first?.teacher) {
        setMyTeacherId(first.teacher.id || first.teacher);
        setMyTeacherName(first.teacher.username || "");
      }
    } catch {
      toast.error("تعذر جلب الأساتذة");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    deferEffectWork(() => {
      void load();
    });
  }, []);

  const enroll = async (teacher) => {
    setBusyId(teacher.id);
    try {
      await enrollWithTeacher({ teacherId: teacher.id });
      toast.success("تم التسجيل عند الأستاذ — ستصلك إشعارات جلساته");
      await load();
    } catch (err) {
      toast.error(err.response?.data?.error?.message || "فشل التسجيل");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <StudentShell
      title="الأساتذة"
      subtitle="اختاري أستاذاً واحجزي درساً — بعدها تصلك إشعارات جلساته مباشرة في حسابك"
      icon={GraduationCap}
      actions={
        myTeacherId ? (
          <div className="flex items-center gap-2 rounded-2xl border border-primary/30 bg-primary/8 px-4 py-2.5 text-sm font-bold text-primary">
            <Info size={16} />
            أنتِ مسجّلة حالياً عند الأستاذ «{myTeacherName}»
          </div>
        ) : null
      }
    >
      <Toaster position="top-center" />

      {loading ? (
        <p className="py-20 text-center text-sm text-muted-foreground">جاري التحميل...</p>
      ) : teachers.length === 0 ? (
        <p className="py-20 text-center text-sm text-muted-foreground">
          لا يوجد أساتذة مسجّلون بعد
        </p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {teachers.map((t) => {
            const isMine = myTeacherId && Number(myTeacherId) === Number(t.id);
            const locked =
              myTeacherId && Number(myTeacherId) !== Number(t.id);
            const photo = avatarUrl(t);

            return (
              <article
                key={t.id}
                className={`relative flex flex-col rounded-3xl border bg-card p-5 shadow-sm transition-all ${
                  isMine
                    ? "border-primary border-2 shadow-md shadow-primary/10"
                    : "border-border hover:border-primary/30 hover:shadow-md"
                }`}
              >
                {isMine ? (
                  <span className="absolute left-4 top-4 rounded-full bg-primary px-2.5 py-1 text-[10px] font-black text-primary-foreground">
                    أستاذك الحالي
                  </span>
                ) : null}

                <div className="flex items-start gap-3.5">
                  <div className="relative size-16 shrink-0 overflow-hidden rounded-2xl border border-border bg-muted">
                    {photo ? (
                      <AppImage src={photo} alt={t.username} fill className="object-cover" />
                    ) : (
                      <span className="flex size-full items-center justify-center text-xl font-black text-primary">
                        {(t.username || "?").slice(0, 1)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 pt-1">
                    <h3 className="truncate text-lg font-black">{t.username}</h3>
                    <p className="text-xs font-bold text-muted-foreground">
                      أستاذ لغة الإشارة
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex gap-2">
                  <span className="rounded-xl bg-muted px-3 py-1.5 text-[11px] font-bold text-muted-foreground">
                    خبرة معتمدة
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-xl bg-muted px-3 py-1.5 text-[11px] font-bold text-muted-foreground">
                    <Star size={12} className="text-amber-500" />
                    4.9/5
                  </span>
                </div>

                <p className="mt-4 line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {t.teacherBio ||
                    "متخصص في تعليم لغة الإشارة بأسلوب عملي تفاعلي، مع جلسات مباشرة ودروس منظمة."}
                </p>

                {isMine ? (
                  <Link
                    href="/student/schedule"
                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-black text-primary-foreground shadow-md shadow-primary/20 transition hover:opacity-90"
                  >
                    <CalendarPlus size={16} />
                    عرض جدول الحصص
                  </Link>
                ) : locked ? (
                  <button
                    type="button"
                    disabled
                    className="mt-5 rounded-2xl border border-border bg-muted px-4 py-3 text-sm font-bold text-muted-foreground"
                  >
                    مضافة عند أستاذ آخر
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === t.id}
                    onClick={() => enroll(t)}
                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-primary bg-card px-4 py-3 text-sm font-black text-primary transition hover:bg-primary/5 disabled:opacity-50"
                  >
                    {busyId === t.id ? "جاري التسجيل..." : "التسجيل عند هذا الأستاذ"}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-border bg-muted/30 p-6">
          <h3 className="mb-4 text-base font-black">لماذا أساتذة SignSight؟</h3>
          <ul className="space-y-3 text-sm text-muted-foreground">
            {[
              "معايير اختيار صارمة للأساتذة",
              "جلسات مباشرة تفاعلية",
              "إشعارات فورية عند فتح الحصة",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <CheckCircle2 size={16} className="shrink-0 text-primary" />
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-5 flex gap-2">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Award size={18} />
            </span>
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <GraduationCap size={18} />
            </span>
          </div>
        </div>

        <div className="rounded-3xl border border-primary/25 bg-primary/8 p-6">
          <div className="mb-3 flex items-center gap-2 text-primary">
            <Zap size={20} />
            <h3 className="text-base font-black">تعلّم أسرع</h3>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            التعلّم المباشر مع أستاذ يسرّع تقدّمكِ مقارنة بالتعلّم الذاتي وحده —
            تابعي جدولكِ والتزمي بالجلسات.
          </p>
          <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-primary/15">
            <div className="h-full w-[78%] rounded-full bg-primary" />
          </div>
          <p className="mt-2 text-[11px] font-bold text-primary">التزام الجلسات · 78%</p>
        </div>
      </div>
    </StudentShell>
  );
}
