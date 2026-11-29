import api from './api';

export const notificationService = {
  /** GET /api/notifications */
  getMyNotifications: async () => {
    const res = await api.get('/api/notifications', { skipCache: true });
    return Array.isArray(res.data) ? res.data : [];
  },

  /** PUT /api/notifications/{id}/read */
  markAsRead: async (id) => {
    const res = await api.put(`/api/notifications/${id}/read`);
    return res.data;
  },

  /** PUT /api/notifications/read-all */
  markAllAsRead: async () => {
    const res = await api.put('/api/notifications/read-all');
    return res.data;
  },

  /** DELETE /api/notifications/{id} */
  deleteNotification: async (id) => {
    const res = await api.delete(`/api/notifications/${id}`);
    return res.data;
  },
};

export default notificationService;
