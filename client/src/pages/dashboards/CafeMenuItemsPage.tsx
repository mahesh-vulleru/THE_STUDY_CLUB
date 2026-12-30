import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Coffee, Pencil, Plus, Search, Tags, Trash2, UtensilsCrossed } from 'lucide-react';
import { DashboardShell, NavItem } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import { cafeCategoryService } from '../../services/cafeCategoryService';
import { DEFAULT_FOOD_IMAGE, resolveFoodImage } from '../../utils/foodImages';
import {
  CafeMenuItem,
  CafeMenuSort,
  cafeMenuItemService,
} from '../../services/cafeMenuItemService';

const cafeNav: NavItem[] = [
  { label: 'Café Overview', to: '/dashboard/cafe', icon: Coffee },
  { label: 'Categories', to: '/dashboard/cafe/categories', icon: Tags },
  { label: 'Menu Items', to: '/dashboard/cafe/menu-items', icon: UtensilsCrossed },
];

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'response' in err) {
    const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
    if (msg) return msg;
  }
  return err instanceof Error ? err.message : fallback;
}

function getCategoryId(cat: CafeMenuItem['category']): string {
  return typeof cat === 'string' ? cat : cat._id;
}

function getCategoryName(cat: CafeMenuItem['category']): string {
  return typeof cat === 'string' ? 'Unknown' : cat.name;
}

function formatPrice(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

export const CafeMenuItemsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<'ALL' | 'AVAILABLE' | 'UNAVAILABLE' | 'SOLD_OUT'>('ALL');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<CafeMenuSort>('name_asc');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CafeMenuItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CafeMenuItem | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [prepTime, setPrepTime] = useState('5');
  const [formError, setFormError] = useState('');
  const [imageResults, setImageResults] = useState<
    Array<{ id: string; url: string; thumbUrl: string; alt: string; attribution: string }>
  >([]);
  const [imageSearchMsg, setImageSearchMsg] = useState('');
  const [searchingImages, setSearchingImages] = useState(false);

  const handleSearchImages = async () => {
    const q = name.trim();
    if (q.length < 2) {
      setImageSearchMsg('Enter an item name first to search images.');
      return;
    }
    setSearchingImages(true);
    setImageSearchMsg('');
    try {
      const res = await cafeMenuItemService.searchImages(q);
      setImageResults(res.results);
      if (!res.configured) {
        setImageSearchMsg(res.message);
      } else if (res.results.length === 0) {
        setImageSearchMsg('No matching food images found.');
      }
    } catch {
      setImageSearchMsg('Could not fetch online images. You can paste a URL manually.');
    } finally {
      setSearchingImages(false);
    }
  };

  const { data: categories = [] } = useQuery({
    queryKey: ['cafe-categories', 'ACTIVE'],
    queryFn: () => cafeCategoryService.list({ status: 'ACTIVE' }),
    staleTime: 30_000,
  });

  const { data: items = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ['cafe-menu-items', search, categoryFilter, availabilityFilter, minPrice, maxPrice, sortBy],
    queryFn: () =>
      cafeMenuItemService.list({
        search,
        category: categoryFilter || undefined,
        availability: availabilityFilter,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice || undefined,
        sort: sortBy,
      }),
    staleTime: 15_000,
  });

  const hasActiveFilters = Boolean(
    search.trim() ||
      categoryFilter ||
      availabilityFilter !== 'ALL' ||
      minPrice ||
      maxPrice ||
      sortBy !== 'name_asc'
  );

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('');
    setAvailabilityFilter('ALL');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('name_asc');
  };

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['cafe-menu-items'] });
  };

  const createMutation = useMutation({
    mutationFn: cafeMenuItemService.create,
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Menu item added successfully.' });
      closeModal();
      invalidate();
    },
    onError: (err) => setFormError(extractErrorMessage(err, 'Failed to create menu item.')),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof cafeMenuItemService.update>[1] }) =>
      cafeMenuItemService.update(id, payload),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Menu item updated successfully.' });
      closeModal();
      invalidate();
    },
    onError: (err) => setFormError(extractErrorMessage(err, 'Failed to update menu item.')),
  });

  const deleteMutation = useMutation({
    mutationFn: cafeMenuItemService.remove,
    onSuccess: (res) => {
      setFeedback({
        type: 'success',
        text: res.deactivated
          ? 'Item is linked to orders and was safely deactivated.'
          : 'Menu item deleted successfully.',
      });
      setDeleteTarget(null);
      invalidate();
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to delete menu item.') });
      setDeleteTarget(null);
    },
  });

  const openCreateModal = () => {
    setEditing(null);
    setName('');
    setCategory(categories[0]?._id || '');
    setDescription('');
    setPrice('');
    setImageUrl('');
    setPrepTime('5');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item: CafeMenuItem) => {
    setEditing(item);
    setName(item.name);
    setCategory(getCategoryId(item.category));
    setDescription(item.description || '');
    setPrice(String(item.price));
    setImageUrl(item.imageUrl || '');
    setPrepTime(String(item.preparationTimeMinutes));
    setFormError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    setFormError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(price);
    const numericPrep = Number(prepTime);

    if (name.trim().length < 2) {
      setFormError('Item name must be at least 2 characters.');
      return;
    }
    if (!category) {
      setFormError('Please select a valid category.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setFormError('Price must be greater than zero.');
      return;
    }
    if (!Number.isInteger(numericPrep) || numericPrep < 1 || numericPrep > 180) {
      setFormError('Preparation time must be between 1 and 180 minutes.');
      return;
    }

    setFormError('');
    const payload = {
      name: name.trim(),
      category,
      description: description.trim(),
      price: numericPrice,
      imageUrl: imageUrl.trim(),
      preparationTimeMinutes: numericPrep,
    };

    if (editing) {
      updateMutation.mutate({ id: editing._id, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <DashboardShell title="Menu Items" roleLabel="Café Operations" navItems={cafeNav}>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 rounded-xl border border-stone-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#17251D]">Café Menu Items</h2>
            <p className="mt-1 text-sm text-stone-600">
              Add, edit, filter, and manage beverages and snacks linked to café categories.
            </p>
          </div>
          <Button type="button" onClick={openCreateModal} className="inline-flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Add Menu Item
          </Button>
        </div>

        {feedback && (
          <div
            className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
            role="status"
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="text-xs font-semibold underline">
              Dismiss
            </button>
          </div>
        )}

        <Card className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search menu items by name..."
                aria-label="Search menu items"
                className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm text-[#292B28] focus:border-[#26382B] focus:outline-none focus:ring-2 focus:ring-[#26382B]/20"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-[#292B28] focus:border-[#26382B] focus:outline-none sm:w-48"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <select
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value as 'ALL' | 'AVAILABLE' | 'UNAVAILABLE' | 'SOLD_OUT')}
              aria-label="Filter by availability"
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-[#292B28] focus:border-[#26382B] focus:outline-none sm:w-44"
            >
              <option value="ALL">All Availability</option>
              <option value="AVAILABLE">Available</option>
              <option value="UNAVAILABLE">Unavailable</option>
              <option value="SOLD_OUT">Sold Out</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-stone-100 pt-3">
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                step="1"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="Min ₹"
                aria-label="Minimum price"
                className="w-24 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-[#292B28] focus:border-[#26382B] focus:outline-none"
              />
              <span className="text-xs text-stone-400">–</span>
              <input
                type="number"
                min="0"
                step="1"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Max ₹"
                aria-label="Maximum price"
                className="w-24 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-[#292B28] focus:border-[#26382B] focus:outline-none"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as CafeMenuSort)}
              aria-label="Sort menu items"
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm text-[#292B28] focus:border-[#26382B] focus:outline-none"
            >
              <option value="name_asc">Sort: Name (A–Z)</option>
              <option value="price_asc">Sort: Price (Low to High)</option>
              <option value="price_desc">Sort: Price (High to Low)</option>
              <option value="newest">Sort: Newest First</option>
            </select>

            <div className="ml-auto flex items-center gap-3">
              <span className="text-xs font-medium text-stone-600" role="status">
                {items.length} {items.length === 1 ? 'item' : 'items'}
              </span>
              {hasActiveFilters && (
                <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
                  Clear Filters
                </Button>
              )}
            </div>
          </div>
        </Card>

        {isLoading && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i}>
                <Skeleton className="h-36 w-full" />
                <Skeleton className="mt-3 h-5 w-32" />
                <Skeleton className="mt-2 h-4 w-full" />
              </Card>
            ))}
          </div>
        )}

        {isError && !isLoading && (
          <ErrorState
            message={extractErrorMessage(error, 'Unable to load menu items.')}
            onRetry={() => refetch()}
          />
        )}

        {!isLoading && !isError && items.length === 0 && (
          <EmptyState
            title="No menu items found"
            description={
              search || categoryFilter
                ? 'Try clearing your search or category filter.'
                : 'Add your first café menu item to populate the menu.'
            }
            action={
              !search && !categoryFilter ? (
                <Button type="button" size="sm" onClick={openCreateModal}>
                  Add Menu Item
                </Button>
              ) : undefined
            }
          />
        )}

        {!isLoading && !isError && items.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <Card key={item._id} className="flex flex-col justify-between gap-4 overflow-hidden">
                <div className="space-y-3">
                  <div className="h-40 w-full overflow-hidden rounded-lg bg-stone-100">
                    <img
                      src={resolveFoodImage(item.imageUrl, item.name, getCategoryName(item.category))}
                      alt={item.name}
                      loading="lazy"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.src !== DEFAULT_FOOD_IMAGE) img.src = DEFAULT_FOOD_IMAGE;
                      }}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-serif text-lg font-bold text-[#17251D]">{item.name}</h3>
                      <p className="text-xs font-medium text-[#B89550]">{getCategoryName(item.category)}</p>
                    </div>
                    <Badge variant={item.status === 'ACTIVE' ? 'forest' : 'neutral'}>
                      {item.status}
                    </Badge>
                  </div>

                  <p className="text-sm text-stone-600 line-clamp-2">
                    {item.description || 'No description provided.'}
                  </p>

                  <div className="flex items-center justify-between text-sm">
                    <span className="font-serif text-lg font-bold text-[#17251D]">
                      {formatPrice(item.price)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-stone-500">
                      <Clock className="h-3.5 w-3.5" />
                      {item.preparationTimeMinutes} min
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 border-t border-stone-100 pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openEditModal(item)}
                    className="inline-flex items-center gap-1.5"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setDeleteTarget(item)}
                    className="inline-flex items-center gap-1.5 text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={closeModal}
        title={editing ? 'Edit Menu Item' : 'Add Menu Item'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Item Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Cappuccino"
            required
          />

          <div>
            <label
              htmlFor="item-category"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#26382B]"
            >
              Category
            </label>
            <select
              id="item-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              required
              className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-[#292B28] focus:border-[#26382B] focus:outline-none focus:ring-2 focus:ring-[#26382B]/20"
            >
              <option value="">Select a category</option>
              {categories.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Price (INR)"
              type="number"
              step="0.01"
              min="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="180"
              required
            />
            <Input
              label="Prep Time (min)"
              type="number"
              min="1"
              max="180"
              value={prepTime}
              onChange={(e) => setPrepTime(e.target.value)}
              placeholder="5"
              required
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  label="Image URL (Optional)"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSearchImages}
                disabled={searchingImages}
              >
                {searchingImages ? 'Searching...' : 'Search Online'}
              </Button>
              {imageUrl && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setImageUrl('')}
                >
                  Remove
                </Button>
              )}
            </div>

            {imageUrl && (
              <img
                src={imageUrl}
                alt="Selected preview"
                className="h-28 w-full rounded-lg border border-stone-200 object-cover bg-stone-100"
              />
            )}

            {imageSearchMsg && (
              <p className="text-xs text-stone-500">{imageSearchMsg}</p>
            )}

            {imageResults.length > 0 && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                {imageResults.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setImageUrl(img.url)}
                    title={img.attribution}
                    className={`overflow-hidden rounded-lg border-2 transition-all ${
                      imageUrl === img.url
                        ? 'border-[#B89550]'
                        : 'border-transparent hover:border-stone-300'
                    }`}
                  >
                    <img
                      src={img.thumbUrl}
                      alt={img.alt}
                      loading="lazy"
                      className="h-16 w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="item-description"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#26382B]"
            >
              Description
            </label>
            <textarea
              id="item-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={400}
              placeholder="Short description of the item"
              className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-[#292B28] focus:border-[#26382B] focus:outline-none focus:ring-2 focus:ring-[#26382B]/20"
            />
          </div>

          {formError && <p className="text-xs font-medium text-red-600">{formError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isSaving}>
              {isSaving ? 'Saving...' : editing ? 'Save Changes' : 'Add Item'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Menu Item"
      >
        <p className="text-sm text-stone-600">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-[#17251D]">{deleteTarget?.name}</span>? If it is
          referenced by existing orders, it will be safely deactivated instead.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={deleteMutation.isPending}
            onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
            className="bg-red-700 text-white hover:bg-red-800"
          >
            {deleteMutation.isPending ? 'Deleting...' : 'Confirm Delete'}
          </Button>
        </div>
      </Modal>
    </DashboardShell>
  );
};
