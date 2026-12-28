import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BookingReferenceSearch } from './BookingReferenceSearch';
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

const sampleSearchResult: operationsApi.OperationsBookingsData = {
  date: '2026-12-28T00:00:00.000Z',
  lastUpdatedAt: '2026-12-28T06:00:00.000Z',
  filters: {
    date: null,
    statuses: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'NO_SHOW'],
    upcomingOnly: false,
    reference: 'BK-1A2B3C',
    workspaceId: null,
  },
  total: 1,
  bookings: [
    {
      id: 'booking-1',
      bookingReference: 'BK-1A2B3C',
      studentName: 'Aarav Mehta',
      seatNumber: 'A04',
      workspace: 'Silent Reading Hall',
      workspaceFloor: '1st Floor',
      startTime: '2026-12-28T07:00:00.000Z',
      endTime: '2026-12-28T09:00:00.000Z',
      status: 'CHECKED_IN',
    },
  ],
};

describe('BookingReferenceSearch', () => {
  beforeEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it('validates empty and unsafe search input without calling API', () => {
    renderWithQueryClient(<BookingReferenceSearch />);

    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));
    expect(
      screen.getByText('Please enter a booking reference to search.')
    ).toBeTruthy();

    const input = screen.getByLabelText(/booking reference/i);
    fireEvent.change(input, { target: { value: 'BK-$ne.*' } });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));
    expect(
      screen.getByText('Booking reference may only contain letters, numbers, and hyphens.')
    ).toBeTruthy();

    expect(operationsApi.fetchUpcomingBookings).not.toHaveBeenCalled();
  });

  it('shows loading state while searching and renders matching booking details', async () => {
    let resolvePromise: (value: operationsApi.OperationsBookingsData) => void;
    vi.mocked(operationsApi.fetchUpcomingBookings).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolvePromise = resolve;
        })
    );

    renderWithQueryClient(<BookingReferenceSearch />);

    const input = screen.getByLabelText(/booking reference/i);
    fireEvent.change(input, { target: { value: '  bk-1a2b3c  ' } });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));

    expect(screen.getByRole('status', { name: /searching bookings/i })).toBeTruthy();
    expect(operationsApi.fetchUpcomingBookings).toHaveBeenCalledWith({
      reference: 'BK-1A2B3C',
    });

    resolvePromise!(sampleSearchResult);

    await waitFor(() => {
      expect(screen.getByText('Aarav Mehta')).toBeTruthy();
    });

    expect(screen.getByText('BK-1A2B3C')).toBeTruthy();
    expect(screen.getByText('Silent Reading Hall')).toBeTruthy();
    expect(screen.getByText('A04')).toBeTruthy();
    expect(screen.getByText('CHECKED_IN')).toBeTruthy();
  });

  it('renders no-results state and clears input and results on Clear click', async () => {
    vi.mocked(operationsApi.fetchUpcomingBookings).mockResolvedValueOnce({
      ...sampleSearchResult,
      total: 0,
      bookings: [],
    });

    renderWithQueryClient(<BookingReferenceSearch />);

    const input = screen.getByLabelText(/booking reference/i) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'BK-000000' } });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(screen.getByText('No matching booking found')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /^clear$/i }));

    expect(input.value).toBe('');
    expect(screen.queryByText('No matching booking found')).toBeNull();
  });

  it('renders error state and retries search on Try Again', async () => {
    vi.mocked(operationsApi.fetchUpcomingBookings)
      .mockRejectedValueOnce(new Error('Search request failed'))
      .mockResolvedValueOnce(sampleSearchResult);

    renderWithQueryClient(<BookingReferenceSearch />);

    const input = screen.getByLabelText(/booking reference/i);
    fireEvent.change(input, { target: { value: 'BK-1A2B3C' } });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(screen.getByText('Search request failed')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getByText('Aarav Mehta')).toBeTruthy();
    });
    expect(operationsApi.fetchUpcomingBookings).toHaveBeenCalledTimes(2);
  });
});
