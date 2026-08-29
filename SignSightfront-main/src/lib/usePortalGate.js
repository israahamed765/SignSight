"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/src/app/providers/AuthProvider";
import { isTeacherAccount } from "@/lib/classroomApi";

/**
 * حماية مسارات الأستاذ/الطالب — redirect عند غياب JWT أو دور خاطئ.
 */
export function usePortalGate({
  expectedRole,
  loginPath,
  wrongRolePath,
}) {
  const router = useRouter();
  const { user, loading, logout } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(loginPath);
      return;
    }
    const isTeacher = isTeacherAccount(user);
    if (expectedRole === "teacher" && !isTeacher) {
      router.replace(wrongRolePath);
      return;
    }
    if (expectedRole === "student" && isTeacher) {
      router.replace(wrongRolePath);
    }
  }, [user, loading, router, expectedRole, loginPath, wrongRolePath]);

  const isTeacher = user ? isTeacherAccount(user) : false;
  const ready =
    !loading &&
    Boolean(user) &&
    (expectedRole === "teacher" ? isTeacher : !isTeacher);

  return { user, loading, logout, ready };
}
