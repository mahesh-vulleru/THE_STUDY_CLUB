import mongoose, { Document, Schema, Types } from 'mongoose';
import { SUBSCRIPTION_STATUS } from '../constants/statuses';

export interface ISubscription extends Document {
  user: Types.ObjectId;
  membership: Types.ObjectId;
  startDate: Date;
  endDate: Date;
  status: string;
  autoRenew: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionSchema = new Schema<ISubscription>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    membership: { type: Schema.Types.ObjectId, ref: 'Membership', required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: {
      type: String,
      enum: Object.values(SUBSCRIPTION_STATUS),
      default: SUBSCRIPTION_STATUS.PENDING,
      index: true,
    },
    autoRenew: { type: Boolean, default: false },
  },
  { timestamps: true }
);

subscriptionSchema.index({ user: 1, status: 1 });

export const Subscription = mongoose.model<ISubscription>('Subscription', subscriptionSchema);
