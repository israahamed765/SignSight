"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import api from "@/src/lib/axios";
import { useAuth } from "@/src/app/providers/AuthProvider";
import { persistAuthSession } from "@/lib/authSession";
import { getUserDisplayName } from "@/lib/config";
import { isOAuthProvider } from "@/lib/socialAuth";

function OAuthCallbackContent() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const { setUser } = useAuth();
  const [message, setMessage] = useState("جاري إكمال تسجيل الدخول...");

  useEffect(() => {
    const provider = params?.provider;
    const accessToken =
      searchParams.get("access_token") ||
      searchParams.get("code") ||
      searchParams.get("oauth_token");
    const errorParam = searchParams.get("error");

    let cancelled = false;

    const run = async () => {
      if (errorParam) {
        if (cancelled) return;
        setMessage("تعذّر تسجيل الدخول عبر المزود.");
        toast.error("فشل تسجيل الدخول عبر الحساب الاجتماعي");
        router.replace("/login");
        return;
      }

      if (!isOAuthProvider(provider)) {
        if (cancelled) return;
        setMessage("مزود غير مدعوم.");
        toast.error("مزود تسجيل الدخول غير مدعوم");
        router.replace("/login");
        return;
      }

      if (!accessToken) {
        if (cancelled) return;
        setMessage("لم يصل رمز المصادقة من المزود.");
        toast.error("لم يصل رمز المصادقة — تحققي من إعدادات OAuth");
        router.replace("/login");
        return;
      }

      try {
        const response = await api.get(`/api/auth/${provider}/callback`, {
          params: { access_token: accessToken },
        });

        if (cancelled) return;

        const { jwt, user } = response.data;
        if (!jwt || !user) {
          throw new Error("Missing JWT or user");
        }

        persistAuthSession(jwt, user, api);
        setUser(JSON.parse(localStorage.getItem("user")));

        toast.success(
          `مرحباً بكِ يا ${getUserDisplayName(user)}! تم تسجيل الدخول بنجاح`
        );
        router.replace("/dashboard");
      } catch (error) {
        if (cancelled) return;

        const serverMessage = error.response?.data?.error?.message;
        const hint =
          serverMessage === "Email was not available."
            ? "لم يصل البريد الإلكتروني من الحساب — فعّلي مشاركة البريد في Google/Facebook"
            : serverMessage === "Register action is actually not available."
              ? "التسجيل معطّل في Strapi — فعّلي Allow register"
              : serverMessage || "تحققي من مفاتيح OAuth في ملف .env";

        setMessage("تعذّر إكمال تسجيل الدخول.");
        toast.error(hint);
        router.replace("/login");
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [params?.provider, router, searchParams, setUser]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background text-foreground gap-4">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

export default function OAuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      }
    >
      <OAuthCallbackContent />
    </Suspense>
  );
}
