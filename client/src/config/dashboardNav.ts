import type { ComponentType } from 'react';
import {
  Briefcase,
  ClipboardList,
  Coffee,
  GraduationCap,
  Shield,
  ShoppingBag,
  Tags,
  UserCheck,
  UtensilsCrossed,
} from 'lucide-react';

export type DashboardRole = 'SUPER_ADMIN' | 'ADMIN' | 'MANAGER' | 'STAFF' | 'STUDENT';

export interface DashboardNavLink {
  label: string;
  to: string;
  icon: ComponentType<{ className?: string }>;
  allowedRoles?: DashboardRole[];
}

export interface DashboardNavGroup {
  id: string;
  label: string;
  items: DashboardNavLink[];
  allowedRoles?: DashboardRole[];
}

/**
 * Single source of truth for dashboard navigation.
 * Only routes with implemented pages are listed here (no dead links).
 * To add a future feature, append an entry under its logical group.
 */
export const DASHBOARD_NAV_GROUPS: DashboardNavGroup[] = [
  {
    id: 'cafe',
    label: 'Café Operations',
    allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF'],
    items: [
      { label: 'Overview', to: '/dashboard/cafe', icon: Coffee },
      { label: 'Menu Categories', to: '/dashboard/cafe/categories', icon: Tags },
      { label: 'Menu Items', to: '/dashboard/cafe/menu-items', icon: UtensilsCrossed },
      { label: 'Incoming Orders', to: '/dashboard/cafe/orders', icon: ClipboardList },
    ],
  },
  {
    id: 'dashboards',
    label: 'Portals',
    items: [
      {
        label: 'Admin Dashboard',
        to: '/dashboard/admin',
        icon: Shield,
        allowedRoles: ['SUPER_ADMIN', 'ADMIN'],
      },
      {
        label: 'Manager Dashboard',
        to: '/dashboard/manager',
        icon: Briefcase,
        allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER'],
      },
      {
        label: 'Staff Dashboard',
        to: '/dashboard/staff',
        icon: UserCheck,
        allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF'],
      },
      {
        label: 'Student Dashboard',
        to: '/dashboard/student',
        icon: GraduationCap,
        allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF', 'STUDENT'],
      },
      {
        label: 'Café Menu',
        to: '/dashboard/student/cafe',
        icon: Coffee,
        allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF', 'STUDENT'],
      },
      {
        label: 'My Orders',
        to: '/dashboard/student/orders',
        icon: ShoppingBag,
        allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF', 'STUDENT'],
      },
    ],
  },
];

export function getNavGroupsForRole(role?: DashboardRole): DashboardNavGroup[] {
  if (!role) return [];
  return DASHBOARD_NAV_GROUPS.filter(
    (group) => !group.allowedRoles || group.allowedRoles.includes(role)
  )
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !item.allowedRoles || item.allowedRoles.includes(role)
      ),
    }))
    .filter((group) => group.items.length > 0);
}
