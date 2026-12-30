import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard,
  Building2,
  CalendarCheck,
  ClipboardList,
  Users,
} from 'lucide-react';
import { DashboardShell, NavItem } from '../../components/layout/DashboardShell';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { cafeOrderService } from '../../services/cafeOrderService';
import { useTodayOperations } from '../../modules/operations/useTodayOperations';

const managerNav: NavItem[] = [
  { label: 'Operations Overview', to: '/dashboard/manager', icon: LayoutDashboard },
  { label: 'Floor & Spaces', to: '/dashboard/manager', icon: Building2 },
  { label: 'Bookings', to: '/dashboard/manager', icon: CalendarCheck },
  { label: 'Staff Roster', to: '/dashboard/manager/staff', icon: Users },
];

export const ManagerDashboard: React.FC = () => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['manager-pending-tasks'],
    queryFn: () => cafeOrderService.list({ status: 'NEW', limit: 1 }),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });

  const {
    data: opsData,
    isLoading: opsLoading,
    isError: opsError,
  } = useTodayOperations();

  const pendingCount = data?.newCount ?? 0;
  const totalBookings = opsData?.summary?.todayTotalBookings ?? 0;
  const upcomingBookings = opsData?.summary?.upcomingBookings ?? 0;

  return (
    <DashboardShell title="Manager Operations" roleLabel="Facility Manager" navItems={managerNav}>
      <div className="mb-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Link to="/dashboard/manager/cafe" className="block group">
          <Card className="transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F47716]/40 hover:shadow-md">
            <div className="flex items-center justify-between">
              <Badge variant={pendingCount > 0 ? 'gold' : 'forest'}>
                {pendingCount > 0 ? 'Needs Attention' : 'All Clear'}
              </Badge>
              <ClipboardList className="h-5 w-5 text-[#F47716]" />
            </div>
            <p className="mt-3 text-sm font-medium text-stone-600">Pending Tasks</p>
            {isLoading ? (
              <p className="mt-1 text-2xl font-bold text-stone-400">Loading...</p>
            ) : isError ? (
              <p className="mt-1 text-sm text-red-600">Unable to load count</p>
            ) : (
              <p className="mt-1 font-serif text-3xl font-bold text-[#28170F]">
                {pendingCount}
              </p>
            )}
            <p className="mt-2 text-xs font-medium text-[#26382B] group-hover:text-[#F47716]">
              Open Café Monitoring →
            </p>
          </Card>
        </Link>

        <Link to="/dashboard/manager" className="block group">
          <Card className="transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F47716]/40 hover:shadow-md">
            <div className="flex items-center justify-between">
              <Badge variant={totalBookings > 0 ? 'forest' : 'neutral'}>
                Today
              </Badge>
              <CalendarCheck className="h-5 w-5 text-[#F47716]" />
            </div>
            <p className="mt-3 text-sm font-medium text-stone-600">Today&apos;s Booking Summary</p>
            {opsLoading ? (
              <p className="mt-1 text-2xl font-bold text-stone-400">Loading...</p>
            ) : opsError ? (
              <p className="mt-1 text-sm text-red-600">Unable to load bookings</p>
            ) : (
              <>
                <p className="mt-1 font-serif text-3xl font-bold text-[#28170F]">
                  {totalBookings}
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  Upcoming: {upcomingBookings}
                </p>
              </>
            )}
          </Card>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card>
          <Badge variant="forest">Foundation Shell</Badge>
          <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">Space &amp; Occupancy</h3>
          <p className="mt-1 text-sm text-stone-600">
            Isolated module ready for <code className="text-xs">feat/manager-dashboard</code>.
          </p>
        </Card>
        <Card>
          <Badge variant="gold">Module Slot</Badge>
          <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">Event &amp; Staff Coordination</h3>
          <p className="mt-1 text-sm text-stone-600">
            Manage daily schedules, workshops, and facility utilization.
          </p>
        </Card>
      </div>
    </DashboardShell>
  );
};
