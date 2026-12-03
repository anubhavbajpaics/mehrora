import { placeOrder, type OrderInput } from '@/server/store';
import { refreshSite } from '@/server/public';
import { clientIp, json, readJson } from '@/server/guard';
import { sameOrigin, throttled } from '@/server/auth';

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ ok: false, error: 'Blocked.' }, 403);
  if (throttled(`order:${clientIp(req)}`)) return json({ ok: false, error: 'Too many orders from this connection. Try again in a few minutes.' }, 429);
  const body = await readJson<OrderInput>(req);
  if (!body) return json({ ok: false, error: 'Bad request.' }, 400);
  try {
    const r = await placeOrder(body);
    if (r.ok) refreshSite();
    return json(r, r.ok ? 200 : 422);
  } catch (e) {
    console.error('[mehrora] order failed', e);
    return json({ ok: false, error: 'We could not place the order. Nothing was charged. Please try again.' }, 500);
  }
}
