'use client';

import * as A from '@radix-ui/react-accordion';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { IconPlus } from './Icon';

export interface AccordionEntry {
  value: string;
  title: ReactNode;
  content: ReactNode;
}

/**
 * Accordion with a ruled list look. Opens with a height animation.
 *   <Accordion items={[{ value: 'ship', title: 'Delivery', content: <p>…</p> }]} />
 */
export function Accordion({
  items,
  multiple = false,
  defaultOpen,
  className,
  size = 'md',
}: {
  items: AccordionEntry[];
  multiple?: boolean;
  defaultOpen?: string[];
  className?: string;
  size?: 'md' | 'lg';
}) {
  const body = items.map((it) => (
    <A.Item key={it.value} value={it.value} className="border-b border-line first:border-t">
      <A.Header asChild>
        <h3 className="m-0">
          <A.Trigger
            className={cn(
              'group flex w-full items-center justify-between gap-6 py-5 text-left font-sans font-medium transition-colors hover:text-night/70',
              size === 'lg' ? 'text-lg md:text-xl' : 'text-[1.0625rem]',
            )}
          >
            <span>{it.title}</span>
            <IconPlus size={20} className="shrink-0 transition-transform duration-300 group-data-[state=open]:rotate-45" />
          </A.Trigger>
        </h3>
      </A.Header>
      <A.Content className="acc-content overflow-hidden">
        <div className="pb-6 pr-10 text-[0.9375rem] leading-[1.7] text-muted [&_a]:text-night [&_a]:underline [&_p+p]:mt-3 [&_strong]:text-night">{it.content}</div>
      </A.Content>
    </A.Item>
  ));

  return multiple ? (
    <A.Root type="multiple" defaultValue={defaultOpen} className={className}>
      {body}
    </A.Root>
  ) : (
    <A.Root type="single" collapsible defaultValue={defaultOpen?.[0]} className={className}>
      {body}
    </A.Root>
  );
}
