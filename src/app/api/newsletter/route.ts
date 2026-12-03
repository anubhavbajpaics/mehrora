import { subscribe } from '@/server/store';
import { clientIp, json, readJson } from '@/server/guard';
import { sameOrigin, throttled } from '@/server/auth';

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ ok: false, error: 'Blocked.' }, 403);
  if (throttled(`news:${clientIp(req)}`)) return json({ ok: false, error: 'Too many tries. Please wait a few minutes.' }, 429);
  const body = await readJson<{ email?: string; source?: string }>(req);
  const r = await subscribe(String(body?.email ?? ''), String(body?.source ?? 'site'));
  return json(r, r.ok ? 200 : 422);
}
