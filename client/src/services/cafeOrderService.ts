import apiClient from './api';

export type CafeOrderStatus = 'NEW' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export interface CafeOrderItem {
  menuItem: string;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface CafeOrder {
  _id: string;
  orderNumber: string;
  student: { _id: string; fullName: string; email: string } | null;
  items: CafeOrderItem[];
  deliveryLocation: {
    type: 'TABLE' | 'CABIN' | 'PICKUP';
    label: string;
  };
  totalAmount: number;
  currency: string;
  status: CafeOrderStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CafeOrdersMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: CafeOrdersMeta;
}

export const cafeOrderService = {
  async list(params: {
    status?: CafeOrderStatus | 'ALL';
    search?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<{ orders: CafeOrder[]; newCount: number; meta: CafeOrdersMeta }> {
    const query: Record<string, string | number> = {};
    if (params.status && params.status !== 'ALL') query.status = params.status;
    if (params.search?.trim()) query.search = params.search.trim();
    if (params.page) query.page = params.page;
    if (params.limit) query.limit = params.limit;

    const res = await apiClient.get<ApiEnvelope<{ orders: CafeOrder[]; newCount: number }>>(
      '/cafe/orders',
      { params: query }
    );

    const orders = res.data.data.orders;
    return {
      orders,
      newCount: res.data.data.newCount ?? 0,
      meta: res.data.meta ?? { total: orders.length, page: 1, limit: 20, totalPages: 1 },
    };
  },
};
