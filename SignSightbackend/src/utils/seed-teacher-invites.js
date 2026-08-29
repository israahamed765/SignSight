'use strict';

/** 10 أكواد سرية لتسجيل الأساتذة — أعطي كل أستاذ كود واحد */
const TEACHER_INVITE_CODES = [
  { code: 'SIGN-TEACH-01', label: 'أستاذ 1' },
  { code: 'SIGN-TEACH-02', label: 'أستاذ 2' },
  { code: 'SIGN-TEACH-03', label: 'أستاذ 3' },
  { code: 'SIGN-TEACH-04', label: 'أستاذ 4' },
  { code: 'SIGN-TEACH-05', label: 'أستاذ 5' },
  { code: 'SIGN-TEACH-06', label: 'أستاذ 6' },
  { code: 'SIGN-TEACH-07', label: 'أستاذ 7' },
  { code: 'SIGN-TEACH-08', label: 'أستاذ 8' },
  { code: 'SIGN-TEACH-09', label: 'أستاذ 9' },
  { code: 'SIGN-TEACH-10', label: 'أستاذ 10' },
];

async function seedTeacherInvites(strapi) {
  try {
    for (const item of TEACHER_INVITE_CODES) {
      const existing = await strapi.db.query('api::teacher-invite.teacher-invite').findOne({
        where: { code: item.code },
      });
      if (!existing) {
        await strapi.entityService.create('api::teacher-invite.teacher-invite', {
          data: {
            code: item.code,
            label: item.label,
            used: false,
          },
        });
        strapi.log.info(`Teacher invite seeded: ${item.code}`);
      }
    }
  } catch (error) {
    strapi.log.warn('Could not seed teacher invites:', error.message);
  }
}

module.exports = {
  TEACHER_INVITE_CODES,
  seedTeacherInvites,
};
