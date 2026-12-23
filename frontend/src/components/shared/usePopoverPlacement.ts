import { useLayoutEffect, useState, type RefObject } from 'react';

export type PopoverPlacement = 'bottom' | 'top';

export function usePopoverPlacement(
  open: boolean,
  containerRef: RefObject<HTMLElement | null>,
  popoverRef: RefObject<HTMLElement | null>,
  estimatedHeight = 340
): PopoverPlacement {
  const [placement, setPlacement] = useState<PopoverPlacement>('bottom');

  useLayoutEffect(() => {
    if (!open) {
      setPlacement('bottom');
      return;
    }

    const updatePlacement = () => {
      const triggerEl = containerRef.current;
      if (!triggerEl) return;

      const rect = triggerEl.getBoundingClientRect();
      const popoverHeight = popoverRef.current?.offsetHeight || estimatedHeight;
      const spaceBelow = window.innerHeight - rect.bottom - 8;
      const spaceAbove = rect.top - 8;

      if (spaceBelow < popoverHeight && spaceAbove > spaceBelow) {
        setPlacement('top');
      } else {
        setPlacement('bottom');
      }
    };

    updatePlacement();
    window.addEventListener('resize', updatePlacement);
    window.addEventListener('scroll', updatePlacement, true);

    return () => {
      window.removeEventListener('resize', updatePlacement);
      window.removeEventListener('scroll', updatePlacement, true);
    };
  }, [open, containerRef, popoverRef, estimatedHeight]);

  return placement;
}
