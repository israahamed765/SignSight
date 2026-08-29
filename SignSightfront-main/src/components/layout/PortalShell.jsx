"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  LogOut,
  Menu,
  X,
  Users,
} from "lucide-react";
import SignSightLogo from "@/components/SignSightLogo";
import AppImage from "@/components/AppImage";
import StudentLearnInvite from "@/components/StudentLearnInvite";
import { getUserDisplayName } from "@/lib/config";
import { usePortalGate } from "@/src/lib/usePortalGate";
import { usePortalBadges } from "@/lib/usePortalBadges";

const TEACHER_LINKS = [
  { href: "/teacher/dashboard", label: "لوحة الأستاذ", exact: true },
  { href: "/teacher/lessons", label: "الدروس" },
  { href: "/teacher/assignments", label: "الواجبات" },
  { href: "/teacher/sessions", label: "الجلسات المباشرة" },
  { href: "/teacher/training", label: "تدريب القاموس" },
  { href: "/teacher/live-translate", label: "الترجمة المباشرة" },
  { href: "/teacher/chat", label: "مجتمع الصف", badge: "chat" },
  { href: "/teacher/students", label: "طلابي" },
];

function NavBadge({ count, dot = false }) {
  if (dot) {
    if (!count) return null;
    return (
      <span
        className="absolute -left-0.5 -top-0.5 size-2.5 rounded-full bg-rose-500 ring-2 ring-card"
        aria-hidden
      />
    );
  }
  if (!count || count < 1) return null;
  const label = count > 99 ? "99+" : String(count);
  return (
    <span className="absolute -left-1 -top-1 flex min-w-[1.1rem] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black leading-none text-white ring-2 ring-card">
      {label}
    </span>
  );
}

const TEACHER_HEADER_STYLE = {
  width: "100%",
  maxWidth: "1300px",
  marginInline: "auto",
};

const TEACHER_CONTENT_STYLE = {
  width: "100%",
  maxWidth: "1300px",
  marginInline: "auto",
};

function TeacherAvatar({ user }) {
  const name = getUserDisplayName(user);
  const initial = name.charAt(0).toUpperCase();
  const avatarUrl = user?.teacherAvatarUrl;

  if (avatarUrl) {
    return (
      <AppImage
        src={avatarUrl}
        alt={name}
        width={36}
        height={36}
        className="size-9 rounded-full border border-border object-cover"
      />
    );
  }

  return (
    <span className="flex size-9 items-center justify-center rounded-full bg-primary/15 text-sm font-black text-primary">
      {initial}
    </span>
  );
}

export function TeacherShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, ready } = usePortalGate({
    expectedRole: "teacher",
    loginPath: "/teacher/login",
    wrongRolePath: "/dashboard",
  });
  const [open, setOpen] = useState(false);
  const { hasUnreadChat } = usePortalBadges({
    enabled: ready && Boolean(user?.id),
    userId: user?.id,
  });

  const isActive = (href, exact) =>
    exact ? pathname === href : pathname === href || pathname?.startsWith(`${href}/`);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        جاري التحقق من حساب الأستاذ...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground" dir="rtl">
      <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur">
        <div
          className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6"
          style={TEACHER_HEADER_STYLE}
        >
          <div className="flex items-center gap-2.5">
            <SignSightLogo className="size-10" />
            <div>
              <p className="font-black leading-tight text-primary">SignSight</p>
              <p className="text-[10px] font-bold text-muted-foreground">لوحة الأستاذ</p>
            </div>
          </div>

          <nav className="hidden items-center gap-1 md:flex">
            {TEACHER_LINKS.map((link) => {
              const active = isActive(link.href, link.exact);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative px-3 py-2 text-sm font-bold transition-colors ${
                    active
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span className="relative inline-flex items-center">
                    {link.label}
                    {link.badge === "chat" ? (
                      <NavBadge count={hasUnreadChat ? 1 : 0} dot />
                    ) : null}
                  </span>
                  {active ? (
                    <span className="absolute inset-x-2 -bottom-[17px] h-0.5 rounded-full bg-primary" />
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 sm:flex">
              <TeacherAvatar user={user} />
              <div className="text-right">
                <p className="max-w-[140px] truncate text-xs font-bold">
                  {getUserDisplayName(user)}
                </p>
                <p className="text-[10px] text-muted-foreground">أستاذ معتمد</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                logout();
                router.push("/teacher/login");
              }}
              className="rounded-lg p-2 text-muted-foreground transition hover:bg-muted"
              aria-label="خروج"
            >
              <LogOut size={18} />
            </button>
            <button
              type="button"
              className="rounded-lg p-2 hover:bg-muted md:hidden"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {open ? (
          <div
            className="space-y-1 border-t border-border bg-card px-4 py-3 sm:px-6 md:hidden"
            style={TEACHER_HEADER_STYLE}
          >
            {TEACHER_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={`relative block rounded-xl px-3 py-2.5 text-sm font-bold ${
                  isActive(link.href, link.exact)
                    ? "bg-primary/10 text-primary"
                    : "hover:bg-muted"
                }`}
              >
                <span className="relative inline-flex items-center">
                  {link.label}
                  {link.badge === "chat" ? (
                    <NavBadge count={hasUnreadChat ? 1 : 0} dot />
                  ) : null}
                </span>
              </Link>
            ))}
          </div>
        ) : null}
      </header>

      <main className="px-4 py-6 sm:px-6" style={TEACHER_CONTENT_STYLE}>
        {children}
      </main>
    </div>
  );
}

const STUDENT_TOP_LINKS = [
  { href: "/student", label: "لوحة التحكم", exact: true },
  { href: "/student/lessons", label: "الدروس المسجّلة" },
  { href: "/student/sessions", label: "الجلسات المباشرة" },
  { href: "/student/assignments", label: "الواجبات" },
  { href: "/student/chat", label: "مجتمع الصف", badge: "chat" },
  { href: "/student/teachers", label: "أستاذي" },
  { href: "/student/notifications", label: "الإشعارات", badge: "notifications" },
];

export function StudentShell({
  children,
  title = "تعلم من الأستاذ",
  subtitle = "لوحة · دروس · جلسات · واجبات · مجتمع الصف",
  icon: Icon = Users,
  actions = null,
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout, ready } = usePortalGate({
    expectedRole: "student",
    loginPath: "/login",
    wrongRolePath: "/teacher/dashboard",
  });
  const { unreadNotifications, hasUnreadChat } = usePortalBadges({
    enabled: ready && Boolean(user?.id),
    userId: user?.id,
  });

  const isActive = (href, exact) =>
    exact ? pathname === href : pathname === href || pathname?.startsWith(`${href}/`);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground text-sm">
        جاري التحقق...
      </div>
    );
  }

  const displayName = getUserDisplayName(user);
  const avatarSeed = encodeURIComponent(user?.username || user?.email || "student");

  const renderStudentLink = (href, label, exact, badge, extraClass = "") => {
    const active = isActive(href, exact);
    return (
      <Link
        key={href}
        href={href}
        className={`${extraClass} relative ${
          active
            ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
        }`}
      >
        <span className="relative inline-flex items-center">
          {label}
          {badge === "notifications" ? (
            <NavBadge count={unreadNotifications} />
          ) : null}
          {badge === "chat" ? <NavBadge count={hasUnreadChat ? 1 : 0} dot /> : null}
        </span>
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-background text-foreground" dir="rtl">
      <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur">
        <div className="student-shell-header flex h-16 items-center justify-between gap-3">
          <div className="flex shrink-0 items-center gap-2.5">
            <SignSightLogo className="size-10" />
            <p className="font-black text-primary text-lg">SignSight</p>
          </div>

          <nav className="hidden min-w-0 flex-1 items-center justify-center gap-1 overflow-x-auto lg:flex">
            {STUDENT_TOP_LINKS.map(({ href, label, exact, badge }) =>
              renderStudentLink(
                href,
                label,
                exact,
                badge,
                "shrink-0 rounded-full px-3 py-2 text-sm font-bold transition-all"
              )
            )}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden sm:flex items-center gap-2 rounded-full border border-border bg-muted/40 py-1 pl-1 pr-3">
              <div className="relative size-8 overflow-hidden rounded-full bg-muted">
                <AppImage
                  src={`https://ui-avatars.com/api/?name=${avatarSeed}&background=0d9488&color=fff`}
                  alt={displayName}
                  fill
                  className="object-cover"
                />
              </div>
              <span className="max-w-[90px] truncate text-xs font-bold">{displayName}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                logout();
                router.push("/login");
              }}
              className="rounded-xl p-2 text-muted-foreground transition hover:bg-muted"
              aria-label="خروج"
            >
              <LogOut size={18} />
            </button>
            <button
              type="button"
              className="rounded-xl p-2 hover:bg-muted lg:hidden"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="القائمة"
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {mobileOpen ? (
          <div className="student-shell-header space-y-1 border-t border-border bg-card py-3 lg:hidden">
            {STUDENT_TOP_LINKS.map(({ href, label, exact, badge }) => (
              <span key={href} onClick={() => setMobileOpen(false)}>
                {renderStudentLink(
                  href,
                  label,
                  exact,
                  badge,
                  `block rounded-xl px-3 py-2.5 text-sm font-bold ${
                    isActive(href, exact) ? "bg-primary/10 text-primary" : "hover:bg-muted"
                  }`
                )}
              </span>
            ))}
            <Link
              href="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="block rounded-xl px-3 py-2.5 text-sm font-bold text-muted-foreground hover:bg-muted"
            >
              التعلم الذاتي
            </Link>
          </div>
        ) : null}
      </header>

      <div className="student-shell-content" role="main">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-primary/12 text-primary">
              <Icon size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{title}</h1>
              {subtitle ? (
                <p className="mt-1 max-w-xl text-sm text-muted-foreground">{subtitle}</p>
              ) : null}
            </div>
          </div>
          {actions}
        </div>

        <div className="min-h-[360px] w-full">{children}</div>
      </div>

      <StudentLearnInvite />
    </div>
  );
}

/** @deprecated استخدم TeacherShell أو StudentShell مباشرة */
export default function PortalShell({ variant = "student", ...props }) {
  if (variant === "teacher") {
    return <TeacherShell {...props} />;
  }
  return <StudentShell {...props} />;
}
