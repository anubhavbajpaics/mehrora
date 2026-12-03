'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Product } from '@/data/types';
import { ProductCard } from './ProductCard';
import { IconChevronLeft, IconChevronRight } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';

/**
 * Horizontal scroll-snap row of product cards with prev/next buttons on desktop.
 * Bleeds to the screen edge on mobile. Put it inside a `.container-x`.
 *
 *   <ProductRail products={bestsellers()} />
 */
export function ProductRail({
  products,
  className,
  label = 'Products',
  priorityCount = 0,
}: {
  products: Product[];
  className?: string;
  label?: string;
  priorityCount?: number;
}) {
  const ref = useRef<HTMLUListElement>(null);
  const [prev, setPrev] = useState(false);
  const [next, setNext] = useState(true);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setPrev(el.scrollLeft > 8);
    setNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update, products.length]);

  function scrollBy(dir: 1 | -1) {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.82, behavior: 'smooth' });
  }

  return (
    <div className={className}>
      <div className="mb-5 hidden justify-end gap-2 md:flex">
        <RailButton dir={-1} disabled={!prev} onClick={() => scrollBy(-1)} />
        <RailButton dir={1} disabled={!next} onClick={() => scrollBy(1)} />
      </div>
      <ul
        ref={ref}
        onScroll={update}
        aria-label={label}
        className="rail [--rail-item:74%] sm:[--rail-item:45%] md:[--rail-item:32%] xl:[--rail-item:23.6%]"
        tabIndex={-1}
      >
        {products.map((p, i) => (
          <li key={p.id}>
            <ProductCard product={p} priority={i < priorityCount} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function RailButton({ dir, disabled, onClick }: { dir: 1 | -1; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === 1 ? 'Next products' : 'Previous products'}
      className={cn(
        'cut grid h-11 w-11 place-items-center bg-veil transition [--cut:8px] hover:bg-mist disabled:pointer-events-none disabled:opacity-35',
      )}
    >
      {dir === 1 ? <IconChevronRight /> : <IconChevronLeft />}
    </button>
  );
}
