'use strict';

async function main() {
  const { createStrapi, compileStrapi } = require('@strapi/strapi');
  const { seedAppPermissions } = require('../src/utils/seed-permissions');

  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();

  app.log.level = 'error';

  await seedAppPermissions(app);
  console.log('Permissions seeded successfully.');

  await app.destroy();
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
