import mongoose, { Document, Schema, Types } from 'mongoose';
import { PAYMENT_STATUS } from '../constants/statuses';

export interface IPayment extends Document {
  user: Types.ObjectId;
  subscription?: Types.ObjectId;
  booking?: Types.ObjectId;
  amount: number;
  currency: string;
  method: string;
  transactionRef?: string;
  status: string;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    subscription: { type: Schema.Types.ObjectId, ref: 'Subscription' },
    booking: { type: Schema.Types.ObjectId, ref: 'Booking' },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    method: { type: String, default: 'UPI' },
    transactionRef: { type: String, trim: true, index: true },
    status: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
      index: true,
    },
    paidAt: { type: Date },
  },
  { timestamps: true }
);

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
