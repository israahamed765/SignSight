"use strict";

const crypto = require("crypto");
const { getClientKey, checkRateLimit } = require("../../utils/rate-limit");

const OTP_TTL_MS = 15 * 60 * 1000;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PROGRESS_ITEMS = 500;
const MAX_QUIZ_KEYS = 100;

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

const generateOtp = () => String(crypto.randomInt(100000, 1000000));

const encodeOtpToken = (code) => `${code}:${Date.now() + OTP_TTL_MS}`;

const parseOtpToken = (token) => {
  if (!token) return null;
  const [code, expiryStr] = String(token).split(":");
  const expiry = Number(expiryStr);
  if (!code || !expiry || Number.isNaN(expiry)) return null;
  return { code, expiry };
};

const findUserByEmail = async (email) => {
  return strapi.db.query("plugin::users-permissions.user").findOne({
    where: { email: normalizeEmail(email) },
  });
};

const verifyOtpForUser = (user, code) => {
  const parsed = parseOtpToken(user?.resetPasswordToken);
  if (!parsed) {
    return { ok: false, message: "لا يوجد رمز نشط. اطلب رمزاً جديداً." };
  }
  if (Date.now() > parsed.expiry) {
    return { ok: false, message: "انتهت صلاحية الرمز. اطلب رمزاً جديداً." };
  }
  if (parsed.code !== String(code || "").trim()) {
    return { ok: false, message: "رمز التحقق غير صحيح." };
  }
  return { ok: true };
};

const validateLessonIds = (value, fieldName) => {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) {
    throw new Error(`${fieldName} must be an array`);
  }
  if (value.length > MAX_PROGRESS_ITEMS) {
    throw new Error(`${fieldName} exceeds maximum length`);
  }
  const normalized = value.map((item) => Number(item)).filter((item) => Number.isFinite(item));
  if (normalized.length !== value.length) {
    throw new Error(`${fieldName} must contain numeric lesson ids`);
  }
  return normalized;
};

const validatePassedQuizzes = (value) => {
  if (value === undefined) return undefined;
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("passed_quizzes must be an object");
  }
  const keys = Object.keys(value);
  if (keys.length > MAX_QUIZ_KEYS) {
    throw new Error("passed_quizzes exceeds maximum length");
  }
  return value;
};

const sendOtpEmail = async (to, code) => {
  await strapi.plugin("email").service("email").send({
    to,
    subject: "رمز استعادة كلمة المرور - SignSight",
    text: `رمز التحقق الخاص بك في SignSight: ${code}\n\nالرمز صالح لمدة 15 دقيقة.\n\nإذا لم تطلبي استعادة كلمة المرور، تجاهلي هذه الرسالة.`,
    html: `
      <div dir="rtl" style="font-family: Arial, sans-serif; line-height: 1.7; color: #0f172a;">
        <h2 style="color: #0d9488;">SignSight</h2>
        <p>رمز التحقق لاستعادة كلمة المرور:</p>
        <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #0d9488;">${code}</p>
        <p>الرمز صالح لمدة <strong>15 دقيقة</strong>.</p>
        <p style="color: #64748b; font-size: 13px;">إذا لم تطلبي استعادة كلمة المرور، تجاهلي هذه الرسالة.</p>
      </div>
    `,
  });
};

module.exports = (plugin) => {
  plugin.controllers.user.getProgress = async (ctx) => {
    const authUser = ctx.state.user;
    if (!authUser) {
      return ctx.unauthorized("You must be logged in");
    }

    const user = await strapi.entityService.findOne(
      "plugin::users-permissions.user",
      authUser.id,
      { fields: ["completed_lessons", "saved_lessons", "passed_quizzes"] }
    );

    ctx.body = {
      completed_lessons: user?.completed_lessons || [],
      saved_lessons: user?.saved_lessons || [],
      passed_quizzes: user?.passed_quizzes || {},
    };
  };

  plugin.controllers.user.updateProgress = async (ctx) => {
    const authUser = ctx.state.user;
    if (!authUser) {
      return ctx.unauthorized("You must be logged in");
    }

    const { completed_lessons, saved_lessons, passed_quizzes } = ctx.request.body;
    const data = {};

    try {
      if (completed_lessons !== undefined) {
        data.completed_lessons = validateLessonIds(completed_lessons, "completed_lessons");
      }
      if (saved_lessons !== undefined) {
        data.saved_lessons = validateLessonIds(saved_lessons, "saved_lessons");
      }
      if (passed_quizzes !== undefined) {
        data.passed_quizzes = validatePassedQuizzes(passed_quizzes);
      }
    } catch (validationError) {
      return ctx.badRequest(validationError.message);
    }

    const updatedUser = await strapi.entityService.update(
      "plugin::users-permissions.user",
      authUser.id,
      { data }
    );

    const {
      password,
      resetPasswordToken,
      confirmationToken,
      ...sanitized
    } = updatedUser;

    ctx.body = sanitized;
  };

  // Strapi v5: auth controller is a factory — must wrap it, not assign on the function
  const originalAuthFactory = plugin.controllers.auth;

  plugin.controllers.auth = ({ strapi: strapiInstance }) => {
    const baseAuth = originalAuthFactory({ strapi: strapiInstance });

    return {
      ...baseAuth,

      async requestResetCode(ctx) {
        const { email } = ctx.request.body || {};
        if (!email) {
          return ctx.badRequest("البريد الإلكتروني مطلوب");
        }

        const rateKey = getClientKey(ctx, `reset:${normalizeEmail(email)}`);
        if (!checkRateLimit(rateKey, { max: 5, windowMs: 15 * 60 * 1000 })) {
          ctx.status = 429;
          ctx.body = { error: { message: "محاولات كثيرة. حاول لاحقاً." } };
          return;
        }

        const user = await findUserByEmail(email);
        const genericMessage =
          "إذا كان البريد مسجّلاً، سيتم إرسال رمز التحقق إليه.";

        if (!user) {
          ctx.body = { ok: true, message: genericMessage };
          return;
        }

        const code = generateOtp();

        await strapi.db.query("plugin::users-permissions.user").update({
          where: { id: user.id },
          data: { resetPasswordToken: encodeOtpToken(code) },
        });

        try {
          await sendOtpEmail(user.email, code);
        } catch (err) {
          strapi.log.error("Failed to send reset OTP email", err);

          if (process.env.NODE_ENV !== "production") {
            strapi.log.warn(`[DEV] Reset OTP generated for ${user.email} — check Strapi logs`);
            ctx.body = {
              ok: true,
              message: "تم إنشاء الرمز (وضع التطوير — راجع سجل Strapi).",
            };
            return;
          }

          return ctx.internalServerError(
            "تعذر إرسال البريد. تحققي من إعدادات SMTP في Strapi."
          );
        }

        ctx.body = {
          ok: true,
          message: genericMessage,
        };
      },

      async verifyResetCode(ctx) {
        const { email, code } = ctx.request.body || {};
        if (!email || !code) {
          return ctx.badRequest("البريد الإلكتروني والرمز مطلوبان");
        }

        const rateKey = getClientKey(ctx, `verify:${normalizeEmail(email)}`);
        if (!checkRateLimit(rateKey, { max: 10, windowMs: 15 * 60 * 1000 })) {
          ctx.status = 429;
          ctx.body = { error: { message: "محاولات كثيرة. حاول لاحقاً." } };
          return;
        }

        const user = await findUserByEmail(email);
        if (!user) {
          return ctx.badRequest("رمز التحقق غير صحيح.");
        }

        const result = verifyOtpForUser(user, code);
        if (!result.ok) {
          return ctx.badRequest(result.message);
        }

        ctx.body = {
          ok: true,
          message: "تم التحقق من الرمز بنجاح.",
        };
      },

      async resetPasswordOtp(ctx) {
        const { email, code, password, passwordConfirmation } =
          ctx.request.body || {};

        if (!email || !code || !password || !passwordConfirmation) {
          return ctx.badRequest("جميع الحقول مطلوبة");
        }

        const rateKey = getClientKey(ctx, `reset-final:${normalizeEmail(email)}`);
        if (!checkRateLimit(rateKey, { max: 10, windowMs: 15 * 60 * 1000 })) {
          ctx.status = 429;
          ctx.body = { error: { message: "محاولات كثيرة. حاول لاحقاً." } };
          return;
        }

        if (password.length < MIN_PASSWORD_LENGTH) {
          return ctx.badRequest(`كلمة المرور يجب أن تكون ${MIN_PASSWORD_LENGTH} أحرف على الأقل`);
        }

        if (password !== passwordConfirmation) {
          return ctx.badRequest("كلمتا المرور غير متطابقتين");
        }

        const user = await findUserByEmail(email);
        if (!user) {
          return ctx.badRequest("رمز التحقق غير صحيح.");
        }

        const result = verifyOtpForUser(user, code);
        if (!result.ok) {
          return ctx.badRequest(result.message);
        }

        await strapi.plugin("users-permissions").service("user").edit(user.id, {
          password,
          resetPasswordToken: null,
        });

        ctx.body = {
          ok: true,
          message: "تم تغيير كلمة المرور بنجاح.",
        };
      },
    };
  };

  plugin.routes["content-api"].routes.unshift(
    {
      method: "GET",
      path: "/users/me/progress",
      handler: "user.getProgress",
      config: { prefix: "", policies: [], middlewares: [] },
    },
    {
      method: "PUT",
      path: "/users/me/progress",
      handler: "user.updateProgress",
      config: { prefix: "", policies: [], middlewares: [] },
    },
    {
      method: "POST",
      path: "/auth/request-reset-code",
      handler: "auth.requestResetCode",
      config: { prefix: "", policies: [], middlewares: [], auth: false },
    },
    {
      method: "POST",
      path: "/auth/verify-reset-code",
      handler: "auth.verifyResetCode",
      config: { prefix: "", policies: [], middlewares: [], auth: false },
    },
    {
      method: "POST",
      path: "/auth/reset-password-otp",
      handler: "auth.resetPasswordOtp",
      config: { prefix: "", policies: [], middlewares: [], auth: false },
    }
  );

  return plugin;
};
