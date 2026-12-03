'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { IconCheck } from '@/components/ui/Icon';
import type { OrderStatus } from '@/data/types';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { PAYMENT_LABEL } from '@/lib/order';
import { useGuest, useHydrated } from '@/store';

interface Found {
  id: string;
  placedAt: string;
  status: OrderStatus;
  city: string;
  payment: string;
  lines: { name: string; qty: number; unit: number; size?: string }[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
}

const STEPS: { key: OrderStatus; label: string; note: string }[] = [
  { key: 'new', label: 'Order placed', note: 'We have your order and are getting it ready.' },
  { key: 'packed', label: 'Packed', note: 'Checked and packed for shipping.' },
  { key: 'shipped', label: 'Shipped', note: 'On its way to you.' },
  { key: 'delivered', label: 'Delivered', note: 'It reached you. Enjoy.' },
];

export function TrackView() {
  const sp = useSearchParams();
  const ready = useHydrated();
  const orders = useGuest((g) => g.orders);
  const [id, setId] = useState(sp.get('order') ?? '');
  const [phone, setPhone] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const last = orders[0];
    if (last) {
      setId((v) => v || last.id);
      setPhone((v) => v || last.phone);
    }
  }, [ready, orders]);

  async function look(e?: FormEvent, withId = id, withPhone = phone) {
    e?.preventDefault();
    setError('');
    setBusy(true);
    try {
      const r = await fetch('/api/orders/track', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: withId, phone: withPhone }) });
      const d = await r.json();
      if (d.ok) setFound(d.order);
      else {
        setFound(null);
        setError(d.error ?? 'We could not find that order.');
      }
    } catch {
      setError('No connection. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const at = found ? Math.max(0, STEPS.findIndex((s) => s.key === found.status)) : 0;

  return (
    <div className="container-x pb-24 pt-10 md:pt-16">
      <div className="mx-auto max-w-2xl">
        <h1 className="display-l">Track your order</h1>
        <p className="lead mt-4">Enter your order number and the mobile number you ordered with.</p>

        <form onSubmit={(e) => look(e)} noValidate className="mt-8 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
          <TextField label="Order number" placeholder="MR-1001" value={id} onChange={(e) => setId(e.target.value)} autoCapitalize="characters" />
          <TextField label="Mobile number" inputMode="tel" placeholder="10 digit number" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Button type="submit" size="lg" className="sm:mt-[1.7rem]" disabled={busy || !id.trim() || !phone.trim()}>
            {busy ? 'Looking' : 'Track'}
          </Button>
        </form>
        {error ? (
          <p role="alert" className="mt-4 text-[0.9375rem] font-medium text-ruby">
            {error}
          </p>
        ) : null}

        {found ? (
          <section className="mt-12" aria-live="polite">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="display-m text-[2rem]">{found.id}</h2>
              <p className="micro">
                Placed {new Date(found.placedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}, deliver to {found.city}
              </p>
            </div>

            {found.status === 'cancelled' ? (
              <p className="mt-6 rounded-2xl bg-veil px-5 py-4 font-medium">This order was cancelled. If you did not ask for that, message us and we will help.</p>
            ) : (
              <ol className="mt-8">
                {STEPS.map((s, i) => {
                  const done = i <= at;
                  return (
                    <li key={s.key} className="relative flex gap-4 pb-8 last:pb-0">
                      {i < STEPS.length - 1 ? <span aria-hidden="true" className={cn('absolute left-[0.95rem] top-8 h-[calc(100%-2rem)] w-px', i < at ? 'bg-gold' : 'bg-mist')} /> : null}
                      <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full border-2', done ? 'border-gold bg-gold text-night' : 'border-mist text-transparent')}>
                        <IconCheck size={16} />
                      </span>
                      <div>
                        <p className={cn('font-semibold', !done && 'text-muted')}>{s.label}</p>
                        <p className="micro">{s.note}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}

            <ul className="mt-10 divide-y divide-line border-y border-line">
              {found.lines.map((l, i) => (
                <li key={i} className="flex justify-between gap-4 py-3.5 text-[0.9375rem]">
                  <span>
                    {l.name}
                    {l.size ? `, size ${l.size}` : ''} <span className="text-muted">× {l.qty}</span>
                  </span>
                  <span className="tnum font-semibold">{formatPrice(l.unit * l.qty)}</span>
                </li>
              ))}
            </ul>
            <dl className="tnum ml-auto mt-3 max-w-xs space-y-1.5 text-[0.9375rem]">
              {found.discount > 0 ? (
                <div className="flex justify-between">
                  <dt>Discount</dt>
                  <dd>−{formatPrice(found.discount)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between">
                <dt>Shipping</dt>
                <dd>{found.shipping === 0 ? 'Free' : formatPrice(found.shipping)}</dd>
              </div>
              <div className="flex justify-between text-lg font-bold">
                <dt>Total</dt>
                <dd>{formatPrice(found.total)}</dd>
              </div>
            </dl>
            <p className="micro mt-4">Payment: {PAYMENT_LABEL[found.payment as keyof typeof PAYMENT_LABEL] ?? found.payment}</p>
          </section>
        ) : null}
      </div>
    </div>
  );
}
