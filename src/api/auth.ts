import api from './client';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role: 'user' | 'admin';
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}

export interface Session {
  id: string;
  userAgent?: string;
  ip?: string;
  startedAt: string;
  lastActiveAt: string;
  current: boolean;
}

export const register = (data: { username: string; email: string; password: string }) =>
  api.post<AuthResponse>('/auth/register', data);

export const login = (data: { email: string; password: string }) =>
  api.post<AuthResponse>('/auth/login', data);

export const logout = () => api.post('/auth/logout');

export const logoutAll = () => api.post('/auth/logout-all');

export const forgotPassword = (email: string) =>
  api.post<{ message: string }>('/auth/forgot-password', { email });

export const resetPassword = (token: string, password: string) =>
  api.post<{ message: string }>('/auth/reset-password', { token, password });

export const getSessions = () => api.get<Session[]>('/auth/sessions');

export const revokeSession = (id: string) => api.delete(`/auth/sessions/${id}`);

export const getMe = () => api.get('/auth/me');

export const searchUsers = (search: string) => api.get('/auth/users', { params: { search } });
