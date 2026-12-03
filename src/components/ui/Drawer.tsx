'use client';

import * as Dialog from '@radix-ui/react-dialog';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { IconClose } from './Icon';

type Side = 'right' | 'left' | 'bottom' | 'top';

/**
 * Slide-in panel built on Radix Dialog (focus trap, Esc, scroll lock, aria all handled).
 *
 *   <Drawer open={open} onOpenChange={setOpen} title="Your bag" side="right">…</Drawer>
 *
 * - `title` renders a standard header with a close button. Pass `hideHeader` to draw your own
 *   (the title is then kept for screen readers).
 * - Body should manage its own scrolling: wrap long content in <div className="flex-1 overflow-y-auto">.
 */
export function Drawer({
  open,
  onOpenChange,
  side = 'right',
  title,
  description,
  hideHeader,
  children,
  className,
  headerExtra,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side?: Side;
  title: string;
  description?: string;
  hideHeader?: boolean;
  children: ReactNode;
  className?: string;
  headerExtra?: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className={cn('drawer', `drawer-${side}`, className)} aria-describedby={description ? undefined : undefined}>
          {hideHeader ? (
            <Dialog.Title className="sr-only">{title}</Dialog.Title>
          ) : (
            <div className="flex shrink-0 items-center justify-between gap-4 border-b border-line px-6 py-4 md:px-8">
              <Dialog.Title className="font-display text-[1.6rem] leading-none tracking-tight">{title}</Dialog.Title>
              <div className="flex items-center gap-1">
                {headerExtra}
                <Dialog.Close className="-mr-2 grid h-11 w-11 place-items-center transition-opacity hover:opacity-60" aria-label="Close">
                  <IconClose />
                </Dialog.Close>
              </div>
            </div>
          )}
          {description ? <Dialog.Description className="sr-only">{description}</Dialog.Description> : <Dialog.Description className="sr-only">{title}</Dialog.Description>}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Centered dialog (size guide, write a review, confirmations). */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className={cn('modal', className)}>
          <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-pearl px-6 py-4 md:px-8">
            <Dialog.Title className="font-display text-[1.6rem] leading-none tracking-tight">{title}</Dialog.Title>
            <Dialog.Close className="-mr-2 grid h-11 w-11 place-items-center transition-opacity hover:opacity-60" aria-label="Close">
              <IconClose />
            </Dialog.Close>
          </div>
          <Dialog.Description className={description ? 'micro px-6 pt-4 md:px-8' : 'sr-only'}>{description ?? title}</Dialog.Description>
          <div className="px-6 py-6 md:px-8">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export const DialogClose = Dialog.Close;
