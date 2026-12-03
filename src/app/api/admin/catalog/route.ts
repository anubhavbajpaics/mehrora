import { dbMode } from '@/server/db';
import { loadAdminCatalog, readSettings } from '@/server/store';
import { DEFAULT_SETTINGS } from '@/data/settings';
import { guard, json } from '@/server/guard';

/** Fresh, uncached copy of everything for the admin screens. */
export async function GET(req: Request) {
  const g = guard(req);
  if (g) return g;
  try {
    const [catalog, settings] = await Promise.all([loadAdminCatalog(), dbMode() === 'none' ? DEFAULT_SETTINGS : readSettings()]);
    return json({ catalog, settings, database: dbMode() });
  } catch (e) {
    console.error('[mehrora] admin catalog failed', e);
    return json({ error: 'Could not read the database.' }, 500);
  }
}
