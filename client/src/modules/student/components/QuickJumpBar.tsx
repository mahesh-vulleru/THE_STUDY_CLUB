import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';

interface QuickJumpItem {
  key: string;
  label: string;
  keywords: string;
}

const ITEMS: QuickJumpItem[] = [
  { key: 'overview', label: 'Overview', keywords: 'home summary dashboard cards' },
  { key: 'bookings', label: 'Book a Seat', keywords: 'seat space zone reserve waitlist buddy invite extend' },
  { key: 'lockers', label: 'Lockers', keywords: 'locker storage reserve release' },
  { key: 'library', label: 'Library', keywords: 'books request borrow reading' },
  { key: 'focus', label: 'Focus & Goals', keywords: 'pomodoro timer goal notes checklist todo' },
  { key: 'pass', label: 'Digital Pass', keywords: 'qr check-in token pass' },
  { key: 'events', label: 'Events', keywords: 'workshop rsvp calendar' },
  { key: 'membership', label: 'Membership', keywords: 'plan subscription renew promo referral' },
  { key: 'payments', label: 'Payments', keywords: 'receipt invoice gst csv support ticket' },
  { key: 'activity', label: 'Attendance & Alerts', keywords: 'streak insights badges achievements notifications' },
  { key: 'feedback', label: 'Feedback', keywords: 'review rating lost found' },
  { key: 'profile', label: 'Profile', keywords: 'account password preferences activity login' },
];

export const QuickJumpBar: React.FC<{ onSelect: (tab: string) => void }> = ({ onSelect }) => {
  const [query, setQuery] = useState('');

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return ITEMS.filter(
      (item) => item.label.toLowerCase().includes(q) || item.keywords.includes(q)
    ).slice(0, 5);
  }, [query]);

  return (
    <div className="relative w-full max-w-xs">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Jump to feature (e.g. locker, gst)..."
        aria-label="Jump to dashboard feature"
        className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-9 pr-3 text-xs text-[#292B28] placeholder:text-stone-400 focus:border-[#26382B] focus:outline-none focus:ring-2 focus:ring-[#26382B]/20"
      />
      {matches.length > 0 && (
        <div className="absolute right-0 left-0 z-20 mt-1 rounded-lg border border-stone-200 bg-white py-1 shadow-lg">
          {matches.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => {
                onSelect(m.key);
                setQuery('');
              }}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-medium text-[#17251D] hover:bg-[#F5F0E6] cursor-pointer"
            >
              <span>{m.label}</span>
              <span className="text-[10px] text-stone-400">Go</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
