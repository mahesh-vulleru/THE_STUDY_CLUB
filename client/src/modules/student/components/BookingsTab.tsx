import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Armchair, Bell, Calendar, CalendarPlus, CheckCircle2, Clock, Copy, Star, Users, Zap } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Skeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { studentService } from '../studentService';
import {
  BookingInvitesResponse,
  FavoriteSeatItem,
  SeatAvailabilityItem,
  SeatAvailabilityState,
  StudentBookingItem,
  StudentSpace,
  WaitlistEntryItem,
} from '../types';

const toDateInput = (d: Date) => d.toISOString().slice(0, 10);

const downloadBookingIcs = (b: StudentBookingItem) => {
  const fmt = (iso: string) =>
    new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const loc = `${b.space?.name || 'Study Club'}${b.seat ? ` - Seat ${b.seat.seatCode}` : ''}`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//The Study Club//Student Dashboard//EN',
    'BEGIN:VEVENT',
    `UID:${b.id}@thestudyclub`,
    `DTSTART:${fmt(b.startTime)}`,
    `DTEND:${fmt(b.endTime)}`,
    `SUMMARY:Study Session (${b.reference})`,
    `LOCATION:${loc}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${b.reference}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

const SLOTS = [
  { label: '07:00 – 11:00', start: '07:00', end: '11:00' },
  { label: '11:00 – 15:00', start: '11:00', end: '15:00' },
  { label: '15:00 – 19:00', start: '15:00', end: '19:00' },
  { label: '19:00 – 22:00', start: '19:00', end: '22:00' },
];

const seatStyles: Record<SeatAvailabilityState, string> = {
  AVAILABLE: 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100',
  BOOKED: 'border-red-200 bg-red-50 text-red-700 cursor-not-allowed opacity-80',
  BLOCKED: 'border-stone-300 bg-stone-200 text-stone-600 cursor-not-allowed opacity-80',
  MAINTENANCE: 'border-amber-200 bg-amber-50 text-amber-800 cursor-not-allowed opacity-80',
};

const bookingBadge = (status: string) => {
  switch (status) {
    case 'CONFIRMED':
    case 'CHECKED_IN':
    case 'COMPLETED':
      return 'success' as const;
    case 'CANCELLED':
    case 'NO_SHOW':
      return 'danger' as const;
    default:
      return 'neutral' as const;
  }
};

export const BookingsTab: React.FC<{ onChanged?: () => void }> = ({ onChanged }) => {
  const tomorrow = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return toDateInput(d);
  }, []);

  const [spaces, setSpaces] = useState<StudentSpace[]>([]);
  const [selectedSpaceId, setSelectedSpaceId] = useState('');
  const [selectedDate, setSelectedDate] = useState(tomorrow);
  const [slotIndex, setSlotIndex] = useState(0);
  const [seats, setSeats] = useState<SeatAvailabilityItem[]>([]);
  const [selectedSeat, setSelectedSeat] = useState<SeatAvailabilityItem | null>(null);
  const [onlyPower, setOnlyPower] = useState(false);
  const [onlyQuiet, setOnlyQuiet] = useState(false);
  const [notes, setNotes] = useState('');

  const [scope, setScope] = useState<'upcoming' | 'past' | 'cancelled'>('upcoming');
  const [bookings, setBookings] = useState<StudentBookingItem[]>([]);
  const [favorites, setFavorites] = useState<FavoriteSeatItem[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistEntryItem[]>([]);
  const [waitlistMsg, setWaitlistMsg] = useState<string | null>(null);
  const [invites, setInvites] = useState<BookingInvitesResponse>({ incoming: [], sent: [] });
  const [inviteBookingId, setInviteBookingId] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');

  const [isLoadingSpaces, setIsLoadingSpaces] = useState(true);
  const [isLoadingSeats, setIsLoadingSeats] = useState(false);
  const [isLoadingBookings, setIsLoadingBookings] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<StudentBookingItem | null>(null);

  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(tomorrow);
  const [rescheduleSlot, setRescheduleSlot] = useState(0);

  const slotRange = useMemo(() => {
    const s = SLOTS[slotIndex];
    return {
      startTime: new Date(`${selectedDate}T${s.start}:00`).toISOString(),
      endTime: new Date(`${selectedDate}T${s.end}:00`).toISOString(),
    };
  }, [selectedDate, slotIndex]);

  const loadSpaces = useCallback(async () => {
    setIsLoadingSpaces(true);
    setError(null);
    try {
      const data = await studentService.getSpaces();
      setSpaces(data);
      if (data.length > 0 && !selectedSpaceId) {
        setSelectedSpaceId(data[0]._id);
      }
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load study spaces.'
      );
    } finally {
      setIsLoadingSpaces(false);
    }
  }, [selectedSpaceId]);

  const loadSeats = useCallback(async () => {
    if (!selectedSpaceId || !selectedDate) return;
    setIsLoadingSeats(true);
    setSelectedSeat(null);
    try {
      const res = await studentService.getSeatAvailability(
        selectedSpaceId,
        slotRange.startTime,
        slotRange.endTime
      );
      setSeats(res.seats);
    } catch (err: unknown) {
      setActionError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not check seat availability.'
      );
    } finally {
      setIsLoadingSeats(false);
    }
  }, [selectedSpaceId, selectedDate, slotRange]);

  const loadBookings = useCallback(async () => {
    setIsLoadingBookings(true);
    try {
      const data = await studentService.getBookings(scope);
      setBookings(data);
    } catch {
      setBookings([]);
    } finally {
      setIsLoadingBookings(false);
    }
  }, [scope]);

  const loadFavorites = useCallback(async () => {
    try {
      setFavorites(await studentService.getFavoriteSeats());
    } catch {
      setFavorites([]);
    }
  }, []);

  const loadWaitlist = useCallback(async () => {
    try {
      setWaitlist(await studentService.getWaitlist());
    } catch {
      setWaitlist([]);
    }
  }, []);

  const loadInvites = useCallback(async () => {
    try {
      setInvites(await studentService.getInvites());
    } catch {
      setInvites({ incoming: [], sent: [] });
    }
  }, []);

  const handleSendInvite = async (bookingId: string) => {
    setActionError(null);
    setWaitlistMsg(null);
    try {
      await studentService.inviteBuddy(bookingId, inviteEmail.trim());
      setInviteEmail('');
      setInviteBookingId(null);
      setWaitlistMsg('Study buddy invite sent!');
      await loadInvites();
    } catch (err: unknown) {
      setActionError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not send invite.'
      );
    }
  };

  const handleRespondInvite = async (inviteId: string, status: 'ACCEPTED' | 'DECLINED') => {
    await studentService.respondInvite(inviteId, status);
    await loadInvites();
  };

  const handleJoinWaitlist = async () => {
    if (!selectedSpaceId) return;
    setActionError(null);
    setWaitlistMsg(null);
    try {
      await studentService.joinWaitlist({
        spaceId: selectedSpaceId,
        startTime: slotRange.startTime,
        endTime: slotRange.endTime,
      });
      setWaitlistMsg('Added to waitlist! You will be alerted if a seat opens.');
      await loadWaitlist();
    } catch (err: unknown) {
      setActionError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not join waitlist.'
      );
    }
  };

  const handleLeaveWaitlist = async (id: string) => {
    await studentService.leaveWaitlist(id);
    await loadWaitlist();
  };

  const favoriteSeatIds = useMemo(
    () => new Set(favorites.map((f) => f.seat?._id)),
    [favorites]
  );

  const visibleSeats = useMemo(
    () =>
      seats.filter(
        (s) => (!onlyPower || s.hasPowerOutlet) && (!onlyQuiet || s.isQuietZone)
      ),
    [seats, onlyPower, onlyQuiet]
  );

  const toggleFavorite = async (seatId: string) => {
    if (favoriteSeatIds.has(seatId)) {
      await studentService.removeFavoriteSeat(seatId);
    } else {
      await studentService.addFavoriteSeat(seatId);
    }
    await loadFavorites();
  };

  useEffect(() => {
    loadSpaces();
    loadFavorites();
    loadWaitlist();
    loadInvites();
  }, [loadSpaces, loadFavorites, loadWaitlist, loadInvites]);

  useEffect(() => {
    loadSeats();
  }, [loadSeats]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleBook = async () => {
    if (!selectedSeat || !selectedSpaceId) return;
    setIsSubmitting(true);
    setActionError(null);
    setConfirmed(null);
    try {
      const booking = await studentService.createBooking({
        spaceId: selectedSpaceId,
        seatId: selectedSeat.id,
        startTime: slotRange.startTime,
        endTime: slotRange.endTime,
        notes: notes.trim() || undefined,
      });
      setConfirmed(booking);
      setNotes('');
      await Promise.all([loadSeats(), loadBookings()]);
      onChanged?.();
    } catch (err: unknown) {
      setActionError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not complete booking.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = async (id: string) => {
    setActionError(null);
    try {
      await studentService.cancelBooking(id);
      await Promise.all([loadSeats(), loadBookings()]);
      onChanged?.();
    } catch (err: unknown) {
      setActionError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not cancel booking.'
      );
    }
  };

  const handleExtend = async (id: string) => {
    setActionError(null);
    setWaitlistMsg(null);
    try {
      await studentService.extendBooking(id, 1);
      setWaitlistMsg('Booking extended by +1 hour!');
      await Promise.all([loadSeats(), loadBookings()]);
      onChanged?.();
    } catch (err: unknown) {
      setActionError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not extend booking.'
      );
    }
  };

  const handleReschedule = async (id: string) => {
    const s = SLOTS[rescheduleSlot];
    setActionError(null);
    try {
      await studentService.rescheduleBooking(id, {
        startTime: new Date(`${rescheduleDate}T${s.start}:00`).toISOString(),
        endTime: new Date(`${rescheduleDate}T${s.end}:00`).toISOString(),
      });
      setRescheduleId(null);
      await Promise.all([loadSeats(), loadBookings()]);
      onChanged?.();
    } catch (err: unknown) {
      setActionError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not reschedule booking.'
      );
    }
  };

  if (isLoadingSpaces) {
    return (
      <Card>
        <Skeleton className="h-6 w-48" />
        <Skeleton className="mt-4 h-32 w-full" />
      </Card>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadSpaces} />;
  }

  return (
    <div className="space-y-8">
      {/* Seat Discovery */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-xl font-bold text-[#17251D]">Discover &amp; Book a Seat</h3>
            <p className="text-sm text-stone-600">Select a zone, date, and slot to view live seat status.</p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
            <Badge variant="success">Available</Badge>
            <Badge variant="danger">Booked</Badge>
            <Badge variant="neutral">Blocked</Badge>
            <Badge variant="warning">Maintenance</Badge>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#26382B]">
              Space / Zone
            </label>
            <select
              value={selectedSpaceId}
              onChange={(e) => setSelectedSpaceId(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm"
            >
              {spaces.map((sp) => (
                <option key={sp._id} value={sp._id}>
                  {sp.name} ({sp.floor})
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Date"
            type="date"
            value={selectedDate}
            min={toDateInput(new Date())}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#26382B]">
              Time Slot
            </label>
            <select
              value={slotIndex}
              onChange={(e) => setSlotIndex(Number(e.target.value))}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm"
            >
              {SLOTS.map((sl, i) => (
                <option key={sl.label} value={i}>
                  {sl.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {confirmed && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <p className="font-semibold">Booking confirmed! Reference: {confirmed.reference}</p>
              <p className="text-xs">
                {confirmed.space?.name}
                {confirmed.seat ? ` · Seat ${confirmed.seat.seatCode}` : ''} ·{' '}
                {new Date(confirmed.startTime).toLocaleString('en-IN', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </p>
            </div>
          </div>
        )}

        {waitlistMsg && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            {waitlistMsg}
          </div>
        )}

        {actionError && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
            {actionError}
          </div>
        )}

        {favorites.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 text-xs font-semibold text-stone-500">
              <Star className="h-3.5 w-3.5 fill-[#B89550] text-[#B89550]" /> Favorites:
            </span>
            {favorites.map((fav) => (
              <button
                key={fav.id}
                type="button"
                onClick={() => setSelectedSpaceId(fav.space._id)}
                className="rounded-full border border-[#B89550]/40 bg-[#F5F0E6] px-2.5 py-0.5 text-xs font-medium text-[#17251D] hover:bg-[#B89550]/20 cursor-pointer"
              >
                {fav.space.name} · {fav.seat.seatCode}
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setOnlyPower((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 font-medium cursor-pointer ${
              onlyPower
                ? 'border-[#26382B] bg-[#26382B] text-white'
                : 'border-stone-300 bg-white text-stone-600 hover:bg-stone-50'
            }`}
          >
            <Zap className="h-3.5 w-3.5" /> Power Outlet Only
          </button>
          <button
            type="button"
            onClick={() => setOnlyQuiet((v) => !v)}
            className={`rounded-full border px-3 py-1 font-medium cursor-pointer ${
              onlyQuiet
                ? 'border-[#26382B] bg-[#26382B] text-white'
                : 'border-stone-300 bg-white text-stone-600 hover:bg-stone-50'
            }`}
          >
            Quiet Zone Only
          </button>
        </div>

        <div className="mt-6">
          {spaces.length === 0 ? (
            <EmptyState
              title="No active spaces"
              description="Study spaces will appear here once configured."
            />
          ) : isLoadingSeats ? (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : visibleSeats.length === 0 ? (
            <EmptyState
              title="No matching seats"
              description="Try clearing filters or choosing another space or time slot."
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
              {visibleSeats.map((seat) => {
                const isSelected = selectedSeat?.id === seat.id;
                const disabled = seat.availability !== 'AVAILABLE';
                return (
                  <button
                    key={seat.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setSelectedSeat(seat)}
                    className={`rounded-lg border p-3 text-left transition-all ${
                      seatStyles[seat.availability]
                    } ${isSelected ? 'ring-2 ring-[#26382B] ring-offset-1' : ''} ${
                      disabled ? '' : 'cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-bold">{seat.seatCode}</span>
                      <Armchair className="h-4 w-4 opacity-70" />
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-[10px] uppercase">
                      <span>{seat.availability}</span>
                      {seat.hasPowerOutlet && <Zap className="h-3 w-3" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

          {!isLoadingSeats && seats.length > 0 && seats.every((s) => s.availability !== 'AVAILABLE') && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <span className="flex items-center gap-2 font-medium">
                <Bell className="h-4 w-4" /> This slot is currently full. Join the waitlist to get alerted on cancellations.
              </span>
              <Button size="sm" variant="secondary" onClick={handleJoinWaitlist}>
                Join Waitlist
              </Button>
            </div>
          )}

        {selectedSeat && (
          <div className="mt-5 flex flex-wrap items-end justify-between gap-4 rounded-xl border border-stone-200 bg-[#F5F0E6]/60 p-4">
            <div className="flex-1 min-w-[200px]">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-[#17251D]">
                  Selected: Seat {selectedSeat.seatCode} · {SLOTS[slotIndex].label} ({selectedDate})
                </p>
                <button
                  type="button"
                  onClick={() => toggleFavorite(selectedSeat.id)}
                  className="inline-flex items-center gap-1 rounded-full border border-stone-300 bg-white px-2 py-0.5 text-xs text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  <Star
                    className={`h-3 w-3 ${
                      favoriteSeatIds.has(selectedSeat.id)
                        ? 'fill-[#B89550] text-[#B89550]'
                        : 'text-stone-400'
                    }`}
                  />
                  {favoriteSeatIds.has(selectedSeat.id) ? 'Saved' : 'Save Seat'}
                </button>
              </div>
              <Input
                placeholder="Optional note (e.g. near window)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-2"
                maxLength={300}
              />
            </div>
            <Button isLoading={isSubmitting} onClick={handleBook}>
              Confirm Booking
            </Button>
          </div>
        )}
      </Card>

      {/* My Bookings */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-serif text-xl font-bold text-[#17251D]">My Bookings</h3>
          <div className="inline-flex rounded-lg border border-stone-200 bg-white p-1 text-xs font-medium">
            {(['upcoming', 'past', 'cancelled'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setScope(tab)}
                className={`rounded-md px-3 py-1.5 capitalize cursor-pointer ${
                  scope === tab ? 'bg-[#26382B] text-white' : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          {isLoadingBookings ? (
            <Skeleton className="h-24 w-full" />
          ) : bookings.length === 0 ? (
            <EmptyState
              title={`No ${scope} bookings`}
              description="Your bookings in this category will appear here."
            />
          ) : (
            <div className="space-y-3">
              {bookings.map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl border border-stone-200 bg-white p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => navigator.clipboard?.writeText(b.reference)}
                        title="Copy booking reference"
                        className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-stone-500 hover:text-[#17251D] cursor-pointer"
                      >
                        {b.reference} <Copy className="h-3 w-3" />
                      </button>
                      <Badge variant={bookingBadge(b.status)}>{b.status}</Badge>
                    </div>
                    <p className="mt-1 font-semibold text-[#17251D]">
                      {b.space?.name}
                      {b.seat ? ` · Seat ${b.seat.seatCode}` : ''}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-stone-600">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(b.startTime).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {new Date(b.startTime).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        –{' '}
                        {new Date(b.endTime).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </p>
                  </div>

                  {!b.canModify && b.seat && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedSpaceId(b.space._id);
                        setSelectedDate(tomorrow);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      Rebook Zone
                    </Button>
                  )}

                  {b.canModify && (
                    <div className="flex flex-wrap items-center gap-2">
                      {rescheduleId === b.id ? (
                        <>
                          <input
                            type="date"
                            value={rescheduleDate}
                            min={toDateInput(new Date())}
                            onChange={(e) => setRescheduleDate(e.target.value)}
                            className="rounded border border-stone-300 px-2 py-1 text-xs"
                          />
                          <select
                            value={rescheduleSlot}
                            onChange={(e) => setRescheduleSlot(Number(e.target.value))}
                            className="rounded border border-stone-300 px-2 py-1 text-xs"
                          >
                            {SLOTS.map((sl, i) => (
                              <option key={sl.label} value={i}>
                                {sl.label}
                              </option>
                            ))}
                          </select>
                          <Button size="sm" onClick={() => handleReschedule(b.id)}>
                            Save
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setRescheduleId(null)}>
                            Close
                          </Button>
                        </>
                      ) : (
                        <>
                          {inviteBookingId === b.id ? (
                            <>
                              <input
                                type="email"
                                value={inviteEmail}
                                onChange={(e) => setInviteEmail(e.target.value)}
                                placeholder="buddy@email.com"
                                className="rounded border border-stone-300 px-2 py-1 text-xs"
                              />
                              <Button size="sm" onClick={() => handleSendInvite(b.id)}>
                                Send
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setInviteBookingId(null)}>
                                Close
                              </Button>
                            </>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setInviteBookingId(b.id)}
                            >
                              <Users className="h-3.5 w-3.5" /> Invite
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => downloadBookingIcs(b)}
                            aria-label="Add booking to calendar"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" /> .ics
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleExtend(b.id)}
                          >
                            +1h
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setRescheduleId(b.id)}
                          >
                            Reschedule
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => handleCancel(b.id)}
                          >
                            Cancel
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {invites.incoming.length > 0 && (
        <Card>
          <h3 className="flex items-center gap-2 font-serif text-lg font-bold text-[#17251D]">
            <Users className="h-4 w-4 text-[#B89550]" /> Study Buddy Invites
          </h3>
          <div className="mt-3 space-y-2">
            {invites.incoming.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-200 px-4 py-2.5 text-sm"
              >
                <div>
                  <span className="font-semibold text-[#17251D]">{inv.host?.fullName}</span> invited
                  you to <span className="font-medium">{inv.booking?.space?.name || 'Study Club'}</span>{' '}
                  {inv.booking?.startTime && (
                    <span className="text-xs text-stone-500">
                      · {new Date(inv.booking.startTime).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      inv.status === 'ACCEPTED'
                        ? 'success'
                        : inv.status === 'DECLINED'
                          ? 'danger'
                          : 'warning'
                    }
                  >
                    {inv.status}
                  </Badge>
                  {inv.status === 'PENDING' && (
                    <>
                      <Button size="sm" onClick={() => handleRespondInvite(inv.id, 'ACCEPTED')}>
                        Accept
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleRespondInvite(inv.id, 'DECLINED')}>
                        Decline
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {waitlist.length > 0 && (
        <Card>
          <h3 className="flex items-center gap-2 font-serif text-lg font-bold text-[#17251D]">
            <Bell className="h-4 w-4 text-[#B89550]" /> My Waitlist Alerts
          </h3>
          <div className="mt-3 space-y-2">
            {waitlist.map((w) => (
              <div
                key={w.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-200 px-4 py-2.5 text-sm"
              >
                <div>
                  <span className="font-semibold text-[#17251D]">{w.space?.name}</span>{' '}
                  <span className="text-xs text-stone-600">
                    · {new Date(w.startTime).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={w.status === 'NOTIFIED' ? 'success' : 'warning'}>{w.status}</Badge>
                  <Button variant="ghost" size="sm" onClick={() => handleLeaveWaitlist(w.id)}>
                    Leave
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
