import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';

export const NotFoundPage: React.FC = () => (
  <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B89550]">404</span>
    <h1 className="mt-2 font-serif text-5xl font-bold text-[#17251D]">Page Not Found</h1>
    <p className="mt-3 max-w-md text-sm text-stone-600">
      The page you are looking for does not exist or has been moved.
    </p>
    <Link to="/" className="mt-6">
      <Button>Return Home</Button>
    </Link>
  </div>
);
