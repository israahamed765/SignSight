"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast, Toaster } from "react-hot-toast";
import {
  ClipboardList,
  Clock,
  Radio,
  Video,
  Users,
  ArrowLeft,
} from "lucide-react";
import StudentShell from "./_components/StudentShell";
import { fetchStudentDashboard } from "@/lib/classroomApi";
import { canStudentJoinSession } from "@/lib/sessionAccess";
import { deferEffectWork } from "@/src/lib/useIsClient";

function formatCountdown(targetIso) {
  if (!targetIso) return null;
  const target = new Date(targetIso).getTime();
  const now = Date.now();
  const diff = target - now;
  if (diff <= 0) return { live: true, label: "الآن" };
  const totalMin = Math.floor(diff / 60000);
  const days = Math.floor(totalMin / (60 * 24));
  const hours = Math.floor((totalMin % (60 * 24)) / 60);
  const mins = totalMin % 60;
  if (days > 0) return { live: false, label: `${days} يوم و ${hours} ساعة` };
  if (hours > 0) return { live: false, label: `${hours} ساعة و ${mins} دقيقة` };
  return { live: false, label: `${mins} دقيقة` };
}

function formatDue(iso) {
  if (!iso) return "بدون موعد";
  return new Date(iso).toLocaleString("ar", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function StudentDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    deferEffectWork(() => {
      fetchStudentDashboard()
        .then(setData)
        .catch(() => toast.error("تعذر تحميل لوحة التحكم"))
        .finally(() => setLoading(false));
    });
  }, []);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const next = data?.nextSession;
  const countdown = useMemo(
    () => formatCountdown(next?.status === "live" ? Date.now() : next?.scheduledAt),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [next, tick]
  );

  const assignments = data?.upcomingAssignments || [];
  const teachers = data?.teachers || [];

  return (
    <StudentShell
      title="لوحة التحكم"
      subtitle="جلستك القادمة وواجباتك مع أستاذك"
      icon={Users}
    >
      <Toaster position="top-center" />

      {loading ? (
        <p className="text-sm text-muted-foreground">جاري التحميل...</p>
      ) : (
        <div className="space-y-6">
          {/* Live / next session card */}
          <section className="overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/15 via-card to-card p-5 sm:p-6">
            {next ? (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-black text-primary">
                    {next.status === "live" ? (
                      <>
                        <Radio size={14} className="animate-pulse" />
                        جلسة مباشرة الآن
                      </>
                    ) : (
                      <>
                        <Clock size={14} />
                        الجلسة القادمة بعد {countdown?.label || "—"}
                      </>
                    )}
                  </p>
                  <h2 className="text-xl font-black sm:text-2xl">{next.title}</h2>
                  <p className="text-sm text-muted-foreground">
                    مع {next.teacher?.username || "الأستاذ"} ·{" "}
                    {next.scheduledAt
                      ? new Date(next.scheduledAt).toLocaleString("ar", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })
                      : ""}
                  </p>
                </div>
                {canStudentJoinSession(next) ? (
                  <Link
                    href={`/student/room/${next.documentId || next.id}`}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-black text-primary-foreground shadow-lg shadow-primary/25"
                  >
                    <Video size={16} />
                    ادخلي الغرفة الآن
                    <ArrowLeft size={14} />
                  </Link>
                ) : (
                  <Link
                    href="/student/sessions"
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-border bg-card px-5 py-3 text-sm font-black"
                  >
                    <Clock size={16} />
                    عرض الجلسات
                    <ArrowLeft size={14} />
                  </Link>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <h2 className="text-lg font-black">لا جلسة قادمة حالياً</h2>
                <p className="text-sm text-muted-foreground">
                  {teachers.length
                    ? "سيظهر هنا موعد البث عندما يجدول أستاذك جلسة."
                    : "سجّلي عند أستاذ أولاً لمتابعة جلساته المباشرة."}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/student/sessions"
                    className="rounded-xl border border-border px-4 py-2 text-sm font-bold"
                  >
                    عرض الجلسات
                  </Link>
                  {!teachers.length ? (
                    <Link
                      href="/student/teachers"
                      className="rounded-xl bg-primary px-4 py-2 text-sm font-black text-primary-foreground"
                    >
                      اختيار أستاذ
                    </Link>
                  ) : null}
                </div>
              </div>
            )}
          </section>

          {/* Upcoming homework */}
          <section className="rounded-3xl border border-border bg-card p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-2 text-base font-black">
                <ClipboardList size={18} className="text-primary" />
                الواجبات القادمة
              </h3>
              <Link
                href="/student/assignments"
                className="text-xs font-bold text-primary hover:underline"
              >
                عرض الكل
              </Link>
            </div>

            {assignments.length === 0 ? (
              <p className="text-sm text-muted-foreground">لا واجبات مطلوبة حالياً.</p>
            ) : (
              <ul className="space-y-3">
                {assignments.map((a) => (
                  <li
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-muted/30 px-4 py-3"
                  >
                    <div>
                      <p className="font-black">{a.title}</p>
                      <p className="text-xs text-muted-foreground">
                        التسليم: {formatDue(a.dueAt)}
                        {a.submission?.status === "graded"
                          ? ` · الدرجة ${a.submission.score}`
                          : a.submission
                            ? " · تم التسليم"
                            : " · لم يُسلَّم"}
                      </p>
                    </div>
                    <Link
                      href="/student/assignments"
                      className="rounded-xl bg-primary/10 px-3 py-1.5 text-xs font-black text-primary"
                    >
                      فتح
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </StudentShell>
  );
}
