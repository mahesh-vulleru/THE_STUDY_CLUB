import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemberSearchSection } from './MemberSearchSection';
import * as operationsApi from './operationsApi';

vi.mock('./operationsApi', () => ({
  fetchTodayOperations: vi.fn(),
  fetchUpcomingBookings: vi.fn(),
  fetchOperationsOccupancy: vi.fn(),
  fetchOperationsMembers: vi.fn(),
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

const pageOnePayload: operationsApi.OperationsMembersData = {
  lastUpdatedAt: '2026-12-28T06:00:00.000Z',
  query: 'Aarav',
  pagination: {
    page: 1,
    limit: 5,
    total: 6,
    totalPages: 2,
    hasNextPage: true,
    hasPrevPage: false,
  },
  members: [
    {
      id: 'stu-1',
      studentName: 'Aarav Sharma',
      email: 'aarav@studyclub.in',
      membershipId: 'MEM-100001',
      membershipPlan: 'Scholar Monthly',
      membershipStatus: 'ACTIVE',
      validUntil: '2027-01-20T00:00:00.000Z',
      bookings: [
        {
          id: 'bk-1',
          bookingReference: 'BK-AA1122',
          workspace: 'Silent Reading Hall',
          seatNumber: 'A03',
          startTime: '2026-12-28T08:00:00.000Z',
          endTime: '2026-12-28T10:00:00.000Z',
          status: 'CONFIRMED',
        },
      ],
    },
  ],
};

const pageTwoPayload: operationsApi.OperationsMembersData = {
  ...pageOnePayload,
  pagination: {
    page: 2,
    limit: 5,
    total: 6,
    totalPages: 2,
    hasNextPage: false,
    hasPrevPage: true,
  },
  members: [
    {
      id: 'stu-2',
      studentName: 'Aarav Verma',
      email: 'aarav.v@studyclub.in',
      membershipId: null,
      membershipPlan: null,
      membershipStatus: null,
      validUntil: null,
      bookings: [],
    },
  ],
};

describe('MemberSearchSection', () => {
  beforeEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it('validates empty and unsupported input before calling API', () => {
    renderWithQueryClient(<MemberSearchSection />);

    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));
    expect(
      screen.getByText('Please enter a membership ID, student name, or email.')
    ).toBeTruthy();

    const input = screen.getByLabelText(/search student or membership/i);
    fireEvent.change(input, { target: { value: '<script>alert(1)</script>' } });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));
    expect(
      screen.getByText('Search query contains unsupported characters.')
    ).toBeTruthy();

    expect(operationsApi.fetchOperationsMembers).not.toHaveBeenCalled();
  });

  it('shows loading state, renders member membership & bookings, and paginates', async () => {
    let resolvePageOne: (val: operationsApi.OperationsMembersData) => void;
    vi.mocked(operationsApi.fetchOperationsMembers)
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolvePageOne = resolve;
          })
      )
      .mockResolvedValueOnce(pageTwoPayload);

    renderWithQueryClient(<MemberSearchSection />);

    const input = screen.getByLabelText(/search student or membership/i);
    fireEvent.change(input, { target: { value: '  Aarav  ' } });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));

    expect(
      screen.getByRole('status', { name: /searching students and memberships/i })
    ).toBeTruthy();
    expect(operationsApi.fetchOperationsMembers).toHaveBeenCalledWith({
      q: 'Aarav',
      page: 1,
      limit: 5,
    });

    resolvePageOne!(pageOnePayload);

    await waitFor(() => {
      expect(screen.getByText('Aarav Sharma')).toBeTruthy();
    });

    expect(screen.getByText('MEM-100001')).toBeTruthy();
    expect(screen.getByText('ACTIVE')).toBeTruthy();
    expect(screen.getByText('Scholar Monthly')).toBeTruthy();
    expect(screen.getByText('BK-AA1122')).toBeTruthy();
    expect(screen.getByText('Silent Reading Hall')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /next/i }));

    await waitFor(() => {
      expect(screen.getByText('Aarav Verma')).toBeTruthy();
    });
    expect(operationsApi.fetchOperationsMembers).toHaveBeenCalledWith({
      q: 'Aarav',
      page: 2,
      limit: 5,
    });
    expect(screen.getByText('No associated bookings found.')).toBeTruthy();
  });

  it('renders empty state and resets when Clear is clicked', async () => {
    vi.mocked(operationsApi.fetchOperationsMembers).mockResolvedValueOnce({
      ...pageOnePayload,
      pagination: {
        page: 1,
        limit: 5,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPrevPage: false,
      },
      members: [],
    });

    renderWithQueryClient(<MemberSearchSection />);

    const input = screen.getByLabelText(/search student or membership/i) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'MEM-000000' } });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(
        screen.getByText('No matching students or memberships found')
      ).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /^clear$/i }));

    expect(input.value).toBe('');
    expect(
      screen.queryByText('No matching students or memberships found')
    ).toBeNull();
  });

  it('renders error state and retries when Try Again is clicked', async () => {
    vi.mocked(operationsApi.fetchOperationsMembers)
      .mockRejectedValueOnce(new Error('Member directory unavailable'))
      .mockResolvedValueOnce(pageOnePayload);

    renderWithQueryClient(<MemberSearchSection />);

    const input = screen.getByLabelText(/search student or membership/i);
    fireEvent.change(input, { target: { value: 'MEM-100001' } });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(screen.getByText('Member directory unavailable')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getByText('Aarav Sharma')).toBeTruthy();
    });
    expect(operationsApi.fetchOperationsMembers).toHaveBeenCalledTimes(2);
  });
});
