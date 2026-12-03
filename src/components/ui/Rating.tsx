import { cn } from '@/lib/cn';

/**
 * Ratings are drawn as five small cut stones rather than stars.
 * `value` can be fractional (4.6 fills 60% of the last stone).
 */
export function Rating({
  value,
  count,
  size = 14,
  className,
  showValue = true,
}: {
  value: number;
  count?: number;
  size?: number;
  className?: string;
  showValue?: boolean;
}) {
  const label = `Rated ${value.toFixed(1)} out of 5${count !== undefined ? ` from ${count} reviews` : ''}`;
  return (
    <span className={cn('inline-flex items-center gap-2', className)} role="img" aria-label={label}>
      <span className="inline-flex gap-[3px]" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => {
          const fill = Math.max(0, Math.min(1, value - i));
          return (
            <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
              <Stone size={size} className="absolute inset-0 text-current opacity-25" outline />
              <Stone
                size={size}
                className="absolute inset-0 text-current"
                style={{ clipPath: `inset(0 ${(1 - fill) * 100}% 0 0)` }}
              />
            </span>
          );
        })}
      </span>
      {showValue ? (
        <span className="tnum text-[0.8125rem] leading-none">
          {value.toFixed(1)}
          {count !== undefined ? <span className="text-muted"> ({count})</span> : null}
        </span>
      ) : null}
    </span>
  );
}

function Stone({ size, className, style, outline }: { size: number; className?: string; style?: React.CSSProperties; outline?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className={className} style={style} aria-hidden="true">
      {/* an octagonal "emerald" outline with a table line */}
      <path
        d="M5 1.5h6l3.5 3.5v6L11 14.5H5L1.5 11V5z"
        fill={outline ? 'none' : 'currentColor'}
        stroke="currentColor"
        strokeWidth={outline ? 1 : 0}
      />
    </svg>
  );
}
