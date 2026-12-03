import { trackOrder } from '@/server/store';
import { clientIp, json, readJson } from '@/server/guard';
import { throttled } from '@/server/auth';

export async function POST(req: Request) {
  if (throttled(`track:${clientIp(req)}`)) return json({ ok: false, error: 'Too many lookups. Try again in a few minutes.' }, 429);
  const body = await readJson<{ id?: string; phone?: string }>(req);
  const o = body?.id && body?.phone ? await trackOrder(String(body.id), String(body.phone)) : null;
  return o ? json({ ok: true, order: o }) : json({ ok: false, error: 'We could not find that order. Check the order number and the mobile number you used.' }, 404);
}
