import api from './client';

export const getConversations = () => api.get('/conversations');

export const createConversation = (data: { type: string; name?: string; members: string[] }) =>
  api.post('/conversations', data);

export const getMessages = (conversationId: string, limit = 30, before?: string) =>
  api.get(`/conversations/${conversationId}/messages`, { params: { limit, before } });
