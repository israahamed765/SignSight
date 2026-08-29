import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,

  // Allow Cloudflare tunnel (trycloudflare.com) in dev — fixes theme toggle & forms
  allowedDevOrigins: ["*.trycloudflare.com"],

  // منع Next من اعتبار مجلد SignSight الأب (package.json الجذري) جذر المشروع
  turbopack: {
    root: __dirname,
    resolveAlias: {
      "@mediapipe/pose": "@mediapipe/pose/pose.js",
      "@mediapipe/hands": "@mediapipe/hands/hands.js",
      "@mediapipe/face_mesh": "@mediapipe/face_mesh/face_mesh.js",
    },
  },
  output: "standalone",
  outputFileTracingRoot: __dirname,

  serverExternalPackages: [
    "@tensorflow/tfjs",
    "@tensorflow-models/pose-detection",
    "@mediapipe/pose",
    "@mediapipe/hands",
    "@mediapipe/face_mesh",
  ],

  typescript: {
    ignoreBuildErrors: true,
  },

  webpack: (config) => {
    config.resolve.alias["@mediapipe/pose"] = "@mediapipe/pose/pose.js";
    config.resolve.alias["@mediapipe/hands"] = "@mediapipe/hands/hands.js";
    config.resolve.alias["@mediapipe/face_mesh"] =
      "@mediapipe/face_mesh/face_mesh.js";
    config.module.rules.push({
      test: /[\\/]node_modules[\\/]@mediapipe[\\/]/,
      sideEffects: true,
    });
    return config;
  },

  async redirects() {
    return [
      {
        source: "/dashboard/Sidebar",
        destination: "/dashboard",
        permanent: false,
      },
      {
        source: "/dashboard/SearchSection",
        destination: "/dashboard/SmartDictionary",
        permanent: false,
      },
    ];
  },

  async rewrites() {
    return [
      {
        source: "/proxy-strapi/:path*",
        destination: "http://localhost:1337/:path*",
      },
      {
        source: "/proxy-fastapi/:path*",
        destination: "http://localhost:8000/:path*",
      },
    ];
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            // Jitsi يفتح من meet.jit.si / 8x8.vc — تقييد origins كان يمنع الكاميرا
            // حتى لو كروم يظهر «مسموح» لـ localhost
            key: "Permissions-Policy",
            value:
              "camera=*, microphone=*, display-capture=*, geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
