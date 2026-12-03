'use client';

import { IconMinus, IconPlus } from '@/components/ui/Icon';

export function QtyStepper({ value, onChange, name, max = 9 }: { value: number; onChange: (n: number) => void; name: string; max?: number }) {
  return (
    <div className="inline-flex h-10 items-center border border-[color:var(--line-strong)]" role="group" aria-label={`Quantity of ${name}`}>
      <button type="button" className="grid h-10 w-10 place-items-center transition-colors hover:bg-veil disabled:opacity-35 disabled:hover:bg-transparent" onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label="Decrease quantity">
        <IconMinus size={16} />
      </button>
      <output className="tnum w-7 text-center text-[0.9375rem]" aria-live="polite">
        {value}
      </output>
      <button type="button" className="grid h-10 w-10 place-items-center transition-colors hover:bg-veil disabled:opacity-35 disabled:hover:bg-transparent" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase quantity">
        <IconPlus size={16} />
      </button>
    </div>
  );
}
