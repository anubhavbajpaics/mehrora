import type { OrderStatus } from '@/data/types';
import { setOrderStatus } from '@/server/store';
import { refreshSite } from '@/server/public';
import { guard, json, readJson } from '@/server/guard';

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = guard(req, { write: true });
  if (g) return g;
  const { id } = await ctx.params;
  const body = await readJson<{ status?: OrderStatus }>(req);
  if (!body?.status) return json({ error: 'Bad request.' }, 400);
  try {
    const order = await setOrderStatus(decodeURIComponent(id), body.status);
    if (!order) return json({ error: 'Order not found.' }, 404);
    refreshSite(); // cancelling puts stock back
    return json({ ok: true, order });
  } catch (e) {
    console.error('[mehrora] status failed', e);
    return json({ error: 'Could not update the order.' }, 500);
  }
}
