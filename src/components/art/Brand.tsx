import { cn } from '@/lib/cn';

/* The brilliant, drawn as a sun: girdle ring, table octagon, eight spokes.
   `detail="full"` adds the star and upper-girdle facets (used large). */

const R = 45;
const RT = 25;
const RS = 36;
const pt = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return [+(r * Math.cos(a)).toFixed(2), +(r * Math.sin(a)).toFixed(2)] as const;
};

function brilliantPaths(detail: 'simple' | 'full') {
  const T = Array.from({ length: 8 }, (_, k) => pt(RT, 22.5 + 45 * k));
  const G = Array.from({ length: 8 }, (_, k) => pt(R, 22.5 + 45 * k));
  const S = Array.from({ length: 8 }, (_, k) => pt(RS, 45 * k));
  const octagon = `M${T.map((p) => p.join(' ')).join('L')}Z`;
  const spokes = T.map((t, k) => `M${t.join(' ')}L${G[k].join(' ')}`).join('');
  if (detail === 'simple') return { octagon, spokes, extra: '' };
  const extra = S.map((s, k) => {
    const tPrev = T[(k + 7) % 8];
    const gPrev = G[(k + 7) % 8];
    return `M${tPrev.join(' ')}L${s.join(' ')}L${T[k].join(' ')}M${s.join(' ')}L${gPrev.join(' ')}M${s.join(' ')}L${G[k].join(' ')}`;
  }).join('');
  return { octagon, spokes, extra };
}

export function BrilliantMark({
  size = 28,
  className,
  detail = 'simple',
  strokeWidth,
  title,
}: {
  size?: number | string;
  className?: string;
  detail?: 'simple' | 'full';
  strokeWidth?: number;
  title?: string;
}) {
  const { octagon, spokes, extra } = brilliantPaths(detail);
  const sw = strokeWidth ?? (detail === 'full' ? 1.6 : 3.4);
  return (
    <svg
      width={size}
      height={size}
      viewBox="-50 -50 100 100"
      fill="none"
      stroke="currentColor"
      strokeWidth={sw}
      strokeLinejoin="round"
      strokeLinecap="round"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <circle r={R} />
      <path d={octagon} />
      <path d={spokes} />
      {extra ? <path d={extra} /> : null}
    </svg>
  );
}

/**
 * Wordmark: "Mehrora" in Bodoni Moda with the first "o" drawn as a brilliant-cut stone.
 * Sizes with font-size, so set it with a text-* class: <Wordmark className="text-3xl" />.
 * Glyph metrics (Bodoni Moda): x-height .46em, "o" is .458em wide.
 */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-baseline whitespace-nowrap font-display leading-none tracking-[-0.025em]', className)}>
      <span className="sr-only">Mehrora</span>
      <span aria-hidden="true">Mehr</span>
      <svg
        aria-hidden="true"
        viewBox="-50 -50 100 100"
        className="mx-[0.035em] inline-block h-[0.48em] w-[0.48em] translate-y-[0.012em] overflow-visible"
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <circle r={44} strokeWidth={9} />
        <path d={brilliantPaths('simple').octagon} strokeWidth={5} />
        <path d={brilliantPaths('simple').spokes} strokeWidth={5} />
      </svg>
      <span aria-hidden="true">ra</span>
    </span>
  );
}
