'use client';

import { useRef } from 'react';
import type { ElementType, ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * A soft pointer-following light for dark sections. The brand idea in one gesture:
 * the cursor is the lamp. Sets --mx/--my on the element; the `.lamp` class paints it.
 *
 *   <Lamp className="on-dark bg-night">…</Lamp>
 */
export function Lamp({ children, className, as: Tag = 'div' }: { children: ReactNode; className?: string; as?: ElementType }) {
  const ref = useRef<HTMLElement | null>(null);
  const raf = useRef(0);

  function move(e: React.PointerEvent) {
    if (e.pointerType === 'touch') return;
    const el = ref.current;
    if (!el) return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${clientX - r.left}px`);
      el.style.setProperty('--my', `${clientY - r.top}px`);
    });
  }

  return (
    <Tag ref={ref} onPointerMove={move} className={cn('lamp', className)}>
      {children}
    </Tag>
  );
}
