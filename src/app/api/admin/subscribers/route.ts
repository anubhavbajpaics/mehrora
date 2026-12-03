import { listSubscribers } from '@/server/store';
import { guard, json } from '@/server/guard';

export async function GET(req: Request) {
  const g = guard(req);
  if (g) return g;
  const rows = await listSubscribers();
  if (new URL(req.url).searchParams.get('format') === 'csv') {
    const csv = 'email,joined,source\n' + rows.map((r) => `${r.email},${r.createdAt.slice(0, 10)},${r.source}`).join('\n');
    return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="mehrora-subscribers.csv"', 'cache-control': 'no-store' } });
  }
  return json({ subscribers: rows });
}
