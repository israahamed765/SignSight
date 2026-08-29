"use client";

import { useEffect, useState } from "react";
import { toast, Toaster } from "react-hot-toast";
import { ClipboardList, Plus, X } from "lucide-react";
import TeacherShell from "../_components/TeacherShell";
import {
  TeacherFooter,
  TeacherInput,
  TeacherPageHeader,
  TeacherTextarea,
  teacherBtnOutline,
  teacherBtnPrimary,
} from "../_components/teacherUi";
import {
  createTeacherAssignment,
  fetchAssignmentSubmissions,
  fetchTeacherAssignments,
  gradeSubmission,
} from "@/lib/classroomApi";
import { mediaUrl } from "@/lib/config";
import { deferEffectWork } from "@/src/lib/useIsClient";

const EMPTY = {
  title: "",
  instructions: "",
  dueAt: "",
  maxScore: 100,
};

export default function TeacherAssignmentsPage() {
  const [list, setList] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [openCreate, setOpenCreate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(null);
  const [subs, setSubs] = useState([]);
  const [missing, setMissing] = useState([]);
  const [counts, setCounts] = useState({ enrolled: 0, submitted: 0, missing: 0 });
  const [rosterTab, setRosterTab] = useState("submitted");
  const [gradeForm, setGradeForm] = useState({
    submissionId: null,
    score: "",
    teacherFeedback: "",
    feedbackFile: null,
  });

  const load = async () => {
    try {
      setList(await fetchTeacherAssignments());
    } catch {
      toast.error("تعذر جلب الواجبات");
    }
  };

  useEffect(() => {
    deferEffectWork(() => {
      void load();
    });
  }, []);

  const onCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await createTeacherAssignment({
        ...form,
        dueAt: form.dueAt ? new Date(form.dueAt).toISOString() : null,
        maxScore: Number(form.maxScore) || 100,
      });
      toast.success("تم إنشاء الواجب");
      setForm(EMPTY);
      setOpenCreate(false);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.error?.message || "فشل الإنشاء");
    } finally {
      setBusy(false);
    }
  };

  const openSubmissions = async (assignment) => {
    setActive(assignment);
    setRosterTab("submitted");
    try {
      const roster = await fetchAssignmentSubmissions(assignment.id);
      setSubs(roster.submitted || []);
      setMissing(roster.missing || []);
      setCounts(roster.counts || { enrolled: 0, submitted: 0, missing: 0 });
    } catch {
      toast.error("تعذر جلب التسليمات");
      setSubs([]);
      setMissing([]);
      setCounts({ enrolled: 0, submitted: 0, missing: 0 });
    }
  };

  const onGrade = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await gradeSubmission(gradeForm.submissionId, {
        score: Number(gradeForm.score),
        teacherFeedback: gradeForm.teacherFeedback,
        feedbackFile: gradeForm.feedbackFile,
      });
      toast.success("تم حفظ التصحيح");
      setGradeForm({
        submissionId: null,
        score: "",
        teacherFeedback: "",
        feedbackFile: null,
      });
      if (active) await openSubmissions(active);
    } catch (err) {
      toast.error(err.response?.data?.error?.message || "فشل التصحيح");
    } finally {
      setBusy(false);
    }
  };

  return (
    <TeacherShell>
      <Toaster position="top-center" />
      <div className="mx-auto w-full max-w-[1100px] space-y-6">
        <TeacherPageHeader
          title="الواجبات والتصحيح"
          subtitle="أنشئي واجباً، راجعي تسليمات الطلاب، وأعطي درجة مع ملاحظة"
          actions={
            <button
              type="button"
              onClick={() => setOpenCreate(true)}
              className={teacherBtnPrimary}
            >
              <Plus size={16} />
              واجب جديد
            </button>
          }
        />

        {openCreate ? (
          <form
            onSubmit={onCreate}
            className="space-y-4 rounded-3xl border border-border bg-card p-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black">إنشاء واجب</h3>
              <button type="button" onClick={() => setOpenCreate(false)}>
                <X size={18} />
              </button>
            </div>
            <TeacherInput
              label="العنوان"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
            <TeacherTextarea
              label="تعليمات الواجب"
              value={form.instructions}
              onChange={(e) => setForm({ ...form, instructions: e.target.value })}
              rows={4}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <TeacherInput
                label="موعد التسليم"
                type="datetime-local"
                value={form.dueAt}
                onChange={(e) => setForm({ ...form, dueAt: e.target.value })}
              />
              <TeacherInput
                label="الدرجة الكاملة"
                type="number"
                min={1}
                value={form.maxScore}
                onChange={(e) => setForm({ ...form, maxScore: e.target.value })}
              />
            </div>
            <button type="submit" disabled={busy} className={teacherBtnPrimary}>
              {busy ? "جاري الحفظ..." : "نشر الواجب"}
            </button>
          </form>
        ) : null}

        <div className="space-y-3">
          {list.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
              <ClipboardList className="mx-auto mb-2 opacity-40" size={36} />
              لا واجبات بعد — أنشئي أول واجب لطلابك.
            </div>
          ) : (
            list.map((a) => (
              <article
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4"
              >
                <div>
                  <h3 className="font-black">{a.title}</h3>
                  <p className="text-xs text-muted-foreground">
                    {a.status === "published" ? "منشور" : "مسودة"} · من {a.maxScore || 100}
                    {a.dueAt
                      ? ` · ${new Date(a.dueAt).toLocaleString("ar")}`
                      : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openSubmissions(a)}
                  className={teacherBtnOutline}
                >
                  التسليمات
                </button>
              </article>
            ))
          )}
        </div>

        {active ? (
          <section className="space-y-4 rounded-3xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-black">متابعة الواجب: {active.title}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  سلّموا {counts.submitted} من {counts.enrolled} · لم يسلّموا {counts.missing}
                </p>
              </div>
              <button type="button" onClick={() => setActive(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="flex gap-2 rounded-2xl border border-border bg-muted/30 p-1">
              {[
                { id: "submitted", label: `سلّموا (${counts.submitted})` },
                { id: "missing", label: `لم يسلّموا (${counts.missing})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRosterTab(tab.id)}
                  className={`flex-1 rounded-xl px-3 py-2 text-xs font-black transition ${
                    rosterTab === tab.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {rosterTab === "missing" ? (
              missing.length === 0 ? (
                <p className="text-sm text-emerald-600 dark:text-emerald-400">
                  ممتاز — كل الطلاب المسجّلين سلّموا الواجب.
                </p>
              ) : (
                <ul className="space-y-2">
                  {missing.map((s) => (
                    <li
                      key={s.id}
                      className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-bold"
                    >
                      {s.username || s.email || `طالب #${s.id}`}
                      <span className="mt-0.5 block text-[11px] font-medium text-muted-foreground">
                        لم يسلّم بعد
                      </span>
                    </li>
                  ))}
                </ul>
              )
            ) : subs.length === 0 ? (
              <p className="text-sm text-muted-foreground">لا تسليمات بعد</p>
            ) : (
              subs.map((s) => (
                <div
                  key={s.id}
                  className="rounded-2xl border border-border bg-muted/20 p-4"
                >
                  <p className="font-black">{s.student?.username || "طالب"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {s.status === "graded"
                      ? `مصحّح · ${s.score}/${active.maxScore || 100}`
                      : "بانتظار التصحيح"}
                  </p>
                  {s.textAnswer ? (
                    <p className="mt-2 text-sm whitespace-pre-wrap">{s.textAnswer}</p>
                  ) : null}
                  {s.videoUrl ? (
                    <a
                      href={mediaUrl(s.videoUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-block text-xs font-bold text-primary"
                    >
                      مشاهدة فيديو التسليم
                    </a>
                  ) : null}

                  {gradeForm.submissionId === s.id ? (
                    <form onSubmit={onGrade} className="mt-3 space-y-2">
                      <TeacherInput
                        label="الدرجة"
                        type="number"
                        min={0}
                        max={active.maxScore || 100}
                        value={gradeForm.score}
                        onChange={(e) =>
                          setGradeForm({ ...gradeForm, score: e.target.value })
                        }
                        required
                      />
                      <TeacherTextarea
                        label="ملاحظة نصية"
                        value={gradeForm.teacherFeedback}
                        onChange={(e) =>
                          setGradeForm({
                            ...gradeForm,
                            teacherFeedback: e.target.value,
                          })
                        }
                        rows={3}
                      />
                      <label className="block text-xs font-bold">
                        ملاحظة صوت/فيديو (اختياري)
                        <input
                          type="file"
                          accept="audio/*,video/*,image/*"
                          className="mt-1 block w-full text-sm"
                          onChange={(e) =>
                            setGradeForm({
                              ...gradeForm,
                              feedbackFile: e.target.files?.[0] || null,
                            })
                          }
                        />
                      </label>
                      <button type="submit" disabled={busy} className={teacherBtnPrimary}>
                        حفظ التصحيح
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      className="mt-3 text-xs font-black text-primary"
                      onClick={() =>
                        setGradeForm({
                          submissionId: s.id,
                          score: s.score ?? "",
                          teacherFeedback: s.teacherFeedback || "",
                          feedbackFile: null,
                        })
                      }
                    >
                      {s.status === "graded" ? "تعديل التصحيح" : "تصحيح"}
                    </button>
                  )}
                </div>
              ))
            )}
          </section>
        ) : null}

        <TeacherFooter />
      </div>
    </TeacherShell>
  );
}
