"use client";

import { useState } from "react";
import Link from "next/link";
import { GraduationCap, UserRound } from "lucide-react";
import SignSightLogo from "@/components/SignSightLogo";
import LoginForm from "@/src/components/auth/LoginForm";
import { Toaster } from "react-hot-toast";

export default function Login() {
  const [role, setRole] = useState(null);

  if (!role) {
    return (
      <div
        className="min-h-screen bg-background text-foreground flex flex-col antialiased font-sans"
        dir="rtl"
      >
        <Toaster />
        <div className="flex-1 flex flex-col items-center justify-center px-4 py-12">
          <div className="w-full max-w-lg">
            <div className="bg-card p-8 rounded-2xl shadow-sm border border-border space-y-6">
              <div className="text-center">
                <div className="flex justify-center mb-3">
                  <SignSightLogo className="size-14" />
                </div>
                <h2 className="text-3xl font-bold text-foreground">SignSight</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  كيف بدك تدخلي؟ اختاري نوع الحساب أولاً
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setRole("student")}
                  className="group rounded-2xl border-2 border-border bg-background p-6 text-center hover:border-primary hover:bg-primary/5 transition-all"
                >
                  <div className="mx-auto mb-3 size-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center group-hover:scale-105 transition-transform">
                    <GraduationCap size={28} />
                  </div>
                  <p className="text-lg font-black text-foreground">طالب</p>
                  <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                    دروس · ترجمة · جدول · جلسات أساتذة
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setRole("teacher")}
                  className="group rounded-2xl border-2 border-border bg-background p-6 text-center hover:border-primary hover:bg-primary/5 transition-all"
                >
                  <div className="mx-auto mb-3 size-14 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <UserRound size={28} />
                  </div>
                  <p className="text-lg font-black text-foreground">أستاذ</p>
                  <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                    دروس · جلسات مباشرة · طلابك
                  </p>
                </button>
              </div>

              <p className="text-center text-sm text-muted-foreground">
                ليس لديك حساب؟{" "}
                <Link href="/register" className="font-bold text-primary hover:underline">
                  سجّلي كطالب
                </Link>
                {" · "}
                <Link href="/teacher/register" className="font-bold text-primary hover:underline">
                  سجّلي كأستاذ
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-background text-foreground flex flex-col antialiased font-sans"
      dir="rtl"
    >
      <Toaster />
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <div className="bg-card p-8 rounded-2xl shadow-sm border border-border">
            <div className="text-center mb-6">
              <div className="flex justify-center mb-3">
                <SignSightLogo className="size-14" />
              </div>
              <h2 className="text-3xl font-bold text-foreground">SignSight</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {role === "teacher" ? "تسجيل دخول الأستاذ" : "تسجيل دخول الطالب"}
              </p>
            </div>

            <LoginForm
              role={role}
              onBack={() => setRole(null)}
              showSocialAuth={role === "student"}
              registerHref={role === "teacher" ? "/teacher/register" : "/register"}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
