import Link from 'next/link';
import { cn } from '@/lib/cn';
import { IconChevronRight } from './Icon';

export interface Crumb {
  label: string;
  href?: string;
}

/** Last item is the current page (no link). */
export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[0.8125rem] text-muted">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={c.label} className="flex items-center gap-1.5">
              {c.href && !last ? (
                <Link href={c.href} className={cn('transition-colors hover:text-night')}>
                  {c.label}
                </Link>
              ) : (
                <span aria-current={last ? 'page' : undefined} className={last ? 'text-night' : undefined}>
                  {c.label}
                </span>
              )}
              {!last ? <IconChevronRight size={14} className="opacity-60" /> : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
