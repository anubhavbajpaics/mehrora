'use client';

import { IconInstagram } from '@/components/ui/Icon';
import { Rating } from '@/components/ui/Rating';
import { site } from '@/config/site';
import type { Product } from '@/data/types';
import { useSettings } from '@/store/catalog';

/**
 * No made-up reviews. If the shop has real ratings for the piece (for example imported from WooCommerce) and the
 * owner has turned them on in Settings, the average is shown; otherwise this invites people to tag the brand.
 */
export function ProductReviews({ product }: { product: Product }) {
  const s = useSettings();
  const real = s.showReviews && product.reviews > 0;
  return (
    <div id="reviews" className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-20">
      <div>
        <h2 className="display-m">{real ? 'Rated by customers' : 'Wear it, tag it'}</h2>
        {real ? (
          <div className="mt-6 flex items-center gap-4">
            <p className="tnum font-display text-6xl leading-none">{product.rating.toFixed(1)}</p>
            <div>
              <Rating value={product.rating} showValue={false} size={18} />
              <p className="micro mt-1">{product.reviews} reviews</p>
            </div>
          </div>
        ) : (
          <p className="lead mt-5 max-w-[48ch]">
            Styled it your way? Tag {site.instagramHandle} on Instagram and we may feature you. Questions about size or colour? Message us and we will help you choose.
          </p>
        )}
      </div>
      {s.instagram ? (
        <a href={s.instagram} target="_blank" rel="noopener noreferrer" className="btn btn-lg w-fit">
          <IconInstagram size={20} />
          {site.instagramHandle}
        </a>
      ) : null}
    </div>
  );
}
