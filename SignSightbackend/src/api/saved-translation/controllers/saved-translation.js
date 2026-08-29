'use strict';

const { createCoreController } = require('@strapi/strapi').factories;

const AI_SERVER_URL = process.env.AI_SERVER_URL || 'http://localhost:8000';
const AI_API_KEY = process.env.AI_API_KEY || '';

const requireAuthUser = async (ctx, strapi) => {
  let user = ctx.state.user;
  if (!user) {
    const authHeader = ctx.request.header.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (token) {
      try {
        const payload = await strapi
          .plugin('users-permissions')
          .service('jwt')
          .verify(token);
        user = await strapi.db.query('plugin::users-permissions.user').findOne({
          where: { id: payload.id },
          populate: ['role'],
        });
      } catch {
        user = null;
      }
    }
  }
  if (!user) {
    ctx.unauthorized('You must be logged in');
    return null;
  }
  return user;
};

const requireAdminUser = async (ctx, strapi) => {
  const user = await requireAuthUser(ctx, strapi);
  if (!user) return null;
  const roleType = user.role?.type || user.role?.name;
  if (roleType !== 'admin') {
    ctx.forbidden('Admin access required');
    return null;
  }
  return user;
};

const buildAiHeaders = () => {
  const headers = { 'Content-Type': 'application/json' };
  if (AI_API_KEY) {
    headers['X-API-Key'] = AI_API_KEY;
  }
  return headers;
};

const reloadAiGestures = async (strapi) => {
  try {
    const response = await fetch(`${AI_SERVER_URL}/reload-gestures`, {
      method: 'POST',
      headers: buildAiHeaders(),
    });
    if (!response.ok) {
      strapi.log.warn('AI reload-gestures failed after delete');
    }
  } catch (error) {
    strapi.log.warn('AI reload-gestures unreachable after delete:', error.message);
  }
};

const removeAiGesture = async (strapi, { entryId, word }) => {
  try {
    const response = await fetch(`${AI_SERVER_URL}/remove-gesture`, {
      method: 'POST',
      headers: buildAiHeaders(),
      body: JSON.stringify({
        entry_id: String(entryId),
        word: word || undefined,
      }),
    });
    if (!response.ok) {
      strapi.log.warn(`AI remove-gesture failed after delete: ${response.status}`);
    }
  } catch (error) {
    strapi.log.warn('AI remove-gesture unreachable after delete:', error.message);
  }
  // دائماً أعد البناء من Strapi حتى لا تبقى كلمات محذوفة في gesture_db
  await reloadAiGestures(strapi);
};

const removeAiWord = async (strapi, word) => {
  try {
    const response = await fetch(`${AI_SERVER_URL}/remove-word`, {
      method: 'POST',
      headers: buildAiHeaders(),
      body: JSON.stringify({ word }),
    });
    if (!response.ok) {
      strapi.log.warn(`AI remove-word failed after delete: ${response.status}`);
    }
  } catch (error) {
    strapi.log.warn('AI remove-word unreachable after delete:', error.message);
  }
  await reloadAiGestures(strapi);
};

const resolveVideoId = (entry) => {
  const video = entry?.video;
  if (!video) return null;
  if (typeof video === 'number') return video;
  if (video.id) return video.id;
  if (video.data?.id) return video.data.id;
  return null;
};

const getPublicBaseUrl = () => {
  const explicit = process.env.PUBLIC_URL || process.env.STRAPI_PUBLIC_URL;
  if (explicit) return explicit.replace(/\/+$/, '');
  const port = process.env.PORT || 1337;
  return `http://localhost:${port}`;
};

const toAbsoluteMediaUrl = (url) => {
  if (!url) return url;
  if (url.startsWith('http')) return url;
  return `${getPublicBaseUrl()}${url.startsWith('/') ? url : `/${url}`}`;
};

const resolveVideoUrl = (entry) => {
  const video = entry?.video;
  if (!video) return null;
  if (typeof video === 'string') return toAbsoluteMediaUrl(video);
  if (video.url) return toAbsoluteMediaUrl(video.url);
  if (video.data?.url) return toAbsoluteMediaUrl(video.data.url);
  if (video.data?.attributes?.url) return toAbsoluteMediaUrl(video.data.attributes.url);
  return null;
};

async function analyzeWithAi(strapi, { documentId, word, videoUrl, nearFace = null }) {
  if (!videoUrl) {
    return { ok: false, error: 'رابط الفيديو غير متوفر' };
  }

  try {
    const payload = {
      entry_id: String(documentId),
      word,
      video_url: toAbsoluteMediaUrl(videoUrl),
    };
    if (nearFace === true || nearFace === false) {
      payload.near_face = nearFace;
    }

    const aiResponse = await fetch(`${AI_SERVER_URL}/api/process-video`, {
      method: 'POST',
      headers: buildAiHeaders(),
      body: JSON.stringify(payload),
    });

    if (!aiResponse.ok) {
      const errBody = await aiResponse.json().catch(() => ({}));
      const detail = errBody.detail || errBody.error || `HTTP ${aiResponse.status}`;
      strapi.log.warn(`AI processing failed for "${word}":`, detail);
      return { ok: false, error: detail };
    }

    const aiData = await aiResponse.json();
    await strapi.documents('api::saved-translation.saved-translation').update({
      documentId,
      data: {
        is_analyzed: true,
        extracted_keypoints: aiData.keypoints,
      },
      status: 'published',
    });

    return { ok: true, keypoints: aiData.keypoints };
  } catch (aiError) {
    strapi.log.error(`AI server unreachable for "${word}":`, aiError.message);
    return { ok: false, error: 'سيرفر FastAPI غير متصل — أعدي تشغيل npm run dev' };
  }
}

module.exports = createCoreController(
  'api::saved-translation.saved-translation',
  ({ strapi }) => ({
    async saveSign(ctx) {
      if (!(await requireAuthUser(ctx, strapi))) return;

      const { word, videoId, details, videoUrl: clientVideoUrl } = ctx.request.body || {};

      if (!word || !videoId) {
        return ctx.badRequest('word and videoId are required');
      }

      try {
        const entry = await strapi
          .documents('api::saved-translation.saved-translation')
          .create({
            data: {
              word,
              details: details || { note: 'تم التسجيل عبر صفحة التدريب' },
              video: videoId,
              is_analyzed: false,
            },
            status: 'published',
          });

        const documentId = entry.documentId || entry.id;

        const populated = await strapi
          .documents('api::saved-translation.saved-translation')
          .findOne({
            documentId,
            populate: ['video'],
            status: 'published',
          });

        const videoUrl =
          clientVideoUrl ||
          populated?.video?.url ||
          populated?.video?.data?.attributes?.url;

        let analysis = { ok: false, error: 'لم يُجرَ التحليل بعد' };
        if (videoUrl) {
          const nearFace =
            details?.nearFace === true || details?.nearFace === false
              ? details.nearFace
              : details?.signLocation === 'near_face'
                ? true
                : details?.signLocation === 'open_space'
                  ? false
                  : null;

          analysis = await analyzeWithAi(strapi, {
            documentId,
            word,
            videoUrl,
            nearFace,
          });
          if (analysis.ok) {
            entry.is_analyzed = true;
          }
        }

        ctx.body = {
          data: entry,
          analysis: {
            ok: analysis.ok,
            error: analysis.error || null,
          },
        };
      } catch (error) {
        strapi.log.error('saveSign error:', error);
        return ctx.internalServerError('Failed to save sign record');
      }
    },

    async reprocessPending(ctx) {
      if (!(await requireAuthUser(ctx, strapi))) return;

      try {
        const entries = await strapi
          .documents('api::saved-translation.saved-translation')
          .findMany({
            populate: ['video'],
            status: 'published',
          });

        const pending = entries.filter((item) => !item.is_analyzed);
        const processed = [];
        const failed = [];

        for (const item of pending) {
          const documentId = item.documentId || item.id;
          const word = item.word;
          const videoUrl = resolveVideoUrl(item);

          if (!word || !videoUrl) {
            failed.push({ documentId, word, error: 'بيانات الفيديو ناقصة' });
            continue;
          }

          const details = item.details || {};
          const nearFace =
            details.nearFace === true || details.nearFace === false
              ? details.nearFace
              : details.signLocation === 'near_face'
                ? true
                : details.signLocation === 'open_space'
                  ? false
                  : null;

          const result = await analyzeWithAi(strapi, {
            documentId,
            word,
            videoUrl,
            nearFace,
          });
          if (result.ok) {
            processed.push({ documentId, word });
          } else {
            failed.push({ documentId, word, error: result.error });
          }
        }

        ctx.body = {
          data: {
            processed,
            failed,
            total_pending: pending.length,
          },
        };
      } catch (error) {
        strapi.log.error('reprocessPending error:', error);
        return ctx.internalServerError('Failed to reprocess pending videos');
      }
    },

    async listAll(ctx) {
      const internalToken = process.env.STRAPI_INTERNAL_TOKEN;
      const providedToken = ctx.request.header['x-internal-token'];
      const isInternal = Boolean(internalToken && providedToken === internalToken);

      if (!isInternal && !(await requireAuthUser(ctx, strapi))) return;

      try {
        const entries = await strapi
          .documents('api::saved-translation.saved-translation')
          .findMany({
            populate: ['video'],
            status: 'published',
          });

        ctx.body = { data: entries };
      } catch (error) {
        strapi.log.error('listAll error:', error);
        return ctx.internalServerError('Failed to fetch sign records');
      }
    },

    async deleteSign(ctx) {
      if (!(await requireAuthUser(ctx, strapi))) return;

      const { documentId } = ctx.request.body || {};
      if (!documentId) {
        return ctx.badRequest('documentId is required');
      }

      try {
        const entry = await strapi
          .documents('api::saved-translation.saved-translation')
          .findOne({
            documentId,
            populate: ['video'],
            status: 'published',
          });

        if (!entry) {
          return ctx.notFound('Sign record not found');
        }

        const videoId = resolveVideoId(entry);
        if (videoId) {
          try {
            await strapi.plugin('upload').service('upload').remove({ id: videoId });
          } catch (mediaError) {
            strapi.log.warn(`Could not delete media ${videoId}:`, mediaError.message);
          }
        }

        await strapi.documents('api::saved-translation.saved-translation').delete({
          documentId,
        });

        await removeAiGesture(strapi, {
          entryId: documentId,
          word: entry.word,
        });

        ctx.body = {
          data: {
            deleted: documentId,
            word: entry.word,
          },
        };
      } catch (error) {
        strapi.log.error('deleteSign error:', error);
        return ctx.internalServerError('Failed to delete sign record');
      }
    },

    async deleteWord(ctx) {
      if (!(await requireAuthUser(ctx, strapi))) return;

      const { word } = ctx.request.body || {};
      const trimmed = String(word || '').trim();
      if (!trimmed) {
        return ctx.badRequest('word is required');
      }

      try {
        const entries = await strapi
          .documents('api::saved-translation.saved-translation')
          .findMany({
            filters: { word: trimmed },
            populate: ['video'],
            status: 'published',
          });

        const deletedIds = [];
        for (const entry of entries) {
          const documentId = entry.documentId || entry.id;
          const videoId = resolveVideoId(entry);
          if (videoId) {
            try {
              await strapi.plugin('upload').service('upload').remove({ id: videoId });
            } catch (mediaError) {
              strapi.log.warn(`Could not delete media ${videoId}:`, mediaError.message);
            }
          }
          await strapi.documents('api::saved-translation.saved-translation').delete({
            documentId,
          });
          deletedIds.push(documentId);
        }

        await removeAiWord(strapi, trimmed);

        ctx.body = {
          data: {
            word: trimmed,
            deletedCount: deletedIds.length,
            deletedIds,
          },
        };
      } catch (error) {
        strapi.log.error('deleteWord error:', error);
        return ctx.internalServerError('Failed to delete word training data');
      }
    },
  })
);
