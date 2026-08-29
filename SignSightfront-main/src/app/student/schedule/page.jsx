"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** توجيه قديم: الجدول أصبح ضمن الجلسات المباشرة */
export default function StudentScheduleRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/student/sessions");
  }, [router]);
  return (
    <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
      جاري التحويل إلى الجلسات المباشرة...
    </div>
  );
}
