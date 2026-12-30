import mongoose, { Document, Schema } from 'mongoose';

export type InventoryStatus = 'ACTIVE' | 'INACTIVE';

export interface ICafeInventoryItem extends Document {
  name: string;
  normalizedName: string;
  category: string;
  quantity: number;
  unit: string;
  minStock: number;
  supplierName: string;
  status: InventoryStatus;
  createdAt: Date;
  updatedAt: Date;
}

const cafeInventoryItemSchema = new Schema<ICafeInventoryItem>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    normalizedName: { type: String, required: true, unique: true, index: true },
    category: { type: String, required: true, trim: true, default: 'General', index: true },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    unit: { type: String, required: true, trim: true, default: 'pcs' },
    minStock: { type: Number, required: true, min: 0, default: 5 },
    supplierName: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
      index: true,
    },
  },
  { timestamps: true }
);

cafeInventoryItemSchema.pre('validate', function (next) {
  if (this.name) {
    this.normalizedName = this.name.trim().toLowerCase();
  }
  next();
});

export const CafeInventoryItem = mongoose.model<ICafeInventoryItem>(
  'CafeInventoryItem',
  cafeInventoryItemSchema
);
