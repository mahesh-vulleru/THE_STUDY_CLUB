import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

interface Crumb {
  label: string;
  to?: string;
}

export const Breadcrumbs: React.FC<{ items: Crumb[] }> = ({ items }) => (
  <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-stone-500">
    {items.map((item, idx) => (
      <React.Fragment key={item.label}>
        {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-stone-400" />}
        {item.to ? (
          <Link to={item.to} className="hover:text-[#26382B] transition-colors">
            {item.label}
          </Link>
        ) : (
          <span className="font-semibold text-[#26382B]">{item.label}</span>
        )}
      </React.Fragment>
    ))}
  </nav>
);
