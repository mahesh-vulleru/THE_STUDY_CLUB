import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Skeleton } from '../../../components/ui/Skeleton';
import { ErrorState } from '../../../components/ui/ErrorState';
import { studentService } from '../studentService';
import { BookRequestItem } from '../types';

export const LibraryTab: React.FC = () => {
  const [requests, setRequests] = useState<BookRequestItem[]>([]);
  const [form, setForm] = useState({ title: '', author: '', category: 'Academic', notes: '' });
  const [isLoading, setIsLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setRequests(await studentService.getBookRequests());
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load book requests.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await studentService.createBookRequest({
        title: form.title.trim(),
        author: form.author.trim() || undefined,
        category: form.category,
        notes: form.notes.trim() || undefined,
      });
      setForm({ title: '', author: '', category: 'Academic', notes: '' });
      await loadData();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not submit request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id: string) => {
    await studentService.cancelBookRequest(id);
    await loadData();
  };

  if (isLoading) return <Skeleton className="h-48 w-full" />;
  if (error && requests.length === 0) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-6">
      <Card>
        <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-[#17251D]">
          <BookOpen className="h-5 w-5 text-[#B89550]" /> Request a Book / Resource
        </h3>
        <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Book / Resource Title"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            required
          />
          <Input
            label="Author (Optional)"
            value={form.author}
            onChange={(e) => setForm((p) => ({ ...p, author: e.target.value }))}
          />
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#26382B]">
              Category
            </label>
            <select
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm"
            >
              <option value="Academic">Academic</option>
              <option value="Competitive Exam">Competitive Exam</option>
              <option value="Tech & Design">Tech &amp; Design</option>
              <option value="General">General</option>
            </select>
          </div>
          <Input
            label="Notes (Optional)"
            value={form.notes}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            placeholder="Edition or pickup preference"
          />
          <div className="sm:col-span-2">
            {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
            <Button type="submit" isLoading={submitting}>
              Submit Request
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <h3 className="font-serif text-xl font-bold text-[#17251D]">My Book Requests</h3>
        <div className="mt-4">
          {requests.length === 0 ? (
            <EmptyState
              title="No book requests yet"
              description="Request study guides, textbooks, or reading club picks for front-desk pickup."
            />
          ) : (
            <div className="space-y-3">
              {requests.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 px-4 py-3 text-sm"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#17251D]">{r.title}</span>
                      <Badge variant="gold">{r.category}</Badge>
                      <Badge
                        variant={
                          r.status === 'APPROVED' || r.status === 'RETURNED'
                            ? 'success'
                            : r.status === 'CANCELLED'
                              ? 'neutral'
                              : 'warning'
                        }
                      >
                        {r.status}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-stone-600">
                      {r.author ? `By ${r.author} · ` : ''}
                      {new Date(r.createdAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                    </p>
                  </div>
                  {r.status === 'REQUESTED' && (
                    <Button variant="outline" size="sm" onClick={() => handleCancel(r.id)}>
                      Cancel
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};
