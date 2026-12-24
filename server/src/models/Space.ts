import mongoose, { Document, Schema } from 'mongoose';
import { SPACE_CATEGORIES } from '../constants/statuses';

export interface ISpace extends Document {
  name: string;
  slug: string;
  category: string;
  description: string;
  capacity: number;
  amenities: string[];
  hourlyRate: number;
  floor: string;
  imageUrl?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const spaceSchema = new Schema<ISpace>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: {
      type: String,
      enum: Object.values(SPACE_CATEGORIES),
      required: true,
      index: true,
    },
    description: { type: String, required: true, trim: true },
    capacity: { type: Number, required: true, min: 1 },
    amenities: [{ type: String, trim: true }],
    hourlyRate: { type: Number, default: 0, min: 0 },
    floor: { type: String, default: 'Ground Floor' },
    imageUrl: { type: String, trim: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const Space = mongoose.model<ISpace>('Space', spaceSchema);
