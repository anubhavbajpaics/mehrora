'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

export const panel = 'rounded-2xl border border-mist bg-white p-4 sm:p-5';

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors', on ? 'bg-night' : 'bg-moon')}>
      <span className={cn('absolute top-0.5 h-5 w-5 rounded-full shadow transition-[left]', on ? 'left-[1.375rem] bg-gold-hi' : 'left-0.5 bg-white')} />
    </button>
  );
}

/** Toggle several values on and off. */
export function Chips<T extends string>({ label, options, value, onChange, hint }: { label: string; options: { value: T; label: ReactNode }[]; value: T[]; onChange: (v: T[]) => void; hint?: string }) {
  return (
    <fieldset>
      <legend className="field-label">{label}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o.value);
          return (
            <button key={o.value} type="button" className="chip" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o.value) : [...value, o.value])}>
              {o.label}
            </button>
          );
        })}
      </div>
      {hint ? <p className="micro mt-1.5">{hint}</p> : null}
    </fieldset>
  );
}

/** A destructive action that asks once, in place. */
export function ConfirmButton({ label, ask, onConfirm, className }: { label: string; ask: string; onConfirm: () => void; className?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => setOpen(false), 6000);
    return () => window.clearTimeout(t);
  }, [open]);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className={cn('text-sm font-medium text-dusk underline-offset-4 hover:text-ruby hover:underline', className)}>
        {label}
      </button>
    );
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" role="alert">
      <span className="text-ruby">{ask}</span>
      <button type="button" onClick={onConfirm} className="font-semibold text-ruby underline underline-offset-4">
        Yes, {label.toLowerCase()}
      </button>
      <button type="button" onClick={() => setOpen(false)} className="font-medium text-dusk underline underline-offset-4">
        Keep it
      </button>
    </span>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-moon bg-veil/60 px-5 py-8 text-center">
      <p className="font-display text-xl">{title}</p>
      {children ? <p className="mx-auto mt-1.5 max-w-md text-[0.9375rem] text-dusk">{children}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p className="rounded-xl border-l-4 border-ruby bg-[#fdf0f3] px-3 py-2 text-[0.9375rem] text-ruby" role="alert">
      {children}
    </p>
  );
}

/** A quiet note. tone "warn" is for things that need doing before the shop goes live. */
export function Note({ tone = 'info', title, children, action }: { tone?: 'info' | 'warn' | 'good'; title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-x-6 gap-y-3 rounded-2xl border px-4 py-3 text-[0.9375rem]', tone === 'warn' ? 'border-[#e8c6cc] bg-[#fdf0f3] text-[#6d0f20]' : tone === 'good' ? 'border-[#c9e5d8] bg-[#eef8f3] text-[#175a3e]' : 'border-mist bg-veil text-night')} role={tone === 'warn' ? 'alert' : 'status'}>
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className={cn(title && 'mt-0.5', 'space-y-1')}>{children}</div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className={cn(panel, '!p-4')}>
      <p className="text-sm text-dusk">{label}</p>
      <p className="tnum font-sans text-[1.75rem] font-semibold leading-tight tracking-tight">{value}</p>
      {sub ? <p className="micro mt-0.5">{sub}</p> : null}
    </div>
  );
}

export const IconBtn = ({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) => (
  <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="grid h-9 w-9 place-items-center rounded-full text-dusk transition-colors hover:bg-veil hover:text-night disabled:pointer-events-none disabled:opacity-30">
    {children}
  </button>
);

export { Button };
