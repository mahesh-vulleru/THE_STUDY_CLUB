import apiClient from '../../services/api';
import { UserProfile } from '../../services/authService';
import { StudentOverview, UpdateProfilePayload } from './types';

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export const studentService = {
  async getOverview(): Promise<StudentOverview> {
    const res = await apiClient.get<ApiEnvelope<StudentOverview>>('/student/overview');
    return res.data.data;
  },

  async updateProfile(payload: UpdateProfilePayload): Promise<UserProfile> {
    const res = await apiClient.patch<ApiEnvelope<{ user: UserProfile }>>('/users/me', payload);
    return res.data.data.user;
  },
};
