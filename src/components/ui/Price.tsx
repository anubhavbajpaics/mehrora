import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/cn';

/** Price with an optional struck-through "was" price and the saving. Tabular figures so columns line up. */
export function Price({
  value,
  compareAt,
  className,
  size = 'md',
  showOff = true,
}: {
  value: number;
  compareAt?: number;
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showOff?: boolean;
}) {
  const s = { sm: 'text-sm', md: 'text-[0.9375rem]', lg: 'text-xl', xl: 'text-[1.75rem]' }[size];
  const off = compareAt && compareAt > value ? Math.round(((compareAt - value) / compareAt) * 100) : 0;
  return (
    <span className={cn('tnum inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-bold', s, className)}>
      <span>{formatPrice(value)}</span>
      {off > 0 ? (
        <>
          <s className="text-[0.85em] font-medium text-muted decoration-1">{formatPrice(compareAt!)}</s>
          {showOff ? <span className="text-[0.8em] font-bold text-gold-deep">{off}% off</span> : null}
          <span className="sr-only">reduced from {formatPrice(compareAt!)}</span>
        </>
      ) : null}
    </span>
  );
}
