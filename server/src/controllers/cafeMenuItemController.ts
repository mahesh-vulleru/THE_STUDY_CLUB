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
    const {
      search,
      category,
      status,
      availability,
      minPrice,
      maxPrice,
      sort = 'name_asc',
      page = '1',
      limit = '24',
    } = req.query as {
      search?: string;
      category?: string;
      status?: 'ACTIVE' | 'INACTIVE' | 'ALL';
      availability?: 'AVAILABLE' | 'UNAVAILABLE' | 'SOLD_OUT' | 'ALL';
      minPrice?: string;
      maxPrice?: string;
      sort?: 'name_asc' | 'price_asc' | 'price_desc' | 'newest';
      page?: string;
      limit?: string;
    };

    const filter: Record<string, unknown> = {};
    if (status && status !== 'ALL') filter.status = status;
    if (availability && availability !== 'ALL') filter.availabilityStatus = availability;
    if (category) filter.category = category;
    if (search && search.trim()) {
      filter.name = new RegExp(escapeRegex(search.trim()), 'i');
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      const priceFilter: Record<string, number> = {};
      if (minPrice !== undefined && minPrice !== '') priceFilter.$gte = Number(minPrice);
      if (maxPrice !== undefined && maxPrice !== '') priceFilter.$lte = Number(maxPrice);
      if (Object.keys(priceFilter).length > 0) filter.price = priceFilter;
    }

    const sortMap: Record<string, Record<string, 1 | -1>> = {
      name_asc: { name: 1 },
      price_asc: { price: 1, name: 1 },
      price_desc: { price: -1, name: 1 },
      newest: { createdAt: -1 },
    };

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 24));
    const skip = (pageNum - 1) * limitNum;

    const [items, total] = await Promise.all([
      CafeMenuItem.find(filter)
        .populate('category', 'name status')
        .sort(sortMap[sort] || { name: 1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      CafeMenuItem.countDocuments(filter),
    ]);

    return sendSuccess(
      res,
      200,
      'Café menu items retrieved successfully',
      { items },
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

export interface FoodImageResult {
  id: string;
  url: string;
  thumbUrl: string;
  alt: string;
  provider: 'unsplash' | 'pexels';
  attribution: string;
}

export const searchFoodReferenceImages = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const query = String(req.query.q || '').trim();
    if (query.length < 2) {
      return next(new AppError('Search query must be at least 2 characters.', 400));
    }

    const unsplashKey = process.env.UNSPLASH_ACCESS_KEY?.trim();
    const pexelsKey = process.env.PEXELS_API_KEY?.trim();

    if (unsplashKey) {
      const apiRes = await fetch(
        `https://api.unsplash.com/search/photos?query=${encodeURIComponent(
          `${query} food cafe`
        )}&per_page=6&orientation=landscape`,
        { headers: { Authorization: `Client-ID ${unsplashKey}` } }
      );
      if (!apiRes.ok) {
        return next(new AppError('Unable to fetch images from Unsplash.', 502));
      }
      const data = (await apiRes.json()) as {
        results?: Array<{
          id: string;
          urls: { regular: string; small: string };
          alt_description?: string;
          user?: { name?: string };
        }>;
      };
      const results: FoodImageResult[] = (data.results || []).map((photo) => ({
        id: photo.id,
        url: photo.urls.regular,
        thumbUrl: photo.urls.small,
        alt: photo.alt_description || query,
        provider: 'unsplash',
        attribution: photo.user?.name ? `Photo by ${photo.user.name} on Unsplash` : 'Unsplash',
      }));
      return sendSuccess(res, 200, 'Food reference images retrieved', {
        provider: 'unsplash',
        configured: true,
        results,
      });
    }

    if (pexelsKey) {
      const apiRes = await fetch(
        `https://api.pexels.com/v1/search?query=${encodeURIComponent(
          `${query} food cafe`
        )}&per_page=6&orientation=landscape`,
        { headers: { Authorization: pexelsKey } }
      );
      if (!apiRes.ok) {
        return next(new AppError('Unable to fetch images from Pexels.', 502));
      }
      const data = (await apiRes.json()) as {
        photos?: Array<{
          id: number;
          src: { large: string; medium: string };
          alt?: string;
          photographer?: string;
        }>;
      };
      const results: FoodImageResult[] = (data.photos || []).map((photo) => ({
        id: String(photo.id),
        url: photo.src.large,
        thumbUrl: photo.src.medium,
        alt: photo.alt || query,
        provider: 'pexels',
        attribution: photo.photographer ? `Photo by ${photo.photographer} on Pexels` : 'Pexels',
      }));
      return sendSuccess(res, 200, 'Food reference images retrieved', {
        provider: 'pexels',
        configured: true,
        results,
      });
    }

    return sendSuccess(
      res,
      200,
      'No image provider key configured. Set UNSPLASH_ACCESS_KEY or PEXELS_API_KEY in server/.env.',
      {
        provider: null,
        configured: false,
        results: [],
      }
    );
  } catch (error) {
    next(error);
  }
};
