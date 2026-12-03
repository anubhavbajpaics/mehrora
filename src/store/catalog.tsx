'use client';

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import type { CatalogState } from '@/data/types';
import { DEFAULT_SETTINGS, type SiteSettings } from '@/data/settings';

/**
 * What the browser knows about the shop.
 *
 *  - The server reads the catalogue from the database (cached for a minute) and passes it to <CatalogProvider>,
 *    so every page is rendered with real data on the very first paint.
 *  - The admin screens replace it with the live copy they are editing (`setLive`), so a change shows up in the
 *    storefront and in the 3D shop in the same tab straight away.
 *  - Shoppers who keep a tab open get a quiet refresh when they come back to it.
 */

export interface Boot {
  catalog: CatalogState;
  settings: SiteSettings;
  /** 'db' = read from the database, 'sample' = built-in sample shop (no database connected yet) */
  source: 'db' | 'sample';
}

const EMPTY: Boot = { catalog: { v: 1, rooms: [], shelves: [], products: [], promos: [], orders: [] }, settings: DEFAULT_SETTINGS, source: 'sample' };
const Ctx = createContext<Boot>(EMPTY);

interface Live {
  catalog: CatalogState | null;
  settings: SiteSettings | null;
  /** what the server said last time we asked (null = nothing newer than the page itself) */
  source: Boot['source'] | null;
  /** true once the server has answered since this page opened */
  checked: boolean;
  /** true while the admin is editing: the quiet refresh must not overwrite their changes */
  admin: boolean;
}

let boot: Boot = EMPTY;
let live: Live = { catalog: null, settings: null, source: null, checked: false, admin: false };
const listeners = new Set<() => void>();

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

export function setLive(next: Partial<Live>) {
  live = { ...live, ...next };
  listeners.forEach((l) => l());
}
export const getLive = () => live;

/** Non-hook reads for event handlers and the 3D engine. */
export const getCatalog = (): CatalogState => live.catalog ?? boot.catalog;
export const getSettings = (): SiteSettings => live.settings ?? boot.settings;

export const useCatalog = (): CatalogState => {
  const ctx = useContext(Ctx);
  const l = useSyncExternalStore(subscribe, () => live.catalog, () => null);
  return l ?? ctx.catalog;
};
export const useSettings = (): SiteSettings => {
  const ctx = useContext(Ctx);
  const l = useSyncExternalStore(subscribe, () => live.settings, () => null);
  return l ?? ctx.settings;
};
export const useSource = (): Boot['source'] => {
  const ctx = useContext(Ctx);
  const l = useSyncExternalStore(subscribe, () => live.source, () => null);
  return l ?? ctx.source;
};

/** False while a page that was built without the database is still asking the server what it holds now. */
export const useSourceChecked = (): boolean => {
  const ctx = useContext(Ctx);
  const l = useSyncExternalStore(subscribe, () => live.checked, () => false);
  return ctx.source === 'db' || l;
};

const REFRESH_AFTER_MS = 90_000;
/** When a page built without the database cannot reach the server, look again a few times before giving up. */
const FIRST_LOOK_RETRIES_MS = [2_000, 5_000, 12_000, 30_000];

export function CatalogProvider({ data, children }: { data: Boot; children: ReactNode }) {
  if (typeof window !== 'undefined') boot = data;

  useEffect(() => {
    // Pages built before a database was connected carry the sample shop: check once what the server holds now.
    let last = Date.now();
    let fp = JSON.stringify(data.catalog) + JSON.stringify(data.settings);
    let busy = false;
    /** true when the server answered (even with "nothing new") */
    const pull = async (): Promise<boolean> => {
      if (busy || live.admin) return true;
      busy = true;
      try {
        const r = await fetch('/api/catalog', { cache: 'no-store' });
        if (!r.ok) return false;
        const d = (await r.json()) as Boot;
        const next = JSON.stringify(d.catalog) + JSON.stringify(d.settings);
        if (!live.admin) {
          if (next !== fp || d.source !== (live.source ?? data.source)) {
            fp = next;
            setLive({ catalog: d.catalog, settings: d.settings, source: d.source, checked: true });
          } else if (!live.checked) setLive({ checked: true });
        }
        return true;
      } catch {
        return false; // offline: keep what we have
      } finally {
        busy = false;
        last = Date.now();
      }
    };
    let cancelled = false;
    const timers: number[] = [];
    const firstLook = async (i = 0): Promise<void> => {
      if (cancelled || (await pull())) return;
      if (i < FIRST_LOOK_RETRIES_MS.length) timers.push(window.setTimeout(() => void firstLook(i + 1), FIRST_LOOK_RETRIES_MS[i]));
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - last > REFRESH_AFTER_MS) void pull();
    };
    document.addEventListener('visibilitychange', onVisible);
    if (data.source !== 'db') void firstLook();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void pull();
    }, 5 * 60_000);
    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, [data]);

  return <Ctx.Provider value={data}>{children}</Ctx.Provider>;
}
