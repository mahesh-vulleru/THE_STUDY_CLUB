import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import apiClient from '../../services/api';
import { cafeCategoryService } from '../../services/cafeCategoryService';
import {
  CafeMenuItem,
  CafeMenuSort,
  cafeMenuItemService,
} from '../../services/cafeMenuItemService';

interface CartEntry {
  item: CafeMenuItem;
  quantity: number;
}

function formatPrice(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

function getCategoryId(cat: CafeMenuItem['category']): string {
  return typeof cat === 'string' ? cat : cat._id;
}

const FOOD_IMAGE_BY_KEYWORD: Array<[RegExp, string]> = [
  [/biryani|pulao|rice/i, 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80'],
  [/pizza/i, 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80'],
  [/burger/i, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80'],
  [/dosa|uttapam/i, 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=800&q=80'],
  [/idli|vada/i, 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80'],
  [/sandwich|toast|panini/i, 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80'],
  [/wrap|roll|frankie/i, 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=800&q=80'],
  [/fries|chips|wedges/i, 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80'],
  [/pasta|spaghetti|penne/i, 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=800&q=80'],
  [/noodle|maggi|ramen/i, 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80'],
  [/coffee|latte|cappuccino|espresso|mocha|americano|cold brew/i, 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80'],
  [/tea|chai|matcha/i, 'https://images.unsplash.com/photo-1571934811356-5cc061b6821f?auto=format&fit=crop&w=800&q=80'],
  [/juice|smoothie|shake|lassi|lemonade|cooler/i, 'https://images.unsplash.com/photo-1546173159-315724a31696?auto=format&fit=crop&w=800&q=80'],
  [/cake|brownie|pastry|dessert|cookie|muffin|waffle|ice cream/i, 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=800&q=80'],
  [/salad|bowl/i, 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80'],
];

const DEFAULT_FOOD_IMAGE =
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80';

function resolveFoodImage(item: CafeMenuItem, categoryName?: string): string {
  if (item.imageUrl && item.imageUrl.trim()) return item.imageUrl.trim();
  const haystack = `${item.name} ${categoryName || ''}`;
  const match = FOOD_IMAGE_BY_KEYWORD.find(([pattern]) => pattern.test(haystack));
  return match ? match[1] : DEFAULT_FOOD_IMAGE;
}

function getAvailabilityBadge(status?: string): {
  label: string;
  variant: 'success' | 'neutral' | 'danger';
} {
  switch (status) {
    case 'UNAVAILABLE':
      return { label: 'Unavailable', variant: 'neutral' };
    case 'SOLD_OUT':
      return { label: 'Sold Out', variant: 'danger' };
    default:
      return { label: 'Available', variant: 'success' };
  }
}

export const StudentCafeMenuPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<CafeMenuSort>('name_asc');
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [deliveryType, setDeliveryType] = useState<'TABLE' | 'CABIN' | 'PICKUP'>('TABLE');
  const [deliveryLabel, setDeliveryLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const { data: categories = [] } = useQuery({
    queryKey: ['cafe-categories', 'ACTIVE'],
    queryFn: () => cafeCategoryService.list({ status: 'ACTIVE' }),
    staleTime: 30_000,
  });

  const { data: items = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ['student-cafe-menu', search, activeCategory, sortBy],
    queryFn: () =>
      cafeMenuItemService.list({
        search: search || undefined,
        category: activeCategory !== 'ALL' ? activeCategory : undefined,
        status: 'ACTIVE',
        sort: sortBy,
      }),
    staleTime: 15_000,
  });

  const groupedByCategory = useMemo(() => {
    const map = new Map<string, { id: string; name: string; items: CafeMenuItem[] }>();
    for (const item of items) {
      const catId = getCategoryId(item.category);
      const catName =
        typeof item.category === 'string'
          ? categories.find((c) => c._id === catId)?.name || 'Other'
          : item.category.name;
      const existing = map.get(catId) || { id: catId, name: catName, items: [] };
      existing.items.push(item);
      map.set(catId, existing);
    }
    return Array.from(map.values());
  }, [items, categories]);

  const cartCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);
  const cartTotal = cart.reduce((sum, entry) => sum + entry.item.price * entry.quantity, 0);

  const addToCart = (item: CafeMenuItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((e) => e.item._id === item._id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { item, quantity: 1 }];
    });
    setFeedback({ type: 'success', text: `Added ${item.name} to cart.` });
  };

  const updateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((e) => (e.item._id === id ? { ...e, quantity: e.quantity + delta } : e))
        .filter((e) => e.quantity > 0)
    );
  };

  const placeOrderMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post('/student/orders', {
        items: cart.map((c) => ({ menuItem: c.item._id, quantity: c.quantity })),
        deliveryLocation: {
          type: deliveryType,
          label:
            deliveryLabel.trim() || (deliveryType === 'PICKUP' ? 'Pickup Counter' : 'Main Area'),
        },
        notes: notes.trim(),
      });
      return res.data;
    },
    onSuccess: () => {
      setCart([]);
      setCartOpen(false);
      setDeliveryLabel('');
      setNotes('');
      setFeedback({ type: 'success', text: 'Order placed successfully! Track it in My Orders.' });
      queryClient.invalidateQueries({ queryKey: ['student-my-orders'] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to place order.';
      setFeedback({ type: 'error', text: msg });
    },
  });

  return (
    <DashboardShell title="Café Menu" roleLabel="Student Portal">
      <div className="space-y-6">
        {/* Zomato-inspired Food Discovery Header */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-serif text-3xl font-bold text-[#1C1C1C]">
                Order Fresh from <span className="text-[#E23744]">Study Café</span>
              </h2>
              <p className="mt-1 text-sm text-stone-500">
                Handcrafted coffee, snacks, and meals delivered straight to your seat or cabin.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E23744] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#cb2b37] active:scale-[0.98]"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>Cart ({cartCount})</span>
              {cartTotal > 0 && (
                <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-xs">
                  {formatPrice(cartTotal)}
                </span>
              )}
            </button>
          </div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#E23744]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search for coffee, burgers, sandwiches, desserts..."
                aria-label="Search café menu"
                className="w-full rounded-xl border border-stone-200 bg-stone-50/70 py-2.5 pl-10 pr-4 text-sm text-[#1C1C1C] placeholder:text-stone-400 focus:border-[#E23744] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E23744]/15"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as CafeMenuSort)}
              aria-label="Sort menu items"
              className="rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm font-medium text-stone-700 focus:border-[#E23744] focus:outline-none sm:w-48"
            >
              <option value="name_asc">Sort: Name (A–Z)</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest First</option>
            </select>
          </div>

          {/* Horizontal Category Pills */}
          <div
            className="mt-4 flex gap-2 overflow-x-auto pb-1"
            role="tablist"
            aria-label="Menu categories"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'ALL'}
              onClick={() => setActiveCategory('ALL')}
              className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition-all ${
                activeCategory === 'ALL'
                  ? 'border-[#E23744] bg-[#E23744] text-white shadow-xs'
                  : 'border-stone-200 bg-white text-stone-600 hover:border-[#E23744]/40 hover:text-[#E23744]'
              }`}
            >
              All Items
            </button>
            {categories.map((cat) => (
              <button
                key={cat._id}
                type="button"
                role="tab"
                aria-selected={activeCategory === cat._id}
                onClick={() => setActiveCategory(cat._id)}
                className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition-all ${
                  activeCategory === cat._id
                    ? 'border-[#E23744] bg-[#E23744] text-white shadow-xs'
                    : 'border-stone-200 bg-white text-stone-600 hover:border-[#E23744]/40 hover:text-[#E23744]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {feedback && (
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
            role="status"
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {isLoading && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="overflow-hidden rounded-2xl border border-stone-200 bg-white p-3">
                <Skeleton className="h-44 w-full rounded-xl" />
                <Skeleton className="mt-3 h-5 w-32" />
                <Skeleton className="mt-2 h-4 w-full" />
              </div>
            ))}
          </div>
        )}

        {isError && !isLoading && (
          <ErrorState
            message={error instanceof Error ? error.message : 'Unable to load the café menu.'}
            onRetry={() => refetch()}
          />
        )}

        {!isLoading && !isError && groupedByCategory.length === 0 && (
          <EmptyState
            title="No menu items available"
            description="Try a different category or search term."
          />
        )}

        {!isLoading &&
          !isError &&
          groupedByCategory.map((group) => (
            <section key={group.id} className="space-y-4">
              <div className="flex items-center justify-between border-b border-stone-200 pb-2">
                <h3 className="font-serif text-2xl font-bold text-[#1C1C1C]">{group.name}</h3>
                <span className="text-xs font-medium text-stone-500">
                  {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {group.items.map((item) => {
                  const avail = item.availabilityStatus || 'AVAILABLE';
                  const badge = getAvailabilityBadge(avail);
                  const canOrder = avail === 'AVAILABLE';

                  return (
                    <div
                      key={item._id}
                      className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-stone-200/90 bg-white p-3 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
                    >
                      <div>
                        <div className="relative h-48 w-full overflow-hidden rounded-xl bg-stone-100">
                          <img
                            src={resolveFoodImage(item, group.name)}
                            alt={item.name}
                            loading="lazy"
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (img.src !== DEFAULT_FOOD_IMAGE) img.src = DEFAULT_FOOD_IMAGE;
                            }}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <span className="absolute right-2.5 top-2.5">
                            <Badge variant={badge.variant}>{badge.label}</Badge>
                          </span>
                          <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-stone-700 shadow-xs">
                            <Clock className="h-3 w-3 text-[#E23744]" />
                            {item.preparationTimeMinutes} min
                          </span>
                        </div>

                        <div className="mt-3 px-1">
                          <h4 className="font-serif text-lg font-bold text-[#1C1C1C]">{item.name}</h4>
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-500">
                            {item.description || 'Freshly prepared at THE STUDY CLUB Café.'}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-stone-100 px-1 pt-3">
                        <span className="font-sans text-lg font-bold text-[#1C1C1C]">
                          {formatPrice(item.price)}
                        </span>
                        <button
                          type="button"
                          disabled={!canOrder}
                          onClick={() => addToCart(item)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-1.5 text-xs font-bold uppercase tracking-wide transition-colors ${
                            canOrder
                              ? 'border-[#E23744] bg-[#E23744]/5 text-[#E23744] hover:bg-[#E23744] hover:text-white'
                              : 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-400'
                          }`}
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          {canOrder ? 'Add' : badge.label}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
      </div>

      {/* Redesigned Cart Modal */}
      <Modal isOpen={cartOpen} onClose={() => setCartOpen(false)} title="Your Order Summary">
        {cart.length === 0 ? (
          <p className="py-8 text-center text-sm text-stone-500">
            Your cart is empty. Add items from the menu to place an order.
          </p>
        ) : (
          <div className="space-y-4">
            <ul className="max-h-60 divide-y divide-stone-100 overflow-y-auto pr-1">
              {cart.map((entry) => (
                <li key={entry.item._id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-semibold text-[#1C1C1C]">{entry.item.name}</p>
                    <p className="text-xs text-stone-500">
                      {formatPrice(entry.item.price)} × {entry.quantity} ={' '}
                      <span className="font-semibold text-[#1C1C1C]">
                        {formatPrice(entry.item.price * entry.quantity)}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateQty(entry.item._id, -1)}
                      className="rounded-md border border-stone-300 p-1 hover:bg-stone-100"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-5 text-center text-xs font-bold">{entry.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(entry.item._id, 1)}
                      className="rounded-md border border-stone-300 p-1 hover:bg-stone-100"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateQty(entry.item._id, -entry.quantity)}
                      className="ml-1 text-red-600 hover:text-red-800"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-stone-600">
                  Delivery Type
                </label>
                <select
                  value={deliveryType}
                  onChange={(e) => setDeliveryType(e.target.value as 'TABLE' | 'CABIN' | 'PICKUP')}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-[#E23744] focus:outline-none"
                >
                  <option value="TABLE">Table</option>
                  <option value="CABIN">Cabin</option>
                  <option value="PICKUP">Pickup Counter</option>
                </select>
              </div>
              <Input
                label="Location Label"
                value={deliveryLabel}
                onChange={(e) => setDeliveryLabel(e.target.value)}
                placeholder="e.g. Table 4 / Cabin 2"
              />
            </div>

            <Input
              label="Cooking Notes (Optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Less sugar, extra hot..."
            />

            <div className="flex items-center justify-between rounded-xl bg-stone-50 px-4 py-3 text-base font-bold text-[#1C1C1C]">
              <span>Grand Total</span>
              <span className="text-[#E23744]">{formatPrice(cartTotal)}</span>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" size="sm" onClick={() => setCartOpen(false)}>
                Add More
              </Button>
              <button
                type="button"
                disabled={placeOrderMutation.isPending}
                onClick={() => placeOrderMutation.mutate()}
                className="rounded-lg bg-[#E23744] px-5 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#cb2b37] disabled:opacity-60"
              >
                {placeOrderMutation.isPending ? 'Placing Order...' : 'Place Order'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
};
