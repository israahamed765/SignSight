/**
 * يفتح نفق Cloudflare على الواجهة (المنفذ 3000) ويكتب رابطه في .env.local.
 *
 * Strapi و FastAPI لا يحتاجان نفقًا خاصًا: إعادة التوجيه في next.config.mjs
 * تمرّرهما عبر /proxy-strapi و /proxy-fastapi على نفس النفق، فيبقى كل شيء
 * على أصل HTTPS واحد — وهو شرط عمل الكاميرا والميكروفون في المتصفح.
 *
 *   node scripts/public-tunnel.mjs        تشغيل النفق
 *   node scripts/public-tunnel.mjs --off  الرجوع إلى localhost
 */

import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const ENV_FILE = join(ROOT, "SignSightfront-main", ".env.local");
const LINK_FILE = join(ROOT, "deploy", "PUBLIC-LINK.txt");
const TUNNEL_URL_PATTERN = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;

function setEnvVars(vars) {
  let content = "";
  try {
    content = readFileSync(ENV_FILE, "utf8");
  } catch {
    // أول تشغيل — يُنشأ الملف
  }

  const lines = content.split(/\r?\n/);
  for (const [key, value] of Object.entries(vars)) {
    const index = lines.findIndex((line) => line.startsWith(`${key}=`));
    if (index === -1) lines.push(`${key}=${value}`);
    else lines[index] = `${key}=${value}`;
  }

  writeFileSync(ENV_FILE, lines.filter((line, i, all) => line || i < all.length - 1).join("\n") + "\n");
}

function banner(lines) {
  const width = Math.max(...lines.map((l) => [...l].length)) + 4;
  console.log("\n" + "=".repeat(width));
  for (const line of lines) console.log(`  ${line}`);
  console.log("=".repeat(width) + "\n");
}

if (process.argv.includes("--off")) {
  setEnvVars({
    NEXT_PUBLIC_STRAPI_API_URL: "http://localhost:1337",
    NEXT_PUBLIC_FASTAPI_URL: "http://localhost:8000",
  });
  banner(["تم الرجوع إلى localhost.", "أعيدي تشغيل: npm run dev"]);
  process.exit(0);
}

const child = spawn("cloudflared", ["tunnel", "--url", "http://localhost:3000"], {
  shell: true,
});

let announced = false;

function watch(chunk) {
  const text = chunk.toString();
  process.stdout.write(text);
  if (announced) return;

  const match = text.match(TUNNEL_URL_PATTERN);
  if (!match) return;

  announced = true;
  const url = match[0];
  setEnvVars({
    NEXT_PUBLIC_STRAPI_API_URL: `${url}/proxy-strapi`,
    NEXT_PUBLIC_FASTAPI_URL: `${url}/proxy-fastapi`,
  });

  try {
    writeFileSync(
      LINK_FILE,
      [
        "SignSight - رابط العرض العام",
        "============================",
        "الرابط (انسخي من هنا أو من التيرمينال):",
        "",
        url,
        "",
        "نفس الجهاز:",
        "http://localhost:3000",
        "",
        "ملاحظات:",
        "- الرابط يتغيّر في كل تشغيل جديد للنفق.",
        "- لا تسكّري نافذة النفق أثناء العرض.",
        "- بعد ظهور الرابط: أعيدي تشغيل npm run dev مرة واحدة.",
        "",
      ].join("\n"),
      "utf8"
    );
  } catch {
    /* ignore */
  }

  banner([
    "انسخي هذا الرابط من التيرمينال:",
    "",
    url,
    "",
    "تم حفظه أيضاً في: deploy/PUBLIC-LINK.txt",
    "أعيدي تشغيل الخوادم في نافذة أخرى: npm run dev",
    "اتركي هذه النافذة مفتوحة ما دمتِ تستخدمين الرابط.",
  ]);
}

child.stdout.on("data", watch);
child.stderr.on("data", watch);
child.on("exit", (code) => process.exit(code ?? 0));
