"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, KeyRound, Loader2, Mail, Lock, User } from "lucide-react";
import { toast, Toaster } from "react-hot-toast";
import SignSightLogo from "@/components/SignSightLogo";
import { useAuth } from "@/src/app/providers/AuthProvider";
import { persistAuthSession, clearAuthSession } from "@/lib/authSession";
import { registerTeacher, verifyTeacherInvite } from "@/lib/classroomApi";
import api from "@/src/lib/axios";

export default function TeacherRegisterPage() {
  const router = useRouter();
  const { setUser, refreshUser } = useAuth();
  const fileRef = useRef(null);

  const [step, setStep] = useState(1); // 1 = كود سري · 2 = البيانات
  const [inviteCode, setInviteCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [avatarFile, setAvatarFile] = useState(null);
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    teacherBio: "",
  });

  const onVerifyCode = async (e) => {
    e.preventDefault();
    const code = inviteCode.trim().toUpperCase();
    if (!code) {
      toast.error("أدخلي الكود السري");
      return;
    }
    setLoading(true);
    try {
      const res = await verifyTeacherInvite(code);
      toast.success(res.message || "الكود صحيح");
      setInviteCode(code);
      setStep(2);
    } catch (err) {
      const msg =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        "كود غير صحيح";
      toast.error(typeof msg === "string" ? msg : "كود غير صحيح");
    } finally {
      setLoading(false);
    }
  };

  const onPickAvatar = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("اختاري صورة فقط");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("حجم الصورة يجب أن يكون أقل من 5MB");
      return;
    }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const onSubmitProfile = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      toast.error("كلمة المرور غير متطابقة");
      return;
    }
    if (form.password.length < 6) {
      toast.error("كلمة المرور 6 رموز على الأقل");
      return;
    }

    setLoading(true);
    try {
      clearAuthSession(api);
      const data = await registerTeacher({
        inviteCode,
        username: form.username,
        email: form.email,
        password: form.password,
        teacherBio: form.teacherBio,
        avatarFile,
      });
      persistAuthSession(data.jwt, data.user, api);
      const me = await refreshUser();
      setUser(me || data.user);
      toast.success("تم إنشاء حساب الأستاذ بنجاح");
      router.push("/teacher/dashboard");
    } catch (err) {
      const msg =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        "فشل إنشاء حساب الأستاذ";
      toast.error(typeof msg === "string" ? msg : "فشل إنشاء الحساب");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4" dir="rtl">
      <Toaster position="top-center" />
      <div className="w-full max-w-md bg-card border border-border rounded-2xl p-6 shadow-xl space-y-4">
        <div className="text-center space-y-1">
          <div className="flex justify-center items-center gap-2">
            <SignSightLogo className="size-12" />
            <h1 className="text-xl font-black">SignSight</h1>
          </div>
          <h2 className="text-lg font-bold">تسجيل أستاذ بدعوة</h2>
          <p className="text-xs text-muted-foreground">
            {step === 1
              ? "أدخلي الكود السري الذي استلمتِه من الإدارة"
              : "عبّئي بياناتك الشخصية وصورة الملف"}
          </p>
        </div>

        {step === 1 ? (
          <form onSubmit={onVerifyCode} className="space-y-3">
            <div>
              <label className="text-xs font-bold mb-1 block">الكود السري</label>
              <div className="relative">
                <input
                  className="w-full h-11 rounded-xl border border-border bg-input px-9 text-sm tracking-widest font-bold"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="SIGN-TEACH-01"
                  required
                  dir="ltr"
                />
                <KeyRound className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl bg-primary text-primary-foreground font-bold flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="animate-spin size-4" /> : "تحقق من الكود"}
            </button>
          </form>
        ) : (
          <form onSubmit={onSubmitProfile} className="space-y-3">
            <div className="flex flex-col items-center gap-2 pb-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="relative size-24 rounded-full overflow-hidden border-2 border-dashed border-primary/40 bg-muted flex items-center justify-center hover:border-primary transition-colors"
              >
                {avatarPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarPreview} alt="معاينة" className="size-full object-cover" />
                ) : (
                  <Camera className="size-7 text-muted-foreground" />
                )}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={onPickAvatar}
              />
              <p className="text-[11px] text-muted-foreground">صورة الأستاذ (اختياري)</p>
              <p className="text-[10px] text-primary font-bold">الكود: {inviteCode}</p>
            </div>

            <div>
              <label className="text-xs font-bold mb-1 block">الاسم</label>
              <div className="relative">
                <input
                  className="w-full h-10 rounded-xl border border-border bg-input px-9 text-sm"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  required
                  minLength={3}
                  placeholder="اسمك كما سيظهر للطلاب"
                />
                <User className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold mb-1 block">البريد</label>
              <div className="relative">
                <input
                  type="email"
                  className="w-full h-10 rounded-xl border border-border bg-input px-9 text-sm"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                  dir="ltr"
                />
                <Mail className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold mb-1 block">نبذة عنك</label>
              <textarea
                className="w-full rounded-xl border border-border bg-input px-3 py-2 text-sm min-h-[70px]"
                value={form.teacherBio}
                onChange={(e) => setForm({ ...form, teacherBio: e.target.value })}
                placeholder="مثال: معلمة لغة إشارة منذ 5 سنوات"
                required
              />
            </div>

            <div>
              <label className="text-xs font-bold mb-1 block">كلمة مرور الحساب</label>
              <div className="relative">
                <input
                  type="password"
                  className="w-full h-10 rounded-xl border border-border bg-input px-9 text-sm"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                  minLength={6}
                />
                <Lock className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold mb-1 block">تأكيد كلمة المرور</label>
              <input
                type="password"
                className="w-full h-10 rounded-xl border border-border bg-input px-3 text-sm"
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl bg-primary text-primary-foreground font-bold flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="animate-spin size-4" /> : "إكمال التسجيل"}
            </button>

            <button
              type="button"
              onClick={() => setStep(1)}
              className="w-full text-xs font-bold text-muted-foreground hover:text-primary"
            >
              ← تغيير الكود
            </button>
          </form>
        )}

        <p className="text-center text-xs text-muted-foreground">
          لديك حساب؟{" "}
          <Link href="/login" className="text-primary font-bold">
            تسجيل الدخول
          </Link>
        </p>
      </div>
    </div>
  );
}
