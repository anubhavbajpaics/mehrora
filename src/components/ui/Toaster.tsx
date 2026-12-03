'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useUI } from '@/store';
import { IconAlert, IconCheck, IconClose } from './Icon';

/** Bottom-centre confirmations. Trigger with useUI.getState().toast('Saved to wishlist'). */
export function Toaster() {
  const toasts = useUI((s) => s.toasts);
  const dismiss = useUI((s) => s.dismissToast);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[120] flex flex-col items-center gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:pb-8" role="status" aria-live="polite">
      {toasts.map((t) => (
        <ToastRow key={t.id} id={t.id} message={t.message} action={t.action} tone={t.tone} onDone={() => dismiss(t.id)} />
      ))}
    </div>
  );
}

function ToastRow({ id, message, action, tone, onDone }: { id: number; message: string; action?: { label: string; href?: string; onClick?: () => void }; tone?: 'error'; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3800);
    return () => clearTimeout(t);
  }, [id, onDone]);

  return (
    <div
      className="pointer-events-auto relative flex w-full max-w-md items-center gap-3 bg-night px-4 py-3 text-pearl shadow-[0_18px_40px_-18px_rgb(26_22_70/0.7)] [animation:toast-in_0.4s_var(--ease-quart)]"
      style={{ clipPath: 'polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px)' }}
    >
      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-night ${tone === 'error' ? 'bg-[#ff9db3]' : 'bg-gold'}`}>
        {tone === 'error' ? <IconAlert size={15} /> : <IconCheck size={14} strokeWidth={2.4} />}
      </span>
      <p className="flex-1 text-[0.9375rem] leading-snug">{message}</p>
      {action?.href ? (
        <Link href={action.href} onClick={onDone} className="link-u text-sm font-medium">
          {action.label}
        </Link>
      ) : action?.onClick ? (
        <button
          type="button"
          onClick={() => {
            action.onClick?.();
            onDone();
          }}
          className="link-u text-sm font-medium"
        >
          {action.label}
        </button>
      ) : null}
      <button type="button" onClick={onDone} aria-label="Dismiss" className="-mr-1 grid h-8 w-8 place-items-center opacity-70 transition-opacity hover:opacity-100">
        <IconClose size={16} />
      </button>
    </div>
  );
}
