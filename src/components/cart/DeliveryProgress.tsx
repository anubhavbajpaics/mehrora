'use client';

import { priceCart } from '@/lib/order';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/cn';
import { useSettings } from '@/store/catalog';
import { IconCheck } from '@/components/ui/Icon';

/** Two small progress bars: free shipping (by pieces) and the automatic discount (by spend). */
export function DeliveryProgress({ subtotal, count, className }: { subtotal: number; count: number; className?: string }) {
  const s = useSettings();
  const p = priceCart(subtotal, count, s);
  const rows = [
    {
      key: 'ship',
      done: p.piecesToFreeShip === 0,
      text: p.piecesToFreeShip === 0 ? 'Free shipping unlocked' : `Add ${p.piecesToFreeShip} more ${p.piecesToFreeShip === 1 ? 'piece' : 'pieces'} for free shipping`,
      pct: Math.min(100, Math.round((count / s.freeShipMinItems) * 100)),
      label: 'Progress toward free shipping',
    },
    ...(s.autoDiscountPercent > 0
      ? [
          {
            key: 'off',
            done: p.spendToDiscount === 0,
            text: p.spendToDiscount === 0 ? `${s.autoDiscountPercent}% off applied` : `Add ${formatPrice(p.spendToDiscount)} more for ${s.autoDiscountPercent}% off`,
            pct: Math.min(100, Math.round((subtotal / s.autoDiscountMin) * 100)),
            label: `Progress toward ${s.autoDiscountPercent}% off`,
          },
        ]
      : []),
  ];
  return (
    <div className={cn('space-y-3', className)}>
      {rows.map((r) => (
        <div key={r.key}>
          <p className={cn('flex items-center gap-2 text-[0.875rem] font-medium', r.done && 'text-gold-deep')}>
            {r.done ? <IconCheck size={16} /> : null}
            {r.text}
          </p>
          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-mist" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={r.pct} aria-label={r.label}>
            <div className={cn('h-full rounded-full transition-[width] duration-500 ease-out', r.done ? 'bg-gold' : 'bg-night')} style={{ width: `${r.pct}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}
