import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IWaitlistEntry extends Document {
  user: Types.ObjectId;
  space: Types.ObjectId;
  startTime: Date;
  endTime: Date;
  status: 'WAITING' | 'NOTIFIED' | 'CANCELLED';
  createdAt: Date;
  updatedAt: Date;
}

const waitlistEntrySchema = new Schema<IWaitlistEntry>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    space: { type: Schema.Types.ObjectId, ref: 'Space', required: true, index: true },
    startTime: { type: Date, required: true, index: true },
    endTime: { type: Date, required: true },
    status: {
      type: String,
      enum: ['WAITING', 'NOTIFIED', 'CANCELLED'],
      default: 'WAITING',
      index: true,
    },
  },
  { timestamps: true }
);

waitlistEntrySchema.index({ space: 1, status: 1, startTime: 1, endTime: 1 });

export const WaitlistEntry = mongoose.model<IWaitlistEntry>('WaitlistEntry', waitlistEntrySchema);
