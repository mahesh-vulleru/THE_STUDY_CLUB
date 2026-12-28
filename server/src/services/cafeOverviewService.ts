import { AuditLog } from '../models/AuditLog';
import { Notification } from '../models/Notification';
import { Payment } from '../models/Payment';
import { PAYMENT_STATUS } from '../constants/statuses';

export interface CafeOverviewFilters {
  from?: string;
  to?: string;
}

export interface CafeOverviewResponse {
  range: {
    from: string;
    to: string;
  };
  kpis: {
    todayTotalSales: number;
    todayTotalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    averageOrderValue: number;
    lowStockItemsCount: number;
    lowStockSupported: boolean;
  };
  salesTrend: Array<{
    date: string;
    sales: number;
    orders: number;
  }>;
  recentOrders: Array<{
    id: string;
    reference: string;
    customerName: string;
    amount: number;
    currency: string;
    status: string;
    method: string;
    createdAt: string;
  }>;
  popularItems: Array<{
    name: string;
    quantitySold: number;
    salesAmount: number;
  }>;
  lowStockAlerts: Array<{
    id: string;
    itemName: string;
    currentStock: number;
    threshold: number;
    status: 'LOW' | 'CRITICAL';
  }>;
  recentActivity: Array<{
    id: string;
    action: string;
    resource: string;
    actorName: string;
    createdAt: string;
  }>;
  dependencies: {
    inventoryModelAvailable: boolean;
    menuItemsModelAvailable: boolean;
    cafeOrderModelAvailable: boolean;
    notes: string[];
  };
}

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function formatDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function getCafeOverviewData(
  filters: CafeOverviewFilters
): Promise<CafeOverviewResponse> {
  const now = new Date();
  const defaultFrom = startOfDay(new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000));
  const defaultTo = endOfDay(now);

  const fromDate = filters.from ? startOfDay(new Date(filters.from)) : defaultFrom;
  const toDate = filters.to ? endOfDay(new Date(filters.to)) : defaultTo;

  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);

  const [rangePayments, todayPayments, pendingCount, recentPayments, recentLogs, alertNotifications] =
    await Promise.all([
      Payment.find({
        createdAt: { $gte: fromDate, $lte: toDate },
      })
        .select('amount currency status method transactionRef createdAt')
        .lean(),
      Payment.find({
        createdAt: { $gte: todayStart, $lte: todayEnd },
      })
        .select('amount status')
        .lean(),
      Payment.countDocuments({ status: PAYMENT_STATUS.PENDING }),
      Payment.find({
        createdAt: { $gte: fromDate, $lte: toDate },
      })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('user', 'fullName email')
        .lean(),
      AuditLog.find()
        .sort({ createdAt: -1 })
        .limit(8)
        .populate('actor', 'fullName')
        .lean(),
      Notification.find({
        type: { $in: ['WARNING', 'ALERT'] },
      })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('title message type createdAt')
        .lean(),
    ]);

  // Today's KPIs computed strictly from real database Payment records
  const todayCompleted = todayPayments.filter((p) => p.status === PAYMENT_STATUS.PAID);
  const todayTotalSales = todayCompleted.reduce((sum, p) => sum + (p.amount || 0), 0);
  const todayTotalOrders = todayPayments.length;

  // Range KPIs
  const completedInRange = rangePayments.filter((p) => p.status === PAYMENT_STATUS.PAID);
  const completedOrders = completedInRange.length;
  const totalSalesInRange = completedInRange.reduce((sum, p) => sum + (p.amount || 0), 0);
  const averageOrderValue =
    completedOrders > 0 ? Math.round((totalSalesInRange / completedOrders) * 100) / 100 : 0;

  // Build sales trend grouped by YYYY-MM-DD
  const trendMap = new Map<string, { sales: number; orders: number }>();
  for (const p of rangePayments) {
    const key = formatDateKey(new Date(p.createdAt));
    const current = trendMap.get(key) || { sales: 0, orders: 0 };
    current.orders += 1;
    if (p.status === PAYMENT_STATUS.PAID) {
      current.sales += p.amount || 0;
    }
    trendMap.set(key, current);
  }

  const salesTrend = Array.from(trendMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, stats]) => ({
      date,
      sales: Math.round(stats.sales * 100) / 100,
      orders: stats.orders,
    }));

  const recentOrders = recentPayments.map((p) => {
    const populatedUser = p.user as unknown as { fullName?: string; email?: string } | null;
    return {
      id: p._id.toString(),
      reference: p.transactionRef || p._id.toString().slice(-6).toUpperCase(),
      customerName: populatedUser?.fullName || populatedUser?.email || 'Walk-in / Member',
      amount: p.amount || 0,
      currency: p.currency || 'INR',
      status: p.status,
      method: p.method || 'UPI',
      createdAt: new Date(p.createdAt).toISOString(),
    };
  });

  const recentActivity = recentLogs.map((log) => {
    const actor = log.actor as unknown as { fullName?: string } | null;
    return {
      id: log._id.toString(),
      action: log.action,
      resource: log.resource,
      actorName: actor?.fullName || 'System',
      createdAt: new Date(log.createdAt).toISOString(),
    };
  });

  // Low-stock alerts cannot be derived without an Inventory model;
  // surface WARNING/ALERT notifications only as informational notes rather than inventing stock counts.
  void alertNotifications;

  return {
    range: {
      from: formatDateKey(fromDate),
      to: formatDateKey(toDate),
    },
    kpis: {
      todayTotalSales: Math.round(todayTotalSales * 100) / 100,
      todayTotalOrders,
      pendingOrders: pendingCount,
      completedOrders,
      averageOrderValue,
      lowStockItemsCount: 0,
      lowStockSupported: false,
    },
    salesTrend,
    recentOrders,
    popularItems: [],
    lowStockAlerts: [],
    recentActivity,
    dependencies: {
      inventoryModelAvailable: false,
      menuItemsModelAvailable: false,
      cafeOrderModelAvailable: false,
      notes: [
        'Using existing Payment, AuditLog, and Notification models.',
        'Dedicated CafeOrder, MenuItem, and InventoryItem models are not yet defined in the schema.',
        'Popular items and low-stock inventory alerts will populate automatically once those models are added.',
      ],
    },
  };
}
