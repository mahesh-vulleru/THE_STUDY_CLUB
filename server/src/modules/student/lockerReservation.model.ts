import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ILockerReservation extends Document {
  user: Types.ObjectId;
  lockerCode: string;
  startDate: Date;
  endDate: Date;
  status: 'ACTIVE' | 'CANCELLED' | 'EXPIRED';
  createdAt: Date;
}

const lockerReservationSchema = new Schema<ILockerReservation>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    lockerCode: { type: String, required: true, uppercase: true, trim: true, index: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['ACTIVE', 'CANCELLED', 'EXPIRED'],
      default: 'ACTIVE',
      index: true,
    },
  },
  { timestamps: true }
);

export const LOCKER_CODES = Array.from({ length: 20 }, (_, i) => `L-${String(i + 1).padStart(2, '0')}`);

export const LockerReservation = mongoose.model<ILockerReservation>(
  'LockerReservation',
  lockerReservationSchema
);
