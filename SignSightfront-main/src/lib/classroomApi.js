import api from "./axios";

/** واجهات منصة الصفوف — أستاذ / طالب */

export async function verifyTeacherInvite(code) {
  const { data } = await api.post("/api/classroom/verify-teacher-invite", {
    code: String(code || "").trim().toUpperCase(),
  });
  return data;
}

export async function registerTeacher(payload) {
  const form = new FormData();
  form.append("inviteCode", payload.inviteCode || "");
  form.append("username", payload.username || "");
  form.append("email", payload.email || "");
  form.append("password", payload.password || "");
  form.append("teacherBio", payload.teacherBio || "");
  if (payload.avatarFile) {
    form.append("avatar", payload.avatarFile);
  }

  const { data } = await api.post("/api/classroom/register-teacher", form);
  return data;
}

export async function loginByRole({ identifier, password, expectedRole }) {
  const { data } = await api.post("/api/classroom/login", {
    identifier,
    password,
    expectedRole,
  });
  return data;
}

export async function fetchTeacherLessons() {
  const { data } = await api.get("/api/classroom/teacher/lessons");
  return data.data || [];
}

export async function createTeacherLesson(payload, { onUploadProgress } = {}) {
  const hasAttachment = payload.attachmentFile instanceof File;
  const hasVideoFile = payload.videoFile instanceof File;

  if (hasAttachment || hasVideoFile) {
    const form = new FormData();
    form.append("title", payload.title || "");
    form.append("description", payload.description || "");
    form.append("level", payload.level || "مبتدئ");
    form.append("category", payload.category || "");
    form.append("unit", payload.unit || "عام");
    form.append("videoUrl", payload.videoUrl || "");
    if (payload.scheduledAt) form.append("scheduledAt", payload.scheduledAt);
    if (payload.status) form.append("status", payload.status);
    if (hasAttachment) form.append("attachment", payload.attachmentFile);
    if (hasVideoFile) form.append("video", payload.videoFile);

    const { data } = await api.post("/api/classroom/teacher/lessons", form, {
      timeout: 0,
      onUploadProgress,
    });
    return data.data;
  }

  const { data } = await api.post(
    "/api/classroom/teacher/lessons",
    { ...payload, unit: payload.unit || "عام" },
    { timeout: 60000 }
  );
  return data.data;
}

export async function updateTeacherLesson(id, payload) {
  const { data } = await api.put(`/api/classroom/teacher/lessons/${id}`, payload);
  return data.data;
}

export async function fetchTeacherSessions() {
  const { data } = await api.get("/api/classroom/teacher/sessions");
  return data.data || [];
}

export async function createTeacherSession(payload) {
  const { data } = await api.post("/api/classroom/teacher/sessions", payload);
  return data.data;
}

export async function openTeacherSession(id) {
  const { data } = await api.post(`/api/classroom/teacher/sessions/${id}/open`);
  return data;
}

export async function endTeacherSession(id) {
  const { data } = await api.post(`/api/classroom/teacher/sessions/${id}/end`);
  return data.data;
}

export async function attachSessionRecording(id, { recordingUrl, recordingFile } = {}) {
  if (recordingFile instanceof File) {
    const form = new FormData();
    if (recordingUrl) form.append("recordingUrl", recordingUrl);
    form.append("recording", recordingFile);
    const { data } = await api.post(
      `/api/classroom/teacher/sessions/${id}/recording`,
      form,
      { timeout: 0 }
    );
    return data.data;
  }
  const { data } = await api.post(`/api/classroom/teacher/sessions/${id}/recording`, {
    recordingUrl: recordingUrl || "",
  });
  return data.data;
}

export async function fetchTeacherStudents() {
  const { data } = await api.get("/api/classroom/teacher/students");
  return data.data || [];
}

export async function addStudentToTeacher(studentId) {
  const { data } = await api.post("/api/classroom/teacher/students/add", {
    studentId,
  });
  return data;
}

export async function fetchTeacherDashboardStats() {
  const { data } = await api.get("/api/classroom/teacher/dashboard");
  return data.data || {};
}

export async function fetchTeacherAssignments() {
  const { data } = await api.get("/api/classroom/teacher/assignments");
  return data.data || [];
}

export async function createTeacherAssignment(payload) {
  const { data } = await api.post("/api/classroom/teacher/assignments", payload);
  return data.data;
}

export async function fetchAssignmentSubmissions(assignmentId) {
  const { data } = await api.get(
    `/api/classroom/teacher/assignments/${assignmentId}/submissions`
  );
  return {
    submitted: data.data || data.submitted || [],
    missing: data.missing || [],
    counts: data.counts || {
      enrolled: 0,
      submitted: (data.data || []).length,
      missing: 0,
    },
  };
}

export async function openStudentLesson(lessonId) {
  const { data } = await api.post(`/api/classroom/student/lessons/${lessonId}/open`);
  return data.data;
}

export async function fetchLessonViews(lessonId) {
  const { data } = await api.get(`/api/classroom/teacher/lessons/${lessonId}/views`);
  return {
    opened: data.opened || [],
    missing: data.missing || [],
    counts: data.counts || { enrolled: 0, opened: 0, missing: 0 },
    views: data.data || [],
  };
}

export async function fetchSessionAttendance(sessionId) {
  const { data } = await api.get(
    `/api/classroom/teacher/sessions/${sessionId}/attendance`
  );
  return {
    attended: data.attended || [],
    missing: data.missing || [],
    counts: data.counts || { enrolled: 0, attended: 0, missing: 0 },
    records: data.data || [],
  };
}

export async function gradeSubmission(submissionId, payload) {
  const hasFile = payload.feedbackFile instanceof File;
  if (hasFile) {
    const form = new FormData();
    form.append("score", String(payload.score ?? ""));
    form.append("teacherFeedback", payload.teacherFeedback || "");
    if (payload.feedbackMediaUrl) {
      form.append("feedbackMediaUrl", payload.feedbackMediaUrl);
    }
    form.append("feedbackMedia", payload.feedbackFile);
    const { data } = await api.post(
      `/api/classroom/teacher/submissions/${submissionId}/grade`,
      form,
      { timeout: 0 }
    );
    return data.data;
  }
  const { data } = await api.post(
    `/api/classroom/teacher/submissions/${submissionId}/grade`,
    payload
  );
  return data.data;
}

export async function muteChatStudent(studentId, hours = 24) {
  const { data } = await api.post("/api/classroom/teacher/chat/mute", {
    studentId,
    hours,
  });
  return data.data;
}

export async function fetchTeachers() {
  const { data } = await api.get("/api/classroom/teachers");
  return data.data || [];
}

export async function fetchTeacherContent(teacherId) {
  const { data } = await api.get(`/api/classroom/teachers/${teacherId}/content`);
  return data.data || { lessons: [], sessions: [] };
}

export async function enrollWithTeacher(payload) {
  const { data } = await api.post("/api/classroom/enroll", payload);
  return data.data;
}

export async function fetchStudentLessons() {
  const { data } = await api.get("/api/classroom/student/lessons");
  return data.data || [];
}

export async function fetchStudentSchedule() {
  const { data } = await api.get("/api/classroom/student/schedule");
  return data.data || { enrollments: [], sessions: [] };
}

export async function fetchStudentDashboard() {
  const { data } = await api.get("/api/classroom/student/dashboard");
  return data.data || {};
}

export async function fetchStudentSessions() {
  const { data } = await api.get("/api/classroom/student/sessions");
  return data.data || { upcoming: [], archive: [] };
}

export async function fetchStudentAssignments() {
  const { data } = await api.get("/api/classroom/student/assignments");
  return data.data || [];
}

export async function submitStudentAssignment(assignmentId, payload, { onUploadProgress } = {}) {
  const hasVideo = payload.videoFile instanceof File;
  const hasAttachment = payload.attachmentFile instanceof File;

  if (hasVideo || hasAttachment) {
    const form = new FormData();
    form.append("textAnswer", payload.textAnswer || "");
    form.append("videoUrl", payload.videoUrl || "");
    form.append("attachmentUrl", payload.attachmentUrl || "");
    if (hasVideo) form.append("video", payload.videoFile);
    if (hasAttachment) form.append("attachment", payload.attachmentFile);
    const { data } = await api.post(
      `/api/classroom/student/assignments/${assignmentId}/submit`,
      form,
      { timeout: 0, onUploadProgress }
    );
    return data.data;
  }

  const { data } = await api.post(
    `/api/classroom/student/assignments/${assignmentId}/submit`,
    payload
  );
  return data.data;
}

export async function fetchChatMessages(since) {
  const { data } = await api.get("/api/classroom/chat", {
    params: since ? { since } : undefined,
  });
  return { messages: data.data || [], teacherId: data.meta?.teacherId };
}

export async function postChatMessage(payload) {
  const hasMedia = payload.mediaFile instanceof File;
  if (hasMedia) {
    const form = new FormData();
    form.append("body", payload.body || "");
    form.append("media", payload.mediaFile);
    const { data } = await api.post("/api/classroom/chat", form, { timeout: 0 });
    return data.data;
  }
  const { data } = await api.post("/api/classroom/chat", {
    body: payload.body || "",
    mediaUrl: payload.mediaUrl || "",
    mediaType: payload.mediaType || "text",
  });
  return data.data;
}

export async function deleteChatMessage(id) {
  const { data } = await api.delete(`/api/classroom/chat/${id}`);
  return data.data;
}

export async function fetchSessionRoom(id) {
  const { data } = await api.get(`/api/classroom/sessions/${id}/room`);
  return data.data;
}

export async function fetchNotifications() {
  const { data } = await api.get("/api/classroom/notifications");
  return data.data || [];
}

export async function markNotificationRead(id) {
  const { data } = await api.post(`/api/classroom/notifications/${id}/read`);
  return data.data;
}

export function isTeacherAccount(user) {
  return String(user?.accountType || "student") === "teacher";
}
