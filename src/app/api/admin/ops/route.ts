import type { Op } from '@/data/ops';
import { applyOps } from '@/server/store';
import { refreshSite } from '@/server/public';
import { guard, json, readJson } from '@/server/guard';

export const maxDuration = 60;

export async function POST(req: Request) {
  const g = guard(req, { write: true });
  if (g) return g;
  const body = await readJson<{ ops?: Op[] }>(req);
  if (!body || !Array.isArray(body.ops) || !body.ops.length || body.ops.length > 100 || body.ops.some((o) => !o || typeof o.t !== 'string')) return json({ error: 'Bad request.' }, 400);
  try {
    const r = await applyOps(body.ops);
    if (!r.ok) return json({ error: r.error, index: r.index }, 422);
    refreshSite();
    return json({ ok: true });
  } catch (e) {
    console.error('[mehrora] ops failed', e);
    return json({ error: 'The change could not be saved. Check the database connection and try again.' }, 500);
  }
}
