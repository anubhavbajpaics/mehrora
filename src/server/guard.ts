import { adminConfigured, isAdminRequest, sameOrigin } from './auth';

export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/** Returns an error response when the caller is not a signed-in admin, otherwise null. */
export function guard(req: Request, opts: { write?: boolean } = {}): Response | null {
  if (!adminConfigured()) return json({ error: 'The admin password is not set. Add ADMIN_PASSWORD in your Vercel project settings.' }, 503);
  if (!isAdminRequest(req)) return json({ error: 'Your session ended. Sign in again.' }, 401);
  if (opts.write && !sameOrigin(req)) return json({ error: 'Blocked: this request came from another site.' }, 403);
  return null;
}

export const clientIp = (req: Request) => (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim();

export async function readJson<T = any>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}
