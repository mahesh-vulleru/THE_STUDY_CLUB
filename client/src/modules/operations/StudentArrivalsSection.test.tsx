import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StudentArrivalsSection } from './StudentArrivalsSection';
import * as operationsApi from './operationsApi';

vi.mock('./operationsApi', () => ({
  fetchTodayOperations: vi.fn(),
  fetchUpcomingBookings: vi.fn(),
}));

const renderWithQueryClient = (ui: React.ReactElement) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
};

const baseOverview: operationsApi.TodayOperationsOverview = {
  date: '2026-12-28T00:00:00.000Z',
  lastUpdatedAt: '2026-12-28T05:30:00.000Z',
  summary: {
    todayTotalBookings: 3,
    upcomingBookings: 1,
    todayArrivals: 1,
    activeCheckIns: 1,
    availableSeats: 19,
    occupancyPercentage: 5,
    totalSeats: 20,
    occupiedSeats: 1,
    maintenanceSeats: 0,
  },
  spaces: [],
  upcomingSchedule: [],
  arrivals: {
    filter: 'ALL',
    counts: {
      totalExpected: 3,
      arrived: 1,
      pending: 1,
      noShow: 1,
    },
    items: [
      {
        id: 'arr-1',
        bookingReference: 'BK-AAA111',
        studentName: 'Aarav Mehta',
        membershipId: 'MEM-100001',
        seatNumber: 'A1',
        workspace: 'Silent Reading Hall',
        expectedArrivalTime: '2026-12-28T04:00:00.000Z',
        actualArrivalTime: '2026-12-28T04:05:00.000Z',
        arrivalStatus: 'ARRIVED',
        bookingStatus: 'CHECKED_IN',
      },
      {
        id: 'arr-2',
        bookingReference: 'BK-BBB222',
        studentName: 'Diya Kapoor',
        membershipId: null,
        seatNumber: null,
        workspace: 'Silent Reading Hall',
        expectedArrivalTime: '2026-12-28T07:00:00.000Z',
        actualArrivalTime: null,
        arrivalStatus: 'EXPECTED',
        bookingStatus: 'CONFIRMED',
      },
      {
        id: 'arr-3',
        bookingReference: 'BK-CCC333',
        studentName: 'Rohan Das',
        membershipId: 'MEM-300003',
        seatNumber: 'A3',
        workspace: 'Silent Reading Hall',
        expectedArrivalTime: '2026-12-28T02:30:00.000Z',
        actualArrivalTime: null,
        arrivalStatus: 'NO_SHOW',
        bookingStatus: 'NO_SHOW',
      },
    ],
  },
};

describe('StudentArrivalsSection', () => {
  beforeEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it('renders loading skeletons while fetching arrivals', () => {
    vi.mocked(operationsApi.fetchTodayOperations).mockImplementation(
      () => new Promise(() => {})
    );

    renderWithQueryClient(<StudentArrivalsSection />);

    expect(
      screen.getByRole('status', { name: /loading student arrivals/i })
    ).toBeTruthy();
  });

  it('renders counts, student arrival rows, and required columns', async () => {
    vi.mocked(operationsApi.fetchTodayOperations).mockResolvedValueOnce(baseOverview);

    renderWithQueryClient(<StudentArrivalsSection />);

    await waitFor(() => {
      expect(screen.getByText('Aarav Mehta')).toBeTruthy();
    });

    expect(screen.getByText('Total Expected')).toBeTruthy();
    expect(screen.getByText('Pending Arrivals')).toBeTruthy();

    expect(screen.getByText('MEM-100001')).toBeTruthy();
    expect(screen.getByText('BK-AAA111')).toBeTruthy();
    expect(screen.getByText('A1')).toBeTruthy();
    expect(screen.getByText('Diya Kapoor')).toBeTruthy();
    expect(screen.getByText('Unassigned')).toBeTruthy();
    expect(screen.getByText('Rohan Das')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /check.?in/i })).toBeNull();
  });

  it('requests backend-filtered arrivals when filter buttons are clicked', async () => {
    const arrivedOnly: operationsApi.TodayOperationsOverview = {
      ...baseOverview,
      arrivals: {
        filter: 'ARRIVED',
        counts: baseOverview.arrivals!.counts,
        items: [baseOverview.arrivals!.items[0]],
      },
    };

    const noShowOnly: operationsApi.TodayOperationsOverview = {
      ...baseOverview,
      arrivals: {
        filter: 'NO_SHOW',
        counts: baseOverview.arrivals!.counts,
        items: [baseOverview.arrivals!.items[2]],
      },
    };

    vi.mocked(operationsApi.fetchTodayOperations)
      .mockResolvedValueOnce(baseOverview)
      .mockResolvedValueOnce(arrivedOnly)
      .mockResolvedValueOnce(noShowOnly);

    renderWithQueryClient(<StudentArrivalsSection />);

    await waitFor(() => {
      expect(screen.getByText('Aarav Mehta')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /^arrived/i }));

    await waitFor(() => {
      expect(operationsApi.fetchTodayOperations).toHaveBeenCalledWith({
        arrivalStatus: 'ARRIVED',
      });
      expect(screen.getByText('Aarav Mehta')).toBeTruthy();
    });
    expect(screen.queryByText('Diya Kapoor')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /^no-show/i }));

    await waitFor(() => {
      expect(operationsApi.fetchTodayOperations).toHaveBeenCalledWith({
        arrivalStatus: 'NO_SHOW',
      });
      expect(screen.getByText('Rohan Das')).toBeTruthy();
    });
  });

  it('renders empty state when no arrivals exist', async () => {
    vi.mocked(operationsApi.fetchTodayOperations).mockResolvedValueOnce({
      ...baseOverview,
      arrivals: {
        filter: 'ALL',
        counts: { totalExpected: 0, arrived: 0, pending: 0, noShow: 0 },
        items: [],
      },
    });

    renderWithQueryClient(<StudentArrivalsSection />);

    await waitFor(() => {
      expect(screen.getByText('No student arrivals scheduled today')).toBeTruthy();
    });
  });

  it('renders error state and retries when Try Again is clicked', async () => {
    vi.mocked(operationsApi.fetchTodayOperations)
      .mockRejectedValueOnce(new Error('Arrivals fetch failed'))
      .mockResolvedValueOnce(baseOverview);

    renderWithQueryClient(<StudentArrivalsSection />);

    await waitFor(() => {
      expect(screen.getByText('Arrivals fetch failed')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getByText('Aarav Mehta')).toBeTruthy();
    });
    expect(operationsApi.fetchTodayOperations).toHaveBeenCalledTimes(2);
  });
});
