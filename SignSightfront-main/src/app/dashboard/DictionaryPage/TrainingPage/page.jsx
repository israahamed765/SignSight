"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/src/app/providers/AuthProvider";

/** رفع فيديوهات تدريب القاموس انتقل لبوابة الأستاذ */
export default function TrainingPageRedirect() {
  const router = useRouter();
  const { isTeacher, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (isTeacher) {
      router.replace("/teacher/training");
    } else {
      router.replace("/dashboard/DictionaryPage");
    }
  }, [isTeacher, loading, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground" dir="rtl">
      جاري التحويل… تدريب القاموس أصبح ضمن بوابة الأستاذ.
    </div>
  );
}
