import type { ArtView, Kind, Metal, Product, Shape, Stone } from '@/data/types';
import { artKindOf } from '@/data/meta';
import { cn } from '@/lib/cn';
import { KINDS } from './kinds';
import { Glint, metalRefs, n2, type Ctx, type Stage } from './parts';
import { variantFor } from './variants';

/**
 * ProductArt draws a piece of jewellery as SVG that fills its parent
 * (viewBox 400×500, preserveAspectRatio slice). Put it inside a sized
 * frame, e.g. <div className="cut pool pool-diamond relative aspect-[4/5] overflow-hidden">.
 *
 * views:
 *  - 'studio' (default): the piece on a transparent background, lifted off the surface by a soft shadow.
 *  - 'night':  the same piece drawn for a dark backdrop (use inside `.pool-night`).
 *  - 'spec':   technical drawing with dimension lines.
 *  - macro:    not here – use <MacroStone> (client, pointer-lit close-up).
 *
 * `stage` is the progressive "how it's made" drawing, only implemented for kind="solitaire":
 * sketch → cast → set → polish → final (final = the normal studio view).
 */
export interface ProductArtProps {
  kind: Kind;
  metal: Metal;
  stone: Stone;
  shape?: Shape;
  view?: Exclude<ArtView, 'macro'>;
  stage?: Stage;
  /** a named drawing variant for kinds that have more than one (see variants.ts) */
  variant?: string;
  /** accessible name; omit for decorative use */
  title?: string;
  className?: string;
}

const INK = '#1A1646';

function Dimensions({ box, dims }: { box: [number, number, number, number]; dims: [string, string] }) {
  const [x0, y0, x1, y1] = box;
  const yH = Math.min(466, y1 + 30);
  const xV = Math.min(372, x1 + 30);
  const label = (txt: string) => Math.max(34, txt.length * 6.8 + 14);
  const line = { stroke: INK, strokeWidth: 1, strokeOpacity: 0.55 } as const;
  const tick = (x: number, y: number) => <path d={`M${n2(x - 4)} ${n2(y + 4)}L${n2(x + 4)} ${n2(y - 4)}`} {...line} strokeLinecap="round" />;
  const hw = label(dims[0]);
  const vw = label(dims[1]);
  return (
    <g fontFamily="inherit" fontSize="12" fill={INK} aria-hidden="true">
      {/* extension lines */}
      <path d={`M${x0} ${y1 + 6}V${yH + 7}M${x1} ${y1 + 6}V${yH + 7}`} {...line} strokeDasharray="2 3" strokeOpacity={0.35} />
      <path d={`M${x0} ${yH}H${n2((x0 + x1) / 2 - hw / 2)}M${n2((x0 + x1) / 2 + hw / 2)} ${yH}H${x1}`} {...line} />
      {tick(x0, yH)}
      {tick(x1, yH)}
      <text x={n2((x0 + x1) / 2)} y={yH + 4} textAnchor="middle" opacity=".82">
        {dims[0]}
      </text>
      {dims[1] ? (
        <>
          <path d={`M${x1 + 6} ${y0}H${xV + 7}M${x1 + 6} ${y1}H${xV + 7}`} {...line} strokeDasharray="2 3" strokeOpacity={0.35} />
          <path d={`M${xV} ${y0}V${n2((y0 + y1) / 2 - vw / 2)}M${xV} ${n2((y0 + y1) / 2 + vw / 2)}V${y1}`} {...line} />
          {tick(xV, y0)}
          {tick(xV, y1)}
          <text x={xV} y={n2((y0 + y1) / 2)} textAnchor="middle" transform={`rotate(-90 ${xV} ${n2((y0 + y1) / 2)}) translate(0 4)`} opacity=".82">
            {dims[1]}
          </text>
        </>
      ) : null}
    </g>
  );
}

function NightAir({ box }: { box: [number, number, number, number] }) {
  const [x0, y0, x1, y1] = box;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const w = x1 - x0;
  const h = y1 - y0;
  return (
    <g aria-hidden="true">
      <ellipse cx={n2(cx)} cy={n2(cy)} rx={n2(w * 0.78)} ry={n2(h * 0.7)} fill="url(#art-glow)" />
      <Glint x={n2(x0 - 6)} y={n2(y0 + h * 0.18)} s={7} d={0.4} o={0.7} />
      <Glint x={n2(x1 + 4)} y={n2(y0 + h * 0.42)} s={9} d={1.3} o={0.8} />
      <Glint x={n2(cx - w * 0.22)} y={n2(y1 + 14)} s={6} d={0.9} o={0.6} />
      <Glint x={n2(cx + w * 0.3)} y={n2(y0 - 12)} s={8} d={1.9} o={0.7} />
    </g>
  );
}

export function ProductArt({ kind, metal, stone, shape = 'round', view = 'studio', stage, variant, title, className }: ProductArtProps) {
  const def = KINDS[artKindOf(kind)];
  const night = view === 'night';
  const ctx: Ctx = { m: metalRefs(metal), metal, stone, shape, night, variant, stage };
  return (
    <svg
      viewBox="0 0 400 500"
      preserveAspectRatio="xMidYMid slice"
      className={cn('absolute inset-0 h-full w-full', className)}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {night ? <NightAir box={def.box} /> : null}
      <g filter={view === 'studio' ? 'url(#art-lift)' : undefined}>{def.draw(ctx)}</g>
      {view === 'spec' ? <Dimensions box={def.box} dims={def.dims} /> : null}
    </svg>
  );
}

/** Convenience wrapper taking a Product (picks the drawing variant for you). */
export function ProductArtFor({
  product,
  metal = product.metals[0],
  stone = product.stones[0],
  view,
  stage,
  className,
  title,
}: {
  product: Product;
  metal?: Metal;
  stone?: Stone;
  view?: ProductArtProps['view'];
  stage?: Stage;
  className?: string;
  title?: string;
}) {
  return <ProductArt kind={product.kind} metal={metal} stone={stone} shape={product.shape} variant={variantFor(product.slug)} view={view} stage={stage} className={className} title={title} />;
}
