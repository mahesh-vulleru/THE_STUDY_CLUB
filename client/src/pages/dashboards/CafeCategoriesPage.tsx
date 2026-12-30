import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, Coffee, Pencil, Plus, RotateCcw, Search, Tags } from 'lucide-react';
import { DashboardShell, NavItem } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import {
  CafeCategory,
  cafeCategoryService,
} from '../../services/cafeCategoryService';

const cafeNav: NavItem[] = [
  { label: 'Café Overview', to: '/dashboard/cafe', icon: Coffee },
  { label: 'Categories', to: '/dashboard/cafe/categories', icon: Tags },
];

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'response' in err) {
    const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
    if (msg) return msg;
  }
  return err instanceof Error ? err.message : fallback;
}

export const CafeCategoriesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'ARCHIVED'>('ALL');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CafeCategory | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');

  const { data: categories = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ['cafe-categories', search, statusFilter],
    queryFn: () => cafeCategoryService.list({ search, status: statusFilter }),
    staleTime: 15_000,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['cafe-categories'] });
  };

  const createMutation = useMutation({
    mutationFn: cafeCategoryService.create,
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Category created successfully.' });
      closeModal();
      invalidate();
    },
    onError: (err) => setFormError(extractErrorMessage(err, 'Failed to create category.')),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { name?: string; description?: string; status?: 'ACTIVE' | 'ARCHIVED' } }) =>
      cafeCategoryService.update(id, payload),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Category updated successfully.' });
      closeModal();
      invalidate();
    },
    onError: (err) => setFormError(extractErrorMessage(err, 'Failed to update category.')),
  });

  const archiveMutation = useMutation({
    mutationFn: cafeCategoryService.archive,
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Category archived.' });
      invalidate();
    },
    onError: (err) => setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to archive category.') }),
  });

  const openCreateModal = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (category: CafeCategory) => {
    setEditing(category);
    setName(category.name);
    setDescription(category.description || '');
    setFormError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    setName('');
    setDescription('');
    setFormError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setFormError('Category name must be at least 2 characters.');
      return;
    }
    setFormError('');
    if (editing) {
      updateMutation.mutate({
        id: editing._id,
        payload: { name: trimmedName, description: description.trim() },
      });
    } else {
      createMutation.mutate({ name: trimmedName, description: description.trim() });
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <DashboardShell title="Menu Categories" roleLabel="Café Operations" navItems={cafeNav}>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 rounded-xl border border-stone-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#17251D]">Café Menu Categories</h2>
            <p className="mt-1 text-sm text-stone-600">
              Organize menu sections, edit descriptions, and safely archive inactive categories.
            </p>
          </div>
          <Button type="button" onClick={openCreateModal} className="inline-flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Add Category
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
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search categories..."
              aria-label="Search categories"
              className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm text-[#292B28] focus:border-[#26382B] focus:outline-none focus:ring-2 focus:ring-[#26382B]/20"
            />
          </div>

          <div className="flex items-center gap-2">
            {(['ALL', 'ACTIVE', 'ARCHIVED'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === status
                    ? 'bg-[#17251D] text-[#F5F0E6]'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </Card>

        {isLoading && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i}>
                <Skeleton className="h-5 w-32" />
                <Skeleton className="mt-3 h-4 w-full" />
                <Skeleton className="mt-2 h-4 w-2/3" />
              </Card>
            ))}
          </div>
        )}

        {isError && !isLoading && (
          <ErrorState
            message={extractErrorMessage(error, 'Unable to load café categories.')}
            onRetry={() => refetch()}
          />
        )}

        {!isLoading && !isError && categories.length === 0 && (
          <EmptyState
            title="No categories found"
            description={
              search
                ? 'Try a different search term or clear your filter.'
                : 'Create your first café menu category to get started.'
            }
            action={
              !search ? (
                <Button type="button" size="sm" onClick={openCreateModal}>
                  Add Category
                </Button>
              ) : undefined
            }
          />
        )}

        {!isLoading && !isError && categories.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <Card key={cat._id} className="flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-serif text-lg font-bold text-[#17251D]">{cat.name}</h3>
                    <Badge variant={cat.status === 'ACTIVE' ? 'forest' : 'neutral'}>
                      {cat.status}
                    </Badge>
                  </div>
                  <p className="mt-2 text-sm text-stone-600">
                    {cat.description || 'No description provided.'}
                  </p>
                </div>

                <div className="flex items-center gap-2 border-t border-stone-100 pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openEditModal(cat)}
                    className="inline-flex items-center gap-1.5"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  {cat.status === 'ACTIVE' ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => archiveMutation.mutate(cat._id)}
                      disabled={archiveMutation.isPending}
                      className="inline-flex items-center gap-1.5 text-amber-800 hover:bg-amber-50"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      Archive
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateMutation.mutate({ id: cat._id, payload: { status: 'ACTIVE' } })
                      }
                      disabled={updateMutation.isPending}
                      className="inline-flex items-center gap-1.5 text-emerald-800 hover:bg-emerald-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restore
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={closeModal}
        title={editing ? 'Edit Category' : 'New Category'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Category Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Specialty Coffee"
            required
            maxLength={80}
          />
          <div>
            <label
              htmlFor="category-description"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#26382B]"
            >
              Description
            </label>
            <textarea
              id="category-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional short description"
              rows={3}
              maxLength={300}
              className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-[#292B28] placeholder:text-stone-400 focus:border-[#26382B] focus:outline-none focus:ring-2 focus:ring-[#26382B]/20"
            />
          </div>

          {formError && <p className="text-xs font-medium text-red-600">{formError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isSaving}>
              {isSaving ? 'Saving...' : editing ? 'Save Changes' : 'Create Category'}
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
};
