import apiClient from './api';

export interface CafeInventoryItem {
  _id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  minStock: number;
  supplierName: string;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt: string;
}

export interface CafeInventorySummary {
  totalItems: number;
  inStockCount: number;
  lowStockCount: number;
}

export interface CafeInventoryTransaction {
  _id: string;
  type: 'IN' | 'OUT';
  quantity: number;
  previousQuantity: number;
  newQuantity: number;
  reason: string;
  performedBy?: { fullName: string; role: string } | null;
  createdAt: string;
}

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: { total: number; page: number; limit: number; totalPages: number };
}

export const cafeInventoryService = {
  async list(params: {
    search?: string;
    lowStock?: boolean;
    status?: 'ACTIVE' | 'INACTIVE' | 'ALL';
    page?: number;
  } = {}) {
    const query: Record<string, string | number> = {};
    if (params.search?.trim()) query.search = params.search.trim();
    if (params.lowStock) query.lowStock = 'true';
    if (params.status) query.status = params.status;
    if (params.page) query.page = params.page;

    const res = await apiClient.get<
      ApiEnvelope<{ items: CafeInventoryItem[]; summary: CafeInventorySummary }>
    >('/cafe/inventory', { params: query });
    return {
      items: res.data.data.items,
      summary: res.data.data.summary,
      meta: res.data.meta ?? { total: res.data.data.items.length, page: 1, limit: 20, totalPages: 1 },
    };
  },

  async create(payload: {
    name: string;
    category: string;
    quantity: number;
    unit: string;
    minStock: number;
    supplierName?: string;
  }) {
    const res = await apiClient.post<ApiEnvelope<{ item: CafeInventoryItem }>>(
      '/cafe/inventory',
      payload
    );
    return res.data.data.item;
  },

  async update(id: string, payload: Partial<CafeInventoryItem>) {
    const res = await apiClient.patch<ApiEnvelope<{ item: CafeInventoryItem }>>(
      `/cafe/inventory/${id}`,
      payload
    );
    return res.data.data.item;
  },

  async deactivate(id: string) {
    const res = await apiClient.delete<ApiEnvelope<{ item: CafeInventoryItem }>>(
      `/cafe/inventory/${id}`
    );
    return res.data.data.item;
  },

  async adjustStock(id: string, payload: { type: 'IN' | 'OUT'; quantity: number; reason: string }) {
    const res = await apiClient.post<
      ApiEnvelope<{ item: CafeInventoryItem; isLowStock: boolean }>
    >(`/cafe/inventory/${id}/adjust`, payload);
    return res.data.data;
  },

  async getTransactions(id: string) {
    const res = await apiClient.get<ApiEnvelope<{ transactions: CafeInventoryTransaction[] }>>(
      `/cafe/inventory/${id}/transactions`
    );
    return res.data.data.transactions;
  },
};
