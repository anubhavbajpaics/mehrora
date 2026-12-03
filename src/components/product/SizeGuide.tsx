'use client';

import { Drawer } from '@/components/ui/Drawer';
import { sizeOptions, ringSizeInfo } from '@/data/meta';
import type { SizeKind } from '@/data/types';
import { cn } from '@/lib/cn';
import { useSettings } from '@/store/catalog';
import { whatsappLink } from '@/lib/order';

/** Size guide drawer. Ring sizes get a table; other kinds get measuring advice. */
export function SizeGuide({ open, onOpenChange, kind, selected }: { open: boolean; onOpenChange: (v: boolean) => void; kind: SizeKind; selected?: string }) {
  const meta = sizeOptions[kind];
  const s = useSettings();
  return (
    <Drawer open={open} onOpenChange={onOpenChange} side="right" title="Size guide">
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-10 md:px-8">
        <p className="text-muted">{meta.helper}</p>

        {kind === 'ring' ? (
          <>
            <h3 className="h3 mt-8">Measure a ring you already wear</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted">
              <li>Lay the ring on a ruler and measure the inside from edge to edge, in millimetres.</li>
              <li>Find the closest diameter in the table. If you are between two, choose the larger.</li>
              <li>Fingers swell in heat and in the evening, so measure when your hands are at room temperature.</li>
            </ol>
            <table className="tnum mt-8 w-full border-t border-line text-left text-[0.9375rem]">
              <caption className="sr-only">Ring sizes</caption>
              <thead>
                <tr className="border-b border-line text-muted">
                  <th scope="col" className="py-3 pr-4 font-medium">India size</th>
                  <th scope="col" className="py-3 pr-4 font-medium">Inside diameter</th>
                  <th scope="col" className="py-3 font-medium">Nearest US size</th>
                </tr>
              </thead>
              <tbody>
                {meta.options.map((o) => {
                  const info = ringSizeInfo(Number(o));
                  return (
                    <tr key={o} className={cn('border-b border-line', selected === o && 'bg-surface-2 font-medium')}>
                      <th scope="row" className="py-2.5 pr-4 font-[inherit]">{o}</th>
                      <td className="py-2.5 pr-4">{info.diameter} mm</td>
                      <td className="py-2.5">{info.us}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        ) : (
          <>
            <h3 className="h3 mt-8">How to measure</h3>
            <p className="mt-3 text-muted">
              {kind === 'bangle'
                ? 'Close your thumb and little finger together and measure the widest part of your hand across the knuckles, or measure the inside of a bangle that slips over your hand comfortably.'
                : 'Wrap a soft tape or a piece of string where the piece will sit, mark where it meets, and measure the string against a ruler.'}
            </p>
            <p className="mt-6 text-muted">Available in {meta.options.join(', ')} {meta.unit}.</p>
          </>
        )}

        {s.whatsapp ? (
          <p className="mt-10 border-t border-line pt-6 text-muted">
            Still not sure? Message us on{' '}
            <a href={whatsappLink(s.whatsapp, 'Hi Mehrora, I need help with sizing.')} target="_blank" rel="noopener noreferrer" className="link-u text-fg">
              WhatsApp
            </a>{' '}
            and we will help you pick a size.
          </p>
        ) : null}
      </div>
    </Drawer>
  );
}
