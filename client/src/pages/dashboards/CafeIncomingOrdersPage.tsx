import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BellRing,
  ClipboardList,
  Coffee,
  Eye,
  MapPin,
  RefreshCw,
  Search,
  Tags,
  UtensilsCrossed,
} from 'lucide-react';
import { DashboardShell, NavItem } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import { CafeOrder, CafeOrderStatus, cafeOrderService } from '../../services/cafeOrderService';

const cafeNav: NavItem[] = [
  { label: 'Café Overview', to: '/dashboard/cafe', icon: Coffee },
  { label: 'Incoming Orders', to: '/dashboard/cafe/orders', icon: ClipboardList },
  { label: 'Categories', to: '/dashboard/cafe/categories', icon: Tags },
  { label: 'Menu Items', to: '/dashboard/cafe/menu-items', icon: UtensilsCrossed },
];

const STATUS_TABS: Array<{ key: CafeOrderStatus | 'ALL'; label: string }> = [
  { key: 'NEW', label: 'New' },
  { key: 'ACTIVE', label: 'Active' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'ALL', label: 'All' },
];

function formatCurrency(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getStatusVariant(status: CafeOrderStatus): 'gold' | 'forest' | 'success' | 'danger' {
  switch (status) {
    case 'NEW':
      return 'gold';
    case 'ACTIVE':
      return 'forest';
    case 'COMPLETED':
      return 'success';
    case 'CANCELLED':
      return 'danger';
  }
}

export const CafeIncomingOrdersPage: React.FC = () => {
  const [statusTab, setStatusTab] = useState<CafeOrderStatus | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<CafeOrder | null>(null);

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['cafe-incoming-orders', statusTab, search],
    queryFn: () => cafeOrderService.list({ status: statusTab, search }),
    refetchInterval: 15_000,
    staleTime: 10_000,
  });

  const orders = data?.orders ?? [];
  const newCount = data?.newCount ?? 0;

  return (
    <DashboardShell title="Incoming Orders" roleLabel="Café Operations" navItems={cafeNav}>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 rounded-xl border border-stone-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-serif text-2xl font-bold text-[#17251D]">Incoming Orders</h2>
              {newCount > 0 && (
                <Badge variant="gold" className="inline-flex items-center gap-1">
                  <BellRing className="h-3 w-3" />
                  {newCount} new
                </Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-stone-600">
              Live student café orders refreshed automatically every 15 seconds.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Order status tabs">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={statusTab === tab.key}
                onClick={() => setStatusTab(tab.key)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  statusTab === tab.key
                    ? 'bg-[#17251D] text-[#F5F0E6]'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {tab.label}
                {tab.key === 'NEW' && newCount > 0 ? ` (${newCount})` : ''}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order ID or student..."
              aria-label="Search orders"
              className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm text-[#292B28] focus:border-[#26382B] focus:outline-none focus:ring-2 focus:ring-[#26382B]/20"
            />
          </div>
        </Card>

        {isLoading && (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i}>
                <Skeleton className="h-5 w-40" />
                <Skeleton className="mt-3 h-4 w-full" />
              </Card>
            ))}
          </div>
        )}

        {isError && !isLoading && (
          <ErrorState
            message={
              error instanceof Error
                ? error.message
                : 'Unable to load incoming café orders.'
            }
            onRetry={() => refetch()}
          />
        )}

        {!isLoading && !isError && orders.length === 0 && (
          <EmptyState
            title="No incoming orders"
            description={
              search || statusTab !== 'ALL'
                ? 'No orders match the current tab or search query.'
                : 'New student café orders will appear here automatically.'
            }
          />
        )}

        {!isLoading && !isError && orders.length > 0 && (
          <div className="space-y-3">
            {orders.map((order) => {
              const isNew = order.status === 'NEW';
              return (
                <Card
                  key={order._id}
                  className={isNew ? 'border-2 border-[#B89550] bg-[#B89550]/5' : 'bg-white'}
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#17251D]">
                          #{order.orderNumber}
                        </span>
                        <Badge variant={getStatusVariant(order.status)}>{order.status}</Badge>
                        {isNew && (
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#8a6d33]">
                            New Order
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-medium text-[#17251D]">
                        {order.student?.fullName || 'Student'} ·{' '}
                        <span className="text-stone-500">
                          {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                        </span>
                      </p>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-stone-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[#B89550]" />
                          {order.deliveryLocation.type}: {order.deliveryLocation.label}
                        </span>
                        <span>{formatDateTime(order.createdAt)}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <span className="font-serif text-xl font-bold text-[#17251D]">
                        {formatCurrency(order.totalAmount, order.currency)}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedOrder(order)}
                        className="inline-flex items-center gap-1.5"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        isOpen={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Order #${selectedOrder.orderNumber}` : 'Order Details'}
      >
        {selectedOrder && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-[#17251D]">
                  {selectedOrder.student?.fullName || 'Student'}
                </p>
                <p className="text-xs text-stone-500">{selectedOrder.student?.email}</p>
              </div>
              <Badge variant={getStatusVariant(selectedOrder.status)}>
                {selectedOrder.status}
              </Badge>
            </div>

            <div className="rounded-lg border border-stone-200 bg-stone-50/70 p-3 text-xs text-stone-700">
              <p className="font-semibold text-[#17251D]">Delivery Location</p>
              <p className="mt-0.5">
                {selectedOrder.deliveryLocation.type} — {selectedOrder.deliveryLocation.label}
              </p>
              <p className="mt-1 text-stone-500">
                Placed: {formatDateTime(selectedOrder.createdAt)}
              </p>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
                Ordered Items
              </p>
              <ul className="divide-y divide-stone-100 border-y border-stone-100">
                {selectedOrder.items.map((item, idx) => (
                  <li key={`${item.menuItem}-${idx}`} className="flex items-center justify-between py-2">
                    <span>
                      {item.quantity}× {item.name}
                    </span>
                    <span className="font-medium text-[#17251D]">
                      {formatCurrency(item.lineTotal, selectedOrder.currency)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex items-center justify-between text-base font-bold text-[#17251D]">
                <span>Total</span>
                <span>{formatCurrency(selectedOrder.totalAmount, selectedOrder.currency)}</span>
              </div>
            </div>

            {selectedOrder.notes && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <span className="font-semibold">Notes:</span> {selectedOrder.notes}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setSelectedOrder(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
};
