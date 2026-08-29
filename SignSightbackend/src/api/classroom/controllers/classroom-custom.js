'use strict';

const crypto = require('crypto');

const requireUser = (ctx) => {
  const user = ctx.state.user;
  if (!user) {
    ctx.unauthorized('يجب تسجيل الدخول');
    return null;
  }
  return user;
};

const isTeacher = (user) => String(user?.accountType || 'student') === 'teacher';

const makeRoomCode = (id) => `signsight-${id}-${crypto.randomBytes(3).toString('hex')}`;

const findLiveClass = async (idOrDoc, populate = { teacher: true }) => {
  if (!idOrDoc) return null;
  const key = String(idOrDoc);

  try {
    const byDoc = await strapi.documents('api::live-class.live-class').findOne({
      documentId: key,
      populate,
    });
    if (byDoc) return byDoc;
  } catch {
    /* fallback below */
  }

  if (Number(key)) {
    try {
      const byId = await strapi.entityService.findOne('api::live-class.live-class', Number(key), {
        populate,
      });
      if (byId) return byId;
    } catch {
      /* fallback below */
    }
  }

  return strapi.db.query('api::live-class.live-class').findOne({
    where: {
      $or: [{ documentId: key }, ...(Number(key) ? [{ id: Number(key) }] : [])],
    },
    populate,
  });
};

const updateLiveClass = async (session, data) => {
  if (!session) return null;

  if (session.documentId) {
    return strapi.documents('api::live-class.live-class').update({
      documentId: session.documentId,
      data,
    });
  }

  if (session.id) {
    return strapi.entityService.update('api::live-class.live-class', session.id, { data });
  }

  return null;
};

const liveClassIdForRelation = (session) => session?.id || session?.documentId || null;

const getTeacherEnrolledStudents = async (teacherId) => {
  const enrollments = await strapi.entityService.findMany(
    'api::class-enrollment.class-enrollment',
    {
      filters: { teacher: teacherId, status: { $ne: 'cancelled' } },
      populate: { student: { fields: ['id', 'username', 'email'] } },
    }
  );
  const students = [];
  const seen = new Set();
  for (const en of enrollments || []) {
    const s = en.student;
    const sid = Number(s?.id || s);
    if (!sid || seen.has(sid)) continue;
    seen.add(sid);
    students.push(
      typeof s === 'object' && s
        ? { id: s.id, username: s.username, email: s.email }
        : { id: sid }
    );
  }
  return students;
};

const splitDoneMissing = (enrolled, doneIds) => {
  const doneSet = new Set([...doneIds].map(Number));
  const done = [];
  const missing = [];
  for (const s of enrolled) {
    if (doneSet.has(Number(s.id))) done.push(s);
    else missing.push(s);
  }
  return {
    done,
    missing,
    counts: {
      enrolled: enrolled.length,
      done: done.length,
      missing: missing.length,
    },
  };
};

/** جلسات live عالقة أكثر من 12 ساعة تُغلق تلقائياً */
const STALE_LIVE_MS = 12 * 60 * 60 * 1000;
const healStaleLiveSessions = async (sessions = []) => {
  const now = Date.now();
  const out = [];
  for (const session of sessions || []) {
    if (session?.status !== 'live') {
      out.push(session);
      continue;
    }
    const stamp = new Date(session.updatedAt || session.scheduledAt || 0).getTime();
    if (stamp && now - stamp > STALE_LIVE_MS) {
      try {
        const updated = await updateLiveClass(session, { status: 'ended' });
        out.push(updated || { ...session, status: 'ended' });
      } catch {
        out.push({ ...session, status: 'ended' });
      }
    } else {
      out.push(session);
    }
  }
  return out;
};

const absoluteUploadUrl = (url) => {
  if (!url) return '';
  if (String(url).startsWith('http')) return String(url);
  return `${strapi.config.get('server.url') || 'http://localhost:1337'}${url}`;
};

const uploadClassroomFile = async (file, { maxBytes, kinds }) => {
  const size = Number(file.size || 0);
  if (maxBytes && size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`حجم الملف يجب أن يكون ${mb}MB أو أقل`);
  }

  const mime = String(file.type || file.mimetype || '').toLowerCase();
  const name = String(file.name || file.originalFilename || '');
  const ok = kinds.some((kind) => {
    if (kind === 'image') {
      return mime.startsWith('image/') || /\.(jpe?g|png|webp|gif|avif)$/i.test(name);
    }
    if (kind === 'pdf') {
      return mime === 'application/pdf' || /\.pdf$/i.test(name);
    }
    if (kind === 'video') {
      return mime.startsWith('video/') || /\.(mp4|webm|mov|m4v|avi|mkv|ogv)$/i.test(name);
    }
    if (kind === 'audio') {
      return mime.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|webm)$/i.test(name);
    }
    return false;
  });

  if (!ok) throw new Error('نوع الملف غير مسموح');

  const uploaded = await strapi.plugin('upload').service('upload').upload({
    data: {},
    files: file,
  });
  const saved = Array.isArray(uploaded) ? uploaded[0] : uploaded;
  if (!saved?.url) throw new Error('فشل رفع الملف');
  return {
    url: absoluteUploadUrl(saved.url),
    name: saved.name || name || 'ملف',
  };
};

const pickFile = (value) => {
  if (!value) return null;
  return Array.isArray(value) ? value[0] : value;
};

/** أساتذة الطالب المسجّل عندهم (غير الملغى) */
const getStudentTeacherIds = async (studentId) => {
  const enrollments = await strapi.entityService.findMany(
    'api::class-enrollment.class-enrollment',
    {
      filters: { student: studentId, status: { $ne: 'cancelled' } },
      populate: {
        teacher: {
          fields: ['id', 'username', 'email', 'teacherBio', 'teacherAvatarUrl', 'accountType'],
        },
      },
    }
  );
  const map = new Map();
  for (const en of enrollments || []) {
    const t = en.teacher;
    const tid = t?.id || t;
    if (!tid) continue;
    if (!map.has(Number(tid))) {
      map.set(Number(tid), {
        teacher: typeof t === 'object' ? t : { id: tid },
        enrollment: en,
      });
    }
  }
  return { enrollments: enrollments || [], teacherMap: map, teacherIds: [...map.keys()] };
};

const assertStudentOfTeacher = async (studentId, teacherId) => {
  const list = await strapi.entityService.findMany('api::class-enrollment.class-enrollment', {
    filters: {
      student: studentId,
      teacher: teacherId,
      status: { $ne: 'cancelled' },
    },
    limit: 1,
  });
  return list?.length ? list[0] : null;
};

/** يحوّل id رقمي أو documentId لمستخدم إلى id رقمي */
const resolveUserId = async (idOrDoc) => {
  if (!idOrDoc) return null;
  const key = String(idOrDoc);
  const asNum = Number(key);
  if (Number.isFinite(asNum) && asNum > 0 && String(asNum) === key) {
    return asNum;
  }

  try {
    const byDoc = await strapi.db.query('plugin::users-permissions.user').findOne({
      where: { documentId: key },
      select: ['id'],
    });
    if (byDoc?.id) return byDoc.id;
  } catch {
    /* ignore */
  }

  try {
    const users = await strapi.entityService.findMany('plugin::users-permissions.user', {
      filters: { documentId: key },
      fields: ['id'],
      limit: 1,
    });
    if (users?.[0]?.id) return users[0].id;
  } catch {
    /* ignore */
  }

  return null;
};

module.exports = {
  /**
   * التحقق من كود دعوة الأستاذ (قبل تعبئة البيانات)
   */
  async verifyTeacherInvite(ctx) {
    const code = String(ctx.request.body?.code || '').trim().toUpperCase();
    if (!code) return ctx.badRequest('أدخلي كود الدخول السري');

    const invite = await strapi.db.query('api::teacher-invite.teacher-invite').findOne({
      where: { code },
    });
    if (!invite) {
      return ctx.badRequest('كود غير صحيح');
    }
    if (invite.used) {
      return ctx.badRequest('هذا الكود مستخدم مسبقاً — اطلبي كوداً جديداً من الإدارة');
    }

    ctx.body = {
      ok: true,
      label: invite.label || 'أستاذ',
      message: 'الكود صحيح — عبّئي بياناتك الآن',
    };
  },

  /**
   * تسجيل أستاذ فقط بكود سري صالح + بيانات + صورة اختيارية
   */
  async registerTeacher(ctx) {
    const body = ctx.request.body || {};
    const pick = (v) => (Array.isArray(v) ? v[0] : v);
    const inviteCode = String(pick(body.inviteCode) || pick(body.code) || '')
      .trim()
      .toUpperCase();
    const username = String(pick(body.username) || '').trim();
    const email = String(pick(body.email) || '').trim().toLowerCase();
    const password = String(pick(body.password) || '');
    const teacherBio = String(pick(body.teacherBio) || '').trim();

    if (!inviteCode) {
      return ctx.badRequest('كود الدخول السري مطلوب — التسجيل مفتوح فقط بدعوة');
    }
    if (!username || !email || !password) {
      return ctx.badRequest('الاسم والبريد وكلمة المرور مطلوبة');
    }
    if (username.length < 3) {
      return ctx.badRequest('الاسم يجب أن يكون 3 أحرف على الأقل');
    }
    if (password.length < 6) {
      return ctx.badRequest('كلمة المرور يجب أن تكون 6 رموز على الأقل');
    }

    const invite = await strapi.db.query('api::teacher-invite.teacher-invite').findOne({
      where: { code: inviteCode },
    });
    if (!invite) {
      return ctx.badRequest('كود غير صحيح');
    }
    if (invite.used) {
      return ctx.badRequest('هذا الكود مستخدم مسبقاً');
    }

    const existing = await strapi.db.query('plugin::users-permissions.user').findOne({
      where: {
        $or: [{ email }, { username }],
      },
    });
    if (existing) {
      return ctx.badRequest('البريد أو اسم المستخدم مستخدم مسبقاً');
    }

    const role = await strapi.db.query('plugin::users-permissions.role').findOne({
      where: { type: 'authenticated' },
    });
    if (!role) {
      return ctx.internalServerError('دور authenticated غير موجود');
    }

    // رفع الصورة إن وُجدت (multipart)
    let teacherAvatarUrl = '';
    const files = ctx.request.files;
    const avatarFile = files?.avatar || files?.file || files?.files;
    if (avatarFile) {
      try {
        const uploaded = await strapi.plugin('upload').service('upload').upload({
          data: {},
          files: Array.isArray(avatarFile) ? avatarFile[0] : avatarFile,
        });
        const file = Array.isArray(uploaded) ? uploaded[0] : uploaded;
        if (file?.url) {
          teacherAvatarUrl = file.url.startsWith('http')
            ? file.url
            : `${strapi.config.get('server.url') || 'http://localhost:1337'}${file.url}`;
        }
      } catch (err) {
        strapi.log.warn('Teacher avatar upload failed:', err.message);
      }
    } else if (body.teacherAvatarUrl) {
      teacherAvatarUrl = String(body.teacherAvatarUrl).trim();
    }

    const user = await strapi.plugin('users-permissions').service('user').add({
      username,
      email,
      password,
      provider: 'local',
      confirmed: true,
      blocked: false,
      role: role.id,
      accountType: 'teacher',
      teacherBio,
      teacherAvatarUrl,
    });

    await strapi.entityService.update('api::teacher-invite.teacher-invite', invite.id, {
      data: {
        used: true,
        usedAt: new Date().toISOString(),
        usedBy: user.id,
      },
    });

    const jwt = strapi.plugin('users-permissions').service('jwt').issue({ id: user.id });

    const safeUser = await strapi.entityService.findOne(
      'plugin::users-permissions.user',
      user.id,
      {
        fields: [
          'id',
          'username',
          'email',
          'accountType',
          'teacherBio',
          'teacherAvatarUrl',
          'confirmed',
          'blocked',
        ],
      }
    );

    ctx.body = { jwt, user: safeUser };
  },

  /**
   * تسجيل دخول مع التحقق من نوع الحساب
   */
  async loginByRole(ctx) {
    const { identifier, password, expectedRole } = ctx.request.body || {};
    if (!identifier || !password) {
      return ctx.badRequest('identifier و password مطلوبة');
    }

    const roleWanted = expectedRole === 'teacher' ? 'teacher' : 'student';

    try {
      const auth = await strapi.plugin('users-permissions').service('providers').callback(
        'local',
        { identifier, password }
      );
      // Strapi 5 may use different path - fallback to query + validatePassword
      void auth;
    } catch {
      /* use manual login below */
    }

    const user = await strapi.db.query('plugin::users-permissions.user').findOne({
      where: {
        $or: [
          { email: String(identifier).trim().toLowerCase() },
          { username: String(identifier).trim() },
        ],
      },
    });

    if (!user || user.blocked) {
      return ctx.badRequest('البريد أو كلمة المرور غير صحيحة');
    }

    const valid = await strapi
      .plugin('users-permissions')
      .service('user')
      .validatePassword(password, user.password);

    if (!valid) {
      return ctx.badRequest('البريد أو كلمة المرور غير صحيحة');
    }

    const accountType = user.accountType || 'student';
    if (roleWanted === 'teacher' && accountType !== 'teacher') {
      return ctx.forbidden('هذا الحساب ليس حساب أستاذ. استخدمي تسجيل دخول الطلاب.');
    }
    if (roleWanted === 'student' && accountType === 'teacher') {
      return ctx.forbidden('هذا حساب أستاذ. ادخلي من صفحة تسجيل دخول الأساتذة.');
    }

    const jwt = strapi.plugin('users-permissions').service('jwt').issue({ id: user.id });
    const safeUser = await strapi.entityService.findOne(
      'plugin::users-permissions.user',
      user.id,
      { fields: ['id', 'username', 'email', 'accountType', 'teacherBio', 'confirmed', 'blocked'] }
    );

    ctx.body = { jwt, user: safeUser };
  },

  /** دروس الأستاذ */
  async myLessons(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const lessons = await strapi.entityService.findMany('api::teacher-lesson.teacher-lesson', {
      filters: { teacher: user.id },
      sort: { createdAt: 'desc' },
    });
    ctx.body = { data: lessons };
  },

  async createLesson(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const body = ctx.request.body || {};
    const pick = (v) => (Array.isArray(v) ? v[0] : v);
    const title = String(pick(body.title) || '').trim();
    const description = String(pick(body.description) || '');
    const level = String(pick(body.level) || 'مبتدئ');
    const category = String(pick(body.category) || '');
    const unit = String(pick(body.unit) || 'عام').trim() || 'عام';
    const videoUrl = String(pick(body.videoUrl) || '');
    const scheduledAt = pick(body.scheduledAt) || null;
    const status = pick(body.status) === 'draft' ? 'draft' : 'published';

    if (!title) return ctx.badRequest('عنوان الدرس مطلوب');

    const absoluteUploadUrl = (url) => {
      if (!url) return '';
      if (String(url).startsWith('http')) return String(url);
      return `${strapi.config.get('server.url') || 'http://localhost:1337'}${url}`;
    };

    const uploadOne = async (file, { maxBytes, kinds }) => {
      const size = Number(file.size || 0);
      if (maxBytes && size > maxBytes) {
        const mb = Math.round(maxBytes / (1024 * 1024));
        throw new Error(`حجم الملف يجب أن يكون ${mb}MB أو أقل`);
      }

      const mime = String(file.type || file.mimetype || '').toLowerCase();
      const name = String(file.name || file.originalFilename || '');
      const ok = kinds.some((kind) => {
        if (kind === 'image') {
          return mime.startsWith('image/') || /\.(jpe?g|png|webp|gif|avif)$/i.test(name);
        }
        if (kind === 'pdf') {
          return mime === 'application/pdf' || /\.pdf$/i.test(name);
        }
        if (kind === 'video') {
          return (
            mime.startsWith('video/') ||
            /\.(mp4|webm|mov|m4v|avi|mkv|ogv)$/i.test(name)
          );
        }
        return false;
      });

      if (!ok) {
        throw new Error('نوع الملف غير مسموح');
      }

      const uploaded = await strapi.plugin('upload').service('upload').upload({
        data: {},
        files: file,
      });
      const saved = Array.isArray(uploaded) ? uploaded[0] : uploaded;
      if (!saved?.url) throw new Error('فشل رفع الملف');
      return {
        url: absoluteUploadUrl(saved.url),
        name: saved.name || name || 'ملف',
      };
    };

    let attachmentUrl = '';
    let attachmentName = '';
    let resolvedVideoUrl = String(videoUrl || '').trim();

    const files = ctx.request.files || {};
    const pickFile = (value) => {
      if (!value) return null;
      return Array.isArray(value) ? value[0] : value;
    };

    const attachmentFile = pickFile(
      files.attachment || files.file || files.files || files.cover
    );
    const videoFile = pickFile(files.video || files.videoFile || files.lessonVideo);

    try {
      if (attachmentFile) {
        const saved = await uploadOne(attachmentFile, {
          maxBytes: 10 * 1024 * 1024,
          kinds: ['image', 'pdf'],
        });
        attachmentUrl = saved.url;
        attachmentName = saved.name;
      }

      if (videoFile) {
        // فيديو من جهاز الأستاذ — حتى ~2GB
        const saved = await uploadOne(videoFile, {
          maxBytes: 2 * 1024 * 1024 * 1024,
          kinds: ['video'],
        });
        resolvedVideoUrl = saved.url;
      }
    } catch (err) {
      strapi.log.warn('Lesson file upload failed:', err.message);
      return ctx.badRequest(err.message || 'فشل رفع الملف');
    }

    const lesson = await strapi.entityService.create('api::teacher-lesson.teacher-lesson', {
      data: {
        title,
        description,
        level,
        category,
        unit,
        videoUrl: resolvedVideoUrl,
        attachmentUrl,
        attachmentName,
        scheduledAt: scheduledAt || null,
        status,
        teacher: user.id,
      },
    });

    // إشعار الطلاب عند نشر درس جديد
    if (status === 'published') {
      const enrollments = await strapi.entityService.findMany(
        'api::class-enrollment.class-enrollment',
        {
          filters: { teacher: user.id, status: { $ne: 'cancelled' } },
          populate: { student: true },
        }
      );
      for (const en of enrollments || []) {
        const sid = en.student?.id || en.student;
        if (!sid) continue;
        try {
          await strapi.entityService.create('api::app-notification.app-notification', {
            data: {
              title: 'درس جديد',
              message: `الأستاذ نشر درساً جديداً: «${title}»`,
              type: 'general',
              read: false,
              link: '/student/lessons',
              recipient: sid,
            },
          });
        } catch (err) {
          strapi.log.warn(`Failed to notify student ${sid} about lesson:`, err.message);
        }
      }
    }

    // تأكيد الربط بالأستاذ (Strapi 5) ثم إرجاع السجل الكامل
    const saved = await strapi.entityService.findOne(
      'api::teacher-lesson.teacher-lesson',
      lesson.id,
      { populate: { teacher: { fields: ['id', 'username', 'email'] } } }
    );

    ctx.body = { data: saved || lesson };
  },

  /** جلسات مباشرة */
  async mySessions(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const sessions = await strapi.entityService.findMany('api::live-class.live-class', {
      filters: { teacher: user.id },
      sort: { scheduledAt: 'asc' },
      populate: { teacherLesson: true },
    });
    ctx.body = { data: await healStaleLiveSessions(sessions) };
  },

  async createSession(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const { title, description, scheduledAt, maxStudents, teacherLessonId } = ctx.request.body || {};
    if (!title || !scheduledAt) {
      return ctx.badRequest('العنوان وموعد الجلسة مطلوبان');
    }

    const draft = await strapi.entityService.create('api::live-class.live-class', {
      data: {
        title: String(title).trim(),
        description: description || '',
        scheduledAt,
        status: 'scheduled',
        maxStudents: maxStudents || 30,
        teacher: user.id,
        teacherLesson: teacherLessonId || null,
        roomCode: 'pending',
      },
    });

    const roomCode = makeRoomCode(draft.id);
    const session = await strapi.entityService.update('api::live-class.live-class', draft.id, {
      data: { roomCode },
    });

    // إشعار الطلاب المسجّلين عند جدولة جلسة جديدة
    const enrollments = await strapi.entityService.findMany('api::class-enrollment.class-enrollment', {
      filters: {
        teacher: user.id,
        status: { $ne: 'cancelled' },
      },
      populate: { student: true },
    });

    const notified = new Set();
    for (const en of enrollments) {
      const studentId = en.student?.id || en.student;
      if (!studentId || notified.has(studentId)) continue;
      notified.add(studentId);
      await strapi.entityService.create('api::app-notification.app-notification', {
        data: {
          title: 'جلسة جديدة مجدولة',
          message: `الأستاذ ${user.username} جدول جلسة «${session.title}» في ${new Date(scheduledAt).toLocaleString('ar')}`,
          type: 'session_scheduled',
          read: false,
          link: `/student/room/${session.documentId || session.id}`,
          recipient: studentId,
          liveClass: session.id,
        },
      });
    }

    ctx.body = { data: session };
  },

  /**
   * فتح الجلسة → حالة live + إشعار فقط للطلاب المسجّلين عند هذا الأستاذ
   */
  async openSession(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const { id } = ctx.params;
    const session = await findLiveClass(id, { teacher: true });

    if (!session) return ctx.notFound('الجلسة غير موجودة');
    const teacherId = session.teacher?.id || session.teacher;
    if (Number(teacherId) !== Number(user.id)) {
      return ctx.forbidden('ليست جلستك');
    }

    const roomCode = session.roomCode && session.roomCode !== 'pending'
      ? session.roomCode
      : makeRoomCode(session.id || session.documentId);
    const updated = await updateLiveClass(session, { status: 'live', roomCode });
    if (!updated) return ctx.internalServerError('تعذر تحديث الجلسة');

    const enrollments = await strapi.entityService.findMany('api::class-enrollment.class-enrollment', {
      filters: {
        teacher: user.id,
        status: { $ne: 'cancelled' },
      },
      populate: { student: true },
    });

    const notified = new Set();
    let notifyCount = 0;
    for (const en of enrollments) {
      const studentId = en.student?.id || en.student;
      if (!studentId || notified.has(studentId)) continue;
      notified.add(studentId);
      try {
        await strapi.entityService.create('api::app-notification.app-notification', {
          data: {
            title: 'الجلسة بدأت الآن',
            message: `الأستاذ ${user.username} فتح جلسة «${session.title}» — ادخلي الآن`,
            type: 'session_live',
            read: false,
            link: `/student/room/${updated.documentId || updated.id}`,
            recipient: studentId,
            ...(liveClassIdForRelation(updated)
              ? { liveClass: liveClassIdForRelation(updated) }
              : {}),
          },
        });
        notifyCount += 1;
      } catch (err) {
        strapi.log.warn(`Failed to notify student ${studentId}:`, err.message);
      }
    }

    ctx.body = {
      data: updated,
      notifiedStudents: notifyCount,
    };
  },

  async endSession(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const { id } = ctx.params;
    const session = await findLiveClass(id, { teacher: true });
    if (!session) return ctx.notFound('الجلسة غير موجودة');
    const teacherId = session.teacher?.id || session.teacher;
    if (Number(teacherId) !== Number(user.id)) {
      return ctx.forbidden('ليست جلستك');
    }

    const updated = await updateLiveClass(session, { status: 'ended' });
    if (!updated) return ctx.internalServerError('تعذر إنهاء الجلسة');
    ctx.body = { data: updated };
  },

  /** كل طلاب الموقع + حالة الانضمام (عندي / عند أستاذ آخر / متاح) */
  async myStudents(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const allUsers = await strapi.entityService.findMany('plugin::users-permissions.user', {
      filters: {
        blocked: false,
        $or: [
          { accountType: 'student' },
          { accountType: { $null: true } },
        ],
      },
      fields: ['id', 'username', 'email', 'accountType', 'createdAt'],
      sort: { createdAt: 'desc' },
    });

    const students = (allUsers || []).filter(
      (u) => String(u.accountType || 'student') !== 'teacher' && Number(u.id) !== Number(user.id)
    );

    // كل الانضمامات النشطة في الموقع (أي أستاذ)
    const allEnrollments = await strapi.entityService.findMany(
      'api::class-enrollment.class-enrollment',
      {
        filters: { status: { $ne: 'cancelled' } },
        populate: {
          student: { fields: ['id'] },
          teacher: { fields: ['id', 'username'] },
        },
      }
    );

    // أول أستاذ نشط لكل طالب (طالب واحد = أستاذ واحد)
    const studentTeacherMap = new Map();
    for (const en of allEnrollments || []) {
      const sid = en.student?.id || en.student;
      if (!sid || studentTeacherMap.has(sid)) continue;
      const tid = en.teacher?.id || en.teacher;
      studentTeacherMap.set(sid, {
        teacherId: tid,
        teacherName: en.teacher?.username || 'أستاذ آخر',
      });
    }

    const data = students.map((s) => {
      const link = studentTeacherMap.get(s.id);
      const enrolledWithMe = link && Number(link.teacherId) === Number(user.id);
      const enrolledWithOther = link && Number(link.teacherId) !== Number(user.id);
      return {
        id: s.id,
        username: s.username,
        email: s.email,
        accountType: s.accountType || 'student',
        createdAt: s.createdAt,
        enrolledWithMe: Boolean(enrolledWithMe),
        enrolledWithOther: Boolean(enrolledWithOther),
        otherTeacherName: enrolledWithOther ? link.teacherName : null,
        canAdd: !link,
      };
    });

    ctx.body = { data, total: data.length };
  },

  /** الأستاذ يضم طالباً — فقط إن لم يكن عند أستاذ آخر */
  async addStudent(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const { studentId } = ctx.request.body || {};
    if (!studentId) return ctx.badRequest('studentId مطلوب');

    const student = await strapi.entityService.findOne(
      'plugin::users-permissions.user',
      studentId,
      { fields: ['id', 'accountType', 'username', 'email', 'blocked'] }
    );
    if (!student || student.blocked) return ctx.badRequest('الطالب غير موجود');
    if (String(student.accountType || 'student') === 'teacher') {
      return ctx.badRequest('لا يمكن إضافة حساب أستاذ كطالب');
    }

    const existingAny = await strapi.entityService.findMany(
      'api::class-enrollment.class-enrollment',
      {
        filters: {
          student: studentId,
          status: { $ne: 'cancelled' },
        },
        populate: { teacher: { fields: ['id', 'username'] } },
        limit: 1,
      }
    );

    if (existingAny?.length) {
      const tid = existingAny[0].teacher?.id || existingAny[0].teacher;
      if (Number(tid) === Number(user.id)) {
        ctx.body = { data: existingAny[0], already: true };
        return;
      }
      const otherName = existingAny[0].teacher?.username || 'أستاذ آخر';
      return ctx.badRequest(`هذا الطالب مضاف عند «${otherName}» ولا يمكن ضمّه`);
    }

    const enrollment = await strapi.entityService.create('api::class-enrollment.class-enrollment', {
      data: {
        student: studentId,
        teacher: user.id,
        status: 'booked',
      },
      populate: {
        student: { fields: ['id', 'username', 'email'] },
      },
    });

    ctx.body = { data: enrollment };
  },

  /** قائمة الأساتذة للطالب */
  async listTeachers(ctx) {
    const user = requireUser(ctx);
    if (!user) return;

    const teachers = await strapi.entityService.findMany('plugin::users-permissions.user', {
      filters: { accountType: 'teacher', blocked: false },
      fields: ['id', 'username', 'email', 'teacherBio', 'teacherAvatarUrl', 'accountType'],
    });
    ctx.body = { data: teachers };
  },

  /** حجز درس / التسجيل عند أستاذ */
  async enroll(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (isTeacher(user)) return ctx.forbidden('الحجز للطلاب فقط');

    const { teacherId, teacherLessonId, liveClassId } = ctx.request.body || {};
    if (!teacherId) return ctx.badRequest('teacherId مطلوب');

    const teacher = await strapi.entityService.findOne('plugin::users-permissions.user', teacherId, {
      fields: ['id', 'accountType', 'username'],
    });
    if (!teacher || String(teacher.accountType || '') !== 'teacher') {
      return ctx.badRequest('الأستاذ غير موجود');
    }

    // طالب واحد = أستاذ واحد فقط
    const anyEnrollment = await strapi.entityService.findMany(
      'api::class-enrollment.class-enrollment',
      {
        filters: {
          student: user.id,
          status: { $ne: 'cancelled' },
        },
        populate: { teacher: { fields: ['id', 'username'] } },
        limit: 1,
      }
    );
    if (anyEnrollment?.length) {
      const tid = anyEnrollment[0].teacher?.id || anyEnrollment[0].teacher;
      if (Number(tid) !== Number(teacherId)) {
        const name = anyEnrollment[0].teacher?.username || 'أستاذ آخر';
        return ctx.badRequest(`أنتِ مسجّلة عند «${name}» ولا يمكن الانضمام لأستاذ آخر`);
      }
    }

    // لا نمرّر علاقات undefined — تسبب Internal Server Error في SQLite
    const filters = {
      student: user.id,
      teacher: teacherId,
      status: { $ne: 'cancelled' },
    };
    if (teacherLessonId) filters.teacherLesson = teacherLessonId;
    if (liveClassId) filters.liveClass = liveClassId;

    const existing = await strapi.entityService.findMany('api::class-enrollment.class-enrollment', {
      filters,
      limit: 1,
    });

    if (existing?.length) {
      ctx.body = { data: existing[0], already: true };
      return;
    }

    // إذا مسجّلة عند نفس الأستاذ بدون درس محدد — اعتبرها موجودة عند التسجيل العام
    if (!teacherLessonId && !liveClassId && anyEnrollment?.length) {
      ctx.body = { data: anyEnrollment[0], already: true };
      return;
    }

    const data = {
      student: user.id,
      teacher: teacherId,
      status: 'booked',
    };
    if (teacherLessonId) data.teacherLesson = teacherLessonId;
    if (liveClassId) data.liveClass = liveClassId;

    const enrollment = await strapi.entityService.create('api::class-enrollment.class-enrollment', {
      data,
      populate: {
        teacher: { fields: ['id', 'username', 'email'] },
        teacherLesson: true,
        liveClass: true,
      },
    });

    ctx.body = { data: enrollment };
  },

  /** جدول الطالب: دروس محجوزة + مواعيد الجلسات */
  async studentSchedule(ctx) {
    const user = requireUser(ctx);
    if (!user) return;

    const enrollments = await strapi.entityService.findMany('api::class-enrollment.class-enrollment', {
      filters: { student: user.id, status: { $ne: 'cancelled' } },
      populate: {
        teacher: { fields: ['id', 'username', 'email', 'teacherBio'] },
        teacherLesson: true,
        liveClass: true,
      },
      sort: { createdAt: 'desc' },
    });

    // جلسات الأساتذة المسجّل عندهم الطالب
    const teacherIds = [
      ...new Set(
        enrollments
          .map((e) => e.teacher?.id || e.teacher)
          .filter(Boolean)
          .map(Number)
      ),
    ];

    let sessions = [];
    if (teacherIds.length) {
      sessions = await strapi.entityService.findMany('api::live-class.live-class', {
        filters: {
          teacher: { id: { $in: teacherIds } },
          status: { $in: ['scheduled', 'live'] },
        },
        populate: {
          teacher: { fields: ['id', 'username'] },
          teacherLesson: true,
        },
        sort: { scheduledAt: 'asc' },
      });
    }

    ctx.body = {
      data: {
        enrollments,
        sessions,
      },
    };
  },

  /** دروس أستاذ معيّن (للطالب) — يدعم id أو documentId */
  async teacherPublicLessons(ctx) {
    const user = requireUser(ctx);
    if (!user) return;

    const { teacherId } = ctx.params;
    const resolvedId = await resolveUserId(teacherId);
    if (!resolvedId) return ctx.notFound('الأستاذ غير موجود');

    const lessons = await strapi.entityService.findMany('api::teacher-lesson.teacher-lesson', {
      filters: { teacher: resolvedId, status: 'published' },
      sort: { createdAt: 'desc' },
    });
    const sessions = await strapi.entityService.findMany('api::live-class.live-class', {
      filters: {
        teacher: resolvedId,
        status: { $in: ['scheduled', 'live'] },
      },
      sort: { scheduledAt: 'asc' },
    });
    ctx.body = { data: { lessons, sessions } };
  },

  /** كل الدروس المنشورة من أساتذة الطالب المسجّل عندهم */
  async studentLessons(ctx) {
    const user = requireUser(ctx);
    if (!user) return;

    const enrollments = await strapi.entityService.findMany(
      'api::class-enrollment.class-enrollment',
      {
        filters: { student: user.id, status: { $ne: 'cancelled' } },
        populate: {
          teacher: {
            fields: ['id', 'username', 'email', 'teacherBio', 'teacherAvatarUrl', 'accountType'],
          },
        },
      }
    );

    const teacherMap = new Map();
    for (const en of enrollments || []) {
      const t = en.teacher;
      const tid = t?.id || t;
      if (!tid) continue;
      if (!teacherMap.has(Number(tid))) {
        teacherMap.set(Number(tid), typeof t === 'object' ? t : { id: tid });
      }
    }

    // إن لم يكن مسجّلاً عند أحد — أعرض دروس كل الأساتذة المنشورة (مستودع عام)
    let teacherIds = [...teacherMap.keys()];
    if (!teacherIds.length) {
      const teachers = await strapi.entityService.findMany('plugin::users-permissions.user', {
        filters: { accountType: 'teacher', blocked: false },
        fields: ['id', 'username', 'email', 'teacherBio', 'teacherAvatarUrl', 'accountType'],
      });
      for (const t of teachers || []) {
        teacherMap.set(Number(t.id), t);
      }
      teacherIds = [...teacherMap.keys()];
    }

    if (!teacherIds.length) {
      ctx.body = { data: [] };
      return;
    }

    const lessons = await strapi.entityService.findMany('api::teacher-lesson.teacher-lesson', {
      filters: {
        teacher: { id: { $in: teacherIds } },
        status: 'published',
      },
      populate: {
        teacher: {
          fields: ['id', 'username', 'email', 'teacherBio', 'teacherAvatarUrl', 'accountType'],
        },
      },
      sort: { createdAt: 'desc' },
    });

    const data = (lessons || []).map((lesson) => {
      const tid = lesson.teacher?.id || lesson.teacher;
      return {
        ...lesson,
        teacher: lesson.teacher || teacherMap.get(Number(tid)) || null,
      };
    });

    ctx.body = { data };
  },

  /** تفاصيل غرفة جلسة + صلاحية الدخول */
  async sessionRoom(ctx) {
    const user = requireUser(ctx);
    if (!user) return;

    const { id } = ctx.params;
    const session = await findLiveClass(id, {
      teacher: { fields: ['id', 'username', 'email', 'accountType'] },
      teacherLesson: true,
    });
    if (!session) return ctx.notFound('الجلسة غير موجودة');

    const teacherId = session.teacher?.id || session.teacher;
    const isOwner = Number(teacherId) === Number(user.id);

    if (!isOwner) {
      const enrollments = await strapi.entityService.findMany('api::class-enrollment.class-enrollment', {
        filters: {
          student: user.id,
          teacher: teacherId,
          status: { $ne: 'cancelled' },
        },
        limit: 1,
      });
      if (!enrollments?.length) {
        return ctx.forbidden('لستِ مسجّلة عند هذا الأستاذ — احجزي درساً أولاً');
      }

      // تسجيل حضور الطالب عند دخول غرفة جلسة مباشرة
      if (session.status === 'live') {
        const sessionId = session.id || liveClassIdForRelation(session);
        try {
          const existing = await strapi.entityService.findMany(
            'api::session-attendance.session-attendance',
            {
              filters: { liveClass: sessionId, student: user.id },
              limit: 1,
            }
          );
          if (!existing?.length) {
            await strapi.entityService.create('api::session-attendance.session-attendance', {
              data: {
                liveClass: sessionId,
                student: user.id,
                joinedAt: new Date().toISOString(),
              },
            });
          }
        } catch (err) {
          strapi.log.warn('Failed to record session attendance:', err.message);
        }
      }
    }

    ctx.body = {
      data: {
        ...session,
        canJoin: session.status === 'live' || isOwner,
        isTeacher: isOwner,
      },
    };
  },

  /** إشعارات المستخدم */
  async myNotifications(ctx) {
    const user = requireUser(ctx);
    if (!user) return;

    const notifications = await strapi.entityService.findMany('api::app-notification.app-notification', {
      filters: { recipient: user.id },
      sort: { createdAt: 'desc' },
      limit: 50,
      populate: { liveClass: true },
    });
    ctx.body = { data: notifications };
  },

  async markNotificationRead(ctx) {
    const user = requireUser(ctx);
    if (!user) return;

    const { id } = ctx.params;
    const note = await strapi.entityService.findOne('api::app-notification.app-notification', id, {
      populate: { recipient: true },
    });
    if (!note) return ctx.notFound();
    const rid = note.recipient?.id || note.recipient;
    if (Number(rid) !== Number(user.id)) return ctx.forbidden();

    const updated = await strapi.entityService.update('api::app-notification.app-notification', id, {
      data: { read: true },
    });
    ctx.body = { data: updated };
  },

  /** تحديث درس (وحدة/عنوان/…) */
  async updateLesson(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const { id } = ctx.params;
    const lesson = await strapi.entityService.findOne('api::teacher-lesson.teacher-lesson', id, {
      populate: { teacher: true },
    });
    if (!lesson) return ctx.notFound('الدرس غير موجود');
    const ownerId = lesson.teacher?.id || lesson.teacher;
    if (Number(ownerId) !== Number(user.id)) return ctx.forbidden('ليس درسك');

    const body = ctx.request.body || {};
    const pick = (v) => (Array.isArray(v) ? v[0] : v);
    const data = {};
    for (const key of ['title', 'description', 'level', 'category', 'unit', 'videoUrl', 'status', 'scheduledAt']) {
      if (pick(body[key]) !== undefined && pick(body[key]) !== null && String(pick(body[key])) !== '') {
        data[key] = pick(body[key]);
      }
    }
    if (body.status === 'draft' || body.status === 'published') data.status = body.status;

    const updated = await strapi.entityService.update('api::teacher-lesson.teacher-lesson', id, {
      data,
      populate: { teacher: { fields: ['id', 'username', 'email'] } },
    });
    ctx.body = { data: updated };
  },

  async attachSessionRecording(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const { id } = ctx.params;
    const session = await findLiveClass(id, { teacher: true });
    if (!session) return ctx.notFound('الجلسة غير موجودة');
    const teacherId = session.teacher?.id || session.teacher;
    if (Number(teacherId) !== Number(user.id)) return ctx.forbidden('ليست جلستك');

    const body = ctx.request.body || {};
    const pick = (v) => (Array.isArray(v) ? v[0] : v);
    let recordingUrl = String(pick(body.recordingUrl) || '').trim();

    const files = ctx.request.files || {};
    const videoFile = pickFile(files.recording || files.video || files.file);
    if (videoFile) {
      try {
        const saved = await uploadClassroomFile(videoFile, {
          maxBytes: 2 * 1024 * 1024 * 1024,
          kinds: ['video'],
        });
        recordingUrl = saved.url;
      } catch (err) {
        return ctx.badRequest(err.message || 'فشل رفع التسجيل');
      }
    }

    const updated = await updateLiveClass(session, {
      recordingUrl,
      ...(session.status !== 'ended' ? { status: 'ended' } : {}),
    });
    ctx.body = { data: updated };
  },

  /** لوحة تحكم الطالب */
  async studentDashboard(ctx) {
    const user = requireUser(ctx);
    if (!user) return;

    const { teacherIds, teacherMap, enrollments } = await getStudentTeacherIds(user.id);

    let nextSession = null;
    let upcomingSessions = [];
    if (teacherIds.length) {
      upcomingSessions = await strapi.entityService.findMany('api::live-class.live-class', {
        filters: {
          teacher: { id: { $in: teacherIds } },
          status: { $in: ['scheduled', 'live'] },
        },
        populate: { teacher: { fields: ['id', 'username'] } },
        sort: { scheduledAt: 'asc' },
        limit: 10,
      });
      nextSession =
        upcomingSessions.find((s) => s.status === 'live') || upcomingSessions[0] || null;
    }

    let upcomingAssignments = [];
    if (teacherIds.length) {
      const assignments = await strapi.entityService.findMany('api::assignment.assignment', {
        filters: {
          teacher: { id: { $in: teacherIds } },
          status: 'published',
        },
        populate: { teacher: { fields: ['id', 'username'] } },
        sort: { dueAt: 'asc' },
        limit: 20,
      });

      const mySubs = await strapi.entityService.findMany(
        'api::assignment-submission.assignment-submission',
        {
          filters: { student: user.id },
          populate: { assignment: true },
          limit: 100,
        }
      );

      upcomingAssignments = (assignments || [])
        .map((a) => {
          const sub = (mySubs || []).find(
            (s) => Number(s.assignment?.id || s.assignment) === Number(a.id)
          );
          return { ...a, submission: sub || null };
        })
        .slice(0, 8);
    }

    const teachers = [...teacherMap.values()].map((v) => v.teacher);

    ctx.body = {
      data: {
        nextSession,
        upcomingSessions,
        upcomingAssignments,
        teachers,
        enrollmentCount: enrollments.length,
      },
    };
  },

  /** جلسات الطالب: قادمة + أرشيف */
  async studentSessions(ctx) {
    const user = requireUser(ctx);
    if (!user) return;

    const { teacherIds } = await getStudentTeacherIds(user.id);
    if (!teacherIds.length) {
      ctx.body = { data: { upcoming: [], archive: [] } };
      return;
    }

    const all = await strapi.entityService.findMany('api::live-class.live-class', {
      filters: { teacher: { id: { $in: teacherIds } } },
      populate: {
        teacher: { fields: ['id', 'username'] },
        teacherLesson: true,
      },
      sort: { scheduledAt: 'desc' },
      limit: 100,
    });

    const healed = await healStaleLiveSessions(all || []);
    const upcoming = healed
      .filter((s) => s.status === 'scheduled' || s.status === 'live')
      .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));
    const archive = healed.filter((s) => s.status === 'ended');

    ctx.body = { data: { upcoming, archive } };
  },

  async studentAssignments(ctx) {
    const user = requireUser(ctx);
    if (!user) return;

    const { teacherIds } = await getStudentTeacherIds(user.id);
    if (!teacherIds.length) {
      ctx.body = { data: [] };
      return;
    }

    const assignments = await strapi.entityService.findMany('api::assignment.assignment', {
      filters: {
        teacher: { id: { $in: teacherIds } },
        status: 'published',
      },
      populate: { teacher: { fields: ['id', 'username'] }, teacherLesson: true },
      sort: { dueAt: 'asc' },
    });

    const subs = await strapi.entityService.findMany(
      'api::assignment-submission.assignment-submission',
      {
        filters: { student: user.id },
        populate: { assignment: true },
      }
    );
    const byAssignment = new Map();
    for (const s of subs || []) {
      const aid = s.assignment?.id || s.assignment;
      if (aid) byAssignment.set(Number(aid), s);
    }

    ctx.body = {
      data: (assignments || []).map((a) => ({
        ...a,
        submission: byAssignment.get(Number(a.id)) || null,
      })),
    };
  },

  async submitAssignment(ctx) {
    const user = requireUser(ctx);
    if (!user) return;

    const { id } = ctx.params;
    const assignment = await strapi.entityService.findOne('api::assignment.assignment', id, {
      populate: { teacher: true },
    });
    if (!assignment || assignment.status !== 'published') {
      return ctx.notFound('الواجب غير موجود');
    }

    const teacherId = assignment.teacher?.id || assignment.teacher;
    const enrolled = await assertStudentOfTeacher(user.id, teacherId);
    if (!enrolled) return ctx.forbidden('لستِ مسجّلة عند أستاذ هذا الواجب');

    if (enrolled.chatMutedUntil && new Date(enrolled.chatMutedUntil) > new Date()) {
      // mute is for chat only — submissions still allowed
    }

    const body = ctx.request.body || {};
    const pick = (v) => (Array.isArray(v) ? v[0] : v);
    let textAnswer = String(pick(body.textAnswer) || '').trim();
    let videoUrl = String(pick(body.videoUrl) || '').trim();
    let attachmentUrl = String(pick(body.attachmentUrl) || '').trim();

    const files = ctx.request.files || {};
    try {
      const videoFile = pickFile(files.video || files.videoFile);
      if (videoFile) {
        const saved = await uploadClassroomFile(videoFile, {
          maxBytes: 2 * 1024 * 1024 * 1024,
          kinds: ['video'],
        });
        videoUrl = saved.url;
      }
      const att = pickFile(files.attachment || files.file);
      if (att) {
        const saved = await uploadClassroomFile(att, {
          maxBytes: 50 * 1024 * 1024,
          kinds: ['image', 'pdf', 'video'],
        });
        attachmentUrl = saved.url;
      }
    } catch (err) {
      return ctx.badRequest(err.message || 'فشل رفع الملف');
    }

    if (!textAnswer && !videoUrl && !attachmentUrl) {
      return ctx.badRequest('أضيفي إجابة نصية أو فيديو أو مرفقاً');
    }

    const existing = await strapi.entityService.findMany(
      'api::assignment-submission.assignment-submission',
      {
        filters: { assignment: assignment.id, student: user.id },
        limit: 1,
      }
    );

    const payload = {
      textAnswer,
      videoUrl,
      attachmentUrl,
      status: 'submitted',
      submittedAt: new Date().toISOString(),
      score: null,
      teacherFeedback: null,
      feedbackMediaUrl: null,
      gradedAt: null,
    };

    let saved;
    if (existing?.[0]) {
      saved = await strapi.entityService.update(
        'api::assignment-submission.assignment-submission',
        existing[0].id,
        { data: payload, populate: { assignment: true, student: { fields: ['id', 'username'] } } }
      );
    } else {
      saved = await strapi.entityService.create(
        'api::assignment-submission.assignment-submission',
        {
          data: {
            ...payload,
            assignment: assignment.id,
            student: user.id,
          },
          populate: { assignment: true, student: { fields: ['id', 'username'] } },
        }
      );
    }

    ctx.body = { data: saved };
  },

  async myAssignments(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const list = await strapi.entityService.findMany('api::assignment.assignment', {
      filters: { teacher: user.id },
      sort: { createdAt: 'desc' },
      populate: { teacherLesson: true },
    });
    ctx.body = { data: list };
  },

  async createAssignment(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const body = ctx.request.body || {};
    const pick = (v) => (Array.isArray(v) ? v[0] : v);
    const title = String(pick(body.title) || '').trim();
    const instructions = String(pick(body.instructions) || '').trim();
    const dueAt = pick(body.dueAt) || null;
    const maxScore = Number(pick(body.maxScore) || 100);
    const status = pick(body.status) === 'draft' ? 'draft' : 'published';
    const teacherLessonId = pick(body.teacherLessonId) || null;

    if (!title) return ctx.badRequest('عنوان الواجب مطلوب');

    const created = await strapi.entityService.create('api::assignment.assignment', {
      data: {
        title,
        instructions,
        dueAt,
        maxScore: Number.isFinite(maxScore) ? maxScore : 100,
        status,
        teacher: user.id,
        teacherLesson: teacherLessonId || null,
      },
    });

    // إشعار الطلاب المسجّلين
    if (status === 'published') {
      const enrollments = await strapi.entityService.findMany(
        'api::class-enrollment.class-enrollment',
        {
          filters: { teacher: user.id, status: { $ne: 'cancelled' } },
          populate: { student: true },
        }
      );
      for (const en of enrollments || []) {
        const sid = en.student?.id || en.student;
        if (!sid) continue;
        await strapi.entityService.create('api::app-notification.app-notification', {
          data: {
            title: 'واجب جديد',
            message: `الأستاذ نشر واجباً: «${title}»`,
            type: 'general',
            read: false,
            link: '/student/assignments',
            recipient: sid,
          },
        });
      }
    }

    ctx.body = { data: created };
  },

  async assignmentSubmissions(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const { id } = ctx.params;
    const assignment = await strapi.entityService.findOne('api::assignment.assignment', id, {
      populate: { teacher: true },
    });
    if (!assignment) return ctx.notFound();
    const ownerId = assignment.teacher?.id || assignment.teacher;
    if (Number(ownerId) !== Number(user.id)) return ctx.forbidden();

    const list = await strapi.entityService.findMany(
      'api::assignment-submission.assignment-submission',
      {
        filters: { assignment: assignment.id },
        populate: {
          student: { fields: ['id', 'username', 'email'] },
          assignment: true,
        },
        sort: { submittedAt: 'desc' },
      }
    );

    const enrolled = await getTeacherEnrolledStudents(user.id);
    const submittedIds = (list || [])
      .map((s) => Number(s.student?.id || s.student))
      .filter(Boolean);
    const roster = splitDoneMissing(enrolled, submittedIds);

    ctx.body = {
      data: list,
      submitted: list,
      missing: roster.missing,
      counts: {
        enrolled: roster.counts.enrolled,
        submitted: roster.counts.done,
        missing: roster.counts.missing,
      },
    };
  },

  async openLessonView(ctx) {
    const user = requireUser(ctx);
    if (!user) return;

    const { id } = ctx.params;
    let lesson = null;
    try {
      lesson = await strapi.entityService.findOne('api::teacher-lesson.teacher-lesson', id, {
        populate: { teacher: true },
      });
    } catch {
      lesson = null;
    }
    if (!lesson) {
      try {
        lesson = await strapi.documents('api::teacher-lesson.teacher-lesson').findOne({
          documentId: String(id),
          populate: ['teacher'],
        });
      } catch {
        lesson = null;
      }
    }
    if (!lesson) return ctx.notFound('الدرس غير موجود');
    if (lesson.status !== 'published') return ctx.forbidden('الدرس غير منشور');

    const teacherId = lesson.teacher?.id || lesson.teacher;
    const { teacherIds } = await getStudentTeacherIds(user.id);
    if (!teacherIds.map(Number).includes(Number(teacherId))) {
      return ctx.forbidden('سجّلي عند أستاذ هذا الدرس أولاً');
    }

    const lessonId = lesson.id;
    const now = new Date().toISOString();
    const existing = await strapi.entityService.findMany('api::lesson-view.lesson-view', {
      filters: { teacherLesson: lessonId, student: user.id },
      limit: 1,
    });

    let record;
    if (existing?.length) {
      record = await strapi.entityService.update('api::lesson-view.lesson-view', existing[0].id, {
        data: {
          lastOpenedAt: now,
          openCount: Number(existing[0].openCount || 1) + 1,
        },
      });
    } else {
      record = await strapi.entityService.create('api::lesson-view.lesson-view', {
        data: {
          teacherLesson: lessonId,
          student: user.id,
          firstOpenedAt: now,
          lastOpenedAt: now,
          openCount: 1,
        },
      });
    }

    ctx.body = { data: record };
  },

  async lessonViews(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const { id } = ctx.params;
    let lesson = null;
    try {
      lesson = await strapi.entityService.findOne('api::teacher-lesson.teacher-lesson', id, {
        populate: { teacher: true },
      });
    } catch {
      lesson = null;
    }
    if (!lesson) {
      try {
        lesson = await strapi.documents('api::teacher-lesson.teacher-lesson').findOne({
          documentId: String(id),
          populate: ['teacher'],
        });
      } catch {
        lesson = null;
      }
    }
    if (!lesson) return ctx.notFound();
    const ownerId = lesson.teacher?.id || lesson.teacher;
    if (Number(ownerId) !== Number(user.id)) return ctx.forbidden();

    const views = await strapi.entityService.findMany('api::lesson-view.lesson-view', {
      filters: { teacherLesson: lesson.id },
      populate: { student: { fields: ['id', 'username', 'email'] } },
      sort: { lastOpenedAt: 'desc' },
    });

    const enrolled = await getTeacherEnrolledStudents(user.id);
    const openedIds = (views || [])
      .map((v) => Number(v.student?.id || v.student))
      .filter(Boolean);
    const roster = splitDoneMissing(enrolled, openedIds);

    ctx.body = {
      data: views,
      opened: roster.done.map((s) => {
        const view = (views || []).find(
          (v) => Number(v.student?.id || v.student) === Number(s.id)
        );
        return { ...s, view };
      }),
      missing: roster.missing,
      counts: {
        enrolled: roster.counts.enrolled,
        opened: roster.counts.done,
        missing: roster.counts.missing,
      },
    };
  },

  async sessionAttendance(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const { id } = ctx.params;
    const session = await findLiveClass(id, { teacher: true });
    if (!session) return ctx.notFound();
    const teacherId = session.teacher?.id || session.teacher;
    if (Number(teacherId) !== Number(user.id)) return ctx.forbidden();

    const sessionId = session.id || liveClassIdForRelation(session);
    const records = await strapi.entityService.findMany(
      'api::session-attendance.session-attendance',
      {
        filters: { liveClass: sessionId },
        populate: { student: { fields: ['id', 'username', 'email'] } },
        sort: { joinedAt: 'desc' },
      }
    );

    const enrolled = await getTeacherEnrolledStudents(user.id);
    const attendedIds = (records || [])
      .map((r) => Number(r.student?.id || r.student))
      .filter(Boolean);
    const roster = splitDoneMissing(enrolled, attendedIds);

    ctx.body = {
      data: records,
      attended: roster.done.map((s) => {
        const row = (records || []).find(
          (r) => Number(r.student?.id || r.student) === Number(s.id)
        );
        return { ...s, joinedAt: row?.joinedAt || null };
      }),
      missing: roster.missing,
      counts: {
        enrolled: roster.counts.enrolled,
        attended: roster.counts.done,
        missing: roster.counts.missing,
      },
    };
  },

  async gradeSubmission(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const { id } = ctx.params;
    const sub = await strapi.entityService.findOne(
      'api::assignment-submission.assignment-submission',
      id,
      { populate: { assignment: { populate: { teacher: true } }, student: true } }
    );
    if (!sub) return ctx.notFound();
    const ownerId = sub.assignment?.teacher?.id || sub.assignment?.teacher;
    if (Number(ownerId) !== Number(user.id)) return ctx.forbidden();

    const body = ctx.request.body || {};
    const pick = (v) => (Array.isArray(v) ? v[0] : v);
    const score = Number(pick(body.score));
    const teacherFeedback = String(pick(body.teacherFeedback) || '').trim();
    let feedbackMediaUrl = String(pick(body.feedbackMediaUrl) || '').trim();

    const files = ctx.request.files || {};
    const media = pickFile(files.feedbackMedia || files.file || files.video);
    if (media) {
      try {
        const saved = await uploadClassroomFile(media, {
          maxBytes: 200 * 1024 * 1024,
          kinds: ['video', 'audio', 'image'],
        });
        feedbackMediaUrl = saved.url;
      } catch (err) {
        return ctx.badRequest(err.message || 'فشل رفع الملاحظة');
      }
    }

    const maxScore = Number(sub.assignment?.maxScore || 100);
    if (!Number.isFinite(score) || score < 0 || score > maxScore) {
      return ctx.badRequest(`الدرجة بين 0 و ${maxScore}`);
    }

    const updated = await strapi.entityService.update(
      'api::assignment-submission.assignment-submission',
      id,
      {
        data: {
          score,
          teacherFeedback,
          feedbackMediaUrl,
          status: 'graded',
          gradedAt: new Date().toISOString(),
        },
        populate: {
          student: { fields: ['id', 'username', 'email'] },
          assignment: true,
        },
      }
    );

    const studentId = sub.student?.id || sub.student;
    if (studentId) {
      await strapi.entityService.create('api::app-notification.app-notification', {
        data: {
          title: 'تم تصحيح واجبك',
          message: `حصلتِ على ${score}/${maxScore} في «${sub.assignment?.title || 'واجب'}»`,
          type: 'general',
          read: false,
          link: '/student/assignments',
          recipient: studentId,
        },
      });
    }

    ctx.body = { data: updated };
  },

  async getChatMessages(ctx) {
    const user = requireUser(ctx);
    if (!user) return;

    let teacherId = null;
    if (isTeacher(user)) {
      teacherId = user.id;
    } else {
      const { teacherIds } = await getStudentTeacherIds(user.id);
      teacherId = teacherIds[0] || null;
      if (!teacherId) return ctx.forbidden('سجّلي عند أستاذ أولاً للدخول لمجتمع الصف');
    }

    const since = ctx.query.since || null;
    const filters = {
      teacher: teacherId,
      deleted: false,
    };
    if (since) {
      filters.createdAt = { $gt: since };
    }

    const messages = await strapi.entityService.findMany(
      'api::class-chat-message.class-chat-message',
      {
        filters,
        populate: {
          sender: { fields: ['id', 'username', 'accountType', 'teacherAvatarUrl'] },
        },
        sort: { createdAt: 'asc' },
        limit: 200,
      }
    );

    ctx.body = { data: messages, meta: { teacherId } };
  },

  async postChatMessage(ctx) {
    const user = requireUser(ctx);
    if (!user) return;

    let teacherId = null;
    if (isTeacher(user)) {
      teacherId = user.id;
    } else {
      const { teacherIds, teacherMap } = await getStudentTeacherIds(user.id);
      teacherId = teacherIds[0] || null;
      if (!teacherId) return ctx.forbidden('سجّلي عند أستاذ أولاً');

      const enrollment = teacherMap.get(Number(teacherId))?.enrollment;
      if (enrollment?.chatMutedUntil && new Date(enrollment.chatMutedUntil) > new Date()) {
        return ctx.forbidden('تم كتم مشاركتك في الشات مؤقتاً من الأستاذ');
      }
    }

    const body = ctx.request.body || {};
    const pick = (v) => (Array.isArray(v) ? v[0] : v);
    let text = String(pick(body.body) || pick(body.text) || '').trim();
    let mediaUrl = String(pick(body.mediaUrl) || '').trim();
    let mediaType = String(pick(body.mediaType) || 'text');

    const files = ctx.request.files || {};
    const media = pickFile(files.media || files.file || files.image || files.video);
    if (media) {
      try {
        const isVideo =
          String(media.type || media.mimetype || '').startsWith('video/') ||
          /\.(mp4|webm|mov)$/i.test(media.name || '');
        const saved = await uploadClassroomFile(media, {
          maxBytes: isVideo ? 100 * 1024 * 1024 : 15 * 1024 * 1024,
          kinds: isVideo ? ['video'] : ['image', 'video'],
        });
        mediaUrl = saved.url;
        mediaType = isVideo ? 'video' : 'image';
      } catch (err) {
        return ctx.badRequest(err.message || 'فشل رفع المرفق');
      }
    }

    if (!text && !mediaUrl) return ctx.badRequest('اكتبي رسالة أو أرفقي وسائط');
    if (!['text', 'image', 'video'].includes(mediaType)) mediaType = mediaUrl ? 'image' : 'text';
    if (!mediaUrl) mediaType = 'text';

    const created = await strapi.entityService.create('api::class-chat-message.class-chat-message', {
      data: {
        teacher: teacherId,
        sender: user.id,
        body: text,
        mediaUrl,
        mediaType,
        deleted: false,
      },
      populate: {
        sender: { fields: ['id', 'username', 'accountType', 'teacherAvatarUrl'] },
      },
    });

    ctx.body = { data: created };
  },

  async deleteChatMessage(ctx) {
    const user = requireUser(ctx);
    if (!user) return;

    const { id } = ctx.params;
    const msg = await strapi.entityService.findOne('api::class-chat-message.class-chat-message', id, {
      populate: { teacher: true, sender: true },
    });
    if (!msg) return ctx.notFound();

    const teacherId = msg.teacher?.id || msg.teacher;
    const senderId = msg.sender?.id || msg.sender;
    const canDelete =
      Number(teacherId) === Number(user.id) || Number(senderId) === Number(user.id);
    if (!canDelete) return ctx.forbidden('لا يمكنك حذف هذه الرسالة');

    const updated = await strapi.entityService.update(
      'api::class-chat-message.class-chat-message',
      id,
      { data: { deleted: true, body: '', mediaUrl: '' } }
    );
    ctx.body = { data: updated };
  },

  async muteChatStudent(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const studentId = await resolveUserId(ctx.request.body?.studentId || ctx.params.studentId);
    if (!studentId) return ctx.badRequest('معرّف الطالب مطلوب');

    const hours = Number(ctx.request.body?.hours || 24);
    const until = new Date(Date.now() + Math.max(1, hours) * 3600 * 1000).toISOString();

    const enrollments = await strapi.entityService.findMany(
      'api::class-enrollment.class-enrollment',
      {
        filters: {
          teacher: user.id,
          student: studentId,
          status: { $ne: 'cancelled' },
        },
        limit: 5,
      }
    );
    if (!enrollments?.length) return ctx.notFound('الطالب غير مسجّل عندك');

    for (const en of enrollments) {
      await strapi.entityService.update('api::class-enrollment.class-enrollment', en.id, {
        data: { chatMutedUntil: until },
      });
    }

    ctx.body = { data: { studentId, chatMutedUntil: until } };
  },

  async teacherDashboardStats(ctx) {
    const user = requireUser(ctx);
    if (!user) return;
    if (!isTeacher(user)) return ctx.forbidden('للأساتذة فقط');

    const assignments = await strapi.entityService.findMany('api::assignment.assignment', {
      filters: { teacher: user.id },
      fields: ['id'],
    });
    const assignmentIds = (assignments || []).map((a) => a.id);

    let pendingGrading = 0;
    if (assignmentIds.length) {
      const pending = await strapi.entityService.findMany(
        'api::assignment-submission.assignment-submission',
        {
          filters: {
            assignment: { id: { $in: assignmentIds } },
            status: 'submitted',
          },
          fields: ['id'],
        }
      );
      pendingGrading = pending?.length || 0;
    }

    const sessions = await strapi.entityService.findMany('api::live-class.live-class', {
      filters: {
        teacher: user.id,
        status: { $in: ['scheduled', 'live'] },
      },
      sort: { scheduledAt: 'asc' },
      limit: 5,
    });
    const nextSession =
      (sessions || []).find((s) => s.status === 'live') || sessions?.[0] || null;

    const recentChat = await strapi.entityService.findMany(
      'api::class-chat-message.class-chat-message',
      {
        filters: { teacher: user.id, deleted: false },
        populate: { sender: { fields: ['id', 'username'] } },
        sort: { createdAt: 'desc' },
        limit: 5,
      }
    );

    const students = await strapi.entityService.findMany(
      'api::class-enrollment.class-enrollment',
      {
        filters: { teacher: user.id, status: { $ne: 'cancelled' } },
        fields: ['id'],
      }
    );

    const lessons = await strapi.entityService.findMany('api::teacher-lesson.teacher-lesson', {
      filters: { teacher: user.id },
      fields: ['id'],
    });

    ctx.body = {
      data: {
        pendingGrading,
        nextSession,
        recentChat: recentChat || [],
        studentCount: students?.length || 0,
        lessonCount: lessons?.length || 0,
        assignmentCount: assignmentIds.length,
        upcomingSessions: sessions || [],
      },
    };
  },
};
