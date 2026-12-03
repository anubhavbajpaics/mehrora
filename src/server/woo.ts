import { put } from '@vercel/blob';
import type { Audience, Category, Kind, Metal, Product, Room, Stone, Tag } from '@/data/types';
import { kindCategory, metalMeta } from '@/data/meta';
import { slugify } from '@/data/model';

/**
 * Brings the pieces from an existing WooCommerce store (the current mehrora.com) into this catalogue, using
 * WooCommerce's public Store API. Photos can then be copied into Vercel Blob so the old site can be switched off.
 */

export function safeOrigin(input: string): URL | null {
  try {
    const u = new URL(/^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`);
    const h = u.hostname.toLowerCase();
    if (u.protocol !== 'https:' || !h.includes('.') || /^[\d.]+$/.test(h) || h.includes(':') || h.endsWith('.local') || h.endsWith('.internal') || h === 'localhost') return null;
    return new URL(u.origin);
  } catch {
    return null;
  }
}

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…' };
export function stripHtml(s: unknown): string {
  return String(s ?? '')
    .replace(/<\s*(br|\/p|\/li|\/div)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m)
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

export function guessKind(text: string): Kind {
  const t = text.toLowerCase();
  if (/\bwatch(es)?\b/.test(t)) return 'watch';
  if (/bracelet|bangle|kada|cuff/.test(t)) {
    if (/cuban|link|curb/.test(t)) return 'linkbr';
    if (/tennis/.test(t)) return 'tennis';
    if (/kada|bangle|cuff/.test(t)) return 'kada';
    return 'chain';
  }
  if (/earring|stud|hoop|jhumka|jhumki|dangler|drop/.test(t)) {
    if (/hoop|huggie|ring pair/.test(t)) return 'hoop';
    if (/jhumk/.test(t)) return 'jhumka';
    if (/drop|dangle|spiral|tassel|tear/.test(t)) return 'drop';
    return 'stud';
  }
  if (/necklace|pendant|choker|mala|neck/.test(t)) {
    if (/choker/.test(t)) return 'choker';
    if (/layer/.test(t)) return 'layered';
    if (/pearl|strand|mala/.test(t)) return 'strand';
    return 'pendant';
  }
  if (/\bchain\b/.test(t)) return 'cuban';
  if (/\bring\b/.test(t)) return 'cocktail';
  return 'pendant';
}

const guessAudience = (cats: string, name: string): Audience => {
  const t = `${cats} ${name}`.toLowerCase();
  const men = /\b(men|mens|men's|man|male|gents|him|boys)\b/.test(t);
  const women = /\b(women|womens|women's|woman|ladies|her|girls)\b/.test(t);
  return men && women ? 'unisex' : men ? 'men' : 'women';
};

const guessMetals = (t: string): Metal[] => {
  const s = t.toLowerCase();
  if (/dual[\s-]?tone|two[\s-]?tone|gold and silver/.test(s)) return ['yellow', 'white'];
  if (/black|midnight|oxidi[sz]ed|gunmetal/.test(s)) return ['oxidised'];
  if (/rose/.test(s)) return ['rose'];
  if (/silver|platinum|steel/.test(s)) return ['white'];
  if (/antique/.test(s)) return ['antique'];
  return ['yellow'];
};

const guessStone = (t: string): Stone => {
  const s = t.toLowerCase();
  if (/azure|blue|sapphire|navy/.test(s)) return 'sapphire';
  if (/scarlet|ruby|red|crimson/.test(s)) return 'ruby';
  if (/veridia|green|emerald/.test(s)) return 'emerald';
  if (/pearl/.test(s)) return 'pearl';
  if (/clear|crystal|diamond|zircon|cz\b|ice/.test(s)) return 'diamond';
  return 'none';
};

function roomFor(rooms: Room[], category: Category, audience: Audience, exclusive: boolean): string {
  const has = (id: string) => rooms.some((r) => r.id === id);
  if (exclusive && has('exclusive')) return 'exclusive';
  if (audience === 'men' && (category === 'bracelets' || category === 'chains') && has('chains')) return 'chains';
  const byCat: Record<Category, string> = { earrings: 'earrings', necklaces: 'necklaces', bracelets: 'bracelets', chains: 'chains', watches: 'watches', rings: 'rings' };
  return has(byCat[category]) ? byCat[category] : rooms[0].id;
}

/** One WooCommerce Store API product → one piece. Returns null when it cannot be sold (no name or price). */
export function mapWooProduct(w: any, rooms: Room[], defaultStock = 10): Product | null {
  const name = stripHtml(w?.name);
  const minor = Number(w?.prices?.currency_minor_unit ?? 2);
  const div = 10 ** (Number.isFinite(minor) ? minor : 2);
  const price = Math.round(Number(w?.prices?.price) / div);
  if (!name || !(price > 0)) return null;
  const regular = Math.round(Number(w?.prices?.regular_price) / div);
  const cats: string[] = (Array.isArray(w?.categories) ? w.categories : []).map((c: any) => `${c?.slug ?? ''} ${stripHtml(c?.name)}`);
  const catText = cats.join(' ');
  const kind = guessKind(`${catText} ${name}`);
  const category = kindCategory[kind];
  const audience = guessAudience(catText, name);
  const exclusive = /exclusive/i.test(catText);
  const tags: Tag[] = [];
  if (exclusive) tags.push('exclusive');
  if (price <= 499) tags.push('budget');
  const metals = guessMetals(name);
  const stone = guessStone(name);
  const images: string[] = (Array.isArray(w?.images) ? w.images : []).map((i: any) => String(i?.src ?? '')).filter((s: string) => /^https:\/\//.test(s));
  const short = stripHtml(w?.short_description).split('\n')[0]?.slice(0, 200) || '';
  const story = stripHtml(w?.description).split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 3).map((s) => s.slice(0, 400));
  const stock = w?.is_in_stock === false ? 0 : Number.isFinite(Number(w?.low_stock_remaining)) && w?.low_stock_remaining !== null ? Number(w.low_stock_remaining) : defaultStock;
  const slug = slugify(String(w?.slug || name));
  return {
    id: slug,
    slug,
    name,
    category,
    kind,
    audience,
    roomId: roomFor(rooms, category, audience, exclusive),
    shelfId: null,
    price,
    compareAt: regular > price ? regular : undefined,
    metals,
    stones: [stone],
    weight: '',
    material: metalMeta[metals[0]].plating,
    occasions: ['everyday'],
    tags,
    rating: Number(w?.average_rating) || 0,
    reviews: Number(w?.review_count) || 0,
    short: short || 'A Mehrora piece.',
    story: story.length ? story : [],
    stock: Math.max(0, Math.round(stock)),
    createdAt: new Date().toISOString().slice(0, 10),
    image: images[0],
    gallery: images.length > 1 ? images.slice(1, 6) : undefined,
    wooId: typeof w?.id === 'number' ? w.id : undefined,
    sample: false,
  };
}

async function getJson(url: URL, hops = 2): Promise<{ status: number; body: unknown; origin: URL }> {
  const res = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20_000), redirect: 'manual' });
  if (res.status >= 300 && res.status < 400 && hops > 0) {
    const next = safeOrigin(new URL(res.headers.get('location') ?? '', url).origin);
    if (next) return getJson(new URL(`${next.origin}${url.pathname}${url.search}`), hops - 1);
  }
  const body = res.ok ? await res.json().catch(() => null) : null;
  return { status: res.status, body, origin: new URL(url.origin) };
}

export async function fetchWooProducts(baseUrl: string): Promise<any[]> {
  let origin = safeOrigin(baseUrl);
  if (!origin) throw new Error('Enter the store address, like https://mehrora.com');
  const out: any[] = [];
  for (let page = 1; page <= 8; page++) {
    const r = await getJson(new URL(`${origin.origin}/wp-json/wc/store/v1/products?per_page=100&page=${page}`));
    origin = r.origin;
    if (!Array.isArray(r.body)) {
      if (page === 1) throw new Error(r.status === 404 ? 'That site has no WooCommerce Store API (nothing at /wp-json/wc/store/v1/products).' : `The store answered with status ${r.status}.`);
      break;
    }
    out.push(...r.body);
    if (r.body.length < 100) break;
  }
  return out;
}

const isBlob = (u: string) => /\.public\.blob\.vercel-storage\.com\//.test(u);
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' };

type Upload = (pathname: string, data: Buffer, contentType: string) => Promise<string>;
const putToBlob: Upload = async (pathname, data, contentType) => (await put(pathname, data, { access: 'public', addRandomSuffix: true, contentType })).url;

async function copyOne(url: string, stem: string, upload: Upload): Promise<string> {
  if (!safeOrigin(url)) return url;
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000), redirect: 'follow' });
  const type = (res.headers.get('content-type') ?? '').split(';')[0].trim();
  if (!res.ok || !EXT[type]) return url;
  const buf = await res.arrayBuffer();
  if (buf.byteLength > 6_000_000) return url;
  return upload(`mehrora/imported/${stem}.${EXT[type]}`, Buffer.from(buf), type);
}

/**
 * Copies up to `max` pieces' photos into Blob. `skip` holds pieces that already failed in this run so they are not tried again.
 * Returns the pieces that changed, the ids that could not be copied, and how many are still waiting.
 */
export async function copyPhotos(products: Product[], max = 12, skip: ReadonlySet<string> = new Set(), upload: Upload = putToBlob): Promise<{ changed: Product[]; failed: string[]; remaining: number }> {
  const stillRemote = (p: Product) => !!((p.image && /^https:/.test(p.image) && !isBlob(p.image)) || p.gallery?.some((g) => /^https:/.test(g) && !isBlob(g)));
  const batch = products.filter((p) => !skip.has(p.id) && stillRemote(p)).slice(0, max);
  const changed: Product[] = [];
  const failed = new Set<string>();
  for (let i = 0; i < batch.length; i += 4) {
    const group = batch.slice(i, i + 4);
    const part = await Promise.all(
      group.map(async (p) => {
        try {
          const image = p.image && !isBlob(p.image) ? await copyOne(p.image, p.slug, upload) : p.image;
          const gallery = p.gallery ? await Promise.all(p.gallery.map((g, n) => (isBlob(g) ? g : copyOne(g, `${p.slug}-${n + 2}`, upload)))) : undefined;
          return { ...p, image, gallery };
        } catch {
          return p;
        }
      }),
    );
    part.forEach((np, n) => {
      const was = group[n];
      const moved = np.image !== was.image || (np.gallery ?? []).some((g, k) => g !== (was.gallery ?? [])[k]);
      if (moved) changed.push(np);
      if (stillRemote(np)) failed.add(was.id);
    });
  }
  const now = new Map(changed.map((p) => [p.id, p]));
  const remaining = products.filter((p) => !skip.has(p.id) && !failed.has(p.id) && stillRemote(now.get(p.id) ?? p)).length;
  return { changed, failed: [...failed], remaining };
}
