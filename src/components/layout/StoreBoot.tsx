'use client';

import { useStoreHydration } from '@/store';

/** Restores bag + wishlist from localStorage after first paint (keeps SSR markup stable). */
export function StoreBoot() {
  useStoreHydration();
  return null;
}
