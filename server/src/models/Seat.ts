import mongoose, { Document, Schema, Types } from 'mongoose';
import { SEAT_STATUS } from '../constants/statuses';

export interface ISeat extends Document {
  space: Types.ObjectId;
  seatCode: string;
  hasPowerOutlet: boolean;
  isQuietZone: boolean;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

const seatSchema = new Schema<ISeat>(
  {
    space: { type: Schema.Types.ObjectId, ref: 'Space', required: true, index: true },
    seatCode: { type: String, required: true, trim: true },
    hasPowerOutlet: { type: Boolean, default: true },
    isQuietZone: { type: Boolean, default: false },
    status: {
      type: String,
      enum: Object.values(SEAT_STATUS),
      default: SEAT_STATUS.AVAILABLE,
      index: true,
    },
  },
  { timestamps: true }
);

seatSchema.index({ space: 1, seatCode: 1 }, { unique: true });

export const Seat = mongoose.model<ISeat>('Seat', seatSchema);
