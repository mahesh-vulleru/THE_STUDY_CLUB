import React from 'react';

export const Avatar: React.FC<{ name: string; size?: 'sm' | 'md' | 'lg' }> = ({
  name,
  size = 'md',
}) => {
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const sizes = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-12 w-12 text-base',
  };

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-[#26382B] font-semibold text-[#F5F0E6] ring-2 ring-[#B89550]/40 ${sizes[size]}`}
    >
      {initials || 'SC'}
    </div>
  );
};
