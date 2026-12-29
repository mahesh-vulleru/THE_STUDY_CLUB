import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Coffee,
  IndianRupee,
  Layers,
  LayoutDashboard,
  PackageX,
  PlusSquare,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Activity,
  Zap,
} from 'lucide-react';
import { DashboardShell, NavItem } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { cafeService, CafeSalesPoint } from '../../services/cafeService';

const cafeNav: NavItem[] = [
  { label: 'Café Overview', to: '/dashboard/cafe', icon: Coffee },
  { label: 'Operations', to: '/dashboard/manager', icon: LayoutDashboard },
];

function formatDateInput(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatCurrency(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatShortDate(dateStr: string): string {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function formatDateTime(dateStr: string): string {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getOrderStatusVariant(status: string): 'forest' | 'gold' | 'neutral' | 'danger' {
  switch (status.toUpperCase()) {
    case 'PAID':
    case 'COMPLETED':
      return 'forest';
    case 'PENDING':
      return 'gold';
    case 'FAILED':
    case 'REFUNDED':
      return 'danger';
    default:
      return 'neutral';
  }
}

const SalesTrendChart: React.FC<{ data: CafeSalesPoint[] }> = ({ data }) => {
  const [hovered, setHovered] = useState<CafeSalesPoint | null>(null);

  const maxSales = useMemo(() => {
    const peak = Math.max(...data.map((d) => d.sales), 0);
    return peak > 0 ? peak : 1;
  }, [data]);

  if (!data.length) {
    return (
      <EmptyState
        title="No sales data in this range"
        description="Sales trends will appear once paid transactions are recorded for the selected dates."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex min-h-[24px] items-center justify-between text-xs text-stone-600">
        <span>Peak day: {formatCurrency(maxSales)}</span>
        {hovered ? (
          <span className="rounded-md bg-[#17251D] px-2.5 py-1 font-medium text-[#F5F0E6]">
            {formatShortDate(hovered.date)}: {formatCurrency(hovered.sales)} ({hovered.orders}{' '}
            {hovered.orders === 1 ? 'order' : 'orders'})
          </span>
        ) : (
          <span className="text-stone-400">Hover or focus a bar for details</span>
        )}
      </div>

      <div
        className="flex h-52 items-end gap-2 border-b border-l border-stone-200 px-3 pt-4 pb-2"
        role="img"
        aria-label="Daily café sales trend bar chart"
      >
        {data.map((point) => {
          const heightPct = Math.max((point.sales / maxSales) * 100, point.sales > 0 ? 6 : 2);
          return (
            <button
              key={point.date}
              type="button"
              onMouseEnter={() => setHovered(point)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(point)}
              onBlur={() => setHovered(null)}
              className="group flex flex-1 flex-col items-center justify-end gap-2 focus:outline-none"
              aria-label={`${formatShortDate(point.date)}: ${formatCurrency(point.sales)}, ${point.orders} orders`}
            >
              <div
                className="w-full max-w-[44px] rounded-t-md bg-[#17251D] transition-colors group-hover:bg-[#B89550] group-focus:bg-[#B89550]"
                style={{ height: `${heightPct}%` }}
              />
              <span className="truncate text-[11px] text-stone-500">
                {formatShortDate(point.date)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const CafeOverviewDashboard: React.FC = () => {
  const { user } = useAuth();
  const today = useMemo(() => new Date(), []);
  const defaultFrom = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return formatDateInput(d);
  }, []);
  const defaultTo = useMemo(() => formatDateInput(today), [today]);

  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate, setToDate] = useState(defaultTo);

  const isInvalidRange = Boolean(fromDate && toDate && fromDate > toDate);

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['cafe-overview', fromDate, toDate],
    queryFn: () => cafeService.getOverview({ from: fromDate, to: toDate }),
    enabled: !isInvalidRange,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const kpiCards = data
    ? [
        {
          label: "Today's Total Sales",
          value: formatCurrency(data.kpis.todayTotalSales),
          subtext: `${data.kpis.todayTotalOrders} orders today`,
          icon: IndianRupee,
          accent: 'text-[#17251D] bg-[#17251D]/10',
        },
        {
          label: "Today's Total Orders",
          value: String(data.kpis.todayTotalOrders),
          subtext: 'All recorded transactions',
          icon: ShoppingBag,
          accent: 'text-[#B89550] bg-[#B89550]/15',
        },
        {
          label: 'Pending Orders',
          value: String(data.kpis.pendingOrders),
          subtext: data.kpis.pendingOrders > 0 ? 'Requires attention' : 'All caught up',
          icon: Clock,
          accent: 'text-amber-700 bg-amber-100',
        },
        {
          label: 'Completed Orders',
          value: String(data.kpis.completedOrders),
          subtext: `${data.range.from} to ${data.range.to}`,
          icon: CheckCircle2,
          accent: 'text-emerald-700 bg-emerald-100',
        },
        {
          label: 'Average Order Value',
          value: formatCurrency(data.kpis.averageOrderValue),
          subtext: 'Completed orders in range',
          icon: TrendingUp,
          accent: 'text-[#17251D] bg-[#17251D]/10',
        },
        {
          label: 'Low-stock Items',
          value: data.kpis.lowStockSupported ? String(data.kpis.lowStockItemsCount) : '—',
          subtext: data.kpis.lowStockSupported
            ? 'Below threshold'
            : 'Inventory model pending',
          icon: PackageX,
          accent: 'text-stone-600 bg-stone-100',
        },
      ]
    : [];

  return (
    <DashboardShell title="Café Dashboard" roleLabel="Café Operations" navItems={cafeNav}>
      <div className="space-y-6">
        {/* Luxury Hero Header */}
        <div className="relative overflow-hidden rounded-2xl border border-[#B89550]/30 bg-[#17251D] p-6 text-[#F5F0E6] shadow-lg sm:p-7">
          <div
            className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-30"
            style={{
              backgroundImage:
                "url('https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1600&q=80')",
            }}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#17251D]/95 via-[#17251D]/80 to-[#26382B]/70" />

          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B89550]/40 bg-[#B89550]/15 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#E6C987]">
                <Coffee className="h-3.5 w-3.5" />
                THE STUDY CLUB · Prime Café
              </span>
              <h2 className="mt-3 font-serif text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Café Dashboard
              </h2>
              <p className="mt-1.5 text-sm text-stone-200">
                Welcome back, <span className="font-semibold text-[#E6C987]">{user?.fullName || 'Team'}</span> ·{' '}
                {today.toLocaleDateString('en-IN', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-3 rounded-xl border border-white/15 bg-black/25 p-3 backdrop-blur-md">
              <div>
                <label htmlFor="cafe-from" className="block text-[11px] font-medium uppercase tracking-wider text-stone-300">
                  From
                </label>
                <input
                  id="cafe-from"
                  type="date"
                  value={fromDate}
                  max={toDate || undefined}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="mt-1 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-sm text-white focus:border-[#B89550] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="cafe-to" className="block text-[11px] font-medium uppercase tracking-wider text-stone-300">
                  To
                </label>
                <input
                  id="cafe-to"
                  type="date"
                  value={toDate}
                  min={fromDate || undefined}
                  onChange={(e) => setToDate(e.target.value)}
                  className="mt-1 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-sm text-white focus:border-[#B89550] focus:outline-none"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => refetch()}
                disabled={isFetching || isInvalidRange}
                className="inline-flex items-center gap-2 bg-[#B89550] text-[#17251D] hover:bg-[#cfa85f]"
              >
                <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>
          </div>
        </div>

        {isInvalidRange && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            The &quot;From&quot; date must be earlier than or equal to the &quot;To&quot; date.
          </div>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Card key={idx}>
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="mt-3 h-8 w-24" />
                  <Skeleton className="mt-2 h-3 w-36" />
                </Card>
              ))}
            </div>
            <Card>
              <Skeleton className="h-56 w-full" />
            </Card>
          </div>
        )}

        {/* Error State */}
        {isError && !isLoading && (
          <ErrorState
            message={
              error instanceof Error
                ? error.message
                : 'An unexpected error occurred while fetching café metrics.'
            }
            onRetry={() => refetch()}
          />
        )}

        {/* Loaded Dashboard */}
        {data && !isLoading && !isError && (
          <>
            {/* Quick Actions (Reference Layout) */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="inline-flex items-center gap-1.5 font-serif text-lg font-bold text-[#17251D]">
                  <Zap className="h-4 w-4 text-orange-500" />
                  Quick Actions
                </h3>
                <Link
                  to="/dashboard/cafe/orders"
                  className="text-xs font-semibold text-[#26382B] hover:text-orange-600"
                >
                  View All →
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Link to="/dashboard/cafe/menu-items" className="group block">
                  <Card className="flex items-center justify-between border border-orange-100 bg-gradient-to-br from-white to-orange-50/70 transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                        <PlusSquare className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#17251D]">Add Menu Item</p>
                        <p className="text-xs text-stone-500">Create a food or drink</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-stone-400 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-600" />
                  </Card>
                </Link>

                <Link to="/dashboard/cafe/categories" className="group block">
                  <Card className="flex items-center justify-between border border-amber-100 bg-gradient-to-br from-white to-amber-50/70 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                        <Layers className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#17251D]">Manage Categories</p>
                        <p className="text-xs text-stone-500">Organize menu sections</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-stone-400 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-700" />
                  </Card>
                </Link>

                <Link to="/dashboard/cafe/orders" className="group block">
                  <Card className="flex items-center justify-between border border-red-100 bg-gradient-to-br from-white to-orange-50/60 transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md">
                    <div className="flex items-center gap-3">
                      <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                        <ShoppingCart className="h-5 w-5" />
                        {data.kpis.pendingOrders > 0 && (
                          <span className="absolute -right-1.5 -top-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                            {data.kpis.pendingOrders}
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#17251D]">Incoming Orders</p>
                        <p className="text-xs text-stone-500">Check &amp; process orders</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-stone-400 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-600" />
                  </Card>
                </Link>

                <Link to="/dashboard/student/cafe" className="group block">
                  <Card className="flex items-center justify-between border border-emerald-100 bg-gradient-to-br from-white to-emerald-50/60 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                        <Coffee className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#17251D]">Visual Café Menu</p>
                        <p className="text-xs text-stone-500">Preview student view</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-stone-400 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-700" />
                  </Card>
                </Link>
              </div>
            </section>

            {/* KPI Grid */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {kpiCards.map((card) => {
                const Icon = card.icon;
                return (
                  <Card
                    key={card.label}
                    className="group flex items-start justify-between border border-stone-200/80 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B89550]/50 hover:shadow-md"
                  >
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
                        {card.label}
                      </p>
                      <p className="mt-2 font-serif text-2xl font-bold text-[#17251D] transition-colors group-hover:text-[#26382B]">
                        {card.value}
                      </p>
                      <p className="mt-1 text-xs text-stone-500">{card.subtext}</p>
                    </div>
                    <div className={`rounded-xl p-2.5 transition-transform duration-200 group-hover:scale-110 ${card.accent}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                  </Card>
                );
              })}
            </div>

            {/* Sales Analytics + Popular Items */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-serif text-lg font-bold text-[#17251D]">Sales Analytics</h3>
                    <p className="text-xs text-stone-500">
                      Daily completed sales ({data.range.from} to {data.range.to})
                    </p>
                  </div>
                  <Badge variant="gold">Real Data</Badge>
                </div>
                <SalesTrendChart data={data.salesTrend} />
              </Card>

              <Card>
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-serif text-lg font-bold text-[#17251D]">Popular Items</h3>
                  <Coffee className="h-4 w-4 text-[#B89550]" />
                </div>
                {data.popularItems.length === 0 ? (
                  <EmptyState
                    title="No item breakdown yet"
                    description={
                      data.dependencies.menuItemsModelAvailable
                        ? 'No menu items sold in the selected date range.'
                        : 'Requires MenuItem and CafeOrder models to rank top-selling items.'
                    }
                  />
                ) : (
                  <ul className="divide-y divide-stone-100">
                    {data.popularItems.map((item) => (
                      <li key={item.name} className="flex items-center justify-between py-2.5 text-sm">
                        <div>
                          <p className="font-medium text-[#17251D]">{item.name}</p>
                          <p className="text-xs text-stone-500">{item.quantitySold} sold</p>
                        </div>
                        <span className="font-semibold text-[#17251D]">
                          {formatCurrency(item.salesAmount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>

            {/* Recent Orders + Alerts & Activity */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <Card className="lg:col-span-2 overflow-hidden">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-serif text-lg font-bold text-[#17251D]">Recent Orders</h3>
                    <p className="text-xs text-stone-500">Latest payment/order records in range</p>
                  </div>
                  {data.kpis.pendingOrders > 0 && (
                    <Badge variant="gold">{data.kpis.pendingOrders} pending</Badge>
                  )}
                </div>

                {data.recentOrders.length === 0 ? (
                  <EmptyState
                    title="No orders found"
                    description="No transactions were recorded in the selected date range."
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[540px] text-left text-sm">
                      <thead className="border-b border-stone-200 text-xs uppercase text-stone-500">
                        <tr>
                          <th className="py-2.5 pr-4">Order ID</th>
                          <th className="py-2.5 pr-4">Customer / Ref</th>
                          <th className="py-2.5 pr-4">Amount</th>
                          <th className="py-2.5 pr-4">Status</th>
                          <th className="py-2.5">Created</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {data.recentOrders.map((order) => (
                          <tr key={order.id} className="hover:bg-stone-50/70">
                            <td className="py-3 pr-4 font-mono text-xs text-stone-700">
                              {order.reference}
                            </td>
                            <td className="py-3 pr-4 font-medium text-[#17251D]">
                              {order.customerName}
                            </td>
                            <td className="py-3 pr-4 font-semibold text-[#17251D]">
                              {formatCurrency(order.amount, order.currency)}
                            </td>
                            <td className="py-3 pr-4">
                              <Badge variant={getOrderStatusVariant(order.status)}>
                                {order.status}
                              </Badge>
                            </td>
                            <td className="py-3 text-xs text-stone-500">
                              {formatDateTime(order.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              <div className="space-y-6">
                <Card>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-serif text-lg font-bold text-[#17251D]">Low-stock Alerts</h3>
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                  </div>
                  {data.lowStockAlerts.length === 0 ? (
                    <p className="text-sm text-stone-500">
                      {data.dependencies.inventoryModelAvailable
                        ? 'All inventory items are adequately stocked.'
                        : 'Inventory tracking model is not yet configured in this database.'}
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {data.lowStockAlerts.map((alert) => (
                        <li
                          key={alert.id}
                          className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs"
                        >
                          <span className="font-medium text-amber-900">{alert.itemName}</span>
                          <span className="text-amber-700">
                            {alert.currentStock} / {alert.threshold}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>

                <Card>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-serif text-lg font-bold text-[#17251D]">Recent Activity</h3>
                    <Activity className="h-4 w-4 text-[#B89550]" />
                  </div>
                  {data.recentActivity.length === 0 ? (
                    <p className="text-sm text-stone-500">No recent audit activity recorded.</p>
                  ) : (
                    <ul className="space-y-2.5">
                      {data.recentActivity.map((item) => (
                        <li key={item.id} className="border-b border-stone-100 pb-2 text-xs last:border-0 last:pb-0">
                          <p className="font-medium text-[#17251D]">
                            {item.action} <span className="text-stone-500">on {item.resource}</span>
                          </p>
                          <p className="mt-0.5 text-stone-500">
                            {item.actorName} · {formatDateTime(item.createdAt)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
};
