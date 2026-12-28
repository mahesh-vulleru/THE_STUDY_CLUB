import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IStudyGoal extends Document {
  user: Types.ObjectId;
  dailyTargetHours: number;
  weeklyTargetHours: number;
  updatedAt: Date;
}

const studyGoalSchema = new Schema<IStudyGoal>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    dailyTargetHours: { type: Number, default: 4, min: 0.5, max: 16 },
    weeklyTargetHours: { type: Number, default: 20, min: 1, max: 100 },
  },
  { timestamps: true }
);

export interface IPomodoroSession extends Document {
  user: Types.ObjectId;
  label: string;
  durationMinutes: number;
  completedAt: Date;
}

const pomodoroSessionSchema = new Schema<IPomodoroSession>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    label: { type: String, trim: true, maxlength: 100, default: 'Focus Session' },
    durationMinutes: { type: Number, required: true, min: 5, max: 120 },
    completedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

export const StudyGoal = mongoose.model<IStudyGoal>('StudyGoal', studyGoalSchema);
export const PomodoroSession = mongoose.model<IPomodoroSession>(
  'PomodoroSession',
  pomodoroSessionSchema
);
