"use client";

import React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { User, Mail, Lock, Loader2 } from "lucide-react";
import SignSightLogo from "@/components/SignSightLogo";
import SocialAuthButtons from "@/components/SocialAuthButtons";
import { useRegister } from "../../../features/auth/hooks/useAuth";


const registerSchema = z
  .object({
    username: z.string().min(3, "الاسم يجب أن يكون 3 حروف على الأقل"),
    email: z.string().email("البريد الإلكتروني غير صحيح"),
    password: z.string().min(6, "كلمة المرور يجب أن تكون 6 رموز على الأقل"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "كلمة المرور غير متطابقة",
    path: ["confirmPassword"],
  });

export default function RegisterPage() {
  const { mutate: signUp, isPending } = useRegister();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = (data) => {
    signUp({
      username: data.username,
      email: data.email,
      password: data.password,
    });
  };

  return (
    // استخدام bg-background بدلاً من اللون الثابت لدعم الـ Dark Mode
    <div className="min-h-screen flex items-center justify-center bg-background p-2 transition-colors duration-300">
      {/* استخدام bg-card و border-border */}
      <div className="w-full max-w-[400px] bg-card p-5 md:p-6 rounded-2xl border border-border shadow-xl space-y-3 text-card-foreground">
        {/* Header */}
        <div className="text-center space-y-0.5">
          <div className="flex justify-center items-center gap-2 text-primary mb-1">
            <SignSightLogo className="size-12" />
            <h1 className="text-lg font-black text-foreground">SignSight</h1>
          </div>
          <h2 className="text-lg font-bold text-foreground leading-tight">
            إنشاء حساب جديد
          </h2>
          <p className="text-muted-foreground text-[10px]">
            ابدأ رحلتك مع SignSight اليوم
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-2.5">
          {/* حقل اسم المستخدم */}
          <div className="space-y-0.5">
            <label className="text-[11px] font-semibold text-foreground mr-1">
              اسم المستخدم
            </label>
            <div className="relative">
              <input
                {...register("username")}
                // استخدام bg-input و text-foreground و focus:border-primary
                className={`w-full h-9 rounded-xl border ${errors.username ? "border-destructive" : "border-border"} bg-input px-9 text-xs outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all text-foreground`}
                placeholder="أدخل اسمك"
              />
              <User className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground w-3.5 h-3.5" />
            </div>
            {errors.username && (
              <p className="text-[9px] text-destructive mr-1">
                {errors.username.message}
              </p>
            )}
          </div>

          {/* حقل الإيميل */}
          <div className="space-y-0.5">
            <label className="text-[11px] font-semibold text-foreground mr-1">
              البريد الإلكتروني
            </label>
            <div className="relative">
              <input
                {...register("email")}
                className={`w-full h-9 rounded-xl border ${errors.email ? "border-destructive" : "border-border"} bg-input px-9 text-xs outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all text-foreground`}
                placeholder="example@domain.com"
                dir="ltr"
              />
              <Mail className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground w-3.5 h-3.5" />
            </div>
            {errors.email && (
              <p className="text-[9px] text-destructive mr-1">
                {errors.email.message}
              </p>
            )}
          </div>

          {/* حقل كلمة المرور */}
          <div className="space-y-0.5">
            <label className="text-[11px] font-semibold text-foreground mr-1">
              كلمة المرور
            </label>
            <div className="relative">
              <input
                {...register("password")}
                type="password"
                className={`w-full h-9 rounded-xl border ${errors.password ? "border-destructive" : "border-border"} bg-input px-9 text-xs outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all text-foreground`}
                placeholder="••••••••"
              />
              <Lock className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground w-3.5 h-3.5" />
            </div>
            {errors.password && (
              <p className="text-[9px] text-destructive mr-1">
                {errors.password.message}
              </p>
            )}
          </div>

          {/* تأكيد كلمة المرور */}
          <div className="space-y-0.5">
            <label className="text-[11px] font-semibold text-foreground mr-1">
              تأكيد كلمة المرور
            </label>
            <div className="relative">
              <input
                {...register("confirmPassword")}
                type="password"
                className={`w-full h-9 rounded-xl border ${errors.confirmPassword ? "border-destructive" : "border-border"} bg-input px-9 text-xs outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all text-foreground`}
                placeholder="••••••••"
              />
              <Lock className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground w-3.5 h-3.5" />
            </div>
            {errors.confirmPassword && (
              <p className="text-[9px] text-destructive mr-1">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>
         
          <button
            type="submit"
            disabled={isPending}
            // استخدام bg-primary و text-primary-foreground
            className="w-full h-10 bg-primary text-primary-foreground font-bold rounded-xl hover:opacity-90 transition-all flex items-center justify-center gap-2 mt-1 shadow-md shadow-primary/20 text-sm"
          >
            {isPending ? (
              <Loader2 className="animate-spin w-4 h-4" />
            ) : (
              "إنشاء حساب"
            )}
          </button>
        </form>

        {/* فاصل التسجيل عبر التواصل الاجتماعي */}
        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border"></span>
          </div>
          <div className="relative flex justify-center text-[9px] uppercase font-medium text-muted-foreground bg-card px-2">
            أو سجل عبر
          </div>
        </div>

        <SocialAuthButtons compact />

        <p className="text-center text-[10px] text-muted-foreground">
          لديك حساب بالفعل؟{" "}
          <Link
            href="/login"
            className="font-bold text-primary hover:underline"
          >
            سجل دخولك
          </Link>
        </p>
      </div>
    </div>
  );
}
