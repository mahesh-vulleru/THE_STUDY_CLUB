import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BellRing,
  Check,
  ClipboardList,
  Coffee,
  Copy,
  Eye,
  MapPin,
  RefreshCw,
  Search,
  Tags,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  XCircle,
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
  { key: 'ACCEPTED', label: 'Accepted' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'ACTIVE', label: 'Active' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'ALL', label: 'All' },
];

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'response' in err) {
    const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
    if (msg) return msg;
  }
  return err instanceof Error ? err.message : fallback;
}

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
    case 'ACCEPTED':
    case 'PREPARING':
    case 'READY':
    case 'OUT_FOR_DELIVERY':
    case 'ACTIVE':
      return 'forest';
    case 'DELIVERED':
    case 'COMPLETED':
      return 'success';
    case 'REJECTED':
    case 'CANCELLED':
      return 'danger';
  }
}

const NEXT_STAGE_MAP: Partial<
  Record<
    CafeOrderStatus,
    { label: string; next: 'PREPARING' | 'READY' | 'OUT_FOR_DELIVERY' | 'DELIVERED' }
  >
> = {
  ACCEPTED: { label: 'Start Preparing', next: 'PREPARING' },
  PREPARING: { label: 'Mark Ready', next: 'READY' },
  READY: { label: 'Out for Delivery', next: 'OUT_FOR_DELIVERY' },
  OUT_FOR_DELIVERY: { label: 'Mark Delivered', next: 'DELIVERED' },
};

const SOUND_PREF_KEY = 'tsc_cafe_sound_enabled';

function playNewOrderChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
  } catch {
    // Browser blocked autoplay or Web Audio is unavailable; fail silently.
  }
}

export const CafeIncomingOrdersPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [statusTab, setStatusTab] = useState<CafeOrderStatus | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(SOUND_PREF_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);
  const [selectedOrder, setSelectedOrder] = useState<CafeOrder | null>(null);
  const [acceptTarget, setAcceptTarget] = useState<CafeOrder | null>(null);
  const [rejectTarget, setRejectTarget] = useState<CafeOrder | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionError, setActionError] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);

  const handleCopyOrderId = async (orderNumber: string) => {
    try {
      await navigator.clipboard.writeText(orderNumber);
      setCopiedOrderId(orderNumber);
      window.setTimeout(() => {
        setCopiedOrderId((prev) => (prev === orderNumber ? null : prev));
      }, 1500);
    } catch {
      setFeedback({ type: 'error', text: 'Could not copy order ID to clipboard.' });
    }
  };

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['cafe-incoming-orders', statusTab, search],
    queryFn: () => cafeOrderService.list({ status: statusTab, search }),
    refetchInterval: 15_000,
    staleTime: 10_000,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['cafe-incoming-orders'] });
    queryClient.invalidateQueries({ queryKey: ['cafe-overview'] });
  };

  const acceptMutation = useMutation({
    mutationFn: (id: string) => cafeOrderService.accept(id),
    onSuccess: (order) => {
      setFeedback({ type: 'success', text: `Order #${order.orderNumber} accepted.` });
      setAcceptTarget(null);
      setActionError('');
      invalidate();
    },
    onError: (err) => setActionError(extractErrorMessage(err, 'Failed to accept order.')),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      cafeOrderService.reject(id, reason),
    onSuccess: (order) => {
      setFeedback({ type: 'success', text: `Order #${order.orderNumber} rejected.` });
      setRejectTarget(null);
      setRejectionReason('');
      setActionError('');
      invalidate();
    },
    onError: (err) => setActionError(extractErrorMessage(err, 'Failed to reject order.')),
  });

  const statusMutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: 'PREPARING' | 'READY' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'COMPLETED';
    }) => cafeOrderService.updateStatus(id, status),
    onSuccess: (order) => {
      setFeedback({
        type: 'success',
        text: `Order #${order.orderNumber} moved to ${order.status.replace(/_/g, ' ')}.`,
      });
      invalidate();
    },
    onError: (err) =>
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to update status.') }),
  });

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const trimmed = rejectionReason.trim();
    if (trimmed.length < 3) {
      setActionError('Please enter a rejection reason (at least 3 characters).');
      return;
    }
    setActionError('');
    rejectMutation.mutate({ id: rejectTarget._id, reason: trimmed });
  };

  const orders = data?.orders ?? [];
  const newCount = data?.newCount ?? 0;

  useEffect(() => {
    if (!data?.orders) return;
    const newOrders = data.orders.filter((o) => o.status === 'NEW');
    if (!initializedRef.current) {
      newOrders.forEach((o) => seenOrderIdsRef.current.add(o._id));
      initializedRef.current = true;
      return;
    }
    let hasUnseen = false;
    for (const order of newOrders) {
      if (!seenOrderIdsRef.current.has(order._id)) {
        seenOrderIdsRef.current.add(order._id);
        hasUnseen = true;
      }
    }
    if (hasUnseen && soundEnabled) {
      playNewOrderChime();
    }
  }, [data, soundEnabled]);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SOUND_PREF_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      if (next) playNewOrderChime();
      return next;
    });
  };

  const summary = orders.reduce(
    (acc, order) => {
      acc.total += 1;
      if (order.status === 'COMPLETED' || order.status === 'DELIVERED') {
        acc.completed += 1;
        acc.revenue += order.totalAmount || 0;
      }
      if (order.status === 'REJECTED') acc.rejected += 1;
      return acc;
    },
    { total: 0, completed: 0, rejected: 0, revenue: 0 }
  );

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
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={toggleSound}
              aria-pressed={soundEnabled}
              aria-label={soundEnabled ? 'Mute new order sound' : 'Enable new order sound'}
              className="inline-flex items-center gap-2"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-emerald-700" />
              ) : (
                <VolumeX className="h-4 w-4 text-stone-400" />
              )}
              {soundEnabled ? 'Sound On' : 'Sound Off'}
            </Button>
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
        </div>

        {feedback && (
          <div
            className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
            role="status"
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="text-xs font-semibold underline">
              Dismiss
            </button>
          </div>
        )}

        <Card className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Order status tabs">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={statusTab === tab.key}
                onClick={() => setStatusTab(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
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

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order ID or student..."
              aria-label="Search orders"
              className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-9 pr-8 text-sm text-[#292B28] focus:border-[#26382B] focus:outline-none focus:ring-2 focus:ring-[#26382B]/20"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear order search"
                title="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <XCircle className="h-4 w-4" />
              </button>
            )}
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
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">Shown Orders</p>
              <p className="mt-1 font-serif text-xl font-bold text-[#17251D]">{summary.total}</p>
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">Completed</p>
              <p className="mt-1 font-serif text-xl font-bold text-emerald-700">{summary.completed}</p>
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">Rejected</p>
              <p className="mt-1 font-serif text-xl font-bold text-red-700">{summary.rejected}</p>
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">Completed Revenue</p>
              <p className="mt-1 font-serif text-xl font-bold text-[#17251D]">{formatCurrency(summary.revenue)}</p>
            </Card>
          </div>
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
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-[#17251D]">
                          #{order.orderNumber}
                          <button
                            type="button"
                            onClick={() => handleCopyOrderId(order.orderNumber)}
                            aria-label={`Copy order ID ${order.orderNumber}`}
                            title="Copy order ID"
                            className="rounded p-0.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-[#17251D]"
                          >
                            {copiedOrderId === order.orderNumber ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </span>
                        <Badge variant={getStatusVariant(order.status)}>{order.status}</Badge>
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">
                          {(() => {
                            const count = order.items.reduce((sum, item) => sum + item.quantity, 0);
                            return `${count} ${count === 1 ? 'item' : 'items'}`;
                          })()}
                        </span>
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
                        {order.handledBy && <span>Handled by {order.handledBy.fullName}</span>}
                      </div>
                      {order.status === 'REJECTED' && order.rejectionReason && (
                        <p className="text-xs font-medium text-red-700">
                          Rejection reason: {order.rejectionReason}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 md:justify-end">
                      <span className="mr-2 font-serif text-xl font-bold text-[#17251D]">
                        {formatCurrency(order.totalAmount, order.currency)}
                      </span>
                      {isNew && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              setActionError('');
                              setAcceptTarget(order);
                            }}
                            className="inline-flex items-center gap-1 bg-emerald-700 text-white hover:bg-emerald-800"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Accept
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setActionError('');
                              setRejectionReason('');
                              setRejectTarget(order);
                            }}
                            className="inline-flex items-center gap-1 text-red-700 hover:bg-red-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </Button>
                        </>
                      )}
                      {!isNew && NEXT_STAGE_MAP[order.status] && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={statusMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({
                              id: order._id,
                              status: NEXT_STAGE_MAP[order.status]!.next,
                            })
                          }
                          className="bg-[#17251D] text-[#F5F0E6] hover:bg-[#26382B]"
                        >
                          {NEXT_STAGE_MAP[order.status]!.label}
                        </Button>
                      )}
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

      {/* Accept Confirmation Modal */}
      <Modal
        isOpen={Boolean(acceptTarget)}
        onClose={() => setAcceptTarget(null)}
        title="Accept Order"
      >
        <p className="text-sm text-stone-600">
          Confirm accepting order{' '}
          <span className="font-semibold text-[#17251D]">#{acceptTarget?.orderNumber}</span>? The
          student will be notified immediately.
        </p>
        {actionError && <p className="mt-2 text-xs font-medium text-red-600">{actionError}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setAcceptTarget(null)}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={acceptMutation.isPending}
            onClick={() => acceptTarget && acceptMutation.mutate(acceptTarget._id)}
            className="bg-emerald-700 text-white hover:bg-emerald-800"
          >
            {acceptMutation.isPending ? 'Accepting...' : 'Confirm Accept'}
          </Button>
        </div>
      </Modal>

      {/* Reject Confirmation Modal */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Order"
      >
        <form onSubmit={handleConfirmReject} className="space-y-4">
          <p className="text-sm text-stone-600">
            Provide a reason for rejecting order{' '}
            <span className="font-semibold text-[#17251D]">#{rejectTarget?.orderNumber}</span>.
          </p>
          <textarea
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            rows={3}
            maxLength={300}
            required
            placeholder="e.g. Out of espresso beans, kitchen closing soon..."
            className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-[#292B28] focus:border-[#26382B] focus:outline-none focus:ring-2 focus:ring-[#26382B]/20"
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
              className="bg-red-700 text-white hover:bg-red-800"
            >
              {rejectMutation.isPending ? 'Rejecting...' : 'Confirm Reject'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Order Details Modal */}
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

            {selectedOrder.status === 'REJECTED' && selectedOrder.rejectionReason && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <span className="font-semibold">Rejection Reason:</span>{' '}
                {selectedOrder.rejectionReason}
              </div>
            )}

            <div className="rounded-lg border border-stone-200 bg-stone-50/70 p-3 text-xs text-stone-700">
              <p className="font-semibold text-[#17251D]">Delivery Location</p>
              <p className="mt-0.5">
                {selectedOrder.deliveryLocation.type} — {selectedOrder.deliveryLocation.label}
              </p>
              <p className="mt-1 text-stone-500">
                Placed: {formatDateTime(selectedOrder.createdAt)}
              </p>
              {selectedOrder.handledBy && (
                <p className="mt-1 text-stone-500">
                  Handled by: {selectedOrder.handledBy.fullName}
                </p>
              )}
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

            {selectedOrder.statusHistory && selectedOrder.statusHistory.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Status History
                </p>
                <ul className="space-y-1 text-xs text-stone-600">
                  {selectedOrder.statusHistory.map((h, i) => (
                    <li key={i}>
                      <span className="font-semibold text-[#17251D]">{h.status}</span> ·{' '}
                      {formatDateTime(h.changedAt)}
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
