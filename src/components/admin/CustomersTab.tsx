'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { api } from '@/store/admin';
import { useUI } from '@/store';
import { Empty, FormError, Stat, panel } from './ui';

interface Sub {
  email: string;
  createdAt: string;
  source: string;
}

const day = (iso: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));

/** People who joined the newsletter (and got the welcome code). */
export function CustomersTab() {
  const toast = useUI((s) => s.toast);
  const [rows, setRows] = useState<Sub[] | null>(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    try {
      const d = await api<{ subscribers: Sub[] }>('/api/admin/subscribers');
      setRows(d.subscribers);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read the list.');
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (rows ?? []).filter((r) => !t || r.email.toLowerCase().includes(t));
  }, [rows, q]);
  const week = (rows ?? []).filter((r) => Date.now() - new Date(r.createdAt).getTime() < 7 * 86400000).length;

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(list.map((r) => r.email).join(', '));
      toast(`Copied ${list.length} email addresses.`);
    } catch {
      toast('Your browser blocked copying. Use the download instead.');
    }
  }

  if (error) return <FormError>{error}</FormError>;
  if (!rows) return <p className="text-dusk">Loading the list…</p>;
  if (!rows.length)
    return (
      <Empty title="No sign-ups yet">People who join the newsletter in the footer or at checkout appear here, and receive their welcome code.</Empty>
    );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Newsletter sign-ups" value={rows.length} />
        <Stat label="Joined this week" value={week} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:w-72">
          <label htmlFor="sub-q" className="sr-only">
            Search email addresses
          </label>
          <input id="sub-q" className="field !min-h-0 !py-2.5" type="search" placeholder="Search email addresses" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button size="sm" variant="tonal" onClick={copyAll}>
            Copy {q ? 'these' : 'all'} addresses
          </Button>
          <a className="btn btn-sm" href="/api/admin/subscribers?format=csv" download>
            Download as a spreadsheet
          </a>
        </div>
      </div>
      <div className={`${panel} !p-0`}>
        <ul className="divide-y divide-mist">
          {list.slice(0, 200).map((r) => (
            <li key={r.email} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 text-[0.9375rem] sm:px-5">
              <a href={`mailto:${r.email}`} className="min-w-0 truncate underline-offset-4 hover:underline">
                {r.email}
              </a>
              <span className="text-sm text-dusk">
                {day(r.createdAt)} from {r.source}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {list.length > 200 ? <p className="micro">Showing the newest 200. The download has everyone.</p> : null}
    </div>
  );
}
