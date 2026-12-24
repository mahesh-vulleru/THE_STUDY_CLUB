import mongoose, { Document, Schema, Types } from 'mongoose';
import { BOOKING_STATUS } from '../constants/statuses';

export interface IBooking extends Document {
  user: Types.ObjectId;
  space: Types.ObjectId;
  seat?: Types.ObjectId;
  startTime: Date;
  endTime: Date;
  status: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const bookingSchema = new Schema<IBooking>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    space: { type: Schema.Types.ObjectId, ref: 'Space', required: true, index: true },
    seat: { type: Schema.Types.ObjectId, ref: 'Seat' },
    startTime: { type: Date, required: true, index: true },
    endTime: { type: Date, required: true },
    status: {
      type: String,
      enum: Object.values(BOOKING_STATUS),
      default: BOOKING_STATUS.CONFIRMED,
      index: true,
    },
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

export const Booking = mongoose.model<IBooking>('Booking', bookingSchema);
