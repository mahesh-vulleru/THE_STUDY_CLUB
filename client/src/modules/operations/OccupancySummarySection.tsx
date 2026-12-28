import React from 'react';
import { Activity, Building2, RefreshCw } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useOperationsOccupancy } from './useOperationsOccupancy';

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

const formatCategoryLabel = (category: string) =>
  category
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

export const OccupancySummarySection: React.FC = () => {
  const { data, isLoading, isError, error, refetch, isFetching } = useOperationsOccupancy();

  const handleRefresh = () => {
    void refetch();
  };

  if (isLoading) {
    return (
      <Card role="status" aria-label="Loading occupancy summary">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <Skeleton className="h-5 w-44" />
            <Skeleton className="mt-2 h-3 w-56" />
          </div>
          <Skeleton className="h-8 w-24" />
        </div>
        <Skeleton className="mb-4 h-12 w-full" />
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      </Card>
    );
  }

  if (isError) {
    const apiError = error as ApiErrorShape | null;
    const message =
      apiError?.response?.data?.message ||
      apiError?.message ||
      'Unable to load live seat occupancy summary.';

    return (
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-[#26382B]" />
            <h3 className="font-serif text-xl font-bold text-[#17251D]">Occupancy Summary</h3>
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

  const overall = data?.overall;
  const workspaces = data?.workspaces ?? [];
  const isEmpty = !overall || (overall.totalSeats === 0 && workspaces.length === 0);

  return (
    <Card>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-[#26382B]" />
            <h3 className="font-serif text-xl font-bold text-[#17251D]">Occupancy Summary</h3>
            {overall && (
              <Badge variant={overall.occupancyPercentage >= 85 ? 'warning' : 'forest'}>
                {overall.occupancyPercentage}% Occupied
              </Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-stone-500">
            Seat capacity, active check-ins, and workspace-wise utilization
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

      {isEmpty ? (
        <EmptyState
          title="No seat occupancy data yet"
          description="Add active study workspaces or seats to start tracking live occupancy."
          action={
            <Button variant="outline" size="sm" onClick={handleRefresh}>
              <RefreshCw className="h-4 w-4" />
              <span>Refresh Occupancy</span>
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Overall Occupancy Progress */}
          <div className="rounded-xl border border-stone-200/80 bg-[#F5F0E6]/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                  Overall Utilization
                </p>
                <p className="mt-0.5 text-sm text-stone-600">
                  {overall.activeCheckIns} active check-ins &middot; {overall.activeBookings} current bookings
                </p>
              </div>
              <span className="font-serif text-2xl font-bold text-[#17251D]">
                {overall.occupancyPercentage}%
              </span>
            </div>
            <div
              className="mt-3 h-3 w-full overflow-hidden rounded-full bg-stone-200"
              role="progressbar"
              aria-label="Overall occupancy percentage"
              aria-valuenow={overall.occupancyPercentage}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-[#26382B] transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.max(0, overall.occupancyPercentage))}%`,
                }}
              />
            </div>
          </div>

          {/* Seat Breakdown Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-stone-200/80 bg-white px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                Total Seats
              </p>
              <p className="mt-1 font-serif text-2xl font-bold text-[#17251D]">
                {overall.totalSeats}
              </p>
            </div>
            <div className="rounded-lg border border-[#26382B]/20 bg-[#26382B]/5 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#26382B]">
                Occupied Seats
              </p>
              <p className="mt-1 font-serif text-2xl font-bold text-[#17251D]">
                {overall.occupiedSeats}
              </p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                Available Seats
              </p>
              <p className="mt-1 font-serif text-2xl font-bold text-emerald-900">
                {overall.availableSeats}
              </p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                Blocked Seats
              </p>
              <p className="mt-1 font-serif text-2xl font-bold text-amber-900">
                {overall.blockedSeats}
              </p>
            </div>
          </div>

          {/* Workspace-wise Occupancy */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#B89550]" />
                <h4 className="font-serif text-base font-bold text-[#17251D]">
                  Workspace-wise Occupancy
                </h4>
              </div>
              <span className="text-xs text-stone-500">
                {workspaces.length} active {workspaces.length === 1 ? 'workspace' : 'workspaces'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {workspaces.map((workspace) => (
                <div
                  key={workspace.id}
                  className="rounded-lg border border-stone-200/80 bg-[#F5F0E6]/30 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#17251D]">{workspace.name}</p>
                      <p className="text-xs text-stone-500">
                        {workspace.floor} &middot; {formatCategoryLabel(workspace.category)}
                      </p>
                    </div>
                    <Badge variant={workspace.occupancyPercentage >= 85 ? 'warning' : 'gold'}>
                      {workspace.occupancyPercentage}%
                    </Badge>
                  </div>

                  <div
                    className="mt-3 h-2 w-full overflow-hidden rounded-full bg-stone-200"
                    role="progressbar"
                    aria-label={`${workspace.name} occupancy percentage`}
                    aria-valuenow={workspace.occupancyPercentage}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="h-full rounded-full bg-[#B89550] transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(0, workspace.occupancyPercentage))}%`,
                      }}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-600">
                    <span>Total: {workspace.totalSeats}</span>
                    <span>Occupied: {workspace.occupiedSeats}</span>
                    <span>Available: {workspace.availableSeats}</span>
                    <span>Blocked: {workspace.blockedSeats}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
};
