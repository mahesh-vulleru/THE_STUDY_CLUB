import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UpcomingBookingsTable } from './UpcomingBookingsTable';
import * as operationsApi from './operationsApi';

vi.mock('./operationsApi', () => ({
  fetchTodayOperations: vi.fn(),
  fetchUpcomingBookings: vi.fn(),
  checkInBooking: vi.fn(),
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

const sampleBookingsPayload: operationsApi.OperationsBookingsData = {
  date: '2026-12-28T00:00:00.000Z',
  lastUpdatedAt: '2026-12-28T05:30:00.000Z',
  filters: {
    date: '2026-12-28',
    statuses: ['CONFIRMED'],
    upcomingOnly: true,
  },
  total: 2,
  bookings: [
    {
      id: 'booking-1',
      bookingReference: 'BK-100001',
      studentName: 'Ananya Rao',
      seatNumber: 'B12',
      workspace: 'Silent Reading Hall',
      workspaceFloor: '1st Floor',
      startTime: '2026-12-28T06:30:00.000Z',
      endTime: '2026-12-28T08:30:00.000Z',
      status: 'CONFIRMED',
    },
    {
      id: 'booking-2',
      bookingReference: 'BK-100002',
      studentName: 'Kabir Singh',
      seatNumber: null,
      workspace: 'Open Coworking Commons',
      workspaceFloor: 'Ground Floor',
      startTime: '2026-12-28T09:00:00.000Z',
      endTime: '2026-12-28T11:00:00.000Z',
      status: 'CONFIRMED',
    },
  ],
};

describe('UpcomingBookingsTable', () => {
  beforeEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it('renders loading skeletons while fetching upcoming bookings', () => {
    vi.mocked(operationsApi.fetchUpcomingBookings).mockImplementation(
      () => new Promise(() => {})
    );

    renderWithQueryClient(<UpcomingBookingsTable />);

    expect(
      screen.getByRole('status', { name: /loading upcoming bookings/i })
    ).toBeTruthy();
  });

  it('renders the upcoming bookings table with required columns and rows', async () => {
    vi.mocked(operationsApi.fetchUpcomingBookings).mockResolvedValueOnce(sampleBookingsPayload);

    renderWithQueryClient(<UpcomingBookingsTable />);

    await waitFor(() => {
      expect(screen.getByText('BK-100001')).toBeTruthy();
    });

    expect(screen.getByText('Booking Ref')).toBeTruthy();
    expect(screen.getByText('Student Name')).toBeTruthy();
    expect(screen.getByText('Seat Number')).toBeTruthy();
    expect(screen.getByText('Workspace')).toBeTruthy();
    expect(screen.getByText('Start Time')).toBeTruthy();
    expect(screen.getByText('End Time')).toBeTruthy();
    expect(screen.getByText('Status')).toBeTruthy();

    expect(screen.getByText('Ananya Rao')).toBeTruthy();
    expect(screen.getByText('B12')).toBeTruthy();
    expect(screen.getByText('Silent Reading Hall')).toBeTruthy();
    expect(screen.getByText('Kabir Singh')).toBeTruthy();
    expect(screen.getByText('Unassigned')).toBeTruthy();
    expect(screen.getByText('Open Coworking Commons')).toBeTruthy();
    expect(screen.getAllByText('CONFIRMED')).toHaveLength(2);
  });

  it('renders an empty state when no eligible upcoming bookings exist', async () => {
    vi.mocked(operationsApi.fetchUpcomingBookings).mockResolvedValueOnce({
      ...sampleBookingsPayload,
      total: 0,
      bookings: [],
    });

    renderWithQueryClient(<UpcomingBookingsTable />);

    await waitFor(() => {
      expect(screen.getByText('No upcoming bookings for today')).toBeTruthy();
    });
  });

  it('renders error state and retries when Try Again is clicked', async () => {
    vi.mocked(operationsApi.fetchUpcomingBookings)
      .mockRejectedValueOnce(new Error('Bookings service unavailable'))
      .mockResolvedValueOnce(sampleBookingsPayload);

    renderWithQueryClient(<UpcomingBookingsTable />);

    await waitFor(() => {
      expect(screen.getByText('Bookings service unavailable')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getByText('BK-100001')).toBeTruthy();
    });
    expect(operationsApi.fetchUpcomingBookings).toHaveBeenCalledTimes(2);
  });

  it('refreshes upcoming bookings when Refresh is clicked', async () => {
    const refreshedPayload: operationsApi.OperationsBookingsData = {
      ...sampleBookingsPayload,
      total: 1,
      bookings: [
        {
          id: 'booking-3',
          bookingReference: 'BK-999999',
          studentName: 'Meera Nair',
          seatNumber: 'C04',
          workspace: 'Innovation Lab',
          workspaceFloor: '2nd Floor',
          startTime: '2026-12-28T10:00:00.000Z',
          endTime: '2026-12-28T12:00:00.000Z',
          status: 'CONFIRMED',
        },
      ],
    };

    vi.mocked(operationsApi.fetchUpcomingBookings)
      .mockResolvedValueOnce(sampleBookingsPayload)
      .mockResolvedValueOnce(refreshedPayload);

    renderWithQueryClient(<UpcomingBookingsTable />);

    await waitFor(() => {
      expect(screen.getByText('BK-100001')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /refresh/i }));

    await waitFor(() => {
      expect(screen.getByText('BK-999999')).toBeTruthy();
    });
    expect(screen.getByText('Meera Nair')).toBeTruthy();
    expect(operationsApi.fetchUpcomingBookings).toHaveBeenCalledTimes(2);
  });

  it('allows staff to confirm student check-in from an eligible upcoming booking row', async () => {
    vi.mocked(operationsApi.fetchUpcomingBookings).mockResolvedValue(sampleBookingsPayload);
    vi.mocked(operationsApi.checkInBooking).mockResolvedValueOnce({
      checkIn: {
        id: 'ci-1',
        studentId: 'stu-1',
        bookingId: 'booking-1',
        bookingReference: 'BK-100001',
        spaceId: 'space-1',
        seatId: 'seat-1',
        checkedInBy: 'staff-1',
        checkedInAt: '2026-12-28T06:31:00.000Z',
        status: 'ACTIVE',
      },
    });

    renderWithQueryClient(<UpcomingBookingsTable />);

    await waitFor(() => {
      expect(screen.getByText('BK-100001')).toBeTruthy();
    });

    const checkInButtons = screen.getAllByRole('button', { name: /^check in$/i });
    fireEvent.click(checkInButtons[0]);

    expect(screen.getByText('Confirm Student Check-In')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /confirm check-in/i }));

    await waitFor(() => {
      expect(
        screen.getByText('Ananya Rao (BK-100001) checked in successfully.')
      ).toBeTruthy();
    });
    expect(operationsApi.checkInBooking).toHaveBeenCalledWith('booking-1');
  });

  it('disables Check In buttons while processing and shows conflict message on duplicate check-in', async () => {
    let rejectCheckIn: (err: unknown) => void;
    vi.mocked(operationsApi.fetchUpcomingBookings).mockResolvedValue(sampleBookingsPayload);
    vi.mocked(operationsApi.checkInBooking).mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectCheckIn = reject;
        })
    );

    renderWithQueryClient(<UpcomingBookingsTable />);

    await waitFor(() => {
      expect(screen.getByText('BK-100001')).toBeTruthy();
    });

    const checkInButtons = screen.getAllByRole('button', { name: /^check in$/i });
    fireEvent.click(checkInButtons[0]);

    const confirmBtn = screen.getByRole('button', {
      name: /confirm check-in/i,
    }) as HTMLButtonElement;
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(confirmBtn.disabled).toBe(true);
    });
    for (const btn of screen.getAllByRole('button', { name: /^check in$/i })) {
      expect((btn as HTMLButtonElement).disabled).toBe(true);
    }

    rejectCheckIn!({
      response: {
        status: 409,
        data: { message: 'Student is already checked in for this booking.' },
      },
      message: 'Conflict',
    });

    await waitFor(() => {
      expect(
        screen.getAllByText('Student is already checked in for this booking.').length
      ).toBeGreaterThan(0);
    });
    // Refreshes queries on 409 conflict
    await waitFor(() => {
      expect(operationsApi.fetchUpcomingBookings).toHaveBeenCalledTimes(2);
    });
  });

  it('opens a read-only details modal when View Details is clicked and closes it cleanly', async () => {
    vi.mocked(operationsApi.fetchUpcomingBookings).mockResolvedValueOnce(sampleBookingsPayload);

    renderWithQueryClient(<UpcomingBookingsTable />);

    await waitFor(() => {
      expect(screen.getByText('BK-100001')).toBeTruthy();
    });

    const viewDetailsButtons = screen.getAllByRole('button', { name: /view details/i });
    expect(viewDetailsButtons).toHaveLength(2);

    fireEvent.click(viewDetailsButtons[0]);

    expect(screen.getByText('Booking Details')).toBeTruthy();
    expect(screen.getByText('Booking Reference')).toBeTruthy();
    expect(screen.getByText('Booking Time')).toBeTruthy();
    expect(screen.getAllByText('Ananya Rao').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('BK-100001').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('B12').length).toBeGreaterThanOrEqual(2);

    // No extra API call triggered for reading existing row data
    expect(operationsApi.fetchUpcomingBookings).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /^close$/i }));
    expect(screen.queryByText('Booking Details')).toBeNull();
  });
});
