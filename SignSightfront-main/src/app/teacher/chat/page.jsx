"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast, Toaster } from "react-hot-toast";
import {
  MessageCircle,
  Send,
  Trash2,
  Image as ImageIcon,
  Video,
  Ban,
} from "lucide-react";
import TeacherShell from "../_components/TeacherShell";
import {
  TeacherFooter,
  TeacherPageHeader,
  teacherBtnOutline,
} from "../_components/teacherUi";
import {
  deleteChatMessage,
  fetchChatMessages,
  fetchTeacherStudents,
  muteChatStudent,
  postChatMessage,
} from "@/lib/classroomApi";
import { markChatSeen } from "@/lib/chatSeen";
import { mediaUrl } from "@/lib/config";
import { useAuth } from "@/src/app/providers/AuthProvider";
import { deferEffectWork } from "@/src/lib/useIsClient";

export default function TeacherChatPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [students, setStudents] = useState([]);
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  const load = useCallback(async (silent = false) => {
    try {
      const { messages: list } = await fetchChatMessages();
      setMessages(list || []);
      if (user?.id) {
        markChatSeen(user.id);
      }
    } catch {
      if (!silent) toast.error("تعذر تحميل الشات");
    }
  }, [user?.id]);

  useEffect(() => {
    deferEffectWork(() => {
      void load();
      fetchTeacherStudents()
        .then((list) => setStudents((list || []).filter((s) => s.enrolledWithMe)))
        .catch(() => {});
    });
    const t = setInterval(() => void load(true), 4000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const send = async () => {
    if (!text.trim() && !file) return;
    setSending(true);
    try {
      const created = await postChatMessage({ body: text, mediaFile: file });
      setMessages((prev) => [...prev, created]);
      setText("");
      setFile(null);
    } catch (err) {
      toast.error(err.response?.data?.error?.message || "فشل الإرسال");
    } finally {
      setSending(false);
    }
  };

  const remove = async (id) => {
    try {
      await deleteChatMessage(id);
      setMessages((prev) => prev.filter((m) => m.id !== id));
      toast.success("تم حذف الرسالة");
    } catch {
      toast.error("تعذر الحذف");
    }
  };

  const mute = async (studentId) => {
    try {
      await muteChatStudent(studentId, 24);
      toast.success("تم كتم الطالب لمدة 24 ساعة");
    } catch {
      toast.error("تعذر الكتم");
    }
  };

  return (
    <TeacherShell>
      <Toaster position="top-center" />
      <div className="mx-auto w-full max-w-[1100px] space-y-5">
        <TeacherPageHeader
          title="مجتمع الصف"
          subtitle="شات طلابك فقط — احذفي الرسائل غير المناسبة أو اكتمي مشاركاً مؤقتاً"
        />

        <div className="grid gap-5 lg:grid-cols-[1fr_240px]">
          <div className="flex h-[min(70vh,640px)] flex-col overflow-hidden rounded-3xl border border-border bg-card">
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  لا رسائل — ابدئي المحادثة مع طلابك.
                </p>
              ) : (
                messages.map((m) => {
                  const mine =
                    Number(m.sender?.id || m.sender) === Number(user?.id);
                  return (
                    <div
                      key={m.id}
                      className={`flex ${mine ? "justify-start" : "justify-end"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${
                          mine
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted"
                        }`}
                      >
                        <p className="mb-1 text-[10px] font-black opacity-80">
                          {m.sender?.username || "مشارك"}
                        </p>
                        {m.body ? (
                          <p className="whitespace-pre-wrap">{m.body}</p>
                        ) : null}
                        {m.mediaUrl && m.mediaType === "image" ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={mediaUrl(m.mediaUrl)}
                            alt=""
                            className="mt-2 max-h-48 rounded-xl"
                          />
                        ) : null}
                        {m.mediaUrl && m.mediaType === "video" ? (
                          <video
                            src={mediaUrl(m.mediaUrl)}
                            controls
                            className="mt-2 max-h-48 rounded-xl"
                          />
                        ) : null}
                        <button
                          type="button"
                          onClick={() => remove(m.id)}
                          className="mt-1 inline-flex items-center gap-1 text-[10px] opacity-80"
                        >
                          <Trash2 size={10} /> حذف
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            <div className="border-t border-border p-3">
              <div className="mb-2 flex gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border px-2 py-1.5 text-[11px] font-bold">
                  <ImageIcon size={12} /> صورة
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                  />
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border px-2 py-1.5 text-[11px] font-bold">
                  <Video size={12} /> فيديو
                  <input
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                  />
                </label>
                {file ? (
                  <span className="truncate text-[11px] text-muted-foreground">
                    {file.name}
                  </span>
                ) : null}
              </div>
              <div className="flex gap-2">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                  placeholder="اكتبي رسالة للصف..."
                  className="h-11 flex-1 rounded-xl border border-border bg-background px-3 text-sm outline-none"
                />
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void send()}
                  className="inline-flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground"
                >
                  <Send size={16} />
                </button>
              </div>
            </div>
          </div>

          <aside className="rounded-3xl border border-border bg-card p-4">
            <h3 className="mb-3 inline-flex items-center gap-2 text-sm font-black">
              <MessageCircle size={14} />
              الطلاب · كتم
            </h3>
            {students.length === 0 ? (
              <p className="text-xs text-muted-foreground">لا طلاب مسجّلين</p>
            ) : (
              <ul className="space-y-2">
                {students.map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-muted/40 px-2.5 py-2"
                  >
                    <span className="truncate text-xs font-bold">
                      {s.username || s.email}
                    </span>
                    <button
                      type="button"
                      title="كتم 24 ساعة"
                      onClick={() => mute(s.id)}
                      className={`${teacherBtnOutline} !px-2 !py-1`}
                    >
                      <Ban size={12} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>

        <TeacherFooter />
      </div>
    </TeacherShell>
  );
}
