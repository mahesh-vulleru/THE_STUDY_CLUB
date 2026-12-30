import { NextFunction, Response } from 'express';
import { AuthRequest } from '../../middleware/authMiddleware';
import { CafeMenuItem } from '../../models/CafeMenuItem';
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

export const placeStudentOrder = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return next(new AppError('Authentication required.', 401));
    }

    const { items, deliveryLocation, notes } = req.body as {
      items: Array<{ menuItem: string; quantity: number }>;
      deliveryLocation: { type: 'TABLE' | 'CABIN' | 'PICKUP'; label: string };
      notes?: string;
    };

    if (!Array.isArray(items) || items.length === 0) {
      return next(new AppError('Order must contain at least one item.', 400));
    }

    const ids = items.map((i) => i.menuItem);
    const dbItems = await CafeMenuItem.find({ _id: { $in: ids } }).lean();
    const dbMap = new Map(dbItems.map((m) => [m._id.toString(), m]));

    const orderItems = [];
    for (const reqItem of items) {
      const qty = Math.floor(Number(reqItem.quantity));
      if (!qty || qty < 1) {
        return next(new AppError('Item quantity must be at least 1.', 400));
      }
      const found = dbMap.get(reqItem.menuItem);
      if (!found || found.status !== 'ACTIVE') {
        return next(new AppError('One or more menu items are unavailable.', 400));
      }
      const availability = (found as unknown as { availabilityStatus?: string }).availabilityStatus || 'AVAILABLE';
      if (availability !== 'AVAILABLE') {
        return next(new AppError(`"${found.name}" is currently ${availability.toLowerCase()}.`, 400));
      }
      orderItems.push({
        menuItem: found._id,
        name: found.name,
        unitPrice: found.price,
        quantity: qty,
        lineTotal: Math.round(found.price * qty * 100) / 100,
      });
    }

    const orderNumber = `ORD-${Date.now().toString().slice(-6)}`;
    const order = await CafeOrder.create({
      orderNumber,
      student: userId,
      items: orderItems,
      deliveryLocation: {
        type: deliveryLocation?.type || 'TABLE',
        label: deliveryLocation?.label?.trim() || 'Pickup Counter',
      },
      totalAmount: 0, // computed in pre('validate')
      status: 'NEW',
      statusHistory: [{ status: 'NEW', changedAt: new Date() }],
      notes: notes?.trim() || '',
    });

    return sendSuccess(res, 201, 'Order placed successfully', { order });
  } catch (error) {
    next(error);
  }
};
