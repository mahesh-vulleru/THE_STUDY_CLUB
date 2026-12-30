import mongoose, { Document, Schema, Types } from 'mongoose';

export type CafeMenuItemStatus = 'ACTIVE' | 'INACTIVE';
export type CafeItemAvailability = 'AVAILABLE' | 'UNAVAILABLE' | 'SOLD_OUT';

export interface ICafeMenuItem extends Document {
  name: string;
  normalizedName: string;
  category: Types.ObjectId;
  description: string;
  price: number;
  imageUrl?: string;
  preparationTimeMinutes: number;
  status: CafeMenuItemStatus;
  availabilityStatus: CafeItemAvailability;
  createdAt: Date;
  updatedAt: Date;
}

const cafeMenuItemSchema = new Schema<ICafeMenuItem>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    normalizedName: {
      type: String,
      required: true,
      index: true,
    },
    category: {
      type: Schema.Types.ObjectId,
      ref: 'CafeCategory',
      required: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    price: {
      type: Number,
      required: true,
      min: 0.01,
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    preparationTimeMinutes: {
      type: Number,
      required: true,
      min: 1,
      max: 180,
      default: 5,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
      index: true,
    },
    availabilityStatus: {
      type: String,
      enum: ['AVAILABLE', 'UNAVAILABLE', 'SOLD_OUT'],
      default: 'AVAILABLE',
      index: true,
    },
  },
  { timestamps: true }
);

cafeMenuItemSchema.index({ normalizedName: 1, category: 1 }, { unique: true });

cafeMenuItemSchema.pre('validate', function (next) {
  if (this.name) {
    this.normalizedName = this.name.trim().toLowerCase();
  }
  next();
});

export const CafeMenuItem = mongoose.model<ICafeMenuItem>('CafeMenuItem', cafeMenuItemSchema);
