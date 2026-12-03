// What visitors see when the database is slow, missing or emptied. Run in one process per scenario (env decides the mode).
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const P = path.resolve(__dirname, '../src');
const scenario = process.argv[2];

async function run() {
  const store = await import(`${P}/server/store.ts`);
  const { q } = await import(`${P}/server/db.ts`);

  if (scenario === 'unreachable') {
    // A database that cannot be reached is an error after a few tries. It must never turn into the sample shop,
    // because the sample shop would then be cached and shown to shoppers as if it were real.
    const t0 = Date.now();
    await assert.rejects(() => store.loadPublicData(), 'unreachable database throws');
    assert.ok(Date.now() - t0 >= 1500, 'it tried again before giving up (' + (Date.now() - t0) + ' ms)');
    console.log('unreachable database: error after retries OK');
  }

  if (scenario === 'none') {
    const d = await store.loadPublicData();
    assert.equal(d.source, 'sample');
    assert.equal(d.catalog.products.length, 173);
    console.log('no database: sample shop OK');
  }

  if (scenario === 'emptied') {
    const a = await store.loadPublicData();
    assert.equal(a.source, 'db');
    assert.equal(a.catalog.rooms.length, 6);
    // the owner clears everything out: the samples must not come back by themselves
    await q('delete from mr_products');
    await q('delete from mr_shelves');
    await q('delete from mr_rooms');
    const b = await store.loadPublicData();
    assert.equal(b.catalog.rooms.length, 0, 'rooms stay removed');
    assert.equal(b.catalog.products.length, 0, 'pieces stay removed');
    // first visits that arrive together must not trip over each other
    const both = await Promise.all([store.loadAdminCatalog(), store.loadAdminCatalog(), store.loadPublicData()]);
    assert.ok(both.every(Boolean));
    console.log('emptied shop stays empty OK');
  }
}

if (scenario) {
  run().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
} else {
  const base: NodeJS.ProcessEnv = { ...process.env, MEHRORA_LOCAL_DB: 'memory://' };
  delete base.DATABASE_URL; delete base.POSTGRES_URL; delete base.POSTGRES_URL_NON_POOLING; delete base.VERCEL;
  const runs: [string, NodeJS.ProcessEnv][] = [
    ['unreachable', { ...base, DATABASE_URL: 'postgres://nobody:nothing@127.0.0.1:1/none' }],
    ['none', { ...base, VERCEL: '1' }],
    ['emptied', base],
  ];
  for (const [name, env] of runs) {
    const r = spawnSync(process.execPath, [require.resolve('tsx/cli'), '--tsconfig', 'tsconfig.json', __filename, name], { env, stdio: 'inherit' });
    if (r.status !== 0) { console.error('FAILED scenario: ' + name); process.exit(1); }
  }
  console.log('PUBLIC DATA TESTS PASSED');
}
