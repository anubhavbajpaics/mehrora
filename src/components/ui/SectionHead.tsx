import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { IconArrowRight } from './Icon';

/**
 * Section title row. Title on the left (display-m), optional link on the right.
 * `lead` adds a muted intro line below.
 */
export function SectionHead({
  title,
  lead,
  href,
  cta,
  className,
  as: Tag = 'h2',
  children,
}: {
  title: ReactNode;
  lead?: ReactNode;
  href?: string;
  cta?: string;
  className?: string;
  as?: 'h1' | 'h2' | 'h3';
  children?: ReactNode;
}) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-x-10 gap-y-4', className)}>
      <div className="max-w-2xl">
        <Tag className="display-m">{title}</Tag>
        {lead ? <p className="lead mt-4">{lead}</p> : null}
        {children}
      </div>
      {href && cta ? (
        <Link href={href} className="link-u group inline-flex items-center gap-2 pb-1 font-medium">
          {cta}
          <IconArrowRight size={18} className="transition-transform duration-300 group-hover:translate-x-1" />
        </Link>
      ) : null}
    </div>
  );
}
