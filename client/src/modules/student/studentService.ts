import apiClient from '../../services/api';
import { UserProfile } from '../../services/authService';
import {
  BookingInvitesResponse,
  BookRequestItem,
  CreateBookingPayload,
  CreateSubscriptionPayload,
  CreateSubscriptionResponse,
  FavoriteSeatItem,
  LockersResponse,
  LostFoundItemData,
  SeatAvailabilityResponse,
  StudentAccountActivity,
  StudentAchievementsResponse,
  StudentAttendanceResponse,
  StudentBookingItem,
  StudentDigitalPass,
  StudentEventItem,
  StudentInsights,
  StudentMembershipResponse,
  StudentNotificationsResponse,
  StudentOverview,
  StudentPaymentItem,
  StudentPreferences,
  StudentReceipt,
  StudentReviewItem,
  StudentSpace,
  StudentSubscriptionItem,
  StudyGoalsProgress,
  StudyNoteItem,
  SupportTicketItem,
  UpdateProfilePayload,
  WaitlistEntryItem,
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

  async extendBooking(id: string, extraHours = 1): Promise<{ id: string; endTime: string }> {
    const res = await apiClient.patch<
      ApiEnvelope<{ booking: { id: string; endTime: string } }>
    >(`/student/bookings/${id}/extend`, { extraHours });
    return res.data.data.booking;
  },

  async cancelBooking(id: string): Promise<{ id: string; reference: string; status: string }> {
    const res = await apiClient.delete<
      ApiEnvelope<{ booking: { id: string; reference: string; status: string } }>
    >(`/student/bookings/${id}`);
    return res.data.data.booking;
  },

  async getPayments(): Promise<StudentPaymentItem[]> {
    const res = await apiClient.get<ApiEnvelope<{ payments: StudentPaymentItem[] }>>(
      '/student/payments'
    );
    return res.data.data.payments;
  },

  async downloadPaymentsCsv(): Promise<void> {
    const res = await apiClient.get('/student/payments/export', { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `the-study-club-payments-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async getReceipt(paymentId: string): Promise<StudentReceipt> {
    const res = await apiClient.get<ApiEnvelope<{ receipt: StudentReceipt }>>(
      `/student/receipts/${paymentId}`
    );
    return res.data.data.receipt;
  },

  async downloadReceiptText(paymentId: string, receiptNumber: string): Promise<void> {
    const res = await apiClient.get(`/student/receipts/${paymentId}`, {
      params: { format: 'text' },
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${receiptNumber}.txt`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async getAttendance(): Promise<StudentAttendanceResponse> {
    const res = await apiClient.get<ApiEnvelope<StudentAttendanceResponse>>('/student/attendance');
    return res.data.data;
  },

  async getNotifications(): Promise<StudentNotificationsResponse> {
    const res = await apiClient.get<ApiEnvelope<StudentNotificationsResponse>>(
      '/student/notifications'
    );
    return res.data.data;
  },

  async markNotificationRead(id: string): Promise<{ id: string; isRead: boolean }> {
    const res = await apiClient.patch<ApiEnvelope<{ notification: { id: string; isRead: boolean } }>>(
      `/student/notifications/${id}/read`
    );
    return res.data.data.notification;
  },

  async markAllNotificationsRead(): Promise<{ updatedCount: number }> {
    const res = await apiClient.patch<ApiEnvelope<{ updatedCount: number }>>(
      '/student/notifications/read-all'
    );
    return res.data.data;
  },

  async getEvents(): Promise<StudentEventItem[]> {
    const res = await apiClient.get<ApiEnvelope<{ events: StudentEventItem[] }>>('/student/events');
    return res.data.data.events;
  },

  async rsvpEvent(id: string): Promise<{ eventId: string; status: string }> {
    const res = await apiClient.post<ApiEnvelope<{ rsvp: { eventId: string; status: string } }>>(
      `/student/events/${id}/rsvp`
    );
    return res.data.data.rsvp;
  },

  async cancelEventRsvp(id: string): Promise<{ eventId: string; status: string }> {
    const res = await apiClient.delete<ApiEnvelope<{ rsvp: { eventId: string; status: string } }>>(
      `/student/events/${id}/rsvp`
    );
    return res.data.data.rsvp;
  },

  async getDigitalPass(): Promise<StudentDigitalPass> {
    const res = await apiClient.get<ApiEnvelope<{ pass: StudentDigitalPass }>>('/student/pass');
    return res.data.data.pass;
  },

  async getFavoriteSeats(): Promise<FavoriteSeatItem[]> {
    const res = await apiClient.get<ApiEnvelope<{ favorites: FavoriteSeatItem[] }>>(
      '/student/favorites/seats'
    );
    return res.data.data.favorites;
  },

  async addFavoriteSeat(seatId: string): Promise<void> {
    await apiClient.post(`/student/favorites/seats/${seatId}`);
  },

  async removeFavoriteSeat(seatId: string): Promise<void> {
    await apiClient.delete(`/student/favorites/seats/${seatId}`);
  },

  async getWaitlist(): Promise<WaitlistEntryItem[]> {
    const res = await apiClient.get<ApiEnvelope<{ entries: WaitlistEntryItem[] }>>(
      '/student/waitlist'
    );
    return res.data.data.entries;
  },

  async joinWaitlist(payload: {
    spaceId: string;
    startTime: string;
    endTime: string;
  }): Promise<{ id: string; status: string }> {
    const res = await apiClient.post<ApiEnvelope<{ entry: { id: string; status: string } }>>(
      '/student/waitlist',
      payload
    );
    return res.data.data.entry;
  },

  async leaveWaitlist(id: string): Promise<void> {
    await apiClient.delete(`/student/waitlist/${id}`);
  },

  async getInsights(): Promise<StudentInsights> {
    const res = await apiClient.get<ApiEnvelope<{ insights: StudentInsights }>>('/student/insights');
    return res.data.data.insights;
  },

  async getReviews(): Promise<StudentReviewItem[]> {
    const res = await apiClient.get<ApiEnvelope<{ reviews: StudentReviewItem[] }>>(
      '/student/reviews'
    );
    return res.data.data.reviews;
  },

  async createReview(payload: {
    spaceId?: string;
    rating: number;
    comment: string;
  }): Promise<StudentReviewItem> {
    const res = await apiClient.post<ApiEnvelope<{ review: StudentReviewItem }>>(
      '/student/reviews',
      payload
    );
    return res.data.data.review;
  },

  async deleteReview(id: string): Promise<void> {
    await apiClient.delete(`/student/reviews/${id}`);
  },

  async getTickets(): Promise<SupportTicketItem[]> {
    const res = await apiClient.get<ApiEnvelope<{ tickets: SupportTicketItem[] }>>(
      '/student/tickets'
    );
    return res.data.data.tickets;
  },

  async createTicket(payload: {
    category: 'PAYMENT' | 'BOOKING' | 'MEMBERSHIP' | 'FACILITY' | 'OTHER';
    subject: string;
    message: string;
    paymentRef?: string;
  }): Promise<SupportTicketItem> {
    const res = await apiClient.post<ApiEnvelope<{ ticket: SupportTicketItem }>>(
      '/student/tickets',
      payload
    );
    return res.data.data.ticket;
  },

  async closeTicket(id: string): Promise<void> {
    await apiClient.patch(`/student/tickets/${id}/close`);
  },

  async toggleAutoRenew(subscriptionId: string, autoRenew: boolean): Promise<boolean> {
    const res = await apiClient.patch<ApiEnvelope<{ subscription: { id: string; autoRenew: boolean } }>>(
      `/student/subscriptions/${subscriptionId}/auto-renew`,
      { autoRenew }
    );
    return res.data.data.subscription.autoRenew;
  },

  async getPreferences(): Promise<StudentPreferences> {
    const res = await apiClient.get<ApiEnvelope<{ preferences: StudentPreferences }>>(
      '/student/preferences'
    );
    return res.data.data.preferences;
  },

  async updatePreferences(payload: Partial<StudentPreferences>): Promise<StudentPreferences> {
    const res = await apiClient.patch<ApiEnvelope<{ preferences: StudentPreferences }>>(
      '/student/preferences',
      payload
    );
    return res.data.data.preferences;
  },

  async getReferral(): Promise<{ referralCode: string; shareMessage: string }> {
    const res = await apiClient.get<
      ApiEnvelope<{ referral: { referralCode: string; shareMessage: string } }>
    >('/student/referral');
    return res.data.data.referral;
  },

  async getGoals(): Promise<StudyGoalsProgress> {
    const res = await apiClient.get<ApiEnvelope<{ goals: StudyGoalsProgress }>>('/student/goals');
    return res.data.data.goals;
  },

  async updateGoals(payload: {
    dailyTargetHours?: number;
    weeklyTargetHours?: number;
  }): Promise<StudyGoalsProgress> {
    const res = await apiClient.patch<ApiEnvelope<{ goals: StudyGoalsProgress }>>(
      '/student/goals',
      payload
    );
    return res.data.data.goals;
  },

  async logPomodoro(payload: {
    label?: string;
    durationMinutes: number;
  }): Promise<StudyGoalsProgress> {
    const res = await apiClient.post<ApiEnvelope<{ goals: StudyGoalsProgress }>>(
      '/student/pomodoro',
      payload
    );
    return res.data.data.goals;
  },

  async getLockers(): Promise<LockersResponse> {
    const res = await apiClient.get<ApiEnvelope<LockersResponse>>('/student/lockers');
    return res.data.data;
  },

  async reserveLocker(lockerCode: string, days: number): Promise<void> {
    await apiClient.post('/student/lockers', { lockerCode, days });
  },

  async cancelLocker(id: string): Promise<void> {
    await apiClient.delete(`/student/lockers/${id}`);
  },

  async getInvites(): Promise<BookingInvitesResponse> {
    const res = await apiClient.get<ApiEnvelope<BookingInvitesResponse>>('/student/invites');
    return res.data.data;
  },

  async inviteBuddy(bookingId: string, email: string): Promise<void> {
    await apiClient.post(`/student/bookings/${bookingId}/invite`, { email });
  },

  async respondInvite(inviteId: string, status: 'ACCEPTED' | 'DECLINED'): Promise<void> {
    await apiClient.patch(`/student/invites/${inviteId}/respond`, { status });
  },

  async getLostFound(): Promise<LostFoundItemData[]> {
    const res = await apiClient.get<ApiEnvelope<{ items: LostFoundItemData[] }>>(
      '/student/lost-found'
    );
    return res.data.data.items;
  },

  async createLostFound(payload: {
    kind: 'LOST' | 'FOUND';
    title: string;
    description: string;
    location: string;
  }): Promise<void> {
    await apiClient.post('/student/lost-found', payload);
  },

  async resolveLostFound(id: string): Promise<void> {
    await apiClient.patch(`/student/lost-found/${id}/resolve`);
  },

  async getBookRequests(): Promise<BookRequestItem[]> {
    const res = await apiClient.get<ApiEnvelope<{ requests: BookRequestItem[] }>>(
      '/student/library/requests'
    );
    return res.data.data.requests;
  },

  async createBookRequest(payload: {
    title: string;
    author?: string;
    category?: string;
    notes?: string;
  }): Promise<void> {
    await apiClient.post('/student/library/requests', payload);
  },

  async cancelBookRequest(id: string): Promise<void> {
    await apiClient.delete(`/student/library/requests/${id}`);
  },

  async getAchievements(): Promise<StudentAchievementsResponse> {
    const res = await apiClient.get<ApiEnvelope<StudentAchievementsResponse>>(
      '/student/achievements'
    );
    return res.data.data;
  },

  async getAccountActivity(): Promise<StudentAccountActivity> {
    const res = await apiClient.get<ApiEnvelope<{ activity: StudentAccountActivity }>>(
      '/student/account/activity'
    );
    return res.data.data.activity;
  },

  async getNotes(): Promise<StudyNoteItem[]> {
    const res = await apiClient.get<ApiEnvelope<{ notes: StudyNoteItem[] }>>('/student/notes');
    return res.data.data.notes;
  },

  async createNote(text: string): Promise<StudyNoteItem> {
    const res = await apiClient.post<ApiEnvelope<{ note: StudyNoteItem }>>('/student/notes', { text });
    return res.data.data.note;
  },

  async toggleNote(id: string): Promise<{ id: string; isDone: boolean }> {
    const res = await apiClient.patch<ApiEnvelope<{ note: { id: string; isDone: boolean } }>>(
      `/student/notes/${id}/toggle`
    );
    return res.data.data.note;
  },

  async deleteNote(id: string): Promise<void> {
    await apiClient.delete(`/student/notes/${id}`);
  },
};
