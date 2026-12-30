import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  UserPlus,
  Building2,
  CreditCard,
  ShieldCheck,
  Settings,
  BadgeCheck,
} from 'lucide-react';
import { DashboardShell, NavItem } from '../../components/layout/DashboardShell';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { apiClient } from '../../services/api';

const adminNav: NavItem[] = [
  { label: 'Overview', to: '/dashboard/admin', icon: LayoutDashboard },
  { label: 'Users & Roles', to: '/dashboard/admin', icon: Users },
  { label: 'Spaces & Seats', to: '/dashboard/admin', icon: Building2 },
  { label: 'Payments', to: '/dashboard/admin', icon: CreditCard },
  { label: 'Audit Logs', to: '/dashboard/admin', icon: ShieldCheck },
  { label: 'Settings', to: '/dashboard/admin', icon: Settings },
];

type DateRange = 'Today' | 'Last 7 Days' | 'Last 30 Days';
const dateRanges: DateRange[] = ['Today', 'Last 7 Days', 'Last 30 Days'];

export const AdminDashboard: React.FC = () => {
  const [selectedRange, setSelectedRange] = useState<DateRange>('Last 7 Days');
  const [activeStudents, setActiveStudents] = useState<number | null>(null);
  const [activeSubscriptions, setActiveSubscriptions] = useState<number | null>(null);
  const [todayRegistrations, setTodayRegistrations] = useState<number | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState<number | null>(null);
  const [todayBookings, setTodayBookings] = useState<number | null>(null);
  const [workspaceOccupancy, setWorkspaceOccupancy] = useState<number | null>(null);
  const [collections, setCollections] = useState<number | null>(null);
  const [loadingStats, setLoadingStats] = useState<boolean>(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const fetchOverviewStats = async () => {
      try {
        setLoadingStats(true);
        setStatsError(null);
        const res = await apiClient.get('/admin/overview', {
          params: { range: selectedRange },
        });
        if (isMounted) {
          setActiveStudents(res.data?.data?.activeStudents ?? 0);
          setActiveSubscriptions(res.data?.data?.activeSubscriptions ?? 0);
          setTodayRegistrations(res.data?.data?.todayStudentRegistrations ?? 0);
          setPendingApprovals(res.data?.data?.pendingMembershipApprovals ?? 0);
          setTodayBookings(res.data?.data?.todayBookings ?? 0);
          setWorkspaceOccupancy(res.data?.data?.workspaceOccupancy ?? 0);
          setCollections(res.data?.data?.collections ?? 0);
        }
      } catch {
        if (isMounted) {
          setStatsError('Unable to load overview stats.');
        }
      } finally {
        if (isMounted) {
          setLoadingStats(false);
        }
      }
    };

    fetchOverviewStats();
    return () => {
      isMounted = false;
    };
  }, [selectedRange]);

  return (
    <DashboardShell title="Admin Control Center" roleLabel="Administrator" navItems={adminNav}>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-2xl font-bold text-[#17251D]">Overview</h2>
          <p className="mt-1 text-sm text-stone-600">
            Monitor platform operations, user roles, revenue, and system audit activity.
          </p>
        </div>
        <div
          className="inline-flex rounded-lg border border-stone-200 bg-white p-1"
          role="group"
          aria-label="Date range"
        >
          {dateRanges.map((range) => {
            const isSelected = selectedRange === range;
            return (
              <button
                key={range}
                type="button"
                onClick={() => setSelectedRange(range)}
                aria-pressed={isSelected}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  isSelected
                    ? 'bg-[#17251D] text-white'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-[#17251D]'
                }`}
              >
                {range}
              </button>
            );
          })}
        </div>
      </div>
      <div className="mb-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <Badge variant="forest">Live Metric</Badge>
          <p className="mt-3 text-sm font-medium text-stone-600">Active Students</p>
          {loadingStats ? (
            <div className="mt-2 h-8 w-20 animate-pulse rounded bg-stone-200" aria-label="Loading" />
          ) : statsError ? (
            <p className="mt-1 text-sm text-red-600">{statsError}</p>
          ) : (
            <p className="mt-1 font-serif text-3xl font-bold text-[#17251D]">{activeStudents}</p>
          )}
        </Card>
        <Card>
          <Badge variant="gold">Live Metric</Badge>
          <p className="mt-3 text-sm font-medium text-stone-600">Active Subscriptions</p>
          {loadingStats ? (
            <div className="mt-2 h-8 w-20 animate-pulse rounded bg-stone-200" aria-label="Loading" />
          ) : statsError ? (
            <p className="mt-1 text-sm text-red-600">{statsError}</p>
          ) : (
            <p className="mt-1 font-serif text-3xl font-bold text-[#17251D]">{activeSubscriptions}</p>
          )}
        </Card>
        <Card>
          <Badge variant="neutral">Live Metric</Badge>
          <p className="mt-3 text-sm font-medium text-stone-600">Today&apos;s Bookings</p>
          {loadingStats ? (
            <div className="mt-2 h-8 w-20 animate-pulse rounded bg-stone-200" aria-label="Loading" />
          ) : statsError ? (
            <p className="mt-1 text-sm text-red-600">{statsError}</p>
          ) : (
            <p className="mt-1 font-serif text-3xl font-bold text-[#17251D]">{todayBookings}</p>
          )}
        </Card>
        <Card>
          <Badge variant="forest">Live Metric</Badge>
          <p className="mt-3 text-sm font-medium text-stone-600">Workspace Occupancy</p>
          {loadingStats ? (
            <div className="mt-2 h-8 w-20 animate-pulse rounded bg-stone-200" aria-label="Loading" />
          ) : statsError ? (
            <p className="mt-1 text-sm text-red-600">{statsError}</p>
          ) : (
            <p className="mt-1 font-serif text-3xl font-bold text-[#17251D]">{workspaceOccupancy}%</p>
          )}
        </Card>
        <Card>
          <Badge variant="gold">Live Metric</Badge>
          <p className="mt-3 text-sm font-medium text-stone-600">Collections</p>
          {loadingStats ? (
            <div className="mt-2 h-8 w-20 animate-pulse rounded bg-stone-200" aria-label="Loading" />
          ) : statsError ? (
            <p className="mt-1 text-sm text-red-600">{statsError}</p>
          ) : (
            <p className="mt-1 font-serif text-3xl font-bold text-[#17251D]">
              ₹{(collections ?? 0).toLocaleString('en-IN')}
            </p>
          )}
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <Badge variant="forest">Today</Badge>
            <UserPlus className="h-4 w-4 text-[#B89550]" />
          </div>
          <p className="mt-3 text-sm font-medium text-stone-600">Today&apos;s Student Registrations</p>
          {loadingStats ? (
            <div className="mt-2 h-8 w-20 animate-pulse rounded bg-stone-200" aria-label="Loading" />
          ) : statsError ? (
            <p className="mt-1 text-sm text-red-600">{statsError}</p>
          ) : (
            <p className="mt-1 font-serif text-3xl font-bold text-[#17251D]">
              {todayRegistrations ?? 0}
            </p>
          )}
        </Card>
        <Link to="/dashboard/admin" className="block group">
          <Card className="h-full transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F47716]/40 hover:shadow-md">
            <div className="flex items-center justify-between">
              <Badge variant={(pendingApprovals ?? 0) > 0 ? 'warning' : 'forest'}>
                {(pendingApprovals ?? 0) > 0 ? 'Action Needed' : 'All Clear'}
              </Badge>
              <BadgeCheck className="h-4 w-4 text-[#F47716]" />
            </div>
            <p className="mt-3 text-sm font-medium text-stone-600">Pending Membership Approvals</p>
            {loadingStats ? (
              <div className="mt-2 h-8 w-20 animate-pulse rounded bg-stone-200" aria-label="Loading" />
            ) : statsError ? (
              <p className="mt-1 text-sm text-red-600">{statsError}</p>
            ) : (
              <p className="mt-1 font-serif text-3xl font-bold text-[#17251D]">
                {pendingApprovals ?? 0}
              </p>
            )}
          </Card>
        </Link>
      </div>
    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
      <Card>
        <Badge variant="forest">Foundation Shell</Badge>
        <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">User &amp; Role Management</h3>
        <p className="mt-1 text-sm text-stone-600">
          Module ready for team implementation on branch <code className="text-xs">feat/admin-dashboard</code>.
        </p>
      </Card>
      <Card>
        <Badge variant="gold">Module Slot</Badge>
        <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">Membership &amp; Revenue</h3>
        <p className="mt-1 text-sm text-stone-600">
          Connects to Membership, Subscription, and Payment models.
        </p>
      </Card>
      <Card>
        <Badge variant="neutral">Module Slot</Badge>
        <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">System Audit Trail</h3>
        <p className="mt-1 text-sm text-stone-600">
          Connects to AuditLog model for security &amp; compliance tracking.
        </p>
      </Card>
      </div>
    </DashboardShell>
  );
};
