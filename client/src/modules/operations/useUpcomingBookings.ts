import { useQuery } from '@tanstack/react-query';
import {
  fetchUpcomingBookings,
  OperationsBookingsData,
  OperationsBookingsParams,
} from './operationsApi';

export const UPCOMING_BOOKINGS_QUERY_KEY = ['operations', 'bookings', 'upcoming'] as const;

export const useUpcomingBookings = (params: OperationsBookingsParams = {}) => {
  return useQuery<OperationsBookingsData, Error>({
    queryKey: [...UPCOMING_BOOKINGS_QUERY_KEY, params],
    queryFn: () => fetchUpcomingBookings(params),
  });
};
