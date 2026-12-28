import React from 'react';
import { CalendarClock, RefreshCw } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useUpcomingBookings } from './useUpcomingBookings';

interface ApiErrorShape {
  response?: {
    data?: {
      message?: string;
    };
  };
  message?: string;
}

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

const getBookingStatusVariant = (
  status: string
): 'forest' | 'gold' | 'success' | 'warning' | 'danger' | 'neutral' => {
  switch (status.toUpperCase()) {
    case 'CONFIRMED':
      return 'gold';
    case 'CHECKED_IN':
      return 'forest';
    case 'COMPLETED':
      return 'success';
    case 'CANCELLED':
    case 'NO_SHOW':
      return 'danger';
    default:
      return 'neutral';
  }
};

export const UpcomingBookingsTable: React.FC = () => {
  const { data, isLoading, isError, error, refetch, isFetching } = useUpcomingBookings();

  const handleRefresh = () => {
    void refetch();
  };

  if (isLoading) {
    return (
      <Card role="status" aria-label="Loading upcoming bookings">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <Skeleton className="h-5 w-44" />
            <Skeleton className="mt-2 h-3 w-56" />
          </div>
          <Skeleton className="h-8 w-24" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      </Card>
    );
  }

  if (isError) {
    const apiError = error as ApiErrorShape | null;
    const message =
      apiError?.response?.data?.message ||
      apiError?.message ||
      "Unable to load today's upcoming bookings.";

    return (
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-[#B89550]" />
            <h3 className="font-serif text-xl font-bold text-[#17251D]">Upcoming Bookings</h3>
          </div>
          <Button variant="outline" size="sm" onClick={handleRefresh} isLoading={isFetching}>
            <RefreshCw className="h-4 w-4" />
            <span>Refresh</span>
          </Button>
        </div>
        <ErrorState message={message} onRetry={handleRefresh} />
      </Card>
    );
  }

  const bookings = data?.bookings ?? [];

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-[#B89550]" />
            <h3 className="font-serif text-xl font-bold text-[#17251D]">Upcoming Bookings</h3>
            <Badge variant="gold">{bookings.length} Today</Badge>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            Today&apos;s confirmed reservations ordered by start time
            {data?.lastUpdatedAt ? ` · Updated at ${formatTime(data.lastUpdatedAt)}` : ''}
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          isLoading={isFetching}
          disabled={isFetching}
        >
          <RefreshCw className="h-4 w-4" />
          <span>{isFetching ? 'Refreshing...' : 'Refresh'}</span>
        </Button>
      </div>

      {bookings.length === 0 ? (
        <EmptyState
          title="No upcoming bookings for today"
          description="There are no eligible confirmed bookings remaining for today."
          action={
            <Button variant="outline" size="sm" onClick={handleRefresh}>
              <RefreshCw className="h-4 w-4" />
              <span>Refresh Bookings</span>
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-stone-200 text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="py-3 pr-4">Booking Ref</th>
                <th className="py-3 pr-4">Student Name</th>
                <th className="py-3 pr-4">Seat Number</th>
                <th className="py-3 pr-4">Workspace</th>
                <th className="py-3 pr-4">Start Time</th>
                <th className="py-3 pr-4">End Time</th>
                <th className="py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {bookings.map((booking) => (
                <tr key={booking.id} className="hover:bg-[#F5F0E6]/40 transition-colors">
                  <td className="py-3.5 pr-4 font-mono text-xs font-semibold text-[#26382B]">
                    {booking.bookingReference}
                  </td>
                  <td className="py-3.5 pr-4 font-medium text-[#17251D]">
                    {booking.studentName}
                  </td>
                  <td className="py-3.5 pr-4 text-stone-700">
                    {booking.seatNumber || 'Unassigned'}
                  </td>
                  <td className="py-3.5 pr-4 text-stone-700">
                    <span>{booking.workspace}</span>
                    {booking.workspaceFloor && (
                      <span className="block text-xs text-stone-500">
                        {booking.workspaceFloor}
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 pr-4 font-medium text-[#17251D]">
                    {formatTime(booking.startTime)}
                  </td>
                  <td className="py-3.5 pr-4 text-stone-700">
                    {formatTime(booking.endTime)}
                  </td>
                  <td className="py-3.5">
                    <Badge variant={getBookingStatusVariant(booking.status)}>
                      {booking.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
};
