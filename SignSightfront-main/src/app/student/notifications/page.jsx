"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast, Toaster } from "react-hot-toast";
import { Bell, CheckCheck, Video, FileText, BookOpen, ChevronDown } from "lucide-react";
import StudentShell from "../_components/StudentShell";
import { fetchNotifications, markNotificationRead } from "@/lib/classroomApi";
import { canOpenSessionNotification } from "@/lib/sessionAccess";
import { deferEffectWork } from "@/src/lib/useIsClient";

function noteIcon(note) {
  const t = `${note.title || ""} ${note.message || ""}`.toLowerCase();
  if (t.includes("جلسة") || t.includes("مباشر") || note.link?.includes("/room")) {
    return Video;
  }
  if (t.includes("ملف") || t.includes("pdf") || t.includes("مرفق")) {
    return FileText;
  }
  return BookOpen;
}

export default function StudentNotificationsPage() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [visible, setVisible] = useState(8);

  const load = async () => {
    setLoading(true);
    try {
      setNotes(await fetchNotifications());
    } catch {
      toast.error("تعذر جلب الإشعارات");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    deferEffectWork(() => {
      void load();
    });
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []);

  const unread = notes.filter((n) => !n.read).length;

  const markAll = async () => {
    const unreadNotes = notes.filter((n) => !n.read);
    await Promise.all(
      unreadNotes.map((n) =>
        markNotificationRead(n.documentId || n.id).catch(() => null)
      )
    );
    await load();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("signsight-notifications-changed"));
    }
    toast.success("تم تعليم الكل كمقروء");
  };

  const onOpen = async (note) => {
    if (!note.read) {
      try {
        await markNotificationRead(note.documentId || note.id);
        setNotes((prev) =>
          prev.map((n) => (n.id === note.id ? { ...n, read: true } : n))
        );
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("signsight-notifications-changed"));
        }
      } catch {
        /* ignore */
      }
    }
  };

  const shown = notes.slice(0, visible);

  return (
    <StudentShell
      title="الإشعارات"
      subtitle="إشعارات جلسات أساتذتك المسجّلة عندهم فقط"
      icon={Bell}
      actions={
        unread > 0 ? (
          <button
            type="button"
            onClick={markAll}
            className="inline-flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-2.5 text-sm font-bold transition hover:bg-muted"
          >
            <CheckCheck size={16} />
            تعليم الكل كمقروء ({unread})
          </button>
        ) : null
      }
    >
      <Toaster position="top-center" />

      <div className="mx-auto max-w-3xl space-y-4">
        {loading ? (
          <p className="py-16 text-center text-sm text-muted-foreground">جاري التحميل...</p>
        ) : notes.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-muted/20 p-12 text-center">
            <Bell className="mx-auto mb-3 text-muted-foreground/50" size={36} />
            <p className="text-sm text-muted-foreground">لا إشعارات بعد</p>
            <p className="mt-1 text-xs text-muted-foreground">
              ستصلك تنبيهات عند فتح جلسة من أستاذك
            </p>
          </div>
        ) : (
          shown.map((note) => {
            const Icon = noteIcon(note);
            return (
              <article
                key={note.id}
                className={`rounded-3xl border bg-card p-5 shadow-sm transition ${
                  note.read
                    ? "border-border"
                    : "border-primary/40 bg-primary/5 shadow-md shadow-primary/5"
                }`}
              >
                <div className="flex flex-wrap items-start gap-4">
                  <div className="relative flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                    <Icon size={22} />
                    {!note.read ? (
                      <span className="absolute -left-0.5 -top-0.5 size-2.5 rounded-full bg-primary ring-2 ring-card" />
                    ) : null}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-black">{note.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      {note.message}
                    </p>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      {note.createdAt
                        ? new Date(note.createdAt).toLocaleString("ar")
                        : ""}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {canOpenSessionNotification(note) ? (
                        <Link
                          href={note.link}
                          onClick={() => onOpen(note)}
                          className="inline-flex items-center rounded-xl bg-primary px-4 py-2 text-xs font-black text-primary-foreground"
                        >
                          فتح
                        </Link>
                      ) : note.link?.includes("/room/") ||
                        note.type === "session_live" ||
                        note.type === "session_scheduled" ? (
                        <span className="inline-flex items-center rounded-xl border border-border px-4 py-2 text-xs font-bold text-muted-foreground">
                          انتهت الجلسة
                        </span>
                      ) : null}
                      {!note.read ? (
                        <button
                          type="button"
                          onClick={() => onOpen(note)}
                          className="rounded-xl border border-border px-4 py-2 text-xs font-bold text-muted-foreground hover:bg-muted"
                        >
                          تعليم كمقروء
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              </article>
            );
          })
        )}

        {notes.length > visible ? (
          <button
            type="button"
            onClick={() => setVisible((v) => v + 8)}
            className="mx-auto flex items-center gap-1 text-sm font-bold text-primary hover:underline"
          >
            تحميل المزيد
            <ChevronDown size={16} />
          </button>
        ) : null}

        <div className="overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-l from-primary to-primary/80 p-6 text-primary-foreground shadow-lg shadow-primary/20">
          <h3 className="text-lg font-black">طوّري مهاراتكِ أسرع!</h3>
          <p className="mt-2 max-w-md text-sm opacity-90">
            تابعي جدول الحصص مع أستاذكِ، وارجعي للتعلّم الذاتي والفيديوهات من لوحة التحكم.
          </p>
          <Link
            href="/dashboard"
            className="mt-4 inline-flex rounded-xl bg-card px-4 py-2.5 text-xs font-black text-foreground"
          >
            اكتشف المزيد
          </Link>
        </div>
      </div>
    </StudentShell>
  );
}
