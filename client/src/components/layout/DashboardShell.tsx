import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  BookOpen,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { DashboardRole, getNavGroupsForRole } from '../../config/dashboardNav';
import { cafeOrderService } from '../../services/cafeOrderService';
import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/Badge';

export interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface DashboardShellProps {
  title: string;
  roleLabel: string;
  navItems?: NavItem[];
  children: React.ReactNode;
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  title,
  roleLabel,
  navItems,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    cafe: true,
    dashboards: true,
  });
  const [profileOpen, setProfileOpen] = useState(false);

  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const navGroups = useMemo(
    () => getNavGroupsForRole(user?.role as DashboardRole | undefined, location.pathname),
    [user?.role, location.pathname]
  );

  const canAccessCafe = Boolean(
    user?.role && ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF'].includes(user.role)
  );

  const { data: newOrdersData } = useQuery({
    queryKey: ['cafe-incoming-orders', 'NEW-COUNT'],
    queryFn: () => cafeOrderService.list({ status: 'NEW', limit: 1 }),
    enabled: canAccessCafe,
    refetchInterval: 15_000,
    staleTime: 10_000,
  });

  const newOrderCount = newOrdersData?.newCount ?? 0;

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    navigate('/login');
  };

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isActivePath = (to: string) => location.pathname === to;
  const isCafeRoute = location.pathname.startsWith('/dashboard/cafe');

  return (
    <div
      className={`flex min-h-screen text-[#292B28] ${
        isCafeRoute ? 'bg-[#FBF6EE]' : 'bg-[#F5F0E6]'
      }`}
    >
      {mobileOpen && (
        <div
          className={`fixed inset-0 z-40 md:hidden ${
            isCafeRoute ? 'bg-[#241610]/60' : 'bg-[#17251D]/50'
          }`}
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col text-[#F5F0E6] transition-all duration-200 md:static md:translate-x-0 ${
          isCafeRoute ? 'bg-[#241610]' : 'bg-[#17251D]'
        } ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'md:w-20' : 'md:w-64'} w-64`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
            <BookOpen className="h-5 w-5 shrink-0 text-[#B89550]" />
            {!collapsed && (
              <span className="truncate font-serif text-lg font-bold tracking-wide">
                THE STUDY CLUB
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="text-stone-300 md:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden rounded p-1 text-stone-300 hover:bg-white/10 hover:text-white md:inline-flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {!collapsed && (
          <div className="px-5 py-3">
            <Badge variant="gold">{roleLabel}</Badge>
          </div>
        )}

        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-2" aria-label="Dashboard navigation">
          {navGroups.length > 0 ? (
            navGroups.map((group) => {
              const isOpen = openGroups[group.id] ?? true;
              return (
                <div key={group.id}>
                  {!collapsed && (
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.id)}
                      className="mb-1 flex w-full items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-stone-400 hover:text-stone-200"
                    >
                      <span>{group.label}</span>
                      {isOpen ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}

                  {(isOpen || collapsed) && (
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = isActivePath(item.to);
                        return (
                          <Link
                            key={item.to}
                            to={item.to}
                            title={collapsed ? item.label : undefined}
                            onClick={() => setMobileOpen(false)}
                            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                              active
                                ? isCafeRoute
                                  ? 'bg-gradient-to-r from-[#F97316] to-[#EA580C] text-white shadow-sm'
                                  : 'bg-[#B89550]/20 text-white'
                                : isCafeRoute
                                ? 'text-stone-300 hover:bg-white/10 hover:text-white'
                                : 'text-stone-300 hover:bg-[#26382B] hover:text-white'
                            } ${collapsed ? 'justify-center' : ''}`}
                          >
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                active
                                  ? isCafeRoute
                                    ? 'text-white'
                                    : 'text-[#B89550]'
                                  : isCafeRoute
                                  ? 'text-orange-300'
                                  : 'text-[#B89550]/80'
                              }`}
                            />
                            {!collapsed && (
                              <>
                                <span className="flex-1 truncate">{item.label}</span>
                                {item.to === '/dashboard/cafe/orders' && newOrderCount > 0 && (
                                  <span
                                    className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#B89550] px-1.5 py-0.5 text-[11px] font-bold leading-none text-[#17251D]"
                                    aria-label={`${newOrderCount} new orders`}
                                  >
                                    {newOrderCount}
                                  </span>
                                )}
                              </>
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="space-y-1">
              {(navItems || []).map((item) => {
                const Icon = item.icon;
                const active = isActivePath(item.to);
                return (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#B89550]/20 text-white'
                        : 'text-stone-300 hover:bg-[#26382B] hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-[#B89550]" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </nav>

        <div className="border-t border-white/10 p-3">
          <button
            type="button"
            onClick={handleLogout}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-stone-300 hover:bg-white/10 hover:text-white cursor-pointer ${
              collapsed ? 'justify-center' : ''
            }`}
            title={collapsed ? 'Sign Out' : undefined}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-stone-200 bg-white/95 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 md:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate font-serif text-xl font-bold text-[#17251D]">{title}</h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              className="relative rounded-lg p-2 text-stone-500 hover:bg-stone-100"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((p) => !p)}
                className="flex items-center gap-2.5 rounded-lg p-1.5 hover:bg-stone-100"
                aria-expanded={profileOpen}
                aria-label="User profile menu"
              >
                <Avatar name={user?.fullName || 'Member'} size="sm" />
                <div className="hidden text-left sm:block">
                  <p className="text-xs font-semibold text-[#17251D]">{user?.fullName}</p>
                  <p className="text-[11px] text-stone-500">{user?.role}</p>
                </div>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-xl border border-stone-200 bg-white py-1.5 shadow-lg">
                  <div className="border-b border-stone-100 px-3 py-2">
                    <p className="truncate text-xs font-semibold text-[#17251D]">
                      {user?.fullName}
                    </p>
                    <p className="truncate text-[11px] text-stone-500">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
};
