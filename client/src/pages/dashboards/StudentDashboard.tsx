import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  LayoutDashboard,
  Armchair,
  BookOpen,
  CreditCard,
  Receipt,
  Calendar,
  CalendarCheck,
  CalendarClock,
  Lock,
  MessageSquare,
  QrCode,
  Timer,
  User,
} from 'lucide-react';
import { DashboardShell, NavItem } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../../context/AuthContext';
import { studentService } from '../../modules/student/studentService';
import { StudentOverview } from '../../modules/student/types';
import { OverviewTab } from '../../modules/student/components/OverviewTab';
import { MembershipTab } from '../../modules/student/components/MembershipTab';
import { BookingsTab } from '../../modules/student/components/BookingsTab';
import { PaymentsTab } from '../../modules/student/components/PaymentsTab';
import { AttendanceNotificationsTab } from '../../modules/student/components/AttendanceNotificationsTab';
import { EventsTab } from '../../modules/student/components/EventsTab';
import { DigitalPassTab } from '../../modules/student/components/DigitalPassTab';
import { FeedbackTab } from '../../modules/student/components/FeedbackTab';
import { FocusTab } from '../../modules/student/components/FocusTab';
import { LockersTab } from '../../modules/student/components/LockersTab';
import { LibraryTab } from '../../modules/student/components/LibraryTab';
import { QuickJumpBar } from '../../modules/student/components/QuickJumpBar';
import { ProfileTab } from '../../modules/student/components/ProfileTab';

const studentNav: NavItem[] = [
  { label: 'Overview', to: '/dashboard/student?tab=overview', icon: LayoutDashboard },
  { label: 'Book a Seat', to: '/dashboard/student?tab=bookings', icon: Armchair },
  { label: 'Lockers', to: '/dashboard/student?tab=lockers', icon: Lock },
  { label: 'Library', to: '/dashboard/student?tab=library', icon: BookOpen },
  { label: 'Focus & Goals', to: '/dashboard/student?tab=focus', icon: Timer },
  { label: 'Digital Pass', to: '/dashboard/student?tab=pass', icon: QrCode },
  { label: 'Events', to: '/dashboard/student?tab=events', icon: Calendar },
  { label: 'Membership', to: '/dashboard/student?tab=membership', icon: CreditCard },
  { label: 'Payments', to: '/dashboard/student?tab=payments', icon: Receipt },
  { label: 'Attendance & Alerts', to: '/dashboard/student?tab=activity', icon: CalendarCheck },
  { label: 'Feedback', to: '/dashboard/student?tab=feedback', icon: MessageSquare },
  { label: 'Profile', to: '/dashboard/student?tab=profile', icon: User },
];

type TabKey = 'overview' | 'bookings' | 'lockers' | 'library' | 'focus' | 'pass' | 'events' | 'membership' | 'payments' | 'activity' | 'feedback' | 'profile';

export const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: TabKey =
    rawTab === 'bookings' ||
    rawTab === 'lockers' ||
    rawTab === 'library' ||
    rawTab === 'focus' ||
    rawTab === 'pass' ||
    rawTab === 'events' ||
    rawTab === 'membership' ||
    rawTab === 'payments' ||
    rawTab === 'activity' ||
    rawTab === 'feedback' ||
    rawTab === 'profile'
      ? rawTab
      : 'overview';

  const [overview, setOverview] = useState<StudentOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [todayCheckIn, setTodayCheckIn] = useState<{ checkedIn: boolean; time?: string }>({
    checkedIn: false,
  });
  const [attendanceLoading, setAttendanceLoading] = useState(true);
  const [attendanceError, setAttendanceError] = useState(false);
  const [nextBooking, setNextBooking] = useState<{
    spaceName: string;
    seatCode?: string;
    startTime: string;
    endTime: string;
    status: string;
  } | null>(null);
  const [bookingLoading, setBookingLoading] = useState(true);
  const [bookingError, setBookingError] = useState(false);

  const loadUpcomingBooking = useCallback(async () => {
    setBookingLoading(true);
    setBookingError(false);
    try {
      const bookings = await studentService.getBookings();
      const now = Date.now();
      const list = Array.isArray(bookings)
        ? bookings
        : (bookings as { bookings?: Array<Record<string, unknown>> })?.bookings || [];
      const upcoming = list
        .filter((b: Record<string, unknown>) => {
          const st = String(b.status || '').toUpperCase();
          const start = b.startTime ? new Date(String(b.startTime)).getTime() : 0;
          return st === 'CONFIRMED' && start >= now;
        })
        .sort(
          (a: Record<string, unknown>, b: Record<string, unknown>) =>
            new Date(String(a.startTime)).getTime() - new Date(String(b.startTime)).getTime()
        )[0] as Record<string, unknown> | undefined;

      if (upcoming) {
        const space = upcoming.space as { name?: string } | undefined;
        const seat = upcoming.seat as { seatCode?: string; seatNumber?: string } | undefined;
        setNextBooking({
          spaceName: space?.name || 'Study Space',
          seatCode: seat?.seatCode || seat?.seatNumber,
          startTime: String(upcoming.startTime),
          endTime: String(upcoming.endTime),
          status: String(upcoming.status || 'CONFIRMED'),
        });
      } else {
        setNextBooking(null);
      }
    } catch {
      setBookingError(true);
    } finally {
      setBookingLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUpcomingBooking();
  }, [loadUpcomingBooking]);

  const loadTodayAttendance = useCallback(async () => {
    setAttendanceLoading(true);
    setAttendanceError(false);
    try {
      const data = await studentService.getAttendance();
      const todayKey = new Date().toISOString().slice(0, 10);
      const records = (data as { records?: Array<{ checkInTime?: string; date?: string; status?: string }> })?.records || [];
      const match = records.find((r) => {
        const dt = r.checkInTime || r.date;
        return dt && new Date(dt).toISOString().slice(0, 10) === todayKey;
      });
      if (match) {
        const rawTime = match.checkInTime || match.date;
        setTodayCheckIn({
          checkedIn: true,
          time: rawTime
            ? new Date(rawTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
            : undefined,
        });
      } else {
        setTodayCheckIn({ checkedIn: false });
      }
    } catch {
      setAttendanceError(true);
    } finally {
      setAttendanceLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTodayAttendance();
  }, [loadTodayAttendance]);

  const loadOverview = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await studentService.getOverview();
      setOverview(data);
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not load student overview.';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleNavigateTab = (tab: string) => {
    setSearchParams({ tab });
  };

  return (
    <DashboardShell title="Student Workspace" roleLabel="Student Member" navItems={studentNav}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-[#17251D]">
            Welcome, {user?.fullName}
          </h2>
          <p className="text-sm text-stone-600">
            {activeTab === 'bookings'
              ? 'Browse zones, reserve seats, and manage your bookings.'
              : activeTab === 'membership'
                ? 'Browse plans, check your current subscription, and view renewal history.'
                : activeTab === 'payments'
                  ? 'Review transactions, download receipts, or reach billing support.'
                  : activeTab === 'activity'
                    ? 'Track your check-in history and manage notifications.'
                    : activeTab === 'profile'
                      ? 'Manage your personal details and account status.'
                      : 'Your Space. Your Focus. Your Future.'}
          </p>
        </div>
        <QuickJumpBar onSelect={handleNavigateTab} />
      </div>

      {activeTab === 'bookings' ? (
        <BookingsTab onChanged={loadOverview} />
      ) : activeTab === 'lockers' ? (
        <LockersTab />
      ) : activeTab === 'library' ? (
        <LibraryTab />
      ) : activeTab === 'focus' ? (
        <FocusTab />
      ) : activeTab === 'pass' ? (
        <DigitalPassTab />
      ) : activeTab === 'events' ? (
        <EventsTab />
      ) : activeTab === 'membership' ? (
        <MembershipTab onChanged={loadOverview} />
      ) : activeTab === 'payments' ? (
        <PaymentsTab />
      ) : activeTab === 'activity' ? (
        <AttendanceNotificationsTab onChanged={loadOverview} />
      ) : activeTab === 'feedback' ? (
        <FeedbackTab />
      ) : activeTab === 'profile' ? (
        <ProfileTab overview={overview} />
      ) : (
        <>
          <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            <button
              type="button"
              onClick={() => handleNavigateTab('activity')}
              className="block w-full text-left group"
            >
              <Card className="flex h-full flex-col gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F47716]/40 hover:shadow-md sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#F47716]">
                    <CalendarCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                      Today&apos;s Attendance
                    </p>
                    {attendanceLoading ? (
                      <p className="text-sm text-stone-400">Loading attendance...</p>
                    ) : attendanceError ? (
                      <p className="text-sm text-red-600">Unable to load today&apos;s attendance.</p>
                    ) : (
                      <p className="text-sm font-medium text-[#28170F]">
                        {todayCheckIn.checkedIn
                          ? todayCheckIn.time
                            ? `Checked in at ${todayCheckIn.time}`
                            : 'Checked in today'
                          : 'No check-in recorded today'}
                      </p>
                    )}
                  </div>
                </div>
                {!attendanceLoading && !attendanceError && (
                  <Badge variant={todayCheckIn.checkedIn ? 'success' : 'neutral'}>
                    {todayCheckIn.checkedIn ? 'Checked In' : 'Not Checked In'}
                  </Badge>
                )}
              </Card>
            </button>

            <button
              type="button"
              onClick={() => handleNavigateTab('bookings')}
              className="block w-full text-left group"
            >
              <Card className="flex h-full flex-col gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F47716]/40 hover:shadow-md sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <CalendarClock className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                      Upcoming Booking
                    </p>
                    {bookingLoading ? (
                      <p className="text-sm text-stone-400">Loading bookings...</p>
                    ) : bookingError ? (
                      <p className="text-sm text-red-600">Unable to load upcoming booking.</p>
                    ) : nextBooking ? (
                      <>
                        <p className="text-sm font-medium text-[#28170F]">
                          {nextBooking.spaceName}
                          {nextBooking.seatCode ? ` · Seat ${nextBooking.seatCode}` : ''}
                        </p>
                        <p className="text-xs text-stone-500">
                          {new Date(nextBooking.startTime).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                          })}{' '}
                          ·{' '}
                          {new Date(nextBooking.startTime).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          –{' '}
                          {new Date(nextBooking.endTime).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm font-medium text-[#28170F]">No upcoming bookings</p>
                    )}
                  </div>
                </div>
                {!bookingLoading && !bookingError && (
                  <Badge variant={nextBooking ? 'success' : 'neutral'}>
                    {nextBooking ? 'Confirmed' : 'None'}
                  </Badge>
                )}
              </Card>
            </button>
          </div>
          <OverviewTab
            data={overview}
            isLoading={isLoading}
            error={error}
            onRetry={loadOverview}
            onNavigateTab={handleNavigateTab}
          />
        </>
      )}
    </DashboardShell>
  );
};
