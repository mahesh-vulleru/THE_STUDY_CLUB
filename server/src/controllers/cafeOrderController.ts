import { NextFunction, Request, Response } from 'express';
import { CafeOrder } from '../models/CafeOrder';
import { User } from '../models/User';
import { sendSuccess } from '../utils/apiResponse';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const listIncomingCafeOrders = async (
  req: Request,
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
      status?: 'NEW' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'ALL';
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
