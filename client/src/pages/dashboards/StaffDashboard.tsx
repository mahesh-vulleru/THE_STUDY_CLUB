import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { LayoutDashboard, QrCode, Armchair, Coffee, Truck, CheckCircle2 } from 'lucide-react';
import { DashboardShell, NavItem } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../../context/AuthContext';
import { cafeOrderService } from '../../services/cafeOrderService';
import { StaffOperationsOverview } from '../../modules/operations/StaffOperationsOverview';
import { BookingReferenceSearch } from '../../modules/operations/BookingReferenceSearch';
import { MemberSearchSection } from '../../modules/operations/MemberSearchSection';
import { UpcomingBookingsTable } from '../../modules/operations/UpcomingBookingsTable';
import { StudentArrivalsSection } from '../../modules/operations/StudentArrivalsSection';
import { OccupancySummarySection } from '../../modules/operations/OccupancySummarySection';
import { AttendanceHistorySection } from '../../modules/operations/AttendanceHistorySection';

const staffNav: NavItem[] = [
  { label: 'Front Desk', to: '/dashboard/staff', icon: LayoutDashboard },
  { label: 'Check-In / Out', to: '/dashboard/staff', icon: QrCode },
  { label: 'Seat Status', to: '/dashboard/staff', icon: Armchair },
  { label: 'Study Café', to: '/dashboard/staff/deliveries', icon: Coffee },
];

export const StaffDashboard: React.FC = () => {
  const { user } = useAuth();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['staff-pending-deliveries'],
    queryFn: () => cafeOrderService.list({ status: 'OUT_FOR_DELIVERY', limit: 1 }),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });

  const {
    data: completedData,
    isLoading: completedLoading,
    isError: completedError,
  } = useQuery({
    queryKey: ['staff-completed-deliveries-today', user?.id],
    queryFn: () => cafeOrderService.list({ status: 'DELIVERED', limit: 50 }),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });

  const pendingDeliveries = data?.meta?.total ?? 0;
  const todayKey = new Date().toISOString().slice(0, 10);
  const completedToday = (completedData?.orders ?? []).filter((order) => {
    const isMine = order.handledBy?._id === user?.id;
    const isToday = new Date(order.updatedAt).toISOString().slice(0, 10) === todayKey;
    return isMine && isToday;
  }).length;

  return (
    <DashboardShell title="Staff Front Desk" roleLabel="Staff Member" navItems={staffNav}>
      <div className="mb-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Link to="/dashboard/staff/deliveries" className="block group">
          <Card className="transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F47716]/40 hover:shadow-md">
            <div className="flex items-center justify-between">
              <Badge variant={pendingDeliveries > 0 ? 'gold' : 'forest'}>
                {pendingDeliveries > 0 ? 'Active' : 'All Clear'}
              </Badge>
              <Truck className="h-5 w-5 text-[#F47716]" />
            </div>
            <p className="mt-3 text-sm font-medium text-stone-600">My Pending Deliveries</p>
            {isLoading ? (
              <p className="mt-1 text-2xl font-bold text-stone-400">Loading...</p>
            ) : isError ? (
              <p className="mt-1 text-sm text-red-600">Unable to load deliveries</p>
            ) : (
              <p className="mt-1 font-serif text-3xl font-bold text-[#28170F]">
                {pendingDeliveries}
              </p>
            )}
            <p className="mt-2 text-xs font-medium text-[#26382B] group-hover:text-[#F47716]">
              Open Assigned Deliveries →
            </p>
          </Card>
        </Link>

        <Link to="/dashboard/staff/deliveries" className="block group">
          <Card className="transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md">
            <div className="flex items-center justify-between">
              <Badge variant={completedToday > 0 ? 'success' : 'neutral'}>Today</Badge>
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            </div>
            <p className="mt-3 text-sm font-medium text-stone-600">Today&apos;s Completed Deliveries</p>
            {completedLoading ? (
              <p className="mt-1 text-2xl font-bold text-stone-400">Loading...</p>
            ) : completedError ? (
              <p className="mt-1 text-sm text-red-600">Unable to load deliveries</p>
            ) : (
              <p className="mt-1 font-serif text-3xl font-bold text-[#28170F]">
                {completedToday}
              </p>
            )}
            <p className="mt-2 text-xs font-medium text-[#26382B] group-hover:text-emerald-700">
              View Delivery History →
            </p>
          </Card>
        </Link>
      </div>
      <div className="space-y-8">
        <StaffOperationsOverview />
        <BookingReferenceSearch />
        <MemberSearchSection />
        <OccupancySummarySection />
        <UpcomingBookingsTable />
        <StudentArrivalsSection />
        <AttendanceHistorySection />
      </div>
    </DashboardShell>
  );
};
