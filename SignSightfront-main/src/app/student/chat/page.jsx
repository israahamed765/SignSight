"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast, Toaster } from "react-hot-toast";
import { MessageCircle, Send, Trash2, Image as ImageIcon, Video } from "lucide-react";
import StudentShell from "../_components/StudentShell";
import {
  deleteChatMessage,
  fetchChatMessages,
  postChatMessage,
} from "@/lib/classroomApi";
import { markChatSeen } from "@/lib/chatSeen";
import { mediaUrl } from "@/lib/config";
import { useAuth } from "@/src/app/providers/AuthProvider";
import { deferEffectWork } from "@/src/lib/useIsClient";

export default function StudentChatPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  const load = useCallback(async (silent = false) => {
    try {
      const { messages: list } = await fetchChatMessages();
      setMessages(list || []);
      if (user?.id) {
        markChatSeen(user.id);
      }
    } catch (err) {
      if (!silent) {
        toast.error(err.response?.data?.error?.message || "تعذر فتح مجتمع الصف");
      }
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    deferEffectWork(() => {
      void load();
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

  return (
    <StudentShell
      title="مجتمع الصف"
      subtitle="دردشة طلاب أستاذك فقط — نص وصور وفيديوهات قصيرة للتدرّب"
      icon={MessageCircle}
    >
      <Toaster position="top-center" />

      <div className="flex h-[min(70vh,640px)] flex-col overflow-hidden rounded-3xl border border-border bg-card">
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {loading ? (
            <p className="text-sm text-muted-foreground">جاري التحميل...</p>
          ) : messages.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              لا رسائل بعد — ابدئي المحادثة مع زملائك.
            </p>
          ) : (
            messages.map((m) => {
              const mine = Number(m.sender?.id || m.sender) === Number(user?.id);
              return (
                <div
                  key={m.id}
                  className={`flex ${mine ? "justify-start" : "justify-end"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${
                      mine
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-foreground"
                    }`}
                  >
                    <p className="mb-1 text-[10px] font-black opacity-80">
                      {m.sender?.username || "مشارك"}
                      {m.sender?.accountType === "teacher" ? " · أستاذ" : ""}
                    </p>
                    {m.body ? <p className="whitespace-pre-wrap">{m.body}</p> : null}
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
                    {mine ? (
                      <button
                        type="button"
                        onClick={() => remove(m.id)}
                        className="mt-1 inline-flex items-center gap-1 text-[10px] opacity-80 hover:opacity-100"
                      >
                        <Trash2 size={10} /> حذف
                      </button>
                    ) : null}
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
              <ImageIcon size={12} />
              صورة
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border px-2 py-1.5 text-[11px] font-bold">
              <Video size={12} />
              فيديو
              <input
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
            {file ? (
              <span className="truncate text-[11px] text-muted-foreground">{file.name}</span>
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
              placeholder="اكتبي رسالة..."
              className="h-11 flex-1 rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary/40"
            />
            <button
              type="button"
              disabled={sending}
              onClick={() => void send()}
              className="inline-flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground disabled:opacity-50"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      </div>
    </StudentShell>
  );
}
