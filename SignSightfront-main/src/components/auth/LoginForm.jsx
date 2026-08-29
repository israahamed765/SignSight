"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, Lock, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";
import api from "@/src/lib/axios";
import { useAuth } from "@/src/app/providers/AuthProvider";
import { getUserDisplayName } from "@/lib/config";
import { persistAuthSession, clearAuthSession } from "@/lib/authSession";
import { loginByRole } from "@/lib/classroomApi";
import SocialAuthButtons from "@/components/SocialAuthButtons";

export default function LoginForm({
  role,
  onBack,
  compact = false,
  showForgotPassword = true,
  showSocialAuth = false,
  registerHref,
  alternateLoginHref,
  alternateLoginLabel,
}) {
  const router = useRouter();
  const { setUser, refreshUser } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ identifier: "", password: "" });

  const isTeacher = role === "teacher";
  const inputClass = compact
    ? "w-full h-10 rounded-xl border border-border bg-input px-9 text-sm"
    : "block w-full pr-10 h-12 rounded-xl border border-border bg-input text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all sm:text-sm";
  const passwordInputClass = compact
    ? inputClass
    : `${inputClass} pl-10`;
  const buttonClass = compact
    ? "w-full h-11 rounded-xl bg-primary text-primary-foreground font-bold flex items-center justify-center gap-2"
    : "w-full flex justify-center items-center py-3 px-4 border border-transparent text-sm font-bold rounded-xl text-primary-foreground bg-primary hover:opacity-90 disabled:opacity-50 transition-all shadow-lg shadow-primary/20";

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      localStorage.removeItem("jwt");
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      clearAuthSession(api);

      let jwt;
      let user;

      if (isTeacher) {
        const data = await loginByRole({
          identifier: form.identifier,
          password: form.password,
          expectedRole: "teacher",
        });
        jwt = data.jwt;
        user = data.user;
      } else {
        const response = await api.post("/api/auth/local", {
          identifier: form.identifier,
          password: form.password,
        });
        jwt = response.data.jwt;
        user = response.data.user;

        if ((user?.accountType || "student") === "teacher") {
          toast.error("هذا حساب أستاذ — استخدمي صفحة دخول الأستاذ");
          clearAuthSession(api);
          setUser(null);
          return;
        }
      }

      persistAuthSession(jwt, user, api);
      const me = isTeacher ? await refreshUser() : null;
      setUser(me || user);

      toast.success(
        isTeacher
          ? "تم دخول الأستاذ بنجاح"
          : `تم تسجيل الدخول بنجاح! مرحباً بكِ يا ${getUserDisplayName(user)}`,
        isTeacher
          ? { position: "top-center" }
          : {
              duration: 3000,
              position: "top-center",
              style: { background: "#0d9488", color: "#fff", fontWeight: "bold" },
            }
      );

      const delay = isTeacher ? 0 : 800;
      setTimeout(() => {
        router.push(isTeacher ? "/teacher/dashboard" : "/dashboard");
      }, delay);
    } catch (err) {
      if (!err.response) {
        toast.error("تعذر الاتصال بالسيرفر — تأكدي أن Strapi يعمل على المنفذ 1337");
        return;
      }
      const message =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        "فشل تسجيل الدخول";
      const friendly =
        message === "Invalid identifier or password"
          ? "البريد أو كلمة المرور غير صحيحة"
          : typeof message === "string"
            ? message
            : "بيانات غير صحيحة";
      toast.error(isTeacher ? friendly : `فشل الدخول: ${friendly}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className={compact ? "space-y-3" : "space-y-6"}>
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          className="text-xs font-bold text-primary hover:underline"
        >
          ← تغيير نوع الحساب (طالب / أستاذ)
        </button>
      ) : null}

      <div className={compact ? "" : "space-y-1"}>
        {!compact ? (
          <label className="block text-sm font-medium text-foreground mb-1">
            البريد أو اسم المستخدم
          </label>
        ) : (
          <label className="text-xs font-bold mb-1 block">البريد أو اسم المستخدم</label>
        )}
        <div className="relative group">
          <Mail
            className={
              compact
                ? "absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
                : "absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-muted-foreground group-focus-within:text-primary"
            }
            size={compact ? 16 : 20}
          />
          <input
            name="identifier"
            type="text"
            required
            value={form.identifier}
            onChange={(e) => setForm({ ...form, identifier: e.target.value })}
            className={inputClass}
            placeholder={compact ? undefined : "name@example.com"}
          />
        </div>
      </div>

      <div className={compact ? "" : "space-y-1"}>
        {!compact ? (
          <div className="flex items-center justify-between mb-1">
            <label className="block text-sm font-medium text-foreground">كلمة المرور</label>
            {showForgotPassword && !isTeacher ? (
              <Link href="/forgot-password" className="text-xs font-bold text-primary hover:underline">
                نسيت كلمة المرور؟
              </Link>
            ) : null}
          </div>
        ) : (
          <label className="text-xs font-bold mb-1 block">كلمة المرور</label>
        )}
        <div className="relative group">
          <Lock
            className={
              compact
                ? "absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
                : "absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-muted-foreground group-focus-within:text-primary"
            }
            size={compact ? 16 : 20}
          />
          <input
            name="password"
            type={showPassword ? "text" : "password"}
            required
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className={passwordInputClass}
            placeholder={compact ? undefined : "••••••••"}
          />
          {!compact ? (
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 left-0 pl-3 flex items-center text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          ) : null}
        </div>
      </div>

      <button type="submit" disabled={loading} className={buttonClass}>
        {loading ? (
          <Loader2 className="animate-spin size-4" />
        ) : isTeacher ? (
          "دخول كأستاذ"
        ) : (
          "دخول كطالب"
        )}
      </button>

      {showSocialAuth && !isTeacher ? (
        <>
          <div className="relative py-3">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase font-medium text-muted-foreground bg-card px-2">
              أو سجّلي عبر
            </div>
          </div>
          <SocialAuthButtons />
        </>
      ) : null}

      {registerHref ? (
        <p className={`text-center ${compact ? "text-xs text-muted-foreground" : "text-sm text-muted-foreground mt-6"}`}>
          ليس لديك حساب؟{" "}
          <Link href={registerHref} className="text-primary font-bold hover:underline">
            {isTeacher ? "إنشاء حساب أستاذ" : "سجل الآن"}
          </Link>
        </p>
      ) : null}

      {alternateLoginHref ? (
        <p className="text-center text-xs">
          <Link href={alternateLoginHref} className="text-muted-foreground hover:text-primary">
            {alternateLoginLabel}
          </Link>
        </p>
      ) : null}
    </form>
  );
}
