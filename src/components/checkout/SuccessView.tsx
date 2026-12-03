'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ProductArtFor } from '@/components/art/ProductArt';
import { Button } from '@/components/ui/Button';
import { IconCheck, IconWhatsapp } from '@/components/ui/Icon';
import { stoneMeta } from '@/data/meta';
import { materialLine } from '@/data/model';
import type { StoreOrder } from '@/data/types';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { PAYMENT_LABEL, deliveryWindow, whatsappLink } from '@/lib/order';
import { findProduct, useGuest, useHydrated } from '@/store';
import { useCatalog, useSettings } from '@/store/catalog';

type Shown = Pick<StoreOrder, 'id' | 'placedAt' | 'lines' | 'subtotal' | 'discount' | 'shipping' | 'total' | 'payment'> & Partial<Pick<StoreOrder, 'name' | 'email' | 'address' | 'gift' | 'giftNote' | 'coupon'>>;

export function SuccessView() {
  const id = useSearchParams().get('order') ?? '';
  const ready = useHydrated();
  const settings = useSettings();
  const catalog = useCatalog();
  const mine = useGuest((g) => g.orders.find((o) => o.id === id));
  const [order, setOrder] = useState<Shown | null | undefined>(undefined);

  useEffect(() => {
    if (!ready) return;
    try {
      const raw = sessionStorage.getItem('mehrora-last-order');
      const o = raw ? (JSON.parse(raw) as StoreOrder) : null;
      if (o && o.id === id) {
        setOrder(o);
        return;
      }
    } catch {
      /* fall through to the lookup */
    }
    if (!mine) {
      setOrder(null);
      return;
    }
    fetch('/api/orders/track', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, phone: mine.phone }) })
      .then((r) => r.json())
      .then((d) => setOrder(d.ok ? d.order : null))
      .catch(() => setOrder(null));
  }, [ready, id, mine]);

  if (!ready || order === undefined) return <div className="container-x min-h-[60vh] pt-12" aria-busy="true" />;

  if (!order) {
    return (
      <div className="container-x pb-24 pt-16 text-center">
        <h1 className="display-m">We could not find that order</h1>
        <p className="lead mx-auto mt-4">Orders open on the device they were placed on. Use Track your order with your order number and mobile number.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button href="/track">Track your order</Button>
          <Button href="/shop" variant="tonal">
            Keep shopping
          </Button>
        </div>
      </div>
    );
  }

  const first = order.name?.trim().split(/\s+/)[0];
  const a = order.address;
  const link = order.payment === 'link';
  const wa = settings.whatsapp
    ? whatsappLink(settings.whatsapp, `Hi Mehrora, I placed order ${order.id} for ${formatPrice(order.total)}. Please send the payment link.`)
    : '';

  return (
    <div className="container-x pb-24 pt-10 md:pt-16">
      <div className="mx-auto max-w-3xl">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-gold text-night">
          <IconCheck size={32} />
        </span>
        <h1 className="display-l mt-6">{first ? `Thank you, ${first}` : 'Thank you'}</h1>
        <p className="lead mt-5 max-w-[52ch]">
          Order <span className="tnum font-bold text-fg">{order.id}</span> is placed.{' '}
          {link ? 'Pay with the link we send you on WhatsApp and we start packing.' : 'We pack it and send it out, and you pay when it arrives.'}
        </p>

        {link ? (
          <div className="mt-7 rounded-[1.5rem] bg-night p-6 text-pearl on-dark">
            <p className="font-semibold">Next step: your payment link</p>
            <p className="micro mt-1">We message the link to the mobile number on this order. If you do not see it in a few minutes, tap below to ask for it.</p>
            {wa ? (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-gold mt-4">
                <IconWhatsapp size={20} />
                Ask for the link on WhatsApp
              </a>
            ) : null}
          </div>
        ) : null}

        <dl className="mt-10 grid gap-x-10 gap-y-6 border-y border-line py-7 sm:grid-cols-3">
          <div>
            <dt className="micro">Arrives</dt>
            <dd className="mt-1 font-semibold">{deliveryWindow(settings, new Date(order.placedAt))}</dd>
            <dd className="text-[0.875rem] text-muted">{order.shipping === 0 ? 'Free shipping' : `Shipping ${formatPrice(order.shipping)}`}</dd>
          </div>
          {a ? (
            <div>
              <dt className="micro">Delivering to</dt>
              <dd className="mt-1 text-[0.9375rem] leading-snug">
                {a.name}
                <br />
                {a.line1}
                {a.line2 ? `, ${a.line2}` : ''}
                <br />
                {a.city}, {a.state} {a.pincode}
              </dd>
            </div>
          ) : null}
          <div>
            <dt className="micro">Payment</dt>
            <dd className="mt-1 font-semibold">{PAYMENT_LABEL[order.payment as keyof typeof PAYMENT_LABEL] ?? order.payment}</dd>
            <dd className="tnum text-[0.875rem] text-muted">{formatPrice(order.total)}</dd>
          </div>
        </dl>

        <ul className="divide-y divide-line">
          {order.lines.map((l, i) => {
            const p = findProduct(catalog.products, l.id);
            return (
              <li key={`${l.id}-${i}`} className="flex gap-5 py-5">
                <div className={cn('niche pool relative aspect-[4/5] w-20 shrink-0', stoneMeta[l.stone].pool)}>{p ? <ProductArtFor product={p} metal={l.metal} stone={l.stone} /> : null}</div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug">{l.name}</p>
                  <p className="mt-1 text-[0.875rem] text-muted">{p ? materialLine(p, l.metal, l.stone) : ''}</p>
                  {l.size ? <p className="text-[0.875rem] text-muted">Size {l.size}</p> : null}
                  <p className="micro mt-1">Quantity {l.qty}</p>
                </div>
                <p className="tnum shrink-0 font-semibold">{formatPrice(l.unit * l.qty)}</p>
              </li>
            );
          })}
        </ul>

        <dl className="tnum ml-auto mt-2 max-w-xs space-y-2 border-t border-line pt-5 text-[0.9375rem]">
          <div className="flex justify-between gap-4">
            <dt>Subtotal</dt>
            <dd>{formatPrice(order.subtotal)}</dd>
          </div>
          {order.discount > 0 ? (
            <div className="flex justify-between gap-4 text-gold-deep">
              <dt>Discount{order.coupon ? `, ${order.coupon}` : ''}</dt>
              <dd>−{formatPrice(order.discount)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between gap-4">
            <dt>Shipping</dt>
            <dd>{order.shipping === 0 ? 'Free' : formatPrice(order.shipping)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-line pt-3 text-lg font-bold">
            <dt>Total</dt>
            <dd>{formatPrice(order.total)}</dd>
          </div>
        </dl>

        <p className="micro mt-10">
          Keep your order number. You can follow this order any time on <Link href="/track" className="link-u">Track your order</Link> with your mobile number.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Button href="/shop" size="lg">
            Continue shopping
          </Button>
          <Button href="/walk" variant="gold" size="lg">
            Go to shop
          </Button>
        </div>
      </div>
    </div>
  );
}
