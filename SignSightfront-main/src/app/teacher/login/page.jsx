"use client";

import { Toaster } from "react-hot-toast";
import SignSightLogo from "@/components/SignSightLogo";
import LoginForm from "@/src/components/auth/LoginForm";

export default function TeacherLoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4" dir="rtl">
      <Toaster position="top-center" />
      <div className="w-full max-w-md bg-card border border-border rounded-2xl p-6 shadow-xl space-y-4">
        <div className="text-center space-y-1">
          <div className="flex justify-center items-center gap-2">
            <SignSightLogo className="size-12" />
            <h1 className="text-xl font-black">SignSight</h1>
          </div>
          <h2 className="text-lg font-bold">تسجيل دخول الأستاذ</h2>
          <p className="text-xs text-muted-foreground">
            هذه الصفحة خاصة بالأساتذة فقط — حسابات الطلاب منفصلة
          </p>
        </div>

        <LoginForm
          role="teacher"
          compact
          showForgotPassword={false}
          registerHref="/teacher/register"
          alternateLoginHref="/login"
          alternateLoginLabel="← تسجيل دخول الطلاب"
        />
      </div>
    </div>
  );
}
