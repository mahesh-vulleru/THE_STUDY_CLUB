import mongoose, { Document, Schema, Types } from 'mongoose';

export type InventoryTransactionType = 'IN' | 'OUT';

export interface ICafeInventoryTransaction extends Document {
  inventoryItem: Types.ObjectId;
  type: InventoryTransactionType;
  quantity: number;
  previousQuantity: number;
  newQuantity: number;
  reason: string;
  performedBy?: Types.ObjectId;
  createdAt: Date;
}

const cafeInventoryTransactionSchema = new Schema<ICafeInventoryTransaction>(
  {
    inventoryItem: {
      type: Schema.Types.ObjectId,
      ref: 'CafeInventoryItem',
      required: true,
      index: true,
    },
    type: { type: String, enum: ['IN', 'OUT'], required: true },
    quantity: { type: Number, required: true, min: 0.01 },
    previousQuantity: { type: Number, required: true, min: 0 },
    newQuantity: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true, trim: true, maxlength: 250 },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const CafeInventoryTransaction = mongoose.model<ICafeInventoryTransaction>(
  'CafeInventoryTransaction',
  cafeInventoryTransactionSchema
);
