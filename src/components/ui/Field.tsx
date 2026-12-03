'use client';

import { useId, useRef } from 'react';
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes, KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';
import { IconAlert, IconCheck, IconChevronDown } from './Icon';

interface Shared {
  label: string;
  hint?: string;
  error?: string;
  /** hides the visible label (still read by screen readers) */
  hideLabel?: boolean;
  wrapperClassName?: string;
}

export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="field-error" role="alert">
      <IconAlert size={16} className="mt-px shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/** Single-line input with label, hint and inline error.  Errors say what to do: "Enter a 6-digit pincode". */
export function TextField({ label, hint, error, hideLabel, wrapperClassName, className, id, ...input }: Shared & InputHTMLAttributes<HTMLInputElement>) {
  const auto = useId();
  const fid = id ?? auto;
  const describedBy = [hint ? `${fid}-hint` : '', error ? `${fid}-err` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className={wrapperClassName}>
      <label htmlFor={fid} className={cn('field-label', hideLabel && 'sr-only')}>
        {label}
      </label>
      <input id={fid} className={cn('field', className)} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      {hint && !error ? (
        <p id={`${fid}-hint`} className="micro mt-1.5">
          {hint}
        </p>
      ) : null}
      <FieldError id={`${fid}-err`}>{error}</FieldError>
    </div>
  );
}

export function TextArea({ label, hint, error, hideLabel, wrapperClassName, className, id, ...input }: Shared & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const auto = useId();
  const fid = id ?? auto;
  const describedBy = [hint ? `${fid}-hint` : '', error ? `${fid}-err` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className={wrapperClassName}>
      <label htmlFor={fid} className={cn('field-label', hideLabel && 'sr-only')}>
        {label}
      </label>
      <textarea id={fid} className={cn('field', className)} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      {hint && !error ? (
        <p id={`${fid}-hint`} className="micro mt-1.5">
          {hint}
        </p>
      ) : null}
      <FieldError id={`${fid}-err`}>{error}</FieldError>
    </div>
  );
}

export function SelectField({ label, hint, error, hideLabel, wrapperClassName, className, id, children, ...select }: Shared & SelectHTMLAttributes<HTMLSelectElement>) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className={wrapperClassName}>
      <label htmlFor={fid} className={cn('field-label', hideLabel && 'sr-only')}>
        {label}
      </label>
      <div className="relative">
        <select id={fid} className={cn('field pr-11', className)} aria-invalid={error ? true : undefined} {...select}>
          {children}
        </select>
        <IconChevronDown size={18} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
      </div>
      {hint && !error ? <p className="micro mt-1.5">{hint}</p> : null}
      <FieldError id={`${fid}-err`}>{error}</FieldError>
    </div>
  );
}

/** Checkbox with a square custom box. */
export function CheckField({
  label,
  description,
  className,
  ...input
}: { label: ReactNode; description?: ReactNode; className?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <label className={cn('group flex cursor-pointer items-start gap-3', className)}>
      <span className="relative mt-[3px] inline-flex h-[18px] w-[18px] shrink-0">
        <input type="checkbox" className="peer absolute inset-0 m-0 h-full w-full cursor-pointer appearance-none border border-[var(--line-strong)] bg-white transition checked:border-night checked:bg-night focus-visible:outline-2 focus-visible:outline-offset-2" {...input} />
        <IconCheck size={14} className="pointer-events-none absolute left-[2px] top-[2px] text-pearl opacity-0 peer-checked:opacity-100" strokeWidth={2.2} />
      </span>
      <span className="text-[0.9375rem] leading-snug">
        {label}
        {description ? <span className="micro mt-0.5 block">{description}</span> : null}
      </span>
    </label>
  );
}

export interface ChoiceOption<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

/**
 * Single-choice chips with radio semantics and arrow-key navigation.
 *   <ChoiceGroup label="Ring size" value={size} onChange={setSize} options={[{value:'12',label:'12'}]} />
 */
export function ChoiceGroup<T extends string>({
  label,
  value,
  onChange,
  options,
  className,
  hideLabel,
  chipClassName,
}: {
  label: string;
  value: T | undefined;
  onChange: (v: T) => void;
  options: ChoiceOption<T>[];
  className?: string;
  hideLabel?: boolean;
  chipClassName?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const enabled = options.filter((o) => !o.disabled);

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const idx = enabled.findIndex((o) => o.value === value);
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    const next = enabled[(idx + dir + enabled.length) % enabled.length];
    if (next) {
      onChange(next.value);
      requestAnimationFrame(() => ref.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus());
    }
  }

  return (
    <div className={className}>
      {hideLabel ? null : (
        <p className="field-label" aria-hidden="true">
          {label}
        </p>
      )}
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label} ref={ref} onKeyDown={onKey}>
        {options.map((o) => {
          const checked = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={checked}
              disabled={o.disabled}
              tabIndex={checked || (!value && o === enabled[0]) ? 0 : -1}
              onClick={() => onChange(o.value)}
              className={cn('chip', chipClassName)}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
