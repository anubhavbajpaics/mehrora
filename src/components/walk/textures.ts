import * as THREE from 'three';
import { formatPrice } from '@/lib/format';
import type { Product } from '@/data/types';

export interface Fonts {
  display: string;
  sans: string;
}

/** Reads the families next/font set up, so signs and tags use the site's own type. */
export function readFonts(): Fonts {
  const cs = getComputedStyle(document.documentElement);
  const pick = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
  return { display: pick('--font-bodoni', 'Georgia, serif'), sans: pick('--font-hanken', 'system-ui, sans-serif') };
}

export async function loadFonts(f: Fonts) {
  try {
    await Promise.all([document.fonts.load(`600 40px ${f.display}`), document.fonts.load(`500 28px ${f.sans}`), document.fonts.load(`700 28px ${f.sans}`)]);
  } catch {
    /* fall back to whatever is available */
  }
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d')! };
}

function tex(c: HTMLCanvasElement, opts: { repeat?: [number, number]; aniso?: number } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = opts.aniso ?? 4;
  if (opts.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  return t;
}

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function wrap(g: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number) {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (g.measureText(next).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last.length > 1 && g.measureText(`${last}…`).width > maxW) last = last.slice(0, -1);
    kept[maxLines - 1] = `${last}…`;
    return kept;
  }
  return lines;
}

/* ───────────────────────────── signs ───────────────────────────── */

export function plaqueTexture(f: Fonts, title: string, sub: string | null, o: { bg: string; fg: string; border: string; w?: number; h?: number; size?: number }) {
  const w = o.w ?? 1024;
  const h = o.h ?? 400;
  const { c, g } = canvas(w, h);
  g.fillStyle = o.bg;
  rr(g, 0, 0, w, h, 26);
  g.fill();
  g.strokeStyle = o.border;
  g.lineWidth = 6;
  rr(g, 14, 14, w - 28, h - 28, 16);
  g.stroke();
  g.fillStyle = o.fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = o.size ?? Math.round(h * (sub ? 0.3 : 0.4));
  g.font = `600 ${size}px ${f.display}`;
  while (g.measureText(title).width > w - 90 && size > 20) {
    size -= 4;
    g.font = `600 ${size}px ${f.display}`;
  }
  g.fillText(title, w / 2, sub ? h * 0.42 : h / 2 + 2);
  if (sub) {
    g.globalAlpha = 0.82;
    g.font = `500 ${Math.round(h * 0.15)}px ${f.sans}`;
    g.fillText(sub, w / 2, h * 0.74);
  }
  return tex(c, { aniso: 8 });
}

export function brandBoardTexture(f: Fonts, name: string, line: string) {
  const w = 2048;
  const h = 560;
  const { c, g } = canvas(w, h);
  g.fillStyle = '#16120f';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#E3B865';
  g.lineWidth = 8;
  g.strokeRect(24, 24, w - 48, h - 48);
  g.lineWidth = 2;
  g.strokeRect(44, 44, w - 88, h - 88);
  g.fillStyle = '#F7F2EA';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 230;
  g.font = `600 ${size}px ${f.display}`;
  while (g.measureText(name).width > w - 260 && size > 60) {
    size -= 6;
    g.font = `600 ${size}px ${f.display}`;
  }
  g.fillText(name, w / 2, h * 0.42);
  g.fillStyle = '#E8DCC0';
  g.font = `500 62px ${f.sans}`;
  g.fillText(line, w / 2, h * 0.78);
  return tex(c, { aniso: 8 });
}

export function bubbleTexture(f: Fonts, text: string) {
  const w = 512;
  const h = 192;
  const { c, g } = canvas(w, h);
  g.fillStyle = '#F7F2EA';
  rr(g, 8, 8, w - 16, h - 56, 34);
  g.fill();
  g.beginPath();
  g.moveTo(w / 2 - 28, h - 48);
  g.lineTo(w / 2, h - 10);
  g.lineTo(w / 2 + 28, h - 48);
  g.closePath();
  g.fill();
  g.fillStyle = '#16120f';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 58;
  g.font = `600 ${size}px ${f.sans}`;
  while (g.measureText(text).width > w - 70 && size > 26) {
    size -= 2;
    g.font = `600 ${size}px ${f.sans}`;
  }
  g.fillText(text, w / 2, (h - 48) / 2 + 6);
  return tex(c);
}

/* ───────────────────────────── colour helpers ───────────────────────────── */

const rgbOf = (h: string): [number, number, number] => {
  const n = parseInt(h.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export function mixHex(a: string, b: string, t: number) {
  const [ar, ag, ab] = rgbOf(a);
  const [br, bg, bb] = rgbOf(b);
  const m = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `#${[m(ar, br), m(ag, bg), m(ab, bb)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function star(g: CanvasRenderingContext2D, cx: number, cy: number, r1: number, r2: number, n: number) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1;
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  g.closePath();
}

/* ───────────────────────────── product boxes ───────────────────────────── */

export const CARD_PX = { w: 260, h: 310 };

export interface CardTex {
  texture: THREE.CanvasTexture;
  setPicture: (img: HTMLImageElement | null, kind: 'photo' | 'art') => void;
}

/**
 * The printed lid of a boxed piece: a window with the photo, the name, the price and a sticker.
 * Redrawn when the picture arrives.
 */
export function cardTexture(f: Fonts, p: Product, o: { lid: string }): CardTex {
  const { w, h } = CARD_PX;
  const { c, g } = canvas(w, h);
  const texture = tex(c, { aniso: 4 });
  let img: HTMLImageElement | null = null;
  let kind: 'photo' | 'art' = 'photo';
  const gold = '#E3B865';
  const draw = () => {
    const out = p.stock <= 0;
    g.clearRect(0, 0, w, h);
    g.fillStyle = o.lid;
    g.fillRect(0, 0, w, h);
    const sheen = g.createLinearGradient(0, 0, w, h);
    sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
    sheen.addColorStop(0.55, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.2)');
    g.fillStyle = sheen;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = gold;
    g.globalAlpha = 0.85;
    g.lineWidth = 2;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.globalAlpha = 1;

    // the window
    const wx = 14;
    const wy = 14;
    const ww = w - 28;
    const wh = 222;
    g.save();
    rr(g, wx, wy, ww, wh, 5);
    g.clip();
    const bg = g.createLinearGradient(0, wy, 0, wy + wh);
    bg.addColorStop(0, '#fdfaf3');
    bg.addColorStop(1, '#ece2cf');
    g.fillStyle = bg;
    g.fillRect(wx, wy, ww, wh);
    if (img && img.naturalWidth) {
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const k = kind === 'art' ? Math.min(ww / iw, wh / ih) * 1.04 : Math.max(ww / iw, wh / ih);
      g.drawImage(img, wx + (ww - iw * k) / 2, wy + (wh - ih * k) / 2, iw * k, ih * k);
    } else {
      g.fillStyle = 'rgba(26,22,70,0.1)';
      g.beginPath();
      g.moveTo(w / 2, wy + 70);
      g.lineTo(w / 2 + 46, wy + 112);
      g.lineTo(w / 2, wy + 160);
      g.lineTo(w / 2 - 46, wy + 112);
      g.closePath();
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.13)';
    g.beginPath();
    g.moveTo(wx, wy);
    g.lineTo(wx + ww * 0.6, wy);
    g.lineTo(wx, wy + wh * 0.5);
    g.closePath();
    g.fill();
    if (out) {
      g.fillStyle = 'rgba(247,242,245,0.7)';
      g.fillRect(wx, wy, ww, wh);
    }
    g.restore();
    g.strokeStyle = gold;
    g.lineWidth = 3;
    rr(g, wx, wy, ww, wh, 5);
    g.stroke();

    // sticker
    const pct = p.compareAt && p.compareAt > p.price ? Math.round((1 - p.price / p.compareAt) * 100) : 0;
    const label = out ? null : pct >= 8 ? [`${pct}%`, 'OFF'] : p.tags.includes('new') ? ['NEW', ''] : null;
    if (label) {
      star(g, w - 44, 50, 34, 29, 14);
      g.fillStyle = '#B3123C';
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2.5;
      g.stroke();
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `700 ${label[1] ? 23 : 21}px ${f.sans}`;
      g.fillText(label[0], w - 44, label[1] ? 44 : 50);
      if (label[1]) {
        g.font = `700 14px ${f.sans}`;
        g.fillText(label[1], w - 44, 63);
      }
    }
    if (!out && p.stock <= 3) {
      const t = `Only ${p.stock} left`;
      g.font = `700 16px ${f.sans}`;
      const tw = g.measureText(t).width + 18;
      g.fillStyle = '#B3123C';
      rr(g, wx + 8, wy + wh - 32, tw, 24, 12);
      g.fill();
      g.fillStyle = '#fff';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(t, wx + 17, wy + wh - 19);
    }
    if (out) {
      g.save();
      g.translate(w / 2, wy + wh / 2);
      g.rotate(-0.28);
      g.fillStyle = 'rgba(179,18,60,0.94)';
      g.fillRect(-ww, -22, ww * 2, 44);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `700 26px ${f.sans}`;
      g.fillText('SOLD OUT', 0, 2);
      g.restore();
    }

    // name and price
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#ffffff';
    let size = 25;
    g.font = `600 ${size}px ${f.display}`;
    while (g.measureText(p.name).width > w - 30 && size > 17) {
      size -= 1;
      g.font = `600 ${size}px ${f.display}`;
    }
    g.fillText(wrap(g, p.name, w - 30, 1)[0] ?? p.name, 15, 266);
    g.font = `700 29px ${f.sans}`;
    g.fillStyle = out ? '#cdbfa5' : '#F4D993';
    const price = formatPrice(p.price);
    g.fillText(price, 15, 297);
    if (!out && p.compareAt && p.compareAt > p.price) {
      const pw = g.measureText(price).width;
      g.font = `500 17px ${f.sans}`;
      g.fillStyle = 'rgba(255,255,255,0.7)';
      const mrp = formatPrice(p.compareAt);
      g.fillText(mrp, 15 + pw + 10, 296);
      g.fillRect(15 + pw + 10, 290, g.measureText(mrp).width, 1.6);
    }
    texture.needsUpdate = true;
  };
  draw();
  return {
    texture,
    setPicture(im, k) {
      img = im;
      kind = k;
      draw();
    },
  };
}

/* ───────────────────────────── surfaces ───────────────────────────── */

/* ─────────── procedural surfaces: noise, then marble, wood, plaster and cloth ─────────── */

/** Smooth value noise that repeats exactly across a texture when sampled with u and v in [0,1). */
function tileFbm(seed: number, baseFreq: number, oct: number) {
  const r = rng(seed);
  const layers = Array.from({ length: oct }, (_, o) => {
    const f = baseFreq * 2 ** o;
    const lat = new Float32Array(f * f);
    for (let i = 0; i < lat.length; i++) lat[i] = r();
    return { f, lat };
  });
  return (u: number, v: number) => {
    u -= Math.floor(u);
    v -= Math.floor(v);
    let s = 0;
    let a = 0.5;
    let sum = 0;
    for (const { f, lat } of layers) {
      const x = u * f;
      const y = v * f;
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      let xf = x - xi;
      let yf = y - yi;
      xf = xf * xf * (3 - 2 * xf);
      yf = yf * yf * (3 - 2 * yf);
      const x1 = (xi + 1) % f;
      const y1 = (yi + 1) % f;
      const A = lat[yi * f + xi];
      const B = lat[yi * f + x1];
      const C = lat[y1 * f + xi];
      const D = lat[y1 * f + x1];
      s += a * (A + (B - A) * xf + (C - A) * yf + (A - B - C + D) * xf * yf);
      sum += a;
      a *= 0.5;
    }
    return s / sum;
  };
}
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Paints per-pixel colour and a grey map (roughness or bump) at once. */
function paintMaps(w: number, h: number, fn: (x: number, y: number, out: number[]) => void, aniso = 8) {
  const col = canvas(w, h);
  const grey = canvas(w, h);
  const ci = col.g.createImageData(w, h);
  const gi = grey.g.createImageData(w, h);
  const out = [0, 0, 0, 0];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      fn(x, y, out);
      const i = (y * w + x) * 4;
      ci.data[i] = out[0];
      ci.data[i + 1] = out[1];
      ci.data[i + 2] = out[2];
      ci.data[i + 3] = 255;
      const gv = Math.max(0, Math.min(255, out[3]));
      gi.data[i] = gi.data[i + 1] = gi.data[i + 2] = gv;
      gi.data[i + 3] = 255;
    }
  col.g.putImageData(ci, 0, 0);
  grey.g.putImageData(gi, 0, 0);
  const map = tex(col.c, { repeat: [1, 1], aniso });
  const g2 = new THREE.CanvasTexture(grey.c);
  g2.wrapS = g2.wrapT = THREE.RepeatWrapping;
  g2.anisotropy = aniso;
  return { map, grey: g2 };
}

export interface SurfaceMaps {
  map: THREE.CanvasTexture;
  /** roughness map for polished floors, bump map for walls and wood */
  grey: THREE.CanvasTexture;
}

/** 2×2 polished stone tiles with clouding, veins and grout. One repeat = 2 tiles. grey = roughness. */
export function marbleMaps(a: string, b: string, size = 512): SurfaceMaps {
  const s = size;
  const half = s / 2;
  const px = s / 512;
  const cloud = tileFbm(5, 3, 3);
  const warp = tileFbm(9, 4, 3);
  const fine = tileFbm(21, 16, 2);
  const A = rgbOf(a);
  const B = rgbOf(b);
  return paintMaps(s, s, (x, y, o) => {
    const tx = x >= half ? 1 : 0;
    const ty = y >= half ? 1 : 0;
    const lx = x - tx * half;
    const ly = y - ty * half;
    const base = (tx + ty) % 2 ? B : A;
    const off = tx * 0.37 + ty * 0.21 + (tx * ty) * 0.13;
    const u = lx / half;
    const v = ly / half;
    const cl = cloud(u + off, v + off * 0.7);
    const w = warp(u + off * 0.5, v);
    const t = (u * 1.1 + v * 0.7 + off) * 2.2 + w * 3.4;
    const vein = Math.pow(1 - Math.abs(Math.sin(t * Math.PI)), 26);
    const t2 = (u * -0.6 + v * 1.3 + off) * 3.1 + w * 4.4;
    const vein2 = Math.pow(1 - Math.abs(Math.sin(t2 * Math.PI)), 48) * 0.7;
    const vv = Math.min(1, vein + vein2);
    const k = 0.9 + cl * 0.2 + (fine(u, v) - 0.5) * 0.03;
    let r = base[0] * k;
    let g = base[1] * k;
    let bl = base[2] * k;
    r += (122 - r) * vv * 0.42;
    g += (112 - g) * vv * 0.42;
    bl += (142 - bl) * vv * 0.42;
    const edge = Math.min(lx, ly, half - 1 - lx, half - 1 - ly);
    let rough = 0.24 + vv * 0.05 + cl * 0.05;
    if (edge < 2 * px) {
      const gk = 0.55;
      r *= gk;
      g *= gk;
      bl *= gk;
      rough = 0.8;
    } else if (edge < 4 * px) {
      r = Math.min(255, r * 1.06 + 6);
      g = Math.min(255, g * 1.06 + 6);
      bl = Math.min(255, bl * 1.06 + 6);
    }
    o[0] = r;
    o[1] = g;
    o[2] = bl;
    o[3] = rough * 255;
  }, 8);
}

/** Wide boards with grain, rings, seams and end joints. `planks` boards across one repeat. grey = bump. */
export function woodMaps(base: string, planks = 4, size = 512): SurfaceMaps {
  const w = size;
  const h = size;
  const px = size / 512;
  const grain = tileFbm(31, 2, 3);
  const ringW = tileFbm(37, 3, 3);
  const speck = tileFbm(43, 32, 2);
  const B = rgbOf(base);
  const ph = h / planks;
  const rr = rng(77);
  const tone = Array.from({ length: planks }, () => 0.9 + rr() * 0.2);
  const joint = Array.from({ length: planks }, () => 0.15 + rr() * 0.7);
  const shift = Array.from({ length: planks }, () => rr());
  return paintMaps(w, h, (x, y, o) => {
    const p = Math.min(planks - 1, Math.floor(y / ph));
    const ly = y - p * ph;
    const u = x / w;
    const vv = ly / ph;
    // each board is its own length of timber on each side of its end joint
    const seg = planks > 1 && u > joint[p] ? 1 : 0;
    const uu = u + shift[p] + seg * 0.43;
    const streak = grain(uu * 1, (p * 0.19 + vv * 0.16) * 1 + seg * 0.31) ;
    const fineLines = speck(uu * 1, (p * 3 + vv * 1.4));
    const ring = Math.sin(((vv * 5.5 + ringW(uu * 1, p * 0.23 + vv * 0.2) * 7) + p) * Math.PI);
    let k = tone[p] * (0.84 + streak * 0.34) * (1 + ring * 0.05) * (0.97 + fineLines * 0.06) * (seg ? 0.96 : 1.02);
    let bump = 128 + (streak - 0.5) * 60 + ring * 14 + (fineLines - 0.5) * 30;
    if (planks > 1 && (ly < 1.5 * px || Math.abs(u - joint[p]) * w < 1.2 * px)) {
      k *= 0.42;
      bump = 40;
    } else if (planks > 1 && ly < 3.5 * px) {
      k *= 1.07;
    }
    o[0] = Math.min(255, B[0] * k);
    o[1] = Math.min(255, B[1] * k);
    o[2] = Math.min(255, B[2] * k);
    o[3] = bump;
  }, 8);
}

/** Painted plaster with soft mottling and a fine grain, so a big wall never looks like a flat colour. grey = bump. */
export function plasterMaps(base: string): SurfaceMaps {
  const s = 256;
  const mott = tileFbm(51, 3, 3);
  const mist = tileFbm(57, 6, 2);
  const B = rgbOf(base);
  const r = rng(99);
  return paintMaps(s, s, (x, y, o) => {
    const u = x / s;
    const v = y / s;
    const grainN = r();
    const k = 0.955 + mott(u, v) * 0.09 + (mist(u, v) - 0.5) * 0.03 + (grainN - 0.5) * 0.022;
    o[0] = Math.min(255, B[0] * k);
    o[1] = Math.min(255, B[1] * k);
    o[2] = Math.min(255, B[2] * k);
    o[3] = 128 + (grainN - 0.5) * 120 + (mist(u, v) - 0.5) * 70;
  }, 4);
}

/** Woven velvet or leatherette for lids and trays: fine pile noise on the base colour. */
export function clothMaps(base: string): SurfaceMaps {
  const s = 128;
  const pile = tileFbm(63, 16, 2);
  const B = rgbOf(base);
  const r = rng(123);
  return paintMaps(s, s, (x, y, o) => {
    const n = r();
    const weave = (Math.sin(x * Math.PI) * Math.sin(y * Math.PI)) * 0.025;
    const k = 0.93 + pile(x / s, y / s) * 0.12 + (n - 0.5) * 0.07 + weave;
    o[0] = Math.min(255, B[0] * k);
    o[1] = Math.min(255, B[1] * k);
    o[2] = Math.min(255, B[2] * k);
    o[3] = 128 + (n - 0.5) * 140 + weave * 600;
  }, 4);
}

/** Warm light spilling down a wall from a cove or lamp: strongest at the top, gone by the bottom. Use additively. */
export function wallWashTexture() {
  const { c, g } = canvas(4, 64);
  const grd = g.createLinearGradient(0, 0, 0, 64);
  grd.addColorStop(0, 'rgba(255,208,150,0.62)');
  grd.addColorStop(0.3, 'rgba(255,208,150,0.26)');
  grd.addColorStop(1, 'rgba(255,208,150,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 4, 64);
  return tex(c, { aniso: 1 });
}

/** Two diagonal bands of sheen, laid additively over a pane of glass. */
export function sheenTexture() {
  const { c, g } = canvas(128, 128);
  const grd = g.createLinearGradient(0, 0, 128, 128);
  grd.addColorStop(0, 'rgba(255,255,255,0)');
  grd.addColorStop(0.28, 'rgba(255,255,255,0)');
  grd.addColorStop(0.36, 'rgba(255,255,255,0.5)');
  grd.addColorStop(0.44, 'rgba(255,255,255,0)');
  grd.addColorStop(0.55, 'rgba(255,255,255,0)');
  grd.addColorStop(0.59, 'rgba(255,255,255,0.28)');
  grd.addColorStop(0.63, 'rgba(255,255,255,0)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return tex(c, { aniso: 1 });
}

/* ─────────── soft decals: contact shadows, wall-base shade, light pools ─────────── */

/** Dark in the middle and soft at the edges, for shadows under furniture. Stretch it to any size. */
export function softBlobTexture(round = false) {
  const n = 128;
  const { c, g } = canvas(n, n);
  const steps = 26;
  for (let i = 0; i < steps; i++) {
    const k = i / (steps - 1);
    const inset = k * (n * 0.46);
    g.fillStyle = `rgba(8,4,24,${0.034})`;
    if (round) {
      g.beginPath();
      g.ellipse(n / 2, n / 2, n / 2 - inset, n / 2 - inset, 0, 0, Math.PI * 2);
      g.fill();
    } else {
      rr(g, inset, inset, n - inset * 2, n - inset * 2, Math.max(2, (n / 2 - inset) * 0.5));
      g.fill();
    }
  }
  return tex(c, { aniso: 1 });
}

/** Dark along the bottom edge, fading upward: the shade where a wall meets the floor. */
export function wallShadeTexture() {
  const { c, g } = canvas(4, 64);
  const grd = g.createLinearGradient(0, 0, 0, 64);
  grd.addColorStop(0, 'rgba(8,4,24,0.62)');
  grd.addColorStop(0.35, 'rgba(8,4,24,0.22)');
  grd.addColorStop(1, 'rgba(8,4,24,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 4, 64);
  return tex(c, { aniso: 1 });
}

export interface PromoTex {
  texture: THREE.CanvasTexture;
  setImage: (img: HTMLImageElement | null) => void;
}

/** A poster (portrait) or banner (landscape) with an optional picture and a small "tap" cue. */
export function promoTexture(f: Fonts, o: { title: string; sub: string; bg: string; fg: string; accent: string; w: number; h: number; cue: string | null }): PromoTex {
  const { w, h } = o;
  const { c, g } = canvas(w, h);
  const texture = tex(c, { aniso: 8 });
  let img: HTMLImageElement | null = null;
  const portrait = h >= w;
  const cover = (x: number, y: number, bw: number, bh: number) => {
    if (!img || !img.naturalWidth) return;
    g.save();
    g.beginPath();
    g.rect(x, y, bw, bh);
    g.clip();
    const k = Math.max(bw / img.naturalWidth, bh / img.naturalHeight);
    g.drawImage(img, x + (bw - img.naturalWidth * k) / 2, y + (bh - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
    g.restore();
    g.strokeStyle = o.accent;
    g.lineWidth = 4;
    g.strokeRect(x, y, bw, bh);
  };
  const cue = (cx: number, cy: number, size: number) => {
    if (!o.cue) return;
    g.font = `600 ${size}px ${f.sans}`;
    const t = o.cue;
    const tw = g.measureText(t).width + size * 1.6;
    g.fillStyle = o.accent;
    rr(g, cx - tw / 2, cy - size * 0.95, tw, size * 1.9, size * 0.95);
    g.fill();
    g.fillStyle = mixHex(o.bg, '#000000', 0.45);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(t, cx, cy + 1);
  };
  const draw = () => {
    g.clearRect(0, 0, w, h);
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, o.bg);
    grd.addColorStop(1, mixHex(o.bg, '#000000', 0.38));
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    const m = Math.round(Math.min(w, h) * 0.045);
    g.strokeStyle = o.accent;
    g.lineWidth = Math.max(3, m * 0.28);
    g.strokeRect(m, m, w - m * 2, h - m * 2);
    g.lineWidth = 1.5;
    g.strokeRect(m * 1.7, m * 1.7, w - m * 3.4, h - m * 3.4);
    g.fillStyle = o.fg;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    if (portrait) {
      const hasImg = !!(img && img.naturalWidth);
      const imgH = hasImg ? Math.round(h * 0.42) : 0;
      if (hasImg) cover(m * 2.4, m * 2.4, w - m * 4.8, imgH);
      else {
        g.fillStyle = o.accent;
        g.beginPath();
        g.moveTo(w / 2, h * 0.14);
        g.lineTo(w / 2 + 22, h * 0.14 + 32);
        g.lineTo(w / 2, h * 0.14 + 64);
        g.lineTo(w / 2 - 22, h * 0.14 + 32);
        g.closePath();
        g.fill();
      }
      // headline, subline and the "See the pieces" tag share what is left: shrink the type until all three fit
      const cueY = h - m * 2.4 - 28;
      const top = hasImg ? m * 2.4 + imgH + 16 : h * 0.34;
      const bottom = o.cue ? cueY - 25 - 14 : h - m * 2.6;
      const subSize = hasImg ? 28 : 32;
      const subLead = subSize * 1.3;
      let size = hasImg ? 62 : 80;
      let lines: string[] = [];
      let subs: string[] = [];
      const fit = () => {
        g.font = `600 ${size}px ${f.display}`;
        lines = wrap(g, o.title, w - m * 5, hasImg ? 2 : 3);
        const wide = lines.some((l) => g.measureText(l).width > w - m * 5);
        g.font = `500 ${subSize}px ${f.sans}`;
        subs = o.sub ? wrap(g, o.sub, w - m * 5.5, 2) : [];
        return !wide && lines.length * size * 1.1 + (subs.length ? 12 + subs.length * subLead : 0) <= bottom - top;
      };
      while (size > 34 && !fit()) size -= 4;
      fit();
      const block = lines.length * size * 1.1 + (subs.length ? 12 + subs.length * subLead : 0);
      const y0 = top + Math.max(0, (bottom - top - block) / 2) + size * 0.86;
      g.fillStyle = o.fg;
      g.font = `600 ${size}px ${f.display}`;
      lines.forEach((ln, i) => g.fillText(ln, w / 2, y0 + i * size * 1.1));
      g.globalAlpha = 0.86;
      g.font = `500 ${subSize}px ${f.sans}`;
      subs.forEach((ln, i) => g.fillText(ln, w / 2, y0 + (lines.length - 1) * size * 1.1 + 12 + subSize + i * subLead));
      g.globalAlpha = 1;
      cue(w / 2, cueY, 26);
    } else {
      const hasImg = !!(img && img.naturalWidth);
      const textW = hasImg ? w * 0.6 : w;
      const cx = hasImg ? m * 2.4 + (textW - m * 2.4) / 2 : w / 2;
      if (hasImg) cover(w * 0.64, m * 2.4, w * 0.36 - m * 2.4, h - m * 4.8);
      g.fillStyle = o.fg;
      let size = Math.round(h * 0.27);
      g.font = `600 ${size}px ${f.display}`;
      while (g.measureText(o.title).width > textW - m * 5 && size > 30) {
        size -= 4;
        g.font = `600 ${size}px ${f.display}`;
      }
      g.fillText(o.title, cx, h * 0.4);
      g.globalAlpha = 0.86;
      g.font = `500 ${Math.round(h * 0.125)}px ${f.sans}`;
      const sub = wrap(g, o.sub, textW - m * 5, 1)[0] ?? '';
      g.fillText(sub, cx, h * 0.62);
      g.globalAlpha = 1;
      cue(cx, h - m * 3.6, Math.round(h * 0.075));
    }
    texture.needsUpdate = true;
  };
  draw();
  return {
    texture,
    setImage(im) {
      img = im;
      draw();
    },
  };
}

/** Thin bright outline for the piece under the finger or pointer. */
export function outlineTexture() {
  const w = 160;
  const h = 190;
  const { c, g } = canvas(w, h);
  g.shadowColor = '#ff6b93';
  g.shadowBlur = 12;
  g.strokeStyle = '#ffffff';
  g.lineWidth = 6;
  rr(g, 14, 14, w - 28, h - 28, 10);
  g.stroke();
  g.stroke();
  return tex(c, { aniso: 1 });
}

/** A soft glowing ring, for the spot the shopper tapped on the floor. */
export function ringTexture() {
  const n = 128;
  const { c, g } = canvas(n, n);
  const grd = g.createRadialGradient(n / 2, n / 2, n * 0.18, n / 2, n / 2, n * 0.5);
  grd.addColorStop(0, 'rgba(255,214,226,0)');
  grd.addColorStop(0.45, 'rgba(255,214,226,0.95)');
  grd.addColorStop(0.62, 'rgba(255,170,196,0.55)');
  grd.addColorStop(1, 'rgba(255,170,196,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, n, n);
  g.fillStyle = 'rgba(255,236,242,0.9)';
  g.beginPath();
  g.arc(n / 2, n / 2, n * 0.045, 0, Math.PI * 2);
  g.fill();
  return tex(c, { aniso: 1 });
}

/** A wall mirror: pale silver glass with two soft streaks of light. */
export function mirrorTexture() {
  const w = 128;
  const h = 240;
  const { c, g } = canvas(w, h);
  const grd = g.createLinearGradient(0, 0, w, h);
  grd.addColorStop(0, '#f3f6fd');
  grd.addColorStop(0.55, '#d3dbef');
  grd.addColorStop(1, '#b9c4e0');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  const streak = (x: number, wd: number, a: number) => {
    g.save();
    g.translate(x, 0);
    g.rotate(0.38);
    const sg = g.createLinearGradient(-wd, 0, wd, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, `rgba(255,255,255,${a})`);
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sg;
    g.fillRect(-wd, -40, wd * 2, h + 120);
    g.restore();
  };
  streak(34, 16, 0.75);
  streak(78, 7, 0.55);
  return tex(c, { aniso: 2 });
}

/* ───────────────────────────── more surfaces ───────────────────────────── */

export function floorTexture(kind: 'tile' | 'wood' | 'stone', a: string, b: string, repeat: [number, number]) {
  const s = 512;
  const { c, g } = canvas(s, s);
  if (kind === 'wood') {
    g.fillStyle = a;
    g.fillRect(0, 0, s, s);
    const planks = 8;
    for (let i = 0; i < planks; i++) {
      g.fillStyle = i % 2 ? a : b;
      g.globalAlpha = 0.55 + ((i * 37) % 10) / 40;
      g.fillRect(0, (i * s) / planks, s, s / planks);
      g.globalAlpha = 0.2;
      g.fillStyle = '#000';
      g.fillRect(0, (i * s) / planks, s, 2);
      for (let j = 0; j < 3; j++) g.fillRect((((i * 131 + j * 197) % 480) + 12) | 0, (i * s) / planks, 2, s / planks);
    }
    g.globalAlpha = 1;
  } else {
    const n = 2;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        g.fillStyle = (i + j) % 2 ? b : a;
        g.fillRect((i * s) / n, (j * s) / n, s / n, s / n);
      }
    if (kind === 'stone') {
      g.globalAlpha = 0.07;
      g.strokeStyle = '#000';
      for (let i = 0; i < 22; i++) {
        g.beginPath();
        const x = (i * 97) % s;
        const y = (i * 61) % s;
        g.moveTo(x, y);
        g.bezierCurveTo(x + 60, y + 30, x + 40, y + 110, x + 130, y + 140);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.fillRect(0, 0, s, 3);
    g.fillRect(0, 0, 3, s);
    g.fillRect(0, s / 2 - 1, s, 3);
    g.fillRect(s / 2 - 1, 0, 3, s);
  }
  return tex(c, { repeat, aniso: 8 });
}

export function carpetTexture(base: string, trim: string, lengthRepeat: number) {
  const w = 128;
  const h = 256;
  const { c, g } = canvas(w, h);
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = trim;
  g.lineWidth = 5;
  g.strokeRect(8, 0, w - 16, h);
  g.lineWidth = 2;
  g.strokeRect(18, -2, w - 36, h + 4);
  g.fillStyle = trim;
  g.globalAlpha = 0.5;
  for (let i = 0; i < 2; i++) {
    g.beginPath();
    g.moveTo(w / 2, h * (0.25 + i * 0.5) - 18);
    g.lineTo(w / 2 + 12, h * (0.25 + i * 0.5));
    g.lineTo(w / 2, h * (0.25 + i * 0.5) + 18);
    g.lineTo(w / 2 - 12, h * (0.25 + i * 0.5));
    g.closePath();
    g.fill();
  }
  const t = tex(c, { aniso: 8 });
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, lengthRepeat);
  return t;
}

/** Soft round glow: contact shadows, light pools and the beacon. */
export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const s = 128;
  const { c, g } = canvas(s, s);
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, inner);
  grd.addColorStop(1, outer);
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  return tex(c, { aniso: 1 });
}

/** A shaft of light: bright at the top, gone at the bottom. */
export function shaftTexture() {
  const { c, g } = canvas(64, 256);
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, 'rgba(255,236,190,0.95)');
  grd.addColorStop(1, 'rgba(255,236,190,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 256);
  return tex(c, { aniso: 1 });
}

export function skyTexture() {
  const { c, g } = canvas(8, 256);
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#0e0b09');
  grd.addColorStop(0.6, '#2a1f15');
  grd.addColorStop(1, '#a9783b');
  g.fillStyle = grd;
  g.fillRect(0, 0, 8, 256);
  return tex(c, { aniso: 1 });
}

/** A round inlay for the lobby floor: brass rings and a dark star on pale stone, transparent outside. */
export function medallionTexture() {
  const S = 1024;
  const { c, g } = canvas(S, S);
  const m = S / 2;
  g.clearRect(0, 0, S, S);
  const brass = '#c9a14a';
  const brassHi = '#f1dc9c';
  const dark = '#2b221b';
  const disc = (r: number, fill: string | CanvasGradient) => {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(m, m, r, 0, Math.PI * 2);
    g.fill();
  };
  const ring = (r: number, w: number, stroke: string) => {
    g.strokeStyle = stroke;
    g.lineWidth = w;
    g.beginPath();
    g.arc(m, m, r, 0, Math.PI * 2);
    g.stroke();
  };
  const stone = g.createRadialGradient(m, m, 40, m, m, 500);
  stone.addColorStop(0, '#f6efe1');
  stone.addColorStop(0.75, '#eadfca');
  stone.addColorStop(1, '#d8c8a8');
  disc(504, brass);
  disc(496, stone);
  ring(452, 40, dark);
  ring(481, 5, brass);
  ring(423, 5, brass);
  // twelve-point star
  const star12 = (r1: number, r2: number, fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? r1 : r2;
      g.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
  };
  star12(400, 210, dark);
  star12(372, 205, '#efe3cb');
  star12(300, 160, dark);
  disc(150, '#efe3cb');
  ring(150, 6, brass);
  disc(96, dark);
  ring(96, 6, brassHi);
  disc(40, brass);
  return tex(c, { aniso: 8 });
}

/** The underside of a dome: pale gores, gilded ribs and rings, a rosette in the middle. u and v span the dome's diameter. */
export function domeTexture(base: string, shade: string, gold: string, size = 512) {
  const { c, g } = canvas(size, size);
  const m = size / 2;
  const k = size / 1024;
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  const N = 16;
  g.fillStyle = shade;
  for (let i = 0; i < N; i += 2) {
    g.beginPath();
    g.moveTo(m, m);
    g.arc(m, m, m * 1.5, (i / N) * Math.PI * 2, ((i + 1) / N) * Math.PI * 2);
    g.closePath();
    g.fill();
  }
  const vig = g.createRadialGradient(m, m, 0, m, m, m);
  vig.addColorStop(0, 'rgba(255,246,226,0.4)');
  vig.addColorStop(0.55, 'rgba(255,246,226,0)');
  vig.addColorStop(1, 'rgba(70,50,30,0.22)');
  g.fillStyle = vig;
  g.fillRect(0, 0, size, size);
  g.strokeStyle = gold;
  g.lineCap = 'round';
  g.lineWidth = Math.max(2, 7 * k);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    g.beginPath();
    g.moveTo(m + Math.cos(a) * m * 0.16, m + Math.sin(a) * m * 0.16);
    g.lineTo(m + Math.cos(a) * m * 0.97, m + Math.sin(a) * m * 0.97);
    g.stroke();
  }
  for (const [r, w] of [[0.96, 12], [0.66, 5], [0.38, 4]] as const) {
    g.lineWidth = Math.max(1.5, w * k);
    g.beginPath();
    g.arc(m, m, m * r, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = gold;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.ellipse(m + Math.cos(a) * m * 0.12, m + Math.sin(a) * m * 0.12, m * 0.07, m * 0.028, a, 0, Math.PI * 2);
    g.fill();
  }
  g.beginPath();
  g.arc(m, m, m * 0.045, 0, Math.PI * 2);
  g.fill();
  return tex(c, { aniso: 4 });
}
