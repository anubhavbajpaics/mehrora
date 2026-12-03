'use client';

import Link from 'next/link';
import { ProductRail } from '@/components/product/ProductRail';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Button } from '@/components/ui/Button';
import { CheckField } from '@/components/ui/Field';
import { IconLock, IconReturn, IconTruck } from '@/components/ui/Icon';
import { SectionHead } from '@/components/ui/SectionHead';
import { bestsellers, relatedProducts } from '@/data/model';
import { formatPrice, plural } from '@/lib/format';
import { priceCart } from '@/lib/order';
import { cartCount, cartSubtotal, findProduct, useCart, useGuest, useHydrated } from '@/store';
import { useCatalog, useSettings } from '@/store/catalog';
import { CartLineItem } from './CartLine';
import { DeliveryProgress } from './DeliveryProgress';

export function CartPage() {
  const ready = useHydrated();
  const lines = useCart((s) => s.lines);
  const gift = useCart((s) => s.gift);
  const setGift = useCart((s) => s.setGift);
  const code = useGuest((g) => g.code);
  const s = useSettings();
  const { products } = useCatalog();
  const subtotal = cartSubtotal(lines);
  const count = cartCount(lines);

  if (!ready) return <div className="container-x min-h-[60vh] pt-12" aria-busy="true" />;

  if (lines.length === 0) {
    return (
      <div className="container-x pb-24 pt-6 md:pt-8">
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Your bag' }]} />
        <div className="mx-auto mt-14 max-w-xl text-center">
          <h1 className="display-m">Your bag is empty</h1>
          <p className="lead mx-auto mt-4">Pieces you add will wait here. Start with the ones people wear most.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button href="/walk" size="lg" variant="gold">
              Go to shop
            </Button>
            <Button href="/shop?sort=bestselling" size="lg" variant="tonal">
              Shop bestsellers
            </Button>
          </div>
        </div>
        <section className="mt-24">
          <SectionHead title="Our most-worn pieces" />
          <ProductRail className="mt-10" products={bestsellers(products).filter((p) => p.stock > 0)} label="Bestsellers" />
        </section>
      </div>
    );
  }

  const price = priceCart(subtotal, count, s, null);
  const first = findProduct(products, lines[0].id);
  const also = first ? relatedProducts(products, first, 6).filter((p) => !lines.some((l) => l.id === p.id)) : bestsellers(products);

  return (
    <div className="container-x pb-24 pt-6 md:pt-8">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Your bag' }]} />
      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className="display-m">Your bag</h1>
        <p className="text-muted">{plural(count, 'piece')}</p>
      </div>

      <div className="mt-8 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_25rem]">
        <div>
          <div className="rounded-[1.25rem] bg-veil px-5 py-5">
            <DeliveryProgress subtotal={subtotal} count={count} />
          </div>
          <ul className="divide-y divide-line">
            {lines.map((l) => (
              <li key={l.key} className="py-7">
                <CartLineItem line={l} large />
              </li>
            ))}
          </ul>
          <div className="border-t border-line pt-6">
            <Link href="/shop" className="link-u">
              Continue shopping
            </Link>
          </div>
        </div>

        <aside className="lg:sticky lg:top-[calc(var(--header-h)+1.25rem)] lg:self-start">
          <div className="rounded-[1.75rem] bg-veil p-6 md:p-8">
            <h2 className="h3">Order summary</h2>
            <dl className="tnum mt-6 space-y-3 text-[0.9375rem]">
              <div className="flex justify-between gap-4">
                <dt>Subtotal</dt>
                <dd>{formatPrice(subtotal)}</dd>
              </div>
              {price.discount > 0 ? (
                <div className="flex justify-between gap-4 text-gold-deep">
                  <dt>{price.discountLabel}</dt>
                  <dd>−{formatPrice(price.discount)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4">
                <dt>Shipping</dt>
                <dd>{price.shipping === 0 ? 'Free' : formatPrice(price.shipping)}</dd>
              </div>
            </dl>
            <div className="mt-5 flex items-baseline justify-between gap-4 border-t border-line pt-5">
              <span className="font-semibold">Total</span>
              <span className="tnum text-2xl font-bold">{formatPrice(price.total)}</span>
            </div>
            <p className="micro mt-1">
              Inclusive of taxes.{code ? ` Your code ${code} is applied at checkout.` : ` Have a code? Enter it at checkout.`}
              {s.codEnabled ? ` Pay on delivery on orders up to ${formatPrice(s.codMax)}.` : ''}
            </p>
            <div className="mt-6">
              <CheckField label="This is a gift. You can add a note at checkout." checked={gift} onChange={(e) => setGift(e.target.checked)} />
            </div>
            <Button href="/checkout" size="lg" block variant="gold" className="mt-6">
              Checkout
            </Button>
            <ul className="mt-6 space-y-3 text-[0.875rem]">
              <li className="flex items-center gap-3">
                <IconLock size={18} className="shrink-0" />
                {s.codEnabled ? 'Pay on delivery, or by UPI and card link' : 'Pay by UPI or card link'}
              </li>
              <li className="flex items-center gap-3">
                <IconTruck size={18} className="shrink-0" />
                Delivered in {s.deliveryDays[0]} to {s.deliveryDays[1]} working days
              </li>
              <li className="flex items-center gap-3">
                <IconReturn size={18} className="shrink-0" />
                {s.returnDays}-day returns
              </li>
            </ul>
          </div>
        </aside>
      </div>

      {also.length ? (
        <section className="mt-24">
          <SectionHead title="You may also like" />
          <ProductRail className="mt-10" products={also.slice(0, 6)} label="Suggestions" />
        </section>
      ) : null}
    </div>
  );
}
