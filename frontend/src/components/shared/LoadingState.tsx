import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  label?: string;
  variant?: 'spinner' | 'table';
}

export function LoadingState({ label = 'Loading data...', variant = 'spinner' }: LoadingStateProps) {
  if (variant === 'table') {
    return (
      <div
        role="status"
        aria-label={label}
        className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card"
      >
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="h-9 w-9 animate-pulse rounded-full bg-slate-200/70" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-1/3 animate-pulse rounded-md bg-slate-200/80" />
                <div className="h-2.5 w-1/4 animate-pulse rounded-md bg-slate-100" />
              </div>
              <div className="h-6 w-20 animate-pulse rounded-full bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white p-8 text-center shadow-card"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
      <p className="mt-3 text-sm font-medium text-slate-600">{label}</p>
    </div>
  );
}
