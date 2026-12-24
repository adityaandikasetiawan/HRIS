import type { ChangeEvent } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface MoneyInputProps {
  id?: string;
  value: number | string | null | undefined;
  onChange: (value: number) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

function formatRupiahInput(value: number | string | null | undefined): string {
  const num = typeof value === 'number' ? value : Number(String(value ?? '').replace(/\D/g, ''));
  if (!Number.isFinite(num) || num <= 0) return '';
  return `Rp ${new Intl.NumberFormat('id-ID').format(Math.floor(num))}`;
}

export function MoneyInput({
  id,
  value,
  onChange,
  placeholder = 'Rp 0',
  disabled = false,
  className,
}: MoneyInputProps) {
  const displayValue = formatRupiahInput(value);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '');
    onChange(digits ? Number(digits) : 0);
  };

  return (
    <Input
      id={id}
      type="text"
      inputMode="numeric"
      disabled={disabled}
      value={displayValue}
      onChange={handleChange}
      placeholder={placeholder}
      className={cn('tabular-nums', className)}
    />
  );
}
