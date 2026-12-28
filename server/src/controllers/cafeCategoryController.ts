import { NextFunction, Request, Response } from 'express';
import { CafeCategory } from '../models/CafeCategory';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const listCafeCategories = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { search, status } = req.query as {
      search?: string;
      status?: 'ACTIVE' | 'ARCHIVED' | 'ALL';
    };

    const filter: Record<string, unknown> = {};
    if (status && status !== 'ALL') {
      filter.status = status;
    }
    if (search && search.trim()) {
      const pattern = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: pattern }, { description: pattern }];
    }

    const categories = await CafeCategory.find(filter).sort({ status: 1, name: 1 }).lean();
    return sendSuccess(res, 200, 'Café categories retrieved successfully', { categories });
  } catch (error) {
    next(error);
  }
};

export const createCafeCategory = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { name, description } = req.body as { name: string; description?: string };
    const normalizedName = name.trim().toLowerCase();

    const existing = await CafeCategory.findOne({ normalizedName }).lean();
    if (existing) {
      return next(new AppError('A category with this name already exists.', 409));
    }

    const category = await CafeCategory.create({
      name: name.trim(),
      normalizedName,
      description: description?.trim() || '',
      status: 'ACTIVE',
    });

    return sendSuccess(res, 201, 'Café category created successfully', { category });
  } catch (error) {
    next(error);
  }
};

export const updateCafeCategory = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const { name, description, status } = req.body as {
      name?: string;
      description?: string;
      status?: 'ACTIVE' | 'ARCHIVED';
    };

    const category = await CafeCategory.findById(id);
    if (!category) {
      return next(new AppError('Café category not found.', 404));
    }

    if (name !== undefined) {
      const trimmed = name.trim();
      const normalized = trimmed.toLowerCase();
      const duplicate = await CafeCategory.findOne({
        normalizedName: normalized,
        _id: { $ne: id },
      }).lean();
      if (duplicate) {
        return next(new AppError('A category with this name already exists.', 409));
      }
      category.name = trimmed;
      category.normalizedName = normalized;
    }

    if (description !== undefined) {
      category.description = description.trim();
    }

    if (status !== undefined) {
      category.status = status;
    }

    await category.save();
    return sendSuccess(res, 200, 'Café category updated successfully', { category });
  } catch (error) {
    next(error);
  }
};

export const archiveCafeCategory = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const category = await CafeCategory.findById(id);
    if (!category) {
      return next(new AppError('Café category not found.', 404));
    }

    category.status = 'ARCHIVED';
    await category.save();

    return sendSuccess(res, 200, 'Café category archived successfully', { category });
  } catch (error) {
    next(error);
  }
};
