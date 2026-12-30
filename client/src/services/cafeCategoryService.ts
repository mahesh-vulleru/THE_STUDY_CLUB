import apiClient from './api';

export type CafeCategoryStatus = 'ACTIVE' | 'ARCHIVED';

export interface CafeCategory {
  _id: string;
  name: string;
  description: string;
  status: CafeCategoryStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCategoryPayload {
  name: string;
  description?: string;
}

export interface UpdateCategoryPayload {
  name?: string;
  description?: string;
  status?: CafeCategoryStatus;
}

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export const cafeCategoryService = {
  async list(params: { search?: string; status?: 'ACTIVE' | 'ARCHIVED' | 'ALL' } = {}): Promise<CafeCategory[]> {
    const query: Record<string, string> = {};
    if (params.search?.trim()) query.search = params.search.trim();
    if (params.status) query.status = params.status;

    const res = await apiClient.get<ApiEnvelope<{ categories: CafeCategory[] }>>(
      '/cafe/categories',
      { params: query }
    );
    return res.data.data.categories;
  },

  async create(payload: CreateCategoryPayload): Promise<CafeCategory> {
    const res = await apiClient.post<ApiEnvelope<{ category: CafeCategory }>>(
      '/cafe/categories',
      payload
    );
    return res.data.data.category;
  },

  async update(id: string, payload: UpdateCategoryPayload): Promise<CafeCategory> {
    const res = await apiClient.patch<ApiEnvelope<{ category: CafeCategory }>>(
      `/cafe/categories/${id}`,
      payload
    );
    return res.data.data.category;
  },

  async archive(id: string): Promise<CafeCategory> {
    const res = await apiClient.patch<ApiEnvelope<{ category: CafeCategory }>>(
      `/cafe/categories/${id}/archive`
    );
    return res.data.data.category;
  },
};
