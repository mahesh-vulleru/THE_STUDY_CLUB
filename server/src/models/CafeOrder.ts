import mongoose, { Document, Schema, Types } from 'mongoose';

export type CafeOrderStatus =
  | 'NEW'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'PREPARING'
  | 'READY'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'CANCELLED';

export interface ICafeOrderStatusHistory {
  status: CafeOrderStatus;
  changedBy?: Types.ObjectId;
  reason?: string;
  changedAt: Date;
}

export interface ICafeOrderItem {
  menuItem: Types.ObjectId;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface ICafeOrder extends Document {
  orderNumber: string;
  student: Types.ObjectId;
  items: ICafeOrderItem[];
  deliveryLocation: {
    type: 'TABLE' | 'CABIN' | 'PICKUP';
    label: string;
  };
  totalAmount: number;
  currency: string;
  status: CafeOrderStatus;
  rejectionReason?: string;
  handledBy?: Types.ObjectId;
  statusHistory: ICafeOrderStatusHistory[];
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const cafeOrderItemSchema = new Schema<ICafeOrderItem>(
  {
    menuItem: { type: Schema.Types.ObjectId, ref: 'CafeMenuItem', required: true },
    name: { type: String, required: true, trim: true },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const cafeOrderSchema = new Schema<ICafeOrder>(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    student: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    items: {
      type: [cafeOrderItemSchema],
      required: true,
      validate: [(arr: ICafeOrderItem[]) => arr.length > 0, 'Order must contain at least one item'],
    },
    deliveryLocation: {
      type: {
        type: String,
        enum: ['TABLE', 'CABIN', 'PICKUP'],
        default: 'TABLE',
      },
      label: {
        type: String,
        required: true,
        trim: true,
      },
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    status: {
      type: String,
      enum: [
        'NEW',
        'ACCEPTED',
        'REJECTED',
        'PREPARING',
        'READY',
        'OUT_FOR_DELIVERY',
        'DELIVERED',
        'ACTIVE',
        'COMPLETED',
        'CANCELLED',
      ],
      default: 'NEW',
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    handledBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    statusHistory: {
      type: [
        new Schema<ICafeOrderStatusHistory>(
          {
            status: {
              type: String,
              enum: [
                'NEW',
                'ACCEPTED',
                'REJECTED',
                'PREPARING',
                'READY',
                'OUT_FOR_DELIVERY',
                'DELIVERED',
                'ACTIVE',
                'COMPLETED',
                'CANCELLED',
              ],
              required: true,
            },
            changedBy: { type: Schema.Types.ObjectId, ref: 'User' },
            reason: { type: String, trim: true, maxlength: 300 },
            changedAt: { type: Date, default: Date.now },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
  },
  { timestamps: true }
);

cafeOrderSchema.pre('validate', function (next) {
  if (this.items?.length) {
    let computedTotal = 0;
    for (const item of this.items) {
      item.lineTotal = Math.round(item.unitPrice * item.quantity * 100) / 100;
      computedTotal += item.lineTotal;
    }
    this.totalAmount = Math.round(computedTotal * 100) / 100;
  }
  next();
});

export const CafeOrder = mongoose.model<ICafeOrder>('CafeOrder', cafeOrderSchema);
