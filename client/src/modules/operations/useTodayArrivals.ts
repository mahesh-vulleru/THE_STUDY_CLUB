import { useQuery } from '@tanstack/react-query';
import {
  ArrivalFilter,
  fetchTodayOperations,
  TodayOperationsOverview,
} from './operationsApi';

export const TODAY_ARRIVALS_QUERY_KEY = ['operations', 'today', 'arrivals'] as const;

export const useTodayArrivals = (arrivalStatus: ArrivalFilter) => {
  return useQuery<TodayOperationsOverview, Error>({
    queryKey: [...TODAY_ARRIVALS_QUERY_KEY, arrivalStatus],
    queryFn: () => fetchTodayOperations({ arrivalStatus }),
  });
};
