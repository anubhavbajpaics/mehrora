'use client';

import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Button } from '@/components/ui/Button';
import { SectionHead } from '@/components/ui/SectionHead';
import { ProductCard } from '@/components/product/ProductCard';
import { ProductRail } from '@/components/product/ProductRail';
import { bestsellers, productBySlug } from '@/data/model';
import { useCatalog } from '@/store/catalog';
import type { Product } from '@/data/types';
import { plural } from '@/lib/format';
import { useHydrated, useUI, useWishlist } from '@/store';

export function WishlistPage() {
  const ready = useHydrated();
  const ids = useWishlist((s) => s.ids);
  const clear = useWishlist((s) => s.clear);
  const toast = useUI((s) => s.toast);
  const { products } = useCatalog();
  const items = ids.map((id) => productBySlug(products, id)).filter((p): p is Product => Boolean(p));

  if (!ready) return <div className="container-x min-h-[60vh] pt-12" aria-busy="true" />;

  return (
    <div className="container-x pb-24 pt-6 md:pt-8">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Wishlist' }]} />
      <div className="mt-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="display-m">Your wishlist</h1>
          {items.length ? <p className="mt-3 text-muted">{plural(items.length, 'piece')} saved on this device.</p> : null}
        </div>
        {items.length ? (
          <button
            type="button"
            className="link-u pb-1 text-[0.9375rem]"
            onClick={() => {
              const prev = [...ids];
              clear();
              toast('Wishlist cleared', { label: 'Undo', onClick: () => prev.reverse().forEach((id) => useWishlist.getState().toggle(id)) });
            }}
          >
            Clear all
          </button>
        ) : null}
      </div>

      {items.length ? (
        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4">
          {items.map((p, i) => (
            <li key={p.id}>
              <ProductCard product={p} priority={i < 4} />
            </li>
          ))}
        </ul>
      ) : (
        <>
          <div className="mx-auto mt-14 max-w-xl text-center">
            <p className="display-m text-[2rem]">Nothing saved yet</p>
            <p className="lead mx-auto mt-4">Tap the heart on any piece to keep it here. It is the easiest way to show someone what you would like.</p>
            <Button href="/shop" size="lg" className="mt-8">
              Browse jewellery
            </Button>
          </div>
          <section className="mt-24">
            <SectionHead title="Our most-worn pieces" />
            <ProductRail className="mt-10" products={bestsellers(products)} label="Bestsellers" />
          </section>
        </>
      )}
    </div>
  );
}
