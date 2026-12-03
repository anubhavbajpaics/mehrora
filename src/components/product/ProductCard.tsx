'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Metal, Product, Stone } from '@/data/types';
import { compareAtFor, discountPct, materialLine, priceFor } from '@/data/model';
import { metalMeta, stoneMeta } from '@/data/meta';
import { ProductArtFor } from '@/components/art/ProductArt';
import { Price } from '@/components/ui/Price';
import { MetalSwatch } from '@/components/ui/Swatch';
import { IconHeart, IconPlus } from '@/components/ui/Icon';
import { addToBag, useHydrated, useUI, useWishlist } from '@/store';
import { cn } from '@/lib/cn';

/**
 * The one product tile used everywhere (home, shop, collections, wishlist, related).
 *
 *  - The piece stands in an arch niche lit in the colour of its stone.
 *  - On a mouse the niche turns to black velvet and a quick-add pill slides up.
 *  - Finish dots redraw the piece in that finish; the link carries ?metal=.
 *  - The whole card is one link (stretched); heart, dots and quick add sit above it.
 */
export function ProductCard({
  product,
  priority = false,
  className,
  stone,
  metal: metalProp,
  showSwatches = true,
}: {
  product: Product;
  priority?: boolean;
  className?: string;
  /** force a colour (e.g. when filtering by colour). Defaults to the piece's first colour. */
  stone?: Stone;
  metal?: Metal;
  showSwatches?: boolean;
}) {
  const initialStone = stone && product.stones.includes(stone) ? stone : product.stones[0];
  const [metal, setMetal] = useState<Metal>(metalProp && product.metals.includes(metalProp) ? metalProp : product.metals[0]);
  const [warmed, setWarmed] = useState(false); // mount the velvet layer on first hover only
  const saved = useWishlist((s) => s.ids.includes(product.id));
  const ready = useHydrated();
  const wishToggle = useWishlist((s) => s.toggle);
  const toast = useUI((s) => s.toast);

  const price = priceFor(product, metal, initialStone);
  const was = compareAtFor(product, metal, initialStone);
  const off = discountPct(product);
  const query = new URLSearchParams();
  if (metal !== product.metals[0]) query.set('metal', metal);
  if (initialStone !== product.stones[0]) query.set('stone', initialStone);
  const href = `/product/${product.slug}${query.size ? `?${query}` : ''}`;

  const badge =
    product.stock <= 0
      ? { text: 'Sold out', cls: 'hang-light' }
      : product.stock <= 3
        ? { text: `Only ${product.stock} left`, cls: 'hang-ruby' }
        : off >= 10
          ? { text: `${off}% off`, cls: 'hang-gold' }
          : product.tags.includes('new')
            ? { text: 'New', cls: '' }
            : product.tags.includes('exclusive')
              ? { text: 'Exclusive', cls: '' }
              : product.tags.includes('bestseller')
                ? { text: 'Bestseller', cls: '' }
                : null;

  function onHeart() {
    const nowSaved = wishToggle(product.id);
    toast(nowSaved ? `${product.name} saved` : `${product.name} removed from your wishlist`, nowSaved ? { label: 'View wishlist', href: '/wishlist' } : undefined);
  }

  const needsOption = Boolean(product.sizeKind);
  const soldOut = product.stock <= 0;

  return (
    <article className={cn('group relative', className)} onPointerEnter={() => setWarmed(true)} onFocus={() => setWarmed(true)}>
      <div className="relative">
        <div className={cn('niche pool relative aspect-[4/5]', stoneMeta[initialStone].pool)}>
          {product.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.image} alt={product.name} className="absolute inset-0 h-full w-full object-cover" loading={priority ? 'eager' : 'lazy'} />
          ) : (
            <ProductArtFor product={product} metal={metal} stone={initialStone} />
          )}
          {warmed && !product.image ? (
            <div className="pool pool-night absolute inset-0 opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100 group-focus-within:opacity-100">
              <ProductArtFor product={product} metal={metal} stone={initialStone} view="night" />
            </div>
          ) : null}
          {soldOut ? <div className="absolute inset-0 bg-pearl/55" /> : null}
        </div>

        {badge ? <span className={cn('hang absolute bottom-3 left-3 transition-opacity duration-200 md:group-hover:opacity-0', badge.cls)}>{badge.text}</span> : null}

        {/* quick add: mouse only */}
        <div className="pointer-events-none absolute bottom-3 left-3 right-14 z-30 hidden translate-y-2 opacity-0 transition duration-300 ease-out md:block md:group-hover:pointer-events-auto md:group-hover:translate-y-0 md:group-hover:opacity-100 md:group-focus-within:pointer-events-auto md:group-focus-within:translate-y-0 md:group-focus-within:opacity-100">
          {soldOut || needsOption ? (
            <Link href={href} className="btn btn-light btn-sm btn-block" tabIndex={-1} aria-hidden="true">
              {soldOut ? 'Sold out' : 'Choose size'}
            </Link>
          ) : (
            <button type="button" className="btn btn-light btn-sm btn-block" onClick={() => addToBag({ id: product.id, metal, stone: initialStone }, { openDrawer: false })}>
              <IconPlus size={16} />
              Add to bag
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onHeart}
          aria-pressed={ready ? saved : false}
          aria-label={`${saved ? 'Remove' : 'Save'} ${product.name} ${saved ? 'from' : 'to'} wishlist`}
          className="absolute bottom-2.5 right-2.5 z-30 grid h-10 w-10 place-items-center rounded-full bg-pearl/90 text-night shadow-sm backdrop-blur-sm transition-transform duration-200 hover:scale-110 active:scale-95"
        >
          <IconHeart size={19} filled={ready && saved} className={cn('transition-colors', ready && saved && 'text-ruby')} />
        </button>
      </div>

      <div className="mt-3.5 min-w-0">
        <h3 className="text-[0.975rem] font-semibold leading-snug md:text-[1.0125rem]">
          <Link href={href} className="after:absolute after:inset-0 after:z-10 after:content-['']">
            {product.name}
          </Link>
        </h3>
        <p className="micro mt-0.5 truncate">{materialLine(product, metal, initialStone)}</p>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-3">
        <Price value={price} compareAt={was} />
        {showSwatches && product.metals.length > 1 ? (
          <div className="relative z-20 flex items-center gap-0.5" role="group" aria-label={`Finish options for ${product.name}`}>
            {product.metals.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMetal(m)}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setMetal(m)}
                aria-pressed={m === metal}
                aria-label={`Show in ${metalMeta[m].name.toLowerCase()}`}
                className="grid h-7 w-7 place-items-center rounded-full"
              >
                <span className={cn('grid place-items-center rounded-full p-[2px] transition', m === metal ? 'ring-1 ring-night' : 'opacity-80')}>
                  <MetalSwatch metal={m} size={14} />
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  );
}
