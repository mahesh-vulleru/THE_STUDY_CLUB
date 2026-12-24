import React from 'react';

export const LoadingSpinner: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="flex flex-col items-center justify-center gap-3 py-12">
    <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#26382B] border-t-transparent" />
    <p className="text-xs font-medium text-stone-500">{label}</p>
  </div>
);
