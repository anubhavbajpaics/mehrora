'use client';

import Link from 'next/link';
import { ProductArtFor } from '@/components/art/ProductArt';
import { IconTrash } from '@/components/ui/Icon';
import { Price } from '@/components/ui/Price';
import { stoneMeta } from '@/data/meta';
import { materialLine } from '@/data/model';
import { cn } from '@/lib/cn';
import { sizeText } from '@/lib/order';
import { findProduct, lineTotal, lineUnitPrice, useCart, useUI, type CartLine } from '@/store';
import { useCatalog } from '@/store/catalog';
import { QtyStepper } from './QtyStepper';

/** One line of the bag. Used by the drawer and the /cart page. */
export function CartLineItem({ line, large, onNavigate }: { line: CartLine; large?: boolean; onNavigate?: () => void }) {
  const catalog = useCatalog();
  const product = findProduct(catalog.products, line.id);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const toast = useUI((s) => s.toast);
  if (!product) return null;

  const href = `/product/${product.slug}?metal=${line.metal}&stone=${line.stone}`;
  const size = sizeText(product, line.size);

  function onRemove() {
    remove(line.key);
    const { key: _key, ...again } = line;
    toast(`${product!.name} removed from your bag`, { label: 'Undo', onClick: () => useCart.getState().add(again) });
  }

  return (
    <div className={cn('grid gap-x-4 sm:gap-x-6', large ? 'grid-cols-[6rem_minmax(0,1fr)] sm:grid-cols-[8.5rem_minmax(0,1fr)]' : 'grid-cols-[5.5rem_minmax(0,1fr)]')}>
      <Link href={href} onClick={onNavigate} className={cn('niche pool relative block aspect-[4/5]', stoneMeta[line.stone].pool)} tabIndex={-1} aria-hidden="true">
        <ProductArtFor product={product} metal={line.metal} stone={line.stone} />
      </Link>
      <div className="flex min-w-0 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={href} onClick={onNavigate} className={cn('block font-semibold leading-snug hover:underline decoration-1 underline-offset-4', large ? 'text-[1.1rem]' : 'text-[0.975rem]')}>
              {product.name}
            </Link>
            <p className="mt-1 text-[0.8125rem] leading-snug text-muted">{materialLine(product, line.metal, line.stone)}</p>
            {size ? <p className="text-[0.8125rem] leading-snug text-muted">{size}</p> : null}
          </div>
          <button type="button" onClick={onRemove} className="-mr-2 -mt-1 grid h-10 w-10 shrink-0 place-items-center text-muted transition-colors hover:text-fg" aria-label={`Remove ${product.name} from your bag`}>
            <IconTrash size={18} />
          </button>
        </div>
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <QtyStepper value={line.qty} onChange={(n) => setQty(line.key, n)} name={product.name} />
          <div className="text-right">
            <Price value={lineTotal(line)} size={large ? 'lg' : 'md'} />
            {line.qty > 1 ? <p className="micro tnum">{new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(lineUnitPrice(line)).replace(/\s/g, '')} each</p> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
