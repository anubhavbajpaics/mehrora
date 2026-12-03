'use client';

import { Accordion } from '@/components/ui/Accordion';
import { useSettings } from '@/store/catalog';
import { categoryMeta, kindLabel, metalMeta, occasionMeta, stoneMeta } from '@/data/meta';
import type { Product } from '@/data/types';

/** Story on the left, practical details on the right. */
export function ProductDetails({ product, where }: { product: Product; where: string }) {
  const s = useSettings();
  const finishes = product.metals.map((m) => metalMeta[m].name.toLowerCase()).join(', ');
  const stones = product.stones.filter((s) => s !== 'none').map((s) => stoneMeta[s].name.toLowerCase());
  const rows: [string, string][] = [
    ['Material', product.material],
    ['Finishes', finishes],
    ...(stones.length ? ([['Stones', stones.join(', ')]] as [string, string][]) : []),
    ['Weight', product.weight],
    ['Style', kindLabel[product.kind]],
    ['In the shop', where],
    ['Occasions', product.occasions.map((o) => occasionMeta[o].name.toLowerCase()).join(', ')],
  ];

  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-24">
      <div>
        <h2 className="display-m">About this {categoryMeta[product.category].singular.toLowerCase()}</h2>
        <div className="mt-6 space-y-4 text-[1.0625rem] leading-[1.75] text-muted">
          {product.story.map((para) => (
            <p key={para} className="max-w-[58ch]">
              {para}
            </p>
          ))}
        </div>
      </div>
      <Accordion
        defaultOpen={['details']}
        items={[
          {
            value: 'details',
            title: 'Details',
            content: (
              <dl className="grid grid-cols-[7.5rem_1fr] gap-x-6 gap-y-3 text-[0.9375rem]">
                {rows.map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-muted">{k}</dt>
                    <dd className="text-fg">{v}</dd>
                  </div>
                ))}
              </dl>
            ),
          },
          {
            value: 'delivery',
            title: 'Delivery and exchange',
            content: (
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  Delivery in {s.deliveryDays[0]} to {s.deliveryDays[1]} working days. Free shipping on any {s.freeShipMinItems} pieces, otherwise ₹{s.deliveryFee}.
                </li>
                <li>
                  {s.autoDiscountPercent}% off when you shop for ₹{s.autoDiscountMin.toLocaleString('en-IN')} or more.
                </li>
                {s.codEnabled ? <li>Pay on delivery on orders up to ₹{s.codMax.toLocaleString('en-IN')}. Or pay by UPI and card with a link we send on WhatsApp.</li> : <li>Pay by UPI or card with a link we send on WhatsApp.</li>}
                <li>Return within {s.returnDays} days if the piece is unused and in its original packaging.</li>
              </ul>
            ),
          },
          {
            value: 'care',
            title: 'Care',
            content: <p>Artificial jewellery keeps its shine longer with a little care. Put it on last and take it off first, keep it away from water, perfume and sweat, and store each piece in its own pouch or box. Wipe with a soft dry cloth.</p>,
          },
        ]}
      />
    </div>
  );
}
