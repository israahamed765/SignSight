'use strict';

const { createCoreController } = require('@strapi/strapi').factories;
const custom = require('./classroom-custom');

module.exports = createCoreController('api::classroom.classroom', () => {
  return {
    registerTeacher: custom.registerTeacher,
    verifyTeacherInvite: custom.verifyTeacherInvite,
    loginByRole: custom.loginByRole,
    myLessons: custom.myLessons,
    createLesson: custom.createLesson,
    updateLesson: custom.updateLesson,
    mySessions: custom.mySessions,
    createSession: custom.createSession,
    openSession: custom.openSession,
    endSession: custom.endSession,
    attachSessionRecording: custom.attachSessionRecording,
    myStudents: custom.myStudents,
    addStudent: custom.addStudent,
    listTeachers: custom.listTeachers,
    enroll: custom.enroll,
    studentSchedule: custom.studentSchedule,
    studentLessons: custom.studentLessons,
    studentDashboard: custom.studentDashboard,
    studentSessions: custom.studentSessions,
    studentAssignments: custom.studentAssignments,
    submitAssignment: custom.submitAssignment,
    myAssignments: custom.myAssignments,
    createAssignment: custom.createAssignment,
    assignmentSubmissions: custom.assignmentSubmissions,
    gradeSubmission: custom.gradeSubmission,
    getChatMessages: custom.getChatMessages,
    postChatMessage: custom.postChatMessage,
    deleteChatMessage: custom.deleteChatMessage,
    muteChatStudent: custom.muteChatStudent,
    teacherDashboardStats: custom.teacherDashboardStats,
    teacherPublicLessons: custom.teacherPublicLessons,
    sessionRoom: custom.sessionRoom,
    myNotifications: custom.myNotifications,
    markNotificationRead: custom.markNotificationRead,
    openLessonView: custom.openLessonView,
    lessonViews: custom.lessonViews,
    sessionAttendance: custom.sessionAttendance,
  };
});
