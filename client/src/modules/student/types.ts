export interface OverviewPlan {
  _id: string;
  name: string;
  slug: string;
  tagline?: string;
  priceMonthly: number;
  currency: string;
  accessHours?: string;
}

export interface StudentOverview {
  membership: {
    id: string;
    status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'PENDING' | null;
    startDate: string;
    endDate: string;
    autoRenew: boolean;
    plan: OverviewPlan;
  } | null;
  nextBooking: {
    id: string;
    startTime: string;
    endTime: string;
    status: string;
    space: { _id: string; name: string; floor: string; category: string };
    seat: { _id: string; seatCode: string } | null;
  } | null;
  recentPayment: {
    id: string;
    amount: number;
    currency: string;
    method: string;
    status: string;
    transactionRef: string | null;
    paidAt: string | null;
    createdAt: string;
  } | null;
  attendance: {
    completed: number;
    checkedIn: number;
    upcoming: number;
    noShow: number;
    cancelled: number;
  };
  unreadNotifications: number;
}

export interface UpdateProfilePayload {
  fullName?: string;
  phone?: string;
  institution?: string;
  courseOrField?: string;
}

export interface MembershipPlan {
  _id: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  priceMonthly: number;
  priceQuarterly?: number;
  currency: string;
  features: string[];
  accessHours: string;
  isPopular: boolean;
}

export interface StudentSubscriptionItem {
  id: string;
  status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'PENDING';
  startDate: string;
  endDate: string;
  autoRenew: boolean;
  createdAt: string;
  plan: MembershipPlan | null;
  payment: {
    id: string;
    amount: number;
    currency: string;
    method: string;
    status: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
    transactionRef: string | null;
    paidAt: string | null;
  } | null;
}

export interface StudentMembershipResponse {
  currentSubscription: Omit<StudentSubscriptionItem, 'payment'> | null;
  plans: MembershipPlan[];
}

export interface CreateSubscriptionPayload {
  membershipId: string;
  billingCycle: 'MONTHLY' | 'QUARTERLY';
  method: 'UPI' | 'CARD' | 'NET_BANKING' | 'CASH';
  autoRenew?: boolean;
  promoCode?: string;
}

export interface CreateSubscriptionResponse {
  subscription: {
    id: string;
    status: string;
    startDate: string;
    endDate: string;
    autoRenew: boolean;
    plan: { id: string; name: string; slug: string };
  };
  payment: {
    id: string;
    amount: number;
    discountAmount?: number;
    promoCode?: string | null;
    currency: string;
    method: string;
    status: string;
    transactionRef: string;
  };
}

export interface StudentSpace {
  _id: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  capacity: number;
  amenities: string[];
  hourlyRate: number;
  floor: string;
  imageUrl?: string;
}

export type SeatAvailabilityState = 'AVAILABLE' | 'BOOKED' | 'BLOCKED' | 'MAINTENANCE';

export interface SeatAvailabilityItem {
  id: string;
  seatCode: string;
  hasPowerOutlet: boolean;
  isQuietZone: boolean;
  seatStatus: string;
  availability: SeatAvailabilityState;
}

export interface SeatAvailabilityResponse {
  space: { id: string; name: string; floor: string };
  slot: { startTime: string; endTime: string };
  seats: SeatAvailabilityItem[];
}

export interface StudentBookingItem {
  id: string;
  reference: string;
  status: 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
  startTime: string;
  endTime: string;
  notes: string | null;
  space: { _id: string; name: string; floor: string; category: string };
  seat: { _id: string; seatCode: string } | null;
  canModify?: boolean;
  createdAt?: string;
}

export interface CreateBookingPayload {
  spaceId: string;
  seatId: string;
  startTime: string;
  endTime: string;
  notes?: string;
}

export interface StudentPaymentItem {
  id: string;
  amount: number;
  currency: string;
  method: string;
  status: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  transactionRef: string | null;
  paidAt: string | null;
  createdAt: string;
  needsSupport: boolean;
  subscription?: { membership?: { name?: string } } | null;
  booking?: { space?: { name?: string } } | null;
}

export interface StudentReceipt {
  receiptNumber: string;
  issuedAt: string;
  organization: string;
  payment: {
    id: string;
    item: string;
    amount: number;
    currency: string;
    method: string;
    status: string;
    transactionRef: string | null;
    paidAt: string | null;
    createdAt: string;
  };
  customer: {
    fullName: string;
    email: string;
    phone?: string;
    institution?: string;
  };
  supportNote: string | null;
}

export interface AttendanceRecord {
  id: string;
  reference: string;
  status: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  durationHours: number;
  space: { _id: string; name: string; floor: string; category: string };
  seat: { _id: string; seatCode: string } | null;
}

export interface StudentAttendanceResponse {
  summary: {
    totalSessions: number;
    completed: number;
    checkedIn: number;
    noShow: number;
    cancelled: number;
    totalHours: number;
  };
  history: AttendanceRecord[];
}

export interface StudentNotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ALERT';
  isRead: boolean;
  link: string | null;
  createdAt: string;
}

export interface StudentNotificationsResponse {
  unreadCount: number;
  notifications: StudentNotificationItem[];
}

export interface StudentEventItem {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  speaker: string | null;
  date: string;
  location: string;
  capacity: number;
  seatsLeft: number;
  isFree: boolean;
  price: number;
  status: 'UPCOMING' | 'ONGOING' | 'COMPLETED' | 'CANCELLED';
  myRsvpStatus: 'CONFIRMED' | 'CANCELLED' | 'ATTENDED' | null;
  isRegistered: boolean;
}

export interface StudentDigitalPass {
  passCode: string;
  signedToken: string;
  signature: string;
  issuedAt: string;
  expiresAt: string;
  isActiveMember: boolean;
  membership: {
    status: string;
    endDate: string;
    plan: { _id: string; name: string; accessHours?: string } | null;
  } | null;
  nextBooking: {
    reference: string | null;
    status: string;
    startTime: string;
    endTime: string;
    space: { _id: string; name: string; floor: string };
    seat: { _id: string; seatCode: string } | null;
  } | null;
}

export interface FavoriteSeatItem {
  id: string;
  space: { _id: string; name: string; floor: string; category: string };
  seat: { _id: string; seatCode: string; hasPowerOutlet: boolean; isQuietZone: boolean; status: string };
}

export interface WaitlistEntryItem {
  id: string;
  space: { _id: string; name: string; floor: string };
  startTime: string;
  endTime: string;
  status: 'WAITING' | 'NOTIFIED' | 'CANCELLED';
  createdAt: string;
}

export interface StudentInsights {
  currentStreak: number;
  longestStreak: number;
  hoursLast30d: number;
  sessionsLast90d: number;
  peakSlot: string | null;
  weeklySeries: Array<{ date: string; label: string; hours: number }>;
}

export interface StudentReviewItem {
  id: string;
  space: { _id: string; name: string; floor: string } | null;
  rating: number;
  comment: string;
  isApproved: boolean;
  createdAt: string;
}

export interface SupportTicketItem {
  id: string;
  reference: string;
  category: 'PAYMENT' | 'BOOKING' | 'MEMBERSHIP' | 'FACILITY' | 'OTHER';
  subject: string;
  message: string;
  paymentRef: string | null;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  createdAt: string;
}

export interface StudentPreferences {
  bookingReminders: boolean;
  expiryAlerts: boolean;
  announcements: boolean;
  emailDigest: boolean;
}

export interface StudyGoalsProgress {
  dailyTargetHours: number;
  weeklyTargetHours: number;
  todayHours: number;
  weekHours: number;
  recentSessions: Array<{
    id: string;
    label: string;
    durationMinutes: number;
    completedAt: string;
  }>;
}

export interface LockerItem {
  code: string;
  status: 'AVAILABLE' | 'MINE' | 'RESERVED';
  reservationId: string | null;
  endDate: string | null;
}

export interface LockersResponse {
  lockers: LockerItem[];
  myReservations: Array<{
    id: string;
    lockerCode: string;
    startDate: string;
    endDate: string;
    status: string;
  }>;
}

export interface BookingInvitesResponse {
  incoming: Array<{
    id: string;
    status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
    host: { fullName: string; email: string };
    booking: {
      startTime: string;
      endTime: string;
      space?: { name: string; floor: string };
      seat?: { seatCode: string };
    };
    createdAt: string;
  }>;
  sent: Array<{
    id: string;
    inviteeEmail: string;
    status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
    createdAt: string;
  }>;
}

export interface LostFoundItemData {
  id: string;
  kind: 'LOST' | 'FOUND';
  title: string;
  description: string;
  location: string;
  status: 'OPEN' | 'RESOLVED';
  isOwner: boolean;
  createdAt: string;
}

export interface BookRequestItem {
  id: string;
  title: string;
  author: string | null;
  category: string;
  notes: string | null;
  status: 'REQUESTED' | 'APPROVED' | 'RETURNED' | 'CANCELLED';
  createdAt: string;
}

export interface StudentAchievementsResponse {
  unlockedCount: number;
  totalCount: number;
  badges: Array<{
    key: string;
    title: string;
    description: string;
    unlocked: boolean;
    progress: string;
  }>;
}

export interface StudentAccountActivity {
  lastLoginAt: string | null;
  accountCreatedAt: string;
  isActive: boolean;
  recentEvents: Array<{
    id: string;
    action: string;
    resource: string;
    ipAddress: string | null;
    userAgent: string | null;
    createdAt: string;
  }>;
}

export interface StudyNoteItem {
  id: string;
  text: string;
  isDone: boolean;
  createdAt: string;
}
