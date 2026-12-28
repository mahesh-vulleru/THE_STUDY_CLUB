import { useQuery } from '@tanstack/react-query';
import {
  fetchUpcomingBookings,
  OperationsBookingsData,
} from './operationsApi';

export const BOOKING_SEARCH_QUERY_KEY = ['operations', 'bookings', 'search'] as const;

export const useBookingSearch = (reference: string | null) => {
  return useQuery<OperationsBookingsData, Error>({
    queryKey: [...BOOKING_SEARCH_QUERY_KEY, reference],
    queryFn: () => fetchUpcomingBookings({ reference: reference! }),
    enabled: Boolean(reference),
  });
};
