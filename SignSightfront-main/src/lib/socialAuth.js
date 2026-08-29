import { STRAPI_URL } from "./config";

const stripTrailingSlash = (url) => url.replace(/\/+$/, "");

export const OAUTH_PROVIDERS = ["google", "facebook"];

export function getFrontendOrigin() {
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return stripTrailingSlash(
    process.env.NEXT_PUBLIC_FRONTEND_URL || "http://localhost:3000"
  );
}

export function getOAuthCallbackUrl(provider) {
  return `${getFrontendOrigin()}/auth/callback/${provider}`;
}

export function getOAuthConnectUrl(provider) {
  const callback = getOAuthCallbackUrl(provider);
  const params = new URLSearchParams({ callback });
  return `${STRAPI_URL}/api/connect/${provider}?${params.toString()}`;
}

export function startSocialLogin(provider) {
  if (typeof window === "undefined") return;
  window.location.href = getOAuthConnectUrl(provider);
}

export function isOAuthProvider(value) {
  return OAUTH_PROVIDERS.includes(value);
}
