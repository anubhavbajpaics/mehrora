import type { Shape, Stone } from '@/data/types';

/* ───────────────────────────────────────────────────────────────
   Facet geometry + lighting maths shared by the static product art
   (SVG sprite), the live hero gem and the macro view.

   Unit space: the stone is centred on (0,0) with a girdle radius of 1,
   y points DOWN (SVG). Angles are degrees, 0° = +x, clockwise on screen.
   ─────────────────────────────────────────────────────────────── */

export type Pt = [number, number];
export type FacetRing = 'table' | 'star' | 'bezel' | 'ugf' | 'step' | 'wedge';
export type Lod = 'xs' | 'sm' | 'lg';

export interface Facet {
  pts: Pt[];
  /** azimuth of the facet's outward tilt, degrees */
  az: number;
  /** tilt from horizontal, degrees (0 = flat table) */
  tilt: number;
  ring: FacetRing;
  parity: number;
}

export interface Box {
  x0: number;
  y0: number;
  w: number;
  h: number;
}

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const polar = (r: number, a: number): Pt => [r * Math.cos(rad(a)), r * Math.sin(rad(a))];
const centroid = (pts: Pt[]): Pt => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
const azOf = (pts: Pt[]) => {
  const [x, y] = centroid(pts);
  return deg(Math.atan2(y, x));
};

const RT = 0.56; // table radius
const RS = 0.8; // star-point radius

/** Round brilliant seen from above. xs = 9 polygons, sm = 25, lg = 49. */
export function roundFacets(lod: 'xs' | 'sm' | 'lg'): Facet[] {
  const T = (k: number) => polar(RT, 22.5 + 45 * k);
  const G = (k: number) => polar(1, 22.5 + 45 * k);
  const S = (k: number) => polar(RS, 45 * k);
  const H = (k: number) => polar(1, 45 * k);
  const out: Facet[] = [];
  const add = (pts: Pt[], tilt: number, ring: FacetRing, parity: number, az?: number) => out.push({ pts, tilt, ring, parity, az: az ?? azOf(pts) });

  if (lod === 'xs') {
    add(Array.from({ length: 8 }, (_, k) => T(k)), 0, 'table', 0);
    for (let k = 0; k < 8; k++) add([T(k - 1), T(k), G(k), H(k), G(k - 1)], 34, 'wedge', k % 2, 45 * k);
    return out;
  }

  if (lod === 'sm') {
    add(Array.from({ length: 8 }, (_, k) => T(k)), 0, 'table', 0);
  } else {
    const M = (k: number) => polar(RT * Math.cos(rad(22.5)), 45 * k);
    for (let k = 0; k < 8; k++) {
      add([[0, 0], T(k - 1), M(k)], 12, 'table', 0);
      add([[0, 0], M(k), T(k)], 8, 'table', 1);
    }
  }
  for (let k = 0; k < 8; k++) add([T(k - 1), T(k), S(k)], 22, 'star', k % 2);
  for (let k = 0; k < 8; k++) add([T(k), S(k), G(k), S(k + 1)], 35, 'bezel', k % 2, 22.5 + 45 * k);
  for (let k = 0; k < 8; k++) {
    if (lod === 'sm') add([S(k), G(k - 1), H(k), G(k)], 41, 'ugf', k % 2, 45 * k);
    else {
      add([S(k), G(k - 1), H(k)], 41, 'ugf', 0);
      add([S(k), H(k), G(k)], 41, 'ugf', 1);
    }
  }
  return out;
}

/** Step-cut (emerald) stone: three concentric chamfered rings + table. */
export function emeraldFacets(): Facet[] {
  const a = 0.78;
  const b = 1;
  const c = 0.44;
  const insets = [0, 0.15, 0.31, 0.47];
  const ring = (d: number): Pt[] => {
    const A = a - d;
    const B = b - d;
    const C = Math.max(0.07, c - 0.586 * d);
    return [[-A + C, -B], [A - C, -B], [A, -B + C], [A, B - C], [A - C, B], [-A + C, B], [-A, B - C], [-A, -B + C]];
  };
  const rings = insets.map(ring);
  const tilts = [40, 28, 17];
  const out: Facet[] = [];
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 8; i++) {
      const pts: Pt[] = [rings[r][i], rings[r][(i + 1) % 8], rings[r + 1][(i + 1) % 8], rings[r + 1][i]];
      out.push({ pts, tilt: tilts[r], ring: 'step', parity: i % 2, az: azOf(pts) });
    }
  }
  out.push({ pts: rings[3], tilt: 0, ring: 'table', parity: 0, az: 0 });
  return out;
}

const pearMap = ([x, y]: Pt): Pt => {
  const t = Math.min(1, Math.max(0, (y + 0.15) / 1.15));
  const w = 1 - 0.7 * Math.pow(t, 1.35);
  return [x * w * 0.9, y > 0 ? y * 1.28 : y];
};

function mapFacets(src: Facet[], fn: (p: Pt) => Pt): Facet[] {
  return src.map((f) => {
    const pts = f.pts.map(fn);
    return { ...f, pts, az: f.ring === 'table' && f.pts.length > 4 ? 0 : azOf(pts) };
  });
}

export function buildFacets(shape: Shape, lod: Lod = 'lg'): Facet[] {
  switch (shape) {
    case 'oval':
      return mapFacets(roundFacets('lg'), ([x, y]) => [x * 0.78, y]);
    case 'pear':
      return mapFacets(roundFacets('lg'), pearMap);
    case 'emerald':
      return emeraldFacets();
    default:
      return roundFacets(lod);
  }
}

export function gemBox(shape: Shape): Box {
  switch (shape) {
    case 'oval':
      return { x0: -0.78, y0: -1, w: 1.56, h: 2 };
    case 'emerald':
      return { x0: -0.78, y0: -1, w: 1.56, h: 2 };
    case 'pear':
      return { x0: -0.9, y0: -1, w: 1.8, h: 2.28 };
    default:
      return { x0: -1, y0: -1, w: 2, h: 2 };
  }
}

/** Outer boundary of the stone (unit space) – used to draw settings. */
export function outline(shape: Shape): Pt[] {
  const girdle = Array.from({ length: 16 }, (_, i) => polar(1, i * 22.5));
  switch (shape) {
    case 'oval':
      return girdle.map(([x, y]) => [x * 0.78, y] as Pt);
    case 'pear':
      return girdle.map(pearMap);
    case 'emerald': {
      const a = 0.78;
      const c = 0.44;
      return [[-a + c, -1], [a - c, -1], [a, -1 + c], [a, 1 - c], [a - c, 1], [-a + c, 1], [-a, 1 - c], [-a, -1 + c]];
    }
    default:
      return girdle;
  }
}

/** Claw (prong) positions around the stone, unit space. */
export function claws(shape: Shape): Pt[] {
  switch (shape) {
    case 'oval':
      return [-90, -35, 35, 90, 145, 215].map((a) => {
        const [x, y] = polar(1.03, a);
        return [x * 0.78, y] as Pt;
      });
    case 'emerald': {
      const a = 0.78;
      const c = 0.44;
      const s = 1.05;
      return [[(-a + c / 2) * s, (-1 + c / 2) * s], [(a - c / 2) * s, (-1 + c / 2) * s], [(a - c / 2) * s, (1 - c / 2) * s], [(-a + c / 2) * s, (1 - c / 2) * s]];
    }
    case 'pear':
      return [-90, -30, 210, 40, 140, 90].map((a) => pearMap(polar(1.04, a)));
    default:
      return [-90, -30, 30, 90, 150, 210].map((a) => polar(1.04, a));
  }
}

/* ───────────── lighting ───────────── */

/** Static shading used by the sprite: lit from the upper left, 0 (lightest) … 4 (deepest). */
export function staticTone(f: Facet): number {
  const base = { table: 1.0, star: 1.7, bezel: 2.1, ugf: 2.5, step: 2.0, wedge: 2.2 }[f.ring];
  const s = Math.min(1, Math.sin(rad(f.tilt)) / 0.57);
  const lit = Math.cos(rad(f.az - 225));
  const par = f.parity ? 0.5 : -0.5;
  let t = base + par - 1.45 * lit * s;
  if (f.ring === 'step') t += f.tilt === 40 ? 0.2 : f.tilt === 28 ? -0.1 : -0.35;
  return Math.max(0, Math.min(4, Math.round(t)));
}

/**
 * Diffuse + mirror terms for one facet under a light at (azimuth, polar) degrees.
 * A facet flashes when the light direction equals the mirror of the viewer through its normal.
 */
export function facetLight(f: Facet, lightAz: number, lightPolar: number) {
  const t = rad(f.tilt);
  const a = rad(f.az);
  const nx = Math.sin(t) * Math.cos(a);
  const ny = Math.sin(t) * Math.sin(a);
  const nz = Math.cos(t);
  const p = rad(lightPolar);
  const la = rad(lightAz);
  const lx = Math.sin(p) * Math.cos(la);
  const ly = Math.sin(p) * Math.sin(la);
  const lz = Math.cos(p);
  const diffuse = Math.max(0, nx * lx + ny * ly + nz * lz);
  const rx = 2 * nz * nx;
  const ry = 2 * nz * ny;
  const rz = 2 * nz * nz - 1;
  const spec = Math.pow(Math.max(0, rx * lx + ry * ly + rz * lz), 26);
  return { diffuse, spec };
}

/** Map a light position (gem units, y down) to azimuth + polar angle. */
export function lightAngles(x: number, y: number) {
  const r = Math.hypot(x, y);
  return { az: deg(Math.atan2(y, x)), polar: Math.min(86, r * 40) };
}

/* ───────────── palettes (dark → light) ───────────── */

export const NIGHT_PALETTE = ['#110e30', '#221c63', '#463ea6', '#9a91e4', '#fff3da'];

export const STONE_PALETTE: Record<Stone, string[]> = {
  diamond: ['#8a9bc9', '#b6c2e1', '#d8dff1', '#f0f3fb', '#ffffff'],
  ruby: ['#5a0620', '#a3123a', '#d82b52', '#f56a87', '#ffc9d4'],
  emerald: ['#053a28', '#0d7650', '#1fa56f', '#62d49e', '#d2f8e2'],
  sapphire: ['#0d1a52', '#22399c', '#3a58cf', '#7690f4', '#d4e0ff'],
  pearl: ['#c9b2b4', '#e3d3d3', '#f3e8e6', '#fbf4f2', '#ffffff'],
  none: ['#a87618', '#cf9a2f', '#f0cb69', '#f7dd8f', '#fff6cf'],
};

export type RGB = [number, number, number];
export const hexToRgb = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export function mixPalette(palette: string[], t: number): RGB {
  const x = Math.max(0, Math.min(1, t)) * (palette.length - 1);
  const i = Math.min(palette.length - 2, Math.floor(x));
  const f = x - i;
  const a = hexToRgb(palette[i]);
  const b = hexToRgb(palette[i + 1]);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
export const mixRgb = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export function hslToRgb(h: number, s: number, l: number): RGB {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}
export const rgbStr = (c: RGB) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;

/** Intensity (0–1) → colour for a facet, with a touch of spectral "fire" on flashes. */
export function facetColor(palette: string[], intensity: number, spec: number, az: number, fire = 0.3): string {
  let c = mixPalette(palette, intensity);
  if (fire > 0 && spec > 0.18) {
    const hue = (((az + 360) % 360) * 1.1 + 20) % 360;
    c = mixRgb(c, hslToRgb(hue, 0.9, 0.72), Math.min(1, spec) * fire);
  }
  return rgbStr(c);
}

export const pts2s = (pts: Pt[]) => pts.map(([x, y]) => `${Math.round(x * 1000) / 1000},${Math.round(y * 1000) / 1000}`).join(' ');
