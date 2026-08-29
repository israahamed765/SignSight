const staticOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// أنفاق التطوير تحصل على اسم نطاق جديد كل مرة تُشغَّل فيها،
// لذلك تُقبل بالنمط بدل تعديل CORS_ORIGINS يدويًا.
const TUNNEL_HOSTS = [/\.trycloudflare\.com$/i, /\.ngrok-free\.app$/i, /\.ngrok\.io$/i];

function resolveOrigin(ctx) {
  const requestOrigin = ctx.request.header.origin;
  if (!requestOrigin) return staticOrigins[0];
  if (staticOrigins.includes(requestOrigin)) return requestOrigin;

  try {
    const { protocol, hostname } = new URL(requestOrigin);
    if (protocol === 'https:' && TUNNEL_HOSTS.some((rx) => rx.test(hostname))) {
      return requestOrigin;
    }
  } catch {
    // عنوان غير صالح — يُرفض
  }

  return staticOrigins[0];
}

module.exports = [
  'strapi::logger',
  'strapi::errors',
  'strapi::security',
  {
    name: 'strapi::cors',
    config: {
      origin: resolveOrigin,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'],
      headers: ['Content-Type', 'Authorization', 'Origin', 'Accept', 'X-Internal-Token'],
      keepHeaderOnError: true,
    },
  },
  'strapi::poweredBy',
  'strapi::query',
  {
    name: 'strapi::body',
    config: {
      // دروس الفيديو قد تكون كبيرة — ارفعي حتى ~2GB
      formLimit: '2048mb',
      jsonLimit: '10mb',
      textLimit: '10mb',
      formidable: {
        maxFileSize: 2 * 1024 * 1024 * 1024,
      },
    },
  },
  'strapi::session',
  'strapi::favicon',
  'strapi::public',
];