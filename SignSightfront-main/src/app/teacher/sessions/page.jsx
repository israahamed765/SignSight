"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast, Toaster } from "react-hot-toast";
import {
  Bell,
  Calendar,
  CalendarPlus,
  Clock,
  History,
  Hourglass,
  Plus,
  Users,
  Video,
  X,
} from "lucide-react";
import TeacherShell from "../_components/TeacherShell";
import {
  LevelBadge,
  TeacherFooter,
  TeacherInput,
  TeacherPageHeader,
  TeacherTextarea,
  teacherBtnPrimary,
} from "../_components/teacherUi";
import {
  attachSessionRecording,
  createTeacherSession,
  endTeacherSession,
  fetchSessionAttendance,
  fetchTeacherSessions,
  fetchTeacherStudents,
  openTeacherSession,
} from "@/lib/classroomApi";
import { deferEffectWork } from "@/src/lib/useIsClient";

function SessionCard({
  session,
  enrolledCount,
  onOpen,
  onEnd,
  onAttachRecording,
  onShowAttendance,
}) {
  const isLive = session.status === "live";
  const isEnded = session.status === "ended";
  const scheduled = session.scheduledAt ? new Date(session.scheduledAt) : null;
  const level = session.teacherLesson?.level || "مبتدئ";
  const accent =
    level === "متقدم"
      ? "border-r-amber-500"
      : isLive
        ? "border-r-emerald-500"
        : "border-r-primary";
  const [recUrl, setRecUrl] = useState(session.recordingUrl || "");
  const [recFile, setRecFile] = useState(null);
  const [savingRec, setSavingRec] = useState(false);

  return (
    <article
      className={`overflow-hidden  rounded-2xl border border-border bg-card shadow-sm ${accent} border-r-4`}
    >
      <div className="p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h3 className="font-black">{session.title}</h3>
              <LevelBadge level={level} />
            </div>
            <p className="line-clamp-2 text-sm text-muted-foreground">
              {session.description || "جلسة تفاعلية مباشرة مع طلابك."}
            </p>
          </div>
          <div className="shrink-0 rounded-xl bg-primary/10 px-3 py-2 text-center">
            <p className="text-sm font-black text-primary">
              {enrolledCount}/{session.maxStudents || 30}
            </p>
            <p className="text-[10px] font-bold text-muted-foreground">الطلاب</p>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Calendar size={15} className="text-primary" />
            {scheduled ? scheduled.toLocaleDateString("ar") : "—"}
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock size={15} className="text-primary" />
            {scheduled
              ? scheduled.toLocaleTimeString("ar", { hour: "2-digit", minute: "2-digit" })
              : "—"}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isEnded && !isLive ? (
            <button type="button" onClick={() => onOpen(session)} className={teacherBtnPrimary}>
              <Video size={16} />
              فتح الجلسة الآن
            </button>
          ) : isLive ? (
            <>
              <Link
                href={`/teacher/room/${session.documentId || session.id}`}
                className={teacherBtnPrimary}
              >
                <Video size={16} />
                دخول الغرفة
              </Link>
              <button
                type="button"
                onClick={() => onEnd(session)}
                className="rounded-xl border border-border px-4 py-2.5 text-xs font-bold hover:bg-muted"
              >
                إنهاء الجلسة
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-xl bg-muted px-4 py-2.5 text-xs font-bold text-muted-foreground">
              <Hourglass size={14} />
              انتهت الجلسة
            </span>
          )}

          {!isLive && !isEnded ? (
            <span className="inline-flex items-center gap-2 rounded-xl bg-secondary px-4 py-2.5 text-xs font-bold text-secondary-foreground">
              <Hourglass size={14} />
              بانتظار الموعد
            </span>
          ) : null}

          <button
            type="button"
            className="rounded-lg border border-border px-3 py-2 text-xs font-bold hover:bg-muted"
            onClick={() => onShowAttendance?.(session)}
          >
            الحضور
          </button>

          <button
            type="button"
            className="mr-auto rounded-lg border border-border p-2 text-muted-foreground hover:bg-muted"
            aria-label="إشعار"
            onClick={() => toast.success("تم إرسال تذكير للطلاب المسجّلين")}
          >
            <Bell size={16} />
          </button>
        </div>

        {isEnded ? (
          <div className="mt-4 space-y-2 rounded-xl border border-dashed border-border bg-muted/20 p-3">
            <p className="text-xs font-black text-muted-foreground">
              أرشيف التسجيل (رابط أو ملف) — يظهر للطلاب في الأرشيف
            </p>
            {session.recordingUrl ? (
              <a
                href={session.recordingUrl}
                target="_blank"
                rel="noreferrer"
                className="block truncate text-xs font-bold text-primary"
              >
                التسجيل الحالي: {session.recordingUrl}
              </a>
            ) : null}
            <input
              type="url"
              placeholder="https://... رابط التسجيل"
              value={recUrl}
              onChange={(e) => setRecUrl(e.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-card px-2 text-xs"
            />
            <input
              type="file"
              accept="video/*"
              className="block w-full text-xs"
              onChange={(e) => setRecFile(e.target.files?.[0] || null)}
            />
            <button
              type="button"
              disabled={savingRec}
              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-black text-primary-foreground disabled:opacity-50"
              onClick={async () => {
                setSavingRec(true);
                try {
                  await onAttachRecording(session, {
                    recordingUrl: recUrl,
                    recordingFile: recFile,
                  });
                } finally {
                  setSavingRec(false);
                }
              }}
            >
              {savingRec ? "جاري الحفظ..." : "حفظ التسجيل"}
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}

export default function TeacherSessionsPage() {
  const [sessions, setSessions] = useState([]);
  const [enrolledCount, setEnrolledCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("upcoming");
  const [showForm, setShowForm] = useState(false);
  const [attendanceSession, setAttendanceSession] = useState(null);
  const [attendanceTab, setAttendanceTab] = useState("attended");
  const [attendedStudents, setAttendedStudents] = useState([]);
  const [absentStudents, setAbsentStudents] = useState([]);
  const [attendanceCounts, setAttendanceCounts] = useState({
    enrolled: 0,
    attended: 0,
    missing: 0,
  });
  const [form, setForm] = useState({
    title: "",
    description: "",
    scheduledAt: "",
    maxStudents: 30,
  });

  const load = async () => {
    setLoading(true);
    try {
      const [list, students] = await Promise.all([
        fetchTeacherSessions(),
        fetchTeacherStudents(),
      ]);
      setSessions(list);
      setEnrolledCount(students.filter((s) => s.enrolledWithMe).length);
    } catch {
      toast.error("تعذر جلب الجلسات");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    deferEffectWork(() => {
      void load();
    });
  }, []);

  const filtered = useMemo(() => {
    if (tab === "history") {
      return sessions.filter((s) => s.status === "ended");
    }
    return sessions.filter((s) => s.status !== "ended");
  }, [sessions, tab]);

  const onCreate = async (e) => {
    e.preventDefault();
    try {
      await createTeacherSession(form);
      toast.success("تم جدولة الجلسة وإشعار الطلاب المسجّلين");
      setForm({ title: "", description: "", scheduledAt: "", maxStudents: 30 });
      setShowForm(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error?.message || "فشل الجدولة");
    }
  };

  const onOpen = async (session) => {
    const id = session.documentId || session.id;
    try {
      const res = await openTeacherSession(id);
      toast.success(`تم فتح الجلسة — تم إشعار ${res.notifiedStudents || 0} طالب`);
      load();
      window.open(`/teacher/room/${id}`, "_blank");
    } catch (err) {
      const msg =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        "فشل فتح الجلسة";
      toast.error(typeof msg === "string" ? msg : "فشل فتح الجلسة");
    }
  };

  const onEnd = async (session) => {
    try {
      await endTeacherSession(session.documentId || session.id);
      toast.success("تم إنهاء الجلسة");
      load();
    } catch {
      toast.error("فشل إنهاء الجلسة");
    }
  };

  const onAttachRecording = async (session, payload) => {
    try {
      await attachSessionRecording(session.documentId || session.id, payload);
      toast.success("تم حفظ رابط التسجيل");
      load();
    } catch (err) {
      toast.error(err.response?.data?.error?.message || "فشل حفظ التسجيل");
    }
  };

  const openAttendance = async (session) => {
    setAttendanceSession(session);
    setAttendanceTab("attended");
    try {
      const roster = await fetchSessionAttendance(session.documentId || session.id);
      setAttendedStudents(roster.attended || []);
      setAbsentStudents(roster.missing || []);
      setAttendanceCounts(roster.counts || { enrolled: 0, attended: 0, missing: 0 });
    } catch {
      toast.error("تعذر جلب الحضور");
      setAttendedStudents([]);
      setAbsentStudents([]);
      setAttendanceCounts({ enrolled: 0, attended: 0, missing: 0 });
    }
  };

  return (
    <TeacherShell>
      <Toaster position="top-center" />
      <div className="space-y-6 mx-auto w-full max-w-[1300px]">
        <TeacherPageHeader
          title="الجلسات المباشرة"
          subtitle="قم بإدارة جلساتك المباشرة والتفاعل مع طلابك في الوقت الفعلي"
          actions={
            <button type="button" onClick={() => setShowForm((v) => !v)} className={teacherBtnPrimary}>
              <span className="flex size-6 items-center justify-center rounded-full bg-white/15">
                <Plus size={14} />
              </span>
              جدولة جلسة جديدة
            </button>
          }
        />

        {showForm ? (
          <form
            onSubmit={onCreate}
            className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-3"
          >
            <h2 className="font-black">جدولة جلسة جديدة</h2>
            <TeacherInput
              placeholder="عنوان الجلسة"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
            <TeacherTextarea
              placeholder="وصف مختصر"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <TeacherInput
                type="datetime-local"
                value={form.scheduledAt}
                onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                required
              />
              <TeacherInput
                type="number"
                min={1}
                value={form.maxStudents}
                onChange={(e) => setForm({ ...form, maxStudents: Number(e.target.value) })}
              />
            </div>
            <div className="flex gap-2">
              <button type="submit" className={teacherBtnPrimary}>
                <CalendarPlus size={16} />
                حفظ الجلسة
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-border px-4 py-2.5 text-sm font-bold hover:bg-muted"
              >
                إلغاء
              </button>
            </div>
          </form>
        ) : null}

        <div className="flex gap-6 border-b border-border">
          <button
            type="button"
            onClick={() => setTab("upcoming")}
            className={`relative pb-3 text-sm font-bold transition ${
              tab === "upcoming" ? "text-primary" : "text-muted-foreground"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <CalendarPlus size={15} />
              الجلسات القادمة
            </span>
            {tab === "upcoming" ? (
              <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-primary" />
            ) : null}
          </button>
          <button
            type="button"
            onClick={() => setTab("history")}
            className={`relative pb-3 text-sm font-bold transition ${
              tab === "history" ? "text-primary" : "text-muted-foreground"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <History size={15} />
              سجل الجلسات
            </span>
            {tab === "history" ? (
              <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-primary" />
            ) : null}
          </button>
        </div>

        {loading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">جاري التحميل...</p>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
            <p className="text-sm text-muted-foreground">
              {tab === "history" ? "لا توجد جلسات منتهية" : "لا توجد جلسات مجدولة بعد"}
            </p>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {filtered.map((session) => (
              <SessionCard
                key={session.id}
                session={session}
                enrolledCount={enrolledCount}
                onOpen={onOpen}
                onEnd={onEnd}
                onAttachRecording={onAttachRecording}
                onShowAttendance={openAttendance}
              />
            ))}
          </div>
        )}

        {attendanceSession ? (
          <section className="space-y-4 rounded-3xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="inline-flex items-center gap-2 font-black">
                  <Users size={18} />
                  حضور الجلسة: {attendanceSession.title}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  حضر {attendanceCounts.attended} من {attendanceCounts.enrolled} · لم يحضروا{" "}
                  {attendanceCounts.missing}
                </p>
              </div>
              <button type="button" onClick={() => setAttendanceSession(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="flex gap-2 rounded-2xl border border-border bg-muted/30 p-1">
              {[
                { id: "attended", label: `حضروا (${attendanceCounts.attended})` },
                { id: "missing", label: `لم يحضروا (${attendanceCounts.missing})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAttendanceTab(t.id)}
                  className={`flex-1 rounded-xl px-3 py-2 text-xs font-black transition ${
                    attendanceTab === t.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {attendanceTab === "missing" ? (
              absentStudents.length === 0 ? (
                <p className="text-sm text-emerald-600">كل الطلاب حضروا الجلسة.</p>
              ) : (
                <ul className="space-y-2">
                  {absentStudents.map((s) => (
                    <li
                      key={s.id}
                      className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-bold"
                    >
                      {s.username || s.email || `طالب #${s.id}`}
                    </li>
                  ))}
                </ul>
              )
            ) : attendedStudents.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                لم يسجّل حضور بعد — يظهر عند دخول الطالب غرفة الجلسة وهي مباشرة.
              </p>
            ) : (
              <ul className="space-y-2">
                {attendedStudents.map((s) => (
                  <li
                    key={s.id}
                    className="rounded-2xl border border-border bg-muted/20 px-4 py-3 text-sm font-bold"
                  >
                    {s.username || s.email || `طالب #${s.id}`}
                    {s.joinedAt ? (
                      <span className="mt-0.5 block text-[11px] font-medium text-muted-foreground">
                        دخل الساعة: {new Date(s.joinedAt).toLocaleString("ar")}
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
    </TeacherShell>
  );
}
