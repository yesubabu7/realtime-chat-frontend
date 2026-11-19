import api from './client';

export const getNotifications = () => api.get('/notifications');

export const getUnreadCount = () => api.get('/notifications/unread-count');

export const markAsRead = (id: string) => api.put(`/notifications/${id}/read`);

export const markAllAsRead = () => api.put('/notifications/read-all');

export const markConversationRead = (conversationId: string) =>
  api.put(`/notifications/read-conversation/${conversationId}`);
