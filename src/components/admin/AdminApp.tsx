'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { IconArrowUpRight, IconLock } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';
import { site } from '@/config/site';
import { useCatalog } from '@/store/catalog';
import { api, checkSession, loadAdmin, login, logout, useSync } from '@/store/admin';
import { BackupTab } from './BackupTab';
import { CustomersTab } from './CustomersTab';
import { OrdersTab } from './OrdersTab';
import { OverviewTab, type Stats } from './OverviewTab';
import { PiecesTab } from './PiecesTab';
import { PromosTab } from './PromosTab';
import { RoomsTab } from './RoomsTab';
import { SettingsTab } from './SettingsTab';
import { StockTab } from './StockTab';
import { Note, panel } from './ui';

export type Tab = 'overview' | 'pieces' | 'stock' | 'rooms' | 'posters' | 'orders' | 'customers' | 'settings' | 'data';
const TABS: Tab[] = ['overview', 'pieces', 'stock', 'rooms', 'posters', 'orders', 'customers', 'settings', 'data'];

function SignIn({ message }: { message?: string | null }) {
  const sync = useSync();
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!pw) return setError('Enter the admin password.');
    setBusy(true);
    setError('');
    const r = await login(pw);
    if (!r.ok) {
      setError(r.error);
      setBusy(false);
      return;
    }
    await loadAdmin();
    setBusy(false);
  }

  return (
    <section className="container-x section-y">
      <form onSubmit={submit} className={cn(panel, 'mx-auto max-w-md space-y-4 !p-6')}>
        <span className="grid h-12 w-12 place-items-center rounded-full bg-night text-gold-hi">
          <IconLock size={20} />
        </span>
        <div>
          <h1 className="font-display text-3xl">{site.name} admin</h1>
          <p className="mt-1 text-[0.9375rem] text-dusk">Sign in to add pieces, manage stock and orders, and change how the shop looks and sells.</p>
        </div>
        {message ? <Note tone="warn">{message}</Note> : null}
        {!sync.configured ? (
          <Note tone="warn" title="Sign-in is not set up yet">
            In Vercel, open the project's Settings, then Environment Variables, add <code>ADMIN_PASSWORD</code> with the password you want, and redeploy.
          </Note>
        ) : (
          <>
            <TextField label="Admin password" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus autoComplete="current-password" error={error} hint={sync.defaultPassword ? 'Local test password: mehrora' : undefined} />
            <Button type="submit" block disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </>
        )}
        {sync.defaultPassword ? <p className="micro">This copy is using the built-in test password. On Vercel the password comes from <code>ADMIN_PASSWORD</code>.</p> : null}
      </form>
    </section>
  );
}

function SyncPill() {
  const { pending, error } = useSync();
  if (error)
    return (
      <span className="inline-flex max-w-full items-center gap-2 rounded-full bg-[#fdf0f3] px-3 py-1 text-sm font-medium text-ruby" role="alert">
        <span className="h-2 w-2 shrink-0 rounded-full bg-ruby" />
        <span className="truncate">Not saved: {error}</span>
      </span>
    );
  if (pending)
    return (
      <span className="inline-flex items-center gap-2 rounded-full bg-veil px-3 py-1 text-sm font-medium text-dusk" role="status">
        <span className="h-2 w-2 animate-pulse rounded-full bg-gold" />
        Saving {pending > 1 ? `${pending} changes` : ''}…
      </span>
    );
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-[#eef8f3] px-3 py-1 text-sm font-medium text-[#175a3e]" role="status">
      <span className="h-2 w-2 rounded-full bg-[#2a9d6a]" />
      All changes saved
    </span>
  );
}

export function AdminApp() {
  const sync = useSync();
  const state = useCatalog();
  const [tab, setTab] = useState<Tab>('overview');
  const [stats, setStats] = useState<Stats | null>(null);
  const [statsFailed, setStatsFailed] = useState(false);
  const [loadError, setLoadError] = useState('');

  const refreshStats = useCallback(async () => {
    try {
      const d = await api<{ stats: Stats }>('/api/admin/stats');
      setStats(d.stats);
      setStatsFailed(false);
    } catch {
      setStatsFailed(true);
    }
  }, []);

  const open = useCallback(async () => {
    setLoadError('');
    const r = await loadAdmin();
    if (!r.ok) setLoadError(r.error);
  }, []);

  useEffect(() => {
    const h = window.location.hash.slice(1) as Tab;
    if (TABS.includes(h)) setTab(h);
    void checkSession().then((d) => {
      if (d?.authed) void open();
    });
  }, [open]);

  // Read the numbers as soon as the shop is open (also right after signing in), then every minute.
  const live = sync.authed === true && sync.loaded;
  useEffect(() => {
    if (!live) return;
    void refreshStats();
    const t = window.setInterval(() => void refreshStats(), 60_000);
    return () => window.clearInterval(t);
  }, [live, refreshStats]);

  const go = (t: Tab) => {
    setTab(t);
    try {
      window.history.replaceState(null, '', `#${t}`);
    } catch {
      /* ignore */
    }
  };

  if (sync.authed === null) return <div className="container-x section-y min-h-[50vh]" aria-busy="true" />;
  if (!sync.authed) return <SignIn message={sync.error ? `You were signed out. ${sync.error}` : undefined} />;
  if (!sync.loaded)
    return (
      <section className="container-x section-y min-h-[50vh]">
        {loadError ? (
          <div className="mx-auto max-w-lg space-y-4">
            <Note tone="warn" title="The shop could not be opened">
              <p>{loadError}</p>
            </Note>
            <Button onClick={() => void open()}>Try again</Button>
          </div>
        ) : (
          <p className="text-center text-dusk" role="status">
            Opening the shop…
          </p>
        )}
      </section>
    );

  const lowStock = state.products.filter((p) => p.stock <= 3).length;
  const tabs: { id: Tab; label: string; badge?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'pieces', label: 'Pieces' },
    { id: 'stock', label: 'Stock', badge: lowStock },
    { id: 'rooms', label: 'Rooms and shelves' },
    { id: 'posters', label: 'Posters and mirrors' },
    { id: 'orders', label: 'Orders', badge: stats?.newOrders },
    { id: 'customers', label: 'Customers' },
    { id: 'settings', label: 'Settings' },
    { id: 'data', label: 'Import and backup' },
  ];

  return (
    <section className="container-x section-y">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="font-display text-4xl leading-none sm:text-5xl">Shop admin</h1>
          <p className="mt-2 text-[0.9375rem] text-dusk">
            {state.products.length} pieces in {state.rooms.length} rooms. Changes show in the shop within a minute.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium">
          <SyncPill />
          <Link href="/walk" target="_blank" className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-gold-deep">
            Walk the shop <IconArrowUpRight size={14} />
          </Link>
          <Link href="/shop" target="_blank" className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-gold-deep">
            Browse the shop <IconArrowUpRight size={14} />
          </Link>
          <button type="button" className="underline underline-offset-4 hover:text-ruby" onClick={() => void logout()}>
            Sign out
          </button>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {sync.database === 'none' ? (
          <Note tone="warn" title="No database is connected">
            <p>You can look around, but nothing can be saved yet. In Vercel open the project's Storage tab, add a Neon Postgres database, then redeploy. Until then the shop shows its sample pieces.</p>
          </Note>
        ) : sync.database === 'local' ? (
          <Note title="Using the local test database">
            <p>Your changes are saved on this computer. On Vercel the shop uses Neon Postgres, set up once from the Storage tab.</p>
          </Note>
        ) : null}
      </div>

      <div role="tablist" aria-label="Admin sections" className="-mx-1 mt-6 flex gap-1 overflow-x-auto border-b border-mist px-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => go(t.id)}
            className={cn('-mb-px shrink-0 border-b-2 px-3 py-3 text-[0.9375rem] font-medium transition-colors', tab === t.id ? 'border-gold-deep text-night' : 'border-transparent text-dusk hover:text-night')}
          >
            {t.label}
            {t.badge ? <span className="tnum ml-1.5 rounded-full bg-night px-1.5 py-0.5 text-xs text-gold-hi">{t.badge}</span> : null}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-6">
        {tab === 'overview' ? <OverviewTab state={state} stats={stats} failed={statsFailed} go={go} refresh={refreshStats} /> : null}
        {tab === 'pieces' ? <PiecesTab state={state} /> : null}
        {tab === 'stock' ? <StockTab state={state} /> : null}
        {tab === 'rooms' ? <RoomsTab state={state} /> : null}
        {tab === 'posters' ? <PromosTab state={state} /> : null}
        {tab === 'orders' ? <OrdersTab onChange={refreshStats} /> : null}
        {tab === 'customers' ? <CustomersTab /> : null}
        {tab === 'settings' ? <SettingsTab /> : null}
        {tab === 'data' ? <BackupTab state={state} go={go} /> : null}
      </div>
    </section>
  );
}
