'use strict';

const { createCoreService } = require('@strapi/strapi').factories;

module.exports = createCoreService('api::session-attendance.session-attendance');
