'use client';

import { useMemo, useState } from 'react';
import { ProductArtFor } from '@/components/art/ProductArt';
import { Button } from '@/components/ui/Button';
import { IconArrowUpRight, IconPlus } from '@/components/ui/Icon';
import { kindLabel } from '@/data/meta';
import { locationLabel, stockState } from '@/data/model';
import type { CatalogState, Product } from '@/data/types';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { useUI } from '@/store';
import { deleteProduct } from '@/store/admin';
import { PieceForm } from './PieceForm';
import { ConfirmButton, Empty, panel } from './ui';

const PAGE = 24;

export function Thumb({ p, className }: { p: Product; className?: string }) {
  return (
    <div className={cn('relative shrink-0 overflow-hidden rounded-t-full rounded-b-lg bg-veil', className ?? 'h-16 w-12')}>
      {p.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.image} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <ProductArtFor product={p} />
      )}
    </div>
  );
}

export function StockBadge({ p }: { p: Product }) {
  const s = stockState(p);
  return <span className={cn('tnum inline-block rounded-full px-2.5 py-0.5 text-sm font-medium', s === 'out' ? 'bg-ruby text-white' : s === 'low' ? 'bg-[#fdf0f3] text-ruby' : 'bg-[#e6f4ee] text-[#1d6b4a]')}>{s === 'out' ? 'Sold out' : `${p.stock} in stock`}</span>;
}

export function PiecesTab({ state }: { state: CatalogState }) {
  const toast = useUI((s) => s.toast);
  const [editing, setEditing] = useState<Product | { copyOf: Product } | 'new' | null>(null);
  const [q, setQ] = useState('');
  const [room, setRoom] = useState('');
  const [where, setWhere] = useState<'all' | 'shelf' | 'stockroom'>('all');
  const [shown, setShown] = useState(PAGE);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return state.products.filter((p) => (!room || p.roomId === room) && (where === 'all' || (where === 'shelf' ? !!p.shelfId : !p.shelfId)) && (!t || `${p.name} ${kindLabel[p.kind]} ${p.slug}`.toLowerCase().includes(t)));
  }, [state.products, q, room, where]);

  if (editing)
    return (
      <PieceForm
        key={editing === 'new' ? 'new' : 'copyOf' in editing ? `copy-${editing.copyOf.id}` : editing.id}
        state={state}
        product={editing === 'new' || 'copyOf' in editing ? undefined : editing}
        template={editing !== 'new' && 'copyOf' in editing ? editing.copyOf : undefined}
        onDone={() => {
          setEditing(null);
        }}
      />
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[12rem] flex-1">
          <label htmlFor="adm-q" className="field-label">
            Find a piece
          </label>
          <input id="adm-q" className="field" value={q} onChange={(e) => (setQ(e.target.value), setShown(PAGE))} placeholder="Name or type" />
        </div>
        <div>
          <label htmlFor="adm-room" className="field-label">
            Room
          </label>
          <select id="adm-room" className="field" value={room} onChange={(e) => (setRoom(e.target.value), setShown(PAGE))}>
            <option value="">All rooms</option>
            {state.rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="adm-where" className="field-label">
            Shown
          </label>
          <select id="adm-where" className="field" value={where} onChange={(e) => (setWhere(e.target.value as typeof where), setShown(PAGE))}>
            <option value="all">Everything</option>
            <option value="shelf">On a shelf</option>
            <option value="stockroom">In the stockroom</option>
          </select>
        </div>
        <Button onClick={() => setEditing('new')}>
          <IconPlus size={18} />
          Add a piece
        </Button>
      </div>

      <p className="tnum text-[0.9375rem] text-dusk">
        {list.length} of {state.products.length} pieces
      </p>

      {list.length === 0 ? (
        <Empty title="No pieces match" action={<Button variant="tonal" onClick={() => (setQ(''), setRoom(''), setWhere('all'))}>Clear the filters</Button>}>
          Try another name, or add a new piece.
        </Empty>
      ) : (
        <ul className="grid gap-2">
          {list.slice(0, shown).map((p) => (
            <li key={p.id} className={cn(panel, 'flex flex-wrap items-center gap-x-4 gap-y-3 !p-3')}>
              <Thumb p={p} className="h-[4.5rem] w-14" />
              <div className="min-w-0 flex-1 basis-48">
                <p className="font-display truncate text-lg leading-tight">{p.name}</p>
                <p className="mt-0.5 truncate text-sm text-dusk">
                  {kindLabel[p.kind]} <span aria-hidden="true">·</span> {locationLabel(state, p)}
                </p>
                <p className="tnum mt-0.5 text-[0.9375rem]">
                  {formatPrice(p.price)}
                  {p.compareAt && p.compareAt > p.price ? <span className="ml-2 text-sm text-dusk line-through">{formatPrice(p.compareAt)}</span> : null}
                </p>
              </div>
              <StockBadge p={p} />
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium">
                <button type="button" onClick={() => setEditing(p)} className="underline underline-offset-4 hover:text-gold-deep">
                  Edit
                </button>
                <button type="button" onClick={() => setEditing({ copyOf: p })} className="underline underline-offset-4 hover:text-gold-deep">
                  Duplicate
                </button>
                {p.shelfId ? (
                  <a href={`/walk?product=${encodeURIComponent(p.id)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-ruby">
                    See in the shop <IconArrowUpRight size={14} />
                  </a>
                ) : null}
                <ConfirmButton label="Delete" ask={`Delete ${p.name}?`} onConfirm={() => (deleteProduct(p.id), toast(`Deleted ${p.name}.`))} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {list.length > shown ? (
        <div className="flex justify-center">
          <Button variant="tonal" onClick={() => setShown((n) => n + PAGE)}>
            Show {Math.min(PAGE, list.length - shown)} more
          </Button>
        </div>
      ) : null}
    </div>
  );
}
