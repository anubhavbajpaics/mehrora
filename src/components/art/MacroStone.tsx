'use client';

import { useId, useRef } from 'react';
import type { Product, Metal, Shape, Stone } from '@/data/types';
import { gemBox, outline } from '@/lib/art/gems';
import { cn } from '@/lib/cn';
import { LiveGem, useGemLight } from './FacetGem';
import { Claws, Head, metalRefs, n2, P, type MetalRefs } from './parts';

const CX = 200;
const CY = 244;

/**
 * Pointer-lit close-up of a piece's stone in its setting.
 * Move the cursor (or drag on touch) and the facets flash like a real stone.
 * Fills its parent (position absolute, inset 0) – put it in a sized frame, ideally `.pool-night`
 * so the colour of the stone carries.
 *
 *   <MacroStone product={p} metal="rose" stone="ruby" />
 *
 * Pearls and plain-metal pieces get a polished sphere with a moving highlight instead of facets.
 */
export function MacroStone({ product, metal = product.metals[0], stone = product.stones[0], className }: { product: Product; metal?: Metal; stone?: Stone; className?: string }) {
  const m = metalRefs(metal);
  return (
    <svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" className={cn('absolute inset-0 h-full w-full', className)} aria-hidden="true">
      {stone === 'pearl' || stone === 'none' ? <Orb stone={stone} m={m} /> : <SetStone shape={product.shape ?? 'round'} stone={stone} m={m} />}
    </svg>
  );
}

function SetStone({ shape, stone, m }: { shape: Shape; stone: Stone; m: MetalRefs }) {
  const box = gemBox(shape);
  const gh = shape === 'round' ? 232 : shape === 'pear' ? 222 : 268;
  const s = gh / box.h;
  const oy = CY - s * (box.y0 + box.h / 2); // where gem-unit (0,0) sits
  const R = gh / 2;
  const kx = shape === 'oval' ? 0.78 : 1;
  const beads = shape === 'round' || shape === 'oval';
  const seat = outline(shape)
    .map(([x, y]) => `${n2(CX + x * s * 1.04)},${n2(oy + y * s * 1.04)}`)
    .join(' ');

  return (
    <>
      <Head shape={shape} cx={CX} cy={oy} h={gh} pad={42} m={m} />
      {beads
        ? Array.from({ length: 40 }, (_, i) => P(CX, oy, (R + 27) * kx, i * 9 + 4.5, 1 / kx)).map(([x, y], i) => (
            <g key={i}>
              <circle cx={n2(x)} cy={n2(y)} r={4.6} fill={m.r} stroke={m.edge} strokeWidth=".7" strokeOpacity=".6" />
              <circle cx={n2(x - 1.4)} cy={n2(y - 1.5)} r={1.5} fill={m.hi} opacity=".85" />
            </g>
          ))
        : null}
      <polygon points={seat} fill="#150d2b" opacity=".6" strokeLinejoin="round" />
      <g transform={`translate(${CX} ${n2(oy)}) scale(${n2(s)})`}>
        <LiveGem shape={shape} stone={stone} tone="stone" light="pointer" />
      </g>
      <Claws shape={shape} cx={CX} cy={oy} h={gh} m={m} r={13} />
    </>
  );
}

function Orb({ stone, m }: { stone: Stone; m: MetalRefs }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const R = 128;
  const root = useRef<SVGCircleElement>(null);
  const hi = useRef<SVGEllipseElement>(null);
  const shade = useRef<SVGRadialGradientElement>(null);
  const tint = useRef<SVGCircleElement>(null);
  const pearl = stone === 'pearl';

  useGemLight(root, { x0: -1, y0: -1, w: 2, h: 2 }, 'pointer', (az, polar) => {
    const a = (az * Math.PI) / 180;
    const k = Math.min(1, polar / 74);
    const dx = Math.cos(a) * k;
    const dy = Math.sin(a) * k;
    const hx = n2(CX + dx * R * 0.52);
    const hy = n2(CY + dy * R * 0.52);
    const e = hi.current;
    if (e) {
      e.setAttribute('cx', String(hx));
      e.setAttribute('cy', String(hy));
      e.setAttribute('transform', `rotate(${n2(az + 90)} ${hx} ${hy})`);
    }
    shade.current?.setAttribute('fx', String(n2(0.5 + dx * 0.24)));
    shade.current?.setAttribute('fy', String(n2(0.5 + dy * 0.24)));
    tint.current?.setAttribute('cx', String(n2(CX - dx * R * 0.5)));
    tint.current?.setAttribute('cy', String(n2(CY - dy * R * 0.5)));
  });

  return (
    <>
      <defs>
        <radialGradient id={`${id}-hi`}>
          <stop offset="0" stopColor="#fff" stopOpacity=".98" />
          <stop offset=".45" stopColor="#fff" stopOpacity=".5" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-shade`} ref={shade} cx=".5" cy=".5" r=".52" fx=".42" fy=".42">
          <stop offset="0" stopColor="#3a1830" stopOpacity="0" />
          <stop offset=".62" stopColor="#3a1830" stopOpacity="0" />
          <stop offset="1" stopColor="#3a1830" stopOpacity=".46" />
        </radialGradient>
        <radialGradient id={`${id}-tint`}>
          <stop offset="0" stopColor={pearl ? '#ffb8cb' : '#ffd9a0'} stopOpacity=".42" />
          <stop offset="1" stopColor={pearl ? '#ffb8cb' : '#ffd9a0'} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={CX} cy={CY + R + 34} rx={R * 0.78} ry={12} fill="url(#art-shadow)" />
      <circle ref={root} cx={CX} cy={CY} r={R} fill={pearl ? 'url(#pearl)' : m.r} stroke={pearl ? '#8a6b70' : m.edge} strokeOpacity=".35" strokeWidth="1" />
      <circle ref={tint} cx={CX - 40} cy={CY + 40} r={R * 0.78} fill={`url(#${id}-tint)`} />
      <circle cx={CX} cy={CY} r={R} fill={`url(#${id}-shade)`} />
      <ellipse ref={hi} cx={CX - 40} cy={CY - 46} rx={54} ry={32} fill={`url(#${id}-hi)`} transform={`rotate(-40 ${CX - 40} ${CY - 46})`} />
    </>
  );
}
