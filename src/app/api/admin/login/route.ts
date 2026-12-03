import { NextResponse } from 'next/server';
import { ADMIN_COOKIE, adminConfigured, checkPassword, cookieOptions, makeToken, sameOrigin, throttled } from '@/server/auth';
import { clientIp, json, readJson } from '@/server/guard';

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: 'Blocked.' }, 403);
  if (!adminConfigured()) return json({ error: 'The admin password is not set. Add ADMIN_PASSWORD in your Vercel project settings, then redeploy.' }, 503);
  if (throttled(`login:${clientIp(req)}`)) return json({ error: 'Too many tries. Wait ten minutes and try again.' }, 429);
  const body = await readJson<{ password?: string }>(req);
  if (!checkPassword(String(body?.password ?? ''))) {
    await new Promise((r) => setTimeout(r, 600));
    return json({ error: 'That password is not right.' }, 401);
  }
  const res = NextResponse.json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
  res.cookies.set(ADMIN_COOKIE, makeToken(), cookieOptions);
  return res;
}
