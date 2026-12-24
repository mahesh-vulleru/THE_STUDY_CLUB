import React from 'react';
import { LayoutDashboard, QrCode, Armchair, Coffee } from 'lucide-react';
import { DashboardShell, NavItem } from '../../components/layout/DashboardShell';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';

const staffNav: NavItem[] = [
  { label: 'Front Desk', to: '/dashboard/staff', icon: LayoutDashboard },
  { label: 'Check-In / Out', to: '/dashboard/staff', icon: QrCode },
  { label: 'Seat Status', to: '/dashboard/staff', icon: Armchair },
  { label: 'Study Café', to: '/dashboard/staff', icon: Coffee },
];

export const StaffDashboard: React.FC = () => (
  <DashboardShell title="Staff Front Desk" roleLabel="Staff Member" navItems={staffNav}>
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      <Card>
        <Badge variant="forest">Foundation Shell</Badge>
        <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">Member Check-In</h3>
        <p className="mt-1 text-sm text-stone-600">
          Isolated module ready for <code className="text-xs">feat/staff-dashboard</code>.
        </p>
      </Card>
      <Card>
        <Badge variant="gold">Module Slot</Badge>
        <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">Seat &amp; Maintenance</h3>
        <p className="mt-1 text-sm text-stone-600">
          Real-time seat availability updates and facility support tickets.
        </p>
      </Card>
    </div>
  </DashboardShell>
);
