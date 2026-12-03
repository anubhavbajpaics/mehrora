'use client';

import { useState, type FormEvent } from 'react';
import { IconCheck } from '@/components/ui/Icon';
import { useGuest, useUI } from '@/store';
import { useSettings } from '@/store/catalog';
import { cn } from '@/lib/cn';

/** Joins the list and hands over the welcome code (first order only, checked again at checkout). */
export function NewsletterForm({ className, source = 'site', dark = false }: { className?: string; source?: string; dark?: boolean }) {
  const s = useSettings();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ code: string; percent: number } | null>(null);
  const setCode = useGuest((g) => g.setCode);
  const toast = useUI((u) => u.toast);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter an email address like name@example.com');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const r = await fetch('/api/newsletter', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: email.trim(), source }) });
      const d = await r.json();
      if (!r.ok || !d.ok) {
        setError(d.error || 'Could not sign you up. Try again.');
        return;
      }
      setCode(d.code);
      setDone({ code: d.code, percent: d.percent });
    } catch {
      setError('No connection. Check your internet and try again.');
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div role="status" className={cn('flex items-start gap-3', className)}>
        <IconCheck size={22} className="mt-1 shrink-0 text-gold" />
        <div>
          <p className="text-[1.0625rem] font-semibold">You are in. Your code is</p>
          <button
            type="button"
            className="mt-2 inline-flex items-center gap-3 rounded-full border border-dashed border-gold px-5 py-2.5 font-bold tracking-[0.12em] text-gold-hi"
            onClick={() => {
              void navigator.clipboard?.writeText(done.code);
              toast(`${done.code} copied`);
            }}
          >
            {done.code}
            <span className="text-[0.75rem] font-semibold tracking-normal text-moon">tap to copy</span>
          </button>
          <p className="micro mt-3">{done.percent}% off your first order. It is applied for you at checkout.</p>
        </div>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} noValidate className={className}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <label htmlFor={`nl-${source}`} className="sr-only">
            Email address
          </label>
          <input
            id={`nl-${source}`}
            type="email"
            name="email"
            autoComplete="email"
            placeholder="Your email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={error ? true : undefined}
            className="field !min-h-[3.25rem] !rounded-full !px-5"
          />
          {error ? <p className="field-error" role="alert">{error}</p> : null}
        </div>
        <button type="submit" disabled={busy} className={cn('btn btn-lg shrink-0', dark ? 'btn-gold' : '')}>
          {busy ? 'Joining' : `Get ${s.welcomePercent}% off`}
        </button>
      </div>
    </form>
  );
}
