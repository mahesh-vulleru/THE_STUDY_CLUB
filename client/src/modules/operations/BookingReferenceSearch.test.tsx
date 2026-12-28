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
  verifyOperationsBooking: vi.fn(),
  checkInBooking: vi.fn(),
  checkOutCheckIn: vi.fn(),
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

  it('verifies eligible booking without rendering check-in actions', async () => {
    vi.mocked(operationsApi.fetchUpcomingBookings).mockResolvedValueOnce(sampleSearchResult);
    vi.mocked(operationsApi.verifyOperationsBooking).mockResolvedValueOnce({
      bookingId: 'booking-1',
      bookingReference: 'BK-1A2B3C',
      studentName: 'Aarav Mehta',
      workspace: 'Silent Reading Hall',
      seatNumber: 'A04',
      startTime: '2026-12-28T07:00:00.000Z',
      endTime: '2026-12-28T09:00:00.000Z',
      bookingStatus: 'CONFIRMED',
      eligible: true,
      reasons: [],
      reason: null,
      checks: {
        bookingStatusValid: true,
        withinArrivalWindow: true,
        membershipEligible: true,
        workspaceAvailable: true,
        seatAvailable: true,
      },
      membership: {
        membershipId: 'MEM-100001',
        membershipPlan: 'Scholar Monthly',
        currentStatus: 'ACTIVE',
        eligible: true,
        reason: null,
      },
      verifiedAt: '2026-12-28T06:00:00.000Z',
    });

    renderWithQueryClient(<BookingReferenceSearch />);

    fireEvent.change(screen.getByLabelText(/booking reference/i), {
      target: { value: 'BK-1A2B3C' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(screen.getByText('Aarav Mehta')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /verify booking/i }));

    await waitFor(() => {
      expect(screen.getByText('Eligible')).toBeTruthy();
    });

    expect(operationsApi.verifyOperationsBooking).toHaveBeenCalledWith('booking-1');
    expect(screen.getByText(/Plan: Scholar Monthly/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /^check in$/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /check out/i })).toBeNull();
  });

  it('opens confirmation modal, completes student check-in, and shows success/error notifications', async () => {
    vi.mocked(operationsApi.fetchUpcomingBookings).mockResolvedValue(sampleSearchResult);
    vi.mocked(operationsApi.verifyOperationsBooking).mockResolvedValueOnce({
      bookingId: 'booking-1',
      bookingReference: 'BK-1A2B3C',
      studentName: 'Aarav Mehta',
      workspace: 'Silent Reading Hall',
      seatNumber: 'A04',
      startTime: '2026-12-28T07:00:00.000Z',
      endTime: '2026-12-28T09:00:00.000Z',
      bookingStatus: 'CONFIRMED',
      eligible: true,
      reasons: [],
      reason: null,
      checks: {
        bookingStatusValid: true,
        withinArrivalWindow: true,
        membershipEligible: true,
        workspaceAvailable: true,
        seatAvailable: true,
      },
      membership: {
        membershipId: 'MEM-100001',
        membershipPlan: 'Scholar Monthly',
        currentStatus: 'ACTIVE',
        eligible: true,
        reason: null,
      },
      verifiedAt: '2026-12-28T06:00:00.000Z',
    });

    vi.mocked(operationsApi.checkInBooking)
      .mockRejectedValueOnce(new Error('Student already has an active check-in.'))
      .mockResolvedValueOnce({
        checkIn: {
          id: 'ci-1',
          studentId: 'stu-1',
          bookingId: 'booking-1',
          bookingReference: 'BK-1A2B3C',
          spaceId: 'space-1',
          seatId: 'seat-1',
          checkedInBy: 'staff-1',
          checkedInAt: '2026-12-28T07:02:00.000Z',
          status: 'ACTIVE',
        },
      });

    renderWithQueryClient(<BookingReferenceSearch />);

    fireEvent.change(screen.getByLabelText(/booking reference/i), {
      target: { value: 'BK-1A2B3C' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(screen.getByText('Aarav Mehta')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /verify booking/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^check in$/i })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /^check in$/i }));
    expect(screen.getByText('Confirm Student Check-In')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /confirm check-in/i }));

    await waitFor(() => {
      expect(screen.getAllByText('Student already has an active check-in.').length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole('button', { name: /confirm check-in/i }));

    await waitFor(() => {
      expect(
        screen.getByText('Aarav Mehta (BK-1A2B3C) checked in successfully.')
      ).toBeTruthy();
    });
    expect(operationsApi.checkInBooking).toHaveBeenCalledWith('booking-1');
  });

  it('displays Ineligible status, clear reasons, and handles verification error retry', async () => {
    vi.mocked(operationsApi.fetchUpcomingBookings).mockResolvedValueOnce(sampleSearchResult);
    vi.mocked(operationsApi.verifyOperationsBooking)
      .mockRejectedValueOnce(new Error('Verification endpoint unavailable'))
      .mockResolvedValueOnce({
        bookingId: 'booking-1',
        bookingReference: 'BK-1A2B3C',
        studentName: 'Aarav Mehta',
        workspace: 'Silent Reading Hall',
        seatNumber: 'A04',
        startTime: '2026-12-28T07:00:00.000Z',
        endTime: '2026-12-28T09:00:00.000Z',
        bookingStatus: 'CANCELLED',
        eligible: false,
        reasons: [
          'Booking has been cancelled.',
          'Assigned seat is currently blocked for maintenance.',
        ],
        reason: 'Booking has been cancelled.',
        checks: {
          bookingStatusValid: false,
          withinArrivalWindow: true,
          membershipEligible: true,
          workspaceAvailable: true,
          seatAvailable: false,
        },
        membership: {
          membershipId: 'MEM-100001',
          membershipPlan: 'Scholar Monthly',
          currentStatus: 'ACTIVE',
          eligible: true,
          reason: null,
        },
        verifiedAt: '2026-12-28T06:00:00.000Z',
      });

    renderWithQueryClient(<BookingReferenceSearch />);

    fireEvent.change(screen.getByLabelText(/booking reference/i), {
      target: { value: 'BK-1A2B3C' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(screen.getByText('Aarav Mehta')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /verify booking/i }));

    await waitFor(() => {
      expect(screen.getByText('Verification endpoint unavailable')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getByText('Ineligible')).toBeTruthy();
    });

    expect(screen.getByText('Booking has been cancelled.')).toBeTruthy();
    expect(
      screen.getByText('Assigned seat is currently blocked for maintenance.')
    ).toBeTruthy();
  });
});
