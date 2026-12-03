import { ProductArtFor } from '@/components/art/ProductArt';
import type { Product } from '@/data/types';

/** The picture of a piece: the photo the admin uploaded, or the drawn art when there is none. Fills its parent. */
export function Photo({ product, className }: { product: Product; className?: string }) {
  if (product.image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={product.image} alt="" loading="lazy" draggable={false} className={className ?? 'h-full w-full object-cover'} />;
  }
  return <ProductArtFor product={product} />;
}
