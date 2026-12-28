import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IBookRequest extends Document {
  user: Types.ObjectId;
  title: string;
  author?: string;
  category: string;
  notes?: string;
  status: 'REQUESTED' | 'APPROVED' | 'RETURNED' | 'CANCELLED';
  createdAt: Date;
}

const bookRequestSchema = new Schema<IBookRequest>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    author: { type: String, trim: true, maxlength: 100 },
    category: { type: String, trim: true, default: 'General', maxlength: 60 },
    notes: { type: String, trim: true, maxlength: 300 },
    status: {
      type: String,
      enum: ['REQUESTED', 'APPROVED', 'RETURNED', 'CANCELLED'],
      default: 'REQUESTED',
      index: true,
    },
  },
  { timestamps: true }
);

export const BookRequest = mongoose.model<IBookRequest>('BookRequest', bookRequestSchema);
