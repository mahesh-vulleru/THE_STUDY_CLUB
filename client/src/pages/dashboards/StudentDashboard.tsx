import React from 'react';
import { LayoutDashboard, Armchair, CreditCard, Calendar, User } from 'lucide-react';
import { DashboardShell, NavItem } from '../../components/layout/DashboardShell';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { useAuth } from '../../context/AuthContext';

const studentNav: NavItem[] = [
  { label: 'My Focus Home', to: '/dashboard/student', icon: LayoutDashboard },
  { label: 'Book a Seat', to: '/dashboard/student', icon: Armchair },
  { label: 'My Membership', to: '/dashboard/student', icon: CreditCard },
  { label: 'Events', to: '/dashboard/student', icon: Calendar },
  { label: 'Profile', to: '/dashboard/student', icon: User },
];

export const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  return (
    <DashboardShell title="Student Workspace" roleLabel="Student Member" navItems={studentNav}>
      <div className="mb-6">
        <h2 className="font-serif text-2xl font-bold text-[#17251D]">
          Welcome, {user?.fullName}
        </h2>
        <p className="text-sm text-stone-600">Your Space. Your Focus. Your Future.</p>
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <Card>
          <Badge variant="forest">Foundation Shell</Badge>
          <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">Seat Reservations</h3>
          <p className="mt-1 text-sm text-stone-600">
            Ready for booking module integration on <code className="text-xs">feat/booking</code>.
          </p>
        </Card>
        <Card>
          <Badge variant="gold">Membership</Badge>
          <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">Active Plan</h3>
          <p className="mt-1 text-sm text-stone-600">
            Ready for subscription status &amp; renewal workflows.
          </p>
        </Card>
        <Card>
          <Badge variant="neutral">Community</Badge>
          <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">Upcoming Workshops</h3>
          <p className="mt-1 text-sm text-stone-600">
            RSVP and event attendance tracking placeholder.
          </p>
        </Card>
      </div>
    </DashboardShell>
  );
};
