"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast, Toaster } from "react-hot-toast";
import {
  BookOpen,
  CalendarPlus,
  ClipboardList,
  Clock,
  MessageCircle,
  Plus,
  Users,
  Video,
} from "lucide-react";
import TeacherShell from "../_components/TeacherShell";
import {
  TeacherFooter,
  TeacherPageHeader,
  TeacherStatCard,
  teacherBtnOutline,
  teacherBtnPrimary,
} from "../_components/teacherUi";
import { fetchTeacherDashboardStats } from "@/lib/classroomApi";
import { useAuth } from "@/src/app/providers/AuthProvider";
import { getUserDisplayName } from "@/lib/config";
import { deferEffectWork } from "@/src/lib/useIsClient";

export default function TeacherDashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    deferEffectWork(() => {
      fetchTeacherDashboardStats()
        .then(setStats)
        .catch(() => toast.error("تعذر تحميل الإحصائيات"));
    });
  }, []);

  const next = stats?.nextSession;
  const recentChat = stats?.recentChat || [];

  return (
    <TeacherShell>
      <Toaster position="top-center" />
      <div className="mx-auto w-full max-w-[1300px] space-y-8">
        <TeacherPageHeader
          title={`مرحباً بعودتك، ${getUserDisplayName(user)}`}
          subtitle="درّبي القاموس، اختبري الترجمة المباشرة، وتابعي دروس وواجبات الصم وغير الصم."
          actions={
            <>
              <Link href="/teacher/training" className={teacherBtnPrimary}>
                <Video size={16} />
                تدريب القاموس
              </Link>
              <Link href="/teacher/live-translate" className={teacherBtnOutline}>
                ترجمة مباشرة
              </Link>
              <Link href="/teacher/assignments" className={teacherBtnOutline}>
                <Plus size={16} />
                واجب جديد
              </Link>
              <Link href="/teacher/sessions" className={teacherBtnOutline}>
                <CalendarPlus size={16} />
                جدولة جلسة
              </Link>
            </>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <TeacherStatCard
            label="بانتظار التصحيح"
            value={stats?.pendingGrading ?? "—"}
            hint="واجبات مسلّمة"
            icon={ClipboardList}
            tone="primary"
          />
          <TeacherStatCard
            label="الطلاب"
            value={stats?.studentCount ?? "—"}
            icon={Users}
            tone="green"
          />
          <TeacherStatCard
            label="الدروس"
            value={stats?.lessonCount ?? "—"}
            icon={BookOpen}
            tone="purple"
          />
          <TeacherStatCard
            label="الواجبات"
            value={stats?.assignmentCount ?? "—"}
            icon={ClipboardList}
            tone="pink"
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-primary/25 bg-primary/5 p-5">
            <h2 className="mb-3 inline-flex items-center gap-2 text-lg font-black">
              <Video size={18} className="text-primary" />
              البث القادم
            </h2>
            {next ? (
              <div className="space-y-3">
                <p className="text-xl font-black">{next.title}</p>
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Clock size={14} />
                  {next.scheduledAt
                    ? new Date(next.scheduledAt).toLocaleString("ar")
                    : "—"}
                  {next.status === "live" ? " · مباشر الآن" : ""}
                </p>
                <Link
                  href={`/teacher/room/${next.documentId || next.id}`}
                  className={teacherBtnPrimary}
                >
                  فتح غرفة البث
                </Link>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                لا جلسة قادمة —{" "}
                <Link href="/teacher/sessions" className="font-bold text-primary">
                  جدولي الآن
                </Link>
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 text-lg font-black">
                <MessageCircle size={18} className="text-primary" />
                أحدث رسائل الصف
              </h2>
              <Link href="/teacher/chat" className="text-xs font-bold text-primary">
                فتح الشات
              </Link>
            </div>
            {recentChat.length === 0 ? (
              <p className="text-sm text-muted-foreground">لا رسائل بعد</p>
            ) : (
              <ul className="space-y-2">
                {recentChat.map((m) => (
                  <li key={m.id} className="rounded-xl bg-muted/40 px-3 py-2 text-sm">
                    <span className="font-black">{m.sender?.username || "طالب"}: </span>
                    <span className="text-muted-foreground">
                      {(m.body || "[وسائط]").slice(0, 80)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <TeacherFooter />
      </div>
    </TeacherShell>
  );
}
