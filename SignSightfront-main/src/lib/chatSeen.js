const chatSeenKey = (userId) => `signsight_chat_seen_v1_${userId || "anon"}`;

export function getChatSeenAt(userId) {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(chatSeenKey(userId));
  } catch {
    return null;
  }
}

export function markChatSeen(userId, at = new Date().toISOString()) {
  if (typeof window === "undefined" || !userId) return;
  try {
    localStorage.setItem(chatSeenKey(userId), at);
    window.dispatchEvent(
      new CustomEvent("signsight-chat-seen", { detail: { userId, at } })
    );
  } catch {
    /* ignore */
  }
}

/** هل توجد رسائل من الآخرين أحدث من آخر مشاهدة؟ */
export function countUnreadChatMessages(messages, userId, myId) {
  if (!Array.isArray(messages) || !messages.length) return 0;
  const seenAt = getChatSeenAt(userId);
  const seenMs = seenAt ? new Date(seenAt).getTime() : 0;

  return messages.filter((m) => {
    const senderId = Number(m.sender?.id || m.sender);
    if (myId && senderId === Number(myId)) return false;
    if (m.deleted) return false;
    const created = new Date(m.createdAt || 0).getTime();
    if (!created) return !seenAt;
    return created > seenMs;
  }).length;
}

export function hasUnreadChat(messages, userId, myId) {
  return countUnreadChatMessages(messages, userId, myId) > 0;
}
