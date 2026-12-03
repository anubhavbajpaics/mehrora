import { NextResponse } from 'next/server';
import { ADMIN_COOKIE, cookieOptions } from '@/server/auth';

export async function POST() {
  const res = NextResponse.json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
  res.cookies.set(ADMIN_COOKIE, '', { ...cookieOptions, maxAge: 0 });
  return res;
}
