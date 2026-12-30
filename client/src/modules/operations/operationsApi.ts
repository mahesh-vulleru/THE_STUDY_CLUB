import apiClient from '../../services/api';

export const markBookingNoShow = (bookingId: string, reason: string) =>
  apiClient.patch(`/operations/bookings/${bookingId}/no-show`, { reason });

export interface OperationsSummary {
  todayTotalBookings: number;
  upcomingBookings: number;
  todayArrivals: number;
  activeCheckIns: number;
  availableSeats: number;
  occupancyPercentage: number;
  totalSeats: number;
  occupiedSeats: number;
  maintenanceSeats: number;
}

export interface SpaceOperationsOverview {
  id: string;
  name: string;
  category: string;
  floor: string;
  capacity: number;
  totalSeats: number;
  availableSeats: number;
  occupiedSeats: number;
  maintenanceSeats: number;
  occupancyPercentage: number;
}

export interface UpcomingBookingItem {
  id: string;
  memberName: string;
  spaceName: string;
  seatCode: string | null;
  startTime: string;
  endTime: string;
  status: string;
  activeCheckInId?: string | null;
  checkedInAt?: string | null;
}

export interface OperationalBookingItem {
  id: string;
  bookingReference: string;
  studentName: string;
  seatNumber: string | null;
  workspace: string;
  workspaceFloor: string;
  startTime: string;
  endTime: string;
  status: string;
  activeCheckInId?: string | null;
  checkedInAt?: string | null;
}

export interface OperationsBookingsParams {
  date?: string;
  status?: string;
  upcoming?: 'true' | 'false';
  reference?: string;
  workspaceId?: string;
}

export interface OperationsBookingsData {
  date: string;
  lastUpdatedAt: string;
  filters: {
    date: string | null;
    statuses: string[];
    upcomingOnly: boolean;
    reference?: string | null;
    workspaceId?: string | null;
  };
  total: number;
  bookings: OperationalBookingItem[];
}

export type ArrivalStatus = 'EXPECTED' | 'ARRIVED' | 'NO_SHOW';
export type ArrivalFilter = 'ALL' | ArrivalStatus;

export interface StudentArrivalItem {
  id: string;
  bookingReference: string;
  studentName: string;
  membershipId: string | null;
  seatNumber: string | null;
  workspace: string;
  expectedArrivalTime: string;
  canMarkNoShow?: boolean;
  actualArrivalTime: string | null;
  arrivalStatus: ArrivalStatus;
  bookingStatus: string;
  checkInId?: string | null;
  checkedOutAt?: string | null;
  durationMinutes?: number | null;
}

export interface TodayArrivalsOverview {
  filter: ArrivalFilter;
  counts: {
    totalExpected: number;
    arrived: number;
    pending: number;
    noShow: number;
  };
  items: StudentArrivalItem[];
}

export interface TodayOperationsParams {
  arrivalStatus?: ArrivalFilter;
}

export interface TodayOperationsOverview {
  date: string;
  lastUpdatedAt: string;
  summary: OperationsSummary;
  spaces: SpaceOperationsOverview[];
  upcomingSchedule: UpcomingBookingItem[];
  arrivals?: TodayArrivalsOverview;
}

export interface WorkspaceOccupancyItem {
  id: string;
  name: string;
  category: string;
  floor: string;
  capacity: number;
  totalSeats: number;
  occupiedSeats: number;
  availableSeats: number;
  blockedSeats: number;
  reservedSeats: number;
  activeCheckIns: number;
  activeBookings: number;
  occupancyPercentage: number;
}

export interface OperationsOccupancyData {
  lastUpdatedAt: string;
  overall: {
    totalSeats: number;
    occupiedSeats: number;
    availableSeats: number;
    blockedSeats: number;
    reservedSeats: number;
    operationalSeats: number;
    activeCheckIns: number;
    activeBookings: number;
    occupancyPercentage: number;
  };
  workspaces: WorkspaceOccupancyItem[];
}

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export const fetchTodayOperations = async (
  params: TodayOperationsParams = {}
): Promise<TodayOperationsOverview> => {
  const queryParams =
    params.arrivalStatus && params.arrivalStatus !== 'ALL'
      ? { arrivalStatus: params.arrivalStatus }
      : undefined;
  const response = await apiClient.get<ApiEnvelope<TodayOperationsOverview>>(
    '/operations/today',
    queryParams ? { params: queryParams } : undefined
  );
  return response.data.data;
};

export const fetchUpcomingBookings = async (
  params: OperationsBookingsParams = {}
): Promise<OperationsBookingsData> => {
  const response = await apiClient.get<ApiEnvelope<OperationsBookingsData>>(
    '/operations/bookings',
    { params }
  );
  return response.data.data;
};

export const fetchOperationsOccupancy = async (): Promise<OperationsOccupancyData> => {
  const response = await apiClient.get<ApiEnvelope<OperationsOccupancyData>>(
    '/operations/occupancy'
  );
  return response.data.data;
};

export interface MemberBookingSummary {
  id: string;
  bookingReference: string;
  workspace: string;
  seatNumber: string | null;
  startTime: string;
  endTime: string;
  status: string;
  activeCheckInId?: string | null;
  checkedInAt?: string | null;
}

export interface MemberSearchItem {
  id: string;
  studentName: string;
  email: string;
  membershipId: string | null;
  membershipPlan: string | null;
  membershipStatus: string | null;
  validUntil: string | null;
  bookings: MemberBookingSummary[];
}

export interface OperationsMembersParams {
  q?: string;
  page?: number;
  limit?: number;
}

export interface OperationsMembersData {
  lastUpdatedAt: string;
  query: string | null;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  members: MemberSearchItem[];
}

export const fetchOperationsMembers = async (
  params: OperationsMembersParams = {}
): Promise<OperationsMembersData> => {
  const response = await apiClient.get<ApiEnvelope<OperationsMembersData>>(
    '/operations/members',
    { params }
  );
  return response.data.data;
};

export interface MemberVerificationResult {
  memberId: string;
  studentName: string;
  membershipId: string | null;
  membershipPlan: string | null;
  accessHours: string | null;
  planStatus: string | null;
  currentStatus: string;
  startDate: string | null;
  endDate: string | null;
  eligible: boolean;
  reason: string | null;
  verifiedAt: string;
}

export const verifyOperationsMember = async (
  memberId: string
): Promise<MemberVerificationResult> => {
  const response = await apiClient.get<ApiEnvelope<MemberVerificationResult>>(
    `/operations/members/${encodeURIComponent(memberId)}/verify`
  );
  return response.data.data;
};

export interface BookingVerificationResult {
  bookingId: string;
  bookingReference: string;
  studentName: string;
  workspace: string;
  seatNumber: string | null;
  startTime: string;
  endTime: string;
  bookingStatus: string;
  eligible: boolean;
  reasons: string[];
  reason: string | null;
  checks: {
    bookingStatusValid: boolean;
    withinArrivalWindow: boolean;
    membershipEligible: boolean;
    workspaceAvailable: boolean;
    seatAvailable: boolean;
  };
  membership: {
    membershipId: string | null;
    membershipPlan: string | null;
    currentStatus: string;
    eligible: boolean;
    reason: string | null;
  };
  verifiedAt: string;
}

export const verifyOperationsBooking = async (
  bookingId: string
): Promise<BookingVerificationResult> => {
  const response = await apiClient.get<ApiEnvelope<BookingVerificationResult>>(
    `/operations/bookings/${encodeURIComponent(bookingId)}/verify`
  );
  return response.data.data;
};

export interface StudentCheckInResult {
  checkIn: {
    id: string;
    studentId: string;
    bookingId: string;
    bookingReference: string;
    spaceId: string;
    seatId: string | null;
    checkedInBy: string;
    checkedInAt: string;
    status: string;
  };
}

export const checkInBooking = async (
  bookingId: string
): Promise<StudentCheckInResult> => {
  const response = await apiClient.post<ApiEnvelope<StudentCheckInResult>>(
    '/check-ins',
    { bookingId }
  );
  return response.data.data;
};

export interface StudentCheckOutResult {
  checkIn: {
    id: string;
    studentId: string;
    bookingId: string;
    bookingReference: string;
    spaceId: string;
    seatId: string | null;
    checkedInBy: string;
    checkedOutBy: string;
    checkedInAt: string;
    checkedOutAt: string;
    durationMinutes: number;
    durationSeconds: number;
    status: string;
  };
}

export const checkOutCheckIn = async (
  checkInId: string
): Promise<StudentCheckOutResult> => {
  const response = await apiClient.patch<ApiEnvelope<StudentCheckOutResult>>(
    `/check-ins/${encodeURIComponent(checkInId)}/checkout`
  );
  return response.data.data;
};

export interface AttendanceHistoryRecord {
  id: string;
  bookingId: string;
  bookingReference: string;
  studentId: string;
  studentName: string;
  membershipId: string | null;
  workspace: string;
  seatNumber: string | null;
  checkedInAt: string;
  checkedOutAt: string | null;
  durationMinutes: number | null;
  status: string;
  attendanceStatus: 'CHECKED_IN' | 'CHECKED_OUT';
  checkedInByName: string | null;
  checkedOutByName: string | null;
}

export interface AttendanceHistoryParams {
  q?: string;
  from?: string;
  to?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface AttendanceHistoryData {
  lastUpdatedAt: string;
  filters: {
    q: string | null;
    from: string | null;
    to: string | null;
    status: string;
  };
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  records: AttendanceHistoryRecord[];
}

export const fetchAttendanceHistory = async (
  params: AttendanceHistoryParams = {}
): Promise<AttendanceHistoryData> => {
  const response = await apiClient.get<ApiEnvelope<AttendanceHistoryData>>(
    '/check-ins',
    { params }
  );
  return response.data.data;
};
