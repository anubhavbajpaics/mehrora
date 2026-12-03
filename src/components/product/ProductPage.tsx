'use client';

import { Suspense, useMemo } from 'react';
import { Button } from '@/components/ui/Button';
import { SectionHead } from '@/components/ui/SectionHead';
import { locationLabel, productBySlug, relatedProducts } from '@/data/model';
import { useRecent } from '@/store';
import { useCatalog } from '@/store/catalog';
import { ProductDetails } from './ProductDetails';
import { ProductRail } from './ProductRail';
import { ProductReviews } from './ProductReviews';
import { ProductFromUrl, ProductView } from './ProductView';

/**
 * The server only renders this for slugs that exist (see app/product/[slug]/page.tsx). It reads the product from the
 * live catalogue, so edits made in the admin show up here straight away.
 */
export function ProductPage({ slug }: { slug: string }) {
  const catalog = useCatalog();
  const product = productBySlug(catalog.products, slug);
  const recentIds = useRecent((r) => r.ids);
  const recent = useMemo(
    () => recentIds.filter((id) => id !== product?.id).map((id) => catalog.products.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => Boolean(p)).slice(0, 8),
    [recentIds, catalog.products, product?.id],
  );

  if (!product) {
    return (
      <div className="container-x pb-24 pt-16 text-center">
        <h1 className="display-m">We could not find that piece</h1>
        <p className="lead mx-auto mt-4">It may have been removed from the shop, or the link is wrong.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button href="/shop">Browse all pieces</Button>
          <Button href="/walk" variant="gold">
            Go to shop
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <Suspense key={product.id} fallback={<ProductView product={product} />}>
        <ProductFromUrl product={product} />
      </Suspense>
      <section className="section-y border-t border-line">
        <div className="container-x">
          <ProductDetails product={product} where={locationLabel(catalog, product)} />
        </div>
      </section>
      <section className="section-y-sm bg-veil">
        <div className="container-x">
          <ProductReviews product={product} />
        </div>
      </section>
      <section className="section-y">
        <div className="container-x">
          <SectionHead title="Complete the look" lead="Other pieces from the same room, and ones that wear well beside it." />
          <ProductRail className="mt-10 md:mt-12" products={relatedProducts(catalog.products, product, 8)} label="Related pieces" />
        </div>
      </section>
      {recent.length ? (
        <section className="section-y-sm border-t border-line">
          <div className="container-x">
            <SectionHead title="Recently viewed" />
            <ProductRail className="mt-8" products={recent} label="Recently viewed" />
          </div>
        </section>
      ) : null}
    </>
  );
}
