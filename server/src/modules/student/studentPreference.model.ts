import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IStudentPreference extends Document {
  user: Types.ObjectId;
  bookingReminders: boolean;
  expiryAlerts: boolean;
  announcements: boolean;
  emailDigest: boolean;
  updatedAt: Date;
}

const studentPreferenceSchema = new Schema<IStudentPreference>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    bookingReminders: { type: Boolean, default: true },
    expiryAlerts: { type: Boolean, default: true },
    announcements: { type: Boolean, default: true },
    emailDigest: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const StudentPreference = mongoose.model<IStudentPreference>(
  'StudentPreference',
  studentPreferenceSchema
);
