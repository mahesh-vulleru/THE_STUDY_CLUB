import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { CafeOverviewDashboard } from './CafeOverviewDashboard';
import { cafeService } from '../../services/cafeService';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', fullName: 'Cafe Manager', email: 'cafe@studyclub.in', role: 'MANAGER' },
    logout: vi.fn(),
  }),
}));

vi.mock('../../services/cafeService', () => ({
  cafeService: {
    getOverview: vi.fn(),
  },
}));

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <CafeOverviewDashboard />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('CafeOverviewDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loaded KPIs and recent orders', async () => {
    vi.mocked(cafeService.getOverview).mockResolvedValue({
      range: { from: '2026-12-22', to: '2026-12-28' },
      kpis: {
        todayTotalSales: 400,
        todayTotalOrders: 3,
        pendingOrders: 1,
        completedOrders: 2,
        averageOrderValue: 200,
        lowStockItemsCount: 0,
        lowStockSupported: false,
      },
      salesTrend: [{ date: '2026-12-28', sales: 400, orders: 3 }],
      recentOrders: [
        {
          id: 'ord-1',
          reference: 'TXN-001',
          customerName: 'Aarav Sharma',
          amount: 250,
          currency: 'INR',
          status: 'PAID',
          method: 'UPI',
          createdAt: '2026-12-28T05:00:00.000Z',
        },
      ],
      popularItems: [],
      lowStockAlerts: [],
      recentActivity: [],
      dependencies: {
        inventoryModelAvailable: false,
        menuItemsModelAvailable: false,
        cafeOrderModelAvailable: false,
        notes: [],
      },
    });

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText('Aarav Sharma')).toBeInTheDocument();
    });
    expect(screen.getByText('TXN-001')).toBeInTheDocument();
    expect(screen.getByText("Today's Total Sales")).toBeInTheDocument();
    expect(screen.getByText('Pending Orders')).toBeInTheDocument();
  });

  it('renders error state when API fails', async () => {
    vi.mocked(cafeService.getOverview).mockRejectedValue(new Error('Network error'));

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument();
  });
});
