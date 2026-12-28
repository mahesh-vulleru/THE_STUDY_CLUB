import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, History, RefreshCw } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { OperationsSearchBar } from './OperationsSearchBar';
import { useAttendanceHistory } from './useAttendanceHistory';

interface ApiErrorShape {
  response?: {
    data?: {
      message?: string;
    };
  };
  message?: string;
}

const ATTENDANCE_QUERY_PATTERN = /^[a-zA-Z0-9@._+\s-]+$/;

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const formatDuration = (minutes: number | null) => {
  if (minutes === null || minutes === undefined) return 'Active';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
};

export const AttendanceHistorySection: React.FC = () => {
  const [searchInput, setSearchInput] = useState('');
  const [validationError, setValidationError] = useState<string | undefined>();
  const [submittedQuery, setSubmittedQuery] = useState<string | undefined>(undefined);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED'>('ALL');
  const [page, setPage] = useState(1);

  const isInvalidRange = Boolean(fromDate && toDate && fromDate > toDate);

  const { data, isLoading, isFetching, isError, error, refetch } = useAttendanceHistory(
    {
      ...(submittedQuery ? { q: submittedQuery } : {}),
      ...(fromDate ? { from: fromDate } : {}),
      ...(toDate ? { to: toDate } : {}),
      ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
      page,
      limit: 10,
    },
    !isInvalidRange
  );

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = searchInput.trim();

    if (!trimmed) {
      setValidationError('Please enter a student name or membership ID to search.');
      return;
    }

    if (trimmed.length > 100) {
      setValidationError('Search query cannot exceed 100 characters.');
      return;
    }

    if (!ATTENDANCE_QUERY_PATTERN.test(trimmed)) {
      setValidationError('Search query contains unsupported characters.');
      return;
    }

    setValidationError(undefined);
    setSearchInput(trimmed);
    setPage(1);

    if (trimmed === submittedQuery && page === 1) {
      void refetch();
      return;
    }

    setSubmittedQuery(trimmed);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setValidationError(undefined);
    setSubmittedQuery(undefined);
    setPage(1);
  };

  const handleResetAllFilters = () => {
    setSearchInput('');
    setValidationError(undefined);
    setSubmittedQuery(undefined);
    setFromDate('');
    setToDate('');
    setStatusFilter('ALL');
    setPage(1);
  };

  const records = data?.records ?? [];
  const pagination = data?.pagination;
  const apiError = error as ApiErrorShape | null;
  const errorMessage =
    apiError?.response?.data?.message ||
    apiError?.message ||
    'Unable to load student attendance history.';

  return (
    <Card>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-[#26382B]" />
            <h3 className="font-serif text-xl font-bold text-[#17251D]">
              Attendance History
            </h3>
            {pagination && <Badge variant="neutral">{pagination.total} Records</Badge>}
          </div>
          <p className="mt-1 text-xs text-stone-500">
            Read-only check-in and check-out log across active workspaces
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void refetch()}
          isLoading={isFetching && !isLoading}
          disabled={isFetching || isInvalidRange}
        >
          <RefreshCw className="h-4 w-4" />
          <span>{isFetching && !isLoading ? 'Refreshing...' : 'Refresh'}</span>
        </Button>
      </div>

      {/* Search & Filters */}
      <div className="mb-5 space-y-3">
        <OperationsSearchBar
          value={searchInput}
          onChange={(nextValue) => {
            setSearchInput(nextValue);
            if (validationError) setValidationError(undefined);
          }}
          onSubmit={handleSearch}
          onClear={handleClearSearch}
          ariaLabel="Search attendance by student name or membership ID"
          placeholder="Search by student name or membership ID (e.g. MEM-1A2B3C)"
          error={validationError}
          maxLength={100}
          isSearching={isFetching && Boolean(submittedQuery)}
          canClear={Boolean(searchInput || submittedQuery || validationError)}
        />

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="attendance-from" className="block text-xs font-medium text-stone-600">
              From Date
            </label>
            <input
              id="attendance-from"
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="mt-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm text-[#17251D] focus:border-[#B89550] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="attendance-to" className="block text-xs font-medium text-stone-600">
              To Date
            </label>
            <input
              id="attendance-to"
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="mt-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm text-[#17251D] focus:border-[#B89550] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="attendance-status" className="block text-xs font-medium text-stone-600">
              Attendance Status
            </label>
            <select
              id="attendance-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'COMPLETED');
                setPage(1);
              }}
              className="mt-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm text-[#17251D] focus:border-[#B89550] focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Checked In</option>
              <option value="COMPLETED">Checked Out</option>
            </select>
          </div>
        </div>
      </div>

      {isInvalidRange && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          The &quot;From Date&quot; must be earlier than or equal to &quot;To Date&quot;.
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3" role="status" aria-label="Loading attendance history">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState message={errorMessage} onRetry={() => void refetch()} />
      ) : records.length === 0 ? (
        <EmptyState
          title="No attendance records found"
          description="No check-in or check-out records match the current filters."
          action={
            submittedQuery || fromDate || toDate || statusFilter !== 'ALL' ? (
              <Button type="button" variant="outline" size="sm" onClick={handleResetAllFilters}>
                Reset Filters
              </Button>
            ) : (
              <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
                <RefreshCw className="h-4 w-4" />
                <span>Refresh</span>
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="border-b border-stone-200 text-xs uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="py-3 pr-4">Student Name</th>
                  <th className="py-3 pr-4">Membership ID</th>
                  <th className="py-3 pr-4">Booking Ref</th>
                  <th className="py-3 pr-4">Seat Number</th>
                  <th className="py-3 pr-4">Check-In Time</th>
                  <th className="py-3 pr-4">Check-Out Time</th>
                  <th className="py-3 pr-4">Duration</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3">Staff Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {records.map((record) => (
                  <tr key={record.id} className="hover:bg-[#F5F0E6]/40 transition-colors">
                    <td className="py-3.5 pr-4 font-medium text-[#17251D]">
                      {record.studentName}
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs text-stone-600">
                      {record.membershipId || '—'}
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs font-semibold text-[#26382B]">
                      {record.bookingReference}
                    </td>
                    <td className="py-3.5 pr-4 text-stone-700">
                      <span>{record.seatNumber || 'Unassigned'}</span>
                      <span className="block text-xs text-stone-500">{record.workspace}</span>
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-stone-700">
                      {formatDateTime(record.checkedInAt)}
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-stone-700">
                      {record.checkedOutAt ? formatDateTime(record.checkedOutAt) : '—'}
                    </td>
                    <td className="py-3.5 pr-4 text-xs font-medium text-[#17251D]">
                      {formatDuration(record.durationMinutes)}
                    </td>
                    <td className="py-3.5 pr-4">
                      <Badge
                        variant={record.attendanceStatus === 'CHECKED_IN' ? 'forest' : 'success'}
                      >
                        {record.attendanceStatus === 'CHECKED_IN'
                          ? 'Checked In'
                          : 'Checked Out'}
                      </Badge>
                    </td>
                    <td className="py-3.5 text-xs text-stone-600">
                      <span>{record.checkedInByName || 'Authorized Staff'}</span>
                      {record.checkedOutByName && (
                        <span className="block text-[11px] text-stone-500">
                          Out: {record.checkedOutByName}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3 text-xs text-stone-600">
              <span>
                Page {pagination.page} of {Math.max(1, pagination.totalPages)} (
                {pagination.total} {pagination.total === 1 ? 'record' : 'records'})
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
    </Card>
  );
};
