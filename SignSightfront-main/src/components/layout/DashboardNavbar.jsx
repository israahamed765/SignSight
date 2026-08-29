"use client";

import { useEffect, useState } from "react";
import { LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import AppImage from "@/components/AppImage";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/src/app/providers/AuthProvider";
import { getUserDisplayName } from "@/lib/config";
import SignSightLogo from "@/components/SignSightLogo";
import StudentLearnInvite from "@/components/StudentLearnInvite";
import { usePortalBadges } from "@/lib/usePortalBadges";

const NAV_LINKS = [
  { href: "/dashboard", label: "الرئيسية", exact: true },
  { href: "/dashboard/SmartDictionary", label: "القاموس الذكي" },
  { href: "/dashboard/DictionaryPage", label: "الترجمة المباشرة", exact: true },
  { href: "/dashboard/SavedSessions", label: "الجلسات المحفوظة" },
  { href: "/dashboard/profile", label: "الملف الشخصي" },
  { href: "/dashboard/Practice", label: "التدريبات" },
];

const STUDENT_CLASS_LINKS = [
  { href: "/student", label: "لوحة التحكم", exact: true },
  { href: "/student/lessons", label: "الدروس المسجّلة" },
  { href: "/student/sessions", label: "الجلسات المباشرة" },
  { href: "/student/assignments", label: "الواجبات" },
  { href: "/student/chat", label: "مجتمع الصف", badge: "chat" },
  { href: "/student/teachers", label: "أستاذي" },
  { href: "/student/notifications", label: "الإشعارات", badge: "notifications" },
];

function NavItem({ label, active = false, badgeCount = 0, badgeDot = false }) {
  return (
    <div
      className={`relative flex w-full cursor-pointer items-center justify-center rounded-xl px-4 py-2.5 transition-all group ${
        active
          ? "bg-primary text-primary-foreground shadow-md shadow-primary/10"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      }`}
    >
      <span className="relative whitespace-nowrap text-sm font-medium">
        {label}
        {badgeDot && badgeCount > 0 ? (
          <span className="absolute -left-2 -top-1 size-2.5 rounded-full bg-rose-500 ring-2 ring-card" />
        ) : null}
        {!badgeDot && badgeCount > 0 ? (
          <span className="absolute -left-3 -top-2 flex min-w-[1.1rem] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black leading-none text-white">
            {badgeCount > 99 ? "99+" : badgeCount}
          </span>
        ) : null}
      </span>
    </div>
  );
}

export default function DashboardNavbar() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();
  const { logout, user, isTeacher } = useAuth();
  const router = useRouter();

  const inStudentClass = pathname?.startsWith("/student");
  const links = inStudentClass ? STUDENT_CLASS_LINKS : NAV_LINKS;
  const { unreadNotifications, hasUnreadChat } = usePortalBadges({
    enabled: inStudentClass && Boolean(user?.id),
    userId: user?.id,
  });

  useEffect(() => {
    if (isTeacher) {
      router.replace("/teacher/dashboard");
    }
  }, [isTeacher, router]);

  const displayName = getUserDisplayName(user);
  const avatarSeed = encodeURIComponent(user?.username || user?.email || "user");

  const isActive = (href, exact = false) =>
    exact ? pathname === href : pathname === href || pathname?.startsWith(`${href}/`);

  const badgeFor = (badge) => {
    if (badge === "notifications") return { count: unreadNotifications, dot: false };
    if (badge === "chat") return { count: hasUnreadChat ? 1 : 0, dot: true };
    return { count: 0, dot: false };
  };

  return (
    <>
      <nav className="fixed left-0 right-0 top-0 z-[999] h-20 overflow-visible border-b border-border bg-card text-card-foreground shadow-sm">
        <div className="relative mx-auto flex h-full max-w-[1400px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <SignSightLogo className="size-12" />
            <div className="block">
              <h1 className="text-lg font-bold leading-tight text-primary sm:text-xl">SignSight</h1>
              <p className="text-[10px] text-muted-foreground">تواصل بلا حدود</p>
            </div>
          </div>

          <div className="hidden items-center gap-2 lg:flex">
            {links.map(({ href, label, exact, badge }) => {
              const b = badgeFor(badge);
              return (
                <Link key={href} href={href}>
                  <NavItem
                    label={label}
                    active={isActive(href, exact)}
                    badgeCount={b.count}
                    badgeDot={b.dot}
                  />
                </Link>
              );
            })}
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <div className="flex items-center gap-3 border-l border-border pl-3 sm:pl-4">
              <div className="hidden text-right xs:block">
                <p className="max-w-[80px] truncate text-xs font-bold">{displayName}</p>
                <p className="text-[10px] text-muted-foreground">مستوى مبتدئ</p>
              </div>
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border-2 border-primary/20 bg-muted relative">
                <AppImage
                  src={`https://ui-avatars.com/api/?name=${avatarSeed}&background=9d4400&color=fff`}
                  alt="Profile"
                  fill
                  className="object-cover"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              className="hidden rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted sm:block"
              aria-label="تسجيل الخروج"
            >
              <LogOut size={20} />
            </button>

            <button
              type="button"
              onClick={() => setIsOpen((v) => !v)}
              className="z-[1001] rounded-lg p-2 text-primary transition-colors hover:bg-primary/10 lg:hidden"
            >
              {isOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>
      </nav>

      {isOpen ? (
        <>
          <button
            type="button"
            aria-label="إغلاق القائمة"
            className="fixed inset-0 top-20 z-[1000] bg-black/40 lg:hidden"
            onClick={() => setIsOpen(false)}
          />
          <div className="fixed bottom-0 left-0 right-0 top-20 z-[1001] overflow-y-auto border-b border-border bg-card lg:hidden">
            <div className="space-y-2 p-4 pb-8">
              {links.map(({ href, label, exact, badge }) => {
                const b = badgeFor(badge);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setIsOpen(false)}
                    className="block w-full"
                  >
                    <NavItem
                      label={label}
                      active={isActive(href, exact)}
                      badgeCount={b.count}
                      badgeDot={b.dot}
                    />
                  </Link>
                );
              })}

              <div className="border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    logout();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-muted py-3 text-sm font-bold text-foreground"
                >
                  <LogOut size={18} />
                  تسجيل الخروج
                </button>
              </div>
            </div>
          </div>
        </>
      ) : null}

      {!isTeacher ? <StudentLearnInvite /> : null}
    </>
  );
}
