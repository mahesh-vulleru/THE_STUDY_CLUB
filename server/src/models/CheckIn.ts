import mongoose, { Document, Schema, Types } from 'mongoose';
<<<<<<< HEAD
import { CHECK_IN_STATUS } from '../constants/statuses';

export interface ICheckIn extends Document {
  user?: Types.ObjectId;
  staff?: Types.ObjectId;
  checkInTime?: Date;
  checkOutTime?: Date;
  notes?: string;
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
=======

export interface ICheckIn extends Document {
  user: Types.ObjectId;
  student?: Types.ObjectId;
  booking?: Types.ObjectId;
  space?: Types.ObjectId;
  seat?: Types.ObjectId;
  staff?: Types.ObjectId;
  checkedInBy?: Types.ObjectId;
  checkedOutBy?: Types.ObjectId;
  status: string;
  checkInTime: Date;
  checkedInAt?: Date;
  checkOutTime?: Date;
  checkedOutAt?: Date;
  notes?: string;
>>>>>>> ce242946f8d50ddd4c535797a71d4bae208f2d74
  createdAt: Date;
  updatedAt: Date;
}

const checkInSchema = new Schema<ICheckIn>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    staff: { type: Schema.Types.ObjectId, ref: 'User' },
    checkInTime: { type: Date, default: Date.now },
    checkOutTime: { type: Date },
    notes: { type: String, trim: true, default: '' },
<<<<<<< HEAD
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    booking: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    space: { type: Schema.Types.ObjectId, ref: 'Space', required: true, index: true },
    seat: { type: Schema.Types.ObjectId, ref: 'Seat', index: true },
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
=======
>>>>>>> ce242946f8d50ddd4c535797a71d4bae208f2d74
  },
  { timestamps: true }
);

<<<<<<< HEAD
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

=======
>>>>>>> ce242946f8d50ddd4c535797a71d4bae208f2d74
export const CheckIn = mongoose.model<ICheckIn>('CheckIn', checkInSchema);
