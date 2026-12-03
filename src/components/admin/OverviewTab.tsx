'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { IconAlert, IconCheck } from '@/components/ui/Icon';
import type { CatalogState } from '@/data/types';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { useSync } from '@/store/admin';
import { useSettings } from '@/store/catalog';
import type { Tab } from './AdminApp';
import { Stat, panel } from './ui';

export interface Stats {
  orders30: number;
  revenue30: number;
  newOrders: number;
  subscribers: number;
  daily: { day: string; orders: number; revenue: number }[];
  top: { id: string; name: string; qty: number; revenue: number }[];
}

const shortDay = (iso: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(new Date(`${iso}T12:00:00`));

function DayChart({ daily }: { daily: Stats['daily'] }) {
  const [metric, setMetric] = useState<'revenue' | 'orders'>('revenue');
  const vals = daily.map((d) => d[metric]);
  const max = Math.max(1, ...vals);
  const total = vals.reduce((a, b) => a + b, 0);
  const W = 560;
  const H = 150;
  const slot = W / Math.max(1, daily.length);
  const label = (v: number) => (metric === 'revenue' ? formatPrice(v) : `${v} ${v === 1 ? 'order' : 'orders'}`);
  return (
    <div className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-xl">Last 14 days</h3>
          <p className="micro">
            {metric === 'revenue' ? `${formatPrice(total)} in sales` : `${total} orders`}, cancelled orders left out
          </p>
        </div>
        <div className="flex gap-2" role="group" aria-label="Chart shows">
          <button type="button" className="chip !min-h-9" aria-pressed={metric === 'revenue'} onClick={() => setMetric('revenue')}>
            Sales
          </button>
          <button type="button" className="chip !min-h-9" aria-pressed={metric === 'orders'} onClick={() => setMetric('orders')}>
            Orders
          </button>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H + 22}`} className="mt-4 h-auto w-full" role="img" aria-label={`${metric === 'revenue' ? 'Sales' : 'Orders'} per day for the last ${daily.length} days. Total ${label(total)}.`}>
        <line x1="0" x2={W} y1={H} y2={H} stroke="var(--line)" />
        <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="var(--line)" strokeDasharray="3 5" />
        {daily.map((d, i) => {
          const v = d[metric];
          const h = v ? Math.max(4, (v / max) * (H - 12)) : 0;
          const x = i * slot + slot * 0.16;
          const last = i === daily.length - 1;
          return (
            <g key={d.day}>
              <title>{`${shortDay(d.day)}: ${label(v)}`}</title>
              <rect x={i * slot} y="0" width={slot} height={H} fill="transparent" />
              {v ? <rect x={x} y={H - h} width={slot * 0.68} height={h} rx="4" fill={last ? 'var(--color-gold-deep)' : 'var(--color-gold)'} /> : <rect x={x} y={H - 2} width={slot * 0.68} height="2" rx="1" fill="var(--color-moon)" />}
            </g>
          );
        })}
        <text x="0" y={H + 17} fontSize="12" fill="var(--muted)">
          {daily[0] ? shortDay(daily[0].day) : ''}
        </text>
        <text x={W} y={H + 17} fontSize="12" fill="var(--muted)" textAnchor="end">
          Today
        </text>
        <text x="0" y="11" fontSize="12" fill="var(--muted)">
          {label(max)}
        </text>
      </svg>
    </div>
  );
}

export function OverviewTab({ state, stats, failed, go, refresh }: { state: CatalogState; stats: Stats | null; failed: boolean; go: (t: Tab) => void; refresh: () => void }) {
  const sync = useSync();
  const settings = useSettings();
  const real = state.products.filter((p) => !p.sample).length;
  const samples = state.products.length - real;
  const low = state.products
    .filter((p) => p.stock <= 3)
    .sort((a, b) => a.stock - b.stock)
    .slice(0, 6);

  const checks: { ok: boolean; title: string; detail: string; to?: Tab; cta?: string }[] = [
    {
      ok: sync.database === 'postgres',
      title: 'Database connected',
      detail: sync.database === 'postgres' ? 'Orders, stock and pieces are saved in Neon Postgres.' : sync.database === 'local' ? 'This is the local test database. On Vercel, add a Neon Postgres database from the Storage tab.' : 'Add a Neon Postgres database from the Storage tab in Vercel, then redeploy.',
    },
    {
      ok: sync.configured && !sync.defaultPassword,
      title: 'Admin password set',
      detail: sync.configured && !sync.defaultPassword ? 'Only people with the password can open this screen.' : 'Set ADMIN_PASSWORD in the Vercel project settings and redeploy.',
    },
    {
      ok: sync.photos,
      title: 'Photo storage connected',
      detail: sync.photos ? 'Uploaded photos go to Vercel Blob and load fast everywhere.' : 'Add a Blob store from the Storage tab in Vercel so uploaded photos are not kept inside the shop data.',
    },
    {
      ok: real > 0,
      title: 'Real pieces in the shop',
      detail: real > 0 ? `${real} real ${real === 1 ? 'piece' : 'pieces'}${samples ? `, plus ${samples} samples you can remove` : ''}.` : 'The shop is showing sample pieces. Import the pieces from mehrora.com or add your own.',
      to: 'data',
      cta: 'Import pieces',
    },
    {
      ok: !!settings.whatsapp,
      title: 'WhatsApp number added',
      detail: settings.whatsapp ? 'Shoppers can message you from the product page, cart and order tracking.' : 'Add your WhatsApp number so shoppers can reach you in one tap and pay by link.',
      to: 'settings',
      cta: 'Open settings',
    },
    {
      ok: !!settings.phone || settings.address.length > 0,
      title: 'Contact details filled in',
      detail: settings.phone || settings.address.length ? 'The contact page and footer show them.' : 'Add a phone number and address so the contact page is complete.',
      to: 'settings',
      cta: 'Open settings',
    },
  ];
  const todo = checks.filter((c) => !c.ok).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Orders, 30 days" value={stats ? stats.orders30 : '–'} />
        <Stat label="Sales, 30 days" value={stats ? formatPrice(stats.revenue30) : '–'} />
        <Stat label="New orders to pack" value={stats ? stats.newOrders : '–'} sub={stats?.newOrders ? 'Open Orders to pack them' : undefined} />
        <Stat label="Newsletter sign-ups" value={stats ? stats.subscribers : '–'} />
      </div>

      <div className="flex flex-wrap gap-3">
        <Button size="sm" onClick={() => go('pieces')}>
          Add a piece
        </Button>
        <Button size="sm" variant="tonal" onClick={() => go('orders')}>
          Open orders
        </Button>
        <Button size="sm" variant="tonal" onClick={() => go('posters')}>
          Hang a poster
        </Button>
        <Button size="sm" variant="tonal" onClick={refresh}>
          Refresh the numbers
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        {stats ? (
          <DayChart daily={stats.daily} />
        ) : (
          <div className={cn(panel, 'grid min-h-48 place-items-center text-center text-dusk')} role="status">
            {failed ? (
              <div className="space-y-3">
                <p>The numbers could not be read. Your orders are safe.</p>
                <Button size="sm" variant="tonal" onClick={refresh}>
                  Try again
                </Button>
              </div>
            ) : (
              <p>Loading the numbers…</p>
            )}
          </div>
        )}
        <div className={panel}>
          <h3 className="font-display text-xl">Best sellers, 30 days</h3>
          {stats?.top.length ? (
            <ol className="mt-3 divide-y divide-mist">
              {stats.top.map((t) => (
                <li key={t.id} className="flex items-baseline justify-between gap-3 py-2 text-[0.9375rem]">
                  <span className="min-w-0 truncate">{t.name}</span>
                  <span className="tnum shrink-0 text-dusk">
                    {t.qty} sold, {formatPrice(t.revenue)}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-[0.9375rem] text-dusk">Nothing sold yet. Your best sellers show here once orders come in.</p>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className={panel}>
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-xl">Running low</h3>
            <button type="button" onClick={() => go('stock')} className="text-sm font-medium underline underline-offset-4 hover:text-gold-deep">
              Open stock
            </button>
          </div>
          {low.length ? (
            <ul className="mt-3 divide-y divide-mist">
              {low.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-[0.9375rem]">
                  <span className="min-w-0 truncate">{p.name}</span>
                  <span className={cn('tnum shrink-0 rounded-full px-2 py-0.5 text-sm font-medium', p.stock === 0 ? 'bg-ruby text-white' : 'bg-[#fdf0f3] text-ruby')}>{p.stock === 0 ? 'Sold out' : `${p.stock} left`}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[0.9375rem] text-dusk">Every piece has more than 3 in stock.</p>
          )}
        </div>

        <div className={panel}>
          <h3 className="font-display text-xl">{todo ? `Before you go live: ${todo} to do` : 'Ready to go live'}</h3>
          <ul className="mt-3 space-y-3">
            {checks.map((c) => (
              <li key={c.title} className="flex gap-3 text-[0.9375rem]">
                <span className={cn('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full', c.ok ? 'bg-[#2a9d6a] text-white' : 'bg-[#fdf0f3] text-ruby')}>{c.ok ? <IconCheck size={12} /> : <IconAlert size={12} />}</span>
                <span className="min-w-0">
                  <span className="font-medium">{c.title}</span>
                  <span className="block text-dusk">{c.detail}</span>
                  {!c.ok && c.to ? (
                    <button type="button" onClick={() => go(c.to!)} className="mt-0.5 text-sm font-semibold underline underline-offset-4 hover:text-gold-deep">
                      {c.cta}
                    </button>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
