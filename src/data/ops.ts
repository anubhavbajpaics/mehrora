import type { CatalogState, Product, Promo, Room, Shelf } from './types';
import { MAX_ROOMS, productsOnShelf, roomFreeUnits, shelfCapacity, slugify, uniqueSlug } from './model';
import { kindCategory } from './meta';
import { seedPromos, seedState } from './seed';

/**
 * Every change to the shop is one of these operations. The browser applies them straight away (so the admin
 * feels instant) and sends the same operation to the server, which runs the very same `reduce` against what is
 * in the database before saving. One set of rules, two places.
 */

export type Result = { ok: true } | { ok: false; error: string };
const ok: Result = { ok: true };
const fail = (error: string): Result => ({ ok: false, error });

export type Op =
  | { t: 'product.upsert'; input: Product }
  | { t: 'product.delete'; id: string }
  | { t: 'product.stock'; id: string; set?: number; delta?: number }
  | { t: 'product.move'; id: string; shelfId: string | null }
  | { t: 'product.nudge'; id: string; dir: -1 | 1 }
  | { t: 'products.bulk'; items: Product[]; replaceSamples?: boolean }
  | { t: 'products.clearSamples' }
  | { t: 'room.upsert'; input: Omit<Room, 'id'> & { id?: string } }
  | { t: 'room.delete'; id: string }
  | { t: 'room.move'; id: string; dir: -1 | 1 }
  | { t: 'shelf.upsert'; input: Omit<Shelf, 'id'> & { id?: string } }
  | { t: 'shelf.delete'; id: string }
  | { t: 'shelf.move'; id: string; dir: -1 | 1 }
  | { t: 'promo.upsert'; input: Omit<Promo, 'id'> & { id?: string } }
  | { t: 'promo.delete'; id: string }
  | { t: 'promo.move'; id: string; dir: -1 | 1 }
  | { t: 'catalog.replace'; state: CatalogState }
  | { t: 'catalog.reset' };

export const PROMO_PLACES = ['lobby', 'hall', 'end'];

const clampInt = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(Number.isFinite(n) ? n : lo)));
const nextPos = (list: Product[], shelfId: string | null) => Math.max(-1, ...list.filter((p) => p.shelfId === shelfId).map((p) => p.pos ?? 0)) + 1;

/** Accepts anything that looks like a catalogue (an old export, a restore file) and fills in what is missing. */
export function sanitizeCatalog(raw: unknown): CatalogState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<CatalogState>;
  if (r.v !== 1 || !Array.isArray(r.rooms) || !Array.isArray(r.shelves) || !Array.isArray(r.products)) return null;
  if (!r.rooms.length) return null;
  const promos = Array.isArray(r.promos)
    ? r.promos.filter((x): x is Promo => !!x && typeof x === 'object' && typeof x.id === 'string' && typeof x.where === 'string' && typeof x.style === 'string' && !!x.link && typeof x.link === 'object')
    : seedPromos();
  const products = r.products
    .filter((p): p is Product => !!p && typeof p === 'object' && typeof p.id === 'string' && typeof p.name === 'string' && typeof p.price === 'number')
    .map((p) => ({ ...p, audience: p.audience ?? 'women', tags: Array.isArray(p.tags) ? p.tags : [], occasions: Array.isArray(p.occasions) ? p.occasions : [], story: Array.isArray(p.story) ? p.story : [] }));
  return { v: 1, rooms: r.rooms, shelves: r.shelves, products, promos, orders: [] };
}

/** First wall or table in the piece's room that still has a free slot. */
export function freeShelfFor(state: Pick<CatalogState, 'shelves' | 'products'>, roomId: string, skipId?: string): string | null {
  const shelves = state.shelves.filter((s) => s.roomId === roomId);
  for (const s of shelves) {
    const held = state.products.filter((p) => p.shelfId === s.id && p.id !== skipId).length;
    if (held < shelfCapacity(s)) return s.id;
  }
  return null;
}

export function reduce(s: CatalogState, op: Op): { state: CatalogState; result: Result } {
  const done = (state: CatalogState): { state: CatalogState; result: Result } => ({ state, result: ok });
  const bad = (error: string) => ({ state: s, result: fail(error) });

  switch (op.t) {
    /* ───────────── products ───────────── */
    case 'product.upsert': {
      const input = op.input;
      if (!input.name.trim()) return bad('Give the piece a name.');
      if (!(input.price > 0)) return bad('Enter a selling price above zero.');
      if (!input.metals.length) return bad('Pick at least one finish.');
      if (!input.stones.length) return bad('Pick at least one colour (or plain metal).');
      if (!s.rooms.some((r) => r.id === input.roomId)) return bad('Pick a room for this piece.');
      const existing = s.products.find((p) => p.id === input.id);
      let shelfId = input.shelfId;
      if (shelfId) {
        const shelf = s.shelves.find((x) => x.id === shelfId);
        if (!shelf) shelfId = null;
        else {
          const onIt = s.products.filter((p) => p.shelfId === shelfId && p.id !== input.id).length;
          if (onIt >= shelfCapacity(shelf)) return bad(`${shelf.name} is full (${onIt} of ${shelfCapacity(shelf)}). Pick another shelf, add a plank, or leave it in the stockroom.`);
        }
      }
      const slug = existing ? existing.slug : uniqueSlug(s.products, input.name);
      const next: Product = {
        ...input,
        id: existing ? existing.id : slug,
        slug,
        name: input.name.trim(),
        category: kindCategory[input.kind],
        audience: input.audience ?? 'women',
        shelfId,
        stock: clampInt(input.stock, 0, 9999),
        price: Math.round(input.price),
        compareAt: input.compareAt && input.compareAt > input.price ? Math.round(input.compareAt) : undefined,
        pos: existing?.pos ?? nextPos(s.products, shelfId),
      };
      return done({ ...s, products: existing ? s.products.map((p) => (p.id === existing.id ? next : p)) : [...s.products, next] });
    }
    case 'product.delete':
      return done({
        ...s,
        products: s.products.filter((p) => p.id !== op.id),
        promos: s.promos.map((x) => (x.link.kind === 'product' && x.link.productId === op.id ? { ...x, link: { kind: 'none' } } : x)),
      });
    case 'product.stock': {
      if (!s.products.some((p) => p.id === op.id)) return bad('That piece no longer exists.');
      return done({
        ...s,
        products: s.products.map((p) => (p.id === op.id ? { ...p, stock: clampInt(op.set !== undefined ? op.set : p.stock + (op.delta ?? 0), 0, 9999) } : p)),
      });
    }
    case 'product.move': {
      const p = s.products.find((x) => x.id === op.id);
      if (!p) return bad('That piece no longer exists.');
      if (!op.shelfId) return done({ ...s, products: s.products.map((x) => (x.id === op.id ? { ...x, shelfId: null } : x)) });
      const shelf = s.shelves.find((x) => x.id === op.shelfId);
      if (!shelf) return bad('That shelf no longer exists.');
      const onIt = s.products.filter((x) => x.shelfId === op.shelfId && x.id !== op.id).length;
      if (onIt >= shelfCapacity(shelf)) return bad(`${shelf.name} is full.`);
      const pos = nextPos(s.products, op.shelfId);
      return done({ ...s, products: s.products.map((x) => (x.id === op.id ? { ...x, shelfId: op.shelfId, roomId: shelf.roomId, pos } : x)) });
    }
    case 'product.nudge': {
      const p = s.products.find((x) => x.id === op.id);
      if (!p?.shelfId) return done(s);
      const row = productsOnShelf(s.products, p.shelfId);
      const i = row.findIndex((x) => x.id === op.id);
      const o = row[i + op.dir];
      if (!o) return done(s);
      const order = row.map((x) => x.id);
      [order[i], order[i + op.dir]] = [order[i + op.dir], order[i]];
      return done({ ...s, products: s.products.map((x) => (order.includes(x.id) ? { ...x, pos: order.indexOf(x.id) } : x)) });
    }
    case 'products.bulk': {
      // Used by the importers. Matches on id or slug; new pieces go on the first shelf in their room with space.
      let state = s;
      if (op.replaceSamples) state = { ...state, products: state.products.filter((p) => !p.sample) };
      for (const item of op.items) {
        if (!item.name?.trim() || !(item.price > 0)) continue;
        const have = state.products.find((p) => p.id === item.id || p.slug === item.slug || (item.wooId && p.wooId === item.wooId));
        const roomId = state.rooms.some((r) => r.id === item.roomId) ? item.roomId : state.rooms[0].id;
        if (have) {
          const merged: Product = { ...have, ...item, id: have.id, slug: have.slug, roomId: have.roomId, shelfId: have.shelfId, pos: have.pos, category: kindCategory[item.kind] };
          state = { ...state, products: state.products.map((p) => (p.id === have.id ? merged : p)) };
        } else {
          const slug = uniqueSlug(state.products, item.name);
          const shelfId = freeShelfFor(state, roomId);
          const next: Product = { ...item, id: slug, slug, roomId, shelfId, category: kindCategory[item.kind], pos: nextPos(state.products, shelfId) };
          state = { ...state, products: [...state.products, next] };
        }
      }
      return done(state);
    }
    case 'products.clearSamples': {
      const gone = new Set(s.products.filter((p) => p.sample).map((p) => p.id));
      return done({
        ...s,
        products: s.products.filter((p) => !gone.has(p.id)),
        promos: s.promos.map((x) => (x.link.kind === 'product' && gone.has(x.link.productId) ? { ...x, link: { kind: 'none' } } : x)),
      });
    }

    /* ───────────── rooms ───────────── */
    case 'room.upsert': {
      const input = op.input;
      const name = input.name.trim();
      if (!name) return bad('Give the room a name.');
      if (input.id && s.rooms.some((r) => r.id === input.id)) {
        return done({ ...s, rooms: s.rooms.map((r) => (r.id === input.id ? { ...r, name, line: input.line.trim(), theme: input.theme } : r)) });
      }
      if (s.rooms.length >= MAX_ROOMS) return bad(`The shop floor holds ${MAX_ROOMS} rooms. Remove one first.`);
      let id = slugify(name);
      let i = 2;
      while (s.rooms.some((r) => r.id === id)) id = `${slugify(name)}-${i++}`;
      return done({ ...s, rooms: [...s.rooms, { id, name, line: input.line.trim(), theme: input.theme }] });
    }
    case 'room.delete': {
      if (s.rooms.length <= 1) return bad('The shop needs at least one room.');
      const fallback = s.rooms.find((r) => r.id !== op.id);
      if (!fallback) return done(s);
      return done({
        ...s,
        rooms: s.rooms.filter((r) => r.id !== op.id),
        shelves: s.shelves.filter((x) => x.roomId !== op.id),
        products: s.products.map((p) => (p.roomId === op.id ? { ...p, roomId: fallback.id, shelfId: null } : p)),
        promos: s.promos.filter((x) => x.where !== op.id).map((x) => (x.link.kind === 'room' && x.link.roomId === op.id ? { ...x, link: { kind: 'none' } } : x)),
      });
    }
    case 'room.move': {
      const i = s.rooms.findIndex((r) => r.id === op.id);
      const j = i + op.dir;
      if (i < 0 || j < 0 || j >= s.rooms.length) return done(s);
      const rooms = [...s.rooms];
      [rooms[i], rooms[j]] = [rooms[j], rooms[i]];
      return done({ ...s, rooms });
    }

    /* ───────────── shelves ───────────── */
    case 'shelf.upsert': {
      const input = op.input;
      const name = input.name.trim();
      if (!name) return bad('Give the shelf a name.');
      const tiers = clampInt(input.tiers, 1, 4);
      const existing = input.id ? s.shelves.find((x) => x.id === input.id) : undefined;
      if (existing) {
        const holding = s.products.filter((p) => p.shelfId === existing.id).length;
        const cap = shelfCapacity({ type: input.type, tiers });
        if (holding > cap) return bad(`This shelf holds ${holding} pieces but would fit only ${cap}. Move some to another shelf first.`);
        if (input.type !== existing.type) {
          const free = roomFreeUnits(s, existing.roomId);
          if ((input.type === 'island' ? free.island : free.wall) < 1) return bad(input.type === 'island' ? 'This room already has its display table.' : 'This room has no free wall space.');
        }
        return done({ ...s, shelves: s.shelves.map((x) => (x.id === existing.id ? { ...x, name, type: input.type, tiers } : x)) });
      }
      if (!s.rooms.some((r) => r.id === input.roomId)) return bad('Pick a room for this shelf.');
      const free = roomFreeUnits(s, input.roomId);
      if (input.type === 'island' && free.island < 1) return bad('This room already has its display table.');
      if (input.type === 'wall' && free.wall < 1) return bad('This room has no free wall space. Add a display table or a new room.');
      let id = `${input.roomId}-${slugify(name)}`;
      let i = 2;
      while (s.shelves.some((x) => x.id === id)) id = `${input.roomId}-${slugify(name)}-${i++}`;
      return done({ ...s, shelves: [...s.shelves, { id, roomId: input.roomId, name, type: input.type, tiers }] });
    }
    case 'shelf.delete':
      return done({ ...s, shelves: s.shelves.filter((x) => x.id !== op.id), products: s.products.map((p) => (p.shelfId === op.id ? { ...p, shelfId: null } : p)) });
    case 'shelf.move': {
      const me = s.shelves.find((x) => x.id === op.id);
      if (!me) return done(s);
      const mates = s.shelves.filter((x) => x.roomId === me.roomId && x.type === me.type);
      const i = mates.findIndex((x) => x.id === op.id);
      const other = mates[i + op.dir];
      if (!other) return done(s);
      return done({ ...s, shelves: s.shelves.map((x) => (x.id === me.id ? other : x.id === other.id ? me : x)) });
    }

    /* ───────────── posters, banners, mirrors ───────────── */
    case 'promo.upsert': {
      const input = op.input;
      const title = input.title.trim().slice(0, 40);
      const sub = input.sub.trim().slice(0, 80);
      if (input.style !== 'mirror' && !title) return bad('Give the poster a headline.');
      if (!PROMO_PLACES.includes(input.where) && !s.rooms.some((r) => r.id === input.where)) return bad('Pick where it hangs.');
      const l = input.link;
      if (l.kind === 'room' && !s.rooms.some((r) => r.id === l.roomId)) return bad('Pick a room to open.');
      if (l.kind === 'product' && !s.products.some((p) => p.id === l.productId)) return bad('Pick a piece to show.');
      const next = { ...input, title, sub };
      const existing = input.id ? s.promos.find((x) => x.id === input.id) : undefined;
      if (existing) return done({ ...s, promos: s.promos.map((x) => (x.id === existing.id ? { ...next, id: existing.id } : x)) });
      const base = `${slugify(input.where)}-${slugify(title || input.style)}`;
      let id = base;
      let i = 2;
      while (s.promos.some((x) => x.id === id)) id = `${base}-${i++}`;
      return done({ ...s, promos: [...s.promos, { ...next, id }] });
    }
    case 'promo.delete':
      return done({ ...s, promos: s.promos.filter((x) => x.id !== op.id) });
    case 'promo.move': {
      const me = s.promos.find((x) => x.id === op.id);
      if (!me) return done(s);
      const mates = s.promos.filter((x) => x.where === me.where);
      const i = mates.findIndex((x) => x.id === op.id);
      const other = mates[i + op.dir];
      if (!other) return done(s);
      return done({ ...s, promos: s.promos.map((x) => (x.id === me.id ? other : x.id === other.id ? me : x)) });
    }

    /* ───────────── whole catalogue ───────────── */
    case 'catalog.replace': {
      const next = sanitizeCatalog(op.state);
      return next ? done(next) : bad('That file is not a Mehrora catalogue export.');
    }
    case 'catalog.reset':
      return done(seedState());
    default:
      return bad('Unknown change.');
  }
}
