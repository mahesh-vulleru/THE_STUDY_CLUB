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
