import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IStudyNote extends Document {
  user: Types.ObjectId;
  text: string;
  isDone: boolean;
  createdAt: Date;
}

const studyNoteSchema = new Schema<IStudyNote>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    text: { type: String, required: true, trim: true, maxlength: 200 },
    isDone: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const StudyNote = mongoose.model<IStudyNote>('StudyNote', studyNoteSchema);
