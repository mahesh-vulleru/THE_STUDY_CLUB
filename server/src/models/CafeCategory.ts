import mongoose, { Document, Schema } from 'mongoose';

export type CafeCategoryStatus = 'ACTIVE' | 'ARCHIVED';

export interface ICafeCategory extends Document {
  name: string;
  normalizedName: string;
  description?: string;
  status: CafeCategoryStatus;
  createdAt: Date;
  updatedAt: Date;
}

const cafeCategorySchema = new Schema<ICafeCategory>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    normalizedName: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'ARCHIVED'],
      default: 'ACTIVE',
      index: true,
    },
  },
  { timestamps: true }
);

cafeCategorySchema.pre('validate', function (next) {
  if (this.name) {
    this.normalizedName = this.name.trim().toLowerCase();
  }
  next();
});

export const CafeCategory = mongoose.model<ICafeCategory>('CafeCategory', cafeCategorySchema);
