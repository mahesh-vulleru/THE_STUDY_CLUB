import { NextFunction, Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import { CafeInventoryItem } from '../models/CafeInventoryItem';
import { CafeInventoryTransaction } from '../models/CafeInventoryTransaction';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const listInventory = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const {
      search,
      category,
      lowStock,
      status = 'ACTIVE',
      page = '1',
      limit = '20',
    } = req.query as Record<string, string | undefined>;

    const filter: Record<string, unknown> = {};
    if (status && status !== 'ALL') filter.status = status;
    if (category) filter.category = category;
    if (search?.trim()) filter.name = new RegExp(escapeRegex(search.trim()), 'i');
    if (lowStock === 'true') filter.$expr = { $lte: ['$quantity', '$minStock'] };

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [items, total, totalActive, lowStockCount, inStockCount] = await Promise.all([
      CafeInventoryItem.find(filter).sort({ name: 1 }).skip(skip).limit(limitNum).lean(),
      CafeInventoryItem.countDocuments(filter),
      CafeInventoryItem.countDocuments({ status: 'ACTIVE' }),
      CafeInventoryItem.countDocuments({
        status: 'ACTIVE',
        $expr: { $lte: ['$quantity', '$minStock'] },
      }),
      CafeInventoryItem.countDocuments({ status: 'ACTIVE', quantity: { $gt: 0 } }),
    ]);

    return sendSuccess(
      res,
      200,
      'Inventory items retrieved successfully',
      {
        items,
        summary: { totalItems: totalActive, inStockCount, lowStockCount },
      },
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

export const createInventoryItem = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { name, category, quantity, unit, minStock, supplierName } = req.body;
    const normalizedName = String(name).trim().toLowerCase();
    const exists = await CafeInventoryItem.findOne({ normalizedName }).lean();
    if (exists) {
      return next(new AppError('An ingredient with this name already exists.', 409));
    }

    const item = await CafeInventoryItem.create({
      name: String(name).trim(),
      normalizedName,
      category,
      quantity,
      unit,
      minStock,
      supplierName: supplierName || '',
      status: 'ACTIVE',
    });

    if (quantity > 0) {
      await CafeInventoryTransaction.create({
        inventoryItem: item._id,
        type: 'IN',
        quantity,
        previousQuantity: 0,
        newQuantity: quantity,
        reason: 'Initial stock',
        performedBy: req.user?.id,
      });
    }

    return sendSuccess(res, 201, 'Inventory item created successfully', { item });
  } catch (error) {
    next(error);
  }
};

export const updateInventoryItem = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const item = await CafeInventoryItem.findById(req.params.id);
    if (!item) return next(new AppError('Inventory item not found.', 404));

    if (req.body.name !== undefined) {
      const normalized = String(req.body.name).trim().toLowerCase();
      const dup = await CafeInventoryItem.findOne({
        _id: { $ne: item._id },
        normalizedName: normalized,
      }).lean();
      if (dup) return next(new AppError('An ingredient with this name already exists.', 409));
      item.name = String(req.body.name).trim();
      item.normalizedName = normalized;
    }
    if (req.body.category !== undefined) item.category = req.body.category;
    if (req.body.unit !== undefined) item.unit = req.body.unit;
    if (req.body.minStock !== undefined) item.minStock = req.body.minStock;
    if (req.body.supplierName !== undefined) item.supplierName = req.body.supplierName;
    if (req.body.status !== undefined) item.status = req.body.status;

    await item.save();
    return sendSuccess(res, 200, 'Inventory item updated successfully', { item });
  } catch (error) {
    next(error);
  }
};

export const deactivateInventoryItem = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const item = await CafeInventoryItem.findById(req.params.id);
    if (!item) return next(new AppError('Inventory item not found.', 404));
    item.status = 'INACTIVE';
    await item.save();
    return sendSuccess(res, 200, 'Inventory item deactivated safely', { item });
  } catch (error) {
    next(error);
  }
};

export const adjustInventoryStock = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { type, quantity, reason } = req.body as {
      type: 'IN' | 'OUT';
      quantity: number;
      reason: string;
    };

    const item = await CafeInventoryItem.findById(req.params.id);
    if (!item) return next(new AppError('Inventory item not found.', 404));

    const previousQuantity = item.quantity;
    const newQuantity =
      type === 'IN' ? previousQuantity + quantity : previousQuantity - quantity;

    if (newQuantity < 0) {
      return next(
        new AppError(
          `Insufficient stock. Available: ${previousQuantity} ${item.unit}.`,
          400
        )
      );
    }

    item.quantity = Math.round(newQuantity * 100) / 100;
    await item.save();

    const transaction = await CafeInventoryTransaction.create({
      inventoryItem: item._id,
      type,
      quantity,
      previousQuantity,
      newQuantity: item.quantity,
      reason: reason.trim(),
      performedBy: req.user?.id,
    });

    return sendSuccess(res, 200, `Stock ${type === 'IN' ? 'added' : 'deducted'} successfully`, {
      item,
      transaction,
      isLowStock: item.quantity <= item.minStock,
    });
  } catch (error) {
    next(error);
  }
};

export const getInventoryTransactions = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const transactions = await CafeInventoryTransaction.find({
      inventoryItem: req.params.id,
    })
      .populate('performedBy', 'fullName role')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return sendSuccess(res, 200, 'Transaction history retrieved', { transactions });
  } catch (error) {
    next(error);
  }
};
