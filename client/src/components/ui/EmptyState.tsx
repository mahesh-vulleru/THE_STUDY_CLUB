import React from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-white/60 px-6 py-12 text-center">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#F5F0E6] text-[#26382B]">
      <Inbox className="h-6 w-6" />
    </div>
    <h4 className="font-serif text-lg font-semibold text-[#17251D]">{title}</h4>
    <p className="mt-1 max-w-sm text-sm text-stone-500">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);
