import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Coffee, Minus, Plus, Search, ShoppingBag, ShoppingCart, Trash2 } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import apiClient from '../../services/api';
import { cafeCategoryService } from '../../services/cafeCategoryService';
import { CafeMenuItem, cafeMenuItemService } from '../../services/cafeMenuItemService';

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

function getAvailabilityBadge(status?: string): { label: string; variant: 'success' | 'neutral' | 'danger' } {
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
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [deliveryType, setDeliveryType] = useState<'TABLE' | 'CABIN' | 'PICKUP'>('TABLE');
  const [deliveryLabel, setDeliveryLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { data: categories = [] } = useQuery({
    queryKey: ['cafe-categories', 'ACTIVE'],
    queryFn: () => cafeCategoryService.list({ status: 'ACTIVE' }),
    staleTime: 30_000,
  });

  const { data: items = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ['student-cafe-menu', search, activeCategory],
    queryFn: () =>
      cafeMenuItemService.list({
        search: search || undefined,
        category: activeCategory !== 'ALL' ? activeCategory : undefined,
        status: 'ACTIVE',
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
          label: deliveryLabel.trim() || (deliveryType === 'PICKUP' ? 'Pickup Counter' : 'Main Area'),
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
        <div className="flex flex-col gap-4 rounded-xl border border-stone-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#17251D]">Order from the Study Café</h2>
            <p className="mt-1 text-sm text-stone-600">
              Browse fresh brews and snacks by category and get them delivered to your desk or cabin.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => setCartOpen(true)}
            className="inline-flex items-center gap-2"
          >
            <ShoppingCart className="h-4 w-4" />
            Cart ({cartCount})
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
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search food or drinks..."
              aria-label="Search café menu"
              className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#26382B] focus:outline-none focus:ring-2 focus:ring-[#26382B]/20"
            />
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Menu categories">
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'ALL'}
              onClick={() => setActiveCategory('ALL')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeCategory === 'ALL'
                  ? 'bg-[#17251D] text-[#F5F0E6]'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat._id}
                type="button"
                role="tab"
                aria-selected={activeCategory === cat._id}
                onClick={() => setActiveCategory(cat._id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeCategory === cat._id
                    ? 'bg-[#17251D] text-[#F5F0E6]'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </Card>

        {isLoading && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i}>
                <Skeleton className="h-40 w-full" />
                <Skeleton className="mt-3 h-5 w-32" />
                <Skeleton className="mt-2 h-4 w-full" />
              </Card>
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
            <section key={group.id} className="space-y-3">
              <h3 className="font-serif text-xl font-bold text-[#17251D]">{group.name}</h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {group.items.map((item) => {
                  const avail = item.availabilityStatus || 'AVAILABLE';
                  const badge = getAvailabilityBadge(avail);
                  const canOrder = avail === 'AVAILABLE';

                  return (
                    <Card key={item._id} className="flex flex-col justify-between gap-3 overflow-hidden">
                      <div>
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            loading="lazy"
                            className="h-40 w-full rounded-lg object-cover bg-stone-100"
                          />
                        ) : (
                          <div className="flex h-40 w-full items-center justify-center rounded-lg bg-[#F5F0E6] text-[#B89550]">
                            <Coffee className="h-9 w-9" />
                          </div>
                        )}
                        <div className="mt-3 flex items-start justify-between gap-2">
                          <h4 className="font-serif text-lg font-bold text-[#17251D]">{item.name}</h4>
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-stone-600 line-clamp-2">
                          {item.description || 'Freshly prepared at THE STUDY CLUB Café.'}
                        </p>
                      </div>

                      <div className="flex items-center justify-between border-t border-stone-100 pt-3">
                        <span className="font-serif text-lg font-bold text-[#17251D]">
                          {formatPrice(item.price)}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          disabled={!canOrder}
                          onClick={() => addToCart(item)}
                          className="inline-flex items-center gap-1.5"
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          {canOrder ? 'Add to Cart' : badge.label}
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
      </div>

      <Modal isOpen={cartOpen} onClose={() => setCartOpen(false)} title="Your Café Cart">
        {cart.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-500">Your cart is empty.</p>
        ) : (
          <div className="space-y-4">
            <ul className="divide-y divide-stone-100">
              {cart.map((entry) => (
                <li key={entry.item._id} className="flex items-center justify-between py-2 text-sm">
                  <div>
                    <p className="font-semibold text-[#17251D]">{entry.item.name}</p>
                    <p className="text-xs text-stone-500">{formatPrice(entry.item.price)} each</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateQty(entry.item._id, -1)}
                      className="rounded border border-stone-300 p-1 hover:bg-stone-100"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-5 text-center text-xs font-semibold">{entry.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(entry.item._id, 1)}
                      className="rounded border border-stone-300 p-1 hover:bg-stone-100"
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
                <label className="mb-1 block text-xs font-semibold uppercase text-[#26382B]">
                  Delivery Type
                </label>
                <select
                  value={deliveryType}
                  onChange={(e) => setDeliveryType(e.target.value as 'TABLE' | 'CABIN' | 'PICKUP')}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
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
              label="Notes (Optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Less sugar, extra hot..."
            />

            <div className="flex items-center justify-between border-t border-stone-200 pt-3 text-base font-bold text-[#17251D]">
              <span>Total</span>
              <span>{formatPrice(cartTotal)}</span>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setCartOpen(false)}>
                Continue Browsing
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={placeOrderMutation.isPending}
                onClick={() => placeOrderMutation.mutate()}
              >
                {placeOrderMutation.isPending ? 'Placing...' : 'Place Order'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
};
