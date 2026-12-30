import React from 'react';
import {
  CreditCard,
  Armchair,
  Receipt,
  CalendarCheck,
  Bell,
  ArrowRight,
} from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Skeleton } from '../../../components/ui/Skeleton';
import { ErrorState } from '../../../components/ui/ErrorState';
import { StudentOverview } from '../types';

interface OverviewTabProps {
  data: StudentOverview | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onNavigateTab: (tab: string) => void;
}

const statusVariant = (status?: string | null) => {
  switch (status) {
    case 'ACTIVE':
    case 'PAID':
    case 'CONFIRMED':
    case 'CHECKED_IN':
      return 'success' as const;
    case 'PENDING':
      return 'warning' as const;
    case 'EXPIRED':
    case 'FAILED':
    case 'CANCELLED':
      return 'danger' as const;
    default:
      return 'neutral' as const;
  }
};

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

const formatCountdown = (startIso: string, endIso: string) => {
  const now = Date.now();
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (now >= start && now <= end) return 'In progress now';
  const diffMins = Math.round((start - now) / 60000);
  if (diffMins <= 0) return 'Starting soon';
  if (diffMins < 60) return `Starts in ${diffMins}m`;
  const hrs = Math.floor(diffMins / 60);
  if (hrs < 24) return `Starts in ${hrs}h ${diffMins % 60}m`;
  const days = Math.floor(hrs / 24);
  return `Starts in ${days}d ${hrs % 24}h`;
};

const formatCurrency = (amount: number, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);

export const OverviewTab: React.FC<OverviewTabProps> = ({
  data,
  isLoading,
  error,
  onRetry,
  onNavigateTab,
}) => {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Card key={i}>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-4 h-7 w-40" />
            <Skeleton className="mt-2 h-4 w-full" />
          </Card>
        ))}
      </div>
    );
  }

  if (error || !data) {
    return <ErrorState message={error || 'Unable to load dashboard overview.'} onRetry={onRetry} />;
  }

  const daysLeft = data.membership
    ? Math.ceil((new Date(data.membership.endDate).getTime() - Date.now()) / 86400000)
    : null;
  const showExpiryAlert =
    data.membership &&
    (data.membership.status === 'EXPIRED' ||
      (data.membership.status === 'ACTIVE' && daysLeft !== null && daysLeft <= 7));

  return (
    <div className="space-y-5">
      {showExpiryAlert && data.membership && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            data.membership.status === 'EXPIRED'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <span className="font-medium">
            {data.membership.status === 'EXPIRED'
              ? 'Your membership has expired. Renew to unlock seat and locker bookings.'
              : `Your membership expires in ${Math.max(0, daysLeft || 0)} day(s). Renew early to avoid interruption.`}
          </span>
          <Button size="sm" variant="secondary" onClick={() => onNavigateTab('membership')}>
            Renew Now
          </Button>
        </div>
      )}
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
      {/* Membership Card */}
      <Card hover className="flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
              <CreditCard className="h-4 w-4 text-[#B89550]" />
              Membership
            </span>
            <Badge variant={statusVariant(data.membership?.status)}>
              {data.membership?.status || 'NONE'}
            </Badge>
          </div>
          {data.membership ? (
            <>
              <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">
                {data.membership.plan?.name || 'Active Plan'}
              </h3>
              <p className="mt-1 text-sm text-stone-600">
                Valid until {new Date(data.membership.endDate).toLocaleDateString('en-IN')}
              </p>
            </>
          ) : (
            <>
              <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">No active plan</h3>
              <p className="mt-1 text-sm text-stone-600">
                Explore membership plans to unlock seat bookings.
              </p>
            </>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="mt-4 self-start px-0"
          onClick={() => onNavigateTab('membership')}
        >
          Manage plan <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </Card>

      {/* Next Booking Card */}
      <Card hover className="flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
              <Armchair className="h-4 w-4 text-[#B89550]" />
              Next Booking
            </span>
            {data.nextBooking && (
              <Badge variant={statusVariant(data.nextBooking.status)}>
                {data.nextBooking.status}
              </Badge>
            )}
          </div>
          {data.nextBooking ? (
            <>
              <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">
                {data.nextBooking.space?.name}
                {data.nextBooking.seat ? ` · ${data.nextBooking.seat.seatCode}` : ''}
              </h3>
              <p className="mt-1 text-sm text-stone-600">
                {formatDateTime(data.nextBooking.startTime)}
              </p>
              <p className="mt-1 text-xs font-semibold text-[#26382B]">
                {formatCountdown(data.nextBooking.startTime, data.nextBooking.endTime)}
              </p>
            </>
          ) : (
            <>
              <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">No upcoming seat</h3>
              <p className="mt-1 text-sm text-stone-600">
                You have no active seat reservations right now.
              </p>
            </>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="mt-4 self-start px-0"
          onClick={() => onNavigateTab('bookings')}
        >
          Book or view seats <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </Card>

      {/* Recent Payment Card */}
      <Card hover className="flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
              <Receipt className="h-4 w-4 text-[#B89550]" />
              Recent Payment
            </span>
            {data.recentPayment && (
              <Badge variant={statusVariant(data.recentPayment.status)}>
                {data.recentPayment.status}
              </Badge>
            )}
          </div>
          {data.recentPayment ? (
            <>
              <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">
                {formatCurrency(data.recentPayment.amount, data.recentPayment.currency)}
              </h3>
              <p className="mt-1 text-sm text-stone-600">
                {data.recentPayment.method} ·{' '}
                {new Date(data.recentPayment.createdAt).toLocaleDateString('en-IN')}
              </p>
            </>
          ) : (
            <>
              <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">No payments yet</h3>
              <p className="mt-1 text-sm text-stone-600">
                Your membership and booking receipts will appear here.
              </p>
            </>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="mt-4 self-start px-0"
          onClick={() => onNavigateTab('payments')}
        >
          View payments <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </Card>

      {/* Attendance Summary Card */}
      <Card hover>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
            <CalendarCheck className="h-4 w-4 text-[#B89550]" />
            Attendance
          </span>
          <Badge variant="forest">{data.attendance.completed} visits</Badge>
        </div>
        <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">
          {data.attendance.checkedIn > 0 ? 'Currently Checked In' : 'Session Summary'}
        </h3>
        <div className="mt-2 flex flex-wrap gap-3 text-xs text-stone-600">
          <span>Upcoming: {data.attendance.upcoming}</span>
          <span>Completed: {data.attendance.completed}</span>
          <span>Cancelled: {data.attendance.cancelled}</span>
        </div>
      </Card>

      {/* Unread Notifications Card */}
      <Card hover>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
            <Bell className="h-4 w-4 text-[#B89550]" />
            Notifications
          </span>
          <Badge variant={data.unreadNotifications > 0 ? 'warning' : 'neutral'}>
            {data.unreadNotifications} unread
          </Badge>
        </div>
        <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">
          {data.unreadNotifications > 0
            ? `You have ${data.unreadNotifications} unread update${data.unreadNotifications === 1 ? '' : 's'}`
            : 'All caught up'}
        </h3>
        <p className="mt-1 text-sm text-stone-600">
          Booking reminders, expiry alerts, and announcements.
        </p>
        <Button
          variant="ghost"
          size="sm"
          className="mt-4 self-start px-0"
          onClick={() => onNavigateTab('activity')}
        >
          View alerts <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </Card>
    </div>
    </div>
  );
};
