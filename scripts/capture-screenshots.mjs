/**
 * Capture SignSight UI screenshots — one image per page.
 * Usage: node scripts/capture-screenshots.mjs
 */
import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, "..", "docs", "ui-screenshots");
const BASE = process.env.SCREENSHOT_BASE_URL || "http://localhost:3000";

const PUBLIC_PAGES = [
  { slug: "01-home", path: "/", name: "الصفحة الرئيسية" },
  { slug: "02-about", path: "/about", name: "من نحن" },
  { slug: "03-features", path: "/features", name: "المميزات" },
  { slug: "04-contact", path: "/contact", name: "تواصل معنا" },
  { slug: "05-login", path: "/login", name: "تسجيل الدخول" },
  { slug: "06-register", path: "/register", name: "إنشاء حساب" },
  { slug: "07-forgot-password", path: "/forgot-password", name: "نسيت كلمة المرور" },
];

const DASHBOARD_PAGES = [
  { slug: "08-dashboard", path: "/dashboard", name: "لوحة التحكم" },
  { slug: "09-live-translation", path: "/dashboard/DictionaryPage", name: "الترجمة المباشرة" },
  { slug: "10-training", path: "/dashboard/DictionaryPage/TrainingPage", name: "رفع وتدريب الحركات" },
  { slug: "11-saved-sessions", path: "/dashboard/SavedSessions", name: "الجلسات المحفوظة" },
  { slug: "12-learning", path: "/dashboard/Learning", name: "التعلّم" },
  { slug: "13-practice", path: "/dashboard/Practice", name: "التمرين" },
  { slug: "14-quiz", path: "/dashboard/Quiz", name: "الاختبارات" },
  { slug: "15-smart-dictionary", path: "/dashboard/SmartDictionary", name: "القاموس الذكي" },
  { slug: "16-profile", path: "/dashboard/profile", name: "الملف الشخصي" },
];

fs.mkdirSync(OUT_DIR, { recursive: true });

const LIGHT_THEME_INIT = () => {
  localStorage.setItem("theme", "light");
  document.documentElement.classList.remove("dark");
  document.documentElement.style.colorScheme = "light";
};

async function applyLightTheme(page) {
  await page.evaluate(() => {
    localStorage.setItem("theme", "light");
    document.documentElement.classList.remove("dark");
    document.documentElement.style.colorScheme = "light";
  });
}

async function capture(page, { slug, path: route, name }) {
  const url = `${BASE}${route}`;
  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
    await applyLightTheme(page);
    await page.waitForTimeout(2500);
    const file = path.join(OUT_DIR, `${slug}.png`);
    await page.screenshot({ path: file, fullPage: true });
    console.log(`OK  ${slug} — ${name}`);
    return file;
  } catch (err) {
    console.error(`FAIL ${slug} — ${err.message}`);
    return null;
  }
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "ar-SA",
    deviceScaleFactor: 1,
    colorScheme: "light",
  });
  await context.addInitScript(LIGHT_THEME_INIT);

  const publicPage = await context.newPage();
  for (const p of PUBLIC_PAGES) {
    await capture(publicPage, p);
  }
  await publicPage.close();

  const dashContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "ar-SA",
    deviceScaleFactor: 1,
    colorScheme: "light",
  });
  await dashContext.addInitScript(LIGHT_THEME_INIT);
  await dashContext.addCookies([
    {
      name: "signsight_auth",
      value: "1",
      domain: "localhost",
      path: "/",
    },
  ]);
  await dashContext.addInitScript(() => {
    localStorage.setItem("jwt", "screenshot-demo-token");
    localStorage.setItem("token", "screenshot-demo-token");
  });
  await dashContext.route("http://localhost:1337/api/**", async (route) => {
    const url = route.request().url();
    const json = (body) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(body),
      });

    if (url.includes("/users/me")) {
      return json({
        id: 1,
        username: "مستخدم تجريبي",
        email: "demo@signsight.app",
      });
    }
    if (url.includes("saved-translations")) {
      return json({ data: [] });
    }
    if (url.includes("/health")) {
      return json({ gestures: 3, words: ["مرحبا", "شكراً", "ب"], status: "ok" });
    }
    return json({ data: [] });
  });

  await dashContext.route("http://localhost:8000/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "ok",
        gestures: 3,
        count: 3,
        words: ["مرحبا", "شكراً", "ب"],
      }),
    });
  });

  const dashPage = await dashContext.newPage();
  for (const p of DASHBOARD_PAGES) {
    await capture(dashPage, p);
  }
  await dashPage.close();

  await browser.close();
  console.log(`\nSaved to: ${OUT_DIR}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
