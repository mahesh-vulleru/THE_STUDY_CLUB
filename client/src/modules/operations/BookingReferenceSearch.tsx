import React, { useState } from 'react';
import { CheckCircle2, LogIn, LogOut, Search, ShieldCheck, X, XCircle } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import {
  CheckInConfirmationModal,
  CheckInTargetBooking,
} from './CheckInConfirmationModal';
import {
  CheckOutConfirmationModal,
  CheckOutTargetRecord,
} from './CheckOutConfirmationModal';
import {
  BookingVerificationResult,
  verifyOperationsBooking,
} from './operationsApi';
import { OperationsSearchBar } from './OperationsSearchBar';
import { useBookingSearch } from './useBookingSearch';
import { useCheckInMutation } from './useCheckInMutation';
import { useCheckOutMutation } from './useCheckOutMutation';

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

interface BookingVerificationStateEntry {
  isLoading: boolean;
  result?: BookingVerificationResult;
  error?: string;
}

export const BookingReferenceSearch: React.FC = () => {
  const [inputValue, setInputValue] = useState('');
  const [validationError, setValidationError] = useState<string | undefined>();
  const [submittedReference, setSubmittedReference] = useState<string | null>(null);
  const [verifications, setVerifications] = useState<
    Record<string, BookingVerificationStateEntry>
  >({});
  const [checkInTarget, setCheckInTarget] = useState<CheckInTargetBooking | null>(null);
  const [checkOutTarget, setCheckOutTarget] = useState<CheckOutTargetRecord | null>(null);
  const [checkInNotification, setCheckInNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const { data, isLoading, isFetching, isError, error, refetch } =
    useBookingSearch(submittedReference);
  const checkInMutation = useCheckInMutation();
  const checkOutMutation = useCheckOutMutation();

  const handleVerifyBooking = async (bookingId: string) => {
    setVerifications((prev) => ({
      ...prev,
      [bookingId]: { isLoading: true },
    }));

    try {
      const result = await verifyOperationsBooking(bookingId);
      setVerifications((prev) => ({
        ...prev,
        [bookingId]: { isLoading: false, result },
      }));
    } catch (err) {
      const apiErr = err as ApiErrorShape;
      const errMessage =
        apiErr?.response?.data?.message ||
        apiErr?.message ||
        'Unable to verify booking eligibility.';
      setVerifications((prev) => ({
        ...prev,
        [bookingId]: { isLoading: false, error: errMessage },
      }));
    }
  };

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
    setVerifications({});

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
    setVerifications({});
    setCheckInTarget(null);
    setCheckOutTarget(null);
    setCheckInNotification(null);
  };

  const handleConfirmCheckOut = async () => {
    if (!checkOutTarget) return;
    setCheckInNotification(null);
    try {
      const res = await checkOutMutation.mutateAsync(checkOutTarget.checkInId);
      const { bookingReference, durationMinutes } = res.checkIn;
      const studentName = checkOutTarget.studentName;
      setCheckOutTarget(null);
      setCheckInNotification({
        type: 'success',
        message: `${studentName} (${bookingReference}) checked out successfully (${durationMinutes} min session).`,
      });
    } catch (err) {
      const apiErr = err as ApiErrorShape;
      setCheckInNotification({
        type: 'error',
        message:
          apiErr?.response?.data?.message ||
          apiErr?.message ||
          'Unable to complete student check-out.',
      });
    }
  };

  const handleConfirmCheckIn = async () => {
    if (!checkInTarget) return;
    setCheckInNotification(null);
    try {
      const res = await checkInMutation.mutateAsync(checkInTarget.id);
      const checkedInRef = res.checkIn.bookingReference;
      const checkedInTargetName = checkInTarget.studentName;
      setVerifications((prev) => {
        const next = { ...prev };
        delete next[checkInTarget.id];
        return next;
      });
      setCheckInTarget(null);
      setCheckInNotification({
        type: 'success',
        message: `${checkedInTargetName} (${checkedInRef}) checked in successfully.`,
      });
    } catch (err) {
      const apiErr = err as ApiErrorShape;
      const errMsg =
        apiErr?.response?.data?.message ||
        apiErr?.message ||
        'Unable to complete student check-in.';
      setCheckInNotification({
        type: 'error',
        message: errMsg,
      });
    }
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

      <OperationsSearchBar
        value={inputValue}
        onChange={(nextValue) => {
          setInputValue(nextValue);
          if (validationError) setValidationError(undefined);
        }}
        onSubmit={handleSearch}
        onClear={handleClear}
        ariaLabel="Booking reference"
        placeholder="Enter booking reference (e.g. BK-1A2B3C)"
        error={validationError}
        maxLength={40}
        isSearching={isFetching && Boolean(submittedReference)}
        canClear={Boolean(inputValue || submittedReference || validationError)}
      />

      {checkInNotification && (
        <div
          role={checkInNotification.type === 'success' ? 'status' : 'alert'}
          className={`mt-4 flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs font-medium ${
            checkInNotification.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <span>{checkInNotification.message}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setCheckInNotification(null)}
            className="rounded p-1 hover:bg-black/5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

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
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3">Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {bookings.map((booking) => {
                    const verification = verifications[booking.id];
                    return (
                      <React.Fragment key={booking.id}>
                        <tr className="hover:bg-[#F5F0E6]/40 transition-colors">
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
                            &middot; {formatTime(booking.startTime)} &ndash;{' '}
                            {formatTime(booking.endTime)}
                          </td>
                          <td className="py-3.5 pr-4">
                            <Badge variant={getBookingStatusVariant(booking.status)}>
                              {booking.status}
                            </Badge>
                          </td>
                          <td className="py-3.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                isLoading={Boolean(verification?.isLoading)}
                                disabled={Boolean(verification?.isLoading)}
                                onClick={() => void handleVerifyBooking(booking.id)}
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                <span>
                                  {verification?.isLoading ? 'Verifying...' : 'Verify Booking'}
                                </span>
                              </Button>
                              {booking.status === 'CHECKED_IN' && booking.activeCheckInId && (
                                <Button
                                  type="button"
                                  variant="primary"
                                  size="sm"
                                  disabled={checkOutMutation.isPending}
                                  onClick={() => {
                                    checkOutMutation.reset();
                                    setCheckOutTarget({
                                      checkInId: booking.activeCheckInId!,
                                      bookingReference: booking.bookingReference,
                                      studentName: booking.studentName,
                                      workspace: booking.workspace,
                                      seatNumber: booking.seatNumber,
                                      checkedInAt: booking.checkedInAt,
                                    });
                                  }}
                                >
                                  <LogOut className="h-3.5 w-3.5" />
                                  <span>Check Out</span>
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>

                        {verification?.error && (
                          <tr>
                            <td colSpan={7} className="pb-3.5 pt-1">
                              <ErrorState
                                message={verification.error}
                                onRetry={() => void handleVerifyBooking(booking.id)}
                              />
                            </td>
                          </tr>
                        )}

                        {verification?.result && (
                          <tr>
                            <td colSpan={7} className="pb-3.5 pt-1">
                              <div
                                className={`rounded-lg border p-3.5 text-xs ${
                                  verification.result.eligible
                                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                                    : 'border-red-200 bg-red-50/70 text-red-950'
                                }`}
                                aria-label={`Booking verification result for ${booking.bookingReference}`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    {verification.result.eligible ? (
                                      <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                                    ) : (
                                      <XCircle className="h-4 w-4 text-red-700" />
                                    )}
                                    <Badge
                                      variant={
                                        verification.result.eligible ? 'success' : 'danger'
                                      }
                                    >
                                      {verification.result.eligible ? 'Eligible' : 'Ineligible'}
                                    </Badge>
                                    <span className="font-semibold">
                                      {verification.result.bookingReference} &middot; Membership:{' '}
                                      {verification.result.membership.currentStatus}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    {verification.result.membership.membershipPlan && (
                                      <span className="font-medium">
                                        Plan: {verification.result.membership.membershipPlan}
                                      </span>
                                    )}
                                    {verification.result.eligible && (
                                      <Button
                                        type="button"
                                        variant="primary"
                                        size="sm"
                                        disabled={checkInMutation.isPending}
                                        onClick={() => {
                                          checkInMutation.reset();
                                          setCheckInTarget({
                                            id: booking.id,
                                            bookingReference: booking.bookingReference,
                                            studentName: booking.studentName,
                                            workspace: booking.workspace,
                                            seatNumber: booking.seatNumber,
                                            startTime: booking.startTime,
                                            endTime: booking.endTime,
                                          });
                                        }}
                                      >
                                        <LogIn className="h-3.5 w-3.5" />
                                        <span>Check In</span>
                                      </Button>
                                    )}
                                  </div>
                                </div>

                                {!verification.result.eligible &&
                                  verification.result.reasons.length > 0 && (
                                    <ul className="mt-2 list-disc space-y-1 pl-5 font-medium">
                                      {verification.result.reasons.map((itemReason) => (
                                        <li key={itemReason}>{itemReason}</li>
                                      ))}
                                    </ul>
                                  )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <CheckInConfirmationModal
        booking={checkInTarget}
        isSubmitting={checkInMutation.isPending}
        errorMessage={
          checkInMutation.isError
            ? ((checkInMutation.error as ApiErrorShape)?.response?.data?.message ||
              checkInMutation.error?.message ||
              'Check-in failed.')
            : null
        }
        onClose={() => {
          checkInMutation.reset();
          setCheckInTarget(null);
        }}
        onConfirm={() => void handleConfirmCheckIn()}
      />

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
