import assert from 'node:assert/strict';
import path from 'node:path';
const P = path.resolve(__dirname, '../src');

// No network: images come from a pretend shop and the uploader is a stand-in for Vercel Blob.
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
let puts = 0;
globalThis.fetch = (async (input: any, init?: any) => {
  const url = String(input?.url ?? input);
  if (url.startsWith('https://images.example.com/')) {
    if (url.includes('missing')) return new Response('nope', { status: 404 });
    return new Response(jpeg, { status: 200, headers: { 'content-type': 'image/jpeg' } });
  }
  throw new Error('unexpected request ' + url);
}) as typeof fetch;

const upload = async (pathname: string) => { puts++; return `https://teststore.public.blob.vercel-storage.com/${pathname}`; };
(async () => {
  const { copyPhotos } = await import(`${P}/server/woo.ts`);
  const { seedProducts } = await import(`${P}/data/seed.ts`).catch(() => ({ seedProducts: null }));
  const base: any = { id: 'a', slug: 'a', name: 'A', price: 100, metals: ['yellow'], stones: ['none'], kind: 'drop', stock: 1 };
  const list = [
    { ...base, id: 'ok1', slug: 'ok1', image: 'https://images.example.com/ok1.jpg', gallery: ['https://images.example.com/ok1b.jpg'] },
    { ...base, id: 'bad', slug: 'bad', image: 'https://images.example.com/missing.jpg' },
    { ...base, id: 'ok2', slug: 'ok2', image: 'https://images.example.com/ok2.jpg' },
    { ...base, id: 'done', slug: 'done', image: 'https://teststore.public.blob.vercel-storage.com/done.jpg' },
    { ...base, id: 'none', slug: 'none' },
  ];
  const r1 = await copyPhotos(list, 12, new Set(), upload);
  assert.deepEqual(r1.changed.map((p: any) => p.id).sort(), ['ok1', 'ok2']);
  assert.deepEqual(r1.failed, ['bad']);
  assert.equal(r1.remaining, 0, 'failed pieces are not counted as still waiting');
  assert.ok(r1.changed.every((p: any) => /blob\.vercel-storage\.com/.test(p.image)));
  assert.ok(/blob\.vercel-storage\.com/.test(r1.changed[0].gallery[0]), 'gallery photos are copied too');
  // second pass with the first results applied and the failed one skipped: nothing left to do
  const applied = list.map((p) => r1.changed.find((c: any) => c.id === p.id) ?? p);
  const r2 = await copyPhotos(applied, 12, new Set(r1.failed), upload);
  assert.equal(r2.changed.length, 0);
  assert.equal(r2.remaining, 0);
  // batching: with max 1 the loop makes progress each call
  const many = Array.from({ length: 5 }, (_, i) => ({ ...base, id: `m${i}`, slug: `m${i}`, image: `https://images.example.com/m${i}.jpg` }));
  const b1 = await copyPhotos(many, 2, new Set(), upload);
  assert.equal(b1.changed.length, 2);
  assert.equal(b1.remaining, 3);
  console.log('PHOTO COPY OK, blob puts:', puts);
  process.exit(0);
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
