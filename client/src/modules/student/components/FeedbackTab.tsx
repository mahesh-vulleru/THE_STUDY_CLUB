import React, { useCallback, useEffect, useState } from 'react';
import { MessageSquare, Search, Star, Trash2 } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Skeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { studentService } from '../studentService';
import { LostFoundItemData, StudentReviewItem, StudentSpace } from '../types';

export const FeedbackTab: React.FC = () => {
  const [spaces, setSpaces] = useState<StudentSpace[]>([]);
  const [reviews, setReviews] = useState<StudentReviewItem[]>([]);
  const [lfItems, setLfItems] = useState<LostFoundItemData[]>([]);
  const [lfForm, setLfForm] = useState({
    kind: 'LOST' as 'LOST' | 'FOUND',
    title: '',
    location: '',
    description: '',
  });
  const [spaceId, setSpaceId] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formMsg, setFormMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [sp, rv, lf] = await Promise.all([
        studentService.getSpaces(),
        studentService.getReviews(),
        studentService.getLostFound(),
      ]);
      setSpaces(sp);
      setReviews(rv);
      setLfItems(lf);
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load feedback section.'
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
    if (comment.trim().length < 5) {
      setError('Please write at least 5 characters.');
      return;
    }
    setIsSubmitting(true);
    setError(null);
    setFormMsg(null);
    try {
      await studentService.createReview({
        spaceId: spaceId || undefined,
        rating,
        comment: comment.trim(),
      });
      setComment('');
      setRating(5);
      setFormMsg('Feedback submitted! It will appear publicly once approved.');
      await loadData();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not submit feedback.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    await studentService.deleteReview(id);
    await loadData();
  };

  const handlePostLostFound = async (e: React.FormEvent) => {
    e.preventDefault();
    await studentService.createLostFound({
      kind: lfForm.kind,
      title: lfForm.title.trim(),
      location: lfForm.location.trim(),
      description: lfForm.description.trim(),
    });
    setLfForm({ kind: 'LOST', title: '', location: '', description: '' });
    await loadData();
  };

  const handleResolveLf = async (id: string) => {
    await studentService.resolveLostFound(id);
    await loadData();
  };

  if (isLoading) return <Skeleton className="h-48 w-full" />;
  if (error && reviews.length === 0) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-6">
      <Card>
        <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-[#17251D]">
          <MessageSquare className="h-5 w-5 text-[#B89550]" /> Share Space Feedback
        </h3>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#26382B]">
                Space (Optional)
              </label>
              <select
                value={spaceId}
                onChange={(e) => setSpaceId(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm"
              >
                <option value="">General Experience</option>
                {spaces.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.floor})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#26382B]">
                Rating
              </label>
              <div className="flex items-center gap-1 pt-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    className="p-1 cursor-pointer"
                    aria-label={`Rate ${n} stars`}
                  >
                    <Star
                      className={`h-6 w-6 ${
                        n <= rating ? 'fill-[#B89550] text-[#B89550]' : 'text-stone-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Share what you liked or report a seat/AC/Wi-Fi issue..."
            className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#26382B] focus:outline-none focus:ring-2 focus:ring-[#26382B]/20"
            required
          />

          {error && <p className="text-sm text-red-600">{error}</p>}
          {formMsg && <p className="text-sm text-emerald-700">{formMsg}</p>}

          <Button type="submit" isLoading={isSubmitting}>
            Submit Feedback
          </Button>
        </form>
      </Card>

      <Card>
        <h3 className="font-serif text-xl font-bold text-[#17251D]">My Submitted Feedback</h3>
        <div className="mt-4">
          {reviews.length === 0 ? (
            <EmptyState
              title="No feedback yet"
              description="Your submitted ratings and space feedback will show up here."
            />
          ) : (
            <div className="space-y-3">
              {reviews.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200 p-4 sm:flex-row sm:items-start"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#17251D]">
                        {r.space?.name || 'General Experience'}
                      </span>
                      <Badge variant={r.isApproved ? 'success' : 'warning'}>
                        {r.isApproved ? 'Published' : 'Pending Review'}
                      </Badge>
                      <span className="text-xs text-[#B89550] font-semibold">
                        {'★'.repeat(r.rating)}
                        {'☆'.repeat(5 - r.rating)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-stone-700">{r.comment}</p>
                    <p className="mt-1 text-xs text-stone-500">
                      {new Date(r.createdAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => handleDelete(r.id)}>
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Lost & Found Board */}
      <Card>
        <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-[#17251D]">
          <Search className="h-5 w-5 text-[#B89550]" /> Lost &amp; Found Board
        </h3>
        <form onSubmit={handlePostLostFound} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <select
            value={lfForm.kind}
            onChange={(e) => setLfForm((p) => ({ ...p, kind: e.target.value as 'LOST' | 'FOUND' }))}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
          >
            <option value="LOST">Lost Item</option>
            <option value="FOUND">Found Item</option>
          </select>
          <Input
            placeholder="Item title (e.g. Black Charger)"
            value={lfForm.title}
            onChange={(e) => setLfForm((p) => ({ ...p, title: e.target.value }))}
            required
          />
          <Input
            placeholder="Location (e.g. Hall A)"
            value={lfForm.location}
            onChange={(e) => setLfForm((p) => ({ ...p, location: e.target.value }))}
            required
          />
          <input
            placeholder="Brief description (check front desk to claim)"
            value={lfForm.description}
            onChange={(e) => setLfForm((p) => ({ ...p, description: e.target.value }))}
            required
            className="sm:col-span-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
          />
          <Button type="submit" size="sm">
            Post Report
          </Button>
        </form>

        <div className="mt-4 space-y-2.5">
          {lfItems.length === 0 ? (
            <p className="text-sm text-stone-500">No open lost &amp; found items.</p>
          ) : (
            lfItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 px-4 py-3 text-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant={item.kind === 'FOUND' ? 'success' : 'warning'}>{item.kind}</Badge>
                    <Badge variant={item.status === 'RESOLVED' ? 'neutral' : 'forest'}>{item.status}</Badge>
                    <span className="font-semibold text-[#17251D]">{item.title}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-stone-600">
                    {item.location} · {item.description}
                  </p>
                </div>
                {item.isOwner && item.status === 'OPEN' && (
                  <Button variant="outline" size="sm" onClick={() => handleResolveLf(item.id)}>
                    Mark Resolved
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
};
