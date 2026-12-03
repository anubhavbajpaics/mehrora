'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { CheckField } from '@/components/ui/Field';
import { formatPrice, plural } from '@/lib/format';
import { priceCart } from '@/lib/order';
import { cartCount, cartSubtotal, useCart, useGuest, useHydrated, useUI } from '@/store';
import { useSettings } from '@/store/catalog';
import { CartLineItem } from './CartLine';
import { DeliveryProgress } from './DeliveryProgress';
import { EmptyBag } from './EmptyBag';

export function CartDrawer() {
  const open = useUI((s) => s.cartOpen);
  const setOpen = useUI((s) => s.setCartOpen);
  const ready = useHydrated();
  const lines = useCart((s) => s.lines);
  const gift = useCart((s) => s.gift);
  const setGift = useCart((s) => s.setGift);
  const code = useGuest((g) => g.code);
  const settings = useSettings();
  const pathname = usePathname();

  // close when the page changes underneath it
  useEffect(() => {
    useUI.getState().setCartOpen(false);
  }, [pathname]);

  const subtotal = cartSubtotal(lines);
  const count = cartCount(lines);
  const empty = !ready || lines.length === 0;
  const close = () => setOpen(false);
  const price = priceCart(subtotal, count, settings, null);

  return (
    <Drawer open={open} onOpenChange={setOpen} title="Your bag" description="The pieces in your bag, with a way to check out." headerExtra={!empty ? <span className="micro mr-3">{plural(count, 'piece')}</span> : null}>
      {empty ? (
        <EmptyBag onNavigate={close} />
      ) : (
        <>
          <div className="shrink-0 border-b border-line px-6 py-4 md:px-8">
            <DeliveryProgress subtotal={subtotal} count={count} />
          </div>
          <ul className="flex-1 divide-y divide-line overflow-y-auto px-6 md:px-8">
            {lines.map((l) => (
              <li key={l.key} className="py-5">
                <CartLineItem line={l} onNavigate={close} />
              </li>
            ))}
          </ul>
          <div className="shrink-0 border-t border-line bg-veil px-6 py-5 md:px-8">
            <CheckField label="This is a gift. You can add a note at checkout." checked={gift} onChange={(e) => setGift(e.target.checked)} />
            <dl className="tnum mt-4 space-y-1.5 text-[0.9375rem]">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd>{formatPrice(subtotal)}</dd>
              </div>
              {price.discount > 0 ? (
                <div className="flex justify-between text-gold-deep">
                  <dt>{price.discountLabel}</dt>
                  <dd>−{formatPrice(price.discount)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between">
                <dt>Shipping</dt>
                <dd>{price.shipping === 0 ? 'Free' : formatPrice(price.shipping)}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-[1.0625rem] font-bold">
                <dt>Total</dt>
                <dd>{formatPrice(price.total)}</dd>
              </div>
            </dl>
            {code ? <p className="micro mt-2">Your code {code} is applied at checkout.</p> : null}
            <Button href="/checkout" size="lg" block variant="gold" className="mt-4" onClick={close}>
              Checkout, {formatPrice(price.total)}
            </Button>
            <div className="mt-3 text-center">
              <Link href="/cart" onClick={close} className="link-u text-[0.9375rem]">
                View full bag
              </Link>
            </div>
          </div>
        </>
      )}
    </Drawer>
  );
}
