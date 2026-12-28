import { NextFunction, Response } from 'express';
import { AuthRequest } from '../../middleware/authMiddleware';
import { CafeOrder } from '../../models/CafeOrder';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';

const STATUS_FILTER_MAP: Record<string, string[]> = {
  ACTIVE: ['NEW', 'PLACED', 'ACCEPTED', 'ACTIVE', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY'],
  COMPLETED: ['COMPLETED', 'DELIVERED'],
  REJECTED: ['REJECTED'],
  CANCELLED: ['CANCELLED'],
};

export const getMyOrders = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return next(new AppError('Authentication required.', 401));
    }

    const filterKey = String(req.query.filter || 'ALL').toUpperCase();
    const query: Record<string, unknown> = { student: userId };

    if (filterKey !== 'ALL' && STATUS_FILTER_MAP[filterKey]) {
      query.status = { $in: STATUS_FILTER_MAP[filterKey] };
    }

    const orders = await CafeOrder.find(query)
      .populate('items.menuItem', 'name imageUrl')
      .sort({ createdAt: -1 })
      .lean();

    return sendSuccess(res, 200, 'Student orders retrieved successfully', { orders });
  } catch (error) {
    next(error);
  }
};

export const getMyOrderById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    const { id } = req.params;

    const order = await CafeOrder.findOne({ _id: id, student: userId })
      .populate('items.menuItem', 'name imageUrl')
      .lean();

    if (!order) {
      return next(new AppError('Order not found.', 404));
    }

    return sendSuccess(res, 200, 'Order retrieved successfully', { order });
  } catch (error) {
    next(error);
  }
};
