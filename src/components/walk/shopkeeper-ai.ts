/**
 * Meera, the shopkeeper. A rule-based assistant that understands budgets, occasions, kinds of jewellery,
 * finishes and colours, finds pieces in the live catalogue and tells the shopper where they are standing.
 *
 * TODO(backend): replace `answer` with a call to an LLM endpoint. Send the question, the last few turns and
 * a compact catalogue (id, name, kind, price, stock, location), and ask for the same `Reply` shape back
 * (text + product ids + optional action). Keep the rule-based answer as the offline fallback.
 */
import { categoryMeta, kindLabel, metalMeta, occasionMeta, stoneMeta } from '@/data/meta';
import { fitsAudience, locationLabel, searchProducts } from '@/data/model';
import type { CatalogState, Category, Kind, Metal, Occasion, Product, Room, Stone } from '@/data/types';
import { formatPrice } from '@/lib/format';
import { priceCart } from '@/lib/order';
import { getSettings } from '@/store/catalog';

export type Shop = Pick<CatalogState, 'rooms' | 'shelves' | 'products'>;

export interface Query {
  categories?: Category[];
  kinds?: Kind[];
  min?: number;
  max?: number;
  occasion?: Occasion;
  metals?: Metal[];
  stone?: Stone;
  tag?: 'new' | 'bestseller' | 'exclusive';
  audience?: 'women' | 'men';
  sort?: 'cheap' | 'premium';
}
export interface Reply {
  text: string;
  picks: Product[];
  rooms?: Room[];
  chips?: string[];
  action?: { kind: 'room'; roomId: string } | { kind: 'product'; productId: string } | { kind: 'bag' } | { kind: 'checkout' } | { kind: 'keeper' };
}
export interface Memory {
  query: Query | null;
  /** everything suggested so far, so "more" gives new pieces */
  shown: string[];
  /** the pieces in the last answer, for "take me to the first one" */
  last: string[];
}
export const newMemory = (): Memory => ({ query: null, shown: [], last: [] });

export const starters = ['A gift for my sister', 'Chains for men', 'Earrings for a party', 'A watch under ₹1,500', 'What is new?'];

/* ───────────────────────────── understanding ───────────────────────────── */

const KINDS: [RegExp, { categories?: Category[]; kinds?: Kind[] }][] = [
  [/\bjhumk\w*|\bjhumki\w*/, { kinds: ['jhumka'] }],
  [/\bchandbali\w*/, { kinds: ['chandbali'] }],
  [/\bstuds?\b/, { kinds: ['stud'] }],
  [/\bhoops?\b|\bbalis?\b/, { kinds: ['hoop'] }],
  [/\bearrings?\b|\bdanglers?\b/, { categories: ['earrings'] }],
  [/\bchokers?\b/, { kinds: ['choker'] }],
  [/\bpendants?\b|\blockets?\b/, { kinds: ['pendant'] }],
  [/\bmala\b|\bmoti\b|\bpearl (?:string|strand)\b/, { kinds: ['strand'] }],
  [/\blayered\b/, { kinds: ['layered'] }],
  [/\bcuban\b/, { kinds: ['cuban'] }],
  [/\bchains?\b/, { categories: ['chains'] }],
  [/\bwatch(?:es)?\b|\btimepieces?\b/, { categories: ['watches'] }],
  [/\bnecklaces?\b|\bhaar\b/, { categories: ['necklaces'] }],
  [/\bsets?\b|\bparure\b/, { kinds: ['set'] }],
  [/\bkadas?\b/, { kinds: ['kada'] }],
  [/\bbangles?\b|\bchoodi\w*|\bchudi\w*/, { kinds: ['bangles'] }],
  [/\banklets?\b|\bpayal\w*/, { kinds: ['anklet'] }],
  [/\bbracelets?\b/, { categories: ['bracelets'] }],
  [/\bsolitaires?\b/, { kinds: ['solitaire'] }],
  [/\brings?\b|\bangoothi\b/, { categories: ['rings'] }],
];
const OCCASIONS: [RegExp, Occasion][] = [
  [/\bwedding\b|\bshaadi\b|\bbrid(?:e|al)\b|\bdulhan\b|\bsangeet\b|\bmehndi\b|\breception\b/, 'wedding'],
  [/\bparty\b|\bclub\b|\bdate night\b|\bnight out\b|\bfarewell\b|\bprom\b/, 'party'],
  [/\bfestiv\w*|\bdiwali\b|\bdeepavali\b|\beid\b|\bnavratri\b|\bgarba\b|\bdandiya\b|\bpuja\b|\bkarwa\b|\bteej\b|\bholi\b|\bonam\b|\bpongal\b/, 'festive'],
  [/\beveryday\b|\bdaily\b|\boffice\b|\bwork\b|\bcollege\b|\bcasual\b/, 'everyday'],
  [/\bgifts?\b|\bbirthday\b|\banniversary\b|\brakhi\b|\bpresent\b|\bfor (?:my |a |our )?(?:sister|mother|mom|mum|wife|girlfriend|friend|daughter|aunt|bhabhi|fianc\w+)\b/, 'gifting'],
];
const METALS: [RegExp, Metal[]][] = [
  [/\brose gold\b|\brose\b|\bpink gold\b/, ['rose']],
  [/\boxidi[sz]ed\b|\bblack\b|\btribal\b/, ['oxidised']],
  [/\bantique\b|\btemple\b|\bvintage\b/, ['antique']],
  [/\bsilver\b|\bwhite gold\b|\brhodium\b/, ['white']],
  [/\bgold\b|\bgolden\b|\byellow\b/, ['yellow', 'antique']],
];
const STONES: [RegExp, Stone][] = [
  [/\bruby\b|\bscarlet\b|\bred\b|\bmaroon\b/, 'ruby'],
  [/\bemerald\b|\bveridia\b|\bgreen\b/, 'emerald'],
  [/\bsapphire\b|\bazure\b|\bblue\b|\bnavy\b/, 'sapphire'],
  [/\bpearls?\b|\bmoti\b/, 'pearl'],
  [/\bdiamond\b|\bsparkl\w*|\bcrystal\b|\bshiny\b|\bcz\b|\bad\b/, 'diamond'],
];

const num = (s: string, suffix?: string) => {
  let v = parseFloat(s.replace(/,/g, ''));
  if (suffix && /^k|thousand/i.test(suffix)) v *= 1000;
  return Math.round(v);
};
const AMT = String.raw`(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|thousand)?`;

function parseBudget(t: string): { min?: number; max?: number } {
  let m = t.match(new RegExp(String.raw`(?:between|from)\s*${AMT}\s*(?:and|to|-)\s*${AMT}`, 'i')) ?? t.match(new RegExp(String.raw`${AMT}\s*(?:-|to)\s*${AMT}`, 'i'));
  if (m) {
    const a = num(m[1], m[2]);
    const b = num(m[3], m[4] || m[2]);
    return { min: Math.min(a, b), max: Math.max(a, b) };
  }
  m = t.match(new RegExp(String.raw`(?:around|about|approx\w*|roughly|near)\s*${AMT}`, 'i'));
  if (m) {
    const v = num(m[1], m[2]);
    return { min: Math.round(v * 0.7), max: Math.round(v * 1.3) };
  }
  m = t.match(new RegExp(String.raw`(?:under|below|less than|within|upto|up to|max(?:imum)?|budget(?: of| is)?|not more than|cheaper than|at most)\s*${AMT}`, 'i'));
  if (m) return { max: num(m[1], m[2]) };
  m = t.match(new RegExp(String.raw`(?:above|over|more than|at least|minimum|starting)\s*${AMT}`, 'i'));
  if (m) return { min: num(m[1], m[2]) };
  m = t.match(new RegExp(String.raw`(?:₹|rs\.?|inr)\s*(\d[\d,]*)\s*(k|thousand)?`, 'i')) ?? t.match(/(\d[\d,]*)\s*(k|thousand)?\s*(?:rupees|rs|inr|budget)\b/i);
  if (m) return { max: num(m[1], m[2]) };
  return {};
}

export function parse(raw: string): Query {
  const t = raw.toLowerCase();
  const q: Query = {};
  const kinds = new Set<Kind>();
  const cats = new Set<Category>();
  for (const [re, v] of KINDS) {
    if (!re.test(t)) continue;
    v.kinds?.forEach((k) => kinds.add(k));
    v.categories?.forEach((c) => cats.add(c));
  }
  if (kinds.size) q.kinds = [...kinds];
  if (cats.size) q.categories = [...cats];
  for (const [re, o] of OCCASIONS) if (re.test(t)) q.occasion = q.occasion ?? o;
  const metals = new Set<Metal>();
  for (const [re, ms] of METALS) if (re.test(t)) ms.forEach((m) => metals.add(m));
  if (metals.size) q.metals = [...metals];
  for (const [re, s] of STONES) if (re.test(t) && !q.stone) q.stone = s;
  const b = parseBudget(raw);
  if (b.min) q.min = b.min;
  if (b.max) q.max = b.max;
  if (/\bcheap(?:est)?\b|\baffordable\b|\blow(?:est)? price\b|\bbudget[- ]friendly\b/.test(t)) q.sort = 'cheap';
  if (/\bpremium\b|\bluxur\w+|\bexpensive\b|\bhigh[- ]end\b|\bstatement\b|\bgrand\b|\bheavy\b/.test(t)) q.sort = 'premium';
  if (/\bnew(?:est)?\b|\blatest\b|\bjust in\b|\barrivals?\b/.test(t)) q.tag = 'new';
  if (/\bbest[- ]?sell\w*|\bpopular\b|\btrending\b|\bmost loved\b|\bfavou?rites?\b/.test(t)) q.tag = 'bestseller';
  if (/\bexclusive\b|\bvault\b|\blimited\b/.test(t)) q.tag = 'exclusive';
  if (/\bmen'?s?\b|\bgents?\b|\bguys?\b|\bboys?\b|\bfor (?:him|my (?:husband|brother|dad|father|boyfriend|son|groom))\b/.test(t)) q.audience = 'men';
  else if (/\bwomen'?s?\b|\bladies\b|\bgirls?\b|\bfor (?:her|my (?:sister|mother|mom|mum|wife|girlfriend|daughter|friend|bhabhi))\b/.test(t)) q.audience = 'women';
  return q;
}
const isEmpty = (q: Query) => !Object.values(q).some((v) => v !== undefined && !(Array.isArray(v) && !v.length));

/* ───────────────────────────── finding ───────────────────────────── */

function score(p: Product, q: Query): number {
  let s = p.rating / 5;
  if (q.kinds?.includes(p.kind)) s += 3;
  if (q.categories?.includes(p.category)) s += 2;
  if (q.occasion && p.occasions.includes(q.occasion)) s += 2.5;
  if (q.metals?.some((m) => p.metals.includes(m))) s += 1.5;
  if (q.stone && p.stones.includes(q.stone)) s += 1.5;
  if (q.tag && p.tags.includes(q.tag)) s += 2;
  if (p.tags.includes('bestseller')) s += 0.4;
  return s;
}
const fits = (p: Product, q: Query, strict: boolean) => {
  if (p.stock <= 0) return false;
  if (q.audience && !fitsAudience(p, q.audience)) return false;
  if (q.max !== undefined && p.price > q.max) return false;
  if (q.min !== undefined && p.price < q.min) return false;
  const wantsKind = !!(q.kinds?.length || q.categories?.length);
  if (wantsKind && !(q.kinds?.includes(p.kind) || (!q.kinds?.length && q.categories?.includes(p.category)) || (q.kinds?.length && q.categories?.includes(p.category)))) return false;
  if (strict) {
    if (q.occasion && !p.occasions.includes(q.occasion)) return false;
    if (q.metals && !q.metals.some((m) => p.metals.includes(m))) return false;
    if (q.stone && !p.stones.includes(q.stone)) return false;
    if (q.tag && !p.tags.includes(q.tag)) return false;
  }
  return true;
};

export function find(shop: Shop, q: Query, exclude: string[] = [], n = 3): { picks: Product[]; relaxed: string | null; soft: boolean; used: Query } {
  const run = (qq: Query, strict: boolean) => {
    let list = shop.products.filter((p) => fits(p, qq, strict) && !exclude.includes(p.id));
    list = list.sort((a, b) => score(b, qq) - score(a, qq));
    if (qq.sort === 'cheap') list = [...list].sort((a, b) => a.price - b.price);
    if (qq.sort === 'premium') list = [...list].sort((a, b) => b.price - a.price);
    return list;
  };
  let list = run(q, true);
  if (list.length) return { picks: spread(list, n), relaxed: null, soft: false, used: q };
  list = run(q, false);
  if (list.length) return { picks: spread(list, n), relaxed: 'Nothing matches every detail, so these are the closest', soft: true, used: q };
  if (q.max !== undefined) {
    const wider = { ...q, max: Math.round(q.max * 1.35) };
    list = run(wider, false);
    if (list.length) return { picks: spread(list, n), relaxed: `Nothing at ${formatPrice(q.max)} or less, so these go a little above`, soft: true, used: wider };
  }
  return { picks: [], relaxed: null, soft: false, used: q };
}
/** Different kinds first so three picks are not three of the same thing. */
function spread(list: Product[], n: number): Product[] {
  const out: Product[] = [];
  const seen = new Set<string>();
  for (const p of list) {
    if (out.length >= n) break;
    if (seen.has(p.kind)) continue;
    seen.add(p.kind);
    out.push(p);
  }
  for (const p of list) if (out.length < n && !out.includes(p)) out.push(p);
  return out;
}

const pluralise = (label: string) => {
  const l = label.toLowerCase();
  return /s$/.test(l) ? l : `${l}s`;
};
const ADJ: Record<Occasion, string> = { wedding: 'wedding', party: 'party', festive: 'festive', everyday: 'everyday', gifting: 'gift' };
function describe(q: Query, soft = false): string {
  const parts: string[] = [];
  if (!soft) {
    if (q.tag === 'new') parts.push('new');
    if (q.tag === 'bestseller') parts.push('popular');
    if (q.tag === 'exclusive') parts.push('exclusive');
    if (q.audience) parts.push(q.audience === 'men' ? "men's" : "women's");
    if (q.occasion) parts.push(ADJ[q.occasion]);
    if (q.metals?.length === 1) parts.push(metalMeta[q.metals[0]].name.toLowerCase());
    if (q.stone && q.stone !== 'none') parts.push(stoneMeta[q.stone].name.toLowerCase());
  }
  if (q.kinds?.length) parts.push(q.kinds.map((k) => pluralise(kindLabel[k])).join(' or '));
  else if (q.categories?.length) parts.push(q.categories.map((c) => categoryMeta[c].name.toLowerCase()).join(' and '));
  else parts.push(!soft && q.occasion === 'gifting' ? 'ideas' : 'pieces');
  if (q.min && q.max) parts.push(`between ${formatPrice(q.min)} and ${formatPrice(q.max)}`);
  else if (q.max) parts.push(`under ${formatPrice(q.max)}`);
  else if (q.min) parts.push(`above ${formatPrice(q.min)}`);
  return parts.join(' ');
}

const where = (shop: Shop, p: Product) => (p.shelfId ? locationLabel(shop, p) : `${locationLabel(shop, p)}, ask at the counter`);
const stockNote = (p: Product) => (p.stock <= 0 ? 'sold out right now' : p.stock <= 3 ? `only ${p.stock} left` : 'in stock');

/* ───────────────────────────── answering ───────────────────────────── */

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9₹ ]+/g, ' ').replace(/\s+/g, ' ').trim();

function roomByWords(shop: Shop, t: string): Room | null {
  const n = norm(t);
  let best: { r: Room; s: number } | null = null;
  for (const r of shop.rooms) {
    const words = norm(r.name).split(' ').filter((w) => w.length > 2);
    const aliases = norm(`${r.name} ${r.line} ${r.id}`);
    let s = words.filter((w) => n.includes(w)).length * 2;
    for (const w of n.split(' ')) if (w.length > 3 && aliases.includes(w)) s += 0.5;
    if (s > 0 && (!best || s > best.s)) best = { r, s };
  }
  return best && best.s >= 1.5 ? best.r : null;
}

export function answer(input: string, shop: Shop, mem: Memory, bag: { count: number; subtotal: number }): { reply: Reply; memory: Memory } {
  const t = norm(input);
  const keep = (reply: Reply, q: Query | null = mem.query): { reply: Reply; memory: Memory } => ({
    reply,
    memory: reply.picks.length ? { query: q, shown: [...mem.shown, ...reply.picks.map((p) => p.id)].slice(-30), last: reply.picks.map((p) => p.id) } : { ...mem, query: q },
  });
  const chips = (...c: string[]) => c;

  if (!t) return keep({ text: 'Tell me what you are looking for: a budget, an occasion or a kind of jewellery.', picks: [], chips: starters });

  if (/^(hi|hello|hey|namaste|namaskar|hola|good (morning|afternoon|evening))\b/.test(t) && t.split(' ').length <= 4)
    return keep({ text: 'Namaste! I can find pieces by budget, occasion or kind, and walk you to them. What are you shopping for?', picks: [], chips: starters });
  if (/\b(thanks|thank you|thx|shukriya|dhanyavad)\b/.test(t)) return keep({ text: 'My pleasure. Ask me again whenever you like.', picks: [], chips: chips('Show me something cheaper', 'What is new?') });
  if (/\b(help|what can you do|how does this work|how do i)\b/.test(t) || t === '?')
    return keep({ text: 'Tell me a budget, an occasion or a kind of jewellery, like "jhumkas under 800" or "gift for my sister". Tap a piece to go and see it on its shelf.', picks: [], chips: starters });

  /* policies: always from the live settings, so they match the shop */
  const cfg = getSettings();
  if (/\b(deliver\w*|shipping|ship|courier|dispatch|how long|arrive)\b/.test(t) && !/\bfree\b.*\bgift\b/.test(t))
    return keep({ text: `Delivery takes ${cfg.deliveryDays[0]} to ${cfg.deliveryDays[1]} working days across India. Shipping is free on any ${cfg.freeShipMinItems} pieces, otherwise ${formatPrice(cfg.deliveryFee)}.`, picks: [] });
  if (/\b(offer|discount|coupon|promo|code|sale|deal)\b/.test(t))
    return keep({ text: `Shop for ${formatPrice(cfg.autoDiscountMin)} or more and ${cfg.autoDiscountPercent}% comes off automatically. New here? Join the newsletter and use ${cfg.welcomeCode} for ${cfg.welcomePercent}% off your first order. You always get the better of the two.`, picks: [] });
  if (/\b(cod|cash on delivery|pay on delivery|payment|pay by|upi|card|netbanking)\b/.test(t))
    return keep({ text: `${cfg.codEnabled ? `Cash on delivery works for orders up to ${formatPrice(cfg.codMax)}. ` : ''}You can also pay by UPI or card with a link we send on WhatsApp.`, picks: [] });
  if (/\b(return|exchange|refund|replace\w*|swap)\b/.test(t))
    return keep({ text: `You can return a piece within ${cfg.returnDays} days if it is unused and in its original packaging.`, picks: [] });
  if (/\b(gift wrap\w*|gift box|wrapping)\b/.test(t)) return keep({ text: 'Tick "This is a gift" in your bag and you can add a note at checkout.', picks: [] });
  if (/\b(tarnish|polish|care|waterproof|allerg\w*|skin|rust|last|durab\w*|plating|plated)\b/.test(t))
    return keep({ text: 'These are plated artificial pieces. Keep them dry, put them on after perfume rather than before, and store each one in a pouch. Each product page lists its exact material.', picks: [] });
  if (/\b(hallmark|real gold|pure|genuine|certificate)\b/.test(t))
    return keep({ text: 'Everything here is premium artificial jewellery, so there is no hallmark. It is made to look like the real thing at a fraction of the price.', picks: [] });

  /* bag */
  if (/\b(my )?(bag|cart|basket|bill|total|checkout|check out|pay now|buy now)\b/.test(t)) {
    if (!bag.count) return keep({ text: 'Your bag is empty. Pick something off a shelf and I will total it up.', picks: [], chips: starters.slice(0, 3) });
    const go = /\b(checkout|check out|pay|buy now|bill)\b/.test(t);
    const pr = priceCart(bag.subtotal, bag.count, cfg);
    return keep({ text: `You have ${bag.count} ${bag.count === 1 ? 'piece' : 'pieces'} in your bag, ${formatPrice(bag.subtotal)}.${pr.discount ? ` ${pr.discountLabel} brings it to ${formatPrice(pr.total)}.` : ''}${pr.piecesToFreeShip === 0 ? ' Shipping is free.' : ` Add ${pr.piecesToFreeShip} more ${pr.piecesToFreeShip === 1 ? 'piece' : 'pieces'} for free shipping.`}`, picks: [], action: go ? { kind: 'checkout' } : { kind: 'bag' } });
  }

  /* rooms */
  const wantsRooms = /\b(rooms?|sections?|categories|departments?|map|what (all )?do you (have|sell)|what is here)\b/.test(t) && !/\b(take|walk|lead|bring|guide) me\b|\bgo to\b/.test(t);
  if (wantsRooms) {
    const counts = shop.rooms.map((r) => `${r.name} (${shop.products.filter((p) => p.roomId === r.id && p.shelfId).length})`).join(', ');
    return keep({ text: `The shop has ${shop.rooms.length} rooms: ${counts}. Tap one and I will walk you there.`, picks: [], rooms: shop.rooms });
  }

  /* going somewhere */
  const ordinal = t.match(/\b(first|1st|second|2nd|third|3rd|last)\b/)?.[1];
  if (mem.last.length && /\b(take|walk|lead|bring|guide|go|show)\b/.test(t) && (ordinal || /\b(it|that|this|there|that one|this one)\b/.test(t))) {
    const idx = ordinal ? ({ first: 0, '1st': 0, second: 1, '2nd': 1, third: 2, '3rd': 2, last: mem.last.length - 1 } as Record<string, number>)[ordinal] : 0;
    const p = shop.products.find((x) => x.id === mem.last[Math.min(idx, mem.last.length - 1)]);
    if (p && p.shelfId) return keep({ text: `${p.name} is in ${locationLabel(shop, p)}, ${stockNote(p)}. Walking you there.`, picks: [p], action: { kind: 'product', productId: p.id } });
  }
  const goes = /\b(take|walk|lead|bring|guide|direct) (me|us)\b|\bgo to\b|\bwhere (is|are|can i find)\b|\bhow (do i|to) get to\b|\blocate\b/.test(t);
  if (goes || /\b(room|hall|bar|boutique|gallery|lounge|corner)\b/.test(t)) {
    if (/\b(counter|billing|you|meera|cashier|desk)\b/.test(t) && /\b(take|walk|go|lead|where)\b/.test(t)) return keep({ text: 'I am at the counter by the entrance. Come over and we can talk through what you like.', picks: [], action: { kind: 'keeper' } });
    const room = roomByWords(shop, t);
    const q0 = parse(input);
    if (room && isEmpty({ ...q0, categories: undefined, kinds: undefined })) {
      const n = shop.products.filter((p) => p.roomId === room.id && p.shelfId).length;
      return keep({ text: `Walking you to ${room.name}. It has ${n} ${n === 1 ? 'piece' : 'pieces'} on its shelves.`, picks: [], action: { kind: 'room', roomId: room.id } });
    }
    const named = searchProducts(shop, input.replace(/\b(take|walk|go|lead|bring|guide|show|find|where|locate|direct|me|us|is|are|to|into|the|can|i|a|an|please|my)\b/gi, ' '), 3).filter((p) => p.shelfId);
    if (named.length && norm(named[0].name).split(' ').filter((w) => w.length > 2 && t.includes(w)).length >= 2)
      return keep({ text: `${named[0].name} is in ${locationLabel(shop, named[0])} (${stockNote(named[0])}). Walking you there.`, picks: [named[0]], action: { kind: 'product', productId: named[0].id } });
  }

  /* follow-ups */
  let q = parse(input);
  const follow = mem.query && /\b(cheaper|less expensive|lower|more affordable|smaller budget)\b/.test(t);
  const more = mem.query && /^(more|another|others?|something else|something different|different|next|show more|any more|what else)\b/.test(t);
  if (follow && mem.query) {
    const lastMax = Math.min(...mem.shown.slice(-3).map((id) => shop.products.find((p) => p.id === id)?.price ?? Infinity));
    q = { ...mem.query, max: Number.isFinite(lastMax) ? Math.round(lastMax * 0.85) : mem.query.max, min: undefined, sort: 'cheap' };
  } else if (more && mem.query) q = mem.query;
  else if (mem.query && /\b(in|with|but|and)\b/.test(t) && !q.categories && !q.kinds && !isEmpty(q)) q = { ...mem.query, ...q };

  if (isEmpty(q)) {
    const hits = searchProducts(shop, input, 3).filter((p) => p.stock >= 0);
    if (hits.length) return keep({ text: `These match "${input.trim()}". ${hits[0].name} is in ${locationLabel(shop, hits[0])}.`, picks: hits });
    return keep({ text: 'I did not catch that. Try a budget, an occasion or a kind of jewellery, for example "pearl earrings for a wedding".', picks: [], chips: starters });
  }

  const { picks, relaxed, soft, used } = find(shop, q, more ? mem.shown : [], 3);
  if (!picks.length)
    return keep({ text: `I could not find ${describe(q)} in stock right now. Try a higher budget or a different kind, or ask me for what is new.`, picks: [], chips: chips('What is new?', 'Show me popular pieces') }, q);
  const lead = picks[0];
  const rest = picks.length > 1 ? ` ${picks.length - 1} more below.` : '';
  const text = relaxed
    ? `${relaxed} for ${describe(used, true)}: ${lead.name}, ${formatPrice(lead.price)}, in ${where(shop, lead)}.${rest}`
    : `My pick for ${describe(q)}: ${lead.name}, ${formatPrice(lead.price)}, in ${where(shop, lead)}.${rest}`;
  void soft;
  return keep({ text, picks, chips: chips('Show me something cheaper', 'More like this', 'Take me to the first one') }, q);
}
