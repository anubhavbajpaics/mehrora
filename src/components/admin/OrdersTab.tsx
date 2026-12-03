'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { IconWhatsapp } from '@/components/ui/Icon';
import { site } from '@/config/site';
import { metalMeta, stoneMeta } from '@/data/meta';
import type { OrderStatus, StoreOrder } from '@/data/types';
import { cleanPhone, whatsappLink } from '@/lib/order';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { useUI } from '@/store';
import { api, loadAdmin } from '@/store/admin';
import { useSettings } from '@/store/catalog';
import { download } from './download';
import { Empty, FormError, panel } from './ui';

export const STATUSES: { value: OrderStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'packed', label: 'Packed' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];
const tone: Record<OrderStatus, string> = {
  new: 'bg-night text-gold-hi',
  packed: 'bg-moon text-night',
  shipped: 'bg-gold text-night',
  delivered: 'bg-[#e6f4ee] text-[#1d6b4a]',
  cancelled: 'bg-veil text-dusk line-through',
};

const safe = (v: string | number) => {
  const s = String(v);
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
};
function toCsv(list: StoreOrder[]) {
  const head = ['Order', 'Placed', 'Status', 'Name', 'Phone', 'Email', 'Address', 'City', 'State', 'Pincode', 'Payment', 'Coupon', 'Items', 'Subtotal', 'Discount', 'Shipping', 'Total'];
  const q = (v: string | number) => `"${safe(v).replace(/"/g, '""')}"`;
  const rows = list.map((o) => [o.id, o.placedAt, o.status, o.name, o.phone, o.email, [o.address.line1, o.address.line2].filter(Boolean).join(', '), o.address.city, o.address.state, o.address.pincode, o.payment, o.coupon ?? '', o.lines.map((l) => `${l.qty} x ${l.name}`).join('; '), o.subtotal, o.discount, o.shipping, o.total]);
  return [head, ...rows].map((r) => r.map(q).join(',')).join('\n');
}
const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(d);
};
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const paymentText = (p: string) => (p === 'cod' ? 'Cash on delivery' : p === 'link' ? 'UPI or card link' : p);

/** The parcel slip: ship-to address, what goes in the box, what to collect. */
function printSlip(o: StoreOrder) {
  const w = window.open('', '_blank', 'width=760,height=900');
  if (!w) return false;
  const a = o.address;
  const due = o.payment === 'cod' ? `<p class="due">Collect on delivery: ${esc(formatPrice(o.total))}</p>` : `<p class="due">Paid by link. Nothing to collect.</p>`;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(o.id)}</title><style>
    body{font:14px/1.5 system-ui,Segoe UI,Arial,sans-serif;color:#16120f;margin:32px}
    h1{font:400 28px Georgia,serif;margin:0 0 2px} .id{color:#6b6256;margin:0 0 20px}
    .to{border:2px solid #16120f;border-radius:12px;padding:14px 16px;margin:0 0 18px;font-size:16px}
    table{width:100%;border-collapse:collapse;margin:8px 0} td,th{padding:6px 0;border-bottom:1px solid #ddd;text-align:left;vertical-align:top} td:last-child,th:last-child{text-align:right}
    .tot td{border:0;padding:2px 0} .due{font-size:18px;font-weight:700;margin:14px 0} .gift{background:#f7efd8;border-radius:10px;padding:10px 12px;margin-top:14px}
  </style></head><body>
    <h1>${esc(site.name)}</h1><p class="id">Order ${esc(o.id)} placed ${esc(when(o.placedAt))}</p>
    <div class="to"><strong>${esc(a.name)}</strong><br>${esc(a.line1)}${a.line2 ? `<br>${esc(a.line2)}` : ''}<br>${esc(a.city)}, ${esc(a.state)} ${esc(a.pincode)}<br>Phone ${esc(a.phone)}</div>
    <table><thead><tr><th>Piece</th><th>Qty</th></tr></thead><tbody>${o.lines.map((l) => `<tr><td>${esc(l.name)}<br><small>${esc(metalMeta[l.metal]?.short ?? l.metal)}, ${esc(stoneMeta[l.stone]?.name ?? l.stone)}${l.size ? `, size ${esc(l.size)}` : ''}</small></td><td>${l.qty}</td></tr>`).join('')}</tbody></table>
    <table class="tot"><tr><td>Items</td><td>${esc(formatPrice(o.subtotal))}</td></tr>${o.discount ? `<tr><td>Discount${o.coupon ? ` (${esc(o.coupon)})` : ''}</td><td>−${esc(formatPrice(o.discount))}</td></tr>` : ''}<tr><td>Delivery</td><td>${o.shipping ? esc(formatPrice(o.shipping)) : 'Free'}</td></tr><tr><td><strong>Total</strong></td><td><strong>${esc(formatPrice(o.total))}</strong></td></tr></table>
    ${due}${o.gift ? `<div class="gift"><strong>Gift order.</strong> Do not include the price slip.${o.giftNote ? `<br>Note to write: “${esc(o.giftNote)}”` : ''}</div>` : ''}
    <script>window.onload=function(){window.print()}<\/script></body></html>`);
  w.document.close();
  return true;
}

function message(o: StoreOrder, days: string) {
  const first = (o.name || 'there').split(' ')[0];
  const head = `Hi ${first}, this is ${site.name}.`;
  switch (o.status) {
    case 'packed':
      return `${head} Your order ${o.id} is packed and goes out for delivery shortly.`;
    case 'shipped':
      return `${head} Your order ${o.id} has been shipped and should reach you in ${days}. Track it any time at ${typeof window !== 'undefined' ? window.location.origin : site.url}/track`;
    case 'delivered':
      return `${head} Your order ${o.id} is marked delivered. We hope you love it. If anything is not right, reply here and we will sort it out.`;
    case 'cancelled':
      return `${head} Your order ${o.id} has been cancelled. If this is a surprise, reply here and we will help.`;
    default:
      return o.payment === 'link' ? `${head} Thank you for your order ${o.id} (${formatPrice(o.total)}). Here is your secure UPI or card payment link: ` : `${head} Thank you for your order ${o.id} (${formatPrice(o.total)}). We are packing it now and will share the tracking details soon.`;
  }
}

export function OrdersTab({ onChange }: { onChange: () => void }) {
  const toast = useUI((s) => s.toast);
  const settings = useSettings();
  const [orders, setOrders] = useState<StoreOrder[] | null>(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | OrderStatus>('all');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api<{ orders: StoreOrder[] }>('/api/admin/orders');
      setOrders(d.orders);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read the orders.');
    }
  }, []);
  useEffect(() => {
    void load();
    const t = window.setInterval(() => void load(), 45_000);
    return () => window.clearInterval(t);
  }, [load]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders?.length ?? 0 };
    for (const o of orders ?? []) c[o.status] = (c[o.status] ?? 0) + 1;
    return c;
  }, [orders]);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (orders ?? []).filter((o) => (filter === 'all' || o.status === filter) && (!t || `${o.id} ${o.name} ${o.phone} ${o.city} ${o.email}`.toLowerCase().includes(t)));
  }, [orders, filter, q]);

  async function setStatus(o: StoreOrder, status: OrderStatus) {
    if (status === o.status) return;
    const before = orders;
    setBusy(o.id);
    setOrders((cur) => cur?.map((x) => (x.id === o.id ? { ...x, status } : x)) ?? cur);
    try {
      await api(`/api/admin/orders/${encodeURIComponent(o.id)}`, { method: 'PATCH', body: { status } });
      toast(status === 'cancelled' ? `Order ${o.id} cancelled. Its pieces are back in stock.` : `Order ${o.id} marked ${STATUSES.find((s) => s.value === status)?.label.toLowerCase()}.`);
      onChange();
      if (status === 'cancelled' || o.status === 'cancelled') void loadAdmin(); // stock changed
    } catch (e) {
      setOrders(before);
      setError(e instanceof Error ? e.message : 'Could not change the status.');
    } finally {
      setBusy(null);
    }
  }

  if (error && !orders) return <FormError>{error}</FormError>;
  if (!orders) return <p className="text-dusk">Loading the orders…</p>;
  if (!orders.length) return <Empty title="No orders yet">Orders from the checkout show up here, newest first. Place a test order from the shop to see how it works.</Empty>;

  const sales = orders.filter((o) => o.status !== 'cancelled').reduce((n, o) => n + o.total, 0);
  const days = `${settings.deliveryDays[0]} to ${settings.deliveryDays[1]} working days`;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {[
          ['Orders', String(orders.length)],
          ['New', String(counts.new ?? 0)],
          ['Sales', formatPrice(sales)],
        ].map(([k, v]) => (
          <div key={k} className={cn(panel, '!p-3 sm:!p-4')}>
            <p className="text-sm text-dusk">{k}</p>
            <p className="tnum font-sans text-xl font-semibold">{v}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter orders">
          {[{ value: 'all', label: 'All' }, ...STATUSES].map((s) => (
            <button key={s.value} type="button" className="chip" aria-pressed={filter === s.value} onClick={() => setFilter(s.value as typeof filter)}>
              {s.label} <span className="tnum opacity-70">{counts[s.value] ?? 0}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="ord-q" className="sr-only">
            Search orders
          </label>
          <input id="ord-q" type="search" className="field !min-h-0 !w-52 !py-2.5" placeholder="Name, phone or order" value={q} onChange={(e) => setQ(e.target.value)} />
          <Button variant="tonal" size="sm" onClick={() => void load()}>
            Refresh
          </Button>
          <Button variant="tonal" size="sm" onClick={() => download(`mehrora-orders-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(orders), 'text/csv')}>
            Download as a spreadsheet
          </Button>
        </div>
      </div>
      <p className="micro">Cancelling an order puts its pieces back on the shelf. The list refreshes by itself every minute.</p>
      <FormError>{error}</FormError>

      {list.length === 0 ? (
        <Empty title="Nothing matches">Try another status or clear the search.</Empty>
      ) : (
        <ul className="grid gap-3">
          {list.map((o) => {
            const ten = cleanPhone(o.phone);
            return (
              <li key={o.id} className={panel}>
                <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                  <div className="min-w-0">
                    <p className="font-display text-xl leading-tight">
                      {o.name} <span className="tnum font-sans text-sm text-dusk">{o.id}</span>
                    </p>
                    <p className="mt-0.5 text-sm text-dusk">
                      {when(o.placedAt)}, {o.address.city}, {paymentText(o.payment)}
                      {o.coupon ? `, code ${o.coupon}` : ''}
                    </p>
                    <p className="mt-1 text-[0.9375rem]">
                      {o.address.line1}
                      {o.address.line2 ? `, ${o.address.line2}` : ''}, {o.address.city}, {o.address.state} {o.address.pincode}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className={cn('rounded-full px-3 py-1 text-sm font-semibold', tone[o.status])}>{STATUSES.find((s) => s.value === o.status)?.label}</span>
                    <label className="sr-only" htmlFor={`st-${o.id}`}>
                      Change status of order {o.id}
                    </label>
                    <select id={`st-${o.id}`} className="field !w-auto !min-h-0 !py-2" value={o.status} disabled={busy === o.id} onChange={(e) => void setStatus(o, e.target.value as OrderStatus)}>
                      {STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <ul className="mt-3 divide-y divide-mist border-t border-mist text-[0.9375rem]">
                  {o.lines.map((l, i) => (
                    <li key={`${l.id}-${i}`} className="flex justify-between gap-4 py-1.5">
                      <span className="min-w-0">
                        <span className="tnum">{l.qty} ×</span> {l.name}
                        <span className="text-sm text-dusk">
                          {' '}
                          ({metalMeta[l.metal]?.short ?? l.metal}, {stoneMeta[l.stone]?.name ?? l.stone}
                          {l.size ? `, size ${l.size}` : ''})
                        </span>
                      </span>
                      <span className="tnum shrink-0">{formatPrice(l.unit * l.qty)}</span>
                    </li>
                  ))}
                </ul>
                {o.gift ? (
                  <p className="mt-2 rounded-xl bg-gold-hi/50 px-3 py-2 text-sm">
                    <strong>Gift order.</strong> Leave out the price slip.{o.giftNote ? ` Note to write: “${o.giftNote}”` : ''}
                  </p>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <a href={`tel:${o.phone.replace(/[^\d+]/g, '')}`} className="btn btn-tonal btn-sm">
                      Call {o.phone}
                    </a>
                    {ten ? (
                      <a href={whatsappLink(`91${ten}`, message(o, days))} target="_blank" rel="noopener noreferrer" className="btn btn-tonal btn-sm">
                        <IconWhatsapp size={16} /> Message
                      </a>
                    ) : null}
                    <button type="button" className="btn btn-tonal btn-sm" onClick={() => !printSlip(o) && setError('Your browser blocked the print window. Allow pop-ups for this site and try again.')}>
                      Print slip
                    </button>
                  </div>
                  <p className="tnum flex flex-wrap justify-end gap-x-5 text-sm text-dusk">
                    <span>Items {formatPrice(o.subtotal)}</span>
                    {o.discount ? <span>Discount −{formatPrice(o.discount)}</span> : null}
                    <span>Delivery {o.shipping ? formatPrice(o.shipping) : 'Free'}</span>
                    <span className="font-semibold text-night">Total {formatPrice(o.total)}</span>
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
