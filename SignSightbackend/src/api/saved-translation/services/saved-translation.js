'use strict';

/**
 * saved-translation service
 */

const { createCoreService } = require('@strapi/strapi').factories;

module.exports = createCoreService('api::saved-translation.saved-translation');
