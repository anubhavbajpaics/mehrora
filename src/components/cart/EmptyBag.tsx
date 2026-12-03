'use client';

import Link from 'next/link';
import { ProductArtFor } from '@/components/art/ProductArt';
import { Button } from '@/components/ui/Button';
import { IconArch } from '@/components/ui/Icon';
import { Price } from '@/components/ui/Price';
import { stoneMeta } from '@/data/meta';
import { bestsellers } from '@/data/model';
import { useCatalog } from '@/store/catalog';

/** Shown when the bag has nothing in it. `onNavigate` lets the drawer close itself when a link is followed. */
export function EmptyBag({ onNavigate }: { onNavigate?: () => void }) {
  const { products } = useCatalog();
  const picks = bestsellers(products).filter((p) => p.stock > 0).slice(0, 3);
  return (
    <div className="flex flex-1 flex-col overflow-y-auto px-6 py-10 md:px-8">
      <div className="text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-gold text-gold-deep">
          <IconArch size={30} />
        </span>
        <h2 className="display-m mt-6 text-[2rem]">Your bag is empty</h2>
        <p className="mx-auto mt-3 max-w-[32ch] text-muted">Pieces you pick up in the shop wait here. Start with the ones people buy most.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button href="/walk" variant="gold" onClick={onNavigate}>
            Go to shop
          </Button>
          <Button href="/shop?sort=bestselling" variant="tonal" onClick={onNavigate}>
            Shop bestsellers
          </Button>
        </div>
      </div>
      <ul className="mt-12 divide-y divide-line border-y border-line">
        {picks.map((p) => (
          <li key={p.id}>
            <Link href={`/product/${p.slug}`} onClick={onNavigate} className="group flex items-center gap-4 py-3">
              <span className={`niche pool relative block aspect-[4/5] w-14 shrink-0 ${stoneMeta[p.stones[0]].pool}`}>
                <ProductArtFor product={p} />
              </span>
              <span className="min-w-0 flex-1 text-[0.975rem] font-semibold leading-snug group-hover:underline decoration-1 underline-offset-4">{p.name}</span>
              <Price value={p.price} showOff={false} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
