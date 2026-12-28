import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IEventRsvp extends Document {
  event: Types.ObjectId;
  user: Types.ObjectId;
  status: 'CONFIRMED' | 'CANCELLED' | 'ATTENDED';
  createdAt: Date;
  updatedAt: Date;
}

const eventRsvpSchema = new Schema<IEventRsvp>(
  {
    event: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: ['CONFIRMED', 'CANCELLED', 'ATTENDED'],
      default: 'CONFIRMED',
      index: true,
    },
  },
  { timestamps: true }
);

eventRsvpSchema.index({ event: 1, user: 1 }, { unique: true });

export const EventRsvp = mongoose.model<IEventRsvp>('EventRsvp', eventRsvpSchema);
