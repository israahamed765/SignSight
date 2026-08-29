"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchChatMessages, fetchNotifications } from "@/lib/classroomApi";
import { countUnreadChatMessages } from "@/lib/chatSeen";

/**
 * شارات التنقل: إشعارات غير مقروءة + رسائل شات جديدة.
 */
export function usePortalBadges({ enabled = true, userId = null, pollMs = 20000 } = {}) {
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadChat, setUnreadChat] = useState(0);

  const refresh = useCallback(async () => {
    if (!enabled || !userId) {
      setUnreadNotifications(0);
      setUnreadChat(0);
      return;
    }

    try {
      const [notes, chat] = await Promise.all([
        fetchNotifications().catch(() => []),
        fetchChatMessages().catch(() => ({ messages: [] })),
      ]);

      const unreadNotes = (notes || []).filter((n) => !n.read).length;
      setUnreadNotifications(unreadNotes);

      const chatCount = countUnreadChatMessages(
        chat.messages || [],
        userId,
        userId
      );
      setUnreadChat(chatCount);
    } catch {
      /* ignore polling errors */
    }
  }, [enabled, userId]);

  useEffect(() => {
    if (!enabled || !userId) return undefined;
    void refresh();
    const t = setInterval(() => void refresh(), pollMs);
    const onSeen = () => void refresh();
    const onFocus = () => void refresh();
    window.addEventListener("signsight-chat-seen", onSeen);
    window.addEventListener("signsight-notifications-changed", onSeen);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(t);
      window.removeEventListener("signsight-chat-seen", onSeen);
      window.removeEventListener("signsight-notifications-changed", onSeen);
      window.removeEventListener("focus", onFocus);
    };
  }, [enabled, userId, pollMs, refresh]);

  return {
    unreadNotifications,
    unreadChat,
    hasUnreadChat: unreadChat > 0,
    refreshBadges: refresh,
  };
}
