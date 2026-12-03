import { dashboardStats } from '@/server/store';
import { guard, json } from '@/server/guard';

export async function GET(req: Request) {
  const g = guard(req);
  if (g) return g;
  try {
    return json({ stats: await dashboardStats() });
  } catch (e) {
    console.error('[mehrora] stats failed', e);
    return json({ error: 'Could not read the numbers.' }, 500);
  }
}
