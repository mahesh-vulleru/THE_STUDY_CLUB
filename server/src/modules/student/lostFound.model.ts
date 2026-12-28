import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ILostFoundItem extends Document {
  reporter: Types.ObjectId;
  kind: 'LOST' | 'FOUND';
  title: string;
  description: string;
  location: string;
  status: 'OPEN' | 'RESOLVED';
  createdAt: Date;
}

const lostFoundSchema = new Schema<ILostFoundItem>(
  {
    reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    kind: { type: String, enum: ['LOST', 'FOUND'], required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    location: { type: String, required: true, trim: true, maxlength: 120 },
    status: { type: String, enum: ['OPEN', 'RESOLVED'], default: 'OPEN', index: true },
  },
  { timestamps: true }
);

export const LostFoundItem = mongoose.model<ILostFoundItem>('LostFoundItem', lostFoundSchema);
