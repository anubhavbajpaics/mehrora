import { put } from '@vercel/blob';
import { guard, json } from '@/server/guard';

export const maxDuration = 30;

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' };

/**
 * Stores a photo in Vercel Blob and returns its public URL. Without a Blob store connected it answers
 * { inline: true } and the admin keeps the (already shrunk) photo inside the piece itself instead.
 */
export async function POST(req: Request) {
  const g = guard(req, { write: true });
  if (g) return g;
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ error: 'Bad request.' }, 400);
  }
  const file = form.get('file');
  if (!(file instanceof File)) return json({ error: 'No photo received.' }, 400);
  const ext = EXT[file.type];
  if (!ext) return json({ error: 'Use a JPG, PNG or WebP photo.' }, 415);
  if (file.size > 4_000_000) return json({ error: 'That photo is over 4 MB. Make it smaller and try again.' }, 413);
  if (!process.env.BLOB_READ_WRITE_TOKEN) return json({ ok: true, inline: true });
  try {
    const stem = (String(form.get('name') ?? 'photo').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'photo').slice(0, 40);
    const blob = await put(`mehrora/${new Date().toISOString().slice(0, 7)}/${stem}.${ext}`, file, { access: 'public', addRandomSuffix: true, contentType: file.type });
    return json({ ok: true, url: blob.url });
  } catch (e) {
    console.error('[mehrora] upload failed', e);
    return json({ error: 'The photo could not be uploaded. Check the Blob store connection.' }, 500);
  }
}
