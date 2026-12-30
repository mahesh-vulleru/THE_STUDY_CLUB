import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  History,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import {
  CafeInventoryItem,
  cafeInventoryService,
} from '../../services/cafeInventoryService';

function extractMsg(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'response' in err) {
    const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
    if (msg) return msg;
  }
  return err instanceof Error ? err.message : fallback;
}

export const CafeInventoryPage: React.FC = () => {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editing, setEditing] = useState<CafeInventoryItem | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('General');
  const [quantity, setQuantity] = useState('0');
  const [unit, setUnit] = useState('kg');
  const [minStock, setMinStock] = useState('5');
  const [supplierName, setSupplierName] = useState('');
  const [formError, setFormError] = useState('');

  const [adjustTarget, setAdjustTarget] = useState<CafeInventoryItem | null>(null);
  const [adjustType, setAdjustType] = useState<'IN' | 'OUT'>('IN');
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustError, setAdjustError] = useState('');

  const [historyTarget, setHistoryTarget] = useState<CafeInventoryItem | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['cafe-inventory', search, lowStockOnly],
    queryFn: () => cafeInventoryService.list({ search, lowStock: lowStockOnly }),
    staleTime: 15_000,
  });

  const { data: transactions = [], isLoading: loadingTx } = useQuery({
    queryKey: ['cafe-inventory-tx', historyTarget?._id],
    queryFn: () => cafeInventoryService.getTransactions(historyTarget!._id),
    enabled: Boolean(historyTarget),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['cafe-inventory'] });
    qc.invalidateQueries({ queryKey: ['cafe-inventory-tx'] });
  };

  const createMutation = useMutation({
    mutationFn: cafeInventoryService.create,
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Ingredient added to inventory.' });
      setItemModalOpen(false);
      invalidate();
    },
    onError: (err) => setFormError(extractMsg(err, 'Failed to add ingredient.')),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<CafeInventoryItem> }) =>
      cafeInventoryService.update(id, payload),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Ingredient updated.' });
      setItemModalOpen(false);
      invalidate();
    },
    onError: (err) => setFormError(extractMsg(err, 'Failed to update ingredient.')),
  });

  const deactivateMutation = useMutation({
    mutationFn: cafeInventoryService.deactivate,
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Ingredient deactivated safely.' });
      invalidate();
    },
    onError: (err) => setFeedback({ type: 'error', text: extractMsg(err, 'Failed to deactivate.') }),
  });

  const adjustMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { type: 'IN' | 'OUT'; quantity: number; reason: string } }) =>
      cafeInventoryService.adjustStock(id, payload),
    onSuccess: (res) => {
      setFeedback({
        type: 'success',
        text: res.isLowStock
          ? `Stock updated. Alert: ${res.item.name} is low on stock!`
          : 'Stock updated successfully.',
      });
      setAdjustTarget(null);
      setAdjustQty('');
      setAdjustReason('');
      invalidate();
    },
    onError: (err) => setAdjustError(extractMsg(err, 'Failed to adjust stock.')),
  });

  const openAdd = () => {
    setEditing(null);
    setName('');
    setCategory('General');
    setQuantity('0');
    setUnit('kg');
    setMinStock('5');
    setSupplierName('');
    setFormError('');
    setItemModalOpen(true);
  };

  const openEdit = (item: CafeInventoryItem) => {
    setEditing(item);
    setName(item.name);
    setCategory(item.category);
    setQuantity(String(item.quantity));
    setUnit(item.unit);
    setMinStock(String(item.minStock));
    setSupplierName(item.supplierName || '');
    setFormError('');
    setItemModalOpen(true);
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setFormError('Ingredient name must be at least 2 characters.');
      return;
    }
    if (editing) {
      updateMutation.mutate({
        id: editing._id,
        payload: {
          name: name.trim(),
          category: category.trim(),
          unit: unit.trim(),
          minStock: Number(minStock),
          supplierName: supplierName.trim(),
        },
      });
    } else {
      createMutation.mutate({
        name: name.trim(),
        category: category.trim(),
        quantity: Number(quantity),
        unit: unit.trim(),
        minStock: Number(minStock),
        supplierName: supplierName.trim(),
      });
    }
  };

  const items = data?.items ?? [];
  const summary = data?.summary ?? { totalItems: 0, inStockCount: 0, lowStockCount: 0 };

  return (
    <DashboardShell title="Inventory" roleLabel="Café Operations">
      <div className="space-y-6">
        <div className="flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#28170F]">Café Inventory</h2>
            <p className="mt-1 text-sm text-stone-600">
              Track ingredients, stock-in/stock-out transactions, and low-stock alerts.
            </p>
          </div>
          <Button type="button" onClick={openAdd} className="inline-flex items-center gap-2 bg-[#F47716] text-white hover:bg-[#EA580C]">
            <Plus className="h-4 w-4" />
            Add Ingredient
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card className="flex items-center gap-3.5">
            <div className="rounded-xl bg-orange-50 p-3 text-[#F47716]">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-stone-500">Total Ingredients</p>
              <p className="text-2xl font-bold text-[#28170F]">{summary.totalItems}</p>
            </div>
          </Card>
          <Card className="flex items-center gap-3.5">
            <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
              <ArrowUpCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-stone-500">In Stock</p>
              <p className="text-2xl font-bold text-emerald-700">{summary.inStockCount}</p>
            </div>
          </Card>
          <Card className="flex items-center gap-3.5">
            <div className="rounded-xl bg-red-50 p-3 text-red-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-stone-500">Low Stock Alerts</p>
              <p className="text-2xl font-bold text-red-600">{summary.lowStockCount}</p>
            </div>
          </Card>
        </div>

        <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ingredients..."
              className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#F47716] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setLowStockOnly((v) => !v)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              lowStockOnly
                ? 'bg-red-600 text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            {lowStockOnly ? 'Showing Low Stock Only' : 'Filter Low Stock'}
          </button>
        </Card>

        {isLoading && (
          <Card>
            <Skeleton className="h-32 w-full" />
          </Card>
        )}

        {isError && !isLoading && (
          <ErrorState message={extractMsg(error, 'Failed to load inventory.')} onRetry={() => refetch()} />
        )}

        {!isLoading && !isError && items.length === 0 && (
          <EmptyState
            title="No inventory items found"
            description="Add ingredients to begin tracking stock levels and alerts."
          />
        )}

        {!isLoading && !isError && items.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const isLow = item.quantity <= item.minStock;
              return (
                <Card
                  key={item._id}
                  className={isLow ? 'border-2 border-red-200 bg-red-50/30' : 'bg-white'}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-serif text-lg font-bold text-[#28170F]">{item.name}</h3>
                      <p className="text-xs text-stone-500">
                        {item.category} {item.supplierName ? `· ${item.supplierName}` : ''}
                      </p>
                    </div>
                    <Badge variant={isLow ? 'danger' : 'success'}>
                      {isLow ? 'Low Stock' : 'In Stock'}
                    </Badge>
                  </div>

                  <p className="mt-3 text-2xl font-bold text-[#28170F]">
                    {item.quantity} <span className="text-sm font-normal text-stone-500">{item.unit}</span>
                  </p>
                  <p className="text-xs text-stone-500">Min alert threshold: {item.minStock} {item.unit}</p>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-stone-100 pt-3">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setAdjustTarget(item);
                        setAdjustType('IN');
                        setAdjustError('');
                      }}
                      className="inline-flex items-center gap-1 text-emerald-700"
                    >
                      <ArrowUpCircle className="h-3.5 w-3.5" />
                      In
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setAdjustTarget(item);
                        setAdjustType('OUT');
                        setAdjustError('');
                      }}
                      className="inline-flex items-center gap-1 text-amber-700"
                    >
                      <ArrowDownCircle className="h-3.5 w-3.5" />
                      Out
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => setHistoryTarget(item)}>
                      <History className="h-3.5 w-3.5" />
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => openEdit(item)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => deactivateMutation.mutate(item._id)}
                      className="text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        isOpen={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editing ? 'Edit Ingredient' : 'Add Ingredient'}
      >
        <form onSubmit={handleSaveItem} className="space-y-3">
          <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Category" value={category} onChange={(e) => setCategory(e.target.value)} required />
            <Input label="Unit (kg/L/pcs)" value={unit} onChange={(e) => setUnit(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            {!editing && (
              <Input
                label="Initial Quantity"
                type="number"
                min="0"
                step="0.01"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
            )}
            <Input
              label="Min Stock Alert"
              type="number"
              min="0"
              step="0.01"
              value={minStock}
              onChange={(e) => setMinStock(e.target.value)}
              required
            />
          </div>
          <Input label="Supplier (Optional)" value={supplierName} onChange={(e) => setSupplierName(e.target.value)} />
          {formError && <p className="text-xs font-medium text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setItemModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              {editing ? 'Save Changes' : 'Add Ingredient'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Stock Adjustment Modal */}
      <Modal
        isOpen={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`${adjustType === 'IN' ? 'Stock In' : 'Stock Out'} — ${adjustTarget?.name || ''}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!adjustTarget) return;
            adjustMutation.mutate({
              id: adjustTarget._id,
              payload: {
                type: adjustType,
                quantity: Number(adjustQty),
                reason: adjustReason.trim(),
              },
            });
          }}
          className="space-y-3"
        >
          <p className="text-xs text-stone-500">
            Current stock: <span className="font-bold text-[#28170F]">{adjustTarget?.quantity} {adjustTarget?.unit}</span>
          </p>
          <Input
            label="Quantity"
            type="number"
            min="0.01"
            step="0.01"
            value={adjustQty}
            onChange={(e) => setAdjustQty(e.target.value)}
            required
          />
          <Input
            label="Reason"
            value={adjustReason}
            onChange={(e) => setAdjustReason(e.target.value)}
            placeholder="e.g. Restock delivery / Order usage"
            required
          />
          {adjustError && <p className="text-xs font-medium text-red-600">{adjustError}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setAdjustTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={adjustMutation.isPending}>
              Confirm {adjustType === 'IN' ? 'Stock In' : 'Stock Out'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Transaction History Modal */}
      <Modal
        isOpen={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={`Stock History — ${historyTarget?.name || ''}`}
      >
        {loadingTx ? (
          <Skeleton className="h-24 w-full" />
        ) : transactions.length === 0 ? (
          <p className="text-sm text-stone-500">No stock transactions recorded yet.</p>
        ) : (
          <ul className="max-h-72 space-y-2 overflow-y-auto text-xs">
            {transactions.map((tx) => (
              <li key={tx._id} className="flex items-center justify-between border-b border-stone-100 pb-2">
                <div>
                  <span className={tx.type === 'IN' ? 'font-bold text-emerald-700' : 'font-bold text-amber-700'}>
                    {tx.type === 'IN' ? '+' : '-'}{tx.quantity}
                  </span>{' '}
                  <span className="text-stone-700">({tx.previousQuantity} → {tx.newQuantity})</span>
                  <p className="text-stone-500">{tx.reason}</p>
                </div>
                <span className="text-stone-400">
                  {new Date(tx.createdAt).toLocaleDateString('en-IN')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </DashboardShell>
  );
};
