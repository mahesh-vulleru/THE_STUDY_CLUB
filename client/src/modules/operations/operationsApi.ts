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
