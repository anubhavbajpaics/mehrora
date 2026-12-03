'use client';

import { useId, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useSync } from '@/store/admin';
import { kb, uploadImage } from './image';

/** Upload (or paste a link to) a picture. Shows what the shop will show. */
export function ImageField({ label, hint, value, onChange, max = 1400, name = 'photo', fallback, className, aspect = 'aspect-[4/5]' }: { label: string; hint?: string; value?: string; onChange: (v: string | undefined) => void; max?: number; name?: string; fallback?: ReactNode; className?: string; aspect?: string }) {
  const id = useId();
  const { photos } = useSync();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isData = !!value?.startsWith('data:');

  async function pick(file: File | undefined) {
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      onChange(await uploadImage(file, name, max));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That picture could not be used.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={className}>
      <p className="field-label">{label}</p>
      <div className="mt-1 flex gap-4">
        <div className={cn('relative w-28 shrink-0 overflow-hidden rounded-t-[999px] rounded-b-xl bg-veil sm:w-32', aspect)}>
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            fallback
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <label htmlFor={id} className={cn('btn btn-tonal btn-sm cursor-pointer', busy && 'pointer-events-none opacity-60')}>
              {busy ? 'Uploading…' : value ? 'Replace picture' : 'Upload picture'}
            </label>
            <input id={id} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ''))} />
            {value ? (
              <button type="button" onClick={() => onChange(undefined)} className="text-sm font-medium text-dusk underline underline-offset-4 hover:text-ruby">
                Remove
              </button>
            ) : null}
          </div>
          {isData ? <p className="micro">Stored inside the shop data, about {kb(value!)} KB.{photos ? '' : ' Connect Vercel Blob for faster pages.'}</p> : value && /vercel-storage|blob\.vercel/.test(value) ? <p className="micro">Stored in your Vercel Blob.</p> : null}
          <div>
            <label htmlFor={`${id}-url`} className="micro block">
              Or paste a link to a picture
            </label>
            <input id={`${id}-url`} className="field mt-1 !min-h-0 !py-2 text-sm" inputMode="url" placeholder="https://" value={isData ? '' : (value ?? '')} onChange={(e) => onChange(e.target.value.trim() || undefined)} />
          </div>
          {hint ? <p className="micro">{hint}</p> : null}
          {error ? (
            <p className="text-sm font-medium text-ruby" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** A few extra photos for the product page gallery. */
export function GalleryField({ value, onChange, name = 'photo', max = 4 }: { value: string[]; onChange: (v: string[]) => void; name?: string; max?: number }) {
  const id = useId();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setError('');
    setBusy(true);
    try {
      const next = [...value];
      for (const f of Array.from(files).slice(0, max - next.length)) next.push(await uploadImage(f, name));
      onChange(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That picture could not be used.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="field-label">More photos, optional</p>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        {value.map((src, i) => (
          <div key={`${src.slice(-24)}-${i}`} className="relative h-20 w-16 overflow-hidden rounded-xl bg-veil">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" className="h-full w-full object-cover" />
            <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))} className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-night/80 text-sm leading-none text-pearl hover:bg-ruby">
              ×
            </button>
          </div>
        ))}
        {value.length < max ? (
          <>
            <label htmlFor={id} className={cn('btn btn-tonal btn-sm cursor-pointer', busy && 'pointer-events-none opacity-60')}>
              {busy ? 'Uploading…' : 'Add photos'}
            </label>
            <input id={id} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => (add(e.target.files), (e.target.value = ''))} />
          </>
        ) : null}
      </div>
      <p className="micro mt-1.5">Up to {max}. They show in the gallery on the piece's page.</p>
      {error ? (
        <p className="mt-1 text-sm font-medium text-ruby" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
