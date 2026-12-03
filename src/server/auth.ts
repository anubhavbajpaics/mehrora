import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Admin sign-in. One shared password (ADMIN_PASSWORD) and a signed, HttpOnly cookie. The cookie only proves
 * "someone typed the password in the last 12 hours"; every admin API route checks it on the server.
 */

export const ADMIN_COOKIE = 'mr_admin';
export const SESSION_HOURS = 12;

const isProd = () => process.env.NODE_ENV === 'production';

/** In development a default password is used so the admin works out of the box. Production must set one. */
const password = () => process.env.ADMIN_PASSWORD || (isProd() ? '' : 'mehrora');
const secret = () => process.env.AUTH_SECRET || `mehrora-session:${password()}`;

export const adminConfigured = () => password().length > 0;
export const usingDefaultPassword = () => !process.env.ADMIN_PASSWORD && !isProd();

const digest = (s: string) => createHash('sha256').update(s).digest();

export function checkPassword(input: string): boolean {
  const pw = password();
  if (!pw || !input) return false;
  return timingSafeEqual(digest(input), digest(pw));
}

const sign = (body: string) => createHmac('sha256', secret()).update(body).digest('base64url');

export function makeToken(): string {
  const body = String(Date.now() + SESSION_HOURS * 3600_000);
  return `${body}.${sign(body)}`;
}

export function verifyToken(token: string | undefined | null): boolean {
  if (!token || !adminConfigured()) return false;
  const [body, sig] = token.split('.');
  if (!body || !sig) return false;
  const want = sign(body);
  if (sig.length !== want.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return false;
  return Number(body) > Date.now();
}

export function cookieFrom(header: string | null, name = ADMIN_COOKIE): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return undefined;
}

export const isAdminRequest = (req: Request) => verifyToken(cookieFrom(req.headers.get('cookie')));

export const cookieOptions = {
  httpOnly: true,
  secure: isProd(),
  sameSite: 'lax' as const,
  path: '/',
  maxAge: SESSION_HOURS * 3600,
};

/** Rejects writes that come from another website. The cookie is SameSite=Lax already; this is a second lock. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true; // same-origin fetches from some browsers omit it on GET; writes below also need JSON
  try {
    return new URL(origin).host === (req.headers.get('x-forwarded-host') || req.headers.get('host'));
  } catch {
    return false;
  }
}

/* login throttle: 8 tries per 10 minutes per address, per server instance */
const tries = new Map<string, { n: number; t: number }>();
export function throttled(key: string): boolean {
  const now = Date.now();
  const e = tries.get(key);
  if (!e || now - e.t > 600_000) {
    tries.set(key, { n: 1, t: now });
    return false;
  }
  e.n += 1;
  return e.n > 8;
}
