import { listOrders } from '@/server/store';
import { guard, json } from '@/server/guard';

export async function GET(req: Request) {
  const g = guard(req);
  if (g) return g;
  try {
    return json({ orders: await listOrders() });
  } catch (e) {
    console.error('[mehrora] orders failed', e);
    return json({ error: 'Could not read orders.' }, 500);
  }
}
