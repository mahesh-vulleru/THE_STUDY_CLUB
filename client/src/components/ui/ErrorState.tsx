import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';

interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  message = 'Something went wrong while loading this section.',
  onRetry,
}) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50/60 px-6 py-10 text-center">
    <AlertTriangle className="mb-2 h-8 w-8 text-red-600" />
    <p className="text-sm font-medium text-red-900">{message}</p>
    {onRetry && (
      <Button variant="outline" size="sm" onClick={onRetry} className="mt-4">
        Try Again
      </Button>
    )}
  </div>
);
