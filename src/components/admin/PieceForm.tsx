'use client';

import { useMemo, useState } from 'react';
import { ProductArtFor } from '@/components/art/ProductArt';
import { Button } from '@/components/ui/Button';
import { SelectField, TextArea, TextField } from '@/components/ui/Field';
import { MetalSwatch, StoneDot } from '@/components/ui/Swatch';
import { allKinds, audienceMeta, categoryMeta, defaultSizeKind, kindCategory, kindLabel, metalMeta, occasionMeta, stoneMeta } from '@/data/meta';
import { shelfCapacity } from '@/data/model';
import type { Audience, CatalogState, Kind, Metal, Occasion, Product, Stone, Tag } from '@/data/types';
import { formatPrice } from '@/lib/format';
import { useUI } from '@/store';
import { upsertProduct } from '@/store/admin';
import { GalleryField, ImageField } from './ImageField';
import { Chips, FormError, panel } from './ui';

const TAGS: { value: Tag; label: string }[] = [
  { value: 'new', label: 'New (shows a NEW sticker)' },
  { value: 'bestseller', label: 'Bestseller' },
  { value: 'exclusive', label: 'Exclusive (only at Mehrora)' },
  { value: 'budget', label: 'Budget pick' },
];
const categories = Object.keys(categoryMeta) as (keyof typeof categoryMeta)[];
const audiences = Object.keys(audienceMeta) as Audience[];

interface Draft {
  name: string;
  kind: Kind;
  audience: Audience;
  roomId: string;
  shelfId: string | null;
  price: string;
  compareAt: string;
  stock: string;
  short: string;
  metals: Metal[];
  stones: Stone[];
  tags: Tag[];
  occasions: Occasion[];
  image?: string;
  gallery: string[];
  weight: string;
  material: string;
}

const num = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(/[, ]/g, '')));

function firstShelf(state: Pick<CatalogState, 'shelves' | 'products'>, roomId: string, selfId?: string) {
  return state.shelves.find((s) => s.roomId === roomId && state.products.filter((p) => p.shelfId === s.id && p.id !== selfId).length < shelfCapacity(s))?.id ?? null;
}

/** Add a piece, or change one. `product` empty = a new piece. */
export function PieceForm({ state, product, template, defaults, onDone }: { state: CatalogState; product?: Product; /** Start a new piece from this one: same photos and details, its own name and stock. */ template?: Product; defaults?: { roomId?: string; shelfId?: string | null }; onDone: () => void }) {
  const toast = useUI((s) => s.toast);
  const [d, setD] = useState<Draft>(() => {
    const base = product ?? template;
    if (base)
      return { name: product ? base.name : `${base.name} copy`, kind: base.kind, audience: base.audience, roomId: base.roomId, shelfId: product ? base.shelfId : firstShelf(state, base.roomId), price: String(base.price), compareAt: base.compareAt ? String(base.compareAt) : '', stock: String(base.stock), short: base.short, metals: base.metals, stones: base.stones, tags: base.tags, occasions: base.occasions, image: base.image, gallery: base.gallery ?? [], weight: base.weight, material: base.material };
    const roomId = defaults?.roomId ?? state.rooms.find((r) => r.id === kindCategory.pendant)?.id ?? state.rooms[0].id;
    return { name: '', kind: 'pendant', audience: 'women', gallery: [], roomId, shelfId: defaults?.shelfId !== undefined ? defaults.shelfId : firstShelf(state, roomId), price: '', compareAt: '', stock: '10', short: '', metals: ['yellow'], stones: ['none'], tags: ['new'], occasions: ['everyday'], weight: '18 g', material: 'Brass alloy, 1-gram gold plating' };
  });
  const [error, setError] = useState('');
  const [pickedRoom, setPickedRoom] = useState(!!defaults?.roomId || !!template);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  const shelves = useMemo(() => state.shelves.filter((s) => s.roomId === d.roomId), [state.shelves, d.roomId]);
  const preview: Product = useMemo(
    () => ({
      id: product?.id ?? 'new',
      slug: product?.slug ?? 'new',
      name: d.name || 'Name of the piece',
      category: kindCategory[d.kind],
      kind: d.kind,
      audience: d.audience,
      roomId: d.roomId,
      shelfId: d.shelfId,
      price: num(d.price) || 0,
      compareAt: num(d.compareAt) || undefined,
      metals: d.metals.length ? d.metals : ['yellow'],
      stones: d.stones.length ? d.stones : ['none'],
      weight: d.weight,
      material: d.material,
      occasions: d.occasions,
      tags: d.tags,
      rating: product?.rating ?? 0,
      reviews: product?.reviews ?? 0,
      short: d.short,
      story: [],
      stock: num(d.stock) || 0,
      createdAt: product?.createdAt ?? '',
      image: d.image,
    }),
    [d, product],
  );
  const pct = preview.compareAt && preview.compareAt > preview.price && preview.price > 0 ? Math.round((1 - preview.price / preview.compareAt) * 100) : 0;

  function changeRoom(roomId: string) {
    setPickedRoom(true);
    setD((x) => ({ ...x, roomId, shelfId: firstShelf(state, roomId, product?.id) }));
  }

  /** A new piece follows its type into the matching room until the admin picks a room themselves. */
  function changeKind(kind: Kind) {
    setD((x) => {
      const match = !product && !pickedRoom ? state.rooms.find((r) => r.id === kindCategory[kind])?.id : undefined;
      return match && match !== x.roomId ? { ...x, kind, roomId: match, shelfId: firstShelf(state, match) } : { ...x, kind };
    });
  }

  function save() {
    setError('');
    const price = num(d.price);
    const stock = num(d.stock);
    if (!Number.isFinite(price)) return setError('Enter the selling price as a number.');
    if (!Number.isFinite(stock) || stock < 0) return setError('Enter how many are in stock (0 or more).');
    const mrp = num(d.compareAt);
    if (d.compareAt.trim() && !Number.isFinite(mrp)) return setError('Enter the printed price (MRP) as a number, or leave it empty.');
    const out: Product = {
      ...(product ?? { id: '', slug: '', rating: 0, reviews: 0, story: [], createdAt: new Date().toISOString() }),
      name: d.name,
      kind: d.kind,
      category: kindCategory[d.kind],
      audience: d.audience,
      roomId: d.roomId,
      shelfId: d.shelfId,
      price,
      compareAt: Number.isFinite(mrp) ? mrp : undefined,
      metals: d.metals,
      stones: d.stones,
      weight: d.weight.trim() || '18 g',
      material: d.material.trim() || 'Brass alloy, 1-gram gold plating',
      occasions: d.occasions,
      tags: d.tags,
      short: d.short.trim(),
      story: product?.story?.length ? product.story : d.short.trim() ? [d.short.trim()] : [],
      sizeKind: defaultSizeKind(d.kind),
      stock,
      image: d.image,
      gallery: d.gallery.length ? d.gallery : undefined,
      sample: false,
    };
    const r = upsertProduct(out);
    if (!r.ok) return setError(r.error);
    toast(product ? `Saved ${out.name.trim()}.` : `Added ${out.name.trim()} to the shop.`);
    onDone();
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl">{product ? 'Change this piece' : 'Add a piece'}</h2>
        <button type="button" onClick={onDone} className="text-[0.9375rem] font-medium underline underline-offset-4">
          Back to the list
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_17rem]">
        <div className="space-y-5">
          <section className={panel}>
            <h3 className="font-display text-lg">Photo</h3>
            <p className="mb-3 text-[0.9375rem] text-dusk">This picture goes in the window on the shelf box and on the item card. Without one, the shop draws the piece for you.</p>
            <ImageField label="Photo of the piece" name={d.name || 'piece'} value={d.image} onChange={(v) => set('image', v)} fallback={<ProductArtFor product={preview} />} hint="Tall or square pictures on a plain background look best." />
            <div className="mt-5 border-t border-mist pt-4">
              <GalleryField value={d.gallery} name={d.name || 'piece'} onChange={(v) => set('gallery', v)} />
            </div>
          </section>

          <section className={`${panel} grid gap-4 sm:grid-cols-2`}>
            <TextField label="Name" value={d.name} onChange={(e) => set('name', e.target.value)} maxLength={60} placeholder="Kundan Peacock Choker" wrapperClassName="sm:col-span-2" autoFocus={!product} />
            <SelectField label="Type" value={d.kind} onChange={(e) => changeKind(e.target.value as Kind)}>
              {categories.map((c) => (
                <optgroup key={c} label={categoryMeta[c].name}>
                  {allKinds
                    .filter((k) => kindCategory[k] === c)
                    .map((k) => (
                      <option key={k} value={k}>
                        {kindLabel[k]}
                      </option>
                    ))}
                </optgroup>
              ))}
            </SelectField>
            <SelectField label="Who it is for" value={d.audience} onChange={(e) => set('audience', e.target.value as Audience)} hint="Decides which shop it appears in: Women, Men or both">
              {audiences.map((a) => (
                <option key={a} value={a}>
                  {audienceMeta[a].name}
                </option>
              ))}
            </SelectField>
            <TextField label="Weight" value={d.weight} onChange={(e) => set('weight', e.target.value)} maxLength={16} placeholder="18 g" />
            <TextField label="Selling price" inputMode="numeric" value={d.price} onChange={(e) => set('price', e.target.value)} placeholder="799" hint="In rupees" />
            <TextField label="Printed price (MRP), optional" inputMode="numeric" value={d.compareAt} onChange={(e) => set('compareAt', e.target.value)} placeholder="1499" hint={pct ? `Shows ${pct}% off` : 'Shown struck through when higher than the selling price'} />
            <TextField label="In stock" inputMode="numeric" value={d.stock} onChange={(e) => set('stock', e.target.value)} hint="Pieces on hand. 0 shows Sold out" />
            <TextField label="Material" value={d.material} onChange={(e) => set('material', e.target.value)} maxLength={60} />
            <TextArea label="One line about it" value={d.short} onChange={(e) => set('short', e.target.value)} maxLength={140} rows={2} wrapperClassName="sm:col-span-2" placeholder="A peacock-motif choker with kundan stones and a pearl drop." />
          </section>

          <section className={`${panel} grid gap-5`}>
            <Chips label="Finish" value={d.metals} onChange={(v) => set('metals', v)} options={(Object.keys(metalMeta) as Metal[]).map((m) => ({ value: m, label: (<><MetalSwatch metal={m} size={16} />{metalMeta[m].short}</>) }))} />
            <Chips label="Stones" value={d.stones} onChange={(v) => set('stones', v)} options={(Object.keys(stoneMeta) as Stone[]).map((s) => ({ value: s, label: (<><StoneDot stone={s} size={14} />{stoneMeta[s].name}</>) }))} />
            <Chips label="Tags" value={d.tags} onChange={(v) => set('tags', v)} options={TAGS} />
            <Chips label="Good for" value={d.occasions} onChange={(v) => set('occasions', v)} options={(Object.keys(occasionMeta) as Occasion[]).map((o) => ({ value: o, label: occasionMeta[o].name }))} />
          </section>

          <section className={`${panel} grid gap-4 sm:grid-cols-2`}>
            <div className="sm:col-span-2">
              <h3 className="font-display text-lg">Where it stands in the shop</h3>
              <p className="text-[0.9375rem] text-dusk">Pick a room and a shelf. Pieces in the stockroom are sold online but not shown in the walk-in shop.</p>
            </div>
            <SelectField label="Room" value={d.roomId} onChange={(e) => changeRoom(e.target.value)}>
              {state.rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </SelectField>
            <SelectField label="Shelf" value={d.shelfId ?? ''} onChange={(e) => set('shelfId', e.target.value || null)}>
              <option value="">Stockroom (not on display)</option>
              {shelves.map((s) => {
                const n = state.products.filter((p) => p.shelfId === s.id && p.id !== product?.id).length;
                const cap = shelfCapacity(s);
                return (
                  <option key={s.id} value={s.id} disabled={n >= cap}>
                    {s.name} ({n} of {cap}{n >= cap ? ', full' : ''})
                  </option>
                );
              })}
            </SelectField>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <p className="field-label">How it looks on the shelf</p>
          <div className="mt-1 rounded-2xl border border-mist bg-veil p-4">
            <div className="mx-auto w-44 rounded-xl border border-gold/60 bg-night p-2 shadow-lg">
              <div className="relative aspect-[5/6] overflow-hidden rounded-lg bg-white">
                {d.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={d.image} alt="" className="h-full w-full object-cover" />
                ) : (
                  <ProductArtFor product={preview} />
                )}
                {pct >= 8 ? <span className="absolute right-1.5 top-1.5 grid h-9 w-9 place-items-center rounded-full bg-gold text-[0.6875rem] font-bold leading-none text-night">{pct}%</span> : d.tags.includes('new') ? <span className="absolute right-1.5 top-1.5 rounded-full bg-gold px-1.5 py-0.5 text-[0.6875rem] font-bold text-night">NEW</span> : null}
              </div>
              <p className="font-display mt-2 truncate text-sm leading-tight text-gold-hi">{preview.name}</p>
              <p className="tnum text-sm font-semibold text-pearl">{preview.price ? formatPrice(preview.price) : 'Price'}</p>
            </div>
          </div>
          <p className="micro mt-2">The shop shows exactly this on the shelf, as a boxed piece with your photo in its window.</p>
        </aside>
      </div>

      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-3">
        <Button type="submit">{product ? 'Save changes' : 'Add to the shop'}</Button>
        <Button variant="tonal" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
