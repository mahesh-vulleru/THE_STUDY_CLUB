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
  verifyOperationsMember: vi.fn(),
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

  it('verifies valid membership eligibility and displays plan, validity period, and status', async () => {
    vi.mocked(operationsApi.fetchOperationsMembers).mockResolvedValueOnce(pageOnePayload);
    vi.mocked(operationsApi.verifyOperationsMember).mockResolvedValueOnce({
      memberId: 'stu-1',
      studentName: 'Aarav Sharma',
      membershipId: 'MEM-100001',
      membershipPlan: 'Scholar Monthly',
      accessHours: '7:00 AM – 10:00 PM',
      planStatus: 'ACTIVE',
      currentStatus: 'ACTIVE',
      startDate: '2026-12-01T00:00:00.000Z',
      endDate: '2027-01-20T00:00:00.000Z',
      eligible: true,
      reason: null,
      verifiedAt: '2026-12-28T06:00:00.000Z',
    });

    renderWithQueryClient(<MemberSearchSection />);

    fireEvent.change(screen.getByLabelText(/search student or membership/i), {
      target: { value: 'Aarav' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(screen.getByText('Aarav Sharma')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /verify membership/i }));

    await waitFor(() => {
      expect(screen.getByText('Eligible')).toBeTruthy();
    });

    expect(operationsApi.verifyOperationsMember).toHaveBeenCalledWith('stu-1');
    expect(screen.getByText(/Plan: Scholar Monthly/)).toBeTruthy();
    expect(screen.getByText('Status: ACTIVE')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /check.?in/i })).toBeNull();
  });

  it('displays Ineligible status and reason for expired or missing membership and handles verification errors', async () => {
    vi.mocked(operationsApi.fetchOperationsMembers).mockResolvedValueOnce(pageOnePayload);
    vi.mocked(operationsApi.verifyOperationsMember)
      .mockRejectedValueOnce(new Error('Verification service unavailable'))
      .mockResolvedValueOnce({
        memberId: 'stu-1',
        studentName: 'Aarav Sharma',
        membershipId: 'MEM-100001',
        membershipPlan: 'Scholar Monthly',
        accessHours: '7:00 AM – 10:00 PM',
        planStatus: 'ACTIVE',
        currentStatus: 'EXPIRED',
        startDate: '2026-10-01T00:00:00.000Z',
        endDate: '2026-11-01T00:00:00.000Z',
        eligible: false,
        reason: 'Membership validity period has expired.',
        verifiedAt: '2026-12-28T06:00:00.000Z',
      });

    renderWithQueryClient(<MemberSearchSection />);

    fireEvent.change(screen.getByLabelText(/search student or membership/i), {
      target: { value: 'Aarav' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(screen.getByText('Aarav Sharma')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /verify membership/i }));

    await waitFor(() => {
      expect(screen.getByText('Verification service unavailable')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getByText('Ineligible')).toBeTruthy();
    });

    expect(
      screen.getByText('Membership validity period has expired.')
    ).toBeTruthy();
    expect(screen.getByText('Status: EXPIRED')).toBeTruthy();
  });
});
