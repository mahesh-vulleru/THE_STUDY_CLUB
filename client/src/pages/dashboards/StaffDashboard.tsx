import React from 'react';
import { LayoutDashboard, QrCode, Armchair, Coffee } from 'lucide-react';
import { DashboardShell, NavItem } from '../../components/layout/DashboardShell';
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
  { label: 'Study Café', to: '/dashboard/staff', icon: Coffee },
];

export const StaffDashboard: React.FC = () => (
  <DashboardShell title="Staff Front Desk" roleLabel="Staff Member" navItems={staffNav}>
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
