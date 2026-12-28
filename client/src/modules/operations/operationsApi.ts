import apiClient from '../../services/api';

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
}

export interface OperationsBookingsParams {
  date?: string;
  status?: string;
  upcoming?: 'true' | 'false';
}

export interface OperationsBookingsData {
  date: string;
  lastUpdatedAt: string;
  filters: {
    date: string;
    statuses: string[];
    upcomingOnly: boolean;
  };
  total: number;
  bookings: OperationalBookingItem[];
}

export interface TodayOperationsOverview {
  date: string;
  lastUpdatedAt: string;
  summary: OperationsSummary;
  spaces: SpaceOperationsOverview[];
  upcomingSchedule: UpcomingBookingItem[];
}

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export const fetchTodayOperations = async (): Promise<TodayOperationsOverview> => {
  const response = await apiClient.get<ApiEnvelope<TodayOperationsOverview>>('/operations/today');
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
