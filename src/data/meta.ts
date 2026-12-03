import type { ArtKind, Audience, Category, Kind, Metal, Occasion, RoomTheme, Shape, SizeKind, Stone } from './types';

export interface MetalMeta {
  name: string;
  /** short label for chips */
  short: string;
  /** what the plating is, in plain words */
  plating: string;
  /** light → mid → deep, for swatches */
  swatch: [string, string, string];
  note: string;
}

/** Finishes. Price does not change with the finish. */
export const metalMeta: Record<Metal, MetalMeta> = {
  yellow: {
    name: 'Gold',
    short: 'Gold',
    plating: 'gold-tone plating',
    swatch: ['#fff1bd', '#e8b94e', '#a87618'],
    note: 'A warm yellow gold finish.',
  },
  rose: {
    name: 'Rose gold',
    short: 'Rose gold',
    plating: 'rose gold-tone plating',
    swatch: ['#ffe7dc', '#eeb09a', '#bd7a60'],
    note: 'A soft blush tone that flatters most skin tones.',
  },
  white: {
    name: 'Silver',
    short: 'Silver',
    plating: 'silver-tone plating',
    swatch: ['#ffffff', '#d9deea', '#8f97ab'],
    note: 'Cool silver-white shine that lets the stones lead.',
  },
  oxidised: {
    name: 'Black',
    short: 'Black',
    plating: 'black oxidised finish',
    swatch: ['#b9bec9', '#6b707c', '#2b2e36'],
    note: 'Deep black finish with a quiet shine. Pairs with everything.',
  },
  antique: {
    name: 'Antique gold',
    short: 'Antique',
    plating: 'matte antique gold-tone finish',
    swatch: ['#ecd790', '#b0883a', '#6d4f16'],
    note: 'Matte, aged gold finish popular in temple jewellery.',
  },
};

export interface StoneMeta {
  name: string;
  /** relative price factor (kept for the art engine; prices do not change by stone) */
  factor: number;
  note: string;
  /** css pool class */
  pool: string;
  /** css gem class */
  gem: string;
  /** mid-tone colour for dots */
  dot: string;
}

export const stoneMeta: Record<Stone, StoneMeta> = {
  diamond: { name: 'Clear crystal', factor: 1, note: 'American diamond (cubic zirconia) with a bright white sparkle.', pool: 'pool-diamond', gem: 'gem-diamond', dot: '#d9e0f2' },
  ruby: { name: 'Scarlet', factor: 1, note: 'Deep red stones with a glassy shine.', pool: 'pool-ruby', gem: 'gem-ruby', dot: '#d82b52' },
  emerald: { name: 'Veridia green', factor: 1, note: 'Rich green with a clean, even colour.', pool: 'pool-emerald', gem: 'gem-emerald', dot: '#1fa56f' },
  sapphire: { name: 'Azure', factor: 1, note: 'Bright blue stones with a glassy shine.', pool: 'pool-sapphire', gem: 'gem-sapphire', dot: '#3a58cf' },
  pearl: { name: 'Pearl', factor: 1, note: 'Glass-core pearls with a soft, lustrous coat.', pool: 'pool-pearl', gem: 'gem-none', dot: '#f1e3e1' },
  none: { name: 'Plain', factor: 1, note: 'Metal only, no stones.', pool: 'pool-none', gem: 'gem-none', dot: '#e8b94e' },
};

export const shapeLabel: Record<Shape, string> = {
  round: 'Round',
  emerald: 'Emerald cut',
  oval: 'Oval',
  pear: 'Pear',
};

export const categoryOrder: Category[] = ['earrings', 'necklaces', 'bracelets', 'chains', 'watches', 'rings'];

export const categoryMeta: Record<Category, { name: string; singular: string; line: string }> = {
  earrings: { name: 'Earrings', singular: 'pair of earrings', line: 'Studs, hoops and drops for every mood.' },
  necklaces: { name: 'Necklaces', singular: 'necklace', line: 'Pendants, chokers and pearls that sit just right.' },
  bracelets: { name: 'Bracelets', singular: 'bracelet', line: 'Charm bracelets, cuffs and Cuban links.' },
  chains: { name: 'Chains', singular: 'chain', line: 'Cuban, rope and layered chains for him and her.' },
  watches: { name: 'Watches', singular: 'watch', line: 'Dial-first watches finished like jewellery.' },
  rings: { name: 'Rings', singular: 'ring', line: 'Cocktail rings, stackers and solitaires.' },
};

export const audienceMeta: Record<Audience, { name: string; line: string }> = {
  women: { name: "Women's", line: 'Earrings, necklaces, bracelets and watches for her.' },
  men: { name: "Men's", line: 'Chains, bracelets and watches for him.' },
  unisex: { name: 'For anyone', line: 'Wear it your way.' },
};

export const kindLabel: Record<Kind, string> = {
  solitaire: 'Solitaire ring',
  halo: 'Halo ring',
  trilogy: 'Three-stone ring',
  band: 'Band ring',
  cocktail: 'Cocktail ring',
  stud: 'Studs',
  hoop: 'Hoops',
  jhumka: 'Jhumkas',
  drop: 'Drop earrings',
  chandbali: 'Chandbalis',
  pendant: 'Pendant',
  riviere: 'Stone line necklace',
  medallion: 'Medallion',
  strand: 'Pearl strand',
  layered: 'Layered chain',
  choker: 'Choker',
  kada: 'Kada',
  tennis: 'Tennis bracelet',
  chain: 'Chain bracelet',
  cuban: 'Cuban chain',
  linkbr: 'Link bracelet',
  watch: 'Watch',
  set: 'Necklace set',
  bangles: 'Bangle set',
  anklet: 'Anklet',
};

export const kindCategory: Record<Kind, Category> = {
  solitaire: 'rings',
  halo: 'rings',
  trilogy: 'rings',
  band: 'rings',
  cocktail: 'rings',
  stud: 'earrings',
  hoop: 'earrings',
  jhumka: 'earrings',
  drop: 'earrings',
  chandbali: 'earrings',
  pendant: 'necklaces',
  riviere: 'necklaces',
  medallion: 'necklaces',
  strand: 'necklaces',
  layered: 'necklaces',
  choker: 'necklaces',
  chain: 'bracelets',
  cuban: 'chains',
  linkbr: 'bracelets',
  watch: 'watches',
  set: 'necklaces',
  kada: 'bracelets',
  tennis: 'bracelets',
  bangles: 'bracelets',
  anklet: 'bracelets',
};

/** Kinds without their own drawing borrow one. */
const ART_ALIAS: Partial<Record<Kind, ArtKind>> = { set: 'choker', bangles: 'kada', anklet: 'chain' };
export const artKindOf = (k: Kind): ArtKind => (ART_ALIAS[k] ?? k) as ArtKind;

export const allKinds = Object.keys(kindLabel) as Kind[];

/** Which sizing the page asks for. Most pieces are adjustable, so only bangles ask. */
export const defaultSizeKind = (k: Kind): SizeKind | undefined => (k === 'kada' || k === 'bangles' ? 'bangle' : undefined);

export const occasionMeta: Record<Occasion, { name: string; line: string }> = {
  wedding: { name: 'Wedding', line: 'For the big day and the functions around it.' },
  party: { name: 'Party', line: 'Bright, light and made for a night out.' },
  festive: { name: 'Festive', line: 'Made for lamps, silk and long evenings.' },
  everyday: { name: 'Everyday', line: 'Light enough to forget, bright enough to notice.' },
  gifting: { name: 'Gifts', line: 'Boxed, wrapped and ready to hand over.' },
};

export const sizeOptions: Record<SizeKind, { label: string; unit: string; options: string[]; helper: string }> = {
  ring: {
    label: 'Ring size',
    unit: 'India size',
    options: ['8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22'],
    helper: 'India sizes run from the inner circumference in mm, minus 40.',
  },
  bangle: {
    label: 'Bangle size',
    unit: 'inches',
    options: ['2.2', '2.4', '2.6', '2.8'],
    helper: 'Inner diameter in inches. If you are between sizes, go up.',
  },
  chain: { label: 'Length', unit: 'inches', options: ['16', '18', '20'], helper: 'Measured end to end, including the clasp.' },
  bracelet: { label: 'Length', unit: 'inches', options: ['6.5', '7', '7.5'], helper: 'Measured end to end, including the clasp.' },
};

/** India ring size → inner diameter (mm) and nearest US size. */
export function ringSizeInfo(indiaSize: number) {
  const circumference = indiaSize + 40;
  const diameter = circumference / Math.PI;
  const us = (diameter - 11.63) / 0.8128;
  return {
    india: indiaSize,
    circumference,
    diameter: Math.round(diameter * 10) / 10,
    us: Math.round(us * 2) / 2,
  };
}

/** Colours for a room in the walk-in shop (3D) and its chips in the admin. */
export interface ThemeMeta {
  name: string;
  wall: string;
  trim: string;
  floorA: string;
  floorB: string;
  /** fixtures: shelf frames, tables */
  wood: string;
  /** velvet on busts and stands */
  velvet: string;
  /** sign + chip colour */
  accent: string;
}

export const roomThemes: Record<RoomTheme, ThemeMeta> = {
  ruby: { name: 'Scarlet', wall: '#7a1236', trim: '#e3b865', floorA: '#f2e6da', floorB: '#d4b9a4', wood: '#4a1a24', velvet: '#8e1a3f', accent: '#B3123C' },
  rose: { name: 'Blush', wall: '#d9a0ae', trim: '#fff3ee', floorA: '#f8eeea', floorB: '#e6cfcb', wood: '#6a4551', velvet: '#c26f86', accent: '#c4506f' },
  sapphire: { name: 'Azure', wall: '#2b3585', trim: '#d6d0f0', floorA: '#ebeaf6', floorB: '#c6c4e0', wood: '#1f2250', velvet: '#3a4bb0', accent: '#3a4bb0' },
  emerald: { name: 'Veridia', wall: '#14604f', trim: '#ead9a2', floorA: '#f0ead8', floorB: '#cfc7a3', wood: '#173b33', velvet: '#1f7a64', accent: '#1a8c6a' },
  amber: { name: 'Golden', wall: '#94602f', trim: '#f3dfae', floorA: '#b0793f', floorB: '#946432', wood: '#4a3018', velvet: '#b8793a', accent: '#b8793a' },
  slate: { name: 'Midnight', wall: '#343746', trim: '#c9ccd8', floorA: '#575a68', floorB: '#42444f', wood: '#2d303d', velvet: '#555969', accent: '#6c7188' },
};
