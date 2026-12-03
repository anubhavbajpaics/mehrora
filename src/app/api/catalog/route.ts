import { getPublicData } from '@/server/public';

/** The public catalogue as JSON (the same data the pages render from). Shoppers' tabs ask for it now and then. */
export async function GET() {
  try {
    const data = await getPublicData();
    return Response.json(data, { headers: { 'cache-control': 'no-store' } });
  } catch {
    return Response.json({ error: 'The shop could not be read just now.' }, { status: 503, headers: { 'cache-control': 'no-store', 'retry-after': '3' } });
  }
}
