"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import TeacherShell from "@/src/app/teacher/_components/TeacherShell";
import StudentShell from "@/src/app/student/_components/StudentShell";
import JitsiRoom from "@/components/JitsiRoom";
import {
  fetchSessionRoom,
  endTeacherSession,
} from "@/lib/classroomApi";
import { useAuth } from "@/src/app/providers/AuthProvider";
import { getUserDisplayName } from "@/lib/config";
import { toast, Toaster } from "react-hot-toast";

const STATUS_LABELS = {
  scheduled: "مجدولة",
  ended: "انتهت",
};

export default function SessionRoomPage({ mode }) {
  const isTeacher = mode === "teacher";
  const params = useParams();
  const id = params?.id;
  const { user } = useAuth();
  const [session, setSession] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    fetchSessionRoom(id)
      .then(setSession)
      .catch((err) =>
        setError(
          err.response?.data?.error?.message ||
            (isTeacher
              ? "تعذر فتح الغرفة"
              : "تعذر الدخول — تأكدي أنكِ مسجّلة عند الأستاذ")
        )
      );
  }, [id, isTeacher]);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = `SignSight — ${session?.title || "جلسة مباشرة"}`;
    return () => {
      document.title = prevTitle;
    };
  }, [session?.title]);

  const onEnd = async () => {
    try {
      await endTeacherSession(id);
      toast.success("تم إنهاء الجلسة");
      setSession(await fetchSessionRoom(id));
    } catch {
      toast.error("فشل إنهاء الجلسة");
    }
  };

  const displayName = getUserDisplayName(user);
  const teacherName = session?.teacher?.username || "الأستاذ";
  const showJitsi = isTeacher
    ? Boolean(session?.roomCode)
    : session?.status === "live" && Boolean(session?.roomCode);

  const roomBody = (
    <>
      <Toaster position="top-center" />
      <div className={isTeacher ? "mx-auto w-full max-w-[1300px] space-y-4" : "space-y-4"}>
        {isTeacher ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-black">{session?.title || "غرفة الجلسة"}</h1>
              <p className="text-xs text-muted-foreground">SignSight — بث صوت وصورة مباشر</p>
            </div>
            <div className="flex gap-2">
              <Link
                href="/teacher/sessions"
                className="rounded-xl border border-border px-4 py-2 text-sm font-bold"
              >
                رجوع
              </Link>
              {session?.status === "live" && (
                <button
                  type="button"
                  onClick={onEnd}
                  className="rounded-xl bg-destructive px-4 py-2 text-sm font-bold text-destructive-foreground"
                >
                  إنهاء الجلسة
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex justify-end">
            <Link
              href="/student/schedule"
              className="rounded-full border border-border bg-card px-4 py-2 text-sm font-bold"
            >
              رجوع للجدول
            </Link>
          </div>
        )}

        {error ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm">
            {error}
          </div>
        ) : null}

        {!isTeacher && session && session.status !== "live" && !error ? (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
            الجلسة ليست مباشرة الآن ({STATUS_LABELS[session.status] || session.status}).
            انتظري إشعار فتح الجلسة من الأستاذ.
          </div>
        ) : null}

        {showJitsi ? (
          <JitsiRoom
            roomCode={session.roomCode}
            displayName={displayName}
            isTeacher={isTeacher}
            sessionTitle={session.title || "جلسة مباشرة"}
          />
        ) : null}
      </div>
    </>
  );

  if (isTeacher) {
    return <TeacherShell>{roomBody}</TeacherShell>;
  }

  return (
    <StudentShell
      title={session?.title || "غرفة الجلسة"}
      subtitle={`SignSight — ${teacherName}`}
    >
      {roomBody}
    </StudentShell>
  );
}
