import { AuditLog } from '../../models/AuditLog';
import { Booking } from '../../models/Booking';
import { Membership } from '../../models/Membership';
import { Seat } from '../../models/Seat';
import { Space } from '../../models/Space';
import { Subscription } from '../../models/Subscription';
import { User } from '../../models/User';
import { ROLES } from '../../constants/roles';
import {
  BOOKING_STATUS,
  MEMBERSHIP_STATUS,
  SEAT_STATUS,
  SUBSCRIPTION_STATUS,
} from '../../constants/statuses';
import { AppError } from '../../utils/AppError';

export interface OperationsSummary {
  todayTotalBookings: number;
  upcomingBookings: number;
  todayArrivals: number;
  activeCheckIns: number;
  availableSeats: number;
  occupancyPercentage: number;
  totalSeats: number;
  occupiedSeats: number;
  maintenanceSeats: number;
}

export interface SpaceOperationsOverview {
  id: string;
  name: string;
  category: string;
  floor: string;
  capacity: number;
  totalSeats: number;
  availableSeats: number;
  occupiedSeats: number;
  maintenanceSeats: number;
  occupancyPercentage: number;
}

export interface UpcomingBookingItem {
  id: string;
  memberName: string;
  spaceName: string;
  seatCode: string | null;
  startTime: string;
  endTime: string;
  status: string;
}

export interface OperationalBookingItem {
  id: string;
  bookingReference: string;
  studentName: string;
  seatNumber: string | null;
  workspace: string;
  workspaceFloor: string;
  startTime: string;
  endTime: string;
  status: string;
}

export interface OperationsBookingsFilters {
  date?: string;
  status?: string;
  upcoming?: 'true' | 'false';
  reference?: string;
  workspaceId?: string;
}

export interface OperationsBookingsResult {
  date: string;
  lastUpdatedAt: string;
  filters: {
    date: string | null;
    statuses: string[];
    upcomingOnly: boolean;
    reference: string | null;
    workspaceId: string | null;
  };
  total: number;
  bookings: OperationalBookingItem[];
}

export type ArrivalStatus = 'EXPECTED' | 'ARRIVED' | 'NO_SHOW';
export type ArrivalFilter = 'ALL' | ArrivalStatus;

export interface StudentArrivalItem {
  id: string;
  bookingReference: string;
  studentName: string;
  membershipId: string | null;
  seatNumber: string | null;
  workspace: string;
  expectedArrivalTime: string;
  actualArrivalTime: string | null;
  arrivalStatus: ArrivalStatus;
  bookingStatus: string;
}

export interface TodayArrivalsOverview {
  filter: ArrivalFilter;
  counts: {
    totalExpected: number;
    arrived: number;
    pending: number;
    noShow: number;
  };
  items: StudentArrivalItem[];
}

export interface TodayOperationsFilters {
  arrivalStatus?: ArrivalFilter;
}

export interface WorkspaceOccupancyItem {
  id: string;
  name: string;
  category: string;
  floor: string;
  capacity: number;
  totalSeats: number;
  occupiedSeats: number;
  availableSeats: number;
  blockedSeats: number;
  reservedSeats: number;
  activeCheckIns: number;
  activeBookings: number;
  occupancyPercentage: number;
}

export interface OperationsOccupancyResult {
  lastUpdatedAt: string;
  overall: {
    totalSeats: number;
    occupiedSeats: number;
    availableSeats: number;
    blockedSeats: number;
    reservedSeats: number;
    operationalSeats: number;
    activeCheckIns: number;
    activeBookings: number;
    occupancyPercentage: number;
  };
  workspaces: WorkspaceOccupancyItem[];
}

export interface TodayOperationsOverview {
  date: string;
  lastUpdatedAt: string;
  summary: OperationsSummary;
  spaces: SpaceOperationsOverview[];
  upcomingSchedule: UpcomingBookingItem[];
  arrivals: TodayArrivalsOverview;
}

interface PopulatedName {
  _id?: { toString(): string };
  fullName?: string;
  name?: string;
  floor?: string;
  seatCode?: string;
}

const parseDateInput = (dateStr?: string): Date => {
  if (!dateStr) return new Date();
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (ymdMatch) {
    const [, year, month, day] = ymdMatch;
    return new Date(Number(year), Number(month) - 1, Number(day));
  }
  return new Date(dateStr);
};

const formatYmdLocal = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatBookingReference = (id: string): string => `BK-${id.slice(-6).toUpperCase()}`;
const formatMembershipId = (id: string): string => `MEM-${id.slice(-6).toUpperCase()}`;

const mapBookingStatusToArrivalStatus = (status: string): ArrivalStatus => {
  if (status === BOOKING_STATUS.CHECKED_IN || status === BOOKING_STATUS.COMPLETED) {
    return 'ARRIVED';
  }
  if (status === BOOKING_STATUS.NO_SHOW) {
    return 'NO_SHOW';
  }
  return 'EXPECTED';
};

const computeOccupancyData = async (now: Date): Promise<OperationsOccupancyResult> => {
  const [activeSpaces, activeCheckInBookings, activeWindowConfirmedBookings] = await Promise.all([
    Space.find({ isActive: true })
      .select('_id name category floor capacity')
      .sort({ floor: 1, name: 1 })
      .lean(),
    Booking.find({
      status: BOOKING_STATUS.CHECKED_IN,
    })
      .select('_id space seat')
      .lean(),
    Booking.find({
      status: BOOKING_STATUS.CONFIRMED,
      startTime: { $lte: now },
      endTime: { $gt: now },
    })
      .select('_id space seat')
      .lean(),
  ]);

  const activeSpaceIds = activeSpaces.map((space) => space._id);
  const seats = activeSpaceIds.length
    ? await Seat.find({ space: { $in: activeSpaceIds } })
        .select('_id space status')
        .lean()
    : [];

  const workspaces: WorkspaceOccupancyItem[] = activeSpaces.map((space) => {
    const spaceId = space._id.toString();
    const spaceSeats = seats.filter((seat) => seat.space.toString() === spaceId);
    const spaceCheckIns = activeCheckInBookings.filter(
      (booking) => booking.space.toString() === spaceId
    );
    const spaceActiveConfirmed = activeWindowConfirmedBookings.filter(
      (booking) => booking.space.toString() === spaceId
    );

    if (spaceSeats.length > 0) {
      const blockedSeats = spaceSeats.filter(
        (seat) => seat.status === SEAT_STATUS.MAINTENANCE
      ).length;
      const operationalSeats = spaceSeats.length - blockedSeats;

      const explicitOccupiedIds = new Set(
        spaceSeats
          .filter((seat) => seat.status === SEAT_STATUS.OCCUPIED)
          .map((seat) => seat._id.toString())
      );

      const nonBlockedSeatIds = new Set(
        spaceSeats
          .filter((seat) => seat.status !== SEAT_STATUS.MAINTENANCE)
          .map((seat) => seat._id.toString())
      );

      const checkedInSeatIds = new Set(
        spaceCheckIns
          .filter((booking) => booking.seat && nonBlockedSeatIds.has(booking.seat.toString()))
          .map((booking) => booking.seat!.toString())
      );

      const occupiedSeatIds = new Set([...explicitOccupiedIds, ...checkedInSeatIds]);
      const reservedSeats = spaceSeats.filter(
        (seat) => seat.status === SEAT_STATUS.RESERVED && !occupiedSeatIds.has(seat._id.toString())
      ).length;

      const rawAvailableSeats = spaceSeats.filter(
        (seat) => seat.status === SEAT_STATUS.AVAILABLE && !occupiedSeatIds.has(seat._id.toString())
      ).length;

      const extraUnassignedCheckIns = Math.max(0, spaceCheckIns.length - occupiedSeatIds.size);
      const occupiedSeats = Math.min(
        operationalSeats,
        occupiedSeatIds.size + extraUnassignedCheckIns
      );
      const availableSeats = Math.max(0, rawAvailableSeats - extraUnassignedCheckIns);
      const occupancyPercentage =
        operationalSeats > 0 ? Math.round((occupiedSeats / operationalSeats) * 100) : 0;

      return {
        id: spaceId,
        name: space.name,
        category: space.category,
        floor: space.floor,
        capacity: space.capacity,
        totalSeats: spaceSeats.length,
        occupiedSeats,
        availableSeats,
        blockedSeats,
        reservedSeats,
        activeCheckIns: spaceCheckIns.length,
        activeBookings: spaceCheckIns.length + spaceActiveConfirmed.length,
        occupancyPercentage,
      };
    }

    const totalSeats = space.capacity;
    const occupiedSeats = Math.min(totalSeats, spaceCheckIns.length);
    const availableSeats = Math.max(0, totalSeats - occupiedSeats);
    const occupancyPercentage = totalSeats > 0 ? Math.round((occupiedSeats / totalSeats) * 100) : 0;

    return {
      id: spaceId,
      name: space.name,
      category: space.category,
      floor: space.floor,
      capacity: space.capacity,
      totalSeats,
      occupiedSeats,
      availableSeats,
      blockedSeats: 0,
      reservedSeats: 0,
      activeCheckIns: spaceCheckIns.length,
      activeBookings: spaceCheckIns.length + spaceActiveConfirmed.length,
      occupancyPercentage,
    };
  });

  const totalSeats = workspaces.reduce((sum, item) => sum + item.totalSeats, 0);
  const occupiedSeats = workspaces.reduce((sum, item) => sum + item.occupiedSeats, 0);
  const availableSeats = workspaces.reduce((sum, item) => sum + item.availableSeats, 0);
  const blockedSeats = workspaces.reduce((sum, item) => sum + item.blockedSeats, 0);
  const reservedSeats = workspaces.reduce((sum, item) => sum + item.reservedSeats, 0);
  const operationalSeats = totalSeats - blockedSeats;
  const occupancyPercentage =
    operationalSeats > 0 ? Math.round((occupiedSeats / operationalSeats) * 100) : 0;

  return {
    lastUpdatedAt: now.toISOString(),
    overall: {
      totalSeats,
      occupiedSeats,
      availableSeats,
      blockedSeats,
      reservedSeats,
      operationalSeats,
      activeCheckIns: activeCheckInBookings.length,
      activeBookings: activeCheckInBookings.length + activeWindowConfirmedBookings.length,
      occupancyPercentage,
    },
    workspaces,
  };
};

export const getOperationsOccupancy = async (
  referenceDate?: Date
): Promise<OperationsOccupancyResult> => {
  const now = referenceDate ? new Date(referenceDate) : new Date();
  return computeOccupancyData(now);
};

export const getTodayOperationsOverview = async (
  filters: TodayOperationsFilters = {},
  referenceDate?: Date
): Promise<TodayOperationsOverview> => {
  const now = referenceDate ? new Date(referenceDate) : new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

  const [todayBookings, upcomingBookings, activeCheckInBookings, upcomingScheduleDocs, activeSpaces] =
    await Promise.all([
      Booking.find({
        startTime: { $lt: startOfTomorrow },
        endTime: { $gt: startOfToday },
        status: { $ne: BOOKING_STATUS.CANCELLED },
      })
        .sort({ startTime: 1, createdAt: 1 })
        .select('_id user space seat status startTime endTime updatedAt')
        .populate('user', 'fullName')
        .populate('space', 'name')
        .populate('seat', 'seatCode')
        .lean(),
      Booking.countDocuments({
        status: BOOKING_STATUS.CONFIRMED,
        startTime: { $gt: now },
      }),
      Booking.find({
        status: BOOKING_STATUS.CHECKED_IN,
      })
        .select('_id space seat')
        .lean(),
      Booking.find({
        status: BOOKING_STATUS.CONFIRMED,
        startTime: { $gt: now, $lt: startOfTomorrow },
      })
        .sort({ startTime: 1 })
        .limit(8)
        .select('_id user space seat startTime endTime status')
        .populate('user', 'fullName')
        .populate('space', 'name')
        .populate('seat', 'seatCode')
        .lean(),
      Space.find({ isActive: true })
        .select('_id name category floor capacity')
        .sort({ floor: 1, name: 1 })
        .lean(),
    ]);

  const activeSpaceIds = activeSpaces.map((space) => space._id);
  const todayUserIds = Array.from(
    new Set(
      todayBookings
        .map((booking) => {
          const userDoc = booking.user as unknown as PopulatedName | undefined;
          return userDoc?._id?.toString();
        })
        .filter((id): id is string => Boolean(id))
    )
  );
  const arrivedBookingIds = todayBookings
    .filter(
      (booking) =>
        booking.status === BOOKING_STATUS.CHECKED_IN ||
        booking.status === BOOKING_STATUS.COMPLETED
    )
    .map((booking) => booking._id.toString());

  const [seats, subscriptions, checkInLogs] = await Promise.all([
    activeSpaceIds.length
      ? Seat.find({ space: { $in: activeSpaceIds } })
          .select('_id space status')
          .lean()
      : Promise.resolve([]),
    todayUserIds.length
      ? Subscription.find({ user: { $in: todayUserIds } })
          .sort({ endDate: -1 })
          .select('_id user status')
          .lean()
      : Promise.resolve([]),
    arrivedBookingIds.length
      ? AuditLog.find({
          resource: 'Booking',
          resourceId: { $in: arrivedBookingIds },
          action: /check.?in/i,
        })
          .sort({ createdAt: -1 })
          .select('resourceId createdAt')
          .lean()
      : Promise.resolve([]),
  ]);

  const membershipByUserId = new Map<string, string>();
  for (const sub of subscriptions) {
    const userId = sub.user.toString();
    const existing = membershipByUserId.get(userId);
    if (!existing || sub.status === SUBSCRIPTION_STATUS.ACTIVE) {
      membershipByUserId.set(userId, formatMembershipId(sub._id.toString()));
    }
  }

  const checkInTimeByBookingId = new Map<string, string>();
  for (const log of checkInLogs) {
    if (log.resourceId && !checkInTimeByBookingId.has(log.resourceId)) {
      checkInTimeByBookingId.set(log.resourceId, new Date(log.createdAt).toISOString());
    }
  }

  const spaceOverviews: SpaceOperationsOverview[] = activeSpaces.map((space) => {
    const spaceId = space._id.toString();
    const spaceSeats = seats.filter((seat) => seat.space.toString() === spaceId);
    const spaceCheckIns = activeCheckInBookings.filter(
      (booking) => booking.space.toString() === spaceId
    );

    if (spaceSeats.length > 0) {
      const maintenanceSeats = spaceSeats.filter(
        (seat) => seat.status === SEAT_STATUS.MAINTENANCE
      ).length;
      const operationalSeats = spaceSeats.length - maintenanceSeats;

      const explicitOccupiedIds = new Set(
        spaceSeats
          .filter((seat) => seat.status === SEAT_STATUS.OCCUPIED)
          .map((seat) => seat._id.toString())
      );

      const nonMaintenanceSeatIds = new Set(
        spaceSeats
          .filter((seat) => seat.status !== SEAT_STATUS.MAINTENANCE)
          .map((seat) => seat._id.toString())
      );

      const checkedInSeatIds = new Set(
        spaceCheckIns
          .filter((booking) => booking.seat && nonMaintenanceSeatIds.has(booking.seat.toString()))
          .map((booking) => booking.seat!.toString())
      );

      const occupiedSeatIds = new Set([...explicitOccupiedIds, ...checkedInSeatIds]);
      const rawAvailableSeats = spaceSeats.filter(
        (seat) => seat.status === SEAT_STATUS.AVAILABLE && !occupiedSeatIds.has(seat._id.toString())
      ).length;

      const extraUnassignedCheckIns = Math.max(0, spaceCheckIns.length - occupiedSeatIds.size);
      const occupiedSeats = Math.min(
        operationalSeats,
        occupiedSeatIds.size + extraUnassignedCheckIns
      );
      const availableSeats = Math.max(0, rawAvailableSeats - extraUnassignedCheckIns);
      const occupancyPercentage =
        operationalSeats > 0 ? Math.round((occupiedSeats / operationalSeats) * 100) : 0;

      return {
        id: spaceId,
        name: space.name,
        category: space.category,
        floor: space.floor,
        capacity: space.capacity,
        totalSeats: spaceSeats.length,
        availableSeats,
        occupiedSeats,
        maintenanceSeats,
        occupancyPercentage,
      };
    }

    const totalSeats = space.capacity;
    const occupiedSeats = Math.min(totalSeats, spaceCheckIns.length);
    const availableSeats = Math.max(0, totalSeats - occupiedSeats);
    const occupancyPercentage = totalSeats > 0 ? Math.round((occupiedSeats / totalSeats) * 100) : 0;

    return {
      id: spaceId,
      name: space.name,
      category: space.category,
      floor: space.floor,
      capacity: space.capacity,
      totalSeats,
      availableSeats,
      occupiedSeats,
      maintenanceSeats: 0,
      occupancyPercentage,
    };
  });

  const totalSeats = spaceOverviews.reduce((sum, item) => sum + item.totalSeats, 0);
  const availableSeats = spaceOverviews.reduce((sum, item) => sum + item.availableSeats, 0);
  const occupiedSeats = spaceOverviews.reduce((sum, item) => sum + item.occupiedSeats, 0);
  const maintenanceSeats = spaceOverviews.reduce((sum, item) => sum + item.maintenanceSeats, 0);
  const operationalSeats = totalSeats - maintenanceSeats;

  const occupancyPercentage =
    operationalSeats > 0 ? Math.round((occupiedSeats / operationalSeats) * 100) : 0;

  const todayTotalBookings = todayBookings.length;
  const todayArrivals = todayBookings.filter(
    (booking) =>
      booking.status === BOOKING_STATUS.CHECKED_IN || booking.status === BOOKING_STATUS.COMPLETED
  ).length;
  const activeCheckIns = activeCheckInBookings.length;

  const upcomingSchedule: UpcomingBookingItem[] = upcomingScheduleDocs.map((booking) => {
    const userDoc = booking.user as unknown as PopulatedName | undefined;
    const spaceDoc = booking.space as unknown as PopulatedName | undefined;
    const seatDoc = booking.seat as unknown as PopulatedName | undefined;

    return {
      id: booking._id.toString(),
      memberName: userDoc?.fullName || 'Member',
      spaceName: spaceDoc?.name || 'Study Space',
      seatCode: seatDoc?.seatCode || null,
      startTime: new Date(booking.startTime).toISOString(),
      endTime: new Date(booking.endTime).toISOString(),
      status: booking.status,
    };
  });

  const allArrivalItems: StudentArrivalItem[] = todayBookings.map((booking) => {
    const id = booking._id.toString();
    const userDoc = booking.user as unknown as PopulatedName | undefined;
    const spaceDoc = booking.space as unknown as PopulatedName | undefined;
    const seatDoc = booking.seat as unknown as PopulatedName | undefined;
    const userId = userDoc?._id?.toString();
    const arrivalStatus = mapBookingStatusToArrivalStatus(booking.status);

    let actualArrivalTime: string | null = null;
    if (arrivalStatus === 'ARRIVED') {
      actualArrivalTime =
        checkInTimeByBookingId.get(id) ||
        (booking.updatedAt ? new Date(booking.updatedAt).toISOString() : null);
    }

    return {
      id,
      bookingReference: formatBookingReference(id),
      studentName: userDoc?.fullName || 'Student',
      membershipId: userId ? membershipByUserId.get(userId) || null : null,
      seatNumber: seatDoc?.seatCode || null,
      workspace: spaceDoc?.name || 'Study Space',
      expectedArrivalTime: new Date(booking.startTime).toISOString(),
      actualArrivalTime,
      arrivalStatus,
      bookingStatus: booking.status,
    };
  });

  const arrivalFilter: ArrivalFilter = filters.arrivalStatus || 'ALL';
  const filteredArrivals =
    arrivalFilter === 'ALL'
      ? allArrivalItems
      : allArrivalItems.filter((item) => item.arrivalStatus === arrivalFilter);

  const arrivedCount = allArrivalItems.filter((item) => item.arrivalStatus === 'ARRIVED').length;
  const pendingCount = allArrivalItems.filter((item) => item.arrivalStatus === 'EXPECTED').length;
  const noShowCount = allArrivalItems.filter((item) => item.arrivalStatus === 'NO_SHOW').length;

  return {
    date: startOfToday.toISOString(),
    lastUpdatedAt: now.toISOString(),
    summary: {
      todayTotalBookings,
      upcomingBookings,
      todayArrivals,
      activeCheckIns,
      availableSeats,
      occupancyPercentage,
      totalSeats,
      occupiedSeats,
      maintenanceSeats,
    },
    spaces: spaceOverviews,
    upcomingSchedule,
    arrivals: {
      filter: arrivalFilter,
      counts: {
        totalExpected: allArrivalItems.length,
        arrived: arrivedCount,
        pending: pendingCount,
        noShow: noShowCount,
      },
      items: filteredArrivals,
    },
  };
};

export const getUpcomingOperationsBookings = async (
  filters: OperationsBookingsFilters = {},
  referenceDate?: Date
): Promise<OperationsBookingsResult> => {
  const now = referenceDate ? new Date(referenceDate) : new Date();
  const sanitizedReference = filters.reference ? filters.reference.trim().toUpperCase() : null;
  const isReferenceSearch = Boolean(sanitizedReference);

  const targetDate = parseDateInput(filters.date);
  const dayStart = new Date(targetDate);
  dayStart.setHours(0, 0, 0, 0);

  const nextDayStart = new Date(dayStart);
  nextDayStart.setDate(nextDayStart.getDate() + 1);

  const upcomingOnly = filters.upcoming !== undefined ? filters.upcoming !== 'false' : !isReferenceSearch;
  const effectiveStatuses = filters.status
    ? filters.status.trim().toUpperCase() === 'ALL'
      ? Object.values(BOOKING_STATUS)
      : filters.status
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
    : isReferenceSearch
      ? Object.values(BOOKING_STATUS)
      : [BOOKING_STATUS.CONFIRMED];

  const activeSpaceQuery: Record<string, unknown> = { isActive: true };
  if (filters.workspaceId) {
    activeSpaceQuery._id = filters.workspaceId.trim();
  }
  const activeSpaces = await Space.find(activeSpaceQuery).select('_id').lean();
  const activeSpaceIds = activeSpaces.map((space) => space._id);

  const appliedDateStr = filters.date || !isReferenceSearch ? formatYmdLocal(dayStart) : null;

  if (activeSpaceIds.length === 0) {
    return {
      date: dayStart.toISOString(),
      lastUpdatedAt: now.toISOString(),
      filters: {
        date: appliedDateStr,
        statuses: effectiveStatuses,
        upcomingOnly,
        reference: sanitizedReference,
        workspaceId: filters.workspaceId || null,
      },
      total: 0,
      bookings: [],
    };
  }

  if (!isReferenceSearch && upcomingOnly && nextDayStart.getTime() <= now.getTime()) {
    return {
      date: dayStart.toISOString(),
      lastUpdatedAt: now.toISOString(),
      filters: {
        date: appliedDateStr,
        statuses: effectiveStatuses,
        upcomingOnly,
        reference: sanitizedReference,
        workspaceId: filters.workspaceId || null,
      },
      total: 0,
      bookings: [],
    };
  }

  const query: Record<string, unknown> = {
    space: { $in: activeSpaceIds },
    status: { $in: effectiveStatuses },
  };

  if (filters.date || !isReferenceSearch) {
    query.startTime = upcomingOnly
      ? dayStart.getTime() > now.getTime()
        ? { $gte: dayStart, $lt: nextDayStart }
        : { $gt: now, $lt: nextDayStart }
      : { $gte: dayStart, $lt: nextDayStart };
  }

  let normalizedHex: string | null = null;
  if (sanitizedReference) {
    normalizedHex = sanitizedReference.startsWith('BK-')
      ? sanitizedReference.slice(3)
      : sanitizedReference;

    if (!normalizedHex || !/^[0-9A-F]{1,24}$/.test(normalizedHex)) {
      return {
        date: dayStart.toISOString(),
        lastUpdatedAt: now.toISOString(),
        filters: {
          date: appliedDateStr,
          statuses: effectiveStatuses,
          upcomingOnly,
          reference: sanitizedReference,
          workspaceId: filters.workspaceId || null,
        },
        total: 0,
        bookings: [],
      };
    }

    query.$expr = {
      $regexMatch: {
        input: { $toString: '$_id' },
        regex: normalizedHex.length === 24 ? `^${normalizedHex}$` : normalizedHex,
        options: 'i',
      },
    };
  }

  const docs = await Booking.find(query)
    .sort({ startTime: 1, createdAt: 1 })
    .select('_id user space seat startTime endTime status')
    .populate('user', 'fullName')
    .populate('space', 'name floor')
    .populate('seat', 'seatCode')
    .lean();

  const mappedBookings: OperationalBookingItem[] = docs.map((booking) => {
    const id = booking._id.toString();
    const userDoc = booking.user as unknown as PopulatedName | undefined;
    const spaceDoc = booking.space as unknown as PopulatedName | undefined;
    const seatDoc = booking.seat as unknown as PopulatedName | undefined;

    return {
      id,
      bookingReference: formatBookingReference(id),
      studentName: userDoc?.fullName || 'Student',
      seatNumber: seatDoc?.seatCode || null,
      workspace: spaceDoc?.name || 'Study Space',
      workspaceFloor: spaceDoc?.floor || '',
      startTime: new Date(booking.startTime).toISOString(),
      endTime: new Date(booking.endTime).toISOString(),
      status: booking.status,
    };
  });

  const bookings = sanitizedReference
    ? mappedBookings.filter((item) => {
        if (sanitizedReference.startsWith('BK-')) {
          return item.bookingReference.includes(sanitizedReference);
        }
        return (
          item.bookingReference.includes(sanitizedReference) ||
          item.id.toUpperCase() === sanitizedReference
        );
      })
    : mappedBookings;

  return {
    date: dayStart.toISOString(),
    lastUpdatedAt: now.toISOString(),
    filters: {
      date: appliedDateStr,
      statuses: effectiveStatuses,
      upcomingOnly,
      reference: sanitizedReference,
      workspaceId: filters.workspaceId || null,
    },
    total: bookings.length,
    bookings,
  };
};

export interface MemberBookingSummary {
  id: string;
  bookingReference: string;
  workspace: string;
  seatNumber: string | null;
  startTime: string;
  endTime: string;
  status: string;
}

export interface MemberSearchItem {
  id: string;
  studentName: string;
  email: string;
  membershipId: string | null;
  membershipPlan: string | null;
  membershipStatus: string | null;
  validUntil: string | null;
  bookings: MemberBookingSummary[];
}

export interface OperationsMembersFilters {
  q?: string;
  page?: number;
  limit?: number;
}

export interface OperationsMembersResult {
  lastUpdatedAt: string;
  query: string | null;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  members: MemberSearchItem[];
}

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const searchOperationsMembers = async (
  filters: OperationsMembersFilters = {}
): Promise<OperationsMembersResult> => {
  const now = new Date();
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(50, Math.max(1, filters.limit ?? 10));
  const rawQuery = filters.q ? filters.q.trim() : '';
  const queryText = rawQuery.length > 0 ? rawQuery : null;

  // Ensure Membership schema is registered for populate
  void Membership;

  const userFilter: Record<string, unknown> = {
    role: ROLES.STUDENT,
    isActive: true,
  };

  if (queryText) {
    const escaped = escapeRegex(queryText);
    const orClauses: Record<string, unknown>[] = [
      { fullName: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
    ];

    const upperQ = queryText.toUpperCase();
    const hexPart = upperQ.startsWith('MEM-') ? upperQ.slice(4) : upperQ;
    if (hexPart.length > 0 && /^[0-9A-F]{1,24}$/.test(hexPart)) {
      const candidateSubs = await Subscription.find({
        $expr: {
          $regexMatch: {
            input: { $toString: '$_id' },
            regex: hexPart.length === 24 ? `^${hexPart}$` : hexPart,
            options: 'i',
          },
        },
      })
        .select('_id user')
        .lean();

      const matchedUserIds = candidateSubs
        .filter((sub) => {
          const subId = sub._id.toString();
          const formatted = formatMembershipId(subId);
          if (upperQ.startsWith('MEM-')) {
            return formatted.includes(upperQ);
          }
          return formatted.includes(upperQ) || subId.toUpperCase() === upperQ;
        })
        .map((sub) => sub.user);

      if (matchedUserIds.length > 0) {
        orClauses.push({ _id: { $in: matchedUserIds } });
      }
    }

    userFilter.$or = orClauses;
  }

  const total = await User.countDocuments(userFilter);
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  const skip = (page - 1) * limit;

  const users = await User.find(userFilter)
    .sort({ fullName: 1, _id: 1 })
    .skip(skip)
    .limit(limit)
    .select('_id fullName email')
    .lean();

  const userIds = users.map((u) => u._id);
  const activeSpaces = await Space.find({ isActive: true }).select('_id').lean();
  const activeSpaceIds = activeSpaces.map((s) => s._id);

  const [subscriptions, bookings] = await Promise.all([
    userIds.length
      ? Subscription.find({ user: { $in: userIds } })
          .sort({ endDate: -1, createdAt: -1 })
          .select('_id user membership status endDate')
          .populate('membership', 'name')
          .lean()
      : Promise.resolve([]),
    userIds.length && activeSpaceIds.length
      ? Booking.find({
          user: { $in: userIds },
          space: { $in: activeSpaceIds },
        })
          .sort({ startTime: -1, createdAt: -1 })
          .select('_id user space seat startTime endTime status')
          .populate('space', 'name')
          .populate('seat', 'seatCode')
          .lean()
      : Promise.resolve([]),
  ]);

  const subscriptionByUser = new Map<
    string,
    {
      membershipId: string;
      membershipPlan: string | null;
      membershipStatus: string;
      validUntil: string;
    }
  >();

  for (const sub of subscriptions) {
    const uid = sub.user.toString();
    const existing = subscriptionByUser.get(uid);
    if (!existing || sub.status === SUBSCRIPTION_STATUS.ACTIVE) {
      const planDoc = sub.membership as unknown as PopulatedName | undefined;
      subscriptionByUser.set(uid, {
        membershipId: formatMembershipId(sub._id.toString()),
        membershipPlan: planDoc?.name || null,
        membershipStatus: sub.status,
        validUntil: new Date(sub.endDate).toISOString(),
      });
    }
  }

  const bookingsByUser = new Map<string, MemberBookingSummary[]>();
  for (const booking of bookings) {
    const uid = booking.user.toString();
    const list = bookingsByUser.get(uid) || [];
    if (list.length >= 5) continue;

    const id = booking._id.toString();
    const spaceDoc = booking.space as unknown as PopulatedName | undefined;
    const seatDoc = booking.seat as unknown as PopulatedName | undefined;

    list.push({
      id,
      bookingReference: formatBookingReference(id),
      workspace: spaceDoc?.name || 'Study Space',
      seatNumber: seatDoc?.seatCode || null,
      startTime: new Date(booking.startTime).toISOString(),
      endTime: new Date(booking.endTime).toISOString(),
      status: booking.status,
    });
    bookingsByUser.set(uid, list);
  }

  const members: MemberSearchItem[] = users.map((user) => {
    const uid = user._id.toString();
    const subInfo = subscriptionByUser.get(uid);
    return {
      id: uid,
      studentName: user.fullName,
      email: user.email,
      membershipId: subInfo?.membershipId || null,
      membershipPlan: subInfo?.membershipPlan || null,
      membershipStatus: subInfo?.membershipStatus || null,
      validUntil: subInfo?.validUntil || null,
      bookings: bookingsByUser.get(uid) || [],
    };
  });

  return {
    lastUpdatedAt: now.toISOString(),
    query: queryText,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1 && totalPages > 0,
    },
    members,
  };
};

export interface MemberVerificationResult {
  memberId: string;
  studentName: string;
  membershipId: string | null;
  membershipPlan: string | null;
  accessHours: string | null;
  planStatus: string | null;
  currentStatus: string;
  startDate: string | null;
  endDate: string | null;
  eligible: boolean;
  reason: string | null;
  verifiedAt: string;
}

interface PopulatedMembershipPlan {
  name?: string;
  status?: string;
  accessHours?: string;
}

export const verifyMemberEligibility = async (
  memberId: string,
  referenceDate?: Date
): Promise<MemberVerificationResult> => {
  const now = referenceDate ? new Date(referenceDate) : new Date();

  const user = await User.findById(memberId)
    .select('_id fullName role isActive')
    .lean();

  if (!user || user.role !== ROLES.STUDENT) {
    throw new AppError('Student record not found.', 404);
  }

  const subscriptions = await Subscription.find({ user: user._id })
    .sort({ endDate: -1, createdAt: -1 })
    .select('_id membership status startDate endDate')
    .populate('membership', 'name status accessHours')
    .lean();

  // Prefer currently valid active subscription, then any active subscription, else most recent
  const preferredSubscription =
    subscriptions.find((sub) => {
      const plan = sub.membership as unknown as PopulatedMembershipPlan | undefined;
      return (
        sub.status === SUBSCRIPTION_STATUS.ACTIVE &&
        plan?.status === MEMBERSHIP_STATUS.ACTIVE &&
        new Date(sub.startDate) <= now &&
        new Date(sub.endDate) >= now
      );
    }) ||
    subscriptions.find((sub) => sub.status === SUBSCRIPTION_STATUS.ACTIVE) ||
    subscriptions[0];

  if (!user.isActive) {
    const planDoc = preferredSubscription?.membership as unknown as
      | PopulatedMembershipPlan
      | undefined;
    return {
      memberId: user._id.toString(),
      studentName: user.fullName,
      membershipId: preferredSubscription
        ? formatMembershipId(preferredSubscription._id.toString())
        : null,
      membershipPlan: planDoc?.name || null,
      accessHours: planDoc?.accessHours || null,
      planStatus: planDoc?.status || null,
      currentStatus: 'INACTIVE_ACCOUNT',
      startDate: preferredSubscription
        ? new Date(preferredSubscription.startDate).toISOString()
        : null,
      endDate: preferredSubscription
        ? new Date(preferredSubscription.endDate).toISOString()
        : null,
      eligible: false,
      reason: 'Student account is inactive.',
      verifiedAt: now.toISOString(),
    };
  }

  if (!preferredSubscription) {
    return {
      memberId: user._id.toString(),
      studentName: user.fullName,
      membershipId: null,
      membershipPlan: null,
      accessHours: null,
      planStatus: null,
      currentStatus: 'MISSING',
      startDate: null,
      endDate: null,
      eligible: false,
      reason: 'No membership subscription found for this student.',
      verifiedAt: now.toISOString(),
    };
  }

  const planDoc = preferredSubscription.membership as unknown as
    | PopulatedMembershipPlan
    | undefined;
  const startDate = new Date(preferredSubscription.startDate);
  const endDate = new Date(preferredSubscription.endDate);
  const membershipId = formatMembershipId(preferredSubscription._id.toString());

  let currentStatus = preferredSubscription.status;
  let eligible = false;
  let reason: string | null = null;

  if (preferredSubscription.status !== SUBSCRIPTION_STATUS.ACTIVE) {
    if (preferredSubscription.status === SUBSCRIPTION_STATUS.EXPIRED) {
      reason = 'Membership subscription has expired.';
    } else if (preferredSubscription.status === SUBSCRIPTION_STATUS.CANCELLED) {
      reason = 'Membership subscription has been cancelled.';
    } else if (preferredSubscription.status === SUBSCRIPTION_STATUS.PENDING) {
      reason = 'Membership subscription is pending activation.';
    } else {
      reason = 'Membership subscription is not active.';
    }
  } else if (!planDoc || planDoc.status !== MEMBERSHIP_STATUS.ACTIVE) {
    reason = 'Associated membership plan is inactive or unavailable.';
  } else if (startDate > now) {
    reason = 'Membership activation date has not started yet.';
  } else if (endDate < now) {
    currentStatus = SUBSCRIPTION_STATUS.EXPIRED;
    reason = 'Membership validity period has expired.';
  } else {
    eligible = true;
  }

  return {
    memberId: user._id.toString(),
    studentName: user.fullName,
    membershipId,
    membershipPlan: planDoc?.name || null,
    accessHours: planDoc?.accessHours || null,
    planStatus: planDoc?.status || null,
    currentStatus,
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    eligible,
    reason,
    verifiedAt: now.toISOString(),
  };
};
