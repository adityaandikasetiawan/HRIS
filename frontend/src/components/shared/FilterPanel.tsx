import * as React from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface FilterPanelProps {
  children: React.ReactNode;
  onReset?: () => void;
  hasActiveFilters?: boolean;
  className?: string;
}

export function FilterPanel({
  children,
  onReset,
  hasActiveFilters,
  className,
}: FilterPanelProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white/90 px-4 py-3',
        className
      )}
    >
      <div className="flex flex-1 flex-wrap items-center gap-2.5">{children}</div>
      {onReset && hasActiveFilters ? (
        <Button type="button" variant="ghost" size="sm" onClick={onReset} className="text-slate-500">
          <RotateCcw className="h-3.5 w-3.5" />
          Clear filters
        </Button>
      ) : null}
    </div>
  );
}
