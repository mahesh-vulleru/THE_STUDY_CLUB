import apiClient from './api';

export type StudentOrderFilter = 'ALL' | 'ACTIVE' | 'COMPLETED' | 'REJECTED' | 'CANCELLED';

export interface StudentOrderItem {
  menuItem?: { _id: string; name: string; imageUrl?: string } | string;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface StudentOrderStatusEntry {
  status: string;
  reason?: string;
  changedAt: string;
}

export interface StudentOrder {
  _id: string;
  orderNumber: string;
  items: StudentOrderItem[];
  deliveryLocation: {
    type: 'TABLE' | 'CABIN' | 'PICKUP';
    label: string;
  };
  totalAmount: number;
  currency: string;
  status: string;
  rejectionReason?: string;
  statusHistory?: StudentOrderStatusEntry[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export const studentOrderService = {
  async getMyOrders(filter: StudentOrderFilter = 'ALL'): Promise<StudentOrder[]> {
    const res = await apiClient.get<ApiEnvelope<{ orders: StudentOrder[] }>>(
      '/student/orders/my',
      { params: filter !== 'ALL' ? { filter } : undefined }
    );
    return res.data.data.orders;
  },

  async getMyOrderById(id: string): Promise<StudentOrder> {
    const res = await apiClient.get<ApiEnvelope<{ order: StudentOrder }>>(
      `/student/orders/${id}`
    );
    return res.data.data.order;
  },
};
