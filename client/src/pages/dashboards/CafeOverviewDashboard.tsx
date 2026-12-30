import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Check,
  CheckCircle2,
  ChefHat,
  ChevronRight,
  ClipboardList,
  Coffee,
  Flame,
  Hourglass,
  Layers,
  Package,
  PlusSquare,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  XCircle,
  Zap,
} from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { cafeService } from '../../services/cafeService';
import { cafeMenuItemService } from '../../services/cafeMenuItemService';
import { CafeOrder, cafeOrderService } from '../../services/cafeOrderService';
import { DEFAULT_FOOD_IMAGE, resolveFoodImage } from '../../utils/foodImages';

type OrderTabKey = 'NEW' | 'PREPARING' | 'READY' | 'COMPLETED';

const ORDER_TABS: Array<{ key: OrderTabKey; label: string }> = [
  { key: 'NEW', label: 'New Orders' },
  { key: 'PREPARING', label: 'Preparing' },
  { key: 'READY', label: 'Ready' },
  { key: 'COMPLETED', label: 'Completed' },
];

function formatDateInput(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatCurrency(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatRelativeTime(dateStr: string): string {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  const diffMin = Math.floor((Date.now() - parsed.getTime()) / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  return parsed.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

export const CafeOverviewDashboard: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const today = useMemo(() => new Date(), []);
  const defaultFrom = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return formatDateInput(d);
  }, []);
  const defaultTo = useMemo(() => formatDateInput(today), [today]);

  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate, setToDate] = useState(defaultTo);
  const [orderTab, setOrderTab] = useState<OrderTabKey>('NEW');
  const [rejectTarget, setRejectTarget] = useState<CafeOrder | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [actionError, setActionError] = useState('');

  const isInvalidRange = Boolean(fromDate && toDate && fromDate > toDate);

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['cafe-overview', fromDate, toDate],
    queryFn: () => cafeService.getOverview({ from: fromDate, to: toDate }),
    enabled: !isInvalidRange,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const { data: liveOrdersData } = useQuery({
    queryKey: ['cafe-incoming-orders', orderTab],
    queryFn: () => cafeOrderService.list({ status: orderTab, limit: 6 }),
    refetchInterval: 15_000,
    staleTime: 10_000,
  });

  const { data: menuPreview = [] } = useQuery({
    queryKey: ['cafe-menu-preview'],
    queryFn: () => cafeMenuItemService.list({ status: 'ACTIVE', limit: 6 }),
    staleTime: 30_000,
  });

  const invalidateOrders = () => {
    queryClient.invalidateQueries({ queryKey: ['cafe-incoming-orders'] });
    queryClient.invalidateQueries({ queryKey: ['cafe-overview'] });
  };

  const acceptMutation = useMutation({
    mutationFn: (id: string) => cafeOrderService.accept(id),
    onSuccess: invalidateOrders,
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      cafeOrderService.reject(id, reason),
    onSuccess: () => {
      setRejectTarget(null);
      setRejectReason('');
      setActionError('');
      invalidateOrders();
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to reject order.';
      setActionError(msg);
    },
  });

  const liveOrders = liveOrdersData?.orders ?? [];
  const newCount = liveOrdersData?.newCount ?? 0;

  return (
    <DashboardShell title="Café Dashboard" roleLabel="Café Operations">
      <div className="space-y-6">
        {/* Reference Hero Header with Café Photography */}
        <div className="relative overflow-hidden rounded-2xl border border-orange-100 bg-[#FFF7ED] shadow-sm">
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-full bg-cover bg-center opacity-25 md:w-2/3 md:opacity-45"
            style={{
              backgroundImage:
                "url('https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1400&q=80')",
            }}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#FFF7ED] via-[#FFF7ED]/95 to-transparent" />

          <div className="relative flex flex-col gap-4 p-6 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="font-serif text-3xl font-bold text-[#28170F] sm:text-4xl">
                  Café Dashboard
                </h2>
                <Coffee className="h-7 w-7 text-[#F47716]" />
              </div>
              <p className="mt-1 text-sm text-stone-600">
                Welcome back, <span className="font-semibold text-[#28170F]">{user?.fullName || 'Team'}</span> — manage menu, orders, and café operations
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-[#28170F] shadow-xs">
                <Calendar className="h-4 w-4 text-[#F47716]" />
                <span>
                  {today.toLocaleDateString('en-IN', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
              <input
                id="cafe-from"
                type="date"
                aria-label="From date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs text-[#28170F] shadow-xs focus:border-[#F47716] focus:outline-none"
              />
              <input
                id="cafe-to"
                type="date"
                aria-label="To date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs text-[#28170F] shadow-xs focus:border-[#F47716] focus:outline-none"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => refetch()}
                disabled={isFetching || isInvalidRange}
                className="inline-flex items-center gap-1.5 rounded-xl border-stone-200 bg-white shadow-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>
          </div>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="rounded-2xl border border-stone-100 bg-white p-4 shadow-xs">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-3 h-7 w-20" />
              </div>
            ))}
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

        {data && !isLoading && !isError && (
          <>
            {/* 5 Horizontal Reference KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="flex items-center gap-3.5 rounded-2xl border border-orange-100 bg-white p-4 shadow-sm transition-transform hover:-translate-y-0.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#F47716]">
                  <ShoppingCart className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-stone-500">Today&apos;s Orders</p>
                  <p className="text-2xl font-bold text-[#F47716]">{data.kpis.todayTotalOrders}</p>
                </div>
              </div>

              <Link
                to="/dashboard/cafe/orders"
                className="flex items-center gap-3.5 rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-stone-500">Today&apos;s Total Sales</p>
                  <p className="text-2xl font-bold text-[#28170F]">
                    {formatCurrency(data.kpis.todayTotalSales)}
                  </p>
                </div>
              </Link>

              <div className="flex items-center gap-3.5 rounded-2xl border border-orange-100 bg-white p-4 shadow-sm transition-transform hover:-translate-y-0.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#F47716]">
                  <ChefHat className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-stone-500">Avg Order Value</p>
                  <p className="text-2xl font-bold text-[#F47716]">
                    {formatCurrency(data.kpis.averageOrderValue)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3.5 rounded-2xl border border-amber-100 bg-white p-4 shadow-sm transition-transform hover:-translate-y-0.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Hourglass className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-stone-500">Pending Orders</p>
                  <p className="text-2xl font-bold text-amber-600">{data.kpis.pendingOrders}</p>
                </div>
              </div>

              <div className="flex items-center gap-3.5 rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm transition-transform hover:-translate-y-0.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-stone-500">Completed</p>
                  <p className="text-2xl font-bold text-[#28170F]">{data.kpis.completedOrders}</p>
                </div>
              </div>
            </div>

            {/* Quick Actions Row */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="inline-flex items-center gap-1.5 font-serif text-xl font-bold text-[#28170F]">
                  <Zap className="h-4 w-4 text-[#F47716]" />
                  Quick Actions
                </h3>
                <Link
                  to="/dashboard/cafe/orders"
                  className="text-xs font-semibold text-[#28170F] hover:text-[#F47716]"
                >
                  View All →
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Link to="/dashboard/cafe/menu-items" className="group relative overflow-hidden rounded-2xl border border-orange-100 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#F47716]">
                        <PlusSquare className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#28170F]">Add Menu Item</p>
                        <p className="text-xs text-stone-500">Create food or drink</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-stone-400 group-hover:text-[#F47716]" />
                  </div>
                </Link>

                <Link to="/dashboard/cafe/categories" className="group relative overflow-hidden rounded-2xl border border-amber-100 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                        <Layers className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#28170F]">Manage Categories</p>
                        <p className="text-xs text-stone-500">Update menu sections</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-stone-400 group-hover:text-amber-600" />
                  </div>
                </Link>

                <Link to="/dashboard/cafe/orders" className="group relative overflow-hidden rounded-2xl border border-orange-100 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#F47716]">
                        <ShoppingCart className="h-5 w-5" />
                        {newCount > 0 && (
                          <span className="absolute -right-1.5 -top-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                            {newCount}
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#28170F]">View Incoming Orders</p>
                        <p className="text-xs text-stone-500">Check &amp; process orders</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-stone-400 group-hover:text-[#F47716]" />
                  </div>
                </Link>

                <Link to="/dashboard/student/cafe" className="group relative overflow-hidden rounded-2xl border border-stone-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                        <Package className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#28170F]">Student Menu View</p>
                        <p className="text-xs text-stone-500">Preview live café menu</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-stone-400 group-hover:text-amber-700" />
                  </div>
                </Link>
              </div>
            </section>

            {/* Bottom Two-Column Split: Recent Orders + Popular Items */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Recent Orders */}
              <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm lg:col-span-2">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="inline-flex items-center gap-2 font-serif text-xl font-bold text-[#28170F]">
                    <ClipboardList className="h-5 w-5 text-[#F47716]" />
                    Recent Orders
                  </h3>
                  <Link
                    to="/dashboard/cafe/orders"
                    className="text-xs font-semibold text-[#28170F] hover:text-[#F47716]"
                  >
                    View All →
                  </Link>
                </div>

                {/* Status Tabs */}
                <div className="mb-4 flex flex-wrap gap-2">
                  {ORDER_TABS.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setOrderTab(tab.key)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        orderTab === tab.key
                          ? 'bg-[#F47716] text-white shadow-xs'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      {tab.label}
                      {tab.key === 'NEW' && newCount > 0 ? ` (${newCount})` : ''}
                    </button>
                  ))}
                </div>

                {liveOrders.length === 0 ? (
                  data.recentOrders.length > 0 && orderTab === 'NEW' ? (
                    <div className="divide-y divide-stone-100">
                      {data.recentOrders.slice(0, 4).map((o) => (
                        <div key={o.id} className="flex items-center justify-between py-3 text-sm">
                          <div className="flex items-center gap-3">
                            <Avatar name={o.customerName} size="sm" />
                            <div>
                              <p className="font-mono text-xs font-bold text-[#28170F]">{o.reference}</p>
                              <p className="text-xs text-stone-500">{o.customerName}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-bold text-[#28170F]">{formatCurrency(o.amount, o.currency)}</span>
                            <Badge variant="gold">{o.status}</Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      title="No orders in this tab"
                      description="Incoming café orders will appear here automatically."
                    />
                  )
                ) : (
                  <div className="divide-y divide-stone-100">
                    {liveOrders.map((order) => (
                      <div
                        key={order._id}
                        className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <Avatar name={order.student?.fullName || 'Student'} size="sm" />
                          <div>
                            <p className="font-mono text-xs font-bold text-[#28170F]">
                              #{order.orderNumber}
                            </p>
                            <p className="text-xs text-stone-500">
                              {order.student?.fullName || 'Student'} · {order.deliveryLocation.label}
                            </p>
                            <p className="mt-0.5 text-xs text-stone-600">
                              {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                          <span className="font-bold text-[#28170F]">
                            {formatCurrency(order.totalAmount, order.currency)}
                          </span>
                          <span className="text-[11px] text-stone-400">
                            {formatRelativeTime(order.createdAt)}
                          </span>
                          {order.status === 'NEW' && (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                disabled={acceptMutation.isPending}
                                onClick={() => acceptMutation.mutate(order._id)}
                                className="inline-flex items-center gap-1 bg-emerald-600 text-white hover:bg-emerald-700"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Accept
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => {
                                  setActionError('');
                                  setRejectReason('');
                                  setRejectTarget(order);
                                }}
                                className="inline-flex items-center gap-1 bg-red-600 text-white hover:bg-red-700"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Reject
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Today's Popular Items / Explore Our Menu */}
              <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="inline-flex items-center gap-1.5 font-serif text-xl font-bold text-[#28170F]">
                    <Flame className="h-5 w-5 text-[#F47716]" />
                    {data.popularItems.length > 0 ? "Today's Popular Items" : 'Explore Our Menu'}
                  </h3>
                  <Link
                    to="/dashboard/cafe/menu-items"
                    className="text-xs font-semibold text-[#28170F] hover:text-[#F47716]"
                  >
                    View All →
                  </Link>
                </div>

                {data.popularItems.length > 0 ? (
                  <div className="divide-y divide-stone-100">
                    {data.popularItems.map((item) => (
                      <div key={item.name} className="flex items-center justify-between py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={resolveFoodImage(undefined, item.name)}
                            alt={item.name}
                            loading="lazy"
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (img.src !== DEFAULT_FOOD_IMAGE) img.src = DEFAULT_FOOD_IMAGE;
                            }}
                            className="h-12 w-12 rounded-xl object-cover bg-stone-100"
                          />
                          <div>
                            <p className="text-sm font-bold text-[#28170F]">{item.name}</p>
                            <p className="text-xs text-stone-500">{item.quantitySold} orders</p>
                          </div>
                        </div>
                        <TrendingUp className="h-4 w-4 text-emerald-600" />
                      </div>
                    ))}
                  </div>
                ) : menuPreview.length > 0 ? (
                  <div className="divide-y divide-stone-100">
                    {menuPreview.map((item) => {
                      const catName =
                        typeof item.category === 'string' ? undefined : item.category.name;
                      const avail = item.availabilityStatus || 'AVAILABLE';
                      return (
                        <Link
                          key={item._id}
                          to="/dashboard/cafe/menu-items"
                          className="group flex items-center justify-between py-3 transition-colors hover:bg-orange-50/40 rounded-lg px-1"
                        >
                          <div className="flex items-center gap-3">
                            <img
                              src={resolveFoodImage(item.imageUrl, item.name, catName)}
                              alt={item.name}
                              loading="lazy"
                              onError={(e) => {
                                const img = e.currentTarget;
                                if (img.src !== DEFAULT_FOOD_IMAGE) img.src = DEFAULT_FOOD_IMAGE;
                              }}
                              className="h-12 w-12 rounded-xl object-cover bg-stone-100"
                            />
                            <div>
                              <p className="text-sm font-bold text-[#28170F] group-hover:text-[#F47716]">
                                {item.name}
                              </p>
                              <p className="text-xs font-medium text-stone-500">
                                {formatCurrency(item.price)}
                              </p>
                            </div>
                          </div>
                          <Badge
                            variant={
                              avail === 'AVAILABLE'
                                ? 'success'
                                : avail === 'SOLD_OUT'
                                ? 'danger'
                                : 'neutral'
                            }
                          >
                            {avail === 'AVAILABLE'
                              ? 'Available'
                              : avail === 'SOLD_OUT'
                              ? 'Sold Out'
                              : 'Unavailable'}
                          </Badge>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyState
                    title="No menu items yet"
                    description="Add menu items to showcase them here."
                  />
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Reject Reason Modal */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Order"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!rejectTarget) return;
            if (rejectReason.trim().length < 3) {
              setActionError('Please enter a rejection reason (at least 3 characters).');
              return;
            }
            rejectMutation.mutate({ id: rejectTarget._id, reason: rejectReason.trim() });
          }}
          className="space-y-4"
        >
          <p className="text-sm text-stone-600">
            Provide a reason for rejecting order{' '}
            <span className="font-semibold text-[#28170F]">#{rejectTarget?.orderNumber}</span>.
          </p>
          <textarea
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            rows={3}
            required
            placeholder="e.g. Out of stock"
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-[#F47716] focus:outline-none"
          />
          {actionError && <p className="text-xs font-medium text-red-600">{actionError}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={rejectMutation.isPending}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              Confirm Reject
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
};
