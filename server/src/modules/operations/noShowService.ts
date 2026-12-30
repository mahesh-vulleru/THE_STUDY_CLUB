import { BOOKING_STATUS } from '../../constants/statuses';
import { AuditLog } from '../../models/AuditLog';
import { Booking } from '../../models/Booking';
import { CheckIn } from '../../models/CheckIn';
import { AppError } from '../../utils/AppError';

export const canMarkNoShow = (status: string, endTime: Date, now: Date) =>
  status === BOOKING_STATUS.CONFIRMED && endTime <= now;

export async function markNoShow(bookingId: string, actor: string, reason: string) {
  const booking = await Booking.findById(bookingId).select('status endTime').lean();
  if (!booking) throw new AppError('Booking not found.', 404);
  const now = new Date();
  if (!canMarkNoShow(booking.status, booking.endTime, now) ||
      await CheckIn.exists({ booking: bookingId })) {
    throw new AppError('Only expired confirmed bookings without a check-in qualify.', 409);
  }

  const updated = await Booking.findOneAndUpdate(
    { _id: bookingId, status: BOOKING_STATUS.CONFIRMED, endTime: booking.endTime },
    { $set: { status: BOOKING_STATUS.NO_SHOW } },
    { new: true }
  );
  if (!updated) throw new AppError('Booking changed. Refresh and try again.', 409);

  try {
    await AuditLog.create({
      actor,
      action: 'BOOKING_NO_SHOW',
      resource: 'Booking',
      resourceId: bookingId,
      metadata: { reason: reason.trim() },
    });
  } catch (error) {
    await Booking.updateOne(
      { _id: bookingId, status: BOOKING_STATUS.NO_SHOW, updatedAt: updated.updatedAt },
      { $set: { status: BOOKING_STATUS.CONFIRMED } }
    );
    throw error;
  }
  return { bookingId, status: updated.status };
}
