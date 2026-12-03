'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import type { CatalogState } from '@/data/types';
import { cn } from '@/lib/cn';
import { useUI } from '@/store';
import { api, clearSamples, exportCatalog, loadAdmin, replaceCatalog, resetCatalog, useSync } from '@/store/admin';
import type { Tab } from './AdminApp';
import { download } from './download';
import { ConfirmButton, FormError, Note, panel } from './ui';

interface Peek {
  name: string;
  data: unknown;
  pieces: number;
  rooms: number;
}

const isRemote = (src?: string) => !!src && /^https?:/.test(src) && !/vercel-storage\.com|blob\.vercel/.test(src);

/** Bring pieces in from the old WooCommerce store, keep photos safe, and take or restore a backup. */
export function BackupTab({ state, go }: { state: CatalogState; go: (t: Tab) => void }) {
  const toast = useUI((s) => s.toast);
  const { photos, database } = useSync();
  const file = useRef<HTMLInputElement>(null);

  const samples = state.products.filter((p) => p.sample).length;
  const remote = state.products.filter((p) => isRemote(p.image)).length;

  const [url, setUrl] = useState('https://mehrora.com');
  const [stock, setStock] = useState('10');
  const [replace, setReplace] = useState(true);
  const [importing, setImporting] = useState(false);
  const [done, setDone] = useState('');
  const [importError, setImportError] = useState('');

  const [copying, setCopying] = useState(false);
  const [copyNote, setCopyNote] = useState('');
  const [copyError, setCopyError] = useState('');

  const [peek, setPeek] = useState<Peek | null>(null);
  const [restoreError, setRestoreError] = useState('');

  async function runImport() {
    setImporting(true);
    setDone('');
    setImportError('');
    try {
      const r = await api<{ imported: number; skipped: number }>('/api/admin/import-woo', { body: { action: 'import', url: url.trim(), defaultStock: Number(stock) || 10, replaceSamples: replace } });
      await loadAdmin();
      setDone(`Brought in ${r.imported} pieces${r.skipped ? ` (${r.skipped} skipped because they could not be sold online, such as drafts or items with no price)` : ''}. Their photos still load from ${new URL(url.trim()).host} until you copy them below.`);
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'The import failed.');
    } finally {
      setImporting(false);
    }
  }

  async function copyPhotos() {
    setCopying(true);
    setCopyError('');
    setCopyNote('');
    let total = 0;
    const skip = new Set<string>();
    try {
      for (let i = 0; i < 80; i++) {
        const r = await api<{ copied: number; failed: string[]; remaining: number }>('/api/admin/import-woo', { body: { action: 'photos', skip: [...skip] } });
        total += r.copied;
        r.failed.forEach((id) => skip.add(id));
        setCopyNote(`Copied ${total} ${total === 1 ? 'piece' : 'pieces'}${r.remaining ? `, ${r.remaining} to go…` : '.'}`);
        if (!r.remaining) break;
      }
      await loadAdmin();
      if (skip.size) setCopyError(`${skip.size} ${skip.size === 1 ? 'piece' : 'pieces'} could not be copied (the old site refused, or the photo is too large). They keep loading from the old site.`);
    } catch (e) {
      setCopyError(e instanceof Error ? e.message : 'The copy stopped. Run it again to carry on.');
    } finally {
      setCopying(false);
    }
  }

  async function choose(f: File | undefined) {
    setRestoreError('');
    setPeek(null);
    if (!f) return;
    try {
      const j = JSON.parse(await f.text()) as Partial<CatalogState>;
      if (!Array.isArray(j.products) || !Array.isArray(j.rooms)) throw new Error('shape');
      setPeek({ name: f.name, data: j, pieces: j.products.length, rooms: j.rooms.length });
    } catch {
      setRestoreError('That file is not a backup from this admin. Download one here, then try again.');
    }
    if (file.current) file.current.value = '';
  }

  const kbs = Math.max(1, Math.round(exportCatalog().length / 1024));
  const size = kbs >= 1024 ? `${(kbs / 1024).toFixed(1)} MB` : `${kbs} KB`;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className={cn(panel, 'space-y-4 md:col-span-2')}>
        <div>
          <h3 className="font-display text-xl">Bring in the pieces from your old store</h3>
          <p className="mt-0.5 max-w-[70ch] text-[0.9375rem] text-dusk">Reads the public product list of a WooCommerce store, such as mehrora.com, and adds every piece with its name, price, photos and category. Pieces already here are updated, not doubled. Where each piece stands in the walk-in shop is chosen from its category, and you can move it afterwards.</p>
        </div>
        {database === 'none' ? <Note tone="warn">Connect a database first. Imported pieces need somewhere to be saved.</Note> : null}
        <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
          <TextField label="Store address" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://mehrora.com" />
          <TextField label="Stock for each piece" inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value.replace(/\D/g, ''))} hint="The old store may not share its counts" />
        </div>
        {samples ? (
          <label className="flex cursor-pointer items-start gap-3 text-[0.9375rem]">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-[var(--color-gold-deep)]" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
            <span>Remove the {samples} sample pieces once the real ones are in</span>
          </label>
        ) : null}
        <FormError>{importError}</FormError>
        {done ? (
          <Note tone="good" action={<Button size="sm" variant="tonal" onClick={() => go('pieces')}>See the pieces</Button>}>
            <p>{done}</p>
          </Note>
        ) : null}
        <Button onClick={() => void runImport()} disabled={importing || database === 'none' || !url.trim()}>
          {importing ? 'Reading the store…' : 'Import the pieces'}
        </Button>

        <div className="border-t border-mist pt-4">
          <h4 className="font-semibold">Photos</h4>
          {remote ? (
            <p className="mt-0.5 max-w-[70ch] text-[0.9375rem] text-dusk">
              {remote} {remote === 1 ? 'piece loads its photo' : 'pieces load their photos'} from another website. Copying them to your own Vercel Blob makes pages faster and lets the photos appear in the 3D shop.
            </p>
          ) : (
            <p className="mt-0.5 text-[0.9375rem] text-dusk">Every photo is stored with the shop. Nothing to copy.</p>
          )}
          {remote && !photos ? (
            <Note tone="warn" title="Photo storage is not connected">
              <p>In Vercel open the Storage tab, add a Blob store, and redeploy. Then come back here.</p>
            </Note>
          ) : null}
          <FormError>{copyError}</FormError>
          {copyNote ? <p className="mt-2 text-sm text-dusk" role="status">{copyNote}</p> : null}
          {remote && photos ? (
            <Button className="mt-3" variant="tonal" size="sm" onClick={() => void copyPhotos()} disabled={copying}>
              {copying ? 'Copying photos…' : 'Copy photos to my storage'}
            </Button>
          ) : null}
        </div>
      </section>

      <section className={cn(panel, 'space-y-3')}>
        <h3 className="font-display text-xl">Save a copy</h3>
        <p className="text-[0.9375rem] text-dusk">Downloads the pieces, rooms, shelves, posters and settings as one file, about {size} right now. Orders are not included: they stay safe in the database and in the Orders tab.</p>
        <Button onClick={() => (download(`mehrora-backup-${new Date().toISOString().slice(0, 10)}.json`, exportCatalog()), toast('Backup downloaded.'))}>Download a backup</Button>
      </section>

      <section className={cn(panel, 'space-y-3')}>
        <h3 className="font-display text-xl">Restore from a copy</h3>
        <p className="text-[0.9375rem] text-dusk">Replaces the pieces, rooms, shelves and posters with those in a backup file.</p>
        <input ref={file} type="file" accept="application/json,.json" className="sr-only" aria-label="Backup file" onChange={(e) => void choose(e.target.files?.[0])} />
        <Button variant="tonal" onClick={() => file.current?.click()}>
          Choose a backup file
        </Button>
        <FormError>{restoreError}</FormError>
        {peek ? (
          <div className="space-y-2 rounded-xl border border-moon bg-veil p-3 text-[0.9375rem]" role="status">
            <p>
              <span className="font-medium">{peek.name}</span> has {peek.pieces} pieces and {peek.rooms} rooms.
            </p>
            <ConfirmButton
              label="Replace the shop with it"
              ask="This overwrites what is here now."
              onConfirm={() => {
                const r = replaceCatalog(peek.data as CatalogState);
                if (!r.ok) return setRestoreError(r.error);
                setPeek(null);
                toast('Restored from the backup.');
              }}
            />
          </div>
        ) : null}
      </section>

      <section className={cn(panel, 'space-y-3 md:col-span-2')}>
        <h3 className="font-display text-xl">Clear out and start again</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <p className="font-medium">Remove the sample pieces</p>
            <p className="text-[0.9375rem] text-dusk">{samples ? `${samples} sample pieces came with the template. Posters that pointed at them stop linking. Pieces you added or edited stay.` : 'There are no sample pieces left.'}</p>
            {samples ? <ConfirmButton label="Remove the samples" ask={`Remove ${samples} sample pieces?`} onConfirm={() => (clearSamples(), toast('Sample pieces removed.'))} /> : null}
          </div>
          <div className="space-y-1.5">
            <p className="font-medium">Go back to the sample shop</p>
            <p className="text-[0.9375rem] text-dusk">Brings back the sample rooms, shelves, pieces and posters and removes what you added. Orders are kept. Download a backup first if you might want your changes.</p>
            <ConfirmButton label="Reset the shop" ask="Clear everything and go back to the sample shop?" onConfirm={() => (resetCatalog(), toast('The sample shop is back.'))} />
          </div>
        </div>
      </section>
    </div>
  );
}
