import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Coffee,
  Eye,
  GraduationCap,
  MapPin,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react';
import { DashboardShell, NavItem } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import {
  StudentOrder,
  StudentOrderFilter,
  studentOrderService,
} from '../../services/studentOrderService';

const studentNav: NavItem[] = [
  { label: 'Student Dashboard', to: '/dashboard/student', icon: GraduationCap },
  { label: 'My Orders', to: '/dashboard/student/orders', icon: ShoppingBag },
];

const FILTERS: Array<{ key: StudentOrderFilter; label: string }> = [
  { key: 'ALL', label: 'All' },
  { key: 'ACTIVE', label: 'Active' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

const PROGRESS_STEPS = [
  'Placed',
  'Accepted',
  'Preparing',
  'Ready',
  'Out for Delivery',
  'Delivered',
] as const;

function getStepIndex(status: string): number {
  switch (status.toUpperCase()) {
    case 'NEW':
    case 'PLACED':
      return 0;
    case 'ACCEPTED':
      return 1;
    case 'ACTIVE':
    case 'PREPARING':
      return 2;
    case 'READY':
      return 3;
    case 'OUT_FOR_DELIVERY':
      return 4;
    case 'COMPLETED':
    case 'DELIVERED':
      return 5;
    default:
      return -1;
  }
}

function getStatusLabel(status: string): string {
  switch (status.toUpperCase()) {
    case 'NEW':
    case 'PLACED':
      return 'Placed';
    case 'ACCEPTED':
      return 'Accepted';
    case 'ACTIVE':
    case 'PREPARING':
      return 'Preparing';
    case 'READY':
      return 'Ready';
    case 'OUT_FOR_DELIVERY':
      return 'Out for Delivery';
    case 'COMPLETED':
    case 'DELIVERED':
      return 'Delivered';
    case 'REJECTED':
      return 'Rejected';
    case 'CANCELLED':
      return 'Cancelled';
    default:
      return status;
  }
}

function getBadgeVariant(status: string): 'gold' | 'forest' | 'success' | 'danger' | 'neutral' {
  switch (status.toUpperCase()) {
    case 'NEW':
    case 'PLACED':
      return 'gold';
    case 'ACCEPTED':
    case 'ACTIVE':
    case 'PREPARING':
    case 'READY':
    case 'OUT_FOR_DELIVERY':
      return 'forest';
    case 'COMPLETED':
    case 'DELIVERED':
      return 'success';
    case 'REJECTED':
    case 'CANCELLED':
      return 'danger';
    default:
      return 'neutral';
  }
}

function formatCurrency(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDateTime(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getItemImage(item: StudentOrder['items'][number]): string | undefined {
  if (item.menuItem && typeof item.menuItem === 'object') {
    return item.menuItem.imageUrl || undefined;
  }
  return undefined;
}

const OrderProgressTracker: React.FC<{ status: string }> = ({ status }) => {
  const stepIndex = getStepIndex(status);
  if (stepIndex < 0) return null;

  return (
    <div className="mt-4 overflow-x-auto pb-1">
      <div className="flex min-w-[460px] items-center justify-between gap-2">
        {PROGRESS_STEPS.map((label, idx) => {
          const done = idx <= stepIndex;
          return (
            <div key={label} className="flex flex-1 flex-col items-center text-center">
              <div
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                  done
                    ? 'bg-[#17251D] text-[#B89550]'
                    : 'bg-stone-200 text-stone-500'
                }`}
              >
                {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : idx + 1}
              </div>
              <span
                className={`mt-1 text-[10px] font-medium ${
                  done ? 'text-[#17251D]' : 'text-stone-400'
                }`}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const StudentMyOrdersPage: React.FC = () => {
  const [filter, setFilter] = useState<StudentOrderFilter>('ALL');
  const [selectedOrder, setSelectedOrder] = useState<StudentOrder | null>(null);

  const { data: orders = [], isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['student-my-orders', filter],
    queryFn: () => studentOrderService.getMyOrders(filter),
    refetchInterval: 15_000,
    staleTime: 10_000,
  });

  return (
    <DashboardShell title="My Orders" roleLabel="Student Portal" navItems={studentNav}>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 rounded-xl border border-stone-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#17251D]">My Café Orders</h2>
            <p className="mt-1 text-sm text-stone-600">
              Track your live café orders from placement to delivery. Auto-refreshes every 15 seconds.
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

        <Card className="flex flex-wrap gap-2" role="tablist" aria-label="Order filters">
          {FILTERS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={filter === tab.key}
              onClick={() => setFilter(tab.key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                filter === tab.key
                  ? 'bg-[#17251D] text-[#F5F0E6]'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </Card>

        {isLoading && (
          <div className="space-y-4">
            {Array.from({ length: 2 }).map((_, idx) => (
              <Card key={idx}>
                <Skeleton className="h-5 w-36" />
                <Skeleton className="mt-3 h-4 w-full" />
                <Skeleton className="mt-3 h-10 w-full" />
              </Card>
            ))}
          </div>
        )}

        {isError && !isLoading && (
          <ErrorState
            message={
              error instanceof Error ? error.message : 'Unable to load your café orders.'
            }
            onRetry={() => refetch()}
          />
        )}

        {!isLoading && !isError && orders.length === 0 && (
          <EmptyState
            title="No orders found"
            description={
              filter === 'ALL'
                ? 'You have not placed any café orders yet.'
                : `No ${filter.toLowerCase()} orders found.`
            }
          />
        )}

        {!isLoading && !isError && orders.length > 0 && (
          <div className="space-y-4">
            {orders.map((order) => (
              <Card key={order._id} className="bg-white">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#17251D]">
                        #{order.orderNumber}
                      </span>
                      <Badge variant={getBadgeVariant(order.status)}>
                        {getStatusLabel(order.status)}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-stone-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[#B89550]" />
                        {order.deliveryLocation.type}: {order.deliveryLocation.label}
                      </span>
                      <span>{formatDateTime(order.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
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
                      View Details
                    </Button>
                  </div>
                </div>

                {/* Items strip */}
                <div className="mt-4 flex flex-wrap gap-3">
                  {order.items.map((item, idx) => {
                    const img = getItemImage(item);
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-2 rounded-lg border border-stone-200 bg-[#F5F0E6]/40 px-2.5 py-1.5"
                      >
                        {img ? (
                          <img src={img} alt={item.name} className="h-8 w-8 rounded object-cover" />
                        ) : (
                          <div className="flex h-8 w-8 items-center justify-center rounded bg-[#F5F0E6] text-[#B89550]">
                            <Coffee className="h-4 w-4" />
                          </div>
                        )}
                        <div className="text-xs">
                          <p className="font-semibold text-[#17251D]">{item.name}</p>
                          <p className="text-stone-500">Qty: {item.quantity}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {(order.status === 'REJECTED' || order.status === 'CANCELLED') &&
                  order.rejectionReason && (
                    <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                      <span className="font-semibold">Reason:</span> {order.rejectionReason}
                    </div>
                  )}

                <OrderProgressTracker status={order.status} />
              </Card>
            ))}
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
              <Badge variant={getBadgeVariant(selectedOrder.status)}>
                {getStatusLabel(selectedOrder.status)}
              </Badge>
              <span className="text-xs text-stone-500">
                {formatDateTime(selectedOrder.createdAt)}
              </span>
            </div>

            <div className="rounded-lg border border-stone-200 bg-stone-50/70 p-3 text-xs text-stone-700">
              <p className="font-semibold text-[#17251D]">Delivery Location</p>
              <p className="mt-0.5">
                {selectedOrder.deliveryLocation.type} — {selectedOrder.deliveryLocation.label}
              </p>
            </div>

            {selectedOrder.rejectionReason && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <span className="font-semibold">Reason:</span> {selectedOrder.rejectionReason}
              </div>
            )}

            <ul className="divide-y divide-stone-100 border-y border-stone-100">
              {selectedOrder.items.map((item, idx) => (
                <li key={idx} className="flex items-center justify-between py-2">
                  <span>
                    {item.quantity}× {item.name}
                  </span>
                  <span className="font-medium text-[#17251D]">
                    {formatCurrency(item.lineTotal, selectedOrder.currency)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between text-base font-bold text-[#17251D]">
              <span>Total</span>
              <span>{formatCurrency(selectedOrder.totalAmount, selectedOrder.currency)}</span>
            </div>

            {selectedOrder.statusHistory && selectedOrder.statusHistory.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Status Timeline
                </p>
                <ul className="space-y-1 text-xs text-stone-600">
                  {selectedOrder.statusHistory.map((h, i) => (
                    <li key={i}>
                      <span className="font-semibold text-[#17251D]">
                        {getStatusLabel(h.status)}
                      </span>{' '}
                      · {formatDateTime(h.changedAt)}
                      {h.reason ? ` — ${h.reason}` : ''}
                    </li>
                  ))}
                </ul>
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
