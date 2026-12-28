import apiClient from './api';

export interface CafeOverviewKpis {
  todayTotalSales: number;
  todayTotalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  averageOrderValue: number;
  lowStockItemsCount: number;
  lowStockSupported: boolean;
}

export interface CafeSalesPoint {
  date: string;
  sales: number;
  orders: number;
}

export interface CafeRecentOrder {
  id: string;
  reference: string;
  customerName: string;
  amount: number;
  currency: string;
  status: string;
  method: string;
  createdAt: string;
}

export interface CafePopularItem {
  name: string;
  quantitySold: number;
  salesAmount: number;
}

export interface CafeLowStockAlert {
  id: string;
  itemName: string;
  currentStock: number;
  threshold: number;
  status: 'LOW' | 'CRITICAL';
}

export interface CafeActivityItem {
  id: string;
  action: string;
  resource: string;
  actorName: string;
  createdAt: string;
}

export interface CafeOverviewData {
  range: {
    from: string;
    to: string;
  };
  kpis: CafeOverviewKpis;
  salesTrend: CafeSalesPoint[];
  recentOrders: CafeRecentOrder[];
  popularItems: CafePopularItem[];
  lowStockAlerts: CafeLowStockAlert[];
  recentActivity: CafeActivityItem[];
  dependencies: {
    inventoryModelAvailable: boolean;
    menuItemsModelAvailable: boolean;
    cafeOrderModelAvailable: boolean;
    notes: string[];
  };
}

export interface CafeOverviewParams {
  from?: string;
  to?: string;
}

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export const cafeService = {
  async getOverview(params: CafeOverviewParams = {}): Promise<CafeOverviewData> {
    const query: Record<string, string> = {};
    if (params.from) query.from = params.from;
    if (params.to) query.to = params.to;

    const response = await apiClient.get<ApiEnvelope<CafeOverviewData>>('/cafe/overview', {
      params: query,
    });
    return response.data.data;
  },
};
