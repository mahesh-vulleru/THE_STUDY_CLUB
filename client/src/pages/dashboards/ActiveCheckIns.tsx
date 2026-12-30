import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { fetchAttendanceHistory } from '../../modules/operations/operationsApi';
import { ATTENDANCE_HISTORY_QUERY_KEY } from '../../modules/operations/useAttendanceHistory';

const formatDuration = (start: string, updated: string) => {
  const minutes = Math.floor((Date.parse(updated) - Date.parse(start)) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return 'Unavailable';
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};

export function ActiveCheckIns() {
  const [page, setPage] = useState(1);
  const params = { status: 'ACTIVE', page, limit: 10 };
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [...ATTENDANCE_HISTORY_QUERY_KEY, params],
    queryFn: () => fetchAttendanceHistory(params),
    refetchInterval: 60000,
  });

  return (
    <Card className="mb-6">
      <h2 className="mb-4 font-serif text-xl font-bold text-[#17251D]">Active Check-ins</h2>
      {isLoading ? (
        <div role="status" aria-label="Loading active check-ins">
          <Skeleton className="h-24 w-full" />
        </div>
      ) : isError || !data ? (
        <ErrorState message="Unable to load active check-ins." onRetry={() => void refetch()} />
      ) : (
        <>
          {data.records.length === 0 ? (
            <p className="text-sm text-stone-600">
              {page === 1 ? 'No active check-ins.' : 'No active check-ins remain on this page.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table aria-label="Active check-ins" className="w-full text-left text-sm tabular-nums">
                <thead className="whitespace-nowrap text-stone-600">
                  <tr>
                    <th scope="col" className="pb-3 pr-4">Student Name</th>
                    <th scope="col" className="pb-3 pr-4">Seat Number</th>
                    <th scope="col" className="pb-3 pr-4">Check-in Time</th>
                    <th scope="col" className="pb-3 text-right">Session Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {data.records.map(record => (
                    <tr key={record.id} className="border-t border-stone-200">
                      <th scope="row" className="py-3 pr-4 font-medium">{record.studentName}</th>
                      <td className="pr-4">{record.seatNumber || 'Unassigned'}</td>
                      <td className="pr-4">
                        <time dateTime={record.checkedInAt}>
                          {new Date(record.checkedInAt).toLocaleString([], {
                            month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                          })}
                        </time>
                      </td>
                      <td className="text-right">{formatDuration(record.checkedInAt, data.lastUpdatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {(page > 1 || data.pagination.hasNextPage) && (
            <div className="mt-4 flex items-center justify-end gap-3 text-sm">
              <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              Page {page}
              <Button size="sm" variant="outline" disabled={!data.pagination.hasNextPage}
                onClick={() => setPage(page + 1)}>
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
