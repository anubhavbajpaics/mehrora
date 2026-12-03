'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { TextArea, TextField } from '@/components/ui/Field';
import { sanitizeSettings, type SiteSettings } from '@/data/settings';
import { formatPrice } from '@/lib/format';
import { useUI } from '@/store';
import { saveSettings } from '@/store/admin';
import { useSettings } from '@/store/catalog';
import { FormError, Switch, panel } from './ui';

const NUM = ['freeShipMinItems', 'deliveryFee', 'autoDiscountMin', 'autoDiscountPercent', 'welcomePercent', 'codMax', 'returnDays'] as const;
type NumKey = (typeof NUM)[number];

interface Draft {
  s: SiteSettings;
  n: Record<NumKey, string>;
  from: string;
  to: string;
  address: string;
}

const toDraft = (s: SiteSettings): Draft => ({
  s,
  n: Object.fromEntries(NUM.map((k) => [k, String(s[k])])) as Record<NumKey, string>,
  from: String(s.deliveryDays[0]),
  to: String(s.deliveryDays[1]),
  address: s.address.join('\n'),
});

const toSettings = (d: Draft): SiteSettings =>
  sanitizeSettings({
    ...d.s,
    ...Object.fromEntries(NUM.map((k) => [k, d.n[k]])),
    deliveryDays: [d.from, d.to],
    address: d.address.split('\n'),
  });

function Section({ title, children, intro }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section className={panel}>
      <h3 className="font-display text-xl">{title}</h3>
      {intro ? <p className="mt-0.5 text-[0.9375rem] text-dusk">{intro}</p> : null}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/** Everything the owner may want to change without a developer: offers, delivery, payment and contact details. */
export function SettingsTab() {
  const toast = useUI((s) => s.toast);
  const saved = useSettings();
  const [d, setD] = useState<Draft>(() => toDraft(saved));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const next = useMemo(() => toSettings(d), [d]);
  const dirty = JSON.stringify(next) !== JSON.stringify(saved);
  const set = <K extends keyof SiteSettings>(k: K, v: SiteSettings[K]) => setD((x) => ({ ...x, s: { ...x.s, [k]: v } }));
  const num = (k: NumKey) => ({ value: d.n[k], inputMode: 'numeric' as const, onChange: (e: React.ChangeEvent<HTMLInputElement>) => setD((x) => ({ ...x, n: { ...x.n, [k]: e.target.value.replace(/[^\d]/g, '') } })) });

  async function save() {
    setBusy(true);
    setError('');
    const r = await saveSettings(next);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setD(toDraft(next));
    toast('Settings saved. Shoppers see them within a minute.');
  }

  const shipRule = next.freeShipMinItems > 0 ? `Free delivery on ${next.freeShipMinItems} or more pieces, otherwise ${next.deliveryFee ? formatPrice(next.deliveryFee) : 'free'}.` : next.deliveryFee ? `Delivery costs ${formatPrice(next.deliveryFee)} on every order.` : 'Delivery is free on every order.';
  const offerRule = next.autoDiscountPercent > 0 ? `${next.autoDiscountPercent}% off once the bag reaches ${formatPrice(next.autoDiscountMin)}.` : 'No automatic discount.';

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <Section title="Top of every page" intro="A thin bar above the menu. Leave it empty to hide it.">
        <TextField label="Announcement" value={d.s.announcement} onChange={(e) => set('announcement', e.target.value)} maxLength={160} wrapperClassName="sm:col-span-2" placeholder="Shop for ₹999 and get 10% flat off." />
      </Section>

      <Section title="Delivery" intro={shipRule}>
        <TextField label="Free delivery from this many pieces" {...num('freeShipMinItems')} hint="0 turns the rule off" />
        <TextField label="Delivery charge below that (₹)" {...num('deliveryFee')} hint="0 makes delivery always free" />
        <TextField label="Delivery takes, from (days)" value={d.from} inputMode="numeric" onChange={(e) => setD((x) => ({ ...x, from: e.target.value.replace(/[^\d]/g, '') }))} />
        <TextField label="Delivery takes, up to (days)" value={d.to} inputMode="numeric" onChange={(e) => setD((x) => ({ ...x, to: e.target.value.replace(/[^\d]/g, '') }))} hint="Shown on product pages and at checkout" />
      </Section>

      <Section title="Offers" intro={`${offerRule} Welcome code: ${next.welcomePercent}% off a first order for newsletter members.`}>
        <TextField label="Automatic discount from (₹)" {...num('autoDiscountMin')} />
        <TextField label="Automatic discount (%)" {...num('autoDiscountPercent')} hint="0 turns it off" />
        <TextField label="Welcome code" value={d.s.welcomeCode} onChange={(e) => set('welcomeCode', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} maxLength={24} hint="Given to people who join the newsletter" />
        <TextField label="Welcome discount (%)" {...num('welcomePercent')} hint="One use per customer, first order only" />
        <p className="micro sm:col-span-2">The shopper gets whichever single discount is bigger. Discounts never stack.</p>
      </Section>

      <Section title="Payment and returns">
        <div className="flex items-start justify-between gap-4 rounded-xl border border-mist px-4 py-3 sm:col-span-2">
          <div>
            <p className="font-medium">Cash on delivery</p>
            <p className="micro">Shoppers can pay when the parcel arrives.</p>
          </div>
          <Switch on={d.s.codEnabled} onChange={(v) => set('codEnabled', v)} label="Cash on delivery" />
        </div>
        <TextField label="Cash on delivery up to (₹)" {...num('codMax')} hint="Bigger orders must pay by UPI or card link" />
        <TextField label="Return window (days)" {...num('returnDays')} hint="Shown on product pages and the policy" />
      </Section>

      <Section title="Contact" intro="Shown on the contact page, footer and order tracking.">
        <TextField label="Email" type="email" value={d.s.email} onChange={(e) => set('email', e.target.value)} maxLength={120} />
        <TextField label="Phone" type="tel" value={d.s.phone} onChange={(e) => set('phone', e.target.value)} maxLength={30} placeholder="+91 98765 43210" />
        <TextField label="WhatsApp number" inputMode="numeric" value={d.s.whatsapp} onChange={(e) => set('whatsapp', e.target.value.replace(/\D/g, ''))} maxLength={15} placeholder="919876543210" hint="Digits only, with country code. Turns on the WhatsApp buttons and payment links." />
        <TextField label="Instagram link" inputMode="url" value={d.s.instagram} onChange={(e) => set('instagram', e.target.value)} maxLength={200} placeholder="https://www.instagram.com/meh_rora/" />
        <TextField label="Opening hours" value={d.s.hours} onChange={(e) => set('hours', e.target.value)} maxLength={120} wrapperClassName="sm:col-span-2" />
        <TextArea label="Address" rows={3} value={d.address} onChange={(e) => setD((x) => ({ ...x, address: e.target.value }))} wrapperClassName="sm:col-span-2" hint="One line per row, up to 5 rows. Leave empty if you sell online only." />
      </Section>

      <Section title="Reviews">
        <div className="flex items-start justify-between gap-4 rounded-xl border border-mist px-4 py-3 sm:col-span-2">
          <div>
            <p className="font-medium">Show star ratings and reviews</p>
            <p className="micro">Only pieces that have real reviews show them. Keep this off until you have collected some.</p>
          </div>
          <Switch on={d.s.showReviews} onChange={(v) => set('showReviews', v)} label="Show reviews" />
        </div>
      </Section>

      <FormError>{error}</FormError>
      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-full border border-mist bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur">
        <Button type="submit" size="sm" disabled={!dirty || busy}>
          {busy ? 'Saving…' : 'Save settings'}
        </Button>
        {dirty ? (
          <Button size="sm" variant="tonal" onClick={() => setD(toDraft(saved))}>
            Undo changes
          </Button>
        ) : null}
        <span className="text-sm text-dusk">{dirty ? 'You have changes that are not saved.' : 'Everything is saved.'}</span>
      </div>
    </form>
  );
}
