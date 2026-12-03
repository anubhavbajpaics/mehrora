'use client';

import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Metal, Product, Stone } from '@/data/types';
import { priceFor, productBySlug } from '@/data/model';
import { getCatalog } from './catalog';

/* ───────────────────────────── Cart ───────────────────────────── */

export interface CartLine {
  /** unique per product + options */
  key: string;
  id: string;
  metal: Metal;
  stone: Stone;
  size?: string;
  qty: number;
}

export type NewCartLine = Omit<CartLine, 'key' | 'qty'> & { qty?: number };

export const lineKey = (l: Pick<CartLine, 'id' | 'metal' | 'stone' | 'size'>) => [l.id, l.metal, l.stone, l.size ?? ''].join('|');

interface CartState {
  lines: CartLine[];
  gift: boolean;
  add: (line: NewCartLine) => void;
  remove: (key: string) => void;
  setQty: (key: string, qty: number) => void;
  setGift: (v: boolean) => void;
  clear: () => void;
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      gift: false,
      add: (line) =>
        set((s) => {
          const key = lineKey(line);
          const qty = line.qty ?? 1;
          const existing = s.lines.find((l) => l.key === key);
          if (existing) {
            return { lines: s.lines.map((l) => (l.key === key ? { ...l, qty: Math.min(9, l.qty + qty) } : l)) };
          }
          return { lines: [...s.lines, { ...line, key, qty: Math.min(9, qty) }] };
        }),
      remove: (key) => set((s) => ({ lines: s.lines.filter((l) => l.key !== key) })),
      setQty: (key, qty) =>
        set((s) => ({
          lines: qty <= 0 ? s.lines.filter((l) => l.key !== key) : s.lines.map((l) => (l.key === key ? { ...l, qty: Math.min(9, qty) } : l)),
        })),
      setGift: (gift) => set({ gift }),
      clear: () => set({ lines: [], gift: false }),
    }),
    {
      name: 'mehrora-cart-v1',
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ lines: s.lines, gift: s.gift }),
    },
  ),
);

/** Cart lines carry the product id; older carts may hold the slug. */
export const findProduct = (list: Product[], key: string) => list.find((p) => p.id === key) ?? productBySlug(list, key);

export function lineUnitPrice(l: CartLine) {
  const p = findProduct(getCatalog().products, l.id);
  return p ? priceFor(p, l.metal, l.stone) : 0;
}
export const lineTotal = (l: CartLine) => lineUnitPrice(l) * l.qty;
export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty, 0);
export const cartSubtotal = (lines: CartLine[]) => lines.reduce((n, l) => n + lineTotal(l), 0);

/* ─────────────────────────── Wishlist ─────────────────────────── */

interface WishState {
  ids: string[];
  toggle: (id: string) => boolean; // returns new state (true = saved)
  remove: (id: string) => void;
  clear: () => void;
}

export const useWishlist = create<WishState>()(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (id) => {
        const has = get().ids.includes(id);
        set({ ids: has ? get().ids.filter((x) => x !== id) : [id, ...get().ids] });
        return !has;
      },
      remove: (id) => set({ ids: get().ids.filter((x) => x !== id) }),
      clear: () => set({ ids: [] }),
    }),
    {
      name: 'mehrora-wishlist-v1',
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
    },
  ),
);

/* ───────────────── Guest details (this device only) ─────────────────
   There are no accounts. The checkout remembers the last address on this device, and the order numbers, so
   "Track order" can be pre-filled. Card details are never stored anywhere: payment is cash on delivery or a link. */

export interface Address {
  name: string;
  phone: string;
  email: string;
  line1: string;
  line2?: string;
  pincode: string;
  city: string;
  state: string;
}

export interface PlacedOrder {
  id: string;
  placedAt: string;
  total: number;
  phone: string;
}

interface GuestState {
  address: Address | null;
  orders: PlacedOrder[];
  /** the welcome code, once this person has joined the newsletter */
  code: string | null;
  saveAddress: (a: Address | null) => void;
  addOrder: (o: PlacedOrder) => void;
  setCode: (c: string | null) => void;
}

export const useGuest = create<GuestState>()(
  persist(
    (set) => ({
      address: null,
      orders: [],
      code: null,
      saveAddress: (address) => set({ address }),
      addOrder: (o) => set((s) => ({ orders: [o, ...s.orders.filter((x) => x.id !== o.id)].slice(0, 20) })),
      setCode: (code) => set({ code }),
    }),
    { name: 'mehrora-guest-v1', storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);

/* ───────────────────────── Recently viewed ───────────────────────── */

interface RecentState {
  ids: string[];
  push: (id: string) => void;
}

export const useRecent = create<RecentState>()(
  persist(
    (set, get) => ({
      ids: [],
      push: (id) => {
        if (get().ids[0] === id) return;
        set({ ids: [id, ...get().ids.filter((x) => x !== id)].slice(0, 12) });
      },
    }),
    { name: 'mehrora-recent-v1', storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);

/* ──────────────────────────── UI state ─────────────────────────── */

export interface ToastItem {
  id: number;
  message: string;
  action?: { label: string; href?: string; onClick?: () => void };
  /** 'error' swaps the confirmation tick for an alert mark */
  tone?: 'error';
}

export type HeaderTone = 'light' | 'dark';

interface UIState {
  hydrated: boolean;
  cartOpen: boolean;
  searchOpen: boolean;
  menuOpen: boolean;
  /** the product page's sticky add-to-bag bar is showing, so the phone tab bar steps aside */
  buyBar: boolean;
  /** 'dark' = page starts with a dark hero, so the header is transparent with light text at the top */
  headerTone: HeaderTone;
  toasts: ToastItem[];
  setCartOpen: (v: boolean) => void;
  setSearchOpen: (v: boolean) => void;
  setMenuOpen: (v: boolean) => void;
  setBuyBar: (v: boolean) => void;
  setHeaderTone: (t: HeaderTone) => void;
  toast: (message: string, action?: ToastItem['action'], tone?: ToastItem['tone']) => void;
  dismissToast: (id: number) => void;
}

let toastId = 0;

export const useUI = create<UIState>()((set) => ({
  hydrated: false,
  cartOpen: false,
  searchOpen: false,
  menuOpen: false,
  buyBar: false,
  headerTone: 'light',
  toasts: [],
  setCartOpen: (cartOpen) => set({ cartOpen }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  setMenuOpen: (menuOpen) => set({ menuOpen }),
  setBuyBar: (buyBar) => set({ buyBar }),
  setHeaderTone: (headerTone) => set({ headerTone }),
  toast: (message, action, tone) => set((s) => ({ toasts: [...s.toasts.slice(-2), { id: ++toastId, message, action, tone }] })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

/** Mounted once in the root layout: restores cart, wishlist and saved details from localStorage after first paint. */
export function useStoreHydration() {
  useEffect(() => {
    Promise.all([useCart.persist.rehydrate(), useWishlist.persist.rehydrate(), useGuest.persist.rehydrate(), useRecent.persist.rehydrate()]).then(() => {
      useUI.setState({ hydrated: true });
    });
  }, []);
}

/** True once persisted stores have loaded. Use to avoid flashing "empty" states. */
export function useHydrated() {
  return useUI((s) => s.hydrated);
}

/** Convenience: add to bag. Opens the drawer, or (when the drawer is not wanted) confirms with a toast. */
export function addToBag(line: NewCartLine, opts: { openDrawer?: boolean } = { openDrawer: true }) {
  useCart.getState().add(line);
  const ui = useUI.getState();
  if (opts.openDrawer !== false) {
    ui.setCartOpen(true);
    return;
  }
  const p = findProduct(getCatalog().products, line.id);
  ui.toast(`${p?.name ?? 'Item'} added to your bag`, { label: 'View bag', onClick: () => useUI.getState().setCartOpen(true) });
}

/** Safe selector for counts that must not mismatch SSR. */
export function useBagCount() {
  const lines = useCart((s) => s.lines);
  const ready = useHydrated();
  return ready ? cartCount(lines) : 0;
}
export function useWishCount() {
  const ids = useWishlist((s) => s.ids);
  const ready = useHydrated();
  return ready ? ids.length : 0;
}

/** Re-render once on the client – for values that depend on Date.now() or window. */
export function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m;
}
