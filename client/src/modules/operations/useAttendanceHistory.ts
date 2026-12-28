import { useQuery } from '@tanstack/react-query';
import {
  AttendanceHistoryData,
  AttendanceHistoryParams,
  fetchAttendanceHistory,
} from './operationsApi';

export const ATTENDANCE_HISTORY_QUERY_KEY = ['operations', 'check-ins', 'history'] as const;

export const useAttendanceHistory = (
  params: AttendanceHistoryParams,
  enabled = true
) => {
  return useQuery<AttendanceHistoryData, Error>({
    queryKey: [...ATTENDANCE_HISTORY_QUERY_KEY, params],
    queryFn: () => fetchAttendanceHistory(params),
    enabled,
  });
};
