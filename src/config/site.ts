/**
 * Fixed brand facts. Prices, policies and contact details the owner may change live in the database
 * (see data/settings.ts and the admin Settings tab), not here.
 */
export const site = {
  name: 'Mehrora',
  tagline: 'Elegance beyond time.',
  /** The brand line from the current mehrora.com */
  voice: 'I feel naked without jewellery.',
  description:
    'Premium artificial jewellery for women and men: earrings, necklaces, bracelets, chains and watches from ₹275. Walk through the 3D shop or browse online. Delivered across India.',
  /** Set NEXT_PUBLIC_SITE_URL to your domain. On Vercel the production domain is picked up automatically. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000'),
  instagramHandle: '@meh_rora',
  /** Pieces up to this price get the "Under" badge */
  budgetMax: 499,
} as const;
