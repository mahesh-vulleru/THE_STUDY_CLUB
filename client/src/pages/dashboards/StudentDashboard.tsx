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
      <div className="mb-6">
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
          <button
            type="button"
            onClick={() => handleNavigateTab('activity')}
            className="mb-6 block w-full text-left group"
          >
            <Card className="flex flex-col gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F47716]/40 hover:shadow-md sm:flex-row sm:items-center sm:justify-between">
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
