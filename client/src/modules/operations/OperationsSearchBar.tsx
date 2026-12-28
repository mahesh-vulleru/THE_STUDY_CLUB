import React from 'react';
import { Search, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

interface OperationsSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onClear: () => void;
  ariaLabel: string;
  placeholder: string;
  error?: string;
  maxLength?: number;
  isSearching?: boolean;
  canClear?: boolean;
}

export const OperationsSearchBar: React.FC<OperationsSearchBarProps> = ({
  value,
  onChange,
  onSubmit,
  onClear,
  ariaLabel,
  placeholder,
  error,
  maxLength = 100,
  isSearching = false,
  canClear = false,
}) => (
  <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-start">
    <div className="flex-1">
      <Input
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value}
        maxLength={maxLength}
        error={error}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
    <div className="flex shrink-0 items-center gap-2">
      <Button
        type="submit"
        size="md"
        isLoading={isSearching}
        disabled={isSearching}
      >
        <Search className="h-4 w-4" />
        <span>Search</span>
      </Button>
      <Button
        type="button"
        variant="outline"
        size="md"
        onClick={onClear}
        disabled={!canClear}
      >
        <X className="h-4 w-4" />
        <span>Clear</span>
      </Button>
    </div>
  </form>
);
