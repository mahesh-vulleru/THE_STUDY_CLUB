import { useQuery } from '@tanstack/react-query';
import { fetchTodayOperations, TodayOperationsOverview } from './operationsApi';

export const TODAY_OPERATIONS_QUERY_KEY = ['operations', 'today'] as const;

export const useTodayOperations = () => {
  return useQuery<TodayOperationsOverview, Error>({
    queryKey: TODAY_OPERATIONS_QUERY_KEY,
    queryFn: () => fetchTodayOperations(),
  });
};
