import mongoose, { Document, Schema, Types } from 'mongoose';
import { CHECK_IN_STATUS } from '../constants/statuses';

export interface ICheckIn extends Document {
  student: Types.ObjectId;
  booking: Types.ObjectId;
  space: Types.ObjectId;
  seat?: Types.ObjectId;
  checkedInBy: Types.ObjectId;
  checkedInAt: Date;
  checkedOutBy?: Types.ObjectId | null;
  checkedOutAt?: Date | null;
  durationMinutes?: number | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

const checkInSchema = new Schema<ICheckIn>(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    booking: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    space: { type: Schema.Types.ObjectId, ref: 'Space', required: true, index: true },
    seat: { type: Schema.Types.ObjectId, ref: 'Seat' },
    checkedInBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    checkedInAt: { type: Date, required: true, default: Date.now },
    checkedOutBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    checkedOutAt: { type: Date, default: null },
    durationMinutes: { type: Number, default: null, min: 0 },
    status: {
      type: String,
      enum: Object.values(CHECK_IN_STATUS),
      default: CHECK_IN_STATUS.ACTIVE,
      index: true,
    },
  },
  { timestamps: true }
);

// Atomic database enforcement against duplicate active check-ins per booking or student
checkInSchema.index(
  { booking: 1 },
  {
    name: 'uniq_active_booking_checkin',
    unique: true,
    partialFilterExpression: { status: CHECK_IN_STATUS.ACTIVE },
  }
);
checkInSchema.index(
  { student: 1 },
  {
    name: 'uniq_active_student_checkin',
    unique: true,
    partialFilterExpression: { status: CHECK_IN_STATUS.ACTIVE },
  }
);
checkInSchema.index(
  { seat: 1 },
  {
    name: 'uniq_active_seat_checkin',
    unique: true,
    partialFilterExpression: {
      status: CHECK_IN_STATUS.ACTIVE,
      seat: { $type: 'objectId' },
    },
  }
);

export const CheckIn = mongoose.model<ICheckIn>('CheckIn', checkInSchema);
