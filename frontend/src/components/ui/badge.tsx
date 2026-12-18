import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-indigo-600 text-white',
        secondary: 'border-slate-200/80 bg-slate-100 text-slate-700',
        outline: 'border-slate-200 bg-white text-slate-700',
        success: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
        warning: 'border-amber-200/80 bg-amber-50 text-amber-800',
        danger: 'border-rose-200/80 bg-rose-50 text-rose-700',
        info: 'border-indigo-200/80 bg-indigo-50 text-indigo-700',
        neutral: 'border-slate-200/80 bg-slate-100/90 text-slate-600',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
