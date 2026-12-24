import mongoose, { Document, Schema } from 'mongoose';
import { EVENT_STATUS } from '../constants/statuses';

export interface IEvent extends Document {
  title: string;
  slug: string;
  description: string;
  category: string;
  speaker?: string;
  date: Date;
  location: string;
  capacity: number;
  isFree: boolean;
  price: number;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

const eventSchema = new Schema<IEvent>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: { type: String, default: 'Workshop', index: true },
    speaker: { type: String, trim: true },
    date: { type: Date, required: true, index: true },
    location: { type: String, default: 'Innovation Hub – Hall A' },
    capacity: { type: Number, default: 40, min: 1 },
    isFree: { type: Boolean, default: true },
    price: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: Object.values(EVENT_STATUS),
      default: EVENT_STATUS.UPCOMING,
      index: true,
    },
  },
  { timestamps: true }
);

export const Event = mongoose.model<IEvent>('Event', eventSchema);
