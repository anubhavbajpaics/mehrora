'use client';

import * as Slider from '@radix-ui/react-slider';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { CheckField, SelectField } from '@/components/ui/Field';
import { IconArch, IconClose, IconFilter, IconPlus } from '@/components/ui/Icon';
import { MetalSwatch, StoneDot } from '@/components/ui/Swatch';
import { ProductCard } from '@/components/product/ProductCard';
import { audienceMeta, categoryMeta, kindLabel, metalMeta, occasionMeta, stoneMeta } from '@/data/meta';
import { discountPct, fitsAudience, priceRangeOf, searchProducts } from '@/data/model';
import type { Audience, Category, Kind, Metal, Occasion, Product, Stone, Tag } from '@/data/types';
import { useCatalog } from '@/store/catalog';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';

type Sort = 'featured' | 'newest' | 'bestselling' | 'discount' | 'price-asc' | 'price-desc';
const SORTS: { value: Sort; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'bestselling', label: 'Bestselling' },
  { value: 'discount', label: 'Biggest saving' },
  { value: 'price-asc', label: 'Price, low to high' },
  { value: 'price-desc', label: 'Price, high to low' },
];

const TAG_LABEL: Record<Tag, string> = { new: 'New arrivals', bestseller: 'Bestsellers', exclusive: 'Exclusive', budget: 'Budget picks' };

const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : []);
const STEP = 50;
type Bounds = { min: number; max: number };

function parsePrice(v: string | null, b: Bounds): [number, number] | null {
  if (!v) return null;
  const [lo, hi] = v.split('-').map(Number);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return null;
  return [Math.max(b.min, Math.min(lo, hi)), Math.min(b.max, Math.max(lo, hi))];
}

function sortProducts(items: Product[], sort: Sort, keepOrder: boolean): Product[] {
  const a = [...items];
  switch (sort) {
    case 'newest':
      return a.sort((x, y) => y.createdAt.localeCompare(x.createdAt));
    case 'bestselling':
      return a.sort((x, y) => Number(y.tags.includes('bestseller')) - Number(x.tags.includes('bestseller')) || y.reviews - x.reviews);
    case 'discount':
      return a.sort((x, y) => discountPct(y) - discountPct(x));
    case 'price-asc':
      return a.sort((x, y) => x.price - y.price);
    case 'price-desc':
      return a.sort((x, y) => y.price - x.price);
    default:
      return keepOrder ? a : a;
  }
}

/** Disclosure group used in the filter panel. */
function Group({ title, children, open = true }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group border-b border-line py-1">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
        {title}
        <IconPlus size={18} className="transition-transform duration-300 group-open:rotate-45" />
      </summary>
      <div className="pb-5 pt-1">{children}</div>
    </details>
  );
}

export function ShopClient({ category }: { category?: Category }) {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [sheet, setSheet] = useState(false);
  const { products, rooms } = useCatalog();
  const BOUNDS = useMemo<Bounds>(() => {
    const r = priceRangeOf(products);
    return { min: Math.floor(r.min / 100) * 100, max: Math.ceil(r.max / 500) * 500 };
  }, [products]);

  const f = useMemo(
    () => ({
      style: list(sp.get('style')) as Kind[],
      stone: list(sp.get('stone')) as Stone[],
      metal: list(sp.get('metal')) as Metal[],
      occasion: list(sp.get('occasion')) as Occasion[],
      room: list(sp.get('room')),
      who: (['women', 'men'].includes(sp.get('for') ?? '') ? sp.get('for') : null) as 'women' | 'men' | null,
      tag: (['new', 'bestseller', 'exclusive', 'budget'].includes(sp.get('tag') ?? '') ? sp.get('tag') : null) as Tag | null,
      under: Number(sp.get('under')) > 0 ? Math.round(Number(sp.get('under'))) : 0,
      stock: sp.get('stock') === '1',
      price: parsePrice(sp.get('price'), BOUNDS),
      q: (sp.get('q') ?? '').trim(),
      sort: (SORTS.some((s) => s.value === sp.get('sort')) ? sp.get('sort') : 'featured') as Sort,
    }),
    [sp, BOUNDS],
  );

  const setParam = useCallback(
    (key: string, value: string[] | string | null) => {
      const next = new URLSearchParams(sp.toString());
      const v = Array.isArray(value) ? value.join(',') : value;
      if (!v) next.delete(key);
      else next.set(key, v);
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [sp, pathname, router],
  );
  const toggle = (key: 'style' | 'stone' | 'metal' | 'occasion' | 'room', value: string) => {
    const cur = f[key] as string[];
    setParam(key, cur.includes(value) ? cur.filter((x) => x !== value) : [...cur, value]);
  };
  const clearAll = () => router.replace(pathname, { scroll: false });

  /* What can be chosen, given the category */
  const base = useMemo(() => (category ? products.filter((p) => p.category === category) : products), [category, products]);
  const opts = useMemo(() => {
    const uniq = <T,>(xs: T[]) => Array.from(new Set(xs));
    return {
      style: uniq(base.map((p) => p.kind)),
      stone: uniq(base.flatMap((p) => p.stones)),
      metal: uniq(base.flatMap((p) => p.metals)),
      occasion: uniq(base.flatMap((p) => p.occasions)),
      room: uniq(base.map((p) => p.roomId)).filter((id) => rooms.some((r) => r.id === id)),
    };
  }, [base, rooms]);

  const items = useMemo(() => {
    let l = f.q ? searchProducts({ products, rooms }, f.q, 100) : [...products];
    if (category) l = l.filter((p) => p.category === category);
    if (f.style.length) l = l.filter((p) => f.style.includes(p.kind));
    if (f.stone.length) l = l.filter((p) => p.stones.some((s) => f.stone.includes(s)));
    if (f.metal.length) l = l.filter((p) => p.metals.some((m) => f.metal.includes(m)));
    if (f.occasion.length) l = l.filter((p) => p.occasions.some((o) => f.occasion.includes(o)));
    if (f.room.length) l = l.filter((p) => f.room.includes(p.roomId));
    if (f.who) l = l.filter((p) => fitsAudience(p, f.who!));
    if (f.tag) l = l.filter((p) => p.tags.includes(f.tag!));
    if (f.under) l = l.filter((p) => p.price <= f.under);
    if (f.stock) l = l.filter((p) => p.stock > 0);
    if (f.price) l = l.filter((p) => p.price >= f.price![0] && p.price <= f.price![1]);
    return sortProducts(l, f.sort, Boolean(f.q));
  }, [f, category, products, rooms]);

  /* price slider keeps a draft while dragging */
  const [draft, setDraft] = useState<[number, number]>(f.price ?? [BOUNDS.min, BOUNDS.max]);
  useEffect(() => setDraft(f.price ?? [BOUNDS.min, BOUNDS.max]), [f.price, BOUNDS]);

  /* active filter chips */
  const chips: { key: string; label: string; remove: () => void }[] = [
    ...f.style.map((v) => ({ key: `style-${v}`, label: kindLabel[v] ?? v, remove: () => toggle('style', v) })),
    ...f.stone.map((v) => ({ key: `stone-${v}`, label: stoneMeta[v]?.name ?? v, remove: () => toggle('stone', v) })),
    ...f.metal.map((v) => ({ key: `metal-${v}`, label: metalMeta[v]?.name ?? v, remove: () => toggle('metal', v) })),
    ...f.occasion.map((v) => ({ key: `occ-${v}`, label: occasionMeta[v]?.name ?? v, remove: () => toggle('occasion', v) })),
    ...f.room.map((v) => ({ key: `room-${v}`, label: rooms.find((r) => r.id === v)?.name ?? v, remove: () => toggle('room', v) })),
    ...(f.tag ? [{ key: 'tag', label: TAG_LABEL[f.tag], remove: () => setParam('tag', null) }] : []),
    ...(f.under ? [{ key: 'under', label: `Under ${formatPrice(f.under)}`, remove: () => setParam('under', null) }] : []),
    ...(f.stock ? [{ key: 'stock', label: 'In stock', remove: () => setParam('stock', null) }] : []),
    ...(f.price ? [{ key: 'price', label: `${formatPrice(f.price[0])} to ${formatPrice(f.price[1])}`, remove: () => setParam('price', null) }] : []),
  ];

  const panel = (
    <div>
      {opts.room.length > 1 ? (
        <Group title="Room">
          <div className="space-y-1">
            {opts.room.map((r) => (
              <CheckField key={r} label={rooms.find((x) => x.id === r)?.name ?? r} checked={f.room.includes(r)} onChange={() => toggle('room', r)} className="min-h-9 items-center" />
            ))}
          </div>
        </Group>
      ) : null}
      {opts.style.length > 1 ? (
        <Group title="Style">
          <div className="space-y-1">
            {opts.style.map((k) => (
              <CheckField key={k} label={kindLabel[k]} checked={f.style.includes(k)} onChange={() => toggle('style', k)} className="min-h-9 items-center" />
            ))}
          </div>
        </Group>
      ) : null}
      <Group title="Stone">
        <div className="flex flex-wrap gap-2">
          {opts.stone.map((s) => (
            <button key={s} type="button" className="chip" aria-pressed={f.stone.includes(s)} onClick={() => toggle('stone', s)}>
              <StoneDot stone={s} size={13} />
              {stoneMeta[s].name}
            </button>
          ))}
        </div>
      </Group>
      <Group title="Finish">
        <div className="flex flex-wrap gap-2">
          {opts.metal.map((m) => (
            <button key={m} type="button" className="chip" aria-pressed={f.metal.includes(m)} onClick={() => toggle('metal', m)}>
              <MetalSwatch metal={m} size={13} />
              {metalMeta[m].name}
            </button>
          ))}
        </div>
      </Group>
      <Group title="Price">
        <Slider.Root
          className="relative mt-2 flex h-6 w-full touch-none select-none items-center"
          min={BOUNDS.min}
          max={BOUNDS.max}
          step={STEP}
          minStepsBetweenThumbs={1}
          value={draft}
          onValueChange={(v) => setDraft([v[0], v[1]])}
          onValueCommit={(v) => setParam('price', v[0] <= BOUNDS.min && v[1] >= BOUNDS.max ? null : `${v[0]}-${v[1]}`)}
        >
          <Slider.Track className="relative h-px grow bg-[var(--line-strong)]">
            <Slider.Range className="absolute h-[3px] -translate-y-px rounded-full bg-gold-deep" />
          </Slider.Track>
          <Slider.Thumb aria-label="Minimum price" className="block h-5 w-5 cursor-grab rounded-full border-2 border-night bg-pearl shadow transition-transform hover:scale-110 active:cursor-grabbing" />
          <Slider.Thumb aria-label="Maximum price" className="block h-5 w-5 cursor-grab rounded-full border-2 border-night bg-pearl shadow transition-transform hover:scale-110 active:cursor-grabbing" />
        </Slider.Root>
        <p className="tnum mt-3 flex justify-between text-[0.875rem]">
          <span>{formatPrice(draft[0])}</span>
          <span>{formatPrice(draft[1])}</span>
        </p>
      </Group>
      <Group title="Occasion" open={false}>
        <div className="space-y-1">
          {opts.occasion.map((o) => (
            <CheckField key={o} label={occasionMeta[o].name} checked={f.occasion.includes(o)} onChange={() => toggle('occasion', o)} className="min-h-9 items-center" />
          ))}
        </div>
      </Group>
      <Group title="Availability" open={false}>
        <CheckField label="In stock only" checked={f.stock} onChange={() => setParam('stock', f.stock ? null : '1')} className="min-h-9 items-center" />
      </Group>
    </div>
  );

  const who = f.who ? audienceMeta[f.who as Audience].name : '';
  const title = f.q
    ? `Results for “${f.q}”`
    : category
      ? `${who ? `${who} ` : ''}${categoryMeta[category].name}`
      : f.tag
        ? TAG_LABEL[f.tag]
        : f.under
          ? `Under ${formatPrice(f.under)}`
          : f.sort === 'newest'
            ? 'New arrivals'
            : f.sort === 'bestselling'
              ? 'Popular this week'
              : f.sort === 'discount'
                ? 'On offer'
                : f.occasion.includes('gifting')
                  ? 'Gifts'
                  : f.who
                    ? `Jewellery for ${f.who}`
                    : 'All jewellery';
  const lead = f.q
    ? `${items.length} ${items.length === 1 ? 'piece matches' : 'pieces match'} your search.`
    : category
      ? categoryMeta[category].line
      : f.tag === 'exclusive'
        ? 'Limited pieces from the Exclusive Vault. When they are gone, they are gone.'
        : 'Ready to ship across India. Every piece is also on a shelf in the walk-in shop.';
  const tabs: { label: string; href: string; on: boolean }[] = [
    { label: 'All', href: '/shop', on: !category && !f.tag },
    ...(Object.keys(categoryMeta) as Category[]).map((c) => ({ label: categoryMeta[c].name, href: `/shop/${c}`, on: category === c })),
    { label: 'Exclusive', href: '/shop?tag=exclusive', on: f.tag === 'exclusive' },
  ];

  return (
    <div className="container-x pb-24 pt-8 md:pt-12">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Shop', href: category ? '/shop' : undefined }, ...(category ? [{ label: categoryMeta[category].name }] : [])]} />
      <div className="mt-6 flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
        <div>
          <h1 className="display-l">{title}</h1>
          <p className="lead mt-4 max-w-[52ch]">{lead}</p>
          <Button href="/walk" variant="gold" size="sm" className="mt-6">
            <IconArch size={18} />
            Go to shop
          </Button>
        </div>
        {!f.q ? (
          <nav aria-label="Categories" className="max-w-full">
            <ul className="flex flex-wrap gap-2">
              {tabs.map((t) => (
                <li key={t.href}>
                  <Link href={t.href} className="chip" data-active={t.on} aria-current={t.on ? 'page' : undefined}>
                    {t.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>

      <div className="mt-10 grid gap-x-12 lg:grid-cols-[15.5rem_minmax(0,1fr)] xl:gap-x-16">
        {/* Filters: sidebar on desktop */}
        <aside className="hidden lg:block" aria-label="Filters">
          <div className="sticky top-[calc(var(--header-h)+1.5rem)] max-h-[calc(100svh-var(--header-h)-3rem)] overflow-y-auto pr-3 no-scrollbar">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <p className="font-medium">Filters</p>
              {chips.length ? (
                <button type="button" className="link-u text-[0.875rem]" onClick={clearAll}>
                  Clear all
                </button>
              ) : null}
            </div>
            {panel}
          </div>
        </aside>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="tonal" size="sm" className="lg:hidden" onClick={() => setSheet(true)}>
                <IconFilter size={16} />
                Filters{chips.length ? ` (${chips.length})` : ''}
              </Button>
              <div className="flex gap-1.5" role="group" aria-label="Shop for">
                {([[null, 'Everyone'], ['women', 'Women'], ['men', 'Men']] as const).map(([v, label]) => (
                  <button key={label} type="button" className="chip !min-h-9 !px-3.5 text-[0.8125rem]" aria-pressed={f.who === v} onClick={() => setParam('for', v)}>
                    {label}
                  </button>
                ))}
              </div>
              <p className="tnum micro" aria-live="polite">
                {items.length} {items.length === 1 ? 'piece' : 'pieces'}
              </p>
            </div>
            <SelectField
              label="Sort by"
              hideLabel
              value={f.sort}
              onChange={(e) => setParam('sort', e.target.value === 'featured' ? null : e.target.value)}
              wrapperClassName="w-[13.5rem]"
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </SelectField>
          </div>

          {chips.length ? (
            <ul className="flex flex-wrap gap-2 pt-4">
              {chips.map((c) => (
                <li key={c.key}>
                  <button type="button" className="chip" onClick={c.remove} aria-label={`Remove filter: ${c.label}`}>
                    {c.label}
                    <IconClose size={14} />
                  </button>
                </li>
              ))}
              <li>
                <button type="button" className="link-u px-2 py-2 text-[0.875rem]" onClick={clearAll}>
                  Clear all
                </button>
              </li>
            </ul>
          ) : null}

          {items.length ? (
            <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-11 md:grid-cols-3 md:gap-x-6 2xl:grid-cols-4">
              {items.map((p, i) => (
                <li key={`${p.id}-${f.metal[0] ?? ''}-${f.stone[0] ?? ''}`}>
                  <ProductCard product={p} priority={i < 4} stone={f.stone[0]} metal={f.metal[0]} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="max-w-xl py-20">
              <h2 className="display-m">Nothing matches yet</h2>
              <p className="lead mt-4">Try removing a filter or widening the price range, or walk through the shop and see what is on the shelves.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button onClick={clearAll}>Clear all filters</Button>
                <Button href="/walk" variant="tonal">
                  Walk the shop
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Filters: sheet on phones and tablets */}
      <Drawer open={sheet} onOpenChange={setSheet} side="bottom" title="Filters">
        <div className="min-h-0 flex-1 overflow-y-auto px-6 md:px-8">{panel}</div>
        <div className="flex shrink-0 gap-3 border-t border-line px-6 py-4 md:px-8">
          <Button variant="tonal" onClick={clearAll} disabled={!chips.length}>
            Clear all
          </Button>
          <Button block onClick={() => setSheet(false)}>
            Show {items.length} {items.length === 1 ? 'piece' : 'pieces'}
          </Button>
        </div>
      </Drawer>
    </div>
  );
}
