"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "@/src/lib/axios";
import { useRouter } from "next/navigation";
import { beginUserSession } from "@/src/lib/lessonProgress";
import { clearAuthSession, getAuthToken } from "@/lib/authSession";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const refreshUser = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }

    try {
      const res = await api.get("/api/users/me");
      if (getAuthToken() !== token) {
        return null;
      }
      beginUserSession(res.data);
      setUser(res.data);
      return res.data;
    } catch {
      if (getAuthToken() === token) {
        clearAuthSession(api);
        setUser(null);
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const initAuth = async () => {
      const tokenAtStart = getAuthToken();
      if (!tokenAtStart) {
        if (active) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      try {
        const res = await api.get("/api/users/me");
        if (!active) return;

        const tokenNow = getAuthToken();
        if (tokenNow !== tokenAtStart) {
          setLoading(false);
          return;
        }

        beginUserSession(res.data);
        setUser(res.data);
      } catch {
        if (!active) return;
        if (getAuthToken() === tokenAtStart) {
          clearAuthSession(api);
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    initAuth();

    const onAuthChanged = () => {
      refreshUser();
    };

    window.addEventListener("signsight-auth-changed", onAuthChanged);
    return () => {
      active = false;
      window.removeEventListener("signsight-auth-changed", onAuthChanged);
    };
  }, [refreshUser]);

  const logout = () => {
    const wasTeacher = String(user?.accountType || "") === "teacher";
    clearAuthSession(api);
    setUser(null);
    router.push(wasTeacher ? "/teacher/login" : "/login");
  };

  const userId = user?.id ? String(user.id) : null;
  const accountType = user?.accountType || "student";
  const isTeacher = accountType === "teacher";

  return (
    <AuthContext.Provider
      value={{ user, setUser, loading, logout, refreshUser, userId, accountType, isTeacher }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
