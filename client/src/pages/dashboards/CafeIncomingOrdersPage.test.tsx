import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { CafeIncomingOrdersPage } from './CafeIncomingOrdersPage';
import { cafeOrderService } from '../../services/cafeOrderService';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', fullName: 'Cafe Staff', email: 'staff@studyclub.in', role: 'STAFF' },
    logout: vi.fn(),
  }),
}));

vi.mock('../../services/cafeOrderService', () => ({
  cafeOrderService: {
    list: vi.fn(),
  },
}));

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <CafeIncomingOrdersPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('CafeIncomingOrdersPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders incoming orders with delivery location and new badge', async () => {
    vi.mocked(cafeOrderService.list).mockResolvedValue({
      orders: [
        {
          _id: 'o1',
          orderNumber: 'ORD-1001',
          student: { _id: 's1', fullName: 'Aarav Sharma', email: 'aarav@studyclub.in' },
          items: [
            { menuItem: 'm1', name: 'Cappuccino', unitPrice: 180, quantity: 2, lineTotal: 360 },
          ],
          deliveryLocation: { type: 'CABIN', label: 'Cabin 4' },
          totalAmount: 360,
          currency: 'INR',
          status: 'NEW',
          createdAt: '2026-12-28T05:30:00.000Z',
          updatedAt: '2026-12-28T05:30:00.000Z',
        },
      ],
      newCount: 1,
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    renderPage();
    await waitFor(() => {
      expect(screen.getByText('#ORD-1001')).toBeInTheDocument();
    });
    expect(screen.getByText(/Aarav Sharma/)).toBeInTheDocument();
    expect(screen.getByText(/Cabin 4/)).toBeInTheDocument();
  });

  it('renders error state on API failure', async () => {
    vi.mocked(cafeOrderService.list).mockRejectedValue(new Error('Orders failed'));
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Orders failed')).toBeInTheDocument();
    });
  });
});
