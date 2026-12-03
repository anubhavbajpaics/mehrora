import type { CatalogState, CollectionId, Metal, Product, Promo, PromoLink, Room, Shelf, Stone } from './types';
import { audienceMeta, categoryMeta, kindLabel, metalMeta, occasionMeta, stoneMeta } from './meta';

/* ───────────────────────── shop geometry limits ───────────────────────── */

export const SLOTS_PER_TIER = 6;
export const ISLAND_SLOTS = 8;
export const MAX_TIERS = 4;
export const MAX_WALL_UNITS = 6;
export const MAX_ISLANDS = 1;
export const MAX_ROOMS = 8;

/** How many pieces a shelf can show in the walk-in shop. */
export const shelfCapacity = (s: Pick<Shelf, 'type' | 'tiers'>) =>
  s.type === 'island' ? ISLAND_SLOTS : Math.max(1, Math.min(MAX_TIERS, s.tiers)) * SLOTS_PER_TIER;

/** Free space left in a room for new shelves of each type. */
export function roomFreeUnits(state: Pick<CatalogState, 'shelves'>, roomId: string) {
  const mine = state.shelves.filter((s) => s.roomId === roomId);
  return {
    wall: MAX_WALL_UNITS - mine.filter((s) => s.type === 'wall').length,
    island: MAX_ISLANDS - mine.filter((s) => s.type === 'island').length,
  };
}

/* ───────────────────────────── pricing ───────────────────────────── */

/** Price does not change with finish or stone for artificial pieces. Kept as a function so call sites stay simple. */
export const priceFor = (prod: Product, _metal?: Metal, _stone?: Stone) => prod.price;
export const compareAtFor = (prod: Product, _metal?: Metal, _stone?: Stone) =>
  prod.compareAt && prod.compareAt > prod.price ? prod.compareAt : undefined;
export const discountPct = (prod: Product) => {
  const c = compareAtFor(prod);
  return c ? Math.round((1 - prod.price / c) * 100) : 0;
};

export type StockState = 'out' | 'low' | 'ok';
export const stockState = (p: Pick<Product, 'stock'>): StockState => (p.stock <= 0 ? 'out' : p.stock <= 3 ? 'low' : 'ok');

/* ───────────────────────────── lookups ───────────────────────────── */

export const productBySlug = (list: Product[], slug: string) => list.find((x) => x.slug === slug);

export const sortOnShelf = (list: Product[]) =>
  [...list].sort((a, b) => (a.pos ?? 1e6) - (b.pos ?? 1e6) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));

export const productsOnShelf = (list: Product[], shelfId: string) => sortOnShelf(list.filter((p) => p.shelfId === shelfId));

export const roomById = (rooms: Room[], id: string) => rooms.find((r) => r.id === id);

/** "Chain Room, Cuban chains" – where a piece stands in the shop. */
export function locationLabel(state: Pick<CatalogState, 'rooms' | 'shelves'>, p: Pick<Product, 'roomId' | 'shelfId'>) {
  const room = state.rooms.find((r) => r.id === p.roomId);
  const shelf = p.shelfId ? state.shelves.find((s) => s.id === p.shelfId) : undefined;
  if (!room) return 'Stockroom';
  return shelf ? `${room.name}, ${shelf.name}` : `${room.name}, stockroom`;
}

export function priceRangeOf(list: Product[]) {
  if (!list.length) return { min: 0, max: 1000 };
  return { min: Math.min(...list.map((x) => x.price)), max: Math.max(...list.map((x) => x.price)) };
}

/** "Wear it with": other categories from the same room first, then the rest by rating. */
export function relatedProducts(list: Product[], prod: Product, n = 4): Product[] {
  const live = list.filter((x) => x.id !== prod.id && x.stock > 0);
  const sameRoom = live.filter((x) => x.roomId === prod.roomId && x.category !== prod.category);
  const sameCat = live.filter((x) => x.category === prod.category && !sameRoom.includes(x));
  const rest = live.filter((x) => !sameRoom.includes(x) && !sameCat.includes(x));
  return [...sameRoom, ...sameCat, ...rest].slice(0, n);
}

export const bestsellers = (list: Product[]) => list.filter((x) => x.tags.includes('bestseller'));
export const newArrivals = (list: Product[]) => list.filter((x) => x.tags.includes('new')).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/** Human summary used under product names: "1-gram gold plating with american diamond". */
export function materialLine(prod: Product, metal: Metal = prod.metals[0], stone: Stone = prod.stones[0]) {
  const base = metalMeta[metal].plating;
  const cap = base.charAt(0).toUpperCase() + base.slice(1);
  if (stone === 'none') return cap;
  return `${cap} with ${stoneMeta[stone].name.toLowerCase()}`;
}

export function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'piece'
  );
}

export function uniqueSlug(list: { id: string; slug: string }[], base: string, selfId?: string) {
  const root = slugify(base);
  let slug = root;
  let i = 2;
  while (list.some((x) => x.slug === slug && x.id !== selfId)) slug = `${root}-${i++}`;
  return slug;
}

const AUD_WORDS = {
  women: `${audienceMeta.women.name} women womens woman ladies her girls`.toLowerCase(),
  men: `${audienceMeta.men.name} men mens man gents him boys`.toLowerCase(),
  unisex: 'unisex women men anyone',
};

/** Simple weighted search used by the instant-search overlay, /shop?q= and the shopkeeper. */
export function searchProducts(state: Pick<CatalogState, 'products' | 'rooms'>, query: string, limit = 24): Product[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const words = q.split(/\s+/).filter(Boolean);
  const roomName = new Map(state.rooms.map((r) => [r.id, r.name.toLowerCase()]));
  const scored = state.products
    .map((prod) => {
      const hay = {
        name: prod.name.toLowerCase(),
        cat: `${prod.category} ${categoryMeta[prod.category].singular}`.toLowerCase(),
        kind: kindLabel[prod.kind].toLowerCase(),
        room: roomName.get(prod.roomId) ?? '',
        stones: prod.stones.map((s) => stoneMeta[s].name.toLowerCase()).join(' '),
        metals: prod.metals.map((m) => metalMeta[m].name.toLowerCase()).join(' '),
        occ: prod.occasions.map((o) => occasionMeta[o].name.toLowerCase()).join(' '),
        tags: prod.tags.join(' '),
        aud: AUD_WORDS[prod.audience],
      };
      let score = 0;
      for (const w of words) {
        let hit = false;
        if (hay.name.includes(w)) (score += 10), (hit = true);
        if (hay.kind.includes(w)) (score += 6), (hit = true);
        if (hay.cat.includes(w)) (score += 5), (hit = true);
        if (hay.room.includes(w)) (score += 4), (hit = true);
        if (hay.stones.includes(w)) (score += 3), (hit = true);
        if (hay.metals.includes(w)) (score += 2), (hit = true);
        if (hay.occ.includes(w)) (score += 3), (hit = true);
        if (hay.tags.includes(w)) (score += 2), (hit = true);
        if (hay.aud.includes(w)) (score += 3), (hit = true);
        if (!hit) return { prod, score: 0 };
      }
      return { prod, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.prod.rating - a.prod.rating);
  return scored.slice(0, limit).map((x) => x.prod);
}

/* ───────────────────────────── promotions ───────────────────────────── */

export const collectionMeta: Record<CollectionId, { name: string; blurb: string; href: string }> = {
  new: { name: 'New arrivals', blurb: 'Fresh on the shelves this month.', href: '/shop?sort=newest' },
  bestseller: { name: 'Bestsellers', blurb: 'What people take home most.', href: '/shop?sort=bestselling' },
  exclusive: { name: 'The Exclusive edit', blurb: 'Limited pieces that are not restocked.', href: '/shop?tag=exclusive' },
  budget: { name: 'Under 499', blurb: 'Pretty pieces that go easy on the wallet.', href: '/shop?under=499' },
  sale: { name: 'Offers', blurb: 'Pieces marked down from the printed price.', href: '/shop?sort=discount' },
  gifting: { name: 'Gift ideas', blurb: 'Boxed and ready to wrap.', href: '/shop?occasion=gifting' },
  women: { name: "Women's", blurb: 'Earrings, necklaces, bracelets and watches for her.', href: '/shop?for=women' },
  men: { name: "Men's", blurb: 'Chains, bracelets and watches for him.', href: '/shop?for=men' },
};

/** Who a piece shows up for when someone picks Women's or Men's. "For anyone" pieces appear in both. */
export const fitsAudience = (p: Pick<Product, 'audience'>, who: 'women' | 'men') => p.audience === who || p.audience === 'unisex';

/** The pieces a collection points at. In stock first. */
export function collectionProducts(list: Product[], id: CollectionId): Product[] {
  let out: Product[] = [];
  if (id === 'new') out = list.filter((p) => p.tags.includes('new')).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  else if (id === 'bestseller') out = list.filter((p) => p.tags.includes('bestseller')).sort((a, b) => b.rating - a.rating);
  else if (id === 'exclusive') out = list.filter((p) => p.tags.includes('exclusive'));
  else if (id === 'budget') out = list.filter((p) => p.tags.includes('budget') || p.price <= 499).sort((a, b) => a.price - b.price);
  else if (id === 'sale') out = list.filter((p) => discountPct(p) >= 15).sort((a, b) => discountPct(b) - discountPct(a));
  else if (id === 'women' || id === 'men') out = list.filter((p) => fitsAudience(p, id));
  else out = list.filter((p) => p.occasions.includes('gifting'));
  return [...out.filter((p) => p.stock > 0), ...out.filter((p) => p.stock <= 0)];
}

/** What a poster's link opens, for the shop panel and the admin summary. */
export type LinkInfo =
  | { kind: 'none' | 'meera'; label: string }
  | { kind: 'room'; label: string; roomId: string }
  | { kind: 'product'; label: string; product: Product }
  | { kind: 'list'; label: string; blurb: string; products: Product[]; href: string };

export function describeLink(link: PromoLink, state: Pick<CatalogState, 'rooms' | 'products'>): LinkInfo {
  switch (link.kind) {
    case 'meera':
      return { kind: 'meera', label: 'Opens a chat with Meera' };
    case 'room': {
      const r = state.rooms.find((x) => x.id === link.roomId);
      return r ? { kind: 'room', label: `Walks to ${r.name}`, roomId: r.id } : { kind: 'none', label: 'Room is gone. Pick another' };
    }
    case 'product': {
      const p = state.products.find((x) => x.id === link.productId);
      return p ? { kind: 'product', label: `Shows ${p.name}`, product: p } : { kind: 'none', label: 'Piece is gone. Pick another' };
    }
    case 'category': {
      const c = categoryMeta[link.category];
      return { kind: 'list', label: `Lists ${c.name.toLowerCase()}`, blurb: c.line, products: state.products.filter((p) => p.category === link.category).sort((a, b) => b.rating - a.rating), href: `/shop/${link.category}` };
    }
    case 'collection': {
      const c = collectionMeta[link.collection];
      return { kind: 'list', label: `Lists ${c.name.toLowerCase()}`, blurb: c.blurb, products: collectionProducts(state.products, link.collection), href: c.href };
    }
    default:
      return { kind: 'none', label: 'Does nothing when tapped' };
  }
}

/** Promos that can be seen: switched on and with something to say. */
export const livePromos = (list: Promo[]) => list.filter((p) => p.on && (p.style === 'mirror' || p.title.trim()));
