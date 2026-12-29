import type { ComponentType } from 'react';
import {
  Briefcase,
  ClipboardList,
  Coffee,
  GraduationCap,
  Package,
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
 * Only routes with implemented pages are listed here (zero dead links).
 * Scoped by active dashboard area so each dashboard stays clean and focused.
 */
export const DASHBOARD_NAV_GROUPS: DashboardNavGroup[] = [
  {
    id: 'cafe',
    label: 'Café',
    allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF'],
    items: [
      { label: 'Overview', to: '/dashboard/cafe', icon: Coffee },
      { label: 'Menu Categories', to: '/dashboard/cafe/categories', icon: Tags },
      { label: 'Menu Items', to: '/dashboard/cafe/menu-items', icon: UtensilsCrossed },
      { label: 'Incoming Orders', to: '/dashboard/cafe/orders', icon: ClipboardList },
      { label: 'Inventory', to: '/dashboard/cafe/inventory', icon: Package },
    ],
  },
  {
    id: 'student',
    label: 'Student',
    allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF', 'STUDENT'],
    items: [
      { label: 'Overview', to: '/dashboard/student', icon: GraduationCap },
      { label: 'Café Menu', to: '/dashboard/student/cafe', icon: Coffee },
      { label: 'My Orders', to: '/dashboard/student/orders', icon: ShoppingBag },
    ],
  },
  {
    id: 'admin',
    label: 'Admin',
    allowedRoles: ['SUPER_ADMIN', 'ADMIN'],
    items: [
      { label: 'Admin Overview', to: '/dashboard/admin', icon: Shield },
      { label: 'Manager Operations', to: '/dashboard/manager', icon: Briefcase },
      { label: 'Staff Operations', to: '/dashboard/staff', icon: UserCheck },
      { label: 'Café Management', to: '/dashboard/cafe', icon: Coffee },
    ],
  },
  {
    id: 'manager',
    label: 'Manager',
    allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER'],
    items: [
      { label: 'Operations Overview', to: '/dashboard/manager', icon: Briefcase },
      { label: 'Staff Operations', to: '/dashboard/staff', icon: UserCheck },
      { label: 'Café Monitoring', to: '/dashboard/cafe', icon: Coffee },
    ],
  },
  {
    id: 'staff',
    label: 'Staff',
    allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF'],
    items: [
      { label: 'Staff Overview', to: '/dashboard/staff', icon: UserCheck },
      { label: 'Café Orders', to: '/dashboard/cafe/orders', icon: ClipboardList },
    ],
  },
];

function getActiveSection(pathname?: string): string | null {
  if (!pathname) return null;
  if (pathname.startsWith('/dashboard/cafe')) return 'cafe';
  if (pathname.startsWith('/dashboard/student')) return 'student';
  if (pathname.startsWith('/dashboard/admin')) return 'admin';
  if (pathname.startsWith('/dashboard/manager')) return 'manager';
  if (pathname.startsWith('/dashboard/staff')) return 'staff';
  return null;
}

export function getNavGroupsForRole(
  role?: DashboardRole,
  pathname?: string
): DashboardNavGroup[] {
  if (!role) return [];
  const activeSection = getActiveSection(pathname);

  return DASHBOARD_NAV_GROUPS.filter((group) => {
    const roleAllowed = !group.allowedRoles || group.allowedRoles.includes(role);
    if (!roleAllowed) return false;
    if (activeSection) return group.id === activeSection;
    return true;
  })
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !item.allowedRoles || item.allowedRoles.includes(role)
      ),
    }))
    .filter((group) => group.items.length > 0);
}
