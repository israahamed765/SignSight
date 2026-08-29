"use client";

import { useEffect, useMemo, useState } from "react";
import { toast, Toaster } from "react-hot-toast";
import { Filter, Search, TrendingUp, UserPlus, Users } from "lucide-react";
import TeacherShell from "../_components/TeacherShell";
import {
  TeacherFooter,
  TeacherInput,
  TeacherPageHeader,
  TeacherSelect,
  TeacherStatCard,
  teacherBtnOutline,
  teacherBtnPrimary,
} from "../_components/teacherUi";
import { addStudentToTeacher, fetchTeacherStudents } from "@/lib/classroomApi";
import { deferEffectWork } from "@/src/lib/useIsClient";

function StudentAvatar({ name }) {
  const initial = (name || "?").charAt(0).toUpperCase();
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-black text-primary">
      {initial}
    </span>
  );
}

function progressForStudent(row) {
  if (row.enrolledWithMe) return 72;
  if (row.enrolledWithOther) return 45;
  return 18;
}

export default function TeacherStudentsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const load = async () => {
    setLoading(true);
    try {
      setRows(await fetchTeacherStudents());
    } catch {
      toast.error("تعذر جلب الطلاب");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    deferEffectWork(() => {
      void load();
    });
  }, []);

  const enrolledCount = rows.filter((r) => r.enrolledWithMe).length;
  const takenCount = rows.filter((r) => r.enrolledWithOther).length;
  const monthNew = rows.filter((r) => {
    if (!r.createdAt) return false;
    const d = new Date(r.createdAt);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;

  const filtered = useMemo(() => {
    let list = [...rows];
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (r) =>
          r.username?.toLowerCase().includes(q) || r.email?.toLowerCase().includes(q)
      );
    }
    if (statusFilter === "mine") list = list.filter((r) => r.enrolledWithMe);
    if (statusFilter === "other") list = list.filter((r) => r.enrolledWithOther);
    if (statusFilter === "available") list = list.filter((r) => !r.enrolledWithMe && !r.enrolledWithOther);
    return list;
  }, [rows, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const onAdd = async (studentId) => {
    setBusyId(studentId);
    try {
      const res = await addStudentToTeacher(studentId);
      toast.success(
        res.already ? "الطالب موجود مسبقاً في قائمتك" : "تم ضم الطالب — سيستلم إشعارات جلساتك"
      );
      await load();
    } catch (err) {
      toast.error(err.response?.data?.error?.message || "فشل إضافة الطالب");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <TeacherShell>
      <Toaster position="top-center" />
      <div className="space-y-6 mx-auto w-full max-w-[1300px]">
        <div className="grid gap-4 sm:grid-cols-3">
          <TeacherStatCard
            label="إجمالي الطلاب النشطين"
            value={rows.length}
            icon={Users}
            tone="primary"
          />
          <TeacherStatCard
            label="متوسط الإنجاز"
            value={enrolledCount ? "68%" : "—"}
            icon={TrendingUp}
            tone="green"
          />
          <TeacherStatCard
            label="طلاب جدد هذا الشهر"
            value={monthNew > 0 ? `+${monthNew}` : "0"}
            icon={UserPlus}
            tone="pink"
          />
        </div>

        <TeacherPageHeader
          title="الطلاب"
          subtitle="إدارة ومتابعة تقدم طلابك المسجّلين في النظام."
          actions={
            <>
              <button type="button" className={teacherBtnPrimary} onClick={() => { setStatusFilter("available"); setPage(1); }}>
                <UserPlus size={16} />
                إضافة لمجموعة
              </button>
              <button
                type="button"
                className={teacherBtnOutline}
                onClick={() => toast.success("سيتم إرسال الرسالة للطلاب المضافين عندك")}
              >
                إرسال رسالة جماعية
              </button>
            </>
          }
        />

        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="grid gap-3 lg:grid-cols-[1fr_auto_auto_auto]">
            <div className="relative">
              <Search
                size={16}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <TeacherInput
                className="pr-9"
                placeholder="ابحث عن طالب..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <TeacherSelect value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="all">الحالة: الكل</option>
              <option value="mine">عندي</option>
              <option value="other">عند أستاذ آخر</option>
              <option value="available">متاح</option>
            </TeacherSelect>
            <TeacherSelect defaultValue="all">
              <option value="all">جميع المستويات</option>
              <option value="beginner">مبتدئ</option>
              <option value="intermediate">متوسط</option>
            </TeacherSelect>
            <button
              type="button"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-bold hover:bg-muted"
            >
              <Filter size={16} />
              تصفية
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
          <table className="w-full min-w-[920px] text-sm">
            <thead className="bg-muted/40">
              <tr className="text-right">
                <th className="p-3 font-bold">الطالب</th>
                <th className="p-3 font-bold">المستوى</th>
                <th className="p-3 font-bold">نسبة الإنجاز</th>
                <th className="p-3 font-bold">آخر ظهور</th>
                <th className="p-3 font-bold">الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-muted-foreground">
                    جاري التحميل...
                  </td>
                </tr>
              ) : paged.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-muted-foreground">
                    لا يوجد طلاب مطابقون للبحث
                  </td>
                </tr>
              ) : (
                paged.map((row) => {
                  const progress = progressForStudent(row);
                  return (
                    <tr
                      key={row.id}
                      className={`border-t border-border ${row.enrolledWithOther ? "opacity-80" : ""}`}
                    >
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          <StudentAvatar name={row.username} />
                          <div>
                            <p className="font-bold">{row.username || "—"}</p>
                            <p className="text-xs text-muted-foreground" dir="ltr">
                              {row.email || "—"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3">
                        <span className="rounded-lg bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary">
                          {row.enrolledWithMe ? "متابع" : row.enrolledWithOther ? "محجوز" : "جديد"}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="min-w-[120px]">
                          <p className="mb-1 text-xs font-bold">{progress}%</p>
                          <div className="h-2 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary transition-all"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="p-3 text-muted-foreground">
                        {row.createdAt
                          ? new Date(row.createdAt).toLocaleDateString("ar")
                          : "—"}
                      </td>
                      <td className="p-3">
                        {row.enrolledWithMe ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary">
                            مضاف عندك
                          </span>
                        ) : row.enrolledWithOther ? (
                          <span className="text-xs font-bold text-amber-700 dark:text-amber-400">
                            مضاف عند «{row.otherTeacherName}»
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => onAdd(row.id)}
                            className="rounded-lg border border-primary px-3 py-1.5 text-xs font-bold text-primary transition hover:bg-primary hover:text-primary-foreground disabled:opacity-50"
                          >
                            {busyId === row.id ? "..." : "ضم"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted-foreground">
            عرض {paged.length} من أصل {filtered.length} طالب · عندك: {enrolledCount} · عند آخرين:{" "}
            {takenCount}
          </p>
          <div className="flex items-center gap-1">
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPage(n)}
                className={`size-9 rounded-lg text-xs font-bold ${
                  safePage === n
                    ? "bg-primary text-primary-foreground"
                    : "border border-border hover:bg-muted"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <TeacherFooter />
      </div>
    </TeacherShell>
  );
}
