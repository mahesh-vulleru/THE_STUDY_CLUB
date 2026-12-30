import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ICheckIn extends Document {
  user: Types.ObjectId;
  student?: Types.ObjectId;
  booking?: Types.ObjectId;
  space?: Types.ObjectId;
  seat?: Types.ObjectId;
  staff?: Types.ObjectId;
  checkedInBy?: Types.ObjectId;
  checkedOutBy?: Types.ObjectId;
  status: string;
  checkInTime: Date;
  checkedInAt?: Date;
  checkOutTime?: Date;
  checkedOutAt?: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const checkInSchema = new Schema<ICheckIn>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    student: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    booking: { type: Schema.Types.ObjectId, ref: 'Booking', index: true },
    space: { type: Schema.Types.ObjectId, ref: 'Space', index: true },
    seat: { type: Schema.Types.ObjectId, ref: 'Seat', index: true },
    staff: { type: Schema.Types.ObjectId, ref: 'User' },
    checkedInBy: { type: Schema.Types.ObjectId, ref: 'User' },
    checkedOutBy: { type: Schema.Types.ObjectId, ref: 'User' },
    status: { type: String, default: 'CHECKED_IN', index: true },
    checkInTime: { type: Date, default: Date.now },
    checkedInAt: { type: Date },
    checkOutTime: { type: Date },
    checkedOutAt: { type: Date },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

export const CheckIn = mongoose.model<ICheckIn>('CheckIn', checkInSchema);
