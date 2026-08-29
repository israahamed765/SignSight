"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast, Toaster } from "react-hot-toast";
import { CalendarDays, Play, Radio, History, ExternalLink } from "lucide-react";
import StudentShell from "../_components/StudentShell";
import { fetchStudentSessions } from "@/lib/classroomApi";
import { mediaUrl } from "@/lib/config";
import { canStudentJoinSession, sessionStatusLabel } from "@/lib/sessionAccess";
import { deferEffectWork } from "@/src/lib/useIsClient";

function formatWhen(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("ar", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function StudentSessionsPage() {
  const [tab, setTab] = useState("upcoming");
  const [data, setData] = useState({ upcoming: [], archive: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    deferEffectWork(() => {
      fetchStudentSessions()
        .then(setData)
        .catch(() => toast.error("تعذر جلب الجلسات"))
        .finally(() => setLoading(false));
    });
  }, []);

  const list = tab === "upcoming" ? data.upcoming || [] : data.archive || [];

  return (
    <StudentShell
      title="الجلسات المباشرة"
      subtitle="المواعيد القادمة وأرشيف التسجيلات"
      icon={CalendarDays}
      actions={
        <Link
          href="/student/teachers"
          className="rounded-2xl border border-border px-4 py-2 text-sm font-bold"
        >
          أستاذي
        </Link>
      }
    >
      <Toaster position="top-center" />

      <div className="mb-5 flex gap-2 rounded-2xl border border-border bg-card p-1">
        {[
          { id: "upcoming", label: "القادمة", icon: Radio },
          { id: "archive", label: "الأرشيف", icon: History },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-black transition ${
              tab === id
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">جاري التحميل...</p>
      ) : list.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          {tab === "upcoming"
            ? "لا جلسات قادمة — سيظهر الجدول هنا عند جدولة الأستاذ."
            : "لا تسجيلات في الأرشيف بعد."}
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((session) => {
            const sid = session.documentId || session.id;
            const recording = mediaUrl(session.recordingUrl);
            return (
              <article
                key={sid}
                className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <h3 className="font-black">{session.title}</h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                        session.status === "live"
                          ? "bg-emerald-500/15 text-emerald-700"
                          : session.status === "ended"
                            ? "bg-muted text-muted-foreground"
                            : "bg-amber-500/15 text-amber-800"
                      }`}
                    >
                      {sessionStatusLabel(session.status)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {session.teacher?.username || "الأستاذ"} · {formatWhen(session.scheduledAt)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {canStudentJoinSession(session) ? (
                    <Link
                      href={`/student/room/${sid}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-black text-primary-foreground"
                    >
                      <Play size={13} />
                      دخول الغرفة
                    </Link>
                  ) : session.status === "scheduled" ? (
                    <span className="inline-flex items-center rounded-xl border border-border px-3 py-2 text-xs font-bold text-muted-foreground">
                      بانتظار فتح الأستاذ
                    </span>
                  ) : null}
                  {recording ? (
                    <a
                      href={recording}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-bold"
                    >
                      <ExternalLink size={13} />
                      مشاهدة التسجيل
                    </a>
                  ) : session.status === "ended" ? (
                    <span className="text-xs text-muted-foreground">لا تسجيل مرفق</span>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </StudentShell>
  );
}
