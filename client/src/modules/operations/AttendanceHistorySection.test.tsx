import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AttendanceHistorySection } from './AttendanceHistorySection';
import * as operationsApi from './operationsApi';

vi.mock('./operationsApi', () => ({
  fetchTodayOperations: vi.fn(),
  fetchUpcomingBookings: vi.fn(),
  fetchOperationsOccupancy: vi.fn(),
  fetchOperationsMembers: vi.fn(),
  fetchAttendanceHistory: vi.fn(),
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

const sampleHistoryPayload: operationsApi.AttendanceHistoryData = {
  lastUpdatedAt: '2026-12-28T06:15:00.000Z',
  filters: {
    q: null,
    from: null,
    to: null,
    status: 'ALL',
  },
  pagination: {
    page: 1,
    limit: 10,
    total: 2,
    totalPages: 2,
    hasNextPage: true,
    hasPrevPage: false,
  },
  records: [
    {
      id: 'ci-1',
      bookingId: 'bk-1',
      bookingReference: 'BK-AAA111',
      studentId: 'stu-1',
      studentName: 'Aarav Sharma',
      membershipId: 'MEM-100001',
      workspace: 'Silent Reading Hall',
      seatNumber: 'A01',
      checkedInAt: '2026-12-28T04:00:00.000Z',
      checkedOutAt: '2026-12-28T05:30:00.000Z',
      durationMinutes: 90,
      status: 'COMPLETED',
      attendanceStatus: 'CHECKED_OUT',
      checkedInByName: 'Desk Staff',
      checkedOutByName: 'Floor Manager',
    },
    {
      id: 'ci-2',
      bookingId: 'bk-2',
      bookingReference: 'BK-BBB222',
      studentId: 'stu-2',
      studentName: 'Diya Patel',
      membershipId: null,
      workspace: 'Open Coworking Commons',
      seatNumber: null,
      checkedInAt: '2026-12-28T05:45:00.000Z',
      checkedOutAt: null,
      durationMinutes: null,
      status: 'ACTIVE',
      attendanceStatus: 'CHECKED_IN',
      checkedInByName: null,
      checkedOutByName: null,
    },
  ],
};

describe('AttendanceHistorySection', () => {
  beforeEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it('renders loading skeletons while fetching attendance history', () => {
    vi.mocked(operationsApi.fetchAttendanceHistory).mockImplementation(
      () => new Promise(() => {})
    );

    renderWithQueryClient(<AttendanceHistorySection />);

    expect(
      screen.getByRole('status', { name: /loading attendance history/i })
    ).toBeTruthy();
  });

  it('renders read-only attendance table with required fields and authorized staff actors', async () => {
    vi.mocked(operationsApi.fetchAttendanceHistory).mockResolvedValueOnce(
      sampleHistoryPayload
    );

    renderWithQueryClient(<AttendanceHistorySection />);

    await waitFor(() => {
      expect(screen.getByText('Aarav Sharma')).toBeTruthy();
    });

    expect(screen.getByText('MEM-100001')).toBeTruthy();
    expect(screen.getByText('BK-AAA111')).toBeTruthy();
    expect(screen.getByText('A01')).toBeTruthy();
    expect(screen.getByText('1h 30m')).toBeTruthy();
    expect(screen.getByText('Desk Staff')).toBeTruthy();
    expect(screen.getByText('Out: Floor Manager')).toBeTruthy();

    expect(screen.getByText('Diya Patel')).toBeTruthy();
    expect(screen.getByText('Unassigned')).toBeTruthy();
    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.getByText('Authorized Staff')).toBeTruthy();

    // Ensure read-only: no check-in or check-out action buttons
    expect(screen.queryByRole('button', { name: /check in/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /check out/i })).toBeNull();
  });

  it('supports search, date range, status filtering, pagination, and refresh', async () => {
    vi.mocked(operationsApi.fetchAttendanceHistory).mockResolvedValue(sampleHistoryPayload);

    renderWithQueryClient(<AttendanceHistorySection />);

    await waitFor(() => {
      expect(screen.getByText('Aarav Sharma')).toBeTruthy();
    });

    fireEvent.change(
      screen.getByLabelText(/search attendance by student name or membership id/i),
      { target: { value: 'MEM-100001' } }
    );
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(operationsApi.fetchAttendanceHistory).toHaveBeenCalledWith(
        expect.objectContaining({ q: 'MEM-100001', page: 1, limit: 10 })
      );
    });

    fireEvent.change(screen.getByLabelText(/from date/i), {
      target: { value: '2026-12-27' },
    });
    fireEvent.change(screen.getByLabelText(/to date/i), {
      target: { value: '2026-12-28' },
    });
    fireEvent.change(screen.getByLabelText(/attendance status/i), {
      target: { value: 'COMPLETED' },
    });

    await waitFor(() => {
      expect(operationsApi.fetchAttendanceHistory).toHaveBeenCalledWith(
        expect.objectContaining({
          q: 'MEM-100001',
          from: '2026-12-27',
          to: '2026-12-28',
          status: 'COMPLETED',
          page: 1,
        })
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /^next$/i }));
    await waitFor(() => {
      expect(operationsApi.fetchAttendanceHistory).toHaveBeenCalledWith(
        expect.objectContaining({ page: 2 })
      );
    });

    fireEvent.click(screen.getAllByRole('button', { name: /refresh/i })[0]);
    await waitFor(() => {
      expect(operationsApi.fetchAttendanceHistory).toHaveBeenCalledTimes(7);
    });
  });

  it('renders empty state and error/retry state properly', async () => {
    vi.mocked(operationsApi.fetchAttendanceHistory)
      .mockResolvedValueOnce({
        ...sampleHistoryPayload,
        pagination: {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPrevPage: false,
        },
        records: [],
      })
      .mockRejectedValueOnce(new Error('Attendance log unavailable'))
      .mockResolvedValueOnce(sampleHistoryPayload);

    renderWithQueryClient(<AttendanceHistorySection />);

    await waitFor(() => {
      expect(screen.getByText('No attendance records found')).toBeTruthy();
    });

    fireEvent.click(screen.getAllByRole('button', { name: /refresh/i })[0]);

    await waitFor(() => {
      expect(screen.getByText('Attendance log unavailable')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getByText('Aarav Sharma')).toBeTruthy();
    });
  });
});
