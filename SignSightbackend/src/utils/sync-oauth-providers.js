'use strict';

const stripTrailingSlash = (url) => url.replace(/\/+$/, '');

async function syncOAuthProviders(strapi) {
  const frontendUrl = stripTrailingSlash(
    process.env.FRONTEND_URL || 'http://localhost:3000'
  );
  const pluginStore = strapi.store({ type: 'plugin', name: 'users-permissions' });
  const grant = (await pluginStore.get({ key: 'grant' })) || {};

  const googleId = process.env.GOOGLE_CLIENT_ID;
  const googleSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (googleId && googleSecret) {
    grant.google = {
      ...(grant.google || {}),
      enabled: true,
      key: googleId,
      secret: googleSecret,
      callback: `${frontendUrl}/auth/callback/google`,
    };
  }

  const facebookId = process.env.FACEBOOK_APP_ID;
  const facebookSecret = process.env.FACEBOOK_APP_SECRET;
  if (facebookId && facebookSecret) {
    grant.facebook = {
      ...(grant.facebook || {}),
      enabled: true,
      key: facebookId,
      secret: facebookSecret,
      callback: `${frontendUrl}/auth/callback/facebook`,
    };
  }

  if ((googleId && googleSecret) || (facebookId && facebookSecret)) {
    await pluginStore.set({ key: 'grant', value: grant });
    strapi.log.info('[SignSight] OAuth providers synced from environment variables');
  }
}

module.exports = { syncOAuthProviders };
