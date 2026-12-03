import { fetchWooProducts, copyPhotos, mapWooProduct } from '@/server/woo';
import { NO_DB, applyOps, loadAdminCatalog } from '@/server/store';
import { dbMode } from '@/server/db';
import { refreshSite } from '@/server/public';
import { guard, json, readJson } from '@/server/guard';

export const maxDuration = 60;

/**
 * action "import": read the pieces from a WooCommerce store and add or update them here.
 * action "photos": copy the next few pieces' photos into Vercel Blob (call again until `remaining` is 0).
 */
export async function POST(req: Request) {
  const g = guard(req, { write: true });
  if (g) return g;
  if (dbMode() === 'none') return json({ error: NO_DB }, 503);
  const body = await readJson<{ action?: string; url?: string; replaceSamples?: boolean; defaultStock?: number; skip?: unknown }>(req);
  if (!body) return json({ error: 'Bad request.' }, 400);
  try {
    if (body.action === 'photos') {
      if (!process.env.BLOB_READ_WRITE_TOKEN) return json({ error: 'Connect a Vercel Blob store first (Storage tab in Vercel), then redeploy.' }, 503);
      const catalog = await loadAdminCatalog();
      const skip = new Set(Array.isArray(body.skip) ? body.skip.filter((x): x is string => typeof x === 'string').slice(0, 1000) : []);
      const { changed, failed, remaining } = await copyPhotos(catalog.products, 12, skip);
      if (changed.length) {
        const r = await applyOps([{ t: 'products.bulk', items: changed }]);
        if (!r.ok) return json({ error: r.error }, 422);
        refreshSite();
      }
      return json({ ok: true, copied: changed.length, failed, remaining });
    }
    const raw = await fetchWooProducts(String(body.url ?? 'https://mehrora.com'));
    const catalog = await loadAdminCatalog();
    const stock = Math.max(0, Math.min(999, Math.round(Number(body.defaultStock ?? 10))));
    const items = raw.map((w) => mapWooProduct(w, catalog.rooms, stock)).filter((p): p is NonNullable<typeof p> => !!p);
    if (!items.length) return json({ error: 'The store answered, but no sellable pieces were found in it.' }, 422);
    const r = await applyOps([{ t: 'products.bulk', items, replaceSamples: !!body.replaceSamples }]);
    if (!r.ok) return json({ error: r.error }, 422);
    refreshSite();
    return json({ ok: true, imported: items.length, skipped: raw.length - items.length });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'The import failed.' }, 502);
  }
}
