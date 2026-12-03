import type { Metal, Stone } from '@/data/types';
import { metalMeta, stoneMeta } from '@/data/meta';
import { cn } from '@/lib/cn';

/** Round metal swatch – a small gradient disc. */
export function MetalSwatch({ metal, size = 18, className }: { metal: Metal; size?: number; className?: string }) {
  const [a, b, c] = metalMeta[metal].swatch;
  return (
    <span
      className={cn('inline-block shrink-0 rounded-full ring-1 ring-night/20', className)}
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${a} 0%, ${b} 48%, ${c} 100%)` }}
      aria-hidden="true"
    />
  );
}

/** Small faceted dot for a stone colour. */
export function StoneDot({ stone, size = 16, className }: { stone: Stone; size?: number; className?: string }) {
  const dot = stoneMeta[stone].dot;
  return (
    <span
      className={cn('inline-block shrink-0 ring-1 ring-night/20', className)}
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, #fff -40%, ${dot} 45%, color-mix(in oklab, ${dot} 55%, #16120f) 130%)`,
        clipPath: 'polygon(30% 0, 70% 0, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0 70%, 0 30%)',
      }}
      aria-hidden="true"
    />
  );
}
