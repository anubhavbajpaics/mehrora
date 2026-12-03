import { dbMode } from '@/server/db';
import { NO_DB, readSettings, saveSettings } from '@/server/store';
import { refreshSite } from '@/server/public';
import { guard, json, readJson } from '@/server/guard';

export async function GET(req: Request) {
  const g = guard(req);
  if (g) return g;
  return json({ settings: await readSettings() });
}

export async function PUT(req: Request) {
  const g = guard(req, { write: true });
  if (g) return g;
  if (dbMode() === 'none') return json({ error: NO_DB }, 503);
  const body = await readJson(req);
  if (!body) return json({ error: 'Bad request.' }, 400);
  const settings = await saveSettings(body);
  refreshSite();
  return json({ ok: true, settings });
}
