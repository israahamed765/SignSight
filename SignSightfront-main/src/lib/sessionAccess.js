/** هل يمكن للطالب دخول غرفة البث؟ فقط أثناء الحالة live */
export function canStudentJoinSession(session) {
  if (!session) return false;
  return session.status === "live";
}

/** هل يظهر زر «فتح» من إشعار مرتبط بجلسة؟ */
export function canOpenSessionNotification(note) {
  if (!note?.link) return false;
  const isRoomLink =
    String(note.link).includes("/room/") ||
    note.type === "session_live" ||
    note.type === "session_scheduled";

  if (!isRoomLink) return true;

  const liveClass = note.liveClass;
  if (!liveClass) {
    // بدون حالة الجلسة لا نفتح غرفة قد تكون انتهت
    return false;
  }

  const status = liveClass.status || liveClass?.attributes?.status;
  return status === "live";
}

export function sessionStatusLabel(status) {
  if (status === "live") return "مباشر";
  if (status === "ended") return "انتهت";
  return "مجدولة";
}
