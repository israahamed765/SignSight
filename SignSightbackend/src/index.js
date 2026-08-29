'use strict';

module.exports = {
  register(/*{ strapi }*/) {},

  bootstrap({ strapi }) {
    setTimeout(async () => {
      const { seedAppPermissions } = require('./utils/seed-permissions');
      const { syncOAuthProviders } = require('./utils/sync-oauth-providers');
      const { seedTeacherInvites } = require('./utils/seed-teacher-invites');
      await syncOAuthProviders(strapi);
      await seedAppPermissions(strapi);
      await seedTeacherInvites(strapi);
    }, 3000);
  },
};
