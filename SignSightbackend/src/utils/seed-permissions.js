'use strict';

const PUBLIC_API_PERMISSIONS = {
  dictionary: ['find', 'findOne'],
  quiz: ['find', 'findOne'],
  contact: ['create'],
};

const AUTHENTICATED_API_PERMISSIONS = {
  'saved-translation': ['find', 'findOne', 'create', 'update'],
  dictionary: ['find', 'findOne'],
  contact: ['create'],
  classroom: [
    'myLessons',
    'createLesson',
    'updateLesson',
    'mySessions',
    'createSession',
    'openSession',
    'endSession',
    'attachSessionRecording',
    'myStudents',
    'addStudent',
    'listTeachers',
    'teacherPublicLessons',
    'enroll',
    'studentSchedule',
    'studentLessons',
    'studentDashboard',
    'studentSessions',
    'studentAssignments',
    'submitAssignment',
    'myAssignments',
    'createAssignment',
    'assignmentSubmissions',
    'gradeSubmission',
    'getChatMessages',
    'postChatMessage',
    'deleteChatMessage',
    'muteChatStudent',
    'teacherDashboardStats',
    'sessionRoom',
    'myNotifications',
    'markNotificationRead',
  ],
  'teacher-lesson': ['find', 'findOne', 'create', 'update', 'delete'],
  'live-class': ['find', 'findOne', 'create', 'update', 'delete'],
  'class-enrollment': ['find', 'findOne', 'create', 'update', 'delete'],
  'app-notification': ['find', 'findOne', 'create', 'update', 'delete'],
  assignment: ['find', 'findOne', 'create', 'update', 'delete'],
  'assignment-submission': ['find', 'findOne', 'create', 'update', 'delete'],
  'class-chat-message': ['find', 'findOne', 'create', 'update', 'delete'],
};

const PLUGIN_PERMISSIONS = {
  public: [
    'api::classroom.classroom.registerTeacher',
    'api::classroom.classroom.verifyTeacherInvite',
    'api::classroom.classroom.loginByRole',
  ],
  authenticated: [
    'plugin::upload.content-api.upload',
    'plugin::users-permissions.user.getProgress',
    'plugin::users-permissions.user.updateProgress',
  ],
};

async function ensurePermission(strapi, roleId, action) {
  const existing = await strapi.db
    .query('plugin::users-permissions.permission')
    .findOne({ where: { action, role: roleId } });

  if (!existing) {
    await strapi.db.query('plugin::users-permissions.permission').create({
      data: { action, role: roleId },
    });
    strapi.log.info(`Granted permission: ${action}`);
  }
}

async function revokePermission(strapi, roleId, action) {
  const existing = await strapi.db
    .query('plugin::users-permissions.permission')
    .findOne({ where: { action, role: roleId } });

  if (existing) {
    await strapi.db.query('plugin::users-permissions.permission').delete({
      where: { id: existing.id },
    });
    strapi.log.info(`Revoked permission: ${action}`);
  }
}

async function seedRolePermissions(strapi, roleType, apiPermissions, pluginActions) {
  const role = await strapi.db
    .query('plugin::users-permissions.role')
    .findOne({ where: { type: roleType } });

  if (!role) return;

  for (const [controller, actions] of Object.entries(apiPermissions)) {
    for (const action of actions) {
      await ensurePermission(
        strapi,
        role.id,
        `api::${controller}.${controller}.${action}`
      );
    }
  }

  for (const action of pluginActions) {
    await ensurePermission(strapi, role.id, action);
  }
}

async function revokePublicUpload(strapi) {
  const role = await strapi.db
    .query('plugin::users-permissions.role')
    .findOne({ where: { type: 'public' } });

  if (!role) return;

  await revokePermission(strapi, role.id, 'plugin::upload.content-api.upload');

  for (const action of ['find', 'findOne', 'create', 'update', 'delete']) {
    await revokePermission(
      strapi,
      role.id,
      `api::saved-translation.saved-translation.${action}`
    );
  }
}

module.exports = {
  async seedAppPermissions(strapi) {
    try {
      await revokePublicUpload(strapi);
      await seedRolePermissions(
        strapi,
        'public',
        PUBLIC_API_PERMISSIONS,
        PLUGIN_PERMISSIONS.public
      );
      await seedRolePermissions(
        strapi,
        'authenticated',
        AUTHENTICATED_API_PERMISSIONS,
        PLUGIN_PERMISSIONS.authenticated
      );
    } catch (error) {
      strapi.log.warn('Could not seed app permissions:', error.message);
    }
  },
};
