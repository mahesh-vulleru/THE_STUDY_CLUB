import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IFavoriteSeat extends Document {
  user: Types.ObjectId;
  space: Types.ObjectId;
  seat: Types.ObjectId;
  createdAt: Date;
}

const favoriteSeatSchema = new Schema<IFavoriteSeat>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    space: { type: Schema.Types.ObjectId, ref: 'Space', required: true },
    seat: { type: Schema.Types.ObjectId, ref: 'Seat', required: true },
  },
  { timestamps: true }
);

favoriteSeatSchema.index({ user: 1, seat: 1 }, { unique: true });

export const FavoriteSeat = mongoose.model<IFavoriteSeat>('FavoriteSeat', favoriteSeatSchema);
