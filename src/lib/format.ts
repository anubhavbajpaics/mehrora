/**
 * Money + date formatting. Change CURRENCY / LOCALE here to re-skin the whole site
 * for another market (all prices in data/products.ts are plain numbers).
 */
export const LOCALE = 'en-IN';
export const CURRENCY = 'INR';

const money = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  maximumFractionDigits: 0,
});

/** 124000 → "₹1,24,000" */
export function formatPrice(value: number): string {
  return money.format(value).replace(/\s/g, '');
}

/** 1240000 → "₹12.4 lakh" – used only for compact marketing copy */
export function formatShort(value: number): string {
  if (value >= 10_00_000) return `₹${(value / 10_00_000).toFixed(1).replace('.0', '')} lakh`;
  if (value >= 1000) return `₹${Math.round(value / 1000)}k`;
  return `₹${value}`;
}

export function formatDate(d: Date, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return new Intl.DateTimeFormat(LOCALE, opts).format(d);
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}
