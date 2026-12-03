import assert from 'node:assert/strict';
import path from 'node:path';
const P = path.resolve(__dirname, '../src');
(async () => {
  const { mapWooProduct, safeOrigin, stripHtml } = await import(`${P}/server/woo.ts`);
  const { seedRooms } = await import(`${P}/data/seed.ts`);
  const mk = (name: string, price: string, regular: string, cats: string[], extra: any = {}) => ({ id: 7, name, slug: name.toLowerCase().replace(/ /g, '-'), prices: { price, regular_price: regular, currency_minor_unit: 2 }, categories: cats.map((c) => ({ name: c, slug: c.toLowerCase().replace(/ /g, '-') })), images: [{ src: 'https://mehrora.com/wp-content/uploads/a.webp' }, { src: 'https://mehrora.com/wp-content/uploads/b.webp' }], is_in_stock: true, short_description: '<p>Soft &amp; shiny</p>', description: '<p>One.</p><p>Two &#8211; three</p>', ...extra });
  const cases: [any, any][] = [
    [mk('Azure Spiral Earrings', '31000', '44900', ["Women's", 'Earrings']), { kind: 'drop', audience: 'women', room: 'earrings', price: 310, compareAt: 449 }],
    [mk('Midnight Black Cuban Chain Bracelet', '39900', '79900', ['Men', 'Bracelet']), { kind: 'linkbr', audience: 'men', room: 'chains' }],
    [mk('Veridia Green Elegance Watch', '69900', '109900', ["Women's", 'Watches']), { kind: 'watch', room: 'watches' }],
    [mk('Dual-Tone Geometric Chain', '44900', '89900', ['Men', 'Chains']), { kind: 'cuban', audience: 'men', room: 'chains' }],
    [mk('Love Letter Pendant Necklace', '39900', '79900', ["Women's", 'Necklace', 'Exclusive']), { kind: 'pendant', room: 'exclusive', tags: ['exclusive', 'budget'] }],
  ];
  for (const [w, want] of cases) {
    const p = mapWooProduct(w, seedRooms, 10);
    assert.ok(p, w.name);
    for (const [k, v] of Object.entries(want)) {
      const got = k === 'room' ? p.roomId : (p as any)[k];
      assert.deepEqual(got, v, `${w.name}: ${k} ${JSON.stringify(got)} != ${JSON.stringify(v)}`);
    }
    console.log(p.name.padEnd(38), p.kind.padEnd(8), p.audience.padEnd(6), p.roomId.padEnd(10), p.metals.join('+'), p.stones[0], p.price, p.compareAt ?? '-', p.stock);
  }
  const one = mapWooProduct(cases[0][0], seedRooms, 10)!;
  assert.equal(one.short, 'Soft & shiny'); assert.deepEqual(one.story, ['One.', 'Two – three']); assert.equal(one.gallery?.length, 1);
  assert.equal(mapWooProduct({ name: 'x', prices: { price: '0' } }, seedRooms), null);
  assert.equal(mapWooProduct(mk('Sold out thing', '10000', '10000', ['Earrings'], { is_in_stock: false }), seedRooms)!.stock, 0);
  assert.equal(mapWooProduct(mk('Low thing', '10000', '10000', ['Earrings'], { low_stock_remaining: 2 }), seedRooms)!.stock, 2);
  assert.ok(safeOrigin('mehrora.com') && safeOrigin('https://www.mehrora.com/shop'));
  for (const bad of ['http://mehrora.com', 'https://localhost', 'https://127.0.0.1', 'https://10.0.0.5', 'https://[::1]', 'https://intranet.local', 'ftp://x.com']) assert.equal(safeOrigin(bad), null, bad);
  assert.equal(stripHtml('<b>Hi</b>&nbsp;there &#038; you'), 'Hi there & you');
  console.log('WOO MAPPER OK');
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
