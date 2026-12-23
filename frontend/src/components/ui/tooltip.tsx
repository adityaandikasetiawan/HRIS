import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
  side?: 'top' | 'bottom';
  className?: string;
}

export function Tooltip({ content, children, side = 'top', className }: TooltipProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    arrowLeft: number;
    placement: 'top' | 'bottom';
  }>({
    top: 0,
    left: 0,
    arrowLeft: 0,
    placement: side,
  });

  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      const trigger = triggerRef.current;
      const tip = tooltipRef.current;
      if (!trigger) return;

      const rect = trigger.getBoundingClientRect();
      const tipWidth = tip?.offsetWidth ?? 120;
      const tipHeight = tip?.offsetHeight ?? 28;
      const gap = 8;

      let placement: 'top' | 'bottom' = side;
      if (side === 'top' && rect.top < tipHeight + gap + 8) {
        placement = 'bottom';
      } else if (side === 'bottom' && window.innerHeight - rect.bottom < tipHeight + gap + 8) {
        placement = 'top';
      }

      const centerX = rect.left + rect.width / 2;
      const clampedLeft = Math.min(
        Math.max(8, centerX - tipWidth / 2),
        window.innerWidth - tipWidth - 8
      );
      const top = placement === 'top' ? rect.top - tipHeight - gap : rect.bottom + gap;
      const arrowLeft = Math.min(Math.max(10, centerX - clampedLeft), tipWidth - 10);

      setCoords({ top, left: clampedLeft, arrowLeft, placement });
    };

    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open, side, content]);

  return (
    <span
      ref={triggerRef}
      className={cn('inline-flex', className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={tooltipRef}
              role="tooltip"
              style={{ top: coords.top, left: coords.left }}
              className="pointer-events-none fixed z-[100] whitespace-nowrap rounded-lg bg-slate-900/95 px-2.5 py-1.5 text-[11px] font-medium tracking-wide text-white shadow-lg ring-1 ring-white/10 backdrop-blur-sm transition-opacity duration-150"
            >
              {content}
              <span
                style={{ left: coords.arrowLeft }}
                className={cn(
                  'absolute h-2 w-2 -translate-x-1/2 rotate-45 bg-slate-900/95',
                  coords.placement === 'top' ? '-bottom-1' : '-top-1'
                )}
              />
            </div>,
            document.body
          )
        : null}
    </span>
  );
}
