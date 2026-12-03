import { sizeOptions } from '@/data/meta';
import type { Product } from '@/data/types';
import type { SiteSettings } from '@/data/settings';

export type PaymentMethod = 'cod' | 'link';

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cod: 'Cash on delivery',
  link: 'UPI or card, link sent on WhatsApp',
};

export interface Coupon {
  code: string;
  percent: number;
}

export const isWelcomeCode = (code: string, s: Pick<SiteSettings, 'welcomeCode'>) => !!code.trim() && code.trim().toUpperCase() === s.welcomeCode.toUpperCase();

/**
 * The one pricing function. The browser uses it to show the bag, and the server runs the very same code when it
 * places an order, so what the shopper sees is what is charged. The best single discount applies (they do not stack).
 */
export function priceCart(subtotal: number, count: number, s: SiteSettings, coupon: Coupon | null = null) {
  const auto = subtotal >= s.autoDiscountMin && s.autoDiscountPercent > 0 ? s.autoDiscountPercent : 0;
  const cp = coupon?.percent ?? 0;
  const percent = Math.max(auto, cp);
  const discountLabel = percent === 0 ? '' : cp > auto ? `${coupon!.code}, ${cp}% off` : `${percent}% off over ₹${s.autoDiscountMin.toLocaleString('en-IN')}`;
  const discount = Math.round((subtotal * percent) / 100);
  const shipping = count === 0 || count >= s.freeShipMinItems ? 0 : s.deliveryFee;
  return {
    subtotal,
    count,
    percent,
    discount,
    discountLabel,
    shipping,
    total: subtotal - discount + shipping,
    /** how many more pieces unlock free shipping (0 once unlocked) */
    piecesToFreeShip: count === 0 ? s.freeShipMinItems : Math.max(0, s.freeShipMinItems - count),
    /** how much more to spend to unlock the automatic discount */
    spendToDiscount: Math.max(0, s.autoDiscountMin - subtotal),
  };
}

const day = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** "4 Dec to 7 Dec". Compute on the client only (depends on today's date). */
export function deliveryWindow(s: Pick<SiteSettings, 'deliveryDays'>, from = new Date()) {
  const [a, b] = s.deliveryDays;
  const start = new Date(from);
  start.setDate(start.getDate() + a);
  const end = new Date(from);
  end.setDate(end.getDate() + b);
  return `${day(start)} to ${day(end)}`;
}

/** "Ring size 12", "Length 18 in" */
export function sizeText(product: Product, size?: string) {
  if (!size || !product.sizeKind) return null;
  const { label } = sizeOptions[product.sizeKind];
  return product.sizeKind === 'ring' ? `${label} ${size}` : `${label} ${size} in`;
}

/** Digits only, last ten (Indian mobile numbers). Empty when it is not a valid number. */
export function cleanPhone(v: string) {
  const d = v.replace(/\D/g, '');
  const ten = d.length > 10 ? d.slice(-10) : d;
  return /^[6-9]\d{9}$/.test(ten) ? ten : '';
}

export const whatsappLink = (number: string, text: string) => `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
