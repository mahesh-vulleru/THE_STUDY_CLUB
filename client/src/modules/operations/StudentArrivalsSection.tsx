import React, { useState } from 'react';
import { LogOut, RefreshCw, UserCheck, X } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import {
  CheckOutConfirmationModal,
  CheckOutTargetRecord,
} from './CheckOutConfirmationModal';
import { ArrivalFilter, ArrivalStatus } from './operationsApi';
import { useCheckOutMutation } from './useCheckOutMutation';
import { useTodayArrivals } from './useTodayArrivals';
import { MarkNoShow } from './MarkNoShow';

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

const getArrivalBadgeVariant = (status: ArrivalStatus): 'gold' | 'success' | 'danger' => {
  switch (status) {
    case 'ARRIVED':
      return 'success';
    case 'NO_SHOW':
      return 'danger';
    case 'EXPECTED':
    default:
      return 'gold';
  }
};

const formatArrivalLabel = (status: ArrivalStatus): string => {
  switch (status) {
    case 'NO_SHOW':
      return 'No-Show';
    case 'ARRIVED':
      return 'Arrived';
    case 'EXPECTED':
    default:
      return 'Expected';
  }
};

const filterOptions: Array<{ label: string; value: ArrivalFilter }> = [
  { label: 'All', value: 'ALL' },
  { label: 'Expected', value: 'EXPECTED' },
  { label: 'Arrived', value: 'ARRIVED' },
  { label: 'No-Show', value: 'NO_SHOW' },
];

export const StudentArrivalsSection: React.FC = () => {
  const [selectedFilter, setSelectedFilter] = useState<ArrivalFilter>('ALL');
  const { data, isLoading, isError, error, refetch, isFetching } =
    useTodayArrivals(selectedFilter);
  const checkOutMutation = useCheckOutMutation();
  const [checkOutTarget, setCheckOutTarget] = useState<CheckOutTargetRecord | null>(null);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const handleRefresh = () => {
    void refetch();
  };

  const handleConfirmCheckOut = async () => {
    if (!checkOutTarget) return;
    setNotification(null);
    try {
      const res = await checkOutMutation.mutateAsync(checkOutTarget.checkInId);
      const { bookingReference, durationMinutes } = res.checkIn;
      const studentName = checkOutTarget.studentName;
      setCheckOutTarget(null);
      setNotification({
        type: 'success',
        message: `${studentName} (${bookingReference}) checked out successfully (${durationMinutes} min session).`,
      });
    } catch (err) {
      const apiErr = err as ApiErrorShape;
      setNotification({
        type: 'error',
        message:
          apiErr?.response?.data?.message ||
          apiErr?.message ||
          'Unable to complete student check-out.',
      });
    }
  };

  if (isLoading) {
    return (
      <Card role="status" aria-label="Loading student arrivals">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <Skeleton className="h-5 w-48" />
            <Skeleton className="mt-2 h-3 w-64" />
          </div>
          <Skeleton className="h-8 w-24" />
        </div>
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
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
      "Unable to load today's student arrivals.";

    return (
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-[#26382B]" />
            <h3 className="font-serif text-xl font-bold text-[#17251D]">
              Today&apos;s Student Arrivals
            </h3>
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

  const arrivals = data?.arrivals;
  const counts = arrivals?.counts ?? {
    totalExpected: 0,
    arrived: 0,
    pending: 0,
    noShow: 0,
  };
  const items = arrivals?.items ?? [];

  return (
    <Card>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-[#26382B]" />
            <h3 className="font-serif text-xl font-bold text-[#17251D]">
              Today&apos;s Student Arrivals
            </h3>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            Arrival attendance status across today&apos;s bookings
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

      {/* Counts Summary */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-stone-200/80 bg-[#F5F0E6]/50 px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
            Total Expected
          </p>
          <p className="mt-1 font-serif text-2xl font-bold text-[#17251D]">
            {counts.totalExpected}
          </p>
        </div>
        <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/50 px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
            Arrived
          </p>
          <p className="mt-1 font-serif text-2xl font-bold text-emerald-900">
            {counts.arrived}
          </p>
        </div>
        <div className="rounded-lg border border-[#B89550]/30 bg-[#B89550]/10 px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#8a6d33]">
            Pending Arrivals
          </p>
          <p className="mt-1 font-serif text-2xl font-bold text-[#17251D]">
            {counts.pending}
          </p>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Arrival status filters">
        {filterOptions.map((option) => {
          const isActive = selectedFilter === option.value;
          const optionCount =
            option.value === 'ALL'
              ? counts.totalExpected
              : option.value === 'EXPECTED'
                ? counts.pending
                : option.value === 'ARRIVED'
                  ? counts.arrived
                  : counts.noShow;

          return (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={isActive ? 'primary' : 'outline'}
              aria-pressed={isActive}
              onClick={() => setSelectedFilter(option.value)}
            >
              <span>{option.label}</span>
              <span className="ml-1 rounded-full bg-black/10 px-1.5 py-0.5 text-[10px]">
                {optionCount}
              </span>
            </Button>
          );
        })}
      </div>

      {notification && (
        <div
          role={notification.type === 'success' ? 'status' : 'alert'}
          className={`mb-4 flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs font-medium ${
            notification.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <span>{notification.message}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setNotification(null)}
            className="rounded p-1 hover:bg-black/5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState
          title={
            selectedFilter === 'ALL'
              ? 'No student arrivals scheduled today'
              : `No ${selectedFilter.toLowerCase().replace('_', '-')} arrivals`
          }
          description={
            selectedFilter === 'ALL'
              ? 'No active bookings are scheduled for arrival today.'
              : 'No student bookings match the selected arrival status filter.'
          }
          action={
            selectedFilter !== 'ALL' ? (
              <Button variant="outline" size="sm" onClick={() => setSelectedFilter('ALL')}>
                Show All Arrivals
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={handleRefresh}>
                <RefreshCw className="h-4 w-4" />
                <span>Refresh</span>
              </Button>
            )
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-stone-200 text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="py-3 pr-4">Student Name</th>
                <th className="py-3 pr-4">Membership ID</th>
                <th className="py-3 pr-4">Booking Ref</th>
                <th className="py-3 pr-4">Seat Number</th>
                <th className="py-3 pr-4">Expected Arrival</th>
                <th className="py-3 pr-4">Actual Arrival</th>
                <th className="py-3 pr-4">Arrival Status</th>
                <th className="py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-[#F5F0E6]/40 transition-colors">
                  <td className="py-3.5 pr-4 font-medium text-[#17251D]">
                    {item.studentName}
                  </td>
                  <td className="py-3.5 pr-4 font-mono text-xs text-stone-600">
                    {item.membershipId || '—'}
                  </td>
                  <td className="py-3.5 pr-4 font-mono text-xs font-semibold text-[#26382B]">
                    {item.bookingReference}
                  </td>
                  <td className="py-3.5 pr-4 text-stone-700">
                    {item.seatNumber || 'Unassigned'}
                  </td>
                  <td className="py-3.5 pr-4 font-medium text-[#17251D]">
                    {formatTime(item.expectedArrivalTime)}
                  </td>
                  <td className="py-3.5 pr-4 text-stone-700">
                    {item.actualArrivalTime ? formatTime(item.actualArrivalTime) : '—'}
                  </td>
                  <td className="py-3.5 pr-4">
                    <div className="flex flex-col items-start gap-1">
                      <Badge variant={getArrivalBadgeVariant(item.arrivalStatus)}>
                        {item.bookingStatus === 'COMPLETED'
                          ? 'Checked Out'
                          : formatArrivalLabel(item.arrivalStatus)}
                      </Badge>
                      {item.bookingStatus === 'COMPLETED' &&
                        item.durationMinutes !== null &&
                        item.durationMinutes !== undefined && (
                          <span className="text-[11px] text-stone-500">
                            {item.durationMinutes} min session
                          </span>
                        )}
                    </div>
                  </td>
                  <td className="py-3.5">
                    {item.canMarkNoShow && (
                      <MarkNoShow bookingId={item.id} reference={item.bookingReference} />
                    )}
                    {item.bookingStatus === 'CHECKED_IN' && item.checkInId && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={checkOutMutation.isPending}
                        onClick={() => {
                          checkOutMutation.reset();
                          setCheckOutTarget({
                            checkInId: item.checkInId!,
                            bookingReference: item.bookingReference,
                            studentName: item.studentName,
                            workspace: item.workspace,
                            seatNumber: item.seatNumber,
                            checkedInAt: item.actualArrivalTime,
                          });
                        }}
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Check Out</span>
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <CheckOutConfirmationModal
        record={checkOutTarget}
        isSubmitting={checkOutMutation.isPending}
        errorMessage={
          checkOutMutation.isError
            ? ((checkOutMutation.error as ApiErrorShape)?.response?.data?.message ||
              checkOutMutation.error?.message ||
              'Check-out failed.')
            : null
        }
        onClose={() => {
          checkOutMutation.reset();
          setCheckOutTarget(null);
        }}
        onConfirm={() => void handleConfirmCheckOut()}
      />
    </Card>
  );
};
