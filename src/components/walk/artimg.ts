import { createElement, type ReactElement } from 'react';
import { ProductArtFor } from '@/components/art/ProductArt';
import type { Product } from '@/data/types';

/**
 * The picture that goes in a product's window on the shelf.
 * Real photo (the admin's upload) when there is one, otherwise the drawn art for that piece.
 */
export interface ProductPicture {
  img: HTMLImageElement;
  /** drawn art is fitted whole; photos fill the window */
  kind: 'photo' | 'art';
}

const cache = new Map<string, Promise<ProductPicture | null>>();

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * The drawn art leans on two things that live outside each <svg>: the shared gradients and gem shapes
 * (components/art/GemSprite, rendered once in the layout) and the gem palette in globals.css.
 * An SVG used as an image sees neither, so both are copied into every standalone drawing.
 * Keep ART_CSS in step with the ".gf", ".gt0-4" and ".gem-*" rules in globals.css.
 */
const ART_CSS =
  '.gf{stroke:var(--edge,rgb(26 22 70/.22));stroke-width:.5px;stroke-linejoin:round;vector-effect:non-scaling-stroke}' +
  '.gt0{fill:var(--t0)}.gt1{fill:var(--t1)}.gt2{fill:var(--t2)}.gt3{fill:var(--t3)}.gt4{fill:var(--t4)}' +
  '.gem-diamond{--t0:#fff;--t1:#f0f3fb;--t2:#d8dff1;--t3:#b6c2e1;--t4:#93a3d0;--edge:rgb(88 100 156/.38)}' +
  '.gem-ruby{--t0:#ffc2cf;--t1:#f56a87;--t2:#d82b52;--t3:#a3123a;--t4:#6a0725;--edge:rgb(80 6 30/.45)}' +
  '.gem-emerald{--t0:#c9f6dc;--t1:#62d49e;--t2:#1fa56f;--t3:#0d7650;--t4:#06452f;--edge:rgb(4 50 33/.45)}' +
  '.gem-sapphire{--t0:#cddbff;--t1:#7690f4;--t2:#3a58cf;--t3:#22399c;--t4:#11205f;--edge:rgb(10 20 80/.5)}' +
  '.gem-none{--t0:transparent;--t1:transparent;--t2:transparent;--t3:transparent;--t4:transparent}';

type Shared = { render: (el: ReactElement) => string; defs: string };
let shared: Promise<Shared> | null = null;
function artShared() {
  shared ??= (async () => {
    const [{ renderToStaticMarkup }, { GemSprite }] = await Promise.all([import('react-dom/server'), import('@/components/art/GemSprite')]);
    const sprite = renderToStaticMarkup(createElement(GemSprite)).match(/<defs>[\s\S]*<\/defs>/);
    return { render: renderToStaticMarkup, defs: `${sprite ? sprite[0] : ''}<style>${ART_CSS}</style>` };
  })();
  return shared;
}

async function drawnArt(p: Product): Promise<HTMLImageElement | null> {
  try {
    const { render, defs } = await artShared();
    const markup = render(createElement(ProductArtFor, { product: p }));
    const svg = markup.replace(/^<svg([^>]*)>/, (_m, attrs: string) => `<svg xmlns="http://www.w3.org/2000/svg"${/\swidth=/.test(attrs) ? '' : ' width="400" height="500"'}${attrs}>${defs}`);
    return await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  } catch {
    return null;
  }
}

export function loadProductPicture(p: Product): Promise<ProductPicture | null> {
  const key = p.image ? `${p.id}:photo:${p.image.length}:${p.image.slice(-24)}` : `${p.id}:art:${p.kind}:${p.metals[0]}:${p.stones[0]}:${p.shape ?? ''}`;
  let hit = cache.get(key);
  if (!hit) {
    hit = (async () => {
      if (p.image) {
        const img = await loadImage(p.image);
        if (img) return { img, kind: 'photo' as const };
      }
      const art = await drawnArt(p);
      return art ? { img: art, kind: 'art' as const } : null;
    })();
    cache.set(key, hit);
    if (cache.size > 400) cache.delete(cache.keys().next().value as string);
  }
  return hit;
}
