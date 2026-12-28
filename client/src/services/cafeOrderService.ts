import apiClient from './api';

export type CafeOrderStatus =
  | 'NEW'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'PREPARING'
  | 'READY'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'CANCELLED';

export interface CafeOrderItem {
  menuItem: string;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface CafeOrderStatusHistoryEntry {
  status: CafeOrderStatus;
  changedBy?: string;
  reason?: string;
  changedAt: string;
}

export interface CafeOrder {
  _id: string;
  orderNumber: string;
  student: { _id: string; fullName: string; email: string } | null;
  handledBy?: { _id: string; fullName: string; role: string } | null;
  items: CafeOrderItem[];
  deliveryLocation: {
    type: 'TABLE' | 'CABIN' | 'PICKUP';
    label: string;
  };
  totalAmount: number;
  currency: string;
  status: CafeOrderStatus;
  rejectionReason?: string;
  statusHistory?: CafeOrderStatusHistoryEntry[];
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

  async accept(id: string): Promise<CafeOrder> {
    const res = await apiClient.patch<ApiEnvelope<{ order: CafeOrder }>>(
      `/cafe/orders/${id}/accept`
    );
    return res.data.data.order;
  },

  async reject(id: string, reason: string): Promise<CafeOrder> {
    const res = await apiClient.patch<ApiEnvelope<{ order: CafeOrder }>>(
      `/cafe/orders/${id}/reject`,
      { reason }
    );
    return res.data.data.order;
  },

  async updateStatus(
    id: string,
    status: 'PREPARING' | 'READY' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'COMPLETED'
  ): Promise<CafeOrder> {
    const res = await apiClient.patch<ApiEnvelope<{ order: CafeOrder }>>(
      `/cafe/orders/${id}/status`,
      { status }
    );
    return res.data.data.order;
  },
};
