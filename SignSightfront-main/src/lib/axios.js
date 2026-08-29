import axios from "axios";
import { STRAPI_URL } from "./config";
import { getAuthToken } from "./authSession";

const api = axios.create({
  baseURL: STRAPI_URL,
});

const PUBLIC_AUTH_PATHS = [
  "/auth/local",
  "/auth/local/register",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/request-reset-code",
  "/auth/verify-reset-code",
  "/auth/reset-password-otp",
  "/classroom/register-teacher",
  "/classroom/verify-teacher-invite",
  "/classroom/login",
];

// مسارات عامة — لا نرسل JWT لأن دور Authenticated قد لا يملك الصلاحية
const PUBLIC_API_PATHS = ["/api/contacts"];

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const requestUrl = `${config.baseURL || ""}${config.url || ""}`;
    const isPublicAuthRequest = PUBLIC_AUTH_PATHS.some((path) =>
      requestUrl.includes(path)
    );
    const isPublicApiRequest = PUBLIC_API_PATHS.some((path) =>
      requestUrl.includes(path)
    );

    // لا نرسل JWT على مسارات عامة — يسبب 403 Forbidden في Strapi
    if (!isPublicAuthRequest && !isPublicApiRequest) {
      const token = getAuthToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

export default api;
