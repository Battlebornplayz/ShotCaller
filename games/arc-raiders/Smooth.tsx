import { useLayoutEffect, useRef, type ReactNode } from 'react';

const MS = 320;
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Glides to its content's new height instead of jumping. While it moves, `data-smooth` holds the height it's going
 * to, so the overlay window can be big enough before the card grows and only shrink once it's done.
 */
export function Smooth({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = outer.current!;
    let last: number | null = null;
    let running: Animation | null = null;
    const ro = new ResizeObserver(() => {
      const height = inner.current!.offsetHeight;
      if (height === last) return;
      const from = running ? box.getBoundingClientRect().height : last;
      last = height;
      running?.cancel();
      running = null;
      if (from === null || reducedMotion()) return;
      box.dataset.smooth = String(height);
      const move = box.animate([{ height: `${from}px` }, { height: `${height}px` }], {
        duration: MS,
        easing: EASE,
      });
      running = move;
      move.onfinish = () => {
        running = null;
        box.dataset.smooth = '';
      };
    });
    ro.observe(inner.current!);
    return () => {
      ro.disconnect();
      running?.cancel();
    };
  }, []);
  return (
    <div ref={outer} data-smooth="" style={{ overflow: 'clip' }}>
      <div ref={inner} style={{ display: 'flow-root' }}>
        {children}
      </div>
    </div>
  );
}
