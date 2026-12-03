import type { Audience, CatalogState, Category, Kind, Metal, Occasion, Product, Promo, Room, Shape, Shelf, Stone, Tag } from './types';
import { defaultSizeKind, kindCategory, kindLabel, metalMeta } from './meta';
import { slugify } from './model';

/**
 * The sample shop that ships with the template. Pieces marked `sample: true` can be cleared in one click in the
 * admin (Settings → Sample pieces) once the real catalogue is in.
 *
 * Eight of these pieces use the names and prices on mehrora.com today; the rest follow the same naming style.
 * Rooms and shelves drive the walk-in 3D shop; products point at a shelf with `shelfId`.
 */

export const seedRooms: Room[] = [
  { id: 'earrings', name: 'Earring Gallery', line: 'Studs, halos, drops and hoops.', theme: 'rose' },
  { id: 'necklaces', name: 'Necklace Lounge', line: 'Pendants, chokers and pearls.', theme: 'sapphire' },
  { id: 'bracelets', name: 'Bracelet Bar', line: 'Charm, tennis and link bracelets.', theme: 'emerald' },
  { id: 'chains', name: 'Chain Room', line: 'Cuban, rope and coin chains for him and her.', theme: 'slate' },
  { id: 'watches', name: 'Watch Room', line: 'Dial-first watches with a jeweller’s finish.', theme: 'amber' },
  { id: 'exclusive', name: 'Exclusive Vault', line: 'Limited pieces that are not restocked.', theme: 'ruby' },
];

export const seedShelves: Shelf[] = [
  { id: 'ear-studs', roomId: 'earrings', name: 'Studs and halos', type: 'wall', tiers: 3 },
  { id: 'ear-drops', roomId: 'earrings', name: 'Drops and danglers', type: 'wall', tiers: 3 },
  { id: 'ear-hoops', roomId: 'earrings', name: 'Hoops and huggies', type: 'wall', tiers: 2 },
  { id: 'ear-island', roomId: 'earrings', name: 'Fresh pairs', type: 'island', tiers: 1 },
  { id: 'neck-pendants', roomId: 'necklaces', name: 'Pendants', type: 'wall', tiers: 3 },
  { id: 'neck-chokers', roomId: 'necklaces', name: 'Chokers and layered', type: 'wall', tiers: 3 },
  { id: 'neck-pearls', roomId: 'necklaces', name: 'Pearls', type: 'wall', tiers: 2 },
  { id: 'neck-island', roomId: 'necklaces', name: 'Gift necklaces', type: 'island', tiers: 1 },
  { id: 'brac-charm', roomId: 'bracelets', name: 'Charm and chain bracelets', type: 'wall', tiers: 3 },
  { id: 'brac-tennis', roomId: 'bracelets', name: 'Tennis and cuffs', type: 'wall', tiers: 2 },
  { id: 'brac-island', roomId: 'bracelets', name: 'Stack sets', type: 'island', tiers: 1 },
  { id: 'chain-cuban', roomId: 'chains', name: 'Cuban chains', type: 'wall', tiers: 3 },
  { id: 'chain-coin', roomId: 'chains', name: 'Coins, tags and layers', type: 'wall', tiers: 2 },
  { id: 'chain-brac', roomId: 'chains', name: 'Men’s bracelets', type: 'wall', tiers: 3 },
  { id: 'chain-island', roomId: 'chains', name: 'Gift chains', type: 'island', tiers: 1 },
  { id: 'watch-her', roomId: 'watches', name: 'Her watches', type: 'wall', tiers: 2 },
  { id: 'watch-him', roomId: 'watches', name: 'His watches', type: 'wall', tiers: 2 },
  { id: 'watch-island', roomId: 'watches', name: 'Gift watches', type: 'island', tiers: 1 },
  { id: 'exc-wall', roomId: 'exclusive', name: 'The Exclusive edit', type: 'wall', tiers: 3 },
  { id: 'exc-island', roomId: 'exclusive', name: 'Vault case', type: 'island', tiers: 1 },
];

/*
 * One line per piece:  [kind|]Name|price|mrp|finishes|stones|tags:occasions[|audience]
 * finishes  y gold · r rose gold · w silver · o black · a antique gold
 * stones    d clear crystal · r scarlet · e veridia · s azure · p pearl · n plain   (first one is the default colour)
 * tags      n new · b bestseller · x exclusive · u budget (added automatically at 499 and under)
 * occasions w wedding · p party · f festive · e everyday · g gifts
 * audience  w women (default) · m men · u anyone
 */
const SHELF_STOCK: [string, Kind, string[]][] = [
  ['ear-studs', 'stud', [
    'Scarlet Halo Earrings|399|549|y|r|b:pe',
    'Midnight Bloom Earrings|275|399|o|n|n:pe',
    'Veridia Leaf Studs|249|399|y|e|n:e',
    'Pearl Dot Studs|199|349|yw|p|b:e',
    'Crystal Cluster Studs|299|499|w|d|:pe',
    'Azure Daisy Studs|279|449|y|s|n:e',
    'Moonlit Pearl Studs|249|399|w|p|:e',
    'Sunburst Studs|229|379|y|n|:e',
    'Rose Petal Studs|259|429|r|n|n:e',
    'Opal Mist Studs|299|479|w|p|:pe',
    'Black Onyx Studs|269|449|o|n|b:e|u',
    'Starlight Studs|219|349|y|d|:e',
    'Heart Halo Studs|329|549|ry|r|b:pg',
    'Tiny Crown Studs|239|399|y|d|n:e',
    'Marquise Glow Studs|349|549|w|d|:p',
  ]],
  ['ear-drops', 'drop', [
    'Azure Spiral Earrings|310|449|yw|s|b:p',
    'Golden Dusk Drops|310|449|y|n|b:fe',
    'Cascade Crystal Drops|499|799|w|d|n:p',
    'Scarlet Teardrop Danglers|449|699|y|r|:pf',
    'Veridia Tassel Drops|479|749|y|e|n:pf',
    'Pearl Rain Drops|399|649|yw|p|:pg',
    'Starfall Danglers|429|699|w|d|b:p',
    'Amber Lantern Drops|399|649|ya|n|:f',
    'Midnight Chain Dangles|349|599|o|n|n:p',
    'Blush Petal Drops|379|599|r|d|:pe',
    'Ivy Vine Climbers|449|749|y|e|:p',
    'Moon and Star Drops|369|599|yw|d|:pg',
    'Teardrop Pearl Danglers|419|679|y|p|:pw',
    'Ruby Cascade Drops|549|899|y|r|b:pf',
    'Ink Drop Earrings|329|549|o|n|:p',
  ]],
  ['ear-hoops', 'hoop', [
    'Classic Gold Hoops|299|499|yw|n|b:e',
    'Twisted Rope Hoops|329|549|yw|n|:e',
    'Huggie Hoop Pair|249|399|ywr|n|:e',
    'Crystal Row Hoops|399|649|yw|d|n:p',
    'Chunky Dome Hoops|379|599|y|n|:p',
    'Black Matte Hoops|279|449|o|n|:e|u',
    'Pearl Charm Hoops|349|549|y|p|n:pe',
    'Mini Beaded Hoops|219|349|yw|n|:e',
    'Starry Huggies|289|469|w|d|b:e',
    'Rose Gold Ribbed Hoops|319|519|r|n|:e',
  ]],
  ['ear-island', 'stud', [
    'Scarlet Heart Studs|349|549|y|r|n:pg',
    'drop|Crescent Moon Drops|379|599|yw|d|n:pg',
    'hoop|Pearl Pave Hoops|449|699|y|p|n:pg',
    'drop|Azure Raindrop Earrings|399|649|w|s|n:pg',
    'Gold Clover Studs|259|429|y|n|n:g',
    'drop|Veridia Fern Drops|449|699|y|e|n:pg',
  ]],
  ['neck-pendants', 'pendant', [
    'Love Letter Pendant Necklace|399|799|y|d|b:g',
    'Scarlet Heart Pendant|349|599|y|r|b:g',
    'Azure Drop Pendant|379|629|w|s|n:e',
    'Moonstone Crescent Pendant|329|549|w|p|:e',
    'Veridia Clover Pendant|359|599|y|e|n:e',
    'Tiny Star Pendant|249|419|y|d|:e',
    'Evil Eye Pendant|299|499|y|s|b:e',
    'Initial Bar Pendant|329|549|yw|n|:eg',
    'Pearl Solitaire Pendant|349|579|y|p|:pe',
    'Infinity Pendant|279|469|rw|d|:eg',
    'Sunflower Pendant|319|529|y|n|n:e',
    'Black Onyx Pendant|299|499|o|n|:e|u',
    'Butterfly Pendant|339|569|yr|d|n:pe',
    'Teardrop Crystal Pendant|389|649|w|d|:p',
  ]],
  ['neck-chokers', 'choker', [
    'Pearl Beaded Choker|449|749|y|p|b:p',
    'Crystal Collar Choker|599|999|w|d|n:p',
    'Scarlet Stone Choker|549|899|y|r|:pf',
    'layered|Dual Layer Chain|449|749|yw|n|b:e',
    'layered|Triple Layer Necklace|549|899|y|d|n:p',
    'Black Velvet Choker|349|599|o|n|:p',
    'Veridia Tennis Choker|649|1049|w|e|x:p',
    'layered|Coin Layer Necklace|499|799|y|n|:e',
    'Twisted Rope Choker|399|649|y|n|:e',
    'layered|Pearl and Chain Layer|549|899|y|p|n:pe',
    'Azure Crystal Choker|579|949|w|s|:p',
    'layered|Star Charm Layer|479|779|r|d|:e',
  ]],
  ['neck-pearls', 'strand', [
    'Classic Pearl Strand|599|999|y|p|b:pw',
    'Double Pearl Strand|749|1199|y|p|:pw',
    'Baroque Pearl Necklace|649|1049|w|p|n:p',
    'Blush Pearl Strand|599|999|r|p|:pe',
    'riviere|Pearl and Crystal Line|699|1099|w|p|:pw',
    'Midnight Pearl Strand|649|1049|o|p|:p',
    'riviere|Crystal Riviere Necklace|799|1299|w|d|x:pw',
    'Mini Pearl Strand|499|799|y|p|:e',
  ]],
  ['neck-island', 'set', [
    'Pearl Necklace and Earring Set|899|1499|y|p|n:pg',
    'Scarlet Crystal Set|999|1699|y|r|n:pg',
    'Azure Drop Set|899|1499|w|s|:pg',
    'Veridia Statement Set|1099|1799|y|e|x:pg',
    'pendant|Gift Boxed Heart Pendant|449|749|y|r|n:g',
  ]],
  ['brac-charm', 'chain', [
    'Scarlet Charm Bracelet|349|599|y|r|b:e',
    'Azure Evil Eye Bracelet|299|499|y|s|b:e',
    'Pearl Station Bracelet|329|549|yw|p|n:pe',
    'Heart Charm Bracelet|319|529|r|d|n:eg',
    'Star Chain Bracelet|279|459|y|d|:e',
    'Initial Charm Bracelet|329|549|yw|n|:eg',
    'Veridia Clover Bracelet|349|579|y|e|n:e',
    'Butterfly Chain Bracelet|339|559|y|d|:e',
    'Rope Chain Bracelet|259|429|yw|n|:e',
    'Moon Charm Bracelet|299|499|w|d|:e',
    'Black Bead Bracelet|249|419|o|n|:e|u',
    'Daisy Chain Bracelet|289|479|y|n|:e',
  ]],
  ['brac-tennis', 'tennis', [
    'Clear Crystal Tennis Bracelet|599|999|w|d|b:pw',
    'Scarlet Tennis Bracelet|649|1049|y|r|:pw',
    'Azure Tennis Bracelet|649|1049|w|s|n:p',
    'Pearl Tennis Bracelet|549|899|y|p|:pe',
    'Veridia Tennis Bracelet|649|1049|y|e|:p',
    'kada|Slim Gold Kada|499|799|y|n|:e',
    'kada|Twisted Cuff Kada|549|899|yw|n|n:e',
    'kada|Crystal Cuff Bracelet|649|1049|w|d|:p',
  ]],
  ['brac-island', 'bangles', [
    'Gold Stack Bangle Set|699|1199|y|n|b:fg',
    'Crystal Stack Bangles|749|1249|w|d|n:pg',
    'linkbr|Cuban Link Bracelet|449|799|yw|n|n:eg|u',
    'chain|Gift Boxed Charm Bracelet|499|799|y|r|n:g',
  ]],
  ['chain-cuban', 'cuban', [
    'Dual-Tone Geometric Chain|449|899|yw|n|b:e|m',
    'Classic Cuban Chain|549|899|y|n|b:e|m',
    'Silver Cuban Chain|549|899|w|n|b:e|m',
    'Black Matte Cuban Chain|499|849|o|n|n:e|m',
    'Chunky Miami Cuban|749|1249|y|n|x:p|m',
    'Thin Cuban Chain|399|649|yw|n|:e|u',
    'Rose Gold Cuban|499|799|r|n|:e|u',
    'Iced Cuban Chain|799|1299|w|d|n:p|m',
    'Gold Curb Chain|449|749|y|n|:e|m',
    'Gunmetal Cuban Chain|529|879|o|n|:e|m',
  ]],
  ['chain-coin', 'medallion', [
    'layered|Rope and Box Layer Chain|549|899|yw|n|:e|u',
    'Lion Medallion Chain|649|1099|y|n|n:e|m',
    'Coin Pendant Chain|599|999|y|n|b:e|m',
    'pendant|Cross Pendant Chain|499|849|w|n|:e|m',
    'Compass Medallion Chain|649|1049|o|n|n:e|m',
    'pendant|Dog Tag Chain|449|749|w|n|:e|m',
    'layered|Double Snake Chain|529|879|y|n|:e|u',
    'pendant|Initial Tag Chain|479|799|yw|n|:eg|u',
  ]],
  ['chain-brac', 'linkbr', [
    'Midnight Black Cuban Chain Bracelet|399|799|o|n|b:e|m',
    'Gold Cuban Bracelet|449|749|y|n|b:e|m',
    'Silver Cuban Bracelet|449|749|w|n|:e|m',
    'Chunky Link Bracelet|549|899|yw|n|n:e|m',
    'kada|Steel Look Kada|599|999|w|n|:e|m',
    'kada|Black Matte Kada|549|899|o|n|n:e|m',
    'tennis|Men’s Crystal Tennis Bracelet|649|1099|w|d|:p|m',
    'chain|Anchor Chain Bracelet|379|629|o|n|:e|m',
    'Rope Link Bracelet|399|659|y|n|:e|u',
    'kada|Gold Edge Kada|579|949|y|n|:e|m',
    'chain|Compass Charm Bracelet|349|579|w|n|:e|m',
  ]],
  ['chain-island', 'cuban', [
    'Gift Boxed Cuban Chain|599|999|y|n|n:g|m',
    'linkbr|Gift Boxed Link Bracelet|499|849|w|n|n:g|m',
    'medallion|Gift Boxed Coin Chain|649|1049|y|n|n:g|m',
  ]],
  ['watch-her', 'watch', [
    'Veridia Green Elegance Watch|699|1099|y|e|b:eg',
    'Blush Pearl Dial Watch|649|999|r|p|n:eg',
    'Azure Moon Watch|699|1099|w|s|:eg',
    'Scarlet Heritage Watch|749|1199|y|r|b:pg',
    'Clear Crystal Bezel Watch|799|1299|w|d|n:p',
    'Gold Mesh Watch|649|999|y|d|:e',
    'Mini Classic Watch|599|949|ry|d|:e',
    'Black Gold Watch|699|1099|y|n|:e',
  ]],
  ['watch-him', 'watch', [
    'Midnight Steel Watch|749|1199|w|n|b:e|m',
    'Black Gold Chrono Look Watch|849|1399|o|n|b:e|m',
    'Azure Diver Look Watch|799|1299|w|s|n:e|m',
    'Golden Hour Watch|799|1299|y|n|:e|m',
    'Silver Classic Watch|749|1199|w|d|:e|m',
    'Veridia Dial Watch|849|1349|o|e|n:e|m',
    'Rose Gold Minimal Watch|699|1099|r|n|:e|u',
    'Scarlet Sport Watch|899|1499|o|r|:e|m',
  ]],
  ['watch-island', 'watch', [
    'Gift Boxed Pearl Watch|749|1199|y|p|n:g',
    'Gift Boxed Steel Watch|799|1299|w|n|n:g|m',
    'Couple Watch Pair|1399|2199|y|n|x:g|u',
  ]],
  ['exc-wall', 'set', [
    'chandbali|Maharani Chandbali Earrings|799|1399|ya|r|x:wf',
    'Royal Veridia Statement Set|1499|2499|y|e|x:wf',
    'Midnight Azure Set|1399|2299|w|s|x:wp',
    'choker|Scarlet Heirloom Choker|1199|1999|y|r|x:wf',
    'jhumka|Gold Dome Jhumkas|699|1199|ya|n|x:f',
    'cocktail|Azure Cocktail Ring|499|849|w|s|x:p',
    'cocktail|Scarlet Statement Ring|499|849|y|r|x:p',
    'kada|Rajwadi Kada|899|1499|ya|n|x:wf',
    'watch|Skeleton Gold Watch|1099|1799|y|d|x:p|u',
    'cuban|Iced Platinum Cuban|1199|1999|w|d|x:p|m',
  ]],
  ['exc-island', 'set', [
    'Bride Gift Box Set|1499|2499|y|r|x:wg',
    'drop|Pearl Cascade Danglers|749|1199|y|p|x:wg',
    'pendant|Eternity Heart Pendant|899|1499|w|d|x:wg',
  ]],
];

/* ───────────────────────────── parsing ───────────────────────────── */

const FIN: Record<string, Metal> = { y: 'yellow', r: 'rose', w: 'white', o: 'oxidised', a: 'antique' };
const STN: Record<string, Stone> = { d: 'diamond', r: 'ruby', e: 'emerald', s: 'sapphire', p: 'pearl', n: 'none' };
const TAG: Record<string, Tag> = { n: 'new', b: 'bestseller', x: 'exclusive', u: 'budget' };
const OCC: Record<string, Occasion> = { w: 'wedding', p: 'party', f: 'festive', e: 'everyday', g: 'gifting' };
const AUD: Record<string, Audience> = { w: 'women', m: 'men', u: 'unisex' };
const KIND_SET = new Set(Object.keys(kindLabel));

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

const SHORT: Record<Kind, string> = {
  solitaire: 'A single bright stone on a slim, adjustable band.',
  halo: 'A centre stone circled by a halo of tiny sparklers.',
  trilogy: 'Three stones in a row, the centre one the largest.',
  band: 'A slim band that stacks with everything.',
  cocktail: 'An oversized statement ring for parties and festive nights.',
  stud: 'Small, secure studs that suit every day.',
  hoop: 'Round hoops, light enough to wear all day.',
  jhumka: 'Dome jhumkas with a graceful swing.',
  drop: 'Drops that catch the light as you move.',
  chandbali: 'Crescent chandbalis with hanging beads.',
  pendant: 'A pendant on a fine, adjustable chain.',
  riviere: 'A continuous line of sparkling stones.',
  medallion: 'A round medallion on a chain that sits flat.',
  strand: 'A pearl strand with a secure clasp.',
  layered: 'Layered chains in a single piece, no tangling.',
  choker: 'A close-fitting choker with an adjustable chain.',
  chain: 'A chain bracelet with a secure lobster clasp.',
  cuban: 'A flat-link Cuban chain with a secure lobster clasp.',
  linkbr: 'A link bracelet that sits flat on the wrist.',
  watch: 'A dial-first watch on a link strap, finished like jewellery.',
  set: 'Necklace and matching earrings, ready to wear together.',
  kada: 'A sturdy kada that sits well on the wrist.',
  bangles: 'A matched stack of bangles.',
  tennis: 'A line of stones around the wrist.',
  anklet: 'A pair of anklets with an adjustable chain.',
};

const STORY: Record<Category, string[]> = {
  rings: [
    'Adjustable fit, so one size works for most fingers. Open the band slightly to slide it on, then press it closed.',
    'Keep it dry and away from perfume. Wipe with a soft cloth after wearing and store it in the box.',
  ],
  earrings: [
    'Lightweight with secure push-back closures, so they stay comfortable all day.',
    'Store in the box provided and wipe after wearing. Keep away from water, sprays and perfume.',
  ],
  necklaces: [
    'Comes with an adjustable chain or extender, so you can set the length you like.',
    'Wear it last and remove it first. Perfume and sweat shorten the life of any plating.',
  ],
  bracelets: [
    'Sits well on the wrist and moves with you. The clasp adjusts for most wrists.',
    'Keep dry and store in a pouch so pieces do not scratch each other.',
  ],
  chains: [
    'A secure lobster clasp and an adjustable length. Wear it on its own or stack it with a second chain.',
    'Take it off before a shower, a swim or a workout, then wipe it dry and store it flat in its box.',
  ],
  watches: [
    'A link strap you can resize with the clasp, and a dial you can read at a glance.',
    'Keep away from water, perfume and sprays. Wipe the case with a soft dry cloth and store it in the box.',
  ],
};

const WEIGHT: Record<Kind, [number, number]> = {
  solitaire: [4, 7], halo: [5, 8], trilogy: [5, 8], band: [3, 5], cocktail: [7, 12], stud: [3, 6], hoop: [6, 12], jhumka: [12, 22], drop: [8, 16], chandbali: [14, 26],
  pendant: [14, 24], riviere: [28, 42], medallion: [22, 34], strand: [40, 70], layered: [28, 44], choker: [32, 55], chain: [14, 24], cuban: [36, 58], linkbr: [28, 46],
  watch: [48, 72], set: [85, 140], kada: [38, 60], bangles: [60, 90], tennis: [18, 28], anklet: [20, 34],
};

/** A few fixed levels so the shop shows low and sold-out states from day one. */
const STOCK_OVERRIDE: Record<string, number> = {
  'scarlet-halo-earrings': 3,
  'classic-pearl-strand': 2,
  'scarlet-teardrop-danglers': 0,
  'gold-mesh-watch': 1,
  'iced-cuban-chain': 4,
};

const SHAPES: Shape[] = ['round', 'oval', 'pear', 'emerald'];
const DAY = 86400000;
const BASE = Date.UTC(2026, 10, 25);

function parse(line: string, shelf: Shelf, defKind: Kind, pos: number, idx: number): Product {
  let parts = line.split('|');
  let kind = defKind;
  if (KIND_SET.has(parts[0])) {
    kind = parts[0] as Kind;
    parts = parts.slice(1);
  }
  const [name, priceS, mrpS, fin, stn, flags = '', aud = 'w'] = parts;
  const [tagS = '', occS = ''] = flags.split(':');
  const slug = slugify(name);
  const h = hash(slug);
  const price = Number(priceS);
  const metals = [...fin].map((c) => FIN[c]);
  const stones = [...stn].map((c) => STN[c]);
  const tags = [...tagS].map((c) => TAG[c]);
  if (price <= 499 && !tags.includes('budget')) tags.push('budget');
  const category = kindCategory[kind];
  const [w0, w1] = WEIGHT[kind];
  const stock = STOCK_OVERRIDE[slug] ?? 3 + (h % 26);
  const plating = metalMeta[metals[0]].plating;
  const material = kind === 'watch' ? `Alloy case and link strap, ${plating}` : `Alloy base, ${plating}`;
  return {
    id: slug,
    slug,
    name,
    category,
    kind,
    audience: AUD[aud] ?? 'women',
    roomId: shelf.roomId,
    shelfId: shelf.id,
    price,
    compareAt: Number(mrpS),
    metals,
    stones,
    shape: kind === 'drop' || kind === 'halo' ? SHAPES[h % 3] : undefined,
    weight: `About ${w0 + (h % (w1 - w0 + 1))} g`,
    material,
    occasions: [...occS].map((c) => OCC[c]),
    tags,
    rating: 0,
    reviews: 0,
    short: SHORT[kind],
    story: STORY[category],
    sizeKind: defaultSizeKind(kind),
    stock,
    pos,
    createdAt: new Date(BASE - (tags.includes('new') ? idx % 9 : 12 + (idx % 90)) * DAY).toISOString().slice(0, 10),
    sample: true,
  };
}

export function seedProducts(): Product[] {
  const out: Product[] = [];
  let idx = 0;
  for (const [shelfId, defKind, lines] of SHELF_STOCK) {
    const shelf = seedShelves.find((s) => s.id === shelfId)!;
    lines.forEach((line, i) => out.push(parse(line, shelf, defKind, i, idx++)));
  }
  return out;
}

const none = { kind: 'none' } as const;
/** Posters, banners and mirrors the shop opens with. The admin can change, move, add and remove all of them. */
export function seedPromos(): Promo[] {
  const p = (id: string, where: string, style: Promo['style'], title: string, sub: string, theme: Promo['theme'], link: Promo['link']): Promo => ({ id, where, style, title, sub, theme, link, on: true });
  return [
    p('lobby-meera', 'lobby', 'banner', 'Ask Meera', 'Help, billing and gift wrap', 'night', { kind: 'meera' }),
    p('lobby-offer', 'lobby', 'banner', 'Shop for 999, get 10% off', 'Applied at checkout. Free shipping on two pieces', 'night', { kind: 'collection', collection: 'sale' }),
    p('hall-new', 'hall', 'poster', 'New this month', 'Fresh pieces on the shelves', 'sapphire', { kind: 'collection', collection: 'new' }),
    p('hall-her', 'hall', 'poster', 'For her', 'Earrings, necklaces and watches', 'rose', { kind: 'collection', collection: 'women' }),
    p('hall-him', 'hall', 'poster', 'For him', 'Chains, bracelets and watches', 'slate', { kind: 'collection', collection: 'men' }),
    p('hall-excl', 'hall', 'poster', 'The Exclusive edit', 'Limited pieces, never restocked', 'ruby', { kind: 'room', roomId: 'exclusive' }),
    p('hall-best', 'hall', 'poster', 'Most loved', 'What people take home most', 'emerald', { kind: 'collection', collection: 'bestseller' }),
    p('hall-gift', 'hall', 'poster', 'Gift ideas', 'Boxed and ready to wrap', 'amber', { kind: 'collection', collection: 'gifting' }),
    p('end-thanks', 'end', 'banner', 'Elegance beyond time', 'Ask Meera if you need a hand', 'night', { kind: 'meera' }),
    p('earrings-mirror', 'earrings', 'mirror', '', '', 'night', none),
    p('earrings-poster', 'earrings', 'poster', 'Under 499', 'Studs and hoops that go easy on the wallet', 'rose', { kind: 'collection', collection: 'budget' }),
    p('necklaces-mirror', 'necklaces', 'mirror', '', '', 'night', none),
    p('necklaces-poster', 'necklaces', 'poster', 'Layer it up', 'Chains and pearls that stack', 'sapphire', { kind: 'category', category: 'necklaces' }),
    p('bracelets-mirror', 'bracelets', 'mirror', '', '', 'night', none),
    p('bracelets-poster', 'bracelets', 'poster', 'Stack your wrist', 'Charm, tennis and link bracelets', 'emerald', { kind: 'category', category: 'bracelets' }),
    p('chains-mirror', 'chains', 'mirror', '', '', 'night', none),
    p('chains-poster', 'chains', 'poster', 'Cuban season', 'Flat links, secure clasps', 'slate', { kind: 'category', category: 'chains' }),
    p('watches-mirror', 'watches', 'mirror', '', '', 'night', none),
    p('watches-poster', 'watches', 'poster', 'Dial first', 'Watches finished like jewellery', 'amber', { kind: 'category', category: 'watches' }),
    p('exclusive-mirror', 'exclusive', 'mirror', '', '', 'night', none),
    p('exclusive-poster', 'exclusive', 'poster', 'Once it is gone, it is gone', 'Ask Meera about the Vault', 'ruby', { kind: 'meera' }),
  ];
}

/** A fresh copy every call, so callers may mutate freely. */
export function seedState(): CatalogState {
  return {
    v: 1,
    rooms: seedRooms.map((r) => ({ ...r })),
    shelves: seedShelves.map((s) => ({ ...s })),
    products: seedProducts(),
    promos: seedPromos(),
    orders: [],
  };
}

/** Frozen copy for server components (static params, sitemap, metadata). */
export const SEED: CatalogState = seedState();
