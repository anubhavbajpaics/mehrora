'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { ProductArtFor } from '@/components/art/ProductArt';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Button } from '@/components/ui/Button';
import { SelectField, TextArea, TextField } from '@/components/ui/Field';
import { IconChevronDown, IconLock } from '@/components/ui/Icon';
import { indianStates } from '@/data/india';
import { stoneMeta } from '@/data/meta';
import { materialLine } from '@/data/model';
import type { StoreOrder } from '@/data/types';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { cleanPhone, deliveryWindow, isWelcomeCode, priceCart, sizeText, type Coupon, type PaymentMethod } from '@/lib/order';
import { cartCount, cartSubtotal, findProduct, lineUnitPrice, useCart, useGuest, useHydrated, useMounted, useUI } from '@/store';
import { useCatalog, useSettings, useSource, useSourceChecked } from '@/store/catalog';

interface Form {
  name: string;
  phone: string;
  email: string;
  line1: string;
  line2: string;
  pincode: string;
  city: string;
  state: string;
  giftNote: string;
  pay: PaymentMethod;
}
const blank: Form = { name: '', phone: '', email: '', line1: '', line2: '', pincode: '', city: '', state: '', giftNote: '', pay: 'cod' };

/** The order in which the first mistake is focused. */
const ORDER = ['phone', 'email', 'name', 'line1', 'pincode', 'city', 'state'] as const;

function validate(f: Form): Record<string, string> {
  const e: Record<string, string> = {};
  if (!cleanPhone(f.phone)) e.phone = 'Enter a 10 digit mobile number.';
  if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = 'Enter an email address, like name@example.com.';
  if (f.name.trim().length < 2) e.name = 'Enter the name of the person receiving the order.';
  if (f.line1.trim().length < 5) e.line1 = 'Enter a house number and street.';
  if (!/^[1-9]\d{5}$/.test(f.pincode)) e.pincode = 'Enter a 6 digit pincode.';
  if (!f.city.trim()) e.city = 'Enter a city.';
  if (!f.state) e.state = 'Choose a state.';
  return e;
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-9 first:border-t-0 first:pt-0">
      <h2 className="display-m text-[1.75rem] md:text-[2.1rem]">{title}</h2>
      {note ? <p className="micro mt-2">{note}</p> : null}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function PayOption({ checked, onChange, title, detail, aside, disabled }: { checked: boolean; onChange: () => void; title: string; detail: ReactNode; aside?: ReactNode; disabled?: boolean }) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-4 rounded-2xl p-4 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold-deep md:p-5',
        checked ? 'bg-veil shadow-[inset_0_0_0_2px_var(--color-night)]' : 'shadow-[inset_0_0_0_1px_var(--line-strong)] hover:bg-veil/60',
        disabled && 'pointer-events-none opacity-50',
      )}
    >
      <input type="radio" name="pay" checked={checked} onChange={onChange} disabled={disabled} className="sr-only" />
      <span aria-hidden="true" className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 border-night">
        {checked ? <span className="h-2.5 w-2.5 rounded-full bg-night" /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block text-[0.875rem] text-muted">{detail}</span>
      </span>
      {aside ? <span className="tnum shrink-0 text-[0.875rem] font-semibold">{aside}</span> : null}
    </label>
  );
}

export function CheckoutPage() {
  const router = useRouter();
  const ready = useHydrated();
  const mounted = useMounted();
  const toast = useUI((s) => s.toast);
  const lines = useCart((s) => s.lines);
  const gift = useCart((s) => s.gift);
  const clearCart = useCart((s) => s.clear);
  const catalog = useCatalog();
  const settings = useSettings();
  const source = useSource();
  const checked = useSourceChecked();
  const guest = useGuest();

  const [f, setF] = useState<Form>(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [codeInput, setCodeInput] = useState('');
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [codeMsg, setCodeMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [prefilled, setPrefilled] = useState(false);

  const subtotal = cartSubtotal(lines);
  const count = cartCount(lines);
  const price = priceCart(subtotal, count, settings, coupon);
  const codOk = settings.codEnabled && price.total <= settings.codMax;

  // Fill in what we remembered on this device, once the saved bag and details have loaded.
  useEffect(() => {
    if (!ready || prefilled) return;
    setPrefilled(true);
    const a = guest.address;
    if (a) setF((p) => ({ ...p, name: a.name, phone: a.phone, email: a.email, line1: a.line1, line2: a.line2 ?? '', pincode: a.pincode, city: a.city, state: a.state }));
    if (guest.code && isWelcomeCode(guest.code, settings)) {
      setCodeInput(guest.code);
      setCoupon({ code: settings.welcomeCode, percent: settings.welcomePercent });
      setCodeMsg({ ok: true, text: `${settings.welcomeCode} applied. ${settings.welcomePercent}% off, first order only.` });
    }
  }, [ready, prefilled, guest.address, guest.code, settings]);

  // if the order grows past the cash-on-delivery limit, move to the payment link
  useEffect(() => {
    if (f.pay === 'cod' && !codOk) setF((p) => ({ ...p, pay: 'link' }));
  }, [codOk, f.pay]);

  const eta = useMemo(() => (mounted ? deliveryWindow(settings) : ''), [mounted, settings]);

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setF((p) => ({ ...p, [key]: value }));
    if (errors[key as string]) setErrors((p) => Object.fromEntries(Object.entries(p).filter(([k]) => k !== key)));
  }

  function applyCode(e: FormEvent) {
    e.preventDefault();
    if (isWelcomeCode(codeInput, settings)) {
      setCoupon({ code: settings.welcomeCode, percent: settings.welcomePercent });
      setCodeMsg({ ok: true, text: `${settings.welcomeCode} applied. ${settings.welcomePercent}% off, first order only.` });
    } else {
      setCoupon(null);
      setCodeMsg({ ok: false, text: 'This code is not valid. Check it and try again.' });
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setFormError('');
    const errs = validate(f);
    setErrors(errs);
    const first = ORDER.find((k) => errs[k]);
    if (first) {
      const el = document.getElementById(`co-${first}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
      toast('Check the highlighted fields.', undefined, 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          lines: lines.map((l) => ({ id: l.id, metal: l.metal, stone: l.stone, size: l.size, qty: l.qty })),
          customer: { name: f.name, phone: f.phone, email: f.email, line1: f.line1, line2: f.line2 || undefined, pincode: f.pincode, city: f.city, state: f.state },
          payment: f.pay,
          gift,
          giftNote: gift ? f.giftNote : undefined,
          coupon: coupon?.code,
        }),
      });
      const d = (await res.json()) as { ok: boolean; error?: string; field?: string; order?: StoreOrder };
      if (!d.ok || !d.order) {
        if (d.field === 'coupon') {
          setCoupon(null);
          setCodeMsg({ ok: false, text: d.error ?? 'This code cannot be used.' });
        } else if (d.field && d.field in blank) {
          setErrors({ [d.field]: d.error ?? 'Check this field.' });
        }
        setFormError(d.error ?? 'We could not place the order. Nothing was charged. Please try again.');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const o = d.order;
      guest.saveAddress({ name: o.address.name, phone: o.address.phone, email: o.email, line1: o.address.line1, line2: o.address.line2, pincode: o.address.pincode, city: o.address.city, state: o.address.state });
      guest.addOrder({ id: o.id, placedAt: o.placedAt, total: o.total, phone: o.phone });
      try {
        sessionStorage.setItem('mehrora-last-order', JSON.stringify(o));
      } catch {
        /* private mode: the confirmation page will look the order up instead */
      }
      clearCart();
      router.push(`/checkout/success?order=${encodeURIComponent(o.id)}`);
    } catch {
      setFormError('No connection. Check your internet and try again. Nothing was charged.');
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <div className="container-x min-h-[60vh] pt-12" aria-busy="true" />;

  if (lines.length === 0) {
    return (
      <div className="container-x pb-24 pt-16 text-center">
        <h1 className="display-m">Your bag is empty</h1>
        <p className="lead mx-auto mt-4">Add a piece or two, then come back to check out.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button href="/walk" variant="gold">
            Go to shop
          </Button>
          <Button href="/shop" variant="tonal">
            Browse the collection
          </Button>
        </div>
      </div>
    );
  }

  const summary = (
    <>
      <ul className="divide-y divide-line">
        {lines.map((l) => {
          const p = findProduct(catalog.products, l.id);
          if (!p) return null;
          const size = sizeText(p, l.size);
          return (
            <li key={l.key} className="flex gap-4 py-4">
              <div className="relative shrink-0">
                <div className={cn('niche pool relative aspect-[4/5] w-[4.25rem]', stoneMeta[l.stone].pool)}>
                  <ProductArtFor product={p} metal={l.metal} stone={l.stone} />
                </div>
                <span className="tnum absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-night px-1 text-[0.6875rem] font-bold text-pearl">{l.qty}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[0.9375rem] font-semibold leading-snug">{p.name}</p>
                <p className="micro mt-0.5">{materialLine(p, l.metal, l.stone)}</p>
                {size ? <p className="micro">{size}</p> : null}
              </div>
              <p className="tnum shrink-0 text-[0.9375rem] font-semibold">{formatPrice(lineUnitPrice(l) * l.qty)}</p>
            </li>
          );
        })}
      </ul>

      <form onSubmit={applyCode} className="mt-4 flex items-start gap-2" noValidate>
        <TextField label="Discount code" hideLabel placeholder="Discount code" value={codeInput} onChange={(e) => setCodeInput(e.target.value)} autoCapitalize="characters" wrapperClassName="min-w-0 flex-1" />
        <Button type="submit" variant="tonal" className="shrink-0" disabled={!codeInput.trim()}>
          Apply
        </Button>
      </form>
      {codeMsg ? (
        <p role="status" className={cn('mt-2 text-[0.875rem] font-medium', codeMsg.ok ? 'text-gold-deep' : 'text-ruby')}>
          {codeMsg.text}
        </p>
      ) : null}

      <dl className="tnum mt-6 space-y-2.5 border-t border-line pt-5 text-[0.9375rem]">
        <div className="flex justify-between gap-4">
          <dt>Subtotal</dt>
          <dd>{formatPrice(price.subtotal)}</dd>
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
        <div className="flex items-baseline justify-between gap-4 border-t border-line pt-4 text-[1.25rem] font-bold">
          <dt>Total</dt>
          <dd>{formatPrice(price.total)}</dd>
        </div>
      </dl>
      {price.piecesToFreeShip > 0 ? <p className="micro mt-3">Add {price.piecesToFreeShip} more {price.piecesToFreeShip === 1 ? 'piece' : 'pieces'} to ship free.</p> : null}
    </>
  );

  return (
    <div className="container-x pb-24 pt-6 md:pt-8">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Your bag', href: '/cart' }, { label: 'Checkout' }]} />
      <h1 className="display-m mt-6">Checkout</h1>

      {source !== 'db' ? (
        checked ? (
          <p role="alert" className="mt-6 rounded-2xl bg-veil px-5 py-4 text-[0.9375rem]">
            Ordering is switched off until the shop&apos;s database is connected. You can still look around and fill your bag.
          </p>
        ) : (
          <p role="status" className="mt-6 rounded-2xl bg-veil px-5 py-4 text-[0.9375rem]">
            Checking that the shop is ready to take orders. If this message stays, refresh the page in a minute.
          </p>
        )
      ) : null}
      {formError ? (
        <p role="alert" className="mt-6 rounded-2xl border border-ruby/40 bg-ruby/5 px-5 py-4 text-[0.9375rem] font-medium text-ruby">
          {formError}
        </p>
      ) : null}

      <div className="mt-8 grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_27rem]">
        {/* phones: the summary folds away at the top */}
        <details className="group rounded-2xl bg-veil lg:hidden">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 font-semibold [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              Order summary
              <IconChevronDown size={18} className="transition-transform group-open:rotate-180" />
            </span>
            <span className="tnum">{formatPrice(price.total)}</span>
          </summary>
          <div className="px-5 pb-5">{summary}</div>
        </details>

        <form onSubmit={onSubmit} noValidate className="space-y-10 lg:order-first">
          <Section title="Contact" note="We message you about your order on this number and email.">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField id="co-phone" label="Mobile number" inputMode="tel" autoComplete="tel-national" placeholder="10 digit number" maxLength={13} value={f.phone} onChange={(e) => set('phone', e.target.value.replace(/[^\d+\s]/g, ''))} error={errors.phone} />
              <TextField id="co-email" label="Email" type="email" autoComplete="email" placeholder="name@example.com" value={f.email} onChange={(e) => set('email', e.target.value)} error={errors.email} />
            </div>
          </Section>

          <Section title="Delivery address">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField id="co-name" label="Full name" autoComplete="name" value={f.name} onChange={(e) => set('name', e.target.value)} error={errors.name} wrapperClassName="sm:col-span-2" />
              <TextField id="co-line1" label="House number and street" autoComplete="address-line1" value={f.line1} onChange={(e) => set('line1', e.target.value)} error={errors.line1} wrapperClassName="sm:col-span-2" />
              <TextField id="co-line2" label="Apartment, landmark (optional)" autoComplete="address-line2" value={f.line2} onChange={(e) => set('line2', e.target.value)} wrapperClassName="sm:col-span-2" />
              <TextField id="co-pincode" label="Pincode" inputMode="numeric" autoComplete="postal-code" maxLength={6} value={f.pincode} onChange={(e) => set('pincode', e.target.value.replace(/\D/g, ''))} error={errors.pincode} />
              <TextField id="co-city" label="City" autoComplete="address-level2" value={f.city} onChange={(e) => set('city', e.target.value)} error={errors.city} />
              <SelectField id="co-state" label="State" autoComplete="address-level1" value={f.state} onChange={(e) => set('state', e.target.value)} error={errors.state} wrapperClassName="sm:col-span-2">
                <option value="">Choose a state</option>
                {indianStates.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </SelectField>
            </div>
            <p className="micro mt-4">Delivery in {settings.deliveryDays[0]} to {settings.deliveryDays[1]} working days{eta ? `, so around ${eta}` : ''}.</p>
          </Section>

          {gift ? (
            <Section title="Gift note" note="We put your note in the parcel.">
              <TextArea label="Your message (optional)" hideLabel rows={3} maxLength={200} value={f.giftNote} onChange={(e) => set('giftNote', e.target.value)} placeholder="Happy birthday! Love, …" />
            </Section>
          ) : null}

          <Section title="Payment" note="Nothing is charged on this page.">
            <div className="space-y-3">
              {settings.codEnabled ? (
                <PayOption
                  checked={f.pay === 'cod'}
                  onChange={() => set('pay', 'cod')}
                  disabled={!codOk}
                  title="Cash on delivery"
                  detail={codOk ? 'Pay the delivery partner when your parcel arrives.' : `Available on orders up to ${formatPrice(settings.codMax)}. This order is ${formatPrice(price.total)}.`}
                />
              ) : null}
              <PayOption checked={f.pay === 'link'} onChange={() => set('pay', 'link')} title="UPI or card, by payment link" detail="Right after you place the order, we send a secure payment link on WhatsApp. UPI, cards and net banking work." />
            </div>
          </Section>

          <div>
            <Button type="submit" size="lg" variant="gold" block disabled={busy || source !== 'db'}>
              <IconLock size={18} />
              {busy ? 'Placing your order' : `Place order, ${formatPrice(price.total)}`}
            </Button>
            <p className="micro mt-3 text-center">{f.pay === 'cod' ? 'You pay when it arrives.' : 'You pay with the link we send you.'} Returns accepted within {settings.returnDays} days.</p>
          </div>
        </form>

        <aside className="hidden lg:order-last lg:block">
          <div className="sticky top-[calc(var(--header-h)+1.25rem)] rounded-[1.75rem] bg-veil p-7">
            <h2 className="h3 mb-2">Order summary</h2>
            {summary}
          </div>
        </aside>
      </div>
    </div>
  );
}
