import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { OccupancySummarySection } from './OccupancySummarySection';
import * as operationsApi from './operationsApi';

vi.mock('./operationsApi', () => ({
  fetchTodayOperations: vi.fn(),
  fetchUpcomingBookings: vi.fn(),
  fetchOperationsOccupancy: vi.fn(),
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

const sampleOccupancy: operationsApi.OperationsOccupancyData = {
  lastUpdatedAt: '2026-12-28T05:45:00.000Z',
  overall: {
    totalSeats: 40,
    occupiedSeats: 16,
    availableSeats: 20,
    blockedSeats: 4,
    reservedSeats: 0,
    operationalSeats: 36,
    activeCheckIns: 14,
    activeBookings: 16,
    occupancyPercentage: 44,
  },
  workspaces: [
    {
      id: 'ws-1',
      name: 'Silent Reading Hall',
      category: 'READING_LIBRARY',
      floor: '1st Floor',
      capacity: 25,
      totalSeats: 25,
      occupiedSeats: 10,
      availableSeats: 13,
      blockedSeats: 2,
      reservedSeats: 0,
      activeCheckIns: 9,
      activeBookings: 10,
      occupancyPercentage: 43,
    },
    {
      id: 'ws-2',
      name: 'Open Coworking Commons',
      category: 'COWORKING_DESK',
      floor: 'Ground Floor',
      capacity: 15,
      totalSeats: 15,
      occupiedSeats: 6,
      availableSeats: 7,
      blockedSeats: 2,
      reservedSeats: 0,
      activeCheckIns: 5,
      activeBookings: 6,
      occupancyPercentage: 46,
    },
  ],
};

describe('OccupancySummarySection', () => {
  beforeEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it('renders loading skeletons while fetching occupancy', () => {
    vi.mocked(operationsApi.fetchOperationsOccupancy).mockImplementation(
      () => new Promise(() => {})
    );

    renderWithQueryClient(<OccupancySummarySection />);

    expect(
      screen.getByRole('status', { name: /loading occupancy summary/i })
    ).toBeTruthy();
  });

  it('renders seat counts, progress bar, and workspace-wise occupancy without seat-blocking controls', async () => {
    vi.mocked(operationsApi.fetchOperationsOccupancy).mockResolvedValueOnce(sampleOccupancy);

    renderWithQueryClient(<OccupancySummarySection />);

    await waitFor(() => {
      expect(screen.getByText('44%')).toBeTruthy();
    });

    expect(screen.getByText('Total Seats')).toBeTruthy();
    expect(screen.getByText('40')).toBeTruthy();
    expect(screen.getByText('Occupied Seats')).toBeTruthy();
    expect(screen.getByText('16')).toBeTruthy();
    expect(screen.getByText('Available Seats')).toBeTruthy();
    expect(screen.getByText('20')).toBeTruthy();
    expect(screen.getByText('Blocked Seats')).toBeTruthy();
    expect(screen.getByText('4')).toBeTruthy();

    const overallProgress = screen.getByRole('progressbar', {
      name: /overall occupancy percentage/i,
    });
    expect(overallProgress.getAttribute('aria-valuenow')).toBe('44');

    expect(screen.getByText('Silent Reading Hall')).toBeTruthy();
    expect(screen.getByText('Open Coworking Commons')).toBeTruthy();
    expect(screen.getByText('Total: 25')).toBeTruthy();
    expect(screen.getAllByText('Blocked: 2')).toHaveLength(2);

    expect(screen.queryByRole('button', { name: /block seat/i })).toBeNull();
  });

  it('renders empty state when no seats or workspaces are configured', async () => {
    vi.mocked(operationsApi.fetchOperationsOccupancy).mockResolvedValueOnce({
      lastUpdatedAt: '2026-12-28T05:45:00.000Z',
      overall: {
        totalSeats: 0,
        occupiedSeats: 0,
        availableSeats: 0,
        blockedSeats: 0,
        reservedSeats: 0,
        operationalSeats: 0,
        activeCheckIns: 0,
        activeBookings: 0,
        occupancyPercentage: 0,
      },
      workspaces: [],
    });

    renderWithQueryClient(<OccupancySummarySection />);

    await waitFor(() => {
      expect(screen.getByText('No seat occupancy data yet')).toBeTruthy();
    });
  });

  it('renders error state and retries when Try Again is clicked', async () => {
    vi.mocked(operationsApi.fetchOperationsOccupancy)
      .mockRejectedValueOnce(new Error('Occupancy service down'))
      .mockResolvedValueOnce(sampleOccupancy);

    renderWithQueryClient(<OccupancySummarySection />);

    await waitFor(() => {
      expect(screen.getByText('Occupancy service down')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getByText('44%')).toBeTruthy();
    });
    expect(operationsApi.fetchOperationsOccupancy).toHaveBeenCalledTimes(2);
  });

  it('refreshes occupancy metrics when Refresh is clicked', async () => {
    const refreshedOccupancy: operationsApi.OperationsOccupancyData = {
      ...sampleOccupancy,
      overall: {
        ...sampleOccupancy.overall,
        occupiedSeats: 27,
        availableSeats: 9,
        occupancyPercentage: 75,
      },
    };

    vi.mocked(operationsApi.fetchOperationsOccupancy)
      .mockResolvedValueOnce(sampleOccupancy)
      .mockResolvedValueOnce(refreshedOccupancy);

    renderWithQueryClient(<OccupancySummarySection />);

    await waitFor(() => {
      expect(screen.getByText('44%')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /refresh/i }));

    await waitFor(() => {
      expect(screen.getByText('75%')).toBeTruthy();
    });
    expect(operationsApi.fetchOperationsOccupancy).toHaveBeenCalledTimes(2);
  });
});
