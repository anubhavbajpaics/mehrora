'use client';

import { useSyncExternalStore } from 'react';
import type { CatalogState, Product, Promo, Room, Shelf } from '@/data/types';
import type { SiteSettings } from '@/data/settings';
import { reduce, type Op, type Result } from '@/data/ops';
import { getCatalog, getSettings, setLive } from './catalog';

/**
 * The admin's side of the live shop.
 *
 * Every change is one `Op` (src/data/ops.ts). It is applied here first, so the screen answers instantly, and
 * is sent to the server in the background, which runs the very same rules against the database. If the server
 * refuses a change, the screen goes back to what the database holds and says why.
 */

export type { Result, Op };
export { PROMO_PLACES } from '@/data/ops';

export interface Sync {
  /** changes not yet saved */
  pending: number;
  /** last save problem, cleared by the next good save */
  error: string | null;
  /** null until we have asked the server */
  authed: boolean | null;
  configured: boolean;
  defaultPassword: boolean;
  database: 'postgres' | 'local' | 'none' | null;
  photos: boolean;
  loaded: boolean;
}

let sync: Sync = { pending: 0, error: null, authed: null, configured: true, defaultPassword: false, database: null, photos: false, loaded: false };
const listeners = new Set<() => void>();
const setSync = (p: Partial<Sync>) => {
  sync = { ...sync, ...p };
  listeners.forEach((l) => l());
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
export const useSync = () => useSyncExternalStore(subscribe, () => sync, () => sync);
export const getSync = () => sync;

/* ───────────────────────────── server calls ───────────────────────────── */

export async function api<T = any>(path: string, init: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const res = await fetch(path, {
    method: init.method ?? (init.body || init.form ? 'POST' : 'GET'),
    headers: init.body ? { 'content-type': 'application/json' } : undefined,
    body: init.form ?? (init.body ? JSON.stringify(init.body) : undefined),
    cache: 'no-store',
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* not json */
  }
  if (res.status === 401) setSync({ authed: false });
  if (!res.ok) throw new Error(data?.error || `The server answered ${res.status}.`);
  return data as T;
}

export async function checkSession() {
  try {
    const d = await api<{ authed: boolean; configured: boolean; defaultPassword: boolean; database: Sync['database']; photos: boolean }>('/api/admin/session');
    setSync({ authed: d.authed, configured: d.configured, defaultPassword: d.defaultPassword, database: d.database, photos: d.photos });
    return d;
  } catch {
    setSync({ authed: false });
    return null;
  }
}

export async function login(password: string): Promise<Result> {
  try {
    await api('/api/admin/login', { body: { password } });
    setSync({ authed: true });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Could not sign in.' };
  }
}

export async function logout() {
  try {
    await api('/api/admin/logout', { method: 'POST', body: {} });
  } catch {
    /* ignore */
  }
  queue = [];
  setLive({ catalog: null, settings: null, admin: false });
  setSync({ authed: false, loaded: false, pending: 0, error: null });
}

/** Reads the current catalogue and settings from the database into the admin screens. */
export async function loadAdmin(): Promise<Result> {
  try {
    const d = await api<{ catalog: CatalogState; settings: SiteSettings; database: Sync['database'] }>('/api/admin/catalog');
    setLive({ catalog: d.catalog, settings: d.settings, admin: true });
    setSync({ loaded: true, database: d.database, authed: true });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Could not load the shop.' };
  }
}

export async function saveSettings(next: SiteSettings): Promise<Result> {
  try {
    const d = await api<{ settings: SiteSettings }>('/api/admin/settings', { method: 'PUT', body: next });
    setLive({ settings: d.settings });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Could not save the settings.' };
  }
}

/* ───────────────────────────── change queue ───────────────────────────── */

let queue: Op[] = [];
let sending = false;

function flush() {
  if (sending || !queue.length) return;
  sending = true;
  const batch = queue.splice(0, 50);
  api('/api/admin/ops', { body: { ops: batch } })
    .then(() => setSync({ error: null }))
    .catch(async (e: Error) => {
      queue = [];
      setSync({ error: e.message });
      await loadAdmin(); // show what the database really holds
    })
    .finally(() => {
      sending = false;
      setSync({ pending: queue.length });
      if (queue.length) flush();
    });
}

export function dispatch(op: Op): Result {
  const r = reduce(getCatalog(), op);
  if (!r.result.ok) return r.result;
  setLive({ catalog: r.state, admin: true });
  queue.push(op);
  setSync({ pending: queue.length + (sending ? 1 : 0) });
  flush();
  return r.result;
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', (e) => {
    if (sync.pending > 0) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
}

/* ───────────────────────────── the names the admin screens use ───────────────────────────── */

export const upsertProduct = (input: Product) => dispatch({ t: 'product.upsert', input });
export const deleteProduct = (id: string) => dispatch({ t: 'product.delete', id });
export const setStock = (id: string, stock: number) => dispatch({ t: 'product.stock', id, set: stock });
export const adjustStock = (id: string, delta: number) => dispatch({ t: 'product.stock', id, delta });
export const moveProduct = (id: string, shelfId: string | null) => dispatch({ t: 'product.move', id, shelfId });
export const nudgeOnShelf = (id: string, dir: -1 | 1) => dispatch({ t: 'product.nudge', id, dir });
export const clearSamples = () => dispatch({ t: 'products.clearSamples' });

export const upsertRoom = (input: Omit<Room, 'id'> & { id?: string }) => dispatch({ t: 'room.upsert', input });
export const deleteRoom = (id: string) => dispatch({ t: 'room.delete', id });
export const moveRoom = (id: string, dir: -1 | 1) => dispatch({ t: 'room.move', id, dir });
export const upsertShelf = (input: Omit<Shelf, 'id'> & { id?: string }) => dispatch({ t: 'shelf.upsert', input });
export const deleteShelf = (id: string) => dispatch({ t: 'shelf.delete', id });
export const moveShelf = (id: string, dir: -1 | 1) => dispatch({ t: 'shelf.move', id, dir });
export const upsertPromo = (input: Omit<Promo, 'id'> & { id?: string }) => dispatch({ t: 'promo.upsert', input });
export const deletePromo = (id: string) => dispatch({ t: 'promo.delete', id });
export const movePromo = (id: string, dir: -1 | 1) => dispatch({ t: 'promo.move', id, dir });

export const replaceCatalog = (state: CatalogState) => dispatch({ t: 'catalog.replace', state });
export const resetCatalog = () => dispatch({ t: 'catalog.reset' });

export const exportCatalog = (): string => JSON.stringify({ ...getCatalog(), orders: [], exportedAt: new Date().toISOString(), settings: getSettings() }, null, 2);
