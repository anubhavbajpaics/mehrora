/**
 * Store settings the owner edits in the admin (Settings tab). Stored in the database, so a change shows on the
 * live site in about a minute with no redeploy. Everything here is a placeholder until the client confirms it.
 */
export interface SiteSettings {
  /** Text in the bar at the very top of every page. Empty hides the bar. */
  announcement: string;
  /** Free shipping once the bag holds this many pieces */
  freeShipMinItems: number;
  /** Shipping charge below that */
  deliveryFee: number;
  /** Automatic discount once the bag reaches this amount (INR) */
  autoDiscountMin: number;
  autoDiscountPercent: number;
  /** Code given to newsletter sign-ups. First order only, one per customer. */
  welcomeCode: string;
  welcomePercent: number;
  codEnabled: boolean;
  /** Cash on delivery is offered up to this order total */
  codMax: number;
  returnDays: number;
  /** Working days, from and to */
  deliveryDays: [number, number];
  email: string;
  phone: string;
  /** Digits with country code, e.g. 919800000000. Turns on the WhatsApp buttons. */
  whatsapp: string;
  instagram: string;
  address: string[];
  hours: string;
  /** Show star ratings and reviews on pieces that have them */
  showReviews: boolean;
}

export const DEFAULT_SETTINGS: SiteSettings = {
  announcement: 'Shop for ₹999 and get 10% flat off. Free shipping on any two pieces.',
  freeShipMinItems: 2,
  deliveryFee: 79,
  autoDiscountMin: 999,
  autoDiscountPercent: 10,
  welcomeCode: 'WELCOME20',
  welcomePercent: 20,
  codEnabled: true,
  codMax: 5000,
  returnDays: 7,
  deliveryDays: [4, 7],
  email: 'hello@mehrora.com',
  phone: '',
  whatsapp: (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_WHATSAPP) || '',
  instagram: 'https://www.instagram.com/meh_rora/',
  address: [],
  hours: 'Monday to Saturday, 10:00 AM to 6:00 PM',
  showReviews: false,
};

const str = (v: unknown, d: string, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : d);
const num = (v: unknown, d: number, lo: number, hi: number) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : d;
};

/** Takes whatever is stored (or posted) and returns a complete, safe settings object. */
export function sanitizeSettings(raw: unknown): SiteSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  const days = Array.isArray(r.deliveryDays) ? r.deliveryDays : d.deliveryDays;
  const a = num(days[0], d.deliveryDays[0], 0, 60);
  const b = num(days[1], d.deliveryDays[1], 0, 60);
  return {
    announcement: str(r.announcement, d.announcement, 160),
    freeShipMinItems: num(r.freeShipMinItems, d.freeShipMinItems, 0, 20),
    deliveryFee: num(r.deliveryFee, d.deliveryFee, 0, 5000),
    autoDiscountMin: num(r.autoDiscountMin, d.autoDiscountMin, 0, 1000000),
    autoDiscountPercent: num(r.autoDiscountPercent, d.autoDiscountPercent, 0, 90),
    welcomeCode: str(r.welcomeCode, d.welcomeCode, 24).toUpperCase().replace(/[^A-Z0-9]/g, '') || d.welcomeCode,
    welcomePercent: num(r.welcomePercent, d.welcomePercent, 0, 90),
    codEnabled: typeof r.codEnabled === 'boolean' ? r.codEnabled : d.codEnabled,
    codMax: num(r.codMax, d.codMax, 0, 1000000),
    returnDays: num(r.returnDays, d.returnDays, 0, 90),
    deliveryDays: [Math.min(a, b), Math.max(a, b)],
    email: str(r.email, d.email, 120),
    phone: str(r.phone, d.phone, 30),
    whatsapp: str(r.whatsapp, d.whatsapp, 20).replace(/\D/g, ''),
    instagram: str(r.instagram, d.instagram, 200),
    address: Array.isArray(r.address) ? r.address.map((x) => str(x, '', 120)).filter(Boolean).slice(0, 5) : d.address,
    hours: str(r.hours, d.hours, 120),
    showReviews: typeof r.showReviews === 'boolean' ? r.showReviews : d.showReviews,
  };
}
