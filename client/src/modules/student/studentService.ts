import apiClient from '../../services/api';
import { UserProfile } from '../../services/authService';
import {
  CreateSubscriptionPayload,
  CreateSubscriptionResponse,
  StudentMembershipResponse,
  StudentOverview,
  StudentSubscriptionItem,
  UpdateProfilePayload,
} from './types';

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

  async getMembership(): Promise<StudentMembershipResponse> {
    const res = await apiClient.get<ApiEnvelope<StudentMembershipResponse>>('/student/membership');
    return res.data.data;
  },

  async getSubscriptions(): Promise<StudentSubscriptionItem[]> {
    const res = await apiClient.get<ApiEnvelope<{ subscriptions: StudentSubscriptionItem[] }>>(
      '/student/subscriptions'
    );
    return res.data.data.subscriptions;
  },

  async createSubscription(
    payload: CreateSubscriptionPayload
  ): Promise<CreateSubscriptionResponse> {
    const res = await apiClient.post<ApiEnvelope<CreateSubscriptionResponse>>(
      '/student/subscriptions',
      payload
    );
    return res.data.data;
  },
};
