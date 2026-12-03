'use client';

import { useEffect, useMemo, useState } from 'react';
import { IconMinus, IconPlus } from '@/components/ui/Icon';
import { locationLabel, stockState } from '@/data/model';
import type { CatalogState, Product } from '@/data/types';
import { cn } from '@/lib/cn';
import { adjustStock, setStock } from '@/store/admin';
import { StockBadge, Thumb } from './PiecesTab';
import { Empty, panel } from './ui';

function StockRow({ p, state }: { p: Product; state: CatalogState }) {
  const [val, setVal] = useState(String(p.stock));
  useEffect(() => setVal(String(p.stock)), [p.stock]);
  const commit = () => {
    const n = Number(val);
    if (val.trim() === '' || !Number.isFinite(n)) return setVal(String(p.stock));
    setStock(p.id, n);
  };
  return (
    <li className={cn(panel, 'flex flex-wrap items-center gap-x-4 gap-y-2 !p-3')}>
      <Thumb p={p} className="h-14 w-11" />
      <div className="min-w-0 flex-1 basis-44">
        <p className="font-display truncate text-lg leading-tight">{p.name}</p>
        <p className="truncate text-sm text-dusk">{locationLabel(state, p)}</p>
      </div>
      <StockBadge p={p} />
      <div className="flex items-center" role="group" aria-label={`Stock of ${p.name}`}>
        <button type="button" aria-label="One fewer" onClick={() => adjustStock(p.id, -1)} disabled={p.stock <= 0} className="grid h-10 w-10 place-items-center border border-mist hover:bg-veil disabled:opacity-35">
          <IconMinus size={16} />
        </button>
        <input
          aria-label={`Pieces of ${p.name}`}
          inputMode="numeric"
          className="tnum h-10 w-16 border-y border-mist bg-white text-center text-base outline-none focus-visible:outline-2 focus-visible:-outline-offset-2"
          value={val}
          onChange={(e) => setVal(e.target.value.replace(/[^0-9]/g, ''))}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget.blur(), e.preventDefault())}
        />
        <button type="button" aria-label="One more" onClick={() => adjustStock(p.id, 1)} className="grid h-10 w-10 place-items-center border border-mist hover:bg-veil">
          <IconPlus size={16} />
        </button>
        <button type="button" onClick={() => setStock(p.id, p.stock + 10)} className="ml-2 h-10 px-3 text-sm font-medium underline underline-offset-4 hover:text-ruby">
          Add 10
        </button>
      </div>
    </li>
  );
}

export function StockTab({ state }: { state: CatalogState }) {
  const [q, setQ] = useState('');
  const [f, setF] = useState<'all' | 'low' | 'out'>('all');
  const sum = useMemo(() => {
    const out = state.products.filter((p) => stockState(p) === 'out').length;
    const low = state.products.filter((p) => stockState(p) === 'low').length;
    return { total: state.products.reduce((n, p) => n + p.stock, 0), out, low };
  }, [state.products]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return state.products
      .filter((p) => (f === 'all' || (f === 'out' ? stockState(p) === 'out' : stockState(p) !== 'ok')) && (!t || p.name.toLowerCase().includes(t)))
      .sort((a, b) => (f === 'all' ? 0 : a.stock - b.stock));
  }, [state.products, q, f]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        {[
          ['Pieces in stock', sum.total],
          ['Running low', sum.low],
          ['Sold out', sum.out],
        ].map(([k, v]) => (
          <div key={k} className={cn(panel, '!p-3')}>
            <p className="tnum font-sans text-2xl font-semibold leading-none">{v}</p>
            <p className="mt-1 text-sm text-dusk">{k}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[12rem] flex-1">
          <label htmlFor="stk-q" className="field-label">
            Find a piece
          </label>
          <input id="stk-q" className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name" />
        </div>
        <div className="flex gap-2" role="group" aria-label="Show">
          {(
            [
              ['all', 'All'],
              ['low', 'Low or out'],
              ['out', 'Sold out'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" className="chip" aria-pressed={f === k} onClick={() => setF(k)}>
              {l}
            </button>
          ))}
        </div>
      </div>
      <p className="micro">Changes show in the shop and the walk-in view straight away. Customers buying at checkout take pieces off these numbers.</p>
      {list.length ? (
        <ul className="grid gap-2">
          {list.map((p) => (
            <StockRow key={p.id} p={p} state={state} />
          ))}
        </ul>
      ) : (
        <Empty title="Nothing to show">No pieces match that filter.</Empty>
      )}
    </div>
  );
}
