import React, { useState } from 'react';
import { Search, X } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Input } from '../../components/ui/Input';
import { Skeleton } from '../../components/ui/Skeleton';
import { useBookingSearch } from './useBookingSearch';

interface ApiErrorShape {
  response?: {
    data?: {
      message?: string;
    };
  };
  message?: string;
}

const REFERENCE_PATTERN = /^[a-zA-Z0-9-]+$/;

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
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

export const BookingReferenceSearch: React.FC = () => {
  const [inputValue, setInputValue] = useState('');
  const [validationError, setValidationError] = useState<string | undefined>();
  const [submittedReference, setSubmittedReference] = useState<string | null>(null);

  const { data, isLoading, isFetching, isError, error, refetch } =
    useBookingSearch(submittedReference);

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const sanitized = inputValue.trim().toUpperCase();

    if (!sanitized) {
      setValidationError('Please enter a booking reference to search.');
      return;
    }

    if (sanitized.length > 40) {
      setValidationError('Booking reference cannot exceed 40 characters.');
      return;
    }

    if (!REFERENCE_PATTERN.test(sanitized)) {
      setValidationError('Booking reference may only contain letters, numbers, and hyphens.');
      return;
    }

    setValidationError(undefined);
    setInputValue(sanitized);

    if (sanitized === submittedReference) {
      void refetch();
      return;
    }

    setSubmittedReference(sanitized);
  };

  const handleClear = () => {
    setInputValue('');
    setValidationError(undefined);
    setSubmittedReference(null);
  };

  const bookings = data?.bookings ?? [];
  const apiError = error as ApiErrorShape | null;
  const errorMessage =
    apiError?.response?.data?.message ||
    apiError?.message ||
    'Unable to search bookings right now.';

  return (
    <Card>
      <div className="mb-4 border-b border-stone-100 pb-4">
        <div className="flex items-center gap-2">
          <Search className="h-5 w-5 text-[#26382B]" />
          <h3 className="font-serif text-xl font-bold text-[#17251D]">
            Booking Reference Lookup
          </h3>
        </div>
        <p className="mt-1 text-xs text-stone-500">
          Search reservations by booking reference (e.g. BK-1A2B3C) across active workspaces
        </p>
      </div>

      <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex-1">
          <Input
            aria-label="Booking reference"
            placeholder="Enter booking reference (e.g. BK-1A2B3C)"
            value={inputValue}
            maxLength={40}
            error={validationError}
            onChange={(e) => {
              setInputValue(e.target.value);
              if (validationError) setValidationError(undefined);
            }}
          />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="submit"
            size="md"
            isLoading={isFetching && Boolean(submittedReference)}
            disabled={isFetching && Boolean(submittedReference)}
          >
            <Search className="h-4 w-4" />
            <span>Search</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={handleClear}
            disabled={!inputValue && !submittedReference && !validationError}
          >
            <X className="h-4 w-4" />
            <span>Clear</span>
          </Button>
        </div>
      </form>

      {submittedReference && (
        <div className="mt-5">
          {isLoading ? (
            <div className="space-y-3" role="status" aria-label="Searching bookings">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : isError ? (
            <ErrorState message={errorMessage} onRetry={() => void refetch()} />
          ) : bookings.length === 0 ? (
            <EmptyState
              title="No matching booking found"
              description={`No booking matched reference "${submittedReference}" in active workspaces.`}
              action={
                <Button type="button" variant="outline" size="sm" onClick={handleClear}>
                  Clear Search
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-stone-200 text-xs uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="py-3 pr-4">Booking Ref</th>
                    <th className="py-3 pr-4">Student Name</th>
                    <th className="py-3 pr-4">Workspace</th>
                    <th className="py-3 pr-4">Seat Number</th>
                    <th className="py-3 pr-4">Booking Time</th>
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
                        <span>{booking.workspace}</span>
                        {booking.workspaceFloor && (
                          <span className="block text-xs text-stone-500">
                            {booking.workspaceFloor}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 pr-4 text-stone-700">
                        {booking.seatNumber || 'Unassigned'}
                      </td>
                      <td className="py-3.5 pr-4 text-stone-700">
                        <span className="font-medium text-[#17251D]">
                          {formatDate(booking.startTime)}
                        </span>{' '}
                        &middot; {formatTime(booking.startTime)} &ndash; {formatTime(booking.endTime)}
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
        </div>
      )}
    </Card>
  );
};
