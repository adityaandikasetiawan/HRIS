import * as React from 'react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  required,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={htmlFor} className="flex items-center gap-1 text-xs font-medium text-slate-700">
        <span>{label}</span>
        {required ? <span className="text-rose-600">*</span> : null}
      </Label>
      <div
        className={
          error
            ? "[&_input]:border-rose-500 [&_input]:focus:border-rose-500 [&_input]:focus:ring-rose-500/15 [&_button[aria-haspopup='listbox']]:border-rose-500 [&_button[aria-haspopup='listbox']]:focus:border-rose-500 [&_button[aria-haspopup='listbox']]:focus:ring-rose-500/15 [&_button[aria-haspopup='dialog']]:border-rose-500 [&_button[aria-haspopup='dialog']]:focus:border-rose-500 [&_button[aria-haspopup='dialog']]:focus:ring-rose-500/15 [&_textarea]:border-rose-500 [&_select]:border-rose-500"
            : undefined
        }
      >
        {children}
      </div>
      {hint && !error ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {error ? (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
