import apiClient from './api';

export type CafeMenuItemStatus = 'ACTIVE' | 'INACTIVE';
export type CafeItemAvailability = 'AVAILABLE' | 'UNAVAILABLE' | 'SOLD_OUT';
export type CafeMenuSort = 'name_asc' | 'price_asc' | 'price_desc' | 'newest';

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
  availabilityStatus?: CafeItemAvailability;
  createdAt: string;
  updatedAt: string;
}

export interface ListMenuItemsParams {
  search?: string;
  category?: string;
  status?: 'ACTIVE' | 'INACTIVE' | 'ALL';
  availability?: 'AVAILABLE' | 'UNAVAILABLE' | 'SOLD_OUT' | 'ALL';
  minPrice?: string | number;
  maxPrice?: string | number;
  sort?: CafeMenuSort;
  page?: number;
  limit?: number;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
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
  meta?: PaginationMeta;
}

function buildQuery(params: ListMenuItemsParams): Record<string, string | number> {
  const query: Record<string, string | number> = {};
  if (params.search?.trim()) query.search = params.search.trim();
  if (params.category) query.category = params.category;
  if (params.status) query.status = params.status;
  if (params.availability && params.availability !== 'ALL') query.availability = params.availability;
  if (params.minPrice !== undefined && params.minPrice !== '') query.minPrice = params.minPrice;
  if (params.maxPrice !== undefined && params.maxPrice !== '') query.maxPrice = params.maxPrice;
  if (params.sort) query.sort = params.sort;
  if (params.page) query.page = params.page;
  if (params.limit) query.limit = params.limit;
  return query;
}

export const cafeMenuItemService = {
  async list(params: ListMenuItemsParams = {}): Promise<CafeMenuItem[]> {
    const res = await apiClient.get<ApiEnvelope<{ items: CafeMenuItem[] }>>(
      '/cafe/items',
      { params: buildQuery(params) }
    );
    return res.data.data.items;
  },

  async listWithMeta(params: ListMenuItemsParams = {}): Promise<{ items: CafeMenuItem[]; meta: PaginationMeta }> {
    const res = await apiClient.get<ApiEnvelope<{ items: CafeMenuItem[] }>>(
      '/cafe/items',
      { params: buildQuery(params) }
    );
    const items = res.data.data.items;
    return {
      items,
      meta: res.data.meta ?? {
        total: items.length,
        page: params.page ?? 1,
        limit: params.limit ?? 24,
        totalPages: 1,
      },
    };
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

  async searchImages(query: string): Promise<{
    provider: 'unsplash' | 'pexels' | null;
    configured: boolean;
    results: Array<{
      id: string;
      url: string;
      thumbUrl: string;
      alt: string;
      provider: 'unsplash' | 'pexels';
      attribution: string;
    }>;
    message: string;
  }> {
    const res = await apiClient.get<
      ApiEnvelope<{
        provider: 'unsplash' | 'pexels' | null;
        configured: boolean;
        results: Array<{
          id: string;
          url: string;
          thumbUrl: string;
          alt: string;
          provider: 'unsplash' | 'pexels';
          attribution: string;
        }>;
      }>
    >('/cafe/items/image-search', { params: { q: query } });
    return {
      ...res.data.data,
      message: res.data.message,
    };
  },
};
