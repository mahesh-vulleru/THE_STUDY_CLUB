import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StaffOperationsOverview } from './StaffOperationsOverview';
import * as operationsApi from './operationsApi';

vi.mock('./operationsApi', () => ({
  fetchTodayOperations: vi.fn(),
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

const samplePayload: operationsApi.TodayOperationsOverview = {
  date: '2026-12-28T00:00:00.000Z',
  lastUpdatedAt: '2026-12-28T05:30:00.000Z',
  summary: {
    todayTotalBookings: 18,
    upcomingBookings: 7,
    todayArrivals: 11,
    activeCheckIns: 6,
    availableSeats: 24,
    occupancyPercentage: 40,
    totalSeats: 40,
    occupiedSeats: 16,
    maintenanceSeats: 0,
  },
  spaces: [
    {
      id: 'space-1',
      name: 'Silent Reading Hall',
      category: 'READING_LIBRARY',
      floor: '1st Floor',
      capacity: 40,
      totalSeats: 40,
      availableSeats: 24,
      occupiedSeats: 16,
      maintenanceSeats: 0,
      occupancyPercentage: 40,
    },
  ],
  upcomingSchedule: [
    {
      id: 'booking-1',
      memberName: 'Ananya Rao',
      spaceName: 'Silent Reading Hall',
      seatCode: 'B12',
      startTime: '2026-12-28T06:30:00.000Z',
      endTime: '2026-12-28T08:30:00.000Z',
      status: 'CONFIRMED',
    },
  ],
};

describe('StaffOperationsOverview', () => {
  beforeEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it('renders loading skeletons while fetching data', () => {
    vi.mocked(operationsApi.fetchTodayOperations).mockImplementation(
      () => new Promise(() => {})
    );

    renderWithQueryClient(<StaffOperationsOverview />);

    expect(
      screen.getByRole('status', { name: /loading operations overview/i })
    ).toBeTruthy();
  });

  it('renders all six operational summary cards, space occupancy, and upcoming arrivals', async () => {
    vi.mocked(operationsApi.fetchTodayOperations).mockResolvedValueOnce(samplePayload);

    renderWithQueryClient(<StaffOperationsOverview />);

    await waitFor(() => {
      expect(screen.getByText("Today's Total Bookings")).toBeTruthy();
    });

    expect(screen.getByText('18')).toBeTruthy();
    expect(screen.getByText('Upcoming Bookings')).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByText("Today's Arrivals")).toBeTruthy();
    expect(screen.getByText('11')).toBeTruthy();
    expect(screen.getByText('Active Check-Ins')).toBeTruthy();
    expect(screen.getByText('6')).toBeTruthy();
    expect(screen.getByText('Available Seats')).toBeTruthy();
    expect(screen.getByText('24')).toBeTruthy();
    expect(screen.getByText('Current Occupancy')).toBeTruthy();
    expect(screen.getByText('40%')).toBeTruthy();

    expect(screen.getAllByText('Silent Reading Hall').length).toBeGreaterThan(0);
    expect(screen.getByText('Ananya Rao')).toBeTruthy();
  });

  it('renders an empty state when there is no operational activity', async () => {
    vi.mocked(operationsApi.fetchTodayOperations).mockResolvedValueOnce({
      date: '2026-12-28T00:00:00.000Z',
      lastUpdatedAt: '2026-12-28T05:30:00.000Z',
      summary: {
        todayTotalBookings: 0,
        upcomingBookings: 0,
        todayArrivals: 0,
        activeCheckIns: 0,
        availableSeats: 0,
        occupancyPercentage: 0,
        totalSeats: 0,
        occupiedSeats: 0,
        maintenanceSeats: 0,
      },
      spaces: [],
      upcomingSchedule: [],
    });

    renderWithQueryClient(<StaffOperationsOverview />);

    await waitFor(() => {
      expect(screen.getByText('No operational activity yet')).toBeTruthy();
    });
  });

  it('renders error state and retries when Try Again is clicked', async () => {
    vi.mocked(operationsApi.fetchTodayOperations)
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValueOnce(samplePayload);

    renderWithQueryClient(<StaffOperationsOverview />);

    await waitFor(() => {
      expect(screen.getByText('Network unavailable')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getByText("Today's Total Bookings")).toBeTruthy();
    });
    expect(operationsApi.fetchTodayOperations).toHaveBeenCalledTimes(2);
  });

  it('refreshes operational data when Refresh is clicked', async () => {
    const refreshedPayload: operationsApi.TodayOperationsOverview = {
      ...samplePayload,
      summary: {
        ...samplePayload.summary,
        activeCheckIns: 9,
        availableSeats: 21,
        occupancyPercentage: 48,
      },
    };

    vi.mocked(operationsApi.fetchTodayOperations)
      .mockResolvedValueOnce(samplePayload)
      .mockResolvedValueOnce(refreshedPayload);

    renderWithQueryClient(<StaffOperationsOverview />);

    await waitFor(() => {
      expect(screen.getByText('40%')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /refresh/i }));

    await waitFor(() => {
      expect(screen.getByText('48%')).toBeTruthy();
    });
    expect(operationsApi.fetchTodayOperations).toHaveBeenCalledTimes(2);
  });
});
