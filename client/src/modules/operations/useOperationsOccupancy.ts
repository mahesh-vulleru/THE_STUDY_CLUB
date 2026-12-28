import { useQuery } from '@tanstack/react-query';
import {
  fetchOperationsOccupancy,
  OperationsOccupancyData,
} from './operationsApi';

export const OPERATIONS_OCCUPANCY_QUERY_KEY = ['operations', 'occupancy'] as const;

export const useOperationsOccupancy = () => {
  return useQuery<OperationsOccupancyData, Error>({
    queryKey: OPERATIONS_OCCUPANCY_QUERY_KEY,
    queryFn: () => fetchOperationsOccupancy(),
  });
};
