import apiClient from './api';

export type CafeMenuItemStatus = 'ACTIVE' | 'INACTIVE';

export interface CafeMenuItemCategoryRef {
  _id: string;
  name: string;
  status: string;
}

export interface CafeMenuItem {
  _id: string;
  name: string;
  category: CafeMenuItemCategoryRef | string;
  description: string;
  price: number;
  imageUrl?: string;
  preparationTimeMinutes: number;
  status: CafeMenuItemStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SaveMenuItemPayload {
  name: string;
  category: string;
  description?: string;
  price: number;
  imageUrl?: string;
  preparationTimeMinutes: number;
}

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export const cafeMenuItemService = {
  async list(params: { search?: string; category?: string; status?: 'ACTIVE' | 'INACTIVE' | 'ALL' } = {}): Promise<CafeMenuItem[]> {
    const query: Record<string, string> = {};
    if (params.search?.trim()) query.search = params.search.trim();
    if (params.category) query.category = params.category;
    if (params.status) query.status = params.status;

    const res = await apiClient.get<ApiEnvelope<{ items: CafeMenuItem[] }>>(
      '/cafe/items',
      { params: query }
    );
    return res.data.data.items;
  },

  async create(payload: SaveMenuItemPayload): Promise<CafeMenuItem> {
    const res = await apiClient.post<ApiEnvelope<{ item: CafeMenuItem }>>(
      '/cafe/items',
      payload
    );
    return res.data.data.item;
  },

  async update(id: string, payload: Partial<SaveMenuItemPayload> & { status?: CafeMenuItemStatus }): Promise<CafeMenuItem> {
    const res = await apiClient.patch<ApiEnvelope<{ item: CafeMenuItem }>>(
      `/cafe/items/${id}`,
      payload
    );
    return res.data.data.item;
  },

  async remove(id: string): Promise<{ deactivated: boolean }> {
    const res = await apiClient.delete<ApiEnvelope<{ deactivated: boolean }>>(
      `/cafe/items/${id}`
    );
    return { deactivated: Boolean(res.data.data?.deactivated) };
  },
};
