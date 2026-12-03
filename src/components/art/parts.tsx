import type { CSSProperties } from 'react';
import type { Metal, Shape, Stone } from '@/data/types';
import { stoneMeta } from '@/data/meta';
import { claws, gemBox, outline, type Lod, type Pt } from '@/lib/art/gems';

export type Stage = 'sketch' | 'cast' | 'set' | 'polish' | 'final';

export interface MetalRefs {
  d: string; // diagonal gradient
  v: string; // vertical
  h: string; // horizontal
  r: string; // radial (domes, balls)
  edge: string;
  hi: string;
}

const EDGE: Record<Metal, string> = { yellow: '#8a5d10', rose: '#94503b', white: '#767d93', oxidised: '#1b1d24', antique: '#5e4411' };
const HI: Record<Metal, string> = { yellow: '#fff8dc', rose: '#fff1ea', white: '#ffffff', oxidised: '#d5d9e2', antique: '#f3e6b4' };

export const metalRefs = (m: Metal): MetalRefs => ({
  d: `url(#m-${m}-d)`,
  v: `url(#m-${m}-v)`,
  h: `url(#m-${m}-h)`,
  r: `url(#m-${m}-r)`,
  edge: EDGE[m],
  hi: HI[m],
});

export interface Ctx {
  m: MetalRefs;
  metal: Metal;
  stone: Stone;
  shape: Shape;
  night: boolean;
  variant?: string;
  stage?: Stage;
}

export const n2 = (n: number) => Math.round(n * 100) / 100;
const rad = (d: number) => (d * Math.PI) / 180;

/** point on a circle/ellipse (degrees, 0 = +x, clockwise on screen) */
export const P = (cx: number, cy: number, r: number, a: number, k = 1): Pt => [cx + r * Math.cos(rad(a)), cy + r * k * Math.sin(rad(a))];
export const range = (a0: number, a1: number, n: number) => Array.from({ length: n }, (_, i) => (n === 1 ? (a0 + a1) / 2 : a0 + ((a1 - a0) * i) / (n - 1)));

export function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number) {
  const [x0, y0] = [cx + rx * Math.cos(rad(a0)), cy + ry * Math.sin(rad(a0))];
  const [x1, y1] = [cx + rx * Math.cos(rad(a1)), cy + ry * Math.sin(rad(a1))];
  const large = (((a1 - a0) % 360) + 360) % 360 > 180 ? 1 : 0;
  return `M${n2(x0)} ${n2(y0)}A${n2(rx)} ${n2(ry)} 0 ${large} 1 ${n2(x1)} ${n2(y1)}`;
}

const starPath = (x: number, y: number, s: number) =>
  `M${n2(x)} ${n2(y - s)}L${n2(x + s * 0.16)} ${n2(y - s * 0.16)}L${n2(x + s)} ${n2(y)}L${n2(x + s * 0.16)} ${n2(y + s * 0.16)}L${n2(x)} ${n2(y + s)}L${n2(x - s * 0.16)} ${n2(y + s * 0.16)}L${n2(x - s)} ${n2(y)}L${n2(x - s * 0.16)} ${n2(y - s * 0.16)}Z`;

/** four-point sparkle. Pulses only while the piece is hovered (see .art-glint in globals.css) */
export function Glint({ x, y, s = 10, d = 0, o = 0.95 }: { x: number; y: number; s?: number; d?: number; o?: number }) {
  return <path className="art-glint" style={{ '--gd': `${d}s` } as CSSProperties} d={starPath(x, y, s)} fill="#fff" opacity={o} />;
}

export function Pearl({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="url(#pearl)" stroke="#8a6b70" strokeOpacity=".3" strokeWidth=".6" />
      <ellipse cx={cx - r * 0.33} cy={cy - r * 0.37} rx={r * 0.34} ry={r * 0.2} fill="#fff" opacity=".85" transform={`rotate(-32 ${n2(cx - r * 0.33)} ${n2(cy - r * 0.37)})`} />
      <circle cx={cx + r * 0.38} cy={cy + r * 0.42} r={r * 0.16} fill="#fff" opacity=".2" />
    </g>
  );
}

/** A stone drawn from the shared sprite. `h` is the full height in px. */
export function Gem({ cx, cy, h, shape = 'round', stone, lod }: { cx: number; cy: number; h: number; shape?: Shape; stone: Stone; lod?: Lod }) {
  if (stone === 'none') return null;
  if (stone === 'pearl') return <Pearl cx={cx} cy={cy} r={h / 2} />;
  const box = gemBox(shape);
  const s = h / box.h;
  const l = lod ?? (h <= 16 ? 'xs' : h <= 40 ? 'sm' : 'lg');
  const id = shape === 'round' ? `g-round-${l}` : `g-${shape}`;
  return <use href={`#${id}`} x={n2(cx + box.x0 * s)} y={n2(cy + box.y0 * s)} width={n2(box.w * s)} height={n2(h)} className={stoneMeta[stone].gem} />;
}

export function Claw({ x, y, r = 4.4, m }: { x: number; y: number; r?: number; m: MetalRefs }) {
  return (
    <g>
      <circle cx={n2(x)} cy={n2(y)} r={r} fill={m.r} stroke={m.edge} strokeWidth=".7" strokeOpacity=".7" />
      <circle cx={n2(x - r * 0.3)} cy={n2(y - r * 0.32)} r={r * 0.32} fill={m.hi} opacity=".85" />
    </g>
  );
}

export function Claws({ shape, cx, cy, h, m, r = 4.4 }: { shape: Shape; cx: number; cy: number; h: number; m: MetalRefs; r?: number }) {
  const s = h / gemBox(shape).h;
  return (
    <g>
      {claws(shape).map(([x, y], i) => (
        <Claw key={i} x={cx + x * s} y={cy + y * s} r={r} m={m} />
      ))}
    </g>
  );
}

/** Metal seat that the stone sits in (a ring for round stones, an outline otherwise). */
export function Head({ shape, cx, cy, h, pad = 8, m }: { shape: Shape; cx: number; cy: number; h: number; pad?: number; m: MetalRefs }) {
  if (shape === 'round') return <circle cx={cx} cy={cy} r={h / 2 + pad} fill={m.r} stroke={m.edge} strokeWidth=".9" strokeOpacity=".6" />;
  const s = h / gemBox(shape).h;
  const k = (h / 2 + pad) / (h / 2);
  const pts = outline(shape)
    .map(([x, y]) => `${n2(cx + x * s * k)},${n2(cy + y * s * k)}`)
    .join(' ');
  return <polygon points={pts} fill={m.r} stroke={m.edge} strokeWidth=".9" strokeOpacity=".6" strokeLinejoin="round" />;
}

/** Ring band / bangle: an annulus (optionally squashed by k) with polished highlights. */
export function Annulus({ cx, cy, R, r, k = 1, m, hi = true }: { cx: number; cy: number; R: number; r: number; k?: number; m: MetalRefs; hi?: boolean }) {
  const d = `M${cx - R} ${cy}A${R} ${n2(R * k)} 0 1 0 ${cx + R} ${cy}A${R} ${n2(R * k)} 0 1 0 ${cx - R} ${cy}ZM${cx - r} ${cy}A${r} ${n2(r * k)} 0 1 0 ${cx + r} ${cy}A${r} ${n2(r * k)} 0 1 0 ${cx - r} ${cy}Z`;
  const w = R - r;
  const mid = (R + r) / 2;
  const a = mid + w * 0.2;
  const b = mid - w * 0.2;
  return (
    <g>
      <path d={d} fillRule="evenodd" fill={m.d} />
      <path d={d} fillRule="evenodd" fill="none" stroke={m.edge} strokeWidth=".9" strokeOpacity=".55" />
      {hi ? (
        <>
          <path d={arc(cx, cy, a, a * k, 196, 294)} stroke={m.hi} strokeWidth={w * 0.17} fill="none" strokeLinecap="round" opacity=".85" />
          <path d={arc(cx, cy, b, b * k, 14, 78)} stroke={m.edge} strokeWidth={w * 0.15} fill="none" strokeLinecap="round" opacity=".3" />
        </>
      ) : null}
    </g>
  );
}

/** Cable-chain look drawn as a dashed stroke. */
export function ChainStroke({ d, m, w = 3.4 }: { d: string; m: MetalRefs; w?: number }) {
  const dash = `${n2(w * 1.15)} ${n2(w * 0.5)}`;
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={m.edge} strokeWidth={w + 1.2} opacity=".5" />
      <path d={d} stroke={m.d} strokeWidth={w} strokeDasharray={dash} />
      <path d={d} stroke={m.hi} strokeWidth={w * 0.28} strokeDasharray={dash} opacity=".7" transform="translate(-.4 -.5)" />
    </g>
  );
}

/** Solid metal "wire" (for hoops, backings behind stone lines). */
export function Wire({ d, m, w = 4 }: { d: string; m: MetalRefs; w?: number }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={m.edge} strokeWidth={w + 1.2} opacity=".55" />
      <path d={d} stroke={m.d} strokeWidth={w} />
      <path d={d} stroke={m.hi} strokeWidth={w * 0.28} opacity=".6" transform="translate(-.3 -.4)" />
    </g>
  );
}

/* ───────────── bezier path helpers ───────────── */

export type Seg = [Pt, Pt, Pt, Pt];

export const segsD = (segs: Seg[]) => `M${segs[0][0][0]} ${segs[0][0][1]}` + segs.map((s) => `C${s[1][0]} ${s[1][1]} ${s[2][0]} ${s[2][1]} ${s[3][0]} ${s[3][1]}`).join('');

const bz = (s: Seg, t: number): Pt => {
  const u = 1 - t;
  return [u * u * u * s[0][0] + 3 * u * u * t * s[1][0] + 3 * u * t * t * s[2][0] + t * t * t * s[3][0], u * u * u * s[0][1] + 3 * u * u * t * s[1][1] + 3 * u * t * t * s[2][1] + t * t * t * s[3][1]];
};

export interface PathPt {
  x: number;
  y: number;
  /** tangent angle, degrees */
  a: number;
  /** position along the path 0–1 */
  u: number;
}

/** n points evenly spaced by arc length between fractions `from` and `to` of the path. */
export function pathPoints(segs: Seg[], n: number, from = 0, to = 1): PathPt[] {
  const pts: Pt[] = [];
  for (const s of segs) for (let i = 0; i <= 60; i++) pts.push(bz(s, i / 60));
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum[cum.length - 1];
  const out: PathPt[] = [];
  for (let j = 0; j < n; j++) {
    const u = from + (to - from) * (n === 1 ? 0.5 : j / (n - 1));
    const target = u * total;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < target) i++;
    const f = (target - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
    const x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f;
    const y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f;
    const a = (Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]) * 180) / Math.PI;
    out.push({ x, y, a, u });
  }
  return out;
}

/** A teardrop / heart-shaped loop: the shape a necklace makes lying flat. Starts at the top and runs clockwise. */
export const loop = (top: number, bottom: number, w: number): Seg[] => [
  [[200, top], [200 + w, top + 4], [200 + w, bottom - 62], [200, bottom]],
  [[200, bottom], [200 - w, bottom - 62], [200 - w, top + 4], [200, top]],
];

/* ───────────── stage helpers (how-it's-made drawing) ───────────── */

const ORDER: Stage[] = ['sketch', 'cast', 'set', 'polish', 'final'];
export function stageFlags(stage?: Stage) {
  if (!stage) return { sketch: 0, metal: 1, gem: 1, shine: 1, stamp: 0 };
  const i = ORDER.indexOf(stage);
  return { sketch: i === 0 ? 1 : i === 1 ? 0.3 : 0, metal: i >= 1 ? 1 : 0, gem: i >= 2 ? 1 : 0, shine: i >= 3 ? 1 : 0, stamp: i >= 4 ? 1 : 0 };
}
export const fade = (o: number): CSSProperties => ({ opacity: o, transition: 'opacity .7s ease' });
