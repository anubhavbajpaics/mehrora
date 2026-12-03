/** Finish of the plating. Shown to shoppers as Gold, Rose gold, Silver, Black and Antique gold. */
export type Metal = 'yellow' | 'rose' | 'white' | 'oxidised' | 'antique';
/** Stone or dial colour. The art engine draws these; shoppers see colour names (Azure, Scarlet, Veridia…). */
export type Stone = 'diamond' | 'ruby' | 'emerald' | 'sapphire' | 'pearl' | 'none';
export type Shape = 'round' | 'emerald' | 'oval' | 'pear';
export type Category = 'earrings' | 'necklaces' | 'bracelets' | 'chains' | 'watches' | 'rings';
export type Audience = 'women' | 'men' | 'unisex';
/** Kinds that have a hand-drawn SVG in components/art */
export type ArtKind =
  | 'solitaire'
  | 'halo'
  | 'trilogy'
  | 'band'
  | 'cocktail'
  | 'stud'
  | 'hoop'
  | 'jhumka'
  | 'drop'
  | 'chandbali'
  | 'pendant'
  | 'riviere'
  | 'medallion'
  | 'strand'
  | 'layered'
  | 'choker'
  | 'kada'
  | 'tennis'
  | 'chain'
  | 'cuban'
  | 'linkbr'
  | 'watch';
/** Shop kinds. Extra kinds borrow an existing drawing (see artKindOf in data/meta). */
export type Kind = ArtKind | 'set' | 'bangles' | 'anklet';
export type Occasion = 'wedding' | 'party' | 'festive' | 'everyday' | 'gifting';
export type Tag = 'new' | 'bestseller' | 'exclusive' | 'budget';
export type SizeKind = 'ring' | 'bangle' | 'chain' | 'bracelet';
/** Which view of a piece to draw. See components/art/ProductArt */
export type ArtView = 'studio' | 'night' | 'macro' | 'spec';

export type ShelfType = 'wall' | 'island';
export type RoomTheme = 'ruby' | 'rose' | 'sapphire' | 'emerald' | 'amber' | 'slate';

/** A room in the walk-in shop. Array order = order along the hall. */
export interface Room {
  id: string;
  name: string;
  line: string;
  theme: RoomTheme;
}

/** A shelf unit (wall) or display table (island) inside a room. */
export interface Shelf {
  id: string;
  roomId: string;
  name: string;
  type: ShelfType;
  /** wall units only: how many planks (1–4). Each plank holds 6 pieces. */
  tiers: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: Category;
  kind: Kind;
  /** Who it is for. Drives the Women's and Men's shops. */
  audience: Audience;
  /** Which room the piece belongs to */
  roomId: string;
  /** Which shelf it stands on. null = in the stockroom (sold online, not on display) */
  shelfId: string | null;
  /** Selling price in INR */
  price: number;
  /** MRP – shown struck through when above the price */
  compareAt?: number;
  /** First entry is the default */
  metals: Metal[];
  /** First entry is the default */
  stones: Stone[];
  shape?: Shape;
  weight: string;
  /** e.g. "Brass alloy · 1-gram gold plating" */
  material: string;
  occasions: Occasion[];
  tags: Tag[];
  rating: number;
  reviews: number;
  short: string;
  story: string[];
  sizeKind?: SizeKind;
  /** Pieces on hand. 0 = sold out */
  stock: number;
  /** Order on the shelf (lower first) */
  pos?: number;
  /** ISO date – used by "Newest" sort */
  createdAt: string;
  /** Optional real photo (URL or small data URL). Replaces the drawn art on the page and the shelf tag. */
  image?: string;
  /** More photos for the product page gallery */
  gallery?: string[];
  /** Sample piece that came with the template. The admin can remove all of them in one go. */
  sample?: boolean;
  /** WooCommerce product id when the piece was imported from the old store */
  wooId?: number;
}

export type OrderStatus = 'new' | 'packed' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderAddress {
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  pincode: string;
  city: string;
  state: string;
}

export interface StoreOrderLine {
  id: string;
  name: string;
  metal: Metal;
  stone: Stone;
  size?: string;
  qty: number;
  unit: number;
}

export interface StoreOrder {
  id: string;
  placedAt: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  address: OrderAddress;
  payment: string;
  gift: boolean;
  giftNote?: string;
  coupon?: string;
  lines: StoreOrderLine[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  status: OrderStatus;
}

/** A poster, banner or mirror hung in the walk-in shop. Everything on the walls that is not a shelf is one of these. */
export type PromoStyle = 'poster' | 'banner' | 'mirror';
export type PromoTheme = RoomTheme | 'night';
/** Ready-made groups of pieces a poster can point at. */
export type CollectionId = 'new' | 'bestseller' | 'exclusive' | 'budget' | 'sale' | 'gifting' | 'women' | 'men';
/** What happens when a shopper taps it in the shop. */
export type PromoLink =
  | { kind: 'none' }
  | { kind: 'meera' }
  | { kind: 'room'; roomId: string }
  | { kind: 'product'; productId: string }
  | { kind: 'category'; category: Category }
  | { kind: 'collection'; collection: CollectionId };

export interface Promo {
  id: string;
  /** 'lobby' | 'hall' | 'end' (back wall of the hall) | a room id */
  where: string;
  style: PromoStyle;
  title: string;
  sub: string;
  theme: PromoTheme;
  /** Optional picture (URL or small data URL) printed on the poster or banner */
  image?: string;
  link: PromoLink;
  on: boolean;
}

/** Everything the shop and the walk-in 3D view read from. Orders are admin-only and never part of the public payload. */
export interface CatalogState {
  v: 1;
  rooms: Room[];
  shelves: Shelf[];
  products: Product[];
  promos: Promo[];
  orders: StoreOrder[];
}

export interface Review {
  id: string;
  name: string;
  city: string;
  rating: number;
  title: string;
  body: string;
  date: string;
  verified: boolean;
}
