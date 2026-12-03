'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { IconArrowUpRight, IconBag, IconCheck, IconClose, IconHeart } from '@/components/ui/Icon';
import { Price } from '@/components/ui/Price';
import { MetalSwatch, StoneDot } from '@/components/ui/Swatch';
import { kindLabel, metalMeta, sizeOptions, stoneMeta } from '@/data/meta';
import { compareAtFor, discountPct, locationLabel, materialLine, priceFor, relatedProducts } from '@/data/model';
import type { CatalogState, Metal, Product, Stone } from '@/data/types';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { addToBag, useHydrated, useWishlist } from '@/store';
import { Photo } from './Photo';
import { panelShell } from './WalkHud';

type Shop = Pick<CatalogState, 'rooms' | 'shelves' | 'products'>;

/** Everything about the piece the shopper is holding, and the way to buy it. Mount with key={product.id}. */
export function ItemPanel({ product, shop, onClose, onGoto }: { product: Product; shop: Shop; onClose: () => void; onGoto: (id: string) => void }) {
  const [metal, setMetal] = useState<Metal>(product.metals[0] ?? 'yellow');
  const [stone, setStone] = useState<Stone>(product.stones[0] ?? 'none');
  const [size, setSize] = useState('');
  const [sizeError, setSizeError] = useState(false);
  const [added, setAdded] = useState(false);
  const ready = useHydrated();
  const saved = useWishlist((s) => s.ids.includes(product.id));
  const toggle = useWishlist((s) => s.toggle);
  const soldOut = product.stock <= 0;
  const sizes = product.sizeKind ? sizeOptions[product.sizeKind] : null;
  const price = priceFor(product);
  const mrp = compareAtFor(product);
  const pct = discountPct(product);
  const inShop = !!product.shelfId;
  const near = relatedProducts(shop.products, product, 6).filter((p) => p.shelfId).slice(0, 3);

  useEffect(() => {
    if (!added) return;
    const t = window.setTimeout(() => setAdded(false), 2000);
    return () => window.clearTimeout(t);
  }, [added]);

  function add() {
    if (soldOut) return;
    if (sizes && !size) {
      setSizeError(true);
      return;
    }
    addToBag({ id: product.id, metal, stone, size: size || undefined }, { openDrawer: false });
    setAdded(true);
  }

  return (
    <aside className={panelShell} aria-label={`${product.name}, details`}>
      <div className="flex items-start justify-between gap-3 px-5 pt-4">
        <p className="pt-1.5 text-[0.9375rem] text-dusk">{inShop ? locationLabel(shop, product) : 'Kept in the stockroom'}</p>
        <button type="button" onClick={onClose} aria-label="Put it back" className="-mr-2 p-2 text-dusk hover:text-night">
          <IconClose size={20} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
        <div className="flex gap-4 max-md:items-start md:flex-col">
          <div className="relative aspect-[4/5] w-32 shrink-0 overflow-hidden rounded-2xl bg-veil md:aspect-[5/4] md:w-full">
            <Photo product={product} />
            {pct > 0 ? <span className="absolute left-3 top-3 rounded-full bg-night px-2.5 py-1 text-sm font-semibold text-gold-hi">{pct}% off</span> : null}
            {soldOut ? <span className="absolute inset-x-0 bottom-0 bg-night/80 py-1.5 text-center text-sm font-medium text-pearl">Sold out</span> : null}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[1.75rem] leading-[1.15]">{product.name}</h2>
            <p className="mt-1.5 text-[0.9375rem] text-dusk">
              {kindLabel[product.kind]}. {materialLine(product, metal, stone)}
            </p>

            <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <Price value={price} compareAt={mrp} size="xl" />
            </div>
            <p className={cn('mt-1 text-[0.9375rem] font-medium', soldOut ? 'text-dusk' : product.stock <= 3 ? 'text-ruby' : 'text-[#1d6b4a]')}>{soldOut ? 'Sold out right now' : product.stock <= 3 ? `Only ${product.stock} left` : 'In stock'}</p>
          </div>
        </div>

        <p className="mt-4 text-[0.9375rem] leading-relaxed">{product.short}</p>

        {product.metals.length > 1 ? (
          <fieldset className="mt-5">
            <legend className="text-[0.9375rem] font-medium">
              Finish <span className="font-normal text-dusk">{metalMeta[metal].name}</span>
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {product.metals.map((m) => (
                <button key={m} type="button" className="chip" aria-pressed={m === metal} onClick={() => setMetal(m)}>
                  <MetalSwatch metal={m} size={16} />
                  {metalMeta[m].short}
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}

        {product.stones.length > 1 ? (
          <fieldset className="mt-4">
            <legend className="text-[0.9375rem] font-medium">
              Stones <span className="font-normal text-dusk">{stoneMeta[stone].name}</span>
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {product.stones.map((s) => (
                <button key={s} type="button" className="chip" aria-pressed={s === stone} onClick={() => setStone(s)}>
                  <StoneDot stone={s} size={14} />
                  {stoneMeta[s].name}
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}

        {sizes ? (
          <fieldset className="mt-4">
            <legend className="text-[0.9375rem] font-medium">
              {sizes.label} <span className="font-normal text-dusk">{sizes.unit}</span>
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {sizes.options.map((o) => (
                <button
                  key={o}
                  type="button"
                  className="chip tnum"
                  aria-pressed={o === size}
                  onClick={() => {
                    setSize(o);
                    setSizeError(false);
                  }}
                >
                  {o}
                </button>
              ))}
            </div>
            {sizeError ? (
              <p className="mt-2 text-sm font-medium text-ruby" role="alert">
                Choose a size to add it to your bag.
              </p>
            ) : (
              <p className="mt-2 text-sm text-dusk">{sizes.helper}</p>
            )}
          </fieldset>
        ) : null}

        <Link href={`/product/${product.slug}`} className="link-u mt-5 inline-flex items-center gap-1.5 text-[0.9375rem]">
          Full details and reviews
          <IconArrowUpRight size={16} />
        </Link>

        {near.length ? (
          <div className="mt-5 border-t border-mist pt-4">
            <h3 className="font-display text-lg">Goes well with</h3>
            <ul className="mt-2 grid gap-1">
              {near.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => onGoto(p.id)} className="flex w-full items-baseline justify-between gap-3 px-2.5 py-2 text-left text-[0.9375rem] transition-colors hover:bg-veil">
                    <span className="min-w-0 truncate">{p.name}</span>
                    <span className="tnum shrink-0 text-dusk">{formatPrice(p.price)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <div className="border-t border-mist bg-pearl p-4">
        <div className="flex gap-2">
          <Button block onClick={add} disabled={soldOut} aria-live="polite">
            {added ? <IconCheck size={18} /> : <IconBag size={18} />}
            {soldOut ? 'Sold out' : added ? 'Added to your bag' : 'Add to bag'}
          </Button>
          <Button variant="tonal" onClick={() => toggle(product.id)} aria-pressed={ready && saved} aria-label={ready && saved ? 'Remove from wishlist' : 'Save to wishlist'}>
            <IconHeart size={20} filled={ready && saved} className={cn(ready && saved && 'text-ruby')} />
          </Button>
        </div>
      </div>
    </aside>
  );
}
