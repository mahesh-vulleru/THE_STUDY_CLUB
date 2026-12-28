import React from 'react';
import { LayoutDashboard, Users, Building2, CreditCard, ShieldCheck, Settings } from 'lucide-react';
import { DashboardShell, NavItem } from '../../components/layout/DashboardShell';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';

const adminNav: NavItem[] = [
  { label: 'Overview', to: '/dashboard/admin', icon: LayoutDashboard },
  { label: 'Users & Roles', to: '/dashboard/admin', icon: Users },
  { label: 'Spaces & Seats', to: '/dashboard/admin', icon: Building2 },
  { label: 'Payments', to: '/dashboard/admin', icon: CreditCard },
  { label: 'Audit Logs', to: '/dashboard/admin', icon: ShieldCheck },
  { label: 'Settings', to: '/dashboard/admin', icon: Settings },
];

export const AdminDashboard: React.FC = () => (
  <DashboardShell title="Admin Control Center" roleLabel="Administrator" navItems={adminNav}>
    <div className="mb-6">
      <h2 className="font-serif text-2xl font-bold text-[#17251D]">Overview</h2>
      <p className="mt-1 text-sm text-stone-600">
        Monitor platform operations, user roles, revenue, and system audit activity.
      </p>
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
