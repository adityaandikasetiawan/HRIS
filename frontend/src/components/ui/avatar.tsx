import { cn } from '@/lib/utils';

const TONES = [
  'bg-indigo-100 text-indigo-700 ring-indigo-200/70',
  'bg-emerald-100 text-emerald-700 ring-emerald-200/70',
  'bg-sky-100 text-sky-700 ring-sky-200/70',
  'bg-violet-100 text-violet-700 ring-violet-200/70',
  'bg-amber-100 text-amber-800 ring-amber-200/70',
  'bg-rose-100 text-rose-700 ring-rose-200/70',
] as const;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

function getToneIndex(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash % TONES.length;
}

interface UserAvatarProps {
  name: string;
  src?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'h-7 w-7 text-[11px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-xs',
  lg: 'h-16 w-16 text-lg',
};

export function UserAvatar({ name, src, size = 'md', className }: UserAvatarProps) {
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={cn(
          'shrink-0 rounded-full object-cover ring-2 ring-white shadow-sm',
          SIZE_CLASSES[size],
          className
        )}
      />
    );
  }

  const tone = TONES[getToneIndex(name)] ?? TONES[0];
  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full font-display font-semibold ring-1',
        tone,
        SIZE_CLASSES[size],
        className
      )}
    >
      {getInitials(name)}
    </div>
  );
}
