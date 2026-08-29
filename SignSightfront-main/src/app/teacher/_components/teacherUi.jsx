"use client";

import { Lock } from "lucide-react";

export const teacherBtnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-all duration-200 hover:opacity-90 hover:scale-[1.02] hover:shadow-md hover:shadow-primary/25 active:scale-[0.98]";

export const teacherBtnOutline =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-bold text-foreground transition-all duration-200 hover:bg-muted hover:border-primary/30 active:scale-[0.98]";

export function LevelBadge({ level }) {
  const styles = {
    مبتدئ: "bg-primary/10 text-primary",
    متوسط: "bg-secondary text-secondary-foreground",
    متقدم: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  };
  return (
    <span
      className={`inline-flex rounded-lg px-2.5 py-1 text-[11px] font-bold ${styles[level] || "bg-muted text-muted-foreground"}`}
    >
      {level || "—"}
    </span>
  );
}

export function TeacherPageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{title}</h1>
        {subtitle ? (
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function TeacherStatCard({ label, value, hint, icon: Icon, tone = "primary" }) {
  const tones = {
    primary: "bg-primary/10 text-primary",
    green: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    purple: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
    pink: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-black text-foreground">{value}</p>
          {hint ? (
            <p className="mt-2 inline-flex rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              {hint}
            </p>
          ) : null}
        </div>
        {Icon ? (
          <span
            className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${tones[tone] || tones.primary}`}
          >
            <Icon size={20} />
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function TeacherFooter() {
  const now = new Date().toLocaleString("ar", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <footer className="mt-10 flex flex-col gap-2 border-t border-border pt-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
      <p className="flex items-center gap-1.5">
        <Lock size={14} />
        بيئة تعليمية آمنة ومشفرة
      </p>
      <p dir="ltr">{now}</p>
    </footer>
  );
}

export function TeacherInput({ className = "", ...props }) {
  return (
    <input
      className={`h-11 w-full rounded-xl border border-border bg-input px-3 text-sm outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/20 ${className}`}
      {...props}
    />
  );
}

export function TeacherTextarea({ className = "", ...props }) {
  return (
    <textarea
      className={`min-h-[90px] w-full rounded-xl border border-border bg-input px-3 py-2.5 text-sm outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/20 ${className}`}
      {...props}
    />
  );
}

export function TeacherSelect({ className = "", children, ...props }) {
  return (
    <select
      className={`h-11 w-full rounded-xl border border-border bg-input px-3 text-sm outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/20 ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}
