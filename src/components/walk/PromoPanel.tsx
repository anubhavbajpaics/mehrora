'use client';

import Link from 'next/link';
import { useState } from 'react';
import { IconArrowUpRight, IconClose } from '@/components/ui/Icon';
import { roomThemes } from '@/data/meta';
import { locationLabel } from '@/data/model';
import type { CatalogState, Product, PromoTheme } from '@/data/types';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { Photo } from './Photo';
import { panelShell } from './WalkHud';

type Shop = Pick<CatalogState, 'rooms' | 'shelves' | 'products'>;

/** What the panel shows: a titled group of pieces. A poster, a collection or a shelf name can all open one. */
export interface PanelList {
  title: string;
  blurb: string;
  theme: PromoTheme;
  products: Product[];
  /** a page in the normal shop that lists the same pieces */
  href?: string;
  hrefLabel?: string;
  /** where the panel was opened from, shown small above the title */
  from?: string;
}

const PAGE = 8;

export const themeColor = (t: PromoTheme) => (t === 'night' ? '#B3123C' : roomThemes[t].accent);

/** Opens when a shopper taps a poster, banner or shelf name that points at a group of pieces. Mount with key={title}. */
export function PromoPanel({ list, shop, onClose, onWalkProduct, onOpenProduct }: { list: PanelList; shop: Shop; onClose: () => void; onWalkProduct: (id: string) => void; onOpenProduct: (p: Product) => void }) {
  const [shown, setShown] = useState(PAGE);
  const rows = list.products.slice(0, shown);
  const inStock = list.products.filter((p) => p.stock > 0).length;

  return (
    <aside className={panelShell} aria-label={`${list.title}, pieces`}>
      <div className="relative shrink-0 px-5 pb-4 pt-4 text-pearl" style={{ background: `linear-gradient(135deg, ${themeColor(list.theme)}, #1A1646 150%)` }}>
        <div className="flex items-start justify-between gap-3">
          <p className="pt-1.5 text-[0.9375rem] text-pearl/80">{list.from ?? 'In the shop'}</p>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 p-2 text-pearl/80 hover:text-white">
            <IconClose size={20} />
          </button>
        </div>
        <h2 className="font-display mt-1 text-[1.75rem] leading-[1.1]">{list.title}</h2>
        {list.blurb ? <p className="mt-1.5 text-[0.9375rem] text-pearl/85">{list.blurb}</p> : null}
        <p className="tnum mt-2 text-sm text-pearl/80">
          {list.products.length === 0 ? 'Nothing here yet' : `${list.products.length} ${list.products.length === 1 ? 'piece' : 'pieces'}, ${inStock} in stock`}
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {rows.length ? (
          <ul className="grid gap-2">
            {rows.map((p) => {
              const out = p.stock <= 0;
              return (
                <li key={p.id} className={cn('flex gap-3 border border-mist bg-white p-2.5', out && 'opacity-75')}>
                  <button type="button" onClick={() => onOpenProduct(p)} className="relative h-[4.75rem] w-[3.75rem] shrink-0 overflow-hidden bg-veil" aria-label={`Look at ${p.name}`}>
                    <Photo product={p} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="font-display truncate text-base leading-tight">{p.name}</p>
                    <p className="tnum mt-0.5 truncate text-sm text-dusk">
                      {out ? 'Sold out' : formatPrice(p.price)} <span aria-hidden="true">·</span> {locationLabel(shop, p)}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
                      {p.shelfId ? (
                        <button type="button" onClick={() => onWalkProduct(p.id)} className="link-u text-ruby">
                          Take me there
                        </button>
                      ) : null}
                      <button type="button" onClick={() => onOpenProduct(p)} className="link-u">
                        {p.shelfId ? 'Details' : 'Details, in stockroom'}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="py-6 text-center text-[0.9375rem] text-dusk">No pieces here right now. Ask Meera, or look around the other rooms.</p>
        )}
        {list.products.length > shown ? (
          <button type="button" onClick={() => setShown((n) => n + PAGE)} className="chip mt-3 w-full justify-center">
            Show {Math.min(PAGE, list.products.length - shown)} more
          </button>
        ) : null}
      </div>

      {list.href ? (
        <div className="border-t border-mist bg-pearl p-4">
          <Link href={list.href} className="link-u inline-flex items-center gap-1.5 text-[0.9375rem] font-medium">
            {list.hrefLabel ?? 'See them all in the shop list'}
            <IconArrowUpRight size={16} />
          </Link>
        </div>
      ) : null}
    </aside>
  );
}
