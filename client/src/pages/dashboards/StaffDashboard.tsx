import React from 'react';
import { LayoutDashboard, QrCode, Armchair, Coffee } from 'lucide-react';
import { DashboardShell, NavItem } from '../../components/layout/DashboardShell';
import { StaffOperationsOverview } from '../../modules/operations/StaffOperationsOverview';

const staffNav: NavItem[] = [
  { label: 'Front Desk', to: '/dashboard/staff', icon: LayoutDashboard },
  { label: 'Check-In / Out', to: '/dashboard/staff', icon: QrCode },
  { label: 'Seat Status', to: '/dashboard/staff', icon: Armchair },
  { label: 'Study Café', to: '/dashboard/staff', icon: Coffee },
];

export const StaffDashboard: React.FC = () => (
  <DashboardShell title="Staff Front Desk" roleLabel="Staff Member" navItems={staffNav}>
    <StaffOperationsOverview />
  </DashboardShell>
);
