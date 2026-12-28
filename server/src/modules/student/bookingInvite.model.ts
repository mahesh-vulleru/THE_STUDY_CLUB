import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IBookingInvite extends Document {
  booking: Types.ObjectId;
  host: Types.ObjectId;
  inviteeEmail: string;
  inviteeUser?: Types.ObjectId;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  createdAt: Date;
}

const bookingInviteSchema = new Schema<IBookingInvite>(
  {
    booking: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    host: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    inviteeEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    inviteeUser: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'DECLINED'],
      default: 'PENDING',
      index: true,
    },
  },
  { timestamps: true }
);

bookingInviteSchema.index({ booking: 1, inviteeEmail: 1 }, { unique: true });

export const BookingInvite = mongoose.model<IBookingInvite>('BookingInvite', bookingInviteSchema);
