"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Users } from "lucide-react";
import { usePathname } from "next/navigation";
import { fetchNotifications } from "@/lib/classroomApi";

const btnClass =
  "fixed bottom-5 left-5 z-[998] flex items-center gap-2 rounded-full bg-primary text-primary-foreground pl-3 pr-4 py-2.5 shadow-lg shadow-primary/25 text-xs sm:text-sm font-black max-w-[300px] transition-all duration-200 hover:opacity-90 hover:scale-[1.03] hover:shadow-xl hover:shadow-primary/35 active:scale-[0.98]";

/**
 * أسفل اليسار — نفس شكل الزر في الحالتين + تغيير خفيف عند مرور الماوس
 */
export default function StudentLearnInvite() {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  const inStudentClass = pathname?.startsWith("/student");

  useEffect(() => {
    if (inStudentClass) return;
    fetchNotifications()
      .then((list) => setUnread((list || []).filter((n) => !n.read).length))
      .catch(() => {});
  }, [inStudentClass]);

  if (inStudentClass) {
    return (
      <Link href="/dashboard" className={`${btnClass} group`}>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/15 transition-transform duration-200 group-hover:scale-110">
          <BookOpen size={16} />
        </span>
        <span className="leading-tight text-right">التعلم الذاتي</span>
      </Link>
    );
  }

  return (
    <Link href="/student" className={`${btnClass} group`}>
      <span className="relative flex size-8 shrink-0 items-center justify-center rounded-full bg-white/15 transition-transform duration-200 group-hover:scale-110">
        <Users size={16} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-red-500 ring-2 ring-primary" />
        )}
      </span>
      <span className="leading-tight text-right">تعلم من الأستاذ</span>
    </Link>
  );
}
