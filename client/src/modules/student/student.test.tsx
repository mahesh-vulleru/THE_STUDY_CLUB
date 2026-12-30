import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { OverviewTab } from './components/OverviewTab';
import { ProfileTab } from './components/ProfileTab';
import { DigitalPassTab } from './components/DigitalPassTab';
import { EventsTab } from './components/EventsTab';
import { FocusTab } from './components/FocusTab';
import { LockersTab } from './components/LockersTab';
import { studentService } from './studentService';
import type { StudentOverview } from './types';

const mockUpdateUser = vi.fn();

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 'u1',
      fullName: 'Aarav Sharma',
      email: 'aarav@studyclub.in',
      role: 'STUDENT',
      phone: '9876543210',
      institution: 'IIT Hyderabad',
      courseOrField: 'CS',
      isActive: true,
    },
    isLoading: false,
    isAuthenticated: true,
    updateUser: mockUpdateUser,
  }),
}));

vi.mock('./studentService', () => ({
  studentService: {
    updateProfile: vi.fn(),
    getPreferences: vi.fn().mockResolvedValue({
      bookingReminders: true,
      expiryAlerts: true,
      announcements: true,
      emailDigest: false,
    }),
    updatePreferences: vi.fn(),
    getAccountActivity: vi.fn().mockResolvedValue({
      lastLoginAt: null,
      accountCreatedAt: '2026-01-01T00:00:00.000Z',
      isActive: true,
      recentEvents: [],
    }),
    getDigitalPass: vi.fn(),
    getEvents: vi.fn(),
    rsvpEvent: vi.fn(),
    cancelEventRsvp: vi.fn(),
    getGoals: vi.fn(),
    updateGoals: vi.fn(),
    logPomodoro: vi.fn(),
    getLockers: vi.fn(),
    reserveLocker: vi.fn(),
    cancelLocker: vi.fn(),
    getNotes: vi.fn().mockResolvedValue([]),
    createNote: vi.fn(),
    toggleNote: vi.fn(),
    deleteNote: vi.fn(),
  },
}));

const sampleOverview: StudentOverview = {
  membership: {
    id: 'sub1',
    status: 'ACTIVE',
    startDate: '2026-12-01T00:00:00.000Z',
    endDate: '2027-01-01T00:00:00.000Z',
    autoRenew: false,
    plan: {
      _id: 'plan1',
      name: 'Focus Monthly',
      slug: 'focus-monthly',
      priceMonthly: 1999,
      currency: 'INR',
    },
  },
  nextBooking: {
    id: 'b1',
    startTime: '2026-12-31T09:00:00.000Z',
    endTime: '2026-12-31T12:00:00.000Z',
    status: 'CONFIRMED',
    space: { _id: 'sp1', name: 'Quiet Hall', floor: '1st', category: 'READING_LIBRARY' },
    seat: { _id: 's1', seatCode: 'A1' },
  },
  recentPayment: {
    id: 'p1',
    amount: 1999,
    currency: 'INR',
    method: 'UPI',
    status: 'PAID',
    transactionRef: 'TSC-SUB-TEST',
    paidAt: '2026-12-01T00:00:00.000Z',
    createdAt: '2026-12-01T00:00:00.000Z',
  },
  attendance: { completed: 5, checkedIn: 0, upcoming: 1, noShow: 0, cancelled: 0 },
  unreadNotifications: 2,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Student Dashboard – Frontend Unit Tests', () => {
  it('OverviewTab renders error state with retry and populated cards', () => {
    const onRetry = vi.fn();
    const onNavigateTab = vi.fn();

    const { rerender } = render(
      <OverviewTab
        data={null}
        isLoading={false}
        error="Failed to fetch"
        onRetry={onRetry}
        onNavigateTab={onNavigateTab}
      />
    );
    expect(screen.getByText('Failed to fetch')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(
      <OverviewTab
        data={sampleOverview}
        isLoading={false}
        error={null}
        onRetry={onRetry}
        onNavigateTab={onNavigateTab}
      />
    );
    expect(screen.getByText('Focus Monthly')).toBeTruthy();
    expect(screen.getByText(/Quiet Hall/i)).toBeTruthy();
    expect(screen.getByText(/2 unread/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /manage plan/i }));
    expect(onNavigateTab).toHaveBeenCalledWith('membership');
  });

  it('ProfileTab displays read-only email and updates approved fields', async () => {
    vi.mocked(studentService.updateProfile).mockResolvedValue({
      id: 'u1',
      fullName: 'Aarav Updated',
      email: 'aarav@studyclub.in',
      role: 'STUDENT',
    });

    render(
      <MemoryRouter>
        <ProfileTab overview={sampleOverview} />
      </MemoryRouter>
    );

    const emailInput = screen.getByDisplayValue('aarav@studyclub.in') as HTMLInputElement;
    expect(emailInput.disabled).toBe(true);

    const nameInput = screen.getByDisplayValue('Aarav Sharma');
    fireEvent.change(nameInput, { target: { value: 'Aarav Updated' } });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(studentService.updateProfile).toHaveBeenCalled();
      expect(mockUpdateUser).toHaveBeenCalled();
      expect(screen.getByText(/profile updated successfully/i)).toBeTruthy();
    });
  });

  it('DigitalPassTab renders pass code and signed token', async () => {
    vi.mocked(studentService.getDigitalPass).mockResolvedValue({
      passCode: 'TSC-PASS-123456',
      signedToken: 'TSC-PASS-123456|u1|NONE|2026-12-30T10:00:00Z|SIG123',
      signature: 'SIG123',
      issuedAt: '2026-12-30T09:45:00Z',
      expiresAt: '2026-12-30T10:00:00Z',
      isActiveMember: true,
      membership: {
        status: 'ACTIVE',
        endDate: '2027-01-01T00:00:00Z',
        plan: { _id: 'plan1', name: 'Focus Monthly' },
      },
      nextBooking: null,
    });

    render(<DigitalPassTab />);
    await waitFor(() => {
      expect(screen.getByText('TSC-PASS-123456')).toBeTruthy();
      expect(screen.getByText('ACTIVE MEMBER')).toBeTruthy();
    });
  });

  it('EventsTab lists upcoming workshop and triggers RSVP', async () => {
    vi.mocked(studentService.getEvents).mockResolvedValue([
      {
        id: 'ev1',
        title: 'Deep Focus Bootcamp',
        slug: 'deep-focus-bootcamp',
        description: 'Practical focus habits.',
        category: 'Workshop',
        speaker: 'Dr. Nair',
        date: '2027-01-10T10:00:00Z',
        location: 'Hall A',
        capacity: 20,
        seatsLeft: 10,
        isFree: true,
        price: 0,
        status: 'UPCOMING',
        myRsvpStatus: null,
        isRegistered: false,
      },
    ]);
    vi.mocked(studentService.rsvpEvent).mockResolvedValue({ eventId: 'ev1', status: 'CONFIRMED' });

    render(<EventsTab />);
    await waitFor(() => expect(screen.getByText('Deep Focus Bootcamp')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /rsvp now/i }));
    await waitFor(() => expect(studentService.rsvpEvent).toHaveBeenCalledWith('ev1'));
  });

  it('FocusTab renders goal progress and pomodoro timer', async () => {
    vi.mocked(studentService.getGoals).mockResolvedValue({
      dailyTargetHours: 4,
      weeklyTargetHours: 20,
      todayHours: 2,
      weekHours: 10,
      recentSessions: [],
    });

    render(<FocusTab />);
    await waitFor(() => {
      expect(screen.getByText('25:00')).toBeTruthy();
      expect(screen.getByText(/Today \(2h \/ 4h\)/i)).toBeTruthy();
    });
  });

  it('LockersTab displays locker grid and reserves an available locker', async () => {
    vi.mocked(studentService.getLockers).mockResolvedValue({
      lockers: [{ code: 'L-01', status: 'AVAILABLE', reservationId: null, endDate: null }],
      myReservations: [],
    });
    vi.mocked(studentService.reserveLocker).mockResolvedValue();

    render(<LockersTab />);
    await waitFor(() => expect(screen.getByText('L-01')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /^reserve$/i }));
    await waitFor(() => expect(studentService.reserveLocker).toHaveBeenCalledWith('L-01', 7));
  });
});
