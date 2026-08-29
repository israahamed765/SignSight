import { beginUserSession, endUserSession } from "./lessonProgress";

const AUTH_COOKIE = "signsight_auth";
const AUTH_MAX_AGE_SEC = 60 * 60 * 24 * 7;

export function getAuthToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("jwt") || localStorage.getItem("token");
}

export function getAuthHeaders(extra = {}) {
  const token = getAuthToken();
  if (!token) return { ...extra };
  return { Authorization: `Bearer ${token}`, ...extra };
}

function setAuthCookie() {
  if (typeof document === "undefined") return;
  document.cookie = `${AUTH_COOKIE}=1; path=/; max-age=${AUTH_MAX_AGE_SEC}; SameSite=Lax`;
}

function clearAuthCookie() {
  if (typeof document === "undefined") return;
  document.cookie = `${AUTH_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
}

export function persistAuthSession(jwt, user, api) {
  localStorage.setItem("jwt", jwt);
  localStorage.setItem("token", jwt);
  beginUserSession(user);
  setAuthCookie();
  if (api?.defaults?.headers?.common) {
    api.defaults.headers.common.Authorization = `Bearer ${jwt}`;
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("signsight-auth-changed"));
  }
}

export function clearAuthSession(api) {
  endUserSession();
  clearAuthCookie();
  if (api?.defaults?.headers?.common) {
    delete api.defaults.headers.common.Authorization;
  }
}
