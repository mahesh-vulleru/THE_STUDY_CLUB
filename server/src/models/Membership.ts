import mongoose, { Document, Schema } from 'mongoose';
import { MEMBERSHIP_STATUS } from '../constants/statuses';

export interface IMembership extends Document {
  name: string;
  slug: string;
  tagline: string;
  description: string;
  priceMonthly: number;
  priceQuarterly?: number;
  currency: string;
  features: string[];
  accessHours: string;
  isPopular: boolean;
  status: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const membershipSchema = new Schema<IMembership>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    tagline: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    priceMonthly: { type: Number, required: true, min: 0 },
    priceQuarterly: { type: Number, min: 0 },
    currency: { type: String, default: 'INR' },
    features: [{ type: String, trim: true }],
    accessHours: { type: String, default: '7:00 AM – 10:00 PM' },
    isPopular: { type: Boolean, default: false },
    status: {
      type: String,
      enum: Object.values(MEMBERSHIP_STATUS),
      default: MEMBERSHIP_STATUS.ACTIVE,
      index: true,
    },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Membership = mongoose.model<IMembership>('Membership', membershipSchema);
