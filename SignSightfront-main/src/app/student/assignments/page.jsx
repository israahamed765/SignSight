"use client";

import { useEffect, useState } from "react";
import { toast, Toaster } from "react-hot-toast";
import {
  ClipboardList,
  Upload,
  CheckCircle2,
  Clock,
} from "lucide-react";
import StudentShell from "../_components/StudentShell";
import {
  fetchStudentAssignments,
  submitStudentAssignment,
} from "@/lib/classroomApi";
import { mediaUrl } from "@/lib/config";
import { deferEffectWork } from "@/src/lib/useIsClient";

function formatDue(iso) {
  if (!iso) return "بدون موعد";
  return new Date(iso).toLocaleString("ar", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function StudentAssignmentsPage() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState(null);
  const [textAnswer, setTextAnswer] = useState("");
  const [videoFile, setVideoFile] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const data = await fetchStudentAssignments();
      setList(Array.isArray(data) ? data : []);
    } catch {
      toast.error("تعذر جلب الواجبات");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    deferEffectWork(() => {
      void load();
    });
  }, []);

  const onSubmit = async (assignmentId) => {
    setBusy(true);
    try {
      await submitStudentAssignment(assignmentId, {
        textAnswer,
        videoFile,
      });
      toast.success("تم تسليم الواجب");
      setActiveId(null);
      setTextAnswer("");
      setVideoFile(null);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.error?.message || "فشل التسليم");
    } finally {
      setBusy(false);
    }
  };

  return (
    <StudentShell
      title="الواجبات والتمارين"
      subtitle="مطلوب من أستاذك — سلّمي فيديو أو إجابة نصية واطلعي على الدرجة"
      icon={ClipboardList}
    >
      <Toaster position="top-center" />

      {loading ? (
        <p className="text-sm text-muted-foreground">جاري التحميل...</p>
      ) : list.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          لا واجبات منشورة حالياً.
        </div>
      ) : (
        <div className="space-y-4">
          {list.map((a) => {
            const sub = a.submission;
            const open = activeId === a.id;
            return (
              <article
                key={a.id}
                className="rounded-3xl border border-border bg-card p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-black">{a.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {a.teacher?.username || "الأستاذ"} · التسليم: {formatDue(a.dueAt)} · من{" "}
                      {a.maxScore || 100}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black ${
                      sub?.status === "graded"
                        ? "bg-emerald-500/15 text-emerald-700"
                        : sub
                          ? "bg-primary/15 text-primary"
                          : "bg-amber-500/15 text-amber-800"
                    }`}
                  >
                    {sub?.status === "graded" ? (
                      <>
                        <CheckCircle2 size={12} /> مصحّح · {sub.score}/{a.maxScore || 100}
                      </>
                    ) : sub ? (
                      <>
                        <Upload size={12} /> تم التسليم
                      </>
                    ) : (
                      <>
                        <Clock size={12} /> بانتظار التسليم
                      </>
                    )}
                  </span>
                </div>

                {a.instructions ? (
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                    {a.instructions}
                  </p>
                ) : null}

                {sub?.status === "graded" ? (
                  <div className="mt-4 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                    <p className="text-sm font-black text-emerald-800 dark:text-emerald-200">
                      درجة: {sub.score}/{a.maxScore || 100}
                    </p>
                    {sub.teacherFeedback ? (
                      <p className="mt-2 text-sm whitespace-pre-wrap">{sub.teacherFeedback}</p>
                    ) : null}
                    {sub.feedbackMediaUrl ? (
                      <a
                        href={mediaUrl(sub.feedbackMediaUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-block text-xs font-bold text-primary hover:underline"
                      >
                        ملاحظة الوسائط من الأستاذ
                      </a>
                    ) : null}
                  </div>
                ) : null}

                {sub?.videoUrl || sub?.textAnswer ? (
                  <div className="mt-3 text-xs text-muted-foreground">
                    تسليمك:{" "}
                    {sub.videoUrl ? (
                      <a
                        href={mediaUrl(sub.videoUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="font-bold text-primary"
                      >
                        فيديو
                      </a>
                    ) : null}
                    {sub.textAnswer ? ` · ${sub.textAnswer.slice(0, 80)}` : null}
                  </div>
                ) : null}

                {sub?.status !== "graded" ? (
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveId(open ? null : a.id);
                        setTextAnswer(sub?.textAnswer || "");
                        setVideoFile(null);
                      }}
                      className="rounded-xl bg-primary/10 px-4 py-2 text-xs font-black text-primary"
                    >
                      {open ? "إغلاق" : sub ? "تعديل التسليم" : "تسليم الواجب"}
                    </button>

                    {open ? (
                      <div className="mt-3 space-y-3 rounded-2xl border border-border bg-muted/20 p-4">
                        <textarea
                          value={textAnswer}
                          onChange={(e) => setTextAnswer(e.target.value)}
                          rows={3}
                          placeholder="إجابة نصية (اختياري)"
                          className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary/40"
                        />
                        <label className="block text-xs font-bold text-muted-foreground">
                          فيديو التسليم
                          <input
                            type="file"
                            accept="video/*"
                            className="mt-1 block w-full text-sm"
                            onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                          />
                        </label>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onSubmit(a.id)}
                          className="rounded-xl bg-primary px-4 py-2.5 text-sm font-black text-primary-foreground disabled:opacity-50"
                        >
                          {busy ? "جاري الرفع..." : "إرسال التسليم"}
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </StudentShell>
  );
}
