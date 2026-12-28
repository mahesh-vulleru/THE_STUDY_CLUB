import apiClient from './api';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'MANAGER' | 'STAFF' | 'STUDENT';
  phone?: string;
  institution?: string;
  courseOrField?: string;
  avatarUrl?: string;
  isActive?: boolean;
  createdAt?: string;
}

export const authService = {
  async register(payload: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    institution?: string;
    courseOrField?: string;
  }) {
    const res = await apiClient.post('/auth/register', payload);
    return res.data;
  },

  async login(payload: { email: string; password: string }) {
    const res = await apiClient.post('/auth/login', payload);
    return res.data;
  },

  async logout() {
    const res = await apiClient.post('/auth/logout');
    return res.data;
  },

  async getMe() {
    const res = await apiClient.get('/users/me');
    return res.data;
  },

  async forgotPassword(email: string) {
    const res = await apiClient.post('/auth/forgot-password', { email });
    return res.data;
  },

  async resetPassword(token: string, password: string) {
    const res = await apiClient.post('/auth/reset-password', { token, password });
    return res.data;
  },

  async getHealth() {
    const res = await apiClient.get('/health');
    return res.data;
  },
};
