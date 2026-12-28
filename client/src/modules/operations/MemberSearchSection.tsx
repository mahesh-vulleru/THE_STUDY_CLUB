import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import {
  MemberVerificationResult,
  verifyOperationsMember,
} from './operationsApi';
import { OperationsSearchBar } from './OperationsSearchBar';
import { useMemberSearch } from './useMemberSearch';

interface ApiErrorShape {
  response?: {
    data?: {
      message?: string;
    };
  };
  message?: string;
}

const MEMBER_QUERY_PATTERN = /^[a-zA-Z0-9@._+\s-]+$/;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

const getMembershipStatusVariant = (
  status: string | null
): 'success' | 'gold' | 'danger' | 'neutral' => {
  switch (status?.toUpperCase()) {
    case 'ACTIVE':
      return 'success';
    case 'PENDING':
      return 'gold';
    case 'EXPIRED':
    case 'CANCELLED':
      return 'danger';
    default:
      return 'neutral';
  }
};

interface VerificationStateEntry {
  isLoading: boolean;
  result?: MemberVerificationResult;
  error?: string;
}

export const MemberSearchSection: React.FC = () => {
  const [inputValue, setInputValue] = useState('');
  const [validationError, setValidationError] = useState<string | undefined>();
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [verifications, setVerifications] = useState<Record<string, VerificationStateEntry>>({});

  const { data, isLoading, isFetching, isError, error, refetch } = useMemberSearch(
    submittedQuery,
    page,
    5
  );

  const handleVerifyMembership = async (memberId: string) => {
    setVerifications((prev) => ({
      ...prev,
      [memberId]: { isLoading: true },
    }));

    try {
      const result = await verifyOperationsMember(memberId);
      setVerifications((prev) => ({
        ...prev,
        [memberId]: { isLoading: false, result },
      }));
    } catch (err) {
      const apiErr = err as ApiErrorShape;
      const errMessage =
        apiErr?.response?.data?.message ||
        apiErr?.message ||
        'Unable to verify membership eligibility.';
      setVerifications((prev) => ({
        ...prev,
        [memberId]: { isLoading: false, error: errMessage },
      }));
    }
  };

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = inputValue.trim();

    if (!trimmed) {
      setValidationError('Please enter a membership ID, student name, or email.');
      return;
    }

    if (trimmed.length > 100) {
      setValidationError('Search query cannot exceed 100 characters.');
      return;
    }

    if (!MEMBER_QUERY_PATTERN.test(trimmed)) {
      setValidationError('Search query contains unsupported characters.');
      return;
    }

    setValidationError(undefined);
    setInputValue(trimmed);
    setPage(1);

    if (trimmed === submittedQuery && page === 1) {
      void refetch();
      return;
    }

    setSubmittedQuery(trimmed);
  };

  const handleClear = () => {
    setInputValue('');
    setValidationError(undefined);
    setSubmittedQuery(null);
    setPage(1);
    setVerifications({});
  };

  const members = data?.members ?? [];
  const pagination = data?.pagination;
  const apiError = error as ApiErrorShape | null;
  const errorMessage =
    apiError?.response?.data?.message ||
    apiError?.message ||
    'Unable to search students and memberships right now.';

  return (
    <Card>
      <div className="mb-4 border-b border-stone-100 pb-4">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-[#26382B]" />
          <h3 className="font-serif text-xl font-bold text-[#17251D]">
            Student &amp; Membership Search
          </h3>
        </div>
        <p className="mt-1 text-xs text-stone-500">
          Look up active students by membership ID (e.g. MEM-1A2B3C), student name, or email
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
        ariaLabel="Search student or membership"
        placeholder="Search by membership ID, student name, or email"
        error={validationError}
        maxLength={100}
        isSearching={isFetching && Boolean(submittedQuery)}
        canClear={Boolean(inputValue || submittedQuery || validationError)}
      />

      {submittedQuery && (
        <div className="mt-5">
          {isLoading ? (
            <div className="space-y-3" role="status" aria-label="Searching students and memberships">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : isError ? (
            <ErrorState message={errorMessage} onRetry={() => void refetch()} />
          ) : members.length === 0 ? (
            <EmptyState
              title="No matching students or memberships found"
              description={`No active student records matched "${submittedQuery}".`}
              action={
                <Button type="button" variant="outline" size="sm" onClick={handleClear}>
                  Clear Search
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              <div className="space-y-3">
                {members.map((member) => (
                  <div
                    key={member.id}
                    className="rounded-lg border border-stone-200/80 bg-[#F5F0E6]/30 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-serif text-lg font-bold text-[#17251D]">
                          {member.studentName}
                        </p>
                        <p className="text-xs text-stone-500">{member.email}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-stone-200 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-[#26382B]">
                          {member.membershipId || 'No Membership ID'}
                        </span>
                        <Badge variant={getMembershipStatusVariant(member.membershipStatus)}>
                          {member.membershipStatus || 'NONE'}
                        </Badge>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          isLoading={Boolean(verifications[member.id]?.isLoading)}
                          disabled={Boolean(verifications[member.id]?.isLoading)}
                          onClick={() => void handleVerifyMembership(member.id)}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>
                            {verifications[member.id]?.isLoading
                              ? 'Verifying...'
                              : 'Verify Membership'}
                          </span>
                        </Button>
                      </div>
                    </div>

                    {verifications[member.id]?.error && (
                      <div className="mt-3">
                        <ErrorState
                          message={verifications[member.id].error}
                          onRetry={() => void handleVerifyMembership(member.id)}
                        />
                      </div>
                    )}

                    {verifications[member.id]?.result && (
                      <div
                        className={`mt-3 rounded-lg border p-3 text-xs ${
                          verifications[member.id].result!.eligible
                            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                            : 'border-red-200 bg-red-50/70 text-red-950'
                        }`}
                        aria-label={`Verification result for ${member.studentName}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {verifications[member.id].result!.eligible ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                            ) : (
                              <XCircle className="h-4 w-4 text-red-700" />
                            )}
                            <Badge
                              variant={
                                verifications[member.id].result!.eligible ? 'success' : 'danger'
                              }
                            >
                              {verifications[member.id].result!.eligible
                                ? 'Eligible'
                                : 'Ineligible'}
                            </Badge>
                            <span className="font-semibold">
                              Status: {verifications[member.id].result!.currentStatus}
                            </span>
                          </div>
                          {verifications[member.id].result!.membershipPlan && (
                            <span className="font-medium">
                              Plan: {verifications[member.id].result!.membershipPlan}
                              {verifications[member.id].result!.accessHours
                                ? ` (${verifications[member.id].result!.accessHours})`
                                : ''}
                            </span>
                          )}
                        </div>

                        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
                          <span>
                            Validity Period:{' '}
                            <strong>
                              {verifications[member.id].result!.startDate &&
                              verifications[member.id].result!.endDate
                                ? `${formatDate(verifications[member.id].result!.startDate!)} – ${formatDate(verifications[member.id].result!.endDate!)}`
                                : '—'}
                            </strong>
                          </span>
                          {!verifications[member.id].result!.eligible &&
                            verifications[member.id].result!.reason && (
                              <span>
                                Reason:{' '}
                                <strong>{verifications[member.id].result!.reason}</strong>
                              </span>
                            )}
                        </div>
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-stone-600">
                      <span>
                        Plan:{' '}
                        <strong className="text-[#17251D]">
                          {member.membershipPlan || '—'}
                        </strong>
                      </span>
                      <span>
                        Valid Until:{' '}
                        <strong className="text-[#17251D]">
                          {member.validUntil ? formatDate(member.validUntil) : '—'}
                        </strong>
                      </span>
                    </div>

                    <div className="mt-3 border-t border-stone-200/70 pt-3">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
                        Associated Bookings ({member.bookings.length})
                      </p>
                      {member.bookings.length === 0 ? (
                        <p className="text-xs text-stone-500">No associated bookings found.</p>
                      ) : (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {member.bookings.map((booking) => (
                            <div
                              key={booking.id}
                              className="flex items-center justify-between gap-2 rounded-md border border-stone-200/70 bg-white px-3 py-2 text-xs"
                            >
                              <div>
                                <span className="font-mono font-semibold text-[#26382B]">
                                  {booking.bookingReference}
                                </span>
                                <span className="mx-1.5 text-stone-300">&middot;</span>
                                <span className="font-medium text-[#17251D]">
                                  {booking.workspace}
                                </span>
                                <p className="mt-0.5 text-[11px] text-stone-500">
                                  Seat {booking.seatNumber || 'Unassigned'} &middot;{' '}
                                  {formatDate(booking.startTime)} {formatTime(booking.startTime)}
                                  &ndash;{formatTime(booking.endTime)}
                                </p>
                              </div>
                              <Badge variant="neutral">{booking.status}</Badge>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {pagination && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3 text-xs text-stone-600">
                  <span>
                    Showing page {pagination.page} of {Math.max(1, pagination.totalPages)} (
                    {pagination.total} {pagination.total === 1 ? 'result' : 'results'})
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!pagination.hasPrevPage || isFetching}
                      onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>Previous</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!pagination.hasNextPage || isFetching}
                      onClick={() => setPage((prev) => prev + 1)}
                    >
                      <span>Next</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
};
