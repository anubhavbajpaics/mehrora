process.env.MEHRORA_LOCAL_DB = 'memory://';
import assert from 'node:assert/strict';
import path from 'node:path';
const P = path.resolve(__dirname, '../src');
const run = async () => {
  const { loadPublicData, applyOps, placeOrder, setOrderStatus, trackOrder, subscribe, dashboardStats, loadAdminCatalog, saveSettings, readSettings, listOrders } = await import(`${P}/server/store.ts`);
  const { q } = await import(`${P}/server/db.ts`);
  const t0 = Date.now();
  const first = await loadPublicData();
  console.log('seeded', first.source, first.catalog.rooms.length, 'rooms', first.catalog.shelves.length, 'shelves', first.catalog.products.length, 'products', first.catalog.promos.length, 'promos', Date.now() - t0, 'ms');
  assert.equal(first.source, 'db');
  assert.equal(first.catalog.products.length, 173);

  // admin op: add a product, edit stock
  const base = first.catalog.products.find((p: any) => p.slug === 'azure-spiral-earrings');
  const add = await applyOps([{ t: 'product.upsert', input: { ...base, id: 'new', slug: 'new', name: 'Test Pearl Drops', price: 555, stock: 5, shelfId: null, sample: false, metals: ['yellow'], stones: ['none'] } }]);
  assert.ok(add.ok, JSON.stringify(add));
  const mine = (await loadAdminCatalog()).products.find((p: any) => p.name === 'Test Pearl Drops');
  assert.ok(mine && mine.stock === 5 && mine.slug === 'test-pearl-drops', 'product saved');
  const bad = await applyOps([{ t: 'product.upsert', input: { ...base, name: '', price: 10 } }]);
  assert.equal(bad.ok, false);

  // orders
  const cust = { name: 'Asha Rao', phone: '+91 98765 43210', email: 'asha@example.com', line1: '12 Park Street', pincode: '560001', city: 'Bengaluru', state: 'Karnataka' };
  const byId: any = Object.fromEntries(first.catalog.products.map((p: any) => [p.id, p]));
  byId['test-pearl-drops'] = { metals: ['yellow'], stones: ['none'] };
  const line = (id: string, qty = 1) => ({ id, metal: byId[id].metals[0], stone: byId[id].stones[0], qty });
  let r = await placeOrder({ lines: [line('test-pearl-drops', 2), line('golden-dusk-drops', 1)], customer: cust, payment: 'cod' } as any);
  assert.ok(r.ok, JSON.stringify(r));
  const o1 = (r as any).order;
  console.log('order', o1.id, 'subtotal', o1.subtotal, 'discount', o1.discount, 'shipping', o1.shipping, 'total', o1.total);
  assert.equal(o1.subtotal, 555 * 2 + 310);
  assert.equal(o1.discount, Math.round(1420 * 0.1));
  assert.equal(o1.shipping, 0);
  let st = (await loadAdminCatalog()).products.find((p: any) => p.id === 'test-pearl-drops');
  assert.equal(st.stock, 3, 'stock taken');

  // one piece only -> shipping fee, no auto discount
  r = await placeOrder({ lines: [line('test-pearl-drops', 1)], customer: cust, payment: 'cod' } as any);
  assert.ok(r.ok); assert.equal((r as any).order.shipping, 79); assert.equal((r as any).order.discount, 0);
  const o2 = (r as any).order;

  // too many
  r = await placeOrder({ lines: [line('test-pearl-drops', 9)], customer: cust, payment: 'cod' } as any);
  assert.equal(r.ok, false); console.log('oversell ->', (r as any).error);
  // sold out piece in the seed
  r = await placeOrder({ lines: [line('scarlet-teardrop-danglers', 1)], customer: cust, payment: 'cod' } as any);
  assert.equal(r.ok, false); console.log('sold out ->', (r as any).error);
  // atomic: second line fails, first line must not be taken
  const before = (await loadAdminCatalog()).products.find((p: any) => p.id === 'golden-dusk-drops').stock;
  r = await placeOrder({ lines: [line('golden-dusk-drops', 1), line('scarlet-teardrop-danglers', 1)], customer: cust, payment: 'cod' } as any);
  assert.equal(r.ok, false);
  assert.equal((await loadAdminCatalog()).products.find((p: any) => p.id === 'golden-dusk-drops').stock, before, 'nothing taken on failure');

  // validation
  r = await placeOrder({ lines: [line('golden-dusk-drops')], customer: { ...cust, phone: '123' }, payment: 'cod' } as any);
  assert.equal((r as any).field, 'phone');
  r = await placeOrder({ lines: [line('golden-dusk-drops')], customer: { ...cust, pincode: '12' }, payment: 'cod' } as any);
  assert.equal((r as any).field, 'pincode');
  // COD cap
  await saveSettings({ ...(await readSettings()), codMax: 500 });
  r = await placeOrder({ lines: [line('golden-dusk-drops', 2)], customer: cust, payment: 'cod' } as any);
  assert.equal((r as any).field, 'payment');
  r = await placeOrder({ lines: [line('golden-dusk-drops', 2)], customer: cust, payment: 'link' } as any);
  assert.ok(r.ok, JSON.stringify(r));
  await saveSettings({ ...(await readSettings()), codMax: 5000 });

  // welcome code
  const c2 = { ...cust, email: 'new@example.com', phone: '9123456780' };
  r = await placeOrder({ lines: [line('golden-dusk-drops')], customer: c2, payment: 'cod', coupon: 'welcome20' } as any);
  assert.equal(r.ok, false); console.log('coupon w/o signup ->', (r as any).error);
  const sub = await subscribe('NEW@example.com');
  assert.ok(sub.ok && (sub as any).code === 'WELCOME20');
  r = await placeOrder({ lines: [line('golden-dusk-drops', 2)], customer: c2, payment: 'cod', coupon: 'welcome20' } as any);
  assert.ok(r.ok, JSON.stringify(r)); assert.equal((r as any).order.discount, Math.round(620 * 0.2));
  r = await placeOrder({ lines: [line('golden-dusk-drops', 2)], customer: c2, payment: 'cod', coupon: 'WELCOME20' } as any);
  assert.equal(r.ok, false); console.log('second use ->', (r as any).error);

  // cancel returns stock, uncancel takes it again
  const sBefore = (await loadAdminCatalog()).products.find((p: any) => p.id === 'test-pearl-drops').stock;
  const c = await setOrderStatus(o1.id, 'cancelled'); assert.equal(c!.status, 'cancelled');
  assert.equal((await loadAdminCatalog()).products.find((p: any) => p.id === 'test-pearl-drops').stock, sBefore + 2);
  await setOrderStatus(o1.id, 'cancelled');
  assert.equal((await loadAdminCatalog()).products.find((p: any) => p.id === 'test-pearl-drops').stock, sBefore + 2, 'cancel twice does not double restock');
  await setOrderStatus(o1.id, 'packed');
  assert.equal((await loadAdminCatalog()).products.find((p: any) => p.id === 'test-pearl-drops').stock, sBefore, 'uncancel takes stock');

  // tracking
  const tr = await trackOrder(o2.id.toLowerCase(), '098765 43210');
  assert.ok(tr && tr.id === o2.id && !('address' in tr) && !('email' in tr), 'track ok and no private fields');
  assert.equal(await trackOrder(o2.id, '9000000000'), null);

  // concurrency on the last unit
  await applyOps([{ t: 'product.stock', id: 'iced-cuban-chain', set: 1 }]);
  const both = await Promise.all([1, 2, 3].map(() => placeOrder({ lines: [line('iced-cuban-chain', 1)], customer: cust, payment: 'cod' } as any)));
  const won = both.filter((x: any) => x.ok).length;
  console.log('race winners:', won);
  assert.equal(won, 1);
  assert.equal((await loadAdminCatalog()).products.find((p: any) => p.id === 'iced-cuban-chain').stock, 0);

  // bulk + clear samples
  const clr = await applyOps([{ t: 'products.clearSamples' }]);
  assert.ok(clr.ok); const left = (clr as any).state.products;
  console.log('after clearSamples', left.length, 'left');
  assert.equal(left.length, 1);

  const stats = await dashboardStats();
  console.log('stats', JSON.stringify({ ...stats, daily: stats.daily.length }));
  assert.ok(stats.orders30 >= 4);
  const all = await listOrders();
  console.log('orders listed', all.length);

  // settings round trip
  const s = await saveSettings({ announcement: 'Hello', whatsapp: '+91 98765-43210', deliveryDays: [9, 3] });
  assert.equal(s.whatsapp, '919876543210'); assert.deepEqual(s.deliveryDays, [3, 9]);
  assert.equal((await readSettings()).announcement, 'Hello');
  console.log('ALL SERVER TESTS PASSED in', Date.now() - t0, 'ms');
  process.exit(0);
};
run().catch((e) => { console.error('FAILED', e); process.exit(1); });
