'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ProductArtFor } from '@/components/art/ProductArt';
import { Drawer } from '@/components/ui/Drawer';
import { IconArrowRight, IconClose, IconSearch } from '@/components/ui/Icon';
import { Price } from '@/components/ui/Price';
import { whatsappLink } from '@/lib/order';
import { metalMeta, stoneMeta } from '@/data/meta';
import { bestsellers, materialLine, priceFor, searchProducts } from '@/data/model';
import type { Product } from '@/data/types';
import { useUI } from '@/store';
import { useCatalog, useSettings } from '@/store/catalog';

const POPULAR = ['Chains for men', 'Pearl necklace', 'Gold earrings', 'Watch', 'Scarlet', 'Gifts'];
const RECENT_KEY = 'mehrora-recent-searches-v1';

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 5) : [];
  } catch {
    return [];
  }
}
function writeRecent(list: string[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 5)));
  } catch {
    /* private mode: recent searches simply are not kept */
  }
}

/** If the search names a stone or metal this piece comes in ("ruby", "rose gold"), show that version. */
function optionsFor(p: Product, term: string) {
  const t = term.toLowerCase();
  const stone = p.stones.find((s) => s !== 'none' && t.includes(stoneMeta[s].name.toLowerCase()));
  const metal = p.metals.find((m) => t.includes(metalMeta[m].name.toLowerCase()));
  return { stone, metal };
}

function ResultRow({ p, term = '', onGo }: { p: Product; term?: string; onGo: () => void }) {
  const { stone, metal } = optionsFor(p, term);
  const q = new URLSearchParams();
  if (metal && metal !== p.metals[0]) q.set('metal', metal);
  if (stone && stone !== p.stones[0]) q.set('stone', stone);
  const href = `/product/${p.slug}${q.size ? `?${q}` : ''}`;
  return (
    <Link href={href} onClick={onGo} data-result className="group flex items-center gap-4 py-3">
      <span className={`cut pool relative block aspect-[4/5] w-14 shrink-0 overflow-hidden [--cut:6px] md:w-16 ${stoneMeta[stone ?? p.stones[0]].pool}`}>
        <ProductArtFor product={p} metal={metal} stone={stone} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[1.2rem] leading-tight decoration-1 underline-offset-4 group-hover:underline">{p.name}</span>
        <span className="mt-0.5 block truncate text-[0.8125rem] text-muted">{materialLine(p, metal, stone)}</span>
      </span>
      <Price value={priceFor(p, metal ?? p.metals[0], stone ?? p.stones[0])} />
    </Link>
  );
}

export function SearchOverlay() {
  const open = useUI((s) => s.searchOpen);
  const setOpen = useUI((s) => s.setSearchOpen);
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const bodyRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) setRecent(readRecent());
    else setQ('');
  }, [open]);

  useEffect(() => {
    useUI.getState().setSearchOpen(false);
  }, [pathname]);

  const term = q.trim();
  const catalog = useCatalog();
  const settings = useSettings();
  const results = useMemo(() => (term.length >= 2 ? searchProducts(catalog, term, 60) : []), [term, catalog]);
  const popular = useMemo(() => bestsellers(catalog.products).slice(0, 4), [catalog.products]);

  function remember(t: string) {
    const next = [t, ...readRecent().filter((x) => x.toLowerCase() !== t.toLowerCase())];
    writeRecent(next);
  }
  function go(t = term) {
    if (!t) return;
    remember(t);
    setOpen(false);
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!term) return;
    go();
    router.push(`/shop?q=${encodeURIComponent(term)}`);
  }
  function clearRecent() {
    writeRecent([]);
    setRecent([]);
  }
  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = [...(bodyRef.current?.querySelectorAll<HTMLElement>('[data-result]') ?? [])];
    if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') items[Math.min(i + 1, items.length - 1)].focus();
    else if (i <= 0) inputRef.current?.focus();
    else items[i - 1].focus();
  }

  return (
    <Drawer open={open} onOpenChange={setOpen} side="top" hideHeader title="Search" description="Search by name, stone, style or occasion." className="max-h-[min(100svh,46rem)] border-b border-line">
      <div className="container-x flex min-h-0 flex-1 flex-col pb-6 pt-4 md:pt-7" onKeyDown={onKeyDown}>
        <form role="search" onSubmit={submit} className="flex items-center gap-3 border-b-2 border-night">
          <IconSearch size={26} className="shrink-0" />
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search rings, diamonds, gifts"
            aria-label="Search the shop"
            className="min-w-0 flex-1 bg-transparent py-3 font-display text-[1.6rem] tracking-tight outline-none placeholder:text-dusk/55 md:text-[2.4rem] [&::-webkit-search-cancel-button]:hidden"
          />
          {q ? (
            <button type="button" onClick={() => { setQ(''); inputRef.current?.focus(); }} className="grid h-10 w-10 shrink-0 place-items-center text-muted hover:text-fg" aria-label="Clear search">
              <IconClose size={20} />
            </button>
          ) : null}
          <button type="button" onClick={() => setOpen(false)} className="link-quiet shrink-0 px-1 py-2 text-[0.9375rem] font-medium">
            Close
          </button>
        </form>

        <div ref={bodyRef} className="mt-6 min-h-0 flex-1 overflow-y-auto pb-2">
          {term.length < 2 ? (
            <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
              <div className="space-y-9">
                {recent.length ? (
                  <section>
                    <div className="flex items-baseline justify-between gap-4">
                      <h2 className="font-display text-[1.25rem]">Recent searches</h2>
                      <button type="button" onClick={clearRecent} className="link-quiet text-[0.8125rem] text-muted">
                        Clear
                      </button>
                    </div>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {recent.map((t) => (
                        <li key={t}>
                          <button type="button" className="chip" onClick={() => setQ(t)}>
                            {t}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
                <section>
                  <h2 className="font-display text-[1.25rem]">Popular searches</h2>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {POPULAR.map((t) => (
                      <li key={t}>
                        <button type="button" className="chip" onClick={() => setQ(t)}>
                          {t}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
                <section>
                  <h2 className="font-display text-[1.25rem]">Rooms in the shop</h2>
                  <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
                    {catalog.rooms.map((r) => (
                      <li key={r.id}>
                        <Link href={`/walk?room=${r.id}`} onClick={() => setOpen(false)} className="link-u inline-block py-1.5">
                          {r.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
              <section>
                <h2 className="font-display text-[1.25rem]">What people are buying</h2>
                <ul className="mt-2 divide-y divide-line">
                  {popular.map((p) => (
                    <li key={p.id}>
                      <ResultRow p={p} onGo={() => setOpen(false)} />
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          ) : results.length ? (
            <section aria-label="Search results">
              <p className="micro" aria-live="polite">
                {results.length} {results.length === 1 ? 'piece matches' : 'pieces match'} “{term}”
              </p>
              <ul className="mt-2 grid md:grid-cols-2 md:gap-x-12">
                {results.slice(0, 6).map((p) => (
                  <li key={p.id} className="border-b border-line">
                    <ResultRow p={p} term={term} onGo={() => go()} />
                  </li>
                ))}
              </ul>
              <Link href={`/shop?q=${encodeURIComponent(term)}`} onClick={() => go()} data-result className="link-u group mt-6 inline-flex items-center gap-2 font-medium">
                See all {results.length} {results.length === 1 ? 'result' : 'results'}
                <IconArrowRight size={18} className="transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </section>
          ) : (
            <section className="max-w-xl py-4" aria-live="polite">
              <h2 className="display-m text-[2rem]">Nothing matches “{term}”</h2>
              <p className="mt-3 text-muted">Check the spelling, or search by what it is made of or when you would wear it, such as “ruby”, “pearl” or “wedding”.</p>
              <ul className="mt-6 flex flex-wrap gap-2">
                {POPULAR.slice(0, 4).map((t) => (
                  <li key={t}>
                    <button type="button" className="chip" onClick={() => setQ(t)}>
                      {t}
                    </button>
                  </li>
                ))}
              </ul>
              {settings.whatsapp ? (
                <p className="mt-8 text-[0.9375rem]">
                  Looking for something specific?{' '}
                  <a href={whatsappLink(settings.whatsapp, `Hello, I am looking for: ${term}`)} target="_blank" rel="noopener noreferrer" className="link-u font-medium">
                    Ask us on WhatsApp
                  </a>
                  .
                </p>
              ) : null}
            </section>
          )}
        </div>
      </div>
    </Drawer>
  );
}
