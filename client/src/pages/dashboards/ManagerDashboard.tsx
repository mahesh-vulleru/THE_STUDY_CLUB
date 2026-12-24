import React from 'react';
import { LayoutDashboard, Building2, CalendarCheck, Users } from 'lucide-react';
import { DashboardShell, NavItem } from '../../components/layout/DashboardShell';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';

const managerNav: NavItem[] = [
  { label: 'Operations Overview', to: '/dashboard/manager', icon: LayoutDashboard },
  { label: 'Floor & Spaces', to: '/dashboard/manager', icon: Building2 },
  { label: 'Bookings', to: '/dashboard/manager', icon: CalendarCheck },
  { label: 'Staff Roster', to: '/dashboard/manager', icon: Users },
];

export const ManagerDashboard: React.FC = () => (
  <DashboardShell title="Manager Operations" roleLabel="Facility Manager" navItems={managerNav}>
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
