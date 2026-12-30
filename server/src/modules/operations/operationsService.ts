import { AuditLog } from '../../models/AuditLog';
import { Booking } from '../../models/Booking';
import { CheckIn } from '../../models/CheckIn';
import { Membership } from '../../models/Membership';
import { Seat } from '../../models/Seat';
import { Space } from '../../models/Space';
import { Subscription } from '../../models/Subscription';
import { User } from '../../models/User';
import { ROLES, UserRole } from '../../constants/roles';
import {
  BOOKING_STATUS,
  CHECK_IN_STATUS,
  MEMBERSHIP_STATUS,
  SEAT_STATUS,
  SUBSCRIPTION_STATUS,
} from '../../constants/statuses';
import { AppError } from '../../utils/AppError';
import { canMarkNoShow } from './noShowService';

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
  activeCheckInId: string | null;
  checkedInAt: string | null;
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
  canMarkNoShow: boolean;
  actualArrivalTime: string | null;
  arrivalStatus: ArrivalStatus;
  bookingStatus: string;
  checkInId: string | null;
  checkedOutAt: string | null;
  durationMinutes: number | null;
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

  const [seats, subscriptions, checkInRecords, checkInLogs] = await Promise.all([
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
      ? CheckIn.find({ booking: { $in: arrivedBookingIds } })
          .sort({ checkedInAt: -1 })
          .select('_id booking checkedInAt checkedOutAt durationMinutes status')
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
  const activeCheckInIdByBookingId = new Map<string, string>();
  const checkOutMetaByBookingId = new Map<
    string,
    { checkedOutAt: string | null; durationMinutes: number | null }
  >();

  for (const record of checkInRecords) {
    const bId = record.booking.toString();
    if (!checkInTimeByBookingId.has(bId)) {
      checkInTimeByBookingId.set(bId, new Date(record.checkedInAt).toISOString());
    }
    if (record.status === CHECK_IN_STATUS.ACTIVE && !activeCheckInIdByBookingId.has(bId)) {
      activeCheckInIdByBookingId.set(bId, record._id.toString());
    }
    if (record.status === CHECK_IN_STATUS.COMPLETED && !checkOutMetaByBookingId.has(bId)) {
      checkOutMetaByBookingId.set(bId, {
        checkedOutAt: record.checkedOutAt ? new Date(record.checkedOutAt).toISOString() : null,
        durationMinutes: record.durationMinutes ?? null,
      });
    }
  }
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

    const checkOutMeta = checkOutMetaByBookingId.get(id);

    return {
      id,
      bookingReference: formatBookingReference(id),
      studentName: userDoc?.fullName || 'Student',
      membershipId: userId ? membershipByUserId.get(userId) || null : null,
      seatNumber: seatDoc?.seatCode || null,
      workspace: spaceDoc?.name || 'Study Space',
      expectedArrivalTime: new Date(booking.startTime).toISOString(),
      canMarkNoShow: canMarkNoShow(booking.status, booking.endTime, now),
      actualArrivalTime,
      arrivalStatus,
      bookingStatus: booking.status,
      checkInId:
        booking.status === BOOKING_STATUS.CHECKED_IN
          ? activeCheckInIdByBookingId.get(id) || null
          : null,
      checkedOutAt: checkOutMeta?.checkedOutAt || null,
      durationMinutes: checkOutMeta?.durationMinutes ?? null,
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

  const checkedInDocIds = docs
    .filter((doc) => doc.status === BOOKING_STATUS.CHECKED_IN)
    .map((doc) => doc._id);

  const activeCheckInsForDocs = checkedInDocIds.length
    ? await CheckIn.find({
        booking: { $in: checkedInDocIds },
        status: CHECK_IN_STATUS.ACTIVE,
      })
        .select('_id booking checkedInAt')
        .lean()
    : [];

  const activeCheckInMap = new Map<string, { id: string; checkedInAt: string }>();
  for (const ci of activeCheckInsForDocs) {
    activeCheckInMap.set(ci.booking.toString(), {
      id: ci._id.toString(),
      checkedInAt: new Date(ci.checkedInAt).toISOString(),
    });
  }

  const mappedBookings: OperationalBookingItem[] = docs.map((booking) => {
    const id = booking._id.toString();
    const userDoc = booking.user as unknown as PopulatedName | undefined;
    const spaceDoc = booking.space as unknown as PopulatedName | undefined;
    const seatDoc = booking.seat as unknown as PopulatedName | undefined;
    const activeCheckIn = activeCheckInMap.get(id);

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
      activeCheckInId: activeCheckIn?.id || null,
      checkedInAt: activeCheckIn?.checkedInAt || null,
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

export interface BookingVerificationResult {
  bookingId: string;
  bookingReference: string;
  studentName: string;
  workspace: string;
  seatNumber: string | null;
  startTime: string;
  endTime: string;
  bookingStatus: string;
  eligible: boolean;
  reasons: string[];
  reason: string | null;
  checks: {
    bookingStatusValid: boolean;
    withinArrivalWindow: boolean;
    membershipEligible: boolean;
    workspaceAvailable: boolean;
    seatAvailable: boolean;
  };
  membership: {
    membershipId: string | null;
    membershipPlan: string | null;
    currentStatus: string;
    eligible: boolean;
    reason: string | null;
  };
  verifiedAt: string;
}

interface PopulatedBookingUser {
  _id: { toString(): string };
  fullName?: string;
}

interface PopulatedBookingSpace {
  _id: { toString(): string };
  name?: string;
  isActive?: boolean;
  capacity?: number;
}

interface PopulatedBookingSeat {
  _id: { toString(): string };
  seatCode?: string;
  status?: string;
  space?: { toString(): string };
}

export const verifyBookingEligibility = async (
  bookingId: string,
  referenceDate?: Date
): Promise<BookingVerificationResult> => {
  const now = referenceDate ? new Date(referenceDate) : new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

  const booking = await Booking.findById(bookingId)
    .select('_id user space seat startTime endTime status')
    .populate('user', 'fullName')
    .populate('space', 'name isActive capacity')
    .populate('seat', 'seatCode status space')
    .lean();

  if (!booking) {
    throw new AppError('Booking not found.', 404);
  }

  const userDoc = booking.user as unknown as PopulatedBookingUser | null;
  const spaceDoc = booking.space as unknown as PopulatedBookingSpace | null;
  const seatDoc = booking.seat as unknown as PopulatedBookingSeat | null;

  const reasons: string[] = [];

  // 1. Booking status check
  let bookingStatusValid = true;
  if (booking.status === BOOKING_STATUS.CANCELLED) {
    bookingStatusValid = false;
    reasons.push('Booking has been cancelled.');
  } else if (booking.status === BOOKING_STATUS.CHECKED_IN) {
    bookingStatusValid = false;
    reasons.push('Student is already checked in for this booking.');
  } else if (booking.status === BOOKING_STATUS.COMPLETED) {
    bookingStatusValid = false;
    reasons.push('Booking has already been completed.');
  } else if (booking.status === BOOKING_STATUS.NO_SHOW) {
    bookingStatusValid = false;
    reasons.push('Booking has been marked as no-show.');
  } else if (booking.status !== BOOKING_STATUS.CONFIRMED) {
    bookingStatusValid = false;
    reasons.push('Booking status is not eligible for check-in.');
  }

  // 2. Booking date & permitted arrival time check
  const startTime = new Date(booking.startTime);
  const endTime = new Date(booking.endTime);
  let withinArrivalWindow = true;
  if (endTime <= now) {
    withinArrivalWindow = false;
    reasons.push('Booking slot has expired.');
  } else if (startTime >= startOfTomorrow) {
    withinArrivalWindow = false;
    reasons.push('Booking is scheduled for a future date.');
  }

  // 3. Student membership eligibility (reuse PR 07 verifyMemberEligibility)
  let membershipResult: MemberVerificationResult;
  if (userDoc?._id) {
    try {
      membershipResult = await verifyMemberEligibility(userDoc._id.toString(), now);
    } catch {
      membershipResult = {
        memberId: userDoc._id.toString(),
        studentName: userDoc.fullName || 'Student',
        membershipId: null,
        membershipPlan: null,
        accessHours: null,
        planStatus: null,
        currentStatus: 'MISSING',
        startDate: null,
        endDate: null,
        eligible: false,
        reason: 'Student account is not eligible for membership verification.',
        verifiedAt: now.toISOString(),
      };
    }
  } else {
    membershipResult = {
      memberId: '',
      studentName: 'Student',
      membershipId: null,
      membershipPlan: null,
      accessHours: null,
      planStatus: null,
      currentStatus: 'MISSING',
      startDate: null,
      endDate: null,
      eligible: false,
      reason: 'Student account associated with this booking was not found.',
      verifiedAt: now.toISOString(),
    };
  }

  const membershipEligible = membershipResult.eligible;
  if (!membershipEligible) {
    reasons.push(membershipResult.reason || 'Student membership is ineligible.');
  }

  // 4. Workspace availability check
  let workspaceAvailable = true;
  if (!spaceDoc || !spaceDoc.isActive) {
    workspaceAvailable = false;
    reasons.push('Assigned workspace is inactive or unavailable.');
  } else if (!booking.seat) {
    const [spaceSeatsCount, maintenanceCount, activeCheckInsCount] = await Promise.all([
      Seat.countDocuments({ space: spaceDoc._id }),
      Seat.countDocuments({ space: spaceDoc._id, status: SEAT_STATUS.MAINTENANCE }),
      Booking.countDocuments({
        _id: { $ne: booking._id },
        space: spaceDoc._id,
        status: BOOKING_STATUS.CHECKED_IN,
      }),
    ]);

    const operationalCapacity =
      spaceSeatsCount > 0 ? spaceSeatsCount - maintenanceCount : spaceDoc.capacity || 0;

    if (operationalCapacity <= 0 || activeCheckInsCount >= operationalCapacity) {
      workspaceAvailable = false;
      reasons.push('Assigned workspace is currently at full capacity.');
    }
  }

  // 5. Assigned seat availability check
  let seatAvailable = true;
  if (booking.seat) {
    if (!seatDoc) {
      seatAvailable = false;
      reasons.push('Assigned seat record no longer exists.');
    } else if (spaceDoc && seatDoc.space?.toString() !== spaceDoc._id.toString()) {
      seatAvailable = false;
      reasons.push('Assigned seat does not belong to the booking workspace.');
    } else if (seatDoc.status === SEAT_STATUS.MAINTENANCE) {
      seatAvailable = false;
      reasons.push('Assigned seat is currently blocked for maintenance.');
    } else if (seatDoc.status === SEAT_STATUS.OCCUPIED) {
      seatAvailable = false;
      reasons.push('Assigned seat is currently occupied.');
    } else if (
      seatDoc.status !== SEAT_STATUS.AVAILABLE &&
      seatDoc.status !== SEAT_STATUS.RESERVED
    ) {
      seatAvailable = false;
      reasons.push('Assigned seat is unavailable.');
    } else {
      const seatOccupiedByCheckIn = await Booking.exists({
        _id: { $ne: booking._id },
        seat: seatDoc._id,
        status: BOOKING_STATUS.CHECKED_IN,
      });
      if (seatOccupiedByCheckIn) {
        seatAvailable = false;
        reasons.push('Assigned seat is currently occupied by an active check-in.');
      }
    }
  }

  const id = booking._id.toString();
  return {
    bookingId: id,
    bookingReference: formatBookingReference(id),
    studentName: userDoc?.fullName || 'Student',
    workspace: spaceDoc?.name || 'Study Space',
    seatNumber: seatDoc?.seatCode || null,
    startTime: startTime.toISOString(),
    endTime: endTime.toISOString(),
    bookingStatus: booking.status,
    eligible: reasons.length === 0,
    reasons,
    reason: reasons[0] || null,
    checks: {
      bookingStatusValid,
      withinArrivalWindow,
      membershipEligible,
      workspaceAvailable,
      seatAvailable,
    },
    membership: {
      membershipId: membershipResult.membershipId,
      membershipPlan: membershipResult.membershipPlan,
      currentStatus: membershipResult.currentStatus,
      eligible: membershipResult.eligible,
      reason: membershipResult.reason,
    },
    verifiedAt: now.toISOString(),
  };
};

export interface StudentCheckInResult {
  checkIn: {
    id: string;
    studentId: string;
    bookingId: string;
    bookingReference: string;
    spaceId: string;
    seatId: string | null;
    checkedInBy: string;
    checkedInAt: string;
    status: string;
  };
}

export const performStudentCheckIn = async (
  bookingId: string,
  staffId: string,
  referenceDate?: Date
): Promise<StudentCheckInResult> => {
  const now = referenceDate ? new Date(referenceDate) : new Date();

  const booking = await Booking.findById(bookingId)
    .select('_id user space seat status startTime endTime')
    .lean();

  if (!booking) {
    throw new AppError('Booking not found.', 404);
  }

  const [existingBookingCheckIn, existingStudentCheckIn, otherCheckedInBooking] =
    await Promise.all([
      CheckIn.exists({
        booking: booking._id,
        status: CHECK_IN_STATUS.ACTIVE,
      }),
      CheckIn.exists({
        student: booking.user,
        status: CHECK_IN_STATUS.ACTIVE,
      }),
      Booking.exists({
        _id: { $ne: booking._id },
        user: booking.user,
        status: BOOKING_STATUS.CHECKED_IN,
      }),
    ]);

  if (booking.status === BOOKING_STATUS.CHECKED_IN || existingBookingCheckIn) {
    throw new AppError('Student is already checked in for this booking.', 409);
  }

  if (existingStudentCheckIn || otherCheckedInBooking) {
    throw new AppError('Student already has an active check-in.', 409);
  }

  if (booking.seat) {
    const [existingSeatCheckIn, otherSeatCheckedInBooking, seatDoc] = await Promise.all([
      CheckIn.exists({
        seat: booking.seat,
        status: CHECK_IN_STATUS.ACTIVE,
      }),
      Booking.exists({
        _id: { $ne: booking._id },
        seat: booking.seat,
        status: BOOKING_STATUS.CHECKED_IN,
      }),
      Seat.findById(booking.seat).select('status').lean(),
    ]);

    if (
      existingSeatCheckIn ||
      otherSeatCheckedInBooking ||
      seatDoc?.status === SEAT_STATUS.OCCUPIED
    ) {
      throw new AppError('Assigned seat is already occupied by an active check-in.', 409);
    }
  }

  // Revalidate membership and booking eligibility using PR 07 + PR 08 services
  const verification = await verifyBookingEligibility(bookingId, now);
  if (!verification.eligible) {
    throw new AppError(
      verification.reason || 'Booking is not eligible for check-in.',
      400,
      verification.reasons.map((message) => ({ message }))
    );
  }

  // Atomically claim the CONFIRMED booking
  const updatedBooking = await Booking.findOneAndUpdate(
    {
      _id: booking._id,
      status: BOOKING_STATUS.CONFIRMED,
    },
    { $set: { status: BOOKING_STATUS.CHECKED_IN } },
    { new: true }
  );

  if (!updatedBooking) {
    throw new AppError('Booking is no longer available for check-in.', 409);
  }

  // Atomically occupy the assigned seat if one is linked
  let previousSeatStatus: string | null = null;
  if (booking.seat) {
    const seatBefore = await Seat.findOneAndUpdate(
      {
        _id: booking.seat,
        status: { $in: [SEAT_STATUS.AVAILABLE, SEAT_STATUS.RESERVED] },
      },
      { $set: { status: SEAT_STATUS.OCCUPIED } },
      { new: false }
    );

    if (!seatBefore) {
      await Booking.updateOne(
        { _id: booking._id, status: BOOKING_STATUS.CHECKED_IN },
        { $set: { status: BOOKING_STATUS.CONFIRMED } }
      );
      throw new AppError('Assigned seat is no longer available for check-in.', 409);
    }

    previousSeatStatus = seatBefore.status;
  }

  let checkInRecord;
  try {
    checkInRecord = await CheckIn.create({
      student: booking.user,
      booking: booking._id,
      space: booking.space,
      ...(booking.seat && { seat: booking.seat }),
      checkedInBy: staffId,
      checkedInAt: now,
      status: CHECK_IN_STATUS.ACTIVE,
    });
  } catch (err: unknown) {
    await Booking.updateOne(
      { _id: booking._id, status: BOOKING_STATUS.CHECKED_IN },
      { $set: { status: BOOKING_STATUS.CONFIRMED } }
    );
    if (booking.seat && previousSeatStatus) {
      await Seat.updateOne(
        { _id: booking.seat, status: SEAT_STATUS.OCCUPIED },
        { $set: { status: previousSeatStatus } }
      );
    }

    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: number }).code === 11000
    ) {
      const keyPattern = (err as { keyPattern?: Record<string, unknown> }).keyPattern;
      if (keyPattern?.booking) {
        throw new AppError('Student is already checked in for this booking.', 409);
      }
      if (keyPattern?.seat) {
        throw new AppError('Assigned seat is already occupied by an active check-in.', 409);
      }
      throw new AppError('Student already has an active check-in.', 409);
    }
    throw err;
  }

  await AuditLog.create({
    actor: staffId,
    action: 'BOOKING_CHECK_IN',
    resource: 'Booking',
    resourceId: booking._id.toString(),
    metadata: {
      checkInId: checkInRecord._id.toString(),
      studentId: booking.user.toString(),
      seatId: booking.seat ? booking.seat.toString() : null,
      checkedInAt: now.toISOString(),
    },
    createdAt: now,
  });

  return {
    checkIn: {
      id: checkInRecord._id.toString(),
      studentId: booking.user.toString(),
      bookingId: booking._id.toString(),
      bookingReference: formatBookingReference(booking._id.toString()),
      spaceId: booking.space.toString(),
      seatId: booking.seat ? booking.seat.toString() : null,
      checkedInBy: staffId,
      checkedInAt: now.toISOString(),
      status: checkInRecord.status,
    },
  };
};

export interface StudentCheckOutResult {
  checkIn: {
    id: string;
    studentId: string;
    bookingId: string;
    bookingReference: string;
    spaceId: string;
    seatId: string | null;
    checkedInBy: string;
    checkedOutBy: string;
    checkedInAt: string;
    checkedOutAt: string;
    durationMinutes: number;
    durationSeconds: number;
    status: string;
  };
}

export const performStudentCheckOut = async (
  checkInId: string,
  staffId: string,
  referenceDate?: Date
): Promise<StudentCheckOutResult> => {
  const now = referenceDate ? new Date(referenceDate) : new Date();

  const existing = await CheckIn.findById(checkInId)
    .select('_id student booking space seat checkedInBy checkedInAt status')
    .lean();

  if (!existing) {
    throw new AppError('Check-in record not found.', 404);
  }

  const studentUser = await User.findById(existing.student).select('role').lean();
  if (!studentUser || studentUser.role !== ROLES.STUDENT) {
    throw new AppError('Check-in record not found.', 404);
  }

  if (existing.status !== CHECK_IN_STATUS.ACTIVE) {
    throw new AppError(
      'Student is already checked out or check-in is no longer active.',
      409
    );
  }

  const checkedInAt = new Date(existing.checkedInAt);
  const durationMs = Math.max(0, now.getTime() - checkedInAt.getTime());
  const durationMinutes = Math.round(durationMs / 60000);
  const durationSeconds = Math.round(durationMs / 1000);

  // Atomically transition ACTIVE check-in -> COMPLETED
  const updatedCheckIn = await CheckIn.findOneAndUpdate(
    {
      _id: existing._id,
      status: CHECK_IN_STATUS.ACTIVE,
    },
    {
      $set: {
        status: CHECK_IN_STATUS.COMPLETED,
        checkedOutAt: now,
        checkedOutBy: staffId,
        durationMinutes,
      },
    },
    { new: true }
  );

  if (!updatedCheckIn) {
    throw new AppError('Check-in has already been checked out.', 409);
  }

  // Update booking attendance status to COMPLETED
  await Booking.updateOne(
    { _id: existing.booking, status: BOOKING_STATUS.CHECKED_IN },
    { $set: { status: BOOKING_STATUS.COMPLETED } }
  );

  // Release seat only if currently OCCUPIED (preserve MAINTENANCE or RESERVED states)
  if (existing.seat) {
    await Seat.updateOne(
      { _id: existing.seat, status: SEAT_STATUS.OCCUPIED },
      { $set: { status: SEAT_STATUS.AVAILABLE } }
    );
  }

  await AuditLog.create({
    actor: staffId,
    action: 'BOOKING_CHECK_OUT',
    resource: 'CheckIn',
    resourceId: existing._id.toString(),
    metadata: {
      bookingId: existing.booking.toString(),
      studentId: existing.student.toString(),
      seatId: existing.seat ? existing.seat.toString() : null,
      checkedOutAt: now.toISOString(),
      durationMinutes,
    },
    createdAt: now,
  });

  return {
    checkIn: {
      id: updatedCheckIn._id.toString(),
      studentId: existing.student.toString(),
      bookingId: existing.booking.toString(),
      bookingReference: formatBookingReference(existing.booking.toString()),
      spaceId: existing.space.toString(),
      seatId: existing.seat ? existing.seat.toString() : null,
      checkedInBy: existing.checkedInBy.toString(),
      checkedOutBy: staffId,
      checkedInAt: checkedInAt.toISOString(),
      checkedOutAt: now.toISOString(),
      durationMinutes,
      durationSeconds,
      status: updatedCheckIn.status,
    },
  };
};

export interface AttendanceHistoryFilters {
  q?: string;
  from?: string;
  to?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface AttendanceHistoryRecord {
  id: string;
  bookingId: string;
  bookingReference: string;
  studentId: string;
  studentName: string;
  membershipId: string | null;
  workspace: string;
  seatNumber: string | null;
  checkedInAt: string;
  checkedOutAt: string | null;
  durationMinutes: number | null;
  status: string;
  attendanceStatus: 'CHECKED_IN' | 'CHECKED_OUT';
  checkedInByName: string | null;
  checkedOutByName: string | null;
}

export interface AttendanceHistoryResult {
  lastUpdatedAt: string;
  filters: {
    q: string | null;
    from: string | null;
    to: string | null;
    status: string;
  };
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  records: AttendanceHistoryRecord[];
}

export const getAttendanceHistory = async (
  filters: AttendanceHistoryFilters = {},
  viewer: { id: string; role: UserRole }
): Promise<AttendanceHistoryResult> => {
  const now = new Date();
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(50, Math.max(1, filters.limit ?? 10));
  const rawQuery = filters.q ? filters.q.trim() : '';
  const queryText = rawQuery.length > 0 ? rawQuery : null;

  const rawStatus = filters.status ? filters.status.trim().toUpperCase() : 'ALL';
  let mappedStatus: string | null = null;
  if (rawStatus === 'ACTIVE' || rawStatus === 'CHECKED_IN') {
    mappedStatus = CHECK_IN_STATUS.ACTIVE;
  } else if (rawStatus === 'COMPLETED' || rawStatus === 'CHECKED_OUT') {
    mappedStatus = CHECK_IN_STATUS.COMPLETED;
  }

  const fromDate = filters.from ? parseDateInput(filters.from) : null;
  if (fromDate) fromDate.setHours(0, 0, 0, 0);

  const toDate = filters.to ? parseDateInput(filters.to) : null;
  if (toDate) toDate.setHours(23, 59, 59, 999);

  const emptyResult = (appliedStatus: string): AttendanceHistoryResult => ({
    lastUpdatedAt: now.toISOString(),
    filters: {
      q: queryText,
      from: filters.from ? filters.from.trim() : null,
      to: filters.to ? filters.to.trim() : null,
      status: appliedStatus,
    },
    pagination: {
      page,
      limit,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPrevPage: false,
    },
    records: [],
  });

  const activeSpaces = await Space.find({ isActive: true }).select('_id').lean();
  const activeSpaceIds = activeSpaces.map((s) => s._id);
  if (activeSpaceIds.length === 0) {
    return emptyResult(rawStatus);
  }

  const studentQuery: Record<string, unknown> = {
    role: ROLES.STUDENT,
  };

  if (queryText) {
    const escaped = escapeRegex(queryText);
    const orClauses: Record<string, unknown>[] = [
      { fullName: { $regex: escaped, $options: 'i' } },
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

      const matchedSubUserIds = candidateSubs
        .filter((sub) => {
          const subId = sub._id.toString();
          const formatted = formatMembershipId(subId);
          if (upperQ.startsWith('MEM-')) {
            return formatted.includes(upperQ);
          }
          return formatted.includes(upperQ) || subId.toUpperCase() === upperQ;
        })
        .map((sub) => sub.user);

      if (matchedSubUserIds.length > 0) {
        orClauses.push({ _id: { $in: matchedSubUserIds } });
      }
    }

    studentQuery.$or = orClauses;
  }

  const matchingStudents = await User.find(studentQuery).select('_id').lean();
  const matchingStudentIds = matchingStudents.map((s) => s._id);
  if (matchingStudentIds.length === 0) {
    return emptyResult(rawStatus);
  }

  const checkInQuery: Record<string, unknown> = {
    space: { $in: activeSpaceIds },
    student: { $in: matchingStudentIds },
  };

  if (mappedStatus) {
    checkInQuery.status = mappedStatus;
  }

  if (fromDate || toDate) {
    checkInQuery.checkedInAt = {
      ...(fromDate && { $gte: fromDate }),
      ...(toDate && { $lte: toDate }),
    };
  }

  const total = await CheckIn.countDocuments(checkInQuery);
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  const skip = (page - 1) * limit;

  const docs = await CheckIn.find(checkInQuery)
    .sort({ checkedInAt: -1, createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .select(
      '_id student booking space seat checkedInBy checkedOutBy checkedInAt checkedOutAt durationMinutes status'
    )
    .populate('student', 'fullName')
    .populate('space', 'name')
    .populate('seat', 'seatCode')
    .populate('checkedInBy', 'fullName')
    .populate('checkedOutBy', 'fullName')
    .lean();

  const pageStudentIds = Array.from(
    new Set(
      docs
        .map((doc) => {
          const s = doc.student as unknown as PopulatedName | undefined;
          return s?._id?.toString();
        })
        .filter((id): id is string => Boolean(id))
    )
  );

  const subscriptions = pageStudentIds.length
    ? await Subscription.find({ user: { $in: pageStudentIds } })
        .sort({ endDate: -1, createdAt: -1 })
        .select('_id user status')
        .lean()
    : [];

  const membershipByUserId = new Map<string, string>();
  for (const sub of subscriptions) {
    const uid = sub.user.toString();
    const existing = membershipByUserId.get(uid);
    if (!existing || sub.status === SUBSCRIPTION_STATUS.ACTIVE) {
      membershipByUserId.set(uid, formatMembershipId(sub._id.toString()));
    }
  }

  const isManagerOrAdmin =
    viewer.role === ROLES.MANAGER ||
    viewer.role === ROLES.ADMIN ||
    viewer.role === ROLES.SUPER_ADMIN;

  const records: AttendanceHistoryRecord[] = docs.map((doc) => {
    const studentDoc = doc.student as unknown as PopulatedName | undefined;
    const spaceDoc = doc.space as unknown as PopulatedName | undefined;
    const seatDoc = doc.seat as unknown as PopulatedName | undefined;
    const checkedInByDoc = doc.checkedInBy as unknown as PopulatedName | undefined;
    const checkedOutByDoc = doc.checkedOutBy as unknown as PopulatedName | undefined;

    const studentId = studentDoc?._id?.toString() || '';
    const bookingId = doc.booking.toString();
    const checkedInById = checkedInByDoc?._id?.toString();
    const checkedOutById = checkedOutByDoc?._id?.toString();

    const canViewCheckInActor =
      isManagerOrAdmin || (checkedInById ? checkedInById === viewer.id : false);
    const canViewCheckOutActor =
      isManagerOrAdmin || (checkedOutById ? checkedOutById === viewer.id : false);

    return {
      id: doc._id.toString(),
      bookingId,
      bookingReference: formatBookingReference(bookingId),
      studentId,
      studentName: studentDoc?.fullName || 'Student',
      membershipId: studentId ? membershipByUserId.get(studentId) || null : null,
      workspace: spaceDoc?.name || 'Study Space',
      seatNumber: seatDoc?.seatCode || null,
      checkedInAt: new Date(doc.checkedInAt).toISOString(),
      checkedOutAt: doc.checkedOutAt ? new Date(doc.checkedOutAt).toISOString() : null,
      durationMinutes: doc.durationMinutes ?? null,
      status: doc.status,
      attendanceStatus:
        doc.status === CHECK_IN_STATUS.ACTIVE ? 'CHECKED_IN' : 'CHECKED_OUT',
      checkedInByName:
        canViewCheckInActor && checkedInByDoc?.fullName ? checkedInByDoc.fullName : null,
      checkedOutByName:
        canViewCheckOutActor && checkedOutByDoc?.fullName ? checkedOutByDoc.fullName : null,
    };
  });

  return {
    lastUpdatedAt: now.toISOString(),
    filters: {
      q: queryText,
      from: filters.from ? filters.from.trim() : null,
      to: filters.to ? filters.to.trim() : null,
      status: rawStatus,
    },
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1 && totalPages > 0,
    },
    records,
  };
};
