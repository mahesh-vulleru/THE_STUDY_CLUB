import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { CafeCategory } from '../models/CafeCategory';
import { CafeMenuItem } from '../models/CafeMenuItem';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const listCafeMenuItems = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { search, category, status } = req.query as {
      search?: string;
      category?: string;
      status?: 'ACTIVE' | 'INACTIVE' | 'ALL';
    };

    const filter: Record<string, unknown> = {};
    if (status && status !== 'ALL') filter.status = status;
    if (category) filter.category = category;
    if (search && search.trim()) {
      filter.name = new RegExp(escapeRegex(search.trim()), 'i');
    }

    const items = await CafeMenuItem.find(filter)
      .populate('category', 'name status')
      .sort({ status: 1, name: 1 })
      .lean();

    return sendSuccess(res, 200, 'Café menu items retrieved successfully', { items });
  } catch (error) {
    next(error);
  }
};

export const createCafeMenuItem = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { name, category, description, price, imageUrl, preparationTimeMinutes } = req.body;

    const existingCategory = await CafeCategory.findById(category).lean();
    if (!existingCategory || existingCategory.status !== 'ACTIVE') {
      return next(new AppError('Selected category does not exist or is archived.', 400));
    }

    const normalizedName = String(name).trim().toLowerCase();
    const duplicate = await CafeMenuItem.findOne({ normalizedName, category }).lean();
    if (duplicate) {
      return next(new AppError('A menu item with this name already exists in this category.', 409));
    }

    const created = await CafeMenuItem.create({
      name: String(name).trim(),
      normalizedName,
      category,
      description: description || '',
      price,
      imageUrl: imageUrl || '',
      preparationTimeMinutes,
      status: 'ACTIVE',
    });

    const item = await CafeMenuItem.findById(created._id)
      .populate('category', 'name status')
      .lean();

    return sendSuccess(res, 201, 'Café menu item created successfully', { item });
  } catch (error) {
    next(error);
  }
};

export const updateCafeMenuItem = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const item = await CafeMenuItem.findById(id);
    if (!item) {
      return next(new AppError('Café menu item not found.', 404));
    }

    const targetCategory = req.body.category ?? item.category.toString();
    if (req.body.category !== undefined) {
      const cat = await CafeCategory.findById(req.body.category).lean();
      if (!cat || cat.status !== 'ACTIVE') {
        return next(new AppError('Selected category does not exist or is archived.', 400));
      }
      item.category = req.body.category;
    }

    if (req.body.name !== undefined || req.body.category !== undefined) {
      const nextName = (req.body.name ?? item.name).trim();
      const nextNormalized = nextName.toLowerCase();
      const duplicate = await CafeMenuItem.findOne({
        _id: { $ne: id },
        normalizedName: nextNormalized,
        category: targetCategory,
      }).lean();
      if (duplicate) {
        return next(new AppError('A menu item with this name already exists in this category.', 409));
      }
      item.name = nextName;
      item.normalizedName = nextNormalized;
    }

    if (req.body.description !== undefined) item.description = req.body.description;
    if (req.body.price !== undefined) item.price = req.body.price;
    if (req.body.imageUrl !== undefined) item.imageUrl = req.body.imageUrl;
    if (req.body.preparationTimeMinutes !== undefined) {
      item.preparationTimeMinutes = req.body.preparationTimeMinutes;
    }
    if (req.body.status !== undefined) item.status = req.body.status;

    await item.save();
    const populated = await CafeMenuItem.findById(item._id)
      .populate('category', 'name status')
      .lean();

    return sendSuccess(res, 200, 'Café menu item updated successfully', { item: populated });
  } catch (error) {
    next(error);
  }
};

export const deleteCafeMenuItem = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const item = await CafeMenuItem.findById(id);
    if (!item) {
      return next(new AppError('Café menu item not found.', 404));
    }

    // If a CafeOrder model is registered later, safely deactivate referenced items instead of deleting.
    const CafeOrderModel = mongoose.models.CafeOrder;
    if (CafeOrderModel) {
      const referenced = await CafeOrderModel.exists({ 'items.menuItem': item._id });
      if (referenced) {
        item.status = 'INACTIVE';
        await item.save();
        return sendSuccess(res, 200, 'Item is referenced by orders and was safely deactivated.', {
          item,
          deactivated: true,
        });
      }
    }

    await item.deleteOne();
    return sendSuccess(res, 200, 'Café menu item deleted successfully', {
      id,
      deactivated: false,
    });
  } catch (error) {
    next(error);
  }
};
