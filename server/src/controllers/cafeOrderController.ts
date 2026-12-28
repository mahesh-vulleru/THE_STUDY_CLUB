import { NextFunction, Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import { CafeOrder } from '../models/CafeOrder';
import { Notification } from '../models/Notification';
import { User } from '../models/User';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const listIncomingCafeOrders = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const {
      status = 'ALL',
      search,
      page = '1',
      limit = '20',
    } = req.query as {
      status?: 'NEW' | 'ACCEPTED' | 'REJECTED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'ALL';
      search?: string;
      page?: string;
      limit?: string;
    };

    const filter: Record<string, unknown> = {};
    if (status && status !== 'ALL') {
      filter.status = status;
    }

    if (search && search.trim()) {
      const pattern = new RegExp(escapeRegex(search.trim()), 'i');
      const matchedStudents = await User.find({ fullName: pattern }).select('_id').lean();
      const studentIds = matchedStudents.map((u) => u._id);

      filter.$or = [
        { orderNumber: pattern },
        ...(studentIds.length > 0 ? [{ student: { $in: studentIds } }] : []),
      ];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [orders, total, newCount] = await Promise.all([
      CafeOrder.find(filter)
        .populate('student', 'fullName email')
        .populate('handledBy', 'fullName role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      CafeOrder.countDocuments(filter),
      CafeOrder.countDocuments({ status: 'NEW' }),
    ]);

    return sendSuccess(
      res,
      200,
      'Incoming café orders retrieved successfully',
      { orders, newCount },
      {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      }
    );
  } catch (error) {
    next(error);
  }
};

export const acceptCafeOrder = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const order = await CafeOrder.findById(id);
    if (!order) {
      return next(new AppError('Café order not found.', 404));
    }

    if (order.status !== 'NEW') {
      return next(
        new AppError(`Order cannot be accepted because its status is ${order.status}.`, 409)
      );
    }

    order.status = 'ACCEPTED';
    order.handledBy = req.user?.id as unknown as typeof order.handledBy;
    order.statusHistory.push({
      status: 'ACCEPTED',
      changedBy: req.user?.id as unknown as typeof order.handledBy,
      changedAt: new Date(),
    });
    await order.save();

    await Notification.create({
      user: order.student,
      title: `Order #${order.orderNumber} Accepted`,
      message: 'Your café order has been accepted and will be prepared shortly.',
      type: 'SUCCESS',
      link: '/dashboard/student',
    });

    const populated = await CafeOrder.findById(order._id)
      .populate('student', 'fullName email')
      .populate('handledBy', 'fullName role')
      .lean();

    return sendSuccess(res, 200, 'Café order accepted successfully', { order: populated });
  } catch (error) {
    next(error);
  }
};

export const rejectCafeOrder = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const { reason } = req.body as { reason: string };

    const order = await CafeOrder.findById(id);
    if (!order) {
      return next(new AppError('Café order not found.', 404));
    }

    if (order.status !== 'NEW') {
      return next(
        new AppError(`Order cannot be rejected because its status is ${order.status}.`, 409)
      );
    }

    order.status = 'REJECTED';
    order.rejectionReason = reason.trim();
    order.handledBy = req.user?.id as unknown as typeof order.handledBy;
    order.statusHistory.push({
      status: 'REJECTED',
      changedBy: req.user?.id as unknown as typeof order.handledBy,
      reason: reason.trim(),
      changedAt: new Date(),
    });
    await order.save();

    await Notification.create({
      user: order.student,
      title: `Order #${order.orderNumber} Rejected`,
      message: `Your café order could not be fulfilled. Reason: ${reason.trim()}`,
      type: 'WARNING',
      link: '/dashboard/student',
    });

    const populated = await CafeOrder.findById(order._id)
      .populate('student', 'fullName email')
      .populate('handledBy', 'fullName role')
      .lean();

    return sendSuccess(res, 200, 'Café order rejected successfully', { order: populated });
  } catch (error) {
    next(error);
  }
};

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  ACCEPTED: ['PREPARING'],
  ACTIVE: ['PREPARING', 'READY'],
  PREPARING: ['READY'],
  READY: ['OUT_FOR_DELIVERY', 'DELIVERED', 'COMPLETED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'COMPLETED'],
  DELIVERED: ['COMPLETED'],
};

const STATUS_MESSAGES: Record<string, string> = {
  PREPARING: 'Your café order is now being prepared.',
  READY: 'Your café order is ready!',
  OUT_FOR_DELIVERY: 'Your café order is out for delivery to your seat/cabin.',
  DELIVERED: 'Your café order has been delivered. Enjoy!',
  COMPLETED: 'Your café order is completed.',
};

export const updateCafeOrderStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const { status: nextStatus } = req.body as { status: string };

    const order = await CafeOrder.findById(id);
    if (!order) {
      return next(new AppError('Café order not found.', 404));
    }

    const allowed = ALLOWED_TRANSITIONS[order.status] || [];
    if (!allowed.includes(nextStatus)) {
      return next(
        new AppError(
          `Cannot transition order from ${order.status} to ${nextStatus}.`,
          409
        )
      );
    }

    order.status = nextStatus as typeof order.status;
    order.handledBy = req.user?.id as unknown as typeof order.handledBy;
    order.statusHistory.push({
      status: nextStatus as typeof order.status,
      changedBy: req.user?.id as unknown as typeof order.handledBy,
      changedAt: new Date(),
    });
    await order.save();

    await Notification.create({
      user: order.student,
      title: `Order #${order.orderNumber} ${nextStatus.replace(/_/g, ' ')}`,
      message: STATUS_MESSAGES[nextStatus] || `Order status updated to ${nextStatus}.`,
      type: 'INFO',
      link: '/dashboard/student/orders',
    });

    const populated = await CafeOrder.findById(order._id)
      .populate('student', 'fullName email')
      .populate('handledBy', 'fullName role')
      .lean();

    return sendSuccess(res, 200, 'Order status updated successfully', { order: populated });
  } catch (error) {
    next(error);
  }
};
