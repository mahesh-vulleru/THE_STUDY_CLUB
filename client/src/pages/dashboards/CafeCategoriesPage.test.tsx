import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { CafeCategoriesPage } from './CafeCategoriesPage';
import { cafeCategoryService } from '../../services/cafeCategoryService';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', fullName: 'Cafe Manager', email: 'cafe@studyclub.in', role: 'MANAGER' },
    logout: vi.fn(),
  }),
}));

vi.mock('../../services/cafeCategoryService', () => ({
  cafeCategoryService: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    archive: vi.fn(),
  },
}));

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <CafeCategoriesPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('CafeCategoriesPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders categories list', async () => {
    vi.mocked(cafeCategoryService.list).mockResolvedValue([
      {
        _id: 'c1',
        name: 'Specialty Coffee',
        description: 'Espresso and pour over',
        status: 'ACTIVE',
        createdAt: '2026-12-28T00:00:00.000Z',
        updatedAt: '2026-12-28T00:00:00.000Z',
      },
    ]);

    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Specialty Coffee')).toBeInTheDocument();
    });
    expect(screen.getByText('Espresso and pour over')).toBeInTheDocument();
  });

  it('renders error state on failure', async () => {
    vi.mocked(cafeCategoryService.list).mockRejectedValue(new Error('Failed to fetch'));
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Failed to fetch')).toBeInTheDocument();
    });
  });
});
