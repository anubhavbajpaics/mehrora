import type { CatalogState, Metal, OrderStatus, Product, Stone, StoreOrder, StoreOrderLine } from '@/data/types';
import { metalMeta, stoneMeta } from '@/data/meta';
import { priceFor } from '@/data/model';
import { reduce, type Op } from '@/data/ops';
import { seedState } from '@/data/seed';
import { DEFAULT_SETTINGS, sanitizeSettings, type SiteSettings } from '@/data/settings';
import { cleanPhone, isWelcomeCode, priceCart, type PaymentMethod } from '@/lib/order';
import { dbMode, q, tx, type Stmt } from './db';

/* ───────────────────────────── reading ───────────────────────────── */

const j = (v: unknown) => JSON.stringify(v);

async function readState(): Promise<CatalogState> {
  const [rooms, shelves, products, promos] = await Promise.all([
    q<{ data: any }>('select data from mr_rooms order by pos, id'),
    q<{ data: any }>('select data from mr_shelves order by pos, id'),
    q<{ data: any; stock: number }>('select data, stock from mr_products order by created_at, id'),
    q<{ data: any }>('select data from mr_promos order by pos, id'),
  ]);
  return {
    v: 1,
    rooms: rooms.map((r) => r.data),
    shelves: shelves.map((r) => r.data),
    products: products.map((r) => ({ ...r.data, stock: r.stock }) as Product),
    promos: promos.map((r) => r.data),
    orders: [],
  };
}

/** SQL that makes the tables match `after`, touching only what changed. */
function diff(before: CatalogState | null, after: CatalogState): Stmt[] {
  const out: Stmt[] = [];
  const table = (name: 'mr_rooms' | 'mr_shelves' | 'mr_promos', a: { id: string }[] | undefined, b: { id: string }[]) => {
    if (a && j(a) === j(b)) return;
    if (b.length) {
      out.push({
        text: `insert into ${name} (id, pos, data) select r.id, r.pos, r.data from jsonb_to_recordset($1::jsonb) as r(id text, pos int, data jsonb)
               on conflict (id) do update set pos = excluded.pos, data = excluded.data`,
        params: [j(b.map((x, i) => ({ id: x.id, pos: i, data: x })))],
      });
    }
    out.push({ text: `delete from ${name} where id not in (select jsonb_array_elements_text($1::jsonb))`, params: [j(b.map((x) => x.id))] });
  };
  table('mr_rooms', before?.rooms, after.rooms);
  table('mr_shelves', before?.shelves, after.shelves);
  table('mr_promos', before?.promos, after.promos);
  const was = new Map((before?.products ?? []).map((p) => [p.id, j(p)]));
  const changed = after.products.filter((p) => was.get(p.id) !== j(p));
  if (changed.length) {
    out.push({
      text: `insert into mr_products (id, slug, stock, data)
             select p.id, p.slug, p.stock, p.data from jsonb_to_recordset($1::jsonb) as p(id text, slug text, stock int, data jsonb)
             on conflict (id) do update set slug = excluded.slug, stock = excluded.stock, data = excluded.data, updated_at = now()`,
      params: [j(changed.map(({ stock, ...rest }) => ({ id: rest.id, slug: rest.slug, stock, data: rest })))],
    });
  }
  const keep = new Set(after.products.map((p) => p.id));
  const gone = (before?.products ?? []).filter((p) => !keep.has(p.id)).map((p) => p.id);
  if (gone.length) out.push({ text: 'delete from mr_products where id in (select jsonb_array_elements_text($1::jsonb))', params: [j(gone)] });
  return out;
}

/**
 * First run on an empty database: put the sample shop in so the site is not blank. This happens once: it is written
 * down, so a shop whose owner later removes every room or piece is not filled with samples again.
 */
async function ensureSeeded() {
  if ((await q("select 1 from mr_kv where key = 'seeded'")).length) return;
  const [{ n }] = await q<{ n: number }>('select (select count(*) from mr_rooms)::int + (select count(*) from mr_products)::int as n');
  const stmts: Stmt[] = n === 0 ? diff(null, seedState()) : [];
  stmts.push({ text: "insert into mr_kv (key, value) values ('seeded', 'true'::jsonb) on conflict (key) do nothing" });
  await tx(stmts);
}

export async function readSettings(): Promise<SiteSettings> {
  const rows = await q<{ value: unknown }>("select value from mr_kv where key = 'settings'");
  return rows.length ? sanitizeSettings(rows[0].value) : DEFAULT_SETTINGS;
}

export async function saveSettings(raw: unknown): Promise<SiteSettings> {
  const s = sanitizeSettings(raw);
  await q(`insert into mr_kv (key, value) values ('settings', $1::jsonb) on conflict (key) do update set value = excluded.value, updated_at = now()`, [j(s)]);
  return s;
}

export interface PublicData {
  catalog: CatalogState;
  settings: SiteSettings;
  /** 'db' = read from the database. 'sample' = built-in sample shop (no database yet, or it could not be reached). */
  source: 'db' | 'sample';
}

export const samplePublicData = (): PublicData => ({ catalog: seedState(), settings: DEFAULT_SETTINGS, source: 'sample' });

/**
 * Read the shop for visitors. A glitch (a sleeping database waking up, two first visits setting up at once) is retried
 * before giving up. A failure is thrown, never turned into the sample shop, so nothing downstream can remember it.
 */
export async function loadPublicData(): Promise<PublicData> {
  if (dbMode() === 'none') return samplePublicData();
  let last: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, attempt === 1 ? 400 : 1200));
    try {
      await ensureSeeded();
      const [catalog, settings] = await Promise.all([readState(), readSettings()]);
      return { catalog, settings, source: 'db' };
    } catch (e) {
      last = e;
      console.error(`[mehrora] database read failed (try ${attempt + 1} of 3):`, e instanceof Error ? e.message : e);
    }
  }
  throw last instanceof Error ? last : new Error('The database could not be read.');
}

/** Fresh read for the admin (never cached). */
export async function loadAdminCatalog(): Promise<CatalogState> {
  if (dbMode() === 'none') return seedState();
  await ensureSeeded();
  return readState();
}

/* ───────────────────────────── admin changes ───────────────────────────── */

export const NO_DB = 'No database is connected yet. In Vercel, open Storage and connect Neon Postgres, then redeploy.';

export async function applyOps(ops: Op[]): Promise<{ ok: true; state: CatalogState } | { ok: false; error: string; index: number }> {
  if (dbMode() === 'none') return { ok: false, error: NO_DB, index: 0 };
  await ensureSeeded();
  const before = await readState();
  let state = before;
  for (let i = 0; i < ops.length; i++) {
    const r = reduce(state, ops[i]);
    if (!r.result.ok) return { ok: false, error: r.result.error, index: i };
    state = r.state;
  }
  await tx(diff(before, state));
  return { ok: true, state };
}

/* ───────────────────────────── orders ───────────────────────────── */

export interface OrderInput {
  lines: { id: string; metal: Metal; stone: Stone; size?: string; qty: number }[];
  customer: { name: string; phone: string; email: string; line1: string; line2?: string; pincode: string; city: string; state: string };
  payment: PaymentMethod;
  gift?: boolean;
  giftNote?: string;
  coupon?: string;
}
export type OrderResult = { ok: true; order: StoreOrder } | { ok: false; error: string; field?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

export async function placeOrder(input: OrderInput): Promise<OrderResult> {
  if (dbMode() === 'none') return { ok: false, error: NO_DB };
  await ensureSeeded();
  const settings = await readSettings();

  const c = input.customer ?? ({} as OrderInput['customer']);
  const name = clip(c.name, 80);
  const phone = cleanPhone(clip(c.phone, 20));
  const email = clip(c.email, 120).toLowerCase();
  const line1 = clip(c.line1, 160);
  const line2 = clip(c.line2, 160);
  const pincode = clip(c.pincode, 6);
  const city = clip(c.city, 60);
  const state = clip(c.state, 60);
  if (name.length < 2) return { ok: false, error: 'Enter your full name.', field: 'name' };
  if (!phone) return { ok: false, error: 'Enter a 10 digit mobile number.', field: 'phone' };
  if (!EMAIL.test(email)) return { ok: false, error: 'Enter a valid email address.', field: 'email' };
  if (line1.length < 5) return { ok: false, error: 'Enter your house number and street.', field: 'line1' };
  if (!/^\d{6}$/.test(pincode)) return { ok: false, error: 'Enter a 6 digit pincode.', field: 'pincode' };
  if (!city || !state) return { ok: false, error: 'Enter your city and state.', field: 'city' };
  if (input.payment !== 'cod' && input.payment !== 'link') return { ok: false, error: 'Pick a payment method.' };
  if (!Array.isArray(input.lines) || !input.lines.length || input.lines.length > 40) return { ok: false, error: 'Your bag is empty.' };

  // merge duplicate lines, validate quantities
  const merged = new Map<string, OrderInput['lines'][number]>();
  for (const l of input.lines) {
    const qty = Math.round(Number(l.qty));
    if (!l || typeof l.id !== 'string' || !(qty >= 1 && qty <= 9)) return { ok: false, error: 'Something in your bag is not valid. Refresh and try again.' };
    if (!(l.metal in metalMeta) || !(l.stone in stoneMeta)) return { ok: false, error: 'Something in your bag is not valid. Refresh and try again.' };
    const key = [l.id, l.metal, l.stone, l.size ?? ''].join('|');
    const have = merged.get(key);
    if (have) have.qty = Math.min(9, have.qty + qty);
    else merged.set(key, { id: l.id, metal: l.metal, stone: l.stone, size: l.size ? clip(l.size, 12) : undefined, qty });
  }
  const wanted = [...merged.values()];
  const ids = [...new Set(wanted.map((l) => l.id))];
  const rows = await q<{ data: any; stock: number }>('select data, stock from mr_products where id in (select jsonb_array_elements_text($1::jsonb))', [j(ids)]);
  const byId = new Map(rows.map((r) => [r.data.id as string, { ...r.data, stock: r.stock } as Product]));

  const need = new Map<string, number>();
  const lines: StoreOrderLine[] = [];
  for (const l of wanted) {
    const p = byId.get(l.id);
    if (!p) return { ok: false, error: 'A piece in your bag is no longer sold. Remove it and try again.' };
    if (!p.metals.includes(l.metal) || !p.stones.includes(l.stone)) return { ok: false, error: `${p.name} is not available in that finish.` };
    need.set(p.id, (need.get(p.id) ?? 0) + l.qty);
    lines.push({ id: p.id, name: p.name, metal: l.metal, stone: l.stone, size: l.size, qty: l.qty, unit: priceFor(p, l.metal, l.stone) });
  }
  for (const [id, n] of need) {
    const p = byId.get(id)!;
    if (p.stock < n) return { ok: false, error: p.stock <= 0 ? `${p.name} just sold out.` : `Only ${p.stock} of ${p.name} left.` };
  }

  // welcome code: newsletter members, first order only
  let coupon: { code: string; percent: number } | null = null;
  const code = clip(input.coupon, 24);
  if (code) {
    if (!isWelcomeCode(code, settings)) return { ok: false, error: 'That code is not valid.', field: 'coupon' };
    const joined = await q('select 1 from mr_subscribers where email = $1', [email]);
    if (!joined.length) return { ok: false, error: `${settings.welcomeCode} is for newsletter members. Join with this email first, or remove the code.`, field: 'coupon' };
    const before = await q("select 1 from mr_orders where (email = $1 or phone = $2) and status <> 'cancelled' limit 1", [email, phone]);
    if (before.length) return { ok: false, error: `${settings.welcomeCode} works on a first order only.`, field: 'coupon' };
    coupon = { code: settings.welcomeCode, percent: settings.welcomePercent };
  }

  const subtotal = lines.reduce((n, l) => n + l.unit * l.qty, 0);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const price = priceCart(subtotal, count, settings, coupon);
  if (input.payment === 'cod' && (!settings.codEnabled || price.total > settings.codMax)) {
    return { ok: false, error: settings.codEnabled ? `Cash on delivery is available up to ₹${settings.codMax.toLocaleString('en-IN')}. Choose the payment link instead.` : 'Cash on delivery is not available right now.', field: 'payment' };
  }

  const order = {
    name,
    phone,
    email,
    city,
    address: { name, phone, line1, line2: line2 || undefined, pincode, city, state },
    payment: input.payment,
    gift: !!input.gift,
    giftNote: input.gift ? clip(input.giftNote, 200) || undefined : undefined,
    coupon: coupon?.code,
    lines,
    subtotal: price.subtotal,
    discount: price.discount,
    shipping: price.shipping,
    total: price.total,
  };
  const stockLines = [...need.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([id, qty]) => ({ id, qty }));
  try {
    const [row] = await q<{ id: string }>('select mr_place_order($1::jsonb, $2::jsonb) as id', [j(stockLines), j(order)]);
    const [saved] = await q<{ data: StoreOrder }>('select data from mr_orders where id = $1', [row.id]);
    return { ok: true, order: saved.data };
  } catch (e) {
    const m = /out_of_stock:([\w-]+)/.exec(e instanceof Error ? e.message : String(e));
    if (m) return { ok: false, error: `${byId.get(m[1])?.name ?? 'A piece'} just sold out. Update your bag and try again.` };
    throw e;
  }
}

export async function listOrders(limit = 500): Promise<StoreOrder[]> {
  if (dbMode() === 'none') return [];
  const rows = await q<{ data: StoreOrder }>('select data from mr_orders order by placed_at desc limit $1', [limit]);
  return rows.map((r) => r.data);
}

export const ORDER_STATUSES: OrderStatus[] = ['new', 'packed', 'shipped', 'delivered', 'cancelled'];

export async function setOrderStatus(id: string, status: OrderStatus): Promise<StoreOrder | null> {
  if (!ORDER_STATUSES.includes(status)) return null;
  const rows = await q<{ d: StoreOrder | null }>('select mr_set_order_status($1, $2) as d', [id, status]);
  return rows[0]?.d ?? null;
}

/** What a shopper may see when they look an order up: no address, no email. */
export async function trackOrder(id: string, phoneRaw: string) {
  if (dbMode() === 'none') return null;
  const phone = cleanPhone(phoneRaw);
  if (!phone || !id.trim()) return null;
  const rows = await q<{ data: StoreOrder }>('select data from mr_orders where upper(id) = upper($1) and phone = $2', [id.trim().replace(/^#/, ''), phone]);
  const o = rows[0]?.data;
  if (!o) return null;
  return { id: o.id, placedAt: o.placedAt, status: o.status, city: o.city, payment: o.payment, lines: o.lines, subtotal: o.subtotal, discount: o.discount, shipping: o.shipping, total: o.total };
}

/* ───────────────────────────── newsletter ───────────────────────────── */

export async function subscribe(emailRaw: string, source = 'site'): Promise<{ ok: true; code: string; percent: number } | { ok: false; error: string }> {
  const email = clip(emailRaw, 120).toLowerCase();
  if (!EMAIL.test(email)) return { ok: false, error: 'Enter a valid email address.' };
  if (dbMode() === 'none') return { ok: false, error: NO_DB };
  await q('insert into mr_subscribers (email, source) values ($1, $2) on conflict (email) do nothing', [email, clip(source, 20) || 'site']);
  const s = await readSettings();
  return { ok: true, code: s.welcomeCode, percent: s.welcomePercent };
}

export async function listSubscribers(): Promise<{ email: string; createdAt: string; source: string }[]> {
  if (dbMode() === 'none') return [];
  const rows = await q<{ email: string; created_at: string | Date; source: string }>('select email, created_at, source from mr_subscribers order by created_at desc limit 5000');
  return rows.map((r) => ({ email: r.email, createdAt: new Date(r.created_at).toISOString(), source: r.source }));
}

/* ───────────────────────────── dashboard ───────────────────────────── */

export interface DashboardStats {
  orders30: number;
  revenue30: number;
  newOrders: number;
  subscribers: number;
  daily: { day: string; orders: number; revenue: number }[];
  top: { id: string; name: string; qty: number; revenue: number }[];
}

export async function dashboardStats(): Promise<DashboardStats> {
  if (dbMode() === 'none') return { orders30: 0, revenue30: 0, newOrders: 0, subscribers: 0, daily: [], top: [] };
  const [tot, news, subs, daily, top] = await Promise.all([
    q<{ n: number; r: number }>("select count(*)::int as n, coalesce(sum((data->>'total')::numeric), 0)::float as r from mr_orders where status <> 'cancelled' and placed_at > now() - interval '30 days'"),
    q<{ n: number }>("select count(*)::int as n from mr_orders where status = 'new'"),
    q<{ n: number }>('select count(*)::int as n from mr_subscribers'),
    q<{ day: string; n: number; r: number }>(
      `select to_char(d.day, 'YYYY-MM-DD') as day, count(o.id)::int as n, coalesce(sum((o.data->>'total')::numeric), 0)::float as r
       from generate_series((now() - interval '13 days')::date, now()::date, interval '1 day') as d(day)
       left join mr_orders o on o.placed_at::date = d.day::date and o.status <> 'cancelled'
       group by d.day order by d.day`,
    ),
    q<{ id: string; name: string; qty: number; rev: number }>(
      `select l->>'id' as id, max(l->>'name') as name, sum((l->>'qty')::int)::int as qty, sum((l->>'qty')::int * (l->>'unit')::numeric)::float as rev
       from mr_orders o, jsonb_array_elements(o.data->'lines') l
       where o.status <> 'cancelled' and o.placed_at > now() - interval '30 days'
       group by l->>'id' order by qty desc, rev desc limit 5`,
    ),
  ]);
  return {
    orders30: tot[0]?.n ?? 0,
    revenue30: Math.round(tot[0]?.r ?? 0),
    newOrders: news[0]?.n ?? 0,
    subscribers: subs[0]?.n ?? 0,
    daily: daily.map((d) => ({ day: d.day, orders: d.n, revenue: Math.round(d.r) })),
    top: top.map((t) => ({ id: t.id, name: t.name, qty: t.qty, revenue: Math.round(t.rev) })),
  };
}
