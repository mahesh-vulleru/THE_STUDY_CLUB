import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { CafeMenuItemsPage } from './CafeMenuItemsPage';
import { cafeCategoryService } from '../../services/cafeCategoryService';
import { cafeMenuItemService } from '../../services/cafeMenuItemService';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', fullName: 'Cafe Manager', email: 'cafe@studyclub.in', role: 'MANAGER' },
    logout: vi.fn(),
  }),
}));

vi.mock('../../services/cafeCategoryService', () => ({
  cafeCategoryService: { list: vi.fn() },
}));

vi.mock('../../services/cafeMenuItemService', () => ({
  cafeMenuItemService: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <CafeMenuItemsPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('CafeMenuItemsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(cafeCategoryService.list).mockResolvedValue([
      {
        _id: 'cat1',
        name: 'Coffee',
        description: '',
        status: 'ACTIVE',
        createdAt: '2026-12-28T00:00:00.000Z',
        updatedAt: '2026-12-28T00:00:00.000Z',
      },
    ]);
  });

  it('renders menu items list', async () => {
    vi.mocked(cafeMenuItemService.list).mockResolvedValue([
      {
        _id: 'item1',
        name: 'Flat White',
        category: { _id: 'cat1', name: 'Coffee', status: 'ACTIVE' },
        description: 'Velvety microfoam espresso',
        price: 190,
        preparationTimeMinutes: 4,
        status: 'ACTIVE',
        createdAt: '2026-12-28T00:00:00.000Z',
        updatedAt: '2026-12-28T00:00:00.000Z',
      },
    ]);

    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Flat White')).toBeInTheDocument();
    });
    expect(screen.getByText('Velvety microfoam espresso')).toBeInTheDocument();
    expect(screen.getByText('4 min')).toBeInTheDocument();
  });

  it('renders error state on API failure', async () => {
    vi.mocked(cafeMenuItemService.list).mockRejectedValue(new Error('API failed'));
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('API failed')).toBeInTheDocument();
    });
  });
});
