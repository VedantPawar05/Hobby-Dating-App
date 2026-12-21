import api from './api.js';

export function normalizeNotificationCopy(text) {
  if (typeof text !== 'string' || !text) return text;
  return text
    .replace(/welcome to hobby dating!/gi, 'Welcome to VibeMeet!')
    .replace(/\bhobby dating\b/gi, 'VibeMeet');
}

export function normalizeNotification(notif) {
  if (!notif || typeof notif !== 'object') return notif;
  return {
    ...notif,
    title: normalizeNotificationCopy(notif.title),
    message: normalizeNotificationCopy(notif.message),
  };
}

export const notificationService = {
  /**
   * Fetches paginated notifications for current authenticated user.
   */
  async getNotifications(params = {}) {
    const res = await api.get('/notifications', { params });
    if (Array.isArray(res?.data?.notifications)) {
      res.data.notifications = res.data.notifications.map(normalizeNotification);
    }
    return res;
  },

  /**
   * Retrieves the unread notification count.
   */
  async getUnreadCount() {
    return api.get('/notifications/unread-count');
  },

  /**
   * Marks a specific notification as read.
   */
  async markAsRead(notificationId) {
    return api.patch(`/notifications/${notificationId}/read`);
  },

  /**
   * Marks all unread notifications as read.
   */
  async markAllAsRead() {
    return api.patch('/notifications/read-all');
  },

  /**
   * Deletes a notification by ID.
   */
  async deleteNotification(notificationId) {
    return api.delete(`/notifications/${notificationId}`);
  },
};

export default notificationService;

