"use strict";

const buckets = new Map();

function getClientKey(ctx, suffix = "") {
  const ip =
    ctx.request?.ip ||
    ctx.request?.header?.["x-forwarded-for"]?.split(",")[0]?.trim() ||
    "unknown";
  return `${ip}:${suffix}`;
}

function checkRateLimit(key, { max = 5, windowMs = 15 * 60 * 1000 } = {}) {
  const now = Date.now();
  let entry = buckets.get(key);

  if (!entry || now > entry.resetAt) {
    entry = { count: 0, resetAt: now + windowMs };
  }

  entry.count += 1;
  buckets.set(key, entry);

  return entry.count <= max;
}

module.exports = {
  getClientKey,
  checkRateLimit,
};
