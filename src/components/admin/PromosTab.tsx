'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ChoiceGroup, SelectField, TextField } from '@/components/ui/Field';
import { IconChevronDown, IconChevronUp, IconPlus } from '@/components/ui/Icon';
import { categoryMeta, roomThemes } from '@/data/meta';
import { collectionMeta, describeLink } from '@/data/model';
import type { CatalogState, Category, CollectionId, Promo, PromoLink, PromoStyle, PromoTheme, RoomTheme } from '@/data/types';
import { cn } from '@/lib/cn';
import { useUI } from '@/store';
import { deletePromo, movePromo, upsertPromo } from '@/store/admin';
import { buildLayout, promoSpots } from '@/components/walk/layout';
import { ImageField } from './ImageField';
import { ConfirmButton, Empty, FormError, IconBtn, Switch, panel } from './ui';

const THEMES: PromoTheme[] = ['night', ...(Object.keys(roomThemes) as RoomTheme[])];
const themeName = (t: PromoTheme) => (t === 'night' ? 'Night' : roomThemes[t].name);
const dotOf = (t: PromoTheme) => (t === 'night' ? '#1A1646' : roomThemes[t].accent);
const faceOf = (t: PromoTheme) => (t === 'night' ? 'linear-gradient(150deg, #2c2670, #1A1646 90%)' : `linear-gradient(150deg, ${roomThemes[t].accent}, #1A1646 170%)`);
const STYLES: { value: PromoStyle; label: string }[] = [
  { value: 'poster', label: 'Poster' },
  { value: 'banner', label: 'Banner' },
  { value: 'mirror', label: 'Mirror' },
];
const STYLE_NAME: Record<PromoStyle, string> = { poster: 'Poster', banner: 'Banner', mirror: 'Mirror' };
const LINKS: { value: PromoLink['kind']; label: string }[] = [
  { value: 'collection', label: 'A ready-made group of pieces' },
  { value: 'category', label: 'A type of jewellery' },
  { value: 'product', label: 'One piece' },
  { value: 'room', label: 'Walk to a room' },
  { value: 'meera', label: 'Chat with Meera' },
  { value: 'none', label: 'Nothing, it is just decoration' },
];

function placeName(where: string, state: Pick<CatalogState, 'rooms'>) {
  if (where === 'lobby') return 'Entrance lobby';
  if (where === 'hall') return 'Main hall';
  if (where === 'end') return 'End of the hall';
  return state.rooms.find((r) => r.id === where)?.name ?? 'A room that was removed';
}

/** What the poster will look like, roughly. The shop prints the same words and colour on the wall. */
function Preview({ promo, small }: { promo: Pick<Promo, 'style' | 'title' | 'sub' | 'theme' | 'image'>; small?: boolean }) {
  if (promo.style === 'mirror')
    return (
      <div className={cn('cut-2 shrink-0 [--cut:8px]', small ? 'h-[3.25rem] w-10' : 'aspect-[3/4] w-36')} style={{ background: 'linear-gradient(135deg, #f6f8fc, #aab2c6 52%, #e8ecf5)' }} aria-hidden="true" />
    );
  const wide = promo.style === 'banner';
  return (
    <div className={cn('cut-2 relative shrink-0 overflow-hidden text-pearl [--cut:8px]', small ? (wide ? 'h-10 w-[4.5rem]' : 'h-[3.25rem] w-10') : wide ? 'aspect-[3/1] w-full max-w-sm' : 'aspect-[3/4] w-36')} style={{ background: faceOf(promo.theme) }} aria-hidden={small ? true : undefined}>
      {promo.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={promo.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80" />
      ) : null}
      {small ? null : (
        <div className={cn('absolute inset-x-0 bottom-0 bg-gradient-to-t from-night/85 to-transparent p-3', wide && 'p-2.5')}>
          <p className={cn('font-display leading-tight', wide ? 'text-base' : 'text-lg')}>{promo.title || 'Your headline'}</p>
          {promo.sub ? <p className="mt-0.5 text-xs text-pearl/85">{promo.sub}</p> : null}
        </div>
      )}
    </div>
  );
}

function PromoForm({ state, promo, where: startWhere, onDone }: { state: CatalogState; promo?: Promo; where?: string; onDone: () => void }) {
  const toast = useUI((s) => s.toast);
  const layout = useMemo(() => buildLayout(state), [state]);
  const products = useMemo(() => [...state.products].sort((a, b) => a.name.localeCompare(b.name)), [state.products]);
  const l = promo?.link;
  const [style, setStyle] = useState<PromoStyle>(promo?.style ?? 'poster');
  const [where, setWhere] = useState(promo?.where ?? startWhere ?? 'hall');
  const [title, setTitle] = useState(promo?.title ?? '');
  const [sub, setSub] = useState(promo?.sub ?? '');
  const [theme, setTheme] = useState<PromoTheme>(promo?.theme ?? 'night');
  const [image, setImage] = useState<string | undefined>(promo?.image);
  const [on, setOn] = useState(promo?.on ?? true);
  const [kind, setKind] = useState<PromoLink['kind']>(l?.kind ?? 'collection');
  const [roomId, setRoomId] = useState(l?.kind === 'room' ? l.roomId : (state.rooms[0]?.id ?? ''));
  const [productId, setProductId] = useState(l?.kind === 'product' ? l.productId : (products[0]?.id ?? ''));
  const [category, setCategory] = useState<Category>(l?.kind === 'category' ? l.category : (Object.keys(categoryMeta)[0] as Category));
  const [collection, setCollection] = useState<CollectionId>(l?.kind === 'collection' ? l.collection : 'new');
  const [error, setError] = useState('');

  const link: PromoLink = kind === 'room' ? { kind, roomId } : kind === 'product' ? { kind, productId } : kind === 'category' ? { kind, category } : kind === 'collection' ? { kind, collection } : { kind };
  const spots = promoSpots(layout, where).length;
  const taken = state.promos.filter((p) => p.where === where && p.on && p.id !== promo?.id).length;
  const spotHint = spots === 0 ? 'There is no free wall here. Pick another place, or free up wall space.' : `${spots} ${spots === 1 ? 'spot' : 'spots'} on this wall, ${taken} taken.${on && taken >= spots ? ' It is full, so this one will not show until another is switched off.' : ''}`;

  return (
    <form
      className={cn(panel, 'space-y-5')}
      onSubmit={(e) => {
        e.preventDefault();
        const r = upsertPromo({ id: promo?.id, where, style, title, sub, theme, image: style === 'mirror' ? undefined : image, link, on });
        if (!r.ok) return setError(r.error);
        toast(promo ? 'Saved.' : 'Added to the shop walls.');
        onDone();
      }}
    >
      <div className="flex items-start justify-between gap-4">
        <h3 className="font-display text-xl">{promo ? 'Change this one' : 'Add a poster, banner or mirror'}</h3>
        <label className="flex items-center gap-2 text-sm font-medium">
          Shown in the shop
          <Switch on={on} onChange={setOn} label="Shown in the shop" />
        </label>
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="space-y-4">
          <ChoiceGroup<PromoStyle> label="What it is" value={style} onChange={setStyle} options={STYLES.map((s) => ({ value: s.value, label: s.label }))} />
          <SelectField label="Where it hangs" value={where} onChange={(e) => setWhere(e.target.value)} hint={spotHint}>
            <optgroup label="Entrance and hall">
              <option value="lobby">Entrance lobby</option>
              <option value="hall">Main hall</option>
              <option value="end">End of the hall</option>
            </optgroup>
            <optgroup label="Rooms">
              {state.rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </optgroup>
          </SelectField>
          {style === 'mirror' ? null : (
            <>
              <TextField label="Headline" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={40} placeholder="Festive offers" />
              <TextField label="One line under it" value={sub} onChange={(e) => setSub(e.target.value)} maxLength={80} placeholder="Marked down from the printed price" hint="Optional" />
              <ChoiceGroup<PromoTheme>
                label="Colour"
                value={theme}
                onChange={setTheme}
                options={THEMES.map((t) => ({
                  value: t,
                  label: (
                    <>
                      <span className="h-3 w-3 rotate-45" style={{ background: dotOf(t) }} aria-hidden="true" />
                      {themeName(t)}
                    </>
                  ),
                }))}
              />
              <ImageField label="Picture" hint="Optional. Printed on the poster. Uploads are shrunk to fit." value={image} onChange={setImage} max={style === 'banner' ? 900 : 640} aspect={style === 'banner' ? 'aspect-[3/2]' : 'aspect-[3/4]'} />
            </>
          )}

          <div className="space-y-3 border-t border-mist pt-4">
            <SelectField label="When a shopper taps it" value={kind} onChange={(e) => setKind(e.target.value as PromoLink['kind'])}>
              {LINKS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectField>
            {kind === 'collection' ? (
              <SelectField label="Group" value={collection} onChange={(e) => setCollection(e.target.value as CollectionId)}>
                {(Object.keys(collectionMeta) as CollectionId[]).map((k) => (
                  <option key={k} value={k}>
                    {collectionMeta[k].name}
                  </option>
                ))}
              </SelectField>
            ) : null}
            {kind === 'category' ? (
              <SelectField label="Type of jewellery" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
                {(Object.keys(categoryMeta) as Category[]).map((k) => (
                  <option key={k} value={k}>
                    {categoryMeta[k].name}
                  </option>
                ))}
              </SelectField>
            ) : null}
            {kind === 'product' ? (
              <SelectField label="Piece" value={productId} onChange={(e) => setProductId(e.target.value)}>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </SelectField>
            ) : null}
            {kind === 'room' ? (
              <SelectField label="Room" value={roomId} onChange={(e) => setRoomId(e.target.value)}>
                {state.rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </SelectField>
            ) : null}
            <p className="micro">{describeLink(link, state).label}.</p>
          </div>
        </div>

        <div className="md:sticky md:top-24 md:self-start">
          <p className="field-label">How it will look</p>
          <div className="mt-2 border border-mist bg-veil p-4">
            <Preview promo={{ style, title, sub, theme, image }} />
          </div>
          <p className="micro mt-1.5">A rough picture. The wall print uses the same words, colour and picture.</p>
        </div>
      </div>

      <FormError>{error}</FormError>
      <div className="flex gap-3">
        <Button type="submit">{promo ? 'Save changes' : 'Add to the shop'}</Button>
        <Button variant="tonal" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function PromosTab({ state }: { state: CatalogState }) {
  const toast = useUI((s) => s.toast);
  const layout = useMemo(() => buildLayout(state), [state]);
  const [editing, setEditing] = useState<{ promo?: Promo; where?: string } | null>(null);

  if (editing)
    return <PromoForm key={editing.promo?.id ?? `new-${editing.where ?? ''}`} state={state} promo={editing.promo} where={editing.where} onDone={() => setEditing(null)} />;

  const places = ['lobby', 'hall', 'end', ...state.rooms.map((r) => r.id)];
  const orphans = state.promos.filter((p) => !places.includes(p.where));

  const row = (p: Promo, i: number, mates: Promo[], cap: number) => {
    const liveBefore = mates.slice(0, i).filter((x) => x.on).length;
    const hidden = p.on && liveBefore >= cap;
    return (
      <li key={p.id} className={cn(panel, 'flex flex-wrap items-center gap-x-4 gap-y-3 !p-3', !p.on && 'bg-veil/60')}>
        <Preview promo={p} small />
        <div className="min-w-0 flex-1 basis-52">
          <p className="font-display truncate text-lg leading-tight">{p.title || (p.style === 'mirror' ? 'Mirror' : 'No headline yet')}</p>
          <p className="mt-0.5 truncate text-sm text-dusk">
            {STYLE_NAME[p.style]}
            {p.sub ? ` · ${p.sub}` : ''}
          </p>
          <p className="mt-0.5 text-sm">When tapped: {describeLink(p.link, state).label.replace(/^./, (c) => c.toLowerCase())}</p>
          {hidden ? <p className="mt-0.5 text-sm text-ruby">No free spot here, so it is not hanging.</p> : null}
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <span className="text-dusk">{p.on ? 'Shown' : 'Hidden'}</span>
          <Switch
            on={p.on}
            label={`Show ${p.title || STYLE_NAME[p.style]} in the shop`}
            onChange={(v) => {
              const r = upsertPromo({ ...p, on: v });
              if (!r.ok) toast(r.error, undefined, 'error');
            }}
          />
        </label>
        <div className="flex">
          <IconBtn label="Hang it earlier, nearer the entrance" disabled={i === 0} onClick={() => movePromo(p.id, -1)}>
            <IconChevronUp size={18} />
          </IconBtn>
          <IconBtn label="Hang it later, further in" disabled={i === mates.length - 1} onClick={() => movePromo(p.id, 1)}>
            <IconChevronDown size={18} />
          </IconBtn>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium">
          <button type="button" onClick={() => setEditing({ promo: p })} className="underline underline-offset-4 hover:text-ruby">
            Edit
          </button>
          <ConfirmButton label="Delete" ask={`Delete ${p.title || STYLE_NAME[p.style].toLowerCase()}?`} onConfirm={() => (deletePromo(p.id), toast('Deleted.'))} />
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-[60ch] text-[0.9375rem] text-dusk">Posters, banners and mirrors hang on the shop walls. Tap one in the shop and it opens what you choose here: a group of pieces, one piece, a room or Meera.</p>
        <Button onClick={() => setEditing({})}>
          <IconPlus size={18} />
          Add one
        </Button>
      </div>

      {places.map((w) => {
        const mates = state.promos.filter((p) => p.where === w);
        const cap = promoSpots(layout, w).length;
        if (!mates.length && !cap) return null;
        const live = mates.filter((p) => p.on).length;
        return (
          <section key={w} aria-label={placeName(w, state)}>
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4">
              <h3 className="font-display text-xl">{placeName(w, state)}</h3>
              <p className="tnum text-sm text-dusk">
                {live} of {cap} {cap === 1 ? 'spot' : 'spots'} in use
              </p>
            </div>
            {mates.length ? (
              <ul className="grid gap-2">{mates.map((p, i) => row(p, i, mates, cap))}</ul>
            ) : (
              <Empty
                title="Nothing hangs here yet"
                action={
                  <Button variant="tonal" size="sm" onClick={() => setEditing({ where: w })}>
                    Add one here
                  </Button>
                }
              >
                {cap} free {cap === 1 ? 'spot' : 'spots'} on this wall.
              </Empty>
            )}
          </section>
        );
      })}

      {orphans.length ? (
        <section aria-label="Not hanging anywhere">
          <h3 className="font-display text-xl">Not hanging anywhere</h3>
          <p className="mb-2 text-sm text-dusk">These were in a room that has been removed. Edit one to hang it somewhere else.</p>
          <ul className="grid gap-2">{orphans.map((p, i) => row(p, i, orphans, 0))}</ul>
        </section>
      ) : null}
    </div>
  );
}
