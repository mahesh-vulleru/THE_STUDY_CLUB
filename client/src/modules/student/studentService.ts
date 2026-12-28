import apiClient from '../../services/api';
import { UserProfile } from '../../services/authService';
import {
  CreateBookingPayload,
  CreateSubscriptionPayload,
  CreateSubscriptionResponse,
  SeatAvailabilityResponse,
  StudentBookingItem,
  StudentMembershipResponse,
  StudentOverview,
  StudentSpace,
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

  async getSpaces(): Promise<StudentSpace[]> {
    const res = await apiClient.get<ApiEnvelope<{ spaces: StudentSpace[] }>>('/student/spaces');
    return res.data.data.spaces;
  },

  async getSeatAvailability(
    spaceId: string,
    startTime: string,
    endTime: string
  ): Promise<SeatAvailabilityResponse> {
    const res = await apiClient.get<ApiEnvelope<SeatAvailabilityResponse>>(
      '/student/seats/availability',
      { params: { spaceId, startTime, endTime } }
    );
    return res.data.data;
  },

  async getBookings(scope: 'upcoming' | 'past' | 'cancelled'): Promise<StudentBookingItem[]> {
    const res = await apiClient.get<ApiEnvelope<{ bookings: StudentBookingItem[] }>>(
      '/student/bookings',
      { params: { scope } }
    );
    return res.data.data.bookings;
  },

  async createBooking(payload: CreateBookingPayload): Promise<StudentBookingItem> {
    const res = await apiClient.post<ApiEnvelope<{ booking: StudentBookingItem }>>(
      '/student/bookings',
      payload
    );
    return res.data.data.booking;
  },

  async rescheduleBooking(
    id: string,
    payload: { startTime: string; endTime: string; notes?: string }
  ): Promise<StudentBookingItem> {
    const res = await apiClient.patch<ApiEnvelope<{ booking: StudentBookingItem }>>(
      `/student/bookings/${id}`,
      payload
    );
    return res.data.data.booking;
  },

  async cancelBooking(id: string): Promise<{ id: string; reference: string; status: string }> {
    const res = await apiClient.delete<
      ApiEnvelope<{ booking: { id: string; reference: string; status: string } }>
    >(`/student/bookings/${id}`);
    return res.data.data.booking;
  },
};
