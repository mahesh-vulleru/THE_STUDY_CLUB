import React from 'react';
import {
  Activity,
  Armchair,
  Building2,
  CalendarDays,
  Clock,
  LogIn,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useTodayOperations } from './useTodayOperations';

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

const formatDateLabel = (iso: string) =>
  new Date(iso).toLocaleDateString([], {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

const formatCategoryLabel = (category: string) =>
  category
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

export const StaffOperationsOverview: React.FC = () => {
  const { data, isLoading, isError, error, refetch, isFetching } = useTodayOperations();

  const headerDate = data?.date ? formatDateLabel(data.date) : formatDateLabel(new Date().toISOString());

  const handleRefresh = () => {
    void refetch();
  };

  if (isLoading) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading operations overview">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Skeleton className="h-3 w-28" />
            <Skeleton className="mt-2 h-7 w-64" />
          </div>
          <Skeleton className="h-9 w-28" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Card key={index}>
              <Skeleton className="h-4 w-32" />
              <Skeleton className="mt-4 h-8 w-20" />
              <Skeleton className="mt-3 h-3 w-24" />
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-4 h-16 w-full" />
            <Skeleton className="mt-3 h-16 w-full" />
          </Card>
          <Card>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-4 h-16 w-full" />
            <Skeleton className="mt-3 h-16 w-full" />
          </Card>
        </div>
      </div>
    );
  }

  if (isError) {
    const apiError = error as ApiErrorShape | null;
    const message =
      apiError?.response?.data?.message ||
      apiError?.message ||
      "Unable to load today's operational overview.";

    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B89550]">
              Live Operations
            </span>
            <h2 className="mt-1 font-serif text-2xl font-bold text-[#17251D]">
              Today&apos;s Front Desk Overview
            </h2>
          </div>
          <Button variant="outline" size="sm" onClick={handleRefresh} isLoading={isFetching}>
            <RefreshCw className="h-4 w-4" />
            <span>Refresh</span>
          </Button>
        </div>
        <ErrorState message={message} onRetry={handleRefresh} />
      </div>
    );
  }

  if (!data) {
    return (
      <EmptyState
        title="No operations data available"
        description="Operational metrics could not be retrieved right now."
        action={
          <Button variant="outline" size="sm" onClick={handleRefresh}>
            <RefreshCw className="h-4 w-4" />
            <span>Refresh</span>
          </Button>
        }
      />
    );
  }

  const { summary, spaces, upcomingSchedule } = data;
  const isEmpty =
    summary.totalSeats === 0 &&
    summary.todayTotalBookings === 0 &&
    summary.upcomingBookings === 0 &&
    summary.activeCheckIns === 0 &&
    spaces.length === 0;

  if (isEmpty) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B89550]">
              Live Operations
            </span>
            <h2 className="mt-1 font-serif text-2xl font-bold text-[#17251D]">
              Today&apos;s Front Desk Overview
            </h2>
            <p className="text-xs text-stone-500">{headerDate}</p>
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
        <EmptyState
          title="No operational activity yet"
          description="There are no active spaces, seats, or bookings scheduled for today."
          action={
            <Button variant="outline" size="sm" onClick={handleRefresh}>
              <RefreshCw className="h-4 w-4" />
              <span>Refresh Overview</span>
            </Button>
          }
        />
      </div>
    );
  }

  const summaryCards = [
    {
      label: "Today's Total Bookings",
      value: summary.todayTotalBookings,
      helper: 'Non-cancelled reservations today',
      icon: CalendarDays,
      badge: 'Today',
      badgeVariant: 'forest' as const,
    },
    {
      label: 'Upcoming Bookings',
      value: summary.upcomingBookings,
      helper: 'Confirmed reservations ahead',
      icon: Clock,
      badge: 'Scheduled',
      badgeVariant: 'gold' as const,
    },
    {
      label: "Today's Arrivals",
      value: summary.todayArrivals,
      helper: 'Checked in & completed today',
      icon: UserCheck,
      badge: 'Arrived',
      badgeVariant: 'success' as const,
    },
    {
      label: 'Active Check-Ins',
      value: summary.activeCheckIns,
      helper: 'Members currently checked in',
      icon: LogIn,
      badge: 'In Space',
      badgeVariant: 'forest' as const,
    },
    {
      label: 'Available Seats',
      value: summary.availableSeats,
      helper:
        summary.maintenanceSeats > 0
          ? `${summary.totalSeats} total (${summary.maintenanceSeats} maintenance)`
          : `Out of ${summary.totalSeats} total seats`,
      icon: Armchair,
      badge: 'Ready',
      badgeVariant: 'neutral' as const,
    },
    {
      label: 'Current Occupancy',
      value: `${summary.occupancyPercentage}%`,
      helper: `${summary.occupiedSeats} seats currently occupied`,
      icon: Activity,
      badge: summary.occupancyPercentage >= 85 ? 'High Load' : 'Live Rate',
      badgeVariant:
        summary.occupancyPercentage >= 85 ? ('warning' as const) : ('gold' as const),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B89550]">
            Live Operations
          </span>
          <h2 className="mt-1 font-serif text-2xl font-bold text-[#17251D]">
            Today&apos;s Front Desk Overview
          </h2>
          <p className="text-xs text-stone-500">
            {headerDate} &middot; Updated at {formatTime(data.lastUpdatedAt)}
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

      <section aria-label="Operational summary cards" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} hover className="flex flex-col justify-between">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                    {card.label}
                  </p>
                  <p className="mt-2 font-serif text-3xl font-bold text-[#17251D]">
                    {card.value}
                  </p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F5F0E6] text-[#26382B]">
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between gap-2 border-t border-stone-100 pt-3">
                <span className="text-xs text-stone-500">{card.helper}</span>
                <Badge variant={card.badgeVariant}>{card.badge}</Badge>
              </div>
            </Card>
          );
        })}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between border-b border-stone-100 pb-4">
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-[#26382B]" />
              <h3 className="font-serif text-lg font-bold text-[#17251D]">Space Occupancy</h3>
            </div>
            <Badge variant="forest">{spaces.length} Active</Badge>
          </div>

          {spaces.length === 0 ? (
            <p className="py-8 text-center text-sm text-stone-500">
              No active study spaces configured.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {spaces.map((space) => (
                <div key={space.id} className="rounded-lg border border-stone-200/70 bg-[#F5F0E6]/40 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium text-[#17251D]">{space.name}</p>
                      <p className="text-xs text-stone-500">
                        {space.floor} &middot; {formatCategoryLabel(space.category)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-semibold text-[#17251D]">
                        {space.availableSeats} free
                      </span>
                      <p className="text-xs text-stone-500">
                        {space.occupiedSeats}/{space.totalSeats} occupied ({space.occupancyPercentage}%)
                      </p>
                    </div>
                  </div>
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-stone-200">
                    <div
                      className="h-full rounded-full bg-[#26382B] transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.max(0, space.occupancyPercentage))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between border-b border-stone-100 pb-4">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-[#B89550]" />
              <h3 className="font-serif text-lg font-bold text-[#17251D]">Upcoming Arrivals Today</h3>
            </div>
            <Badge variant="gold">{upcomingSchedule.length} Next</Badge>
          </div>

          {upcomingSchedule.length === 0 ? (
            <p className="py-8 text-center text-sm text-stone-500">
              No upcoming arrivals remaining for today.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-stone-100">
              {upcomingSchedule.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-sm font-semibold text-[#17251D]">{item.memberName}</p>
                    <p className="text-xs text-stone-500">
                      {item.spaceName}
                      {item.seatCode ? ` · Seat ${item.seatCode}` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-[#26382B]">
                      {formatTime(item.startTime)} &ndash; {formatTime(item.endTime)}
                    </p>
                    <Badge variant="neutral" className="mt-1">
                      {item.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
