'use client';

import { useCallback, useEffect, useId, useMemo, useRef, type CSSProperties, type RefObject } from 'react';
import type { Shape, Stone } from '@/data/types';
import { buildFacets, facetColor, facetLight, gemBox, lightAngles, NIGHT_PALETTE, pts2s, STONE_PALETTE, type Box, type Facet } from '@/lib/art/gems';
import { cn } from '@/lib/cn';

export type LightMode = 'pointer' | 'drift' | 'static';

const DEFAULT = { az: 232, polar: 34 };
const rad = (d: number) => (d * Math.PI) / 180;
const BASE: Record<Facet['ring'], number> = { table: 0.17, star: 0.15, bezel: 0.13, ugf: 0.11, step: 0.14, wedge: 0.12 };
const RING_ORDER: Record<Facet['ring'], number> = { table: 0, star: 1, bezel: 2, ugf: 3, step: 2, wedge: 2 };

/** Colour for every facet under a light at (azimuth, polar) degrees. */
export function paintFacets(facets: Facet[], palette: string[], az: number, polar: number, fire: number) {
  let energy = 0;
  const colors = facets.map((f) => {
    const a = facetLight(f, az, polar);
    // light that comes back out of the pavilion: a second, fainter light on the far side
    const b = facetLight(f, az + 180, Math.min(78, polar * 0.85 + 8));
    const spec = Math.max(a.spec, b.spec * 0.55);
    energy += spec;
    const diffuse = a.diffuse * 0.82 + b.diffuse * 0.18;
    const i = BASE[f.ring] + (f.parity ? 0.06 : -0.06) + 0.5 * Math.pow(diffuse, 1.35) + 1.1 * spec;
    return facetColor(palette, i, spec, f.az, fire);
  });
  return { colors, energy };
}

/**
 * Drives a light across a gem. `target` is an element whose box matches `box` in gem units, so
 * pointer positions can be turned into a light position relative to the stone.
 *  - 'pointer': follows the cursor anywhere on the page. Plays one slow sweep on load first.
 *               On touch devices it drifts, and follows a finger while it is down.
 *  - 'drift':   slow automatic orbit
 *  - 'static':  one fixed light, lit from the upper left
 * Does nothing (renders once) with prefers-reduced-motion. Pauses off screen.
 * Returns `repaint` – call it after the palette changes.
 */
export function useGemLight(target: RefObject<SVGGraphicsElement | null>, box: Box, mode: LightMode, onLight: (az: number, polar: number) => void) {
  const cb = useRef(onLight);
  const last = useRef(DEFAULT);
  useEffect(() => {
    cb.current = onLight;
  });
  const repaint = useCallback(() => cb.current(last.current.az, last.current.polar), []);
  const { x0, y0, w, h } = box;

  useEffect(() => {
    const el = target.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    let x = (Math.cos(rad(DEFAULT.az)) * DEFAULT.polar) / 40;
    let y = (Math.sin(rad(DEFAULT.az)) * DEFAULT.polar) / 40;
    const emit = () => {
      const a = lightAngles(x, y);
      last.current = a;
      cb.current(a.az, a.polar);
    };
    emit();
    if (reduce || mode === 'static') return;

    const svg = el.ownerSVGElement ?? el;
    const born = performance.now();
    let tx = x;
    let ty = y;
    let px = 0;
    let py = 0;
    let lastMove = -1e9;
    let usedPointer = false;
    let raf = 0;
    let running = false;
    let visible = true;

    const orbit = (t: number): [number, number] => {
      const a = rad(DEFAULT.az) + t * 0.00022;
      const r = 1.0 + 0.7 * Math.sin(t * 0.00037 + 1);
      return [Math.cos(a) * r, Math.sin(a) * r];
    };
    // one deliberate pass over the stone: a spiral from the outer facets in to the table
    const sweep = (t: number): [number, number] => {
      const u = Math.min(1, t / 3200);
      const e = 1 - Math.pow(1 - u, 3);
      const a = rad(200 + 540 * e);
      const r = 2.1 - 1.25 * e;
      return [Math.cos(a) * r, Math.sin(a) * r];
    };

    const frame = (now: number) => {
      raf = 0;
      if (!visible) {
        running = false;
        return;
      }
      const t = now - born;
      let alive = false;
      if (mode === 'pointer' && usedPointer && (!coarse || now - lastMove < 2800)) {
        const r = el.getBoundingClientRect();
        if (r.width > 1 && r.height > 1) {
          tx = (px - (r.left - x0 * (r.width / w))) / (r.width / w);
          ty = (py - (r.top - y0 * (r.height / h))) / (r.height / h);
        }
      } else if (mode === 'pointer' && !coarse) {
        if (t < 3200) {
          [tx, ty] = sweep(t);
          alive = true;
        }
      } else {
        [tx, ty] = orbit(t);
        alive = true;
      }
      x += (tx - x) * 0.1;
      y += (ty - y) * 0.1;
      emit();
      if (alive || Math.abs(tx - x) > 0.002 || Math.abs(ty - y) > 0.002) raf = requestAnimationFrame(frame);
      else running = false;
    };
    const kick = () => {
      if (running || !visible) return;
      running = true;
      raf = requestAnimationFrame(frame);
    };
    const onMove = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      lastMove = performance.now();
      usedPointer = true;
      kick();
    };
    const onScroll = () => {
      if (usedPointer) kick();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) kick();
      },
      { rootMargin: '80px' },
    );
    io.observe(svg);
    kick();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', onScroll);
    };
  }, [target, mode, x0, y0, w, h]);

  return repaint;
}

function pickMissing(facets: Facet[], n: number) {
  if (n <= 0) return new Set<number>();
  const idx = facets.map((f, i) => ({ f, i })).filter(({ f }) => f.ring !== 'table' && f.ring !== 'star');
  idx.sort((a, b) => ((a.i * 37 + 11) % 53) - ((b.i * 37 + 11) % 53));
  return new Set(idx.slice(0, n).map((o) => o.i));
}

export interface LiveGemProps {
  shape?: Shape;
  stone?: Stone;
  tone?: 'night' | 'stone';
  light?: LightMode;
  missingFacets?: number;
  intro?: boolean;
  /** soft halo behind the stone that swells when facets flash */
  glow?: boolean;
}

/** The stone itself, drawn in gem units (girdle radius 1, centred on 0,0). Use inside an <svg>. */
export function LiveGem({ shape = 'round', stone = 'diamond', tone = 'stone', light = 'pointer', missingFacets = 0, intro = false, glow = false }: LiveGemProps) {
  const facets = useMemo(() => buildFacets(shape, 'lg'), [shape]);
  const palette = tone === 'night' ? NIGHT_PALETTE : STONE_PALETTE[stone];
  const fire = tone === 'night' ? 0.3 : stone === 'diamond' ? 0.4 : 0.16;
  const box = gemBox(shape);
  const gone = useMemo(() => pickMissing(facets, missingFacets), [facets, missingFacets]);
  const initial = useMemo(() => paintFacets(facets, palette, DEFAULT.az, DEFAULT.polar, fire).colors, [facets, palette, fire]);
  const polys = useRef<(SVGPolygonElement | null)[]>([]);
  const halo = useRef<SVGCircleElement>(null);
  const hit = useRef<SVGRectElement>(null);
  const gid = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const repaint = useGemLight(hit, box, light, (az, polar) => {
    const { colors, energy } = paintFacets(facets, palette, az, polar, fire);
    for (let i = 0; i < colors.length; i++) {
      const el = polys.current[i];
      if (el) {
        el.setAttribute('fill', colors[i]);
        el.setAttribute('stroke', colors[i]);
      }
    }
    halo.current?.setAttribute('opacity', Math.min(1, 0.3 + energy * 0.4).toFixed(2));
  });
  useEffect(() => {
    repaint();
  }, [repaint, facets, palette, fire]);

  return (
    <g>
      {glow ? (
        <>
          <defs>
            <radialGradient id={`${gid}-halo`}>
              <stop offset="0" stopColor={palette[3]} stopOpacity=".34" />
              <stop offset=".5" stopColor={palette[2]} stopOpacity=".16" />
              <stop offset="1" stopColor={palette[2]} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle ref={halo} r="1.65" fill={`url(#${gid}-halo)`} opacity=".4" />
        </>
      ) : null}
      <rect ref={hit} x={box.x0} y={box.y0} width={box.w} height={box.h} fill="none" pointerEvents="none" />
      {facets.map((f, i) =>
        gone.has(i) ? (
          <polygon key={i} points={pts2s(f.pts)} fill="none" stroke="currentColor" strokeOpacity=".3" strokeWidth=".012" strokeDasharray=".05 .05" strokeLinejoin="round" />
        ) : (
          <polygon
            key={i}
            ref={(el) => {
              polys.current[i] = el;
            }}
            points={pts2s(f.pts)}
            fill={initial[i]}
            stroke={initial[i]}
            strokeWidth=".006"
            strokeLinejoin="round"
            className={intro ? 'facet-in' : undefined}
            style={intro ? ({ '--fd': `${RING_ORDER[f.ring] * 150 + (i % 16) * 22}ms` } as CSSProperties) : undefined}
          />
        ),
      )}
    </g>
  );
}

/**
 * A large, live-lit faceted stone drawn as SVG. A "sun" moves across it and each
 * facet flashes when the light reaches its angle, like a real stone being turned.
 *
 *   <FacetGem stone="diamond" shape="round" light="pointer" className="h-[80vh] w-[80vh]" />
 *
 * light:
 *   'pointer' – follows the cursor anywhere on the page (one sweep on load; drifts on touch devices)
 *   'drift'   – slow automatic orbit
 *   'static'  – fixed, lit from the upper left
 * `tone` picks the colour world: 'night' (indigo, for dark backgrounds) or 'stone' (the real stone colour).
 * `intro` cuts the facets in one ring at a time when the stone first appears.
 */
export function FacetGem({
  stone = 'diamond',
  shape = 'round',
  light = 'pointer',
  tone = 'night',
  missingFacets = 0,
  intro = false,
  className,
}: {
  stone?: Stone;
  shape?: Shape;
  light?: LightMode;
  tone?: 'night' | 'stone';
  /** knock N facets out of the stone (shows the background through the gaps) – used on the 404 page */
  missingFacets?: number;
  intro?: boolean;
  className?: string;
}) {
  const box = gemBox(shape);
  const pad = 0.1;
  return (
    <svg viewBox={`${box.x0 - pad} ${box.y0 - pad} ${box.w + pad * 2} ${box.h + pad * 2}`} className={cn('block overflow-visible', className)} aria-hidden="true">
      <LiveGem shape={shape} stone={stone} tone={tone} light={light} missingFacets={missingFacets} intro={intro} glow={tone === 'night'} />
    </svg>
  );
}
