import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISupportTicket extends Document {
  user: Types.ObjectId;
  category: 'PAYMENT' | 'BOOKING' | 'MEMBERSHIP' | 'FACILITY' | 'OTHER';
  subject: string;
  message: string;
  paymentRef?: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  createdAt: Date;
  updatedAt: Date;
}

const supportTicketSchema = new Schema<ISupportTicket>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: {
      type: String,
      enum: ['PAYMENT', 'BOOKING', 'MEMBERSHIP', 'FACILITY', 'OTHER'],
      default: 'PAYMENT',
    },
    subject: { type: String, required: true, trim: true, maxlength: 140 },
    message: { type: String, required: true, trim: true, maxlength: 1500 },
    paymentRef: { type: String, trim: true, maxlength: 80 },
    status: {
      type: String,
      enum: ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'],
      default: 'OPEN',
      index: true,
    },
  },
  { timestamps: true }
);

export const SupportTicket = mongoose.model<ISupportTicket>('SupportTicket', supportTicketSchema);
