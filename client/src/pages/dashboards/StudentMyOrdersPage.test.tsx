import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { StudentMyOrdersPage } from './StudentMyOrdersPage';
import { studentOrderService } from '../../services/studentOrderService';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 's1', fullName: 'Aarav', email: 'aarav@studyclub.in', role: 'STUDENT' },
    logout: vi.fn(),
  }),
}));

vi.mock('../../services/studentOrderService', () => ({
  studentOrderService: {
    getMyOrders: vi.fn(),
    getMyOrderById: vi.fn(),
  },
}));

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <StudentMyOrdersPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('StudentMyOrdersPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders student orders with progress tracker', async () => {
    vi.mocked(studentOrderService.getMyOrders).mockResolvedValue([
      {
        _id: 'o1',
        orderNumber: 'ORD-2001',
        items: [{ name: 'Cold Brew', unitPrice: 160, quantity: 1, lineTotal: 160 }],
        deliveryLocation: { type: 'TABLE', label: 'Table 7' },
        totalAmount: 160,
        currency: 'INR',
        status: 'ACCEPTED',
        createdAt: '2026-12-28T06:00:00.000Z',
        updatedAt: '2026-12-28T06:01:00.000Z',
      },
    ]);

    renderPage();
    await waitFor(() => {
      expect(screen.getByText('#ORD-2001')).toBeInTheDocument();
    });
    expect(screen.getByText('Cold Brew')).toBeInTheDocument();
    expect(screen.getByText(/Table 7/)).toBeInTheDocument();
  });

  it('renders error state when API fails', async () => {
    vi.mocked(studentOrderService.getMyOrders).mockRejectedValue(new Error('Load error'));
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Load error')).toBeInTheDocument();
    });
  });
});
