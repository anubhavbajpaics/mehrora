'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { MacroStone } from '@/components/art/MacroStone';
import { ProductArt } from '@/components/art/ProductArt';
import { variantFor } from '@/components/art/variants';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Button } from '@/components/ui/Button';
import { CheckField, ChoiceGroup, FieldError, TextField } from '@/components/ui/Field';
import { IconBag, IconCheck, IconHallmark, IconHeart, IconReturn, IconRuler, IconTruck, IconVideo, IconWhatsapp } from '@/components/ui/Icon';
import { Price } from '@/components/ui/Price';
import { Rating } from '@/components/ui/Rating';
import { MetalSwatch, StoneDot } from '@/components/ui/Swatch';
import { categoryMeta, kindLabel, metalMeta, sizeOptions, stoneMeta } from '@/data/meta';
import { compareAtFor, discountPct, locationLabel, materialLine, priceFor } from '@/data/model';
import type { Metal, Product, Shape, Stone } from '@/data/types';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { deliveryWindow, whatsappLink } from '@/lib/order';
import { addToBag, useHydrated, useMounted, useRecent, useUI, useWishlist } from '@/store';
import { useCatalog, useSettings } from '@/store/catalog';
import { SizeGuide } from './SizeGuide';

const pick = <T extends string>(list: T[], v?: string | null): T => (v && (list as string[]).includes(v) ? (v as T) : list[0]);
const tagCls = 'rounded-full bg-mist px-2.5 py-1 text-[0.75rem] font-semibold leading-none text-night';
const delta = (n: number) => (n === 0 ? '' : `${n > 0 ? '+' : '−'}${formatPrice(Math.abs(n))}`);

/** Reads ?metal= and ?stone= (set by cards, the home configurator and share links). */
export function ProductFromUrl({ product }: { product: Product }) {
  const sp = useSearchParams();
  return <ProductView product={product} initial={{ metal: sp.get('metal'), stone: sp.get('stone') }} />;
}

export function ProductView({ product, initial }: { product: Product; initial?: { metal?: string | null; stone?: string | null } }) {
  const [metal, setMetal] = useState<Metal>(pick(product.metals, initial?.metal));
  const [stone, setStone] = useState<Stone>(pick(product.stones, initial?.stone));
  const [size, setSize] = useState<string>();
  const [sizeError, setSizeError] = useState(false);
  const [guide, setGuide] = useState(false);
  const [added, setAdded] = useState(false);
  const [pin, setPin] = useState('');
  const [pinMsg, setPinMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [stuck, setStuck] = useState(false);
  const [slide, setSlide] = useState(0);

  const ctaRef = useRef<HTMLDivElement>(null);
  const sizeRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLUListElement>(null);
  const buyRef = useRef<HTMLDivElement>(null);

  const mounted = useMounted();
  const ready = useHydrated();
  const saved = useWishlist((s) => s.ids.includes(product.id));
  const toggleWish = useWishlist((s) => s.toggle);
  const toast = useUI((s) => s.toast);
  const catalog = useCatalog();
  const s = useSettings();
  const pushRecent = useRecent((r) => r.push);
  const where = locationLabel(catalog, product);
  const soldOut = product.stock <= 0;

  const price = priceFor(product, metal, stone);
  const was = compareAtFor(product, metal, stone);
  const sizes = product.sizeKind ? sizeOptions[product.sizeKind] : null;
  const shape: Shape = product.shape ?? 'round';
  const variant = variantFor(product.slug);

  useEffect(() => {
    pushRecent(product.id);
  }, [product.id, pushRecent]);

  // keep the address bar in step with the choice, so a link can be shared
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (metal !== product.metals[0]) q.set('metal', metal);
    else q.delete('metal');
    if (stone !== product.stones[0]) q.set('stone', stone);
    else q.delete('stone');
    const qs = q.toString();
    window.history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname);
  }, [metal, stone, product]);

  // Sticky add-to-bag bar. Desktop: once the main button has scrolled away above the viewport.
  // Phones: as soon as the shopper has scrolled a little and the button is not on screen. Hidden over the footer.
  useEffect(() => {
    const cta = ctaRef.current;
    if (!cta) return;
    const footer = document.querySelector('footer');
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = cta.getBoundingClientRect();
      const phone = window.innerWidth < 1024;
      const above = r.bottom < 0;
      const below = r.top > window.innerHeight;
      const overFooter = footer ? footer.getBoundingClientRect().top < window.innerHeight - 8 : false;
      const next = !overFooter && (above || (phone && below && window.scrollY > 240));
      setStuck(next);
      useUI.getState().setBuyBar(next);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
      useUI.getState().setBuyBar(false);
    };
  }, []);

  // The buy panel is taller than a laptop screen. It sticks by its top when it fits and by its bottom when it does not,
  // so "Add to bag" is always reachable while the gallery scrolls past. See .buy-sticky in globals.css.
  useEffect(() => {
    const el = buyRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => el.style.setProperty('--buy-h', `${el.offsetHeight}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const eta = useMemo(() => (mounted ? deliveryWindow(s) : ''), [mounted, s]);

  const add = useCallback(() => {
    if (soldOut) return;
    if (sizes && !size) {
      setSizeError(true);
      sizeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      sizeRef.current?.querySelector<HTMLElement>('[role="radio"]')?.focus({ preventScroll: true });
      return;
    }
    addToBag({ id: product.id, metal, stone, size });
    setAdded(true);
    window.setTimeout(() => setAdded(false), 2200);
  }, [sizes, size, product.id, metal, stone, soldOut]);

  function onWish() {
    toggleWish(product.id);
    toast(saved ? 'Removed from your wishlist' : 'Saved to your wishlist', saved ? undefined : { label: 'View wishlist', href: '/wishlist' });
  }

  function checkPin(e: FormEvent) {
    e.preventDefault();
    if (!/^[1-9]\d{5}$/.test(pin)) {
      setPinMsg({ ok: false, text: 'Enter a 6-digit pincode, like 400050.' });
      return;
    }
    setPinMsg({ ok: true, text: `We deliver to ${pin}. Expected ${eta || `in ${s.deliveryDays[0]} to ${s.deliveryDays[1]} working days`}.` });
  }

  const frames = [
    { key: 'studio', label: product.image ? 'Photo' : 'In daylight', pool: stoneMeta[stone].pool, cls: 'lg:col-span-2', node: product.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={product.image} alt={product.name} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <ProductArt kind={product.kind} metal={metal} stone={stone} shape={shape} variant={variant} title={`${product.name} in ${materialLine(product, metal, stone)}`} />
      ) },
    { key: 'night', label: 'After dark', pool: 'pool-night', cls: '', node: <ProductArt kind={product.kind} metal={metal} stone={stone} shape={shape} variant={variant} view="night" /> },
    { key: 'macro', label: 'Up close', pool: 'pool-night', cls: '', node: <MacroStone product={product} metal={metal} stone={stone} /> },
    { key: 'spec', label: 'To scale', pool: 'pool-diamond', cls: '', node: <ProductArt kind={product.kind} metal={metal} stone={stone} shape={shape} variant={variant} view="spec" /> },
  ];

  const glance: [string, string][] = [
    ['Finish', metalMeta[metal].name],
    ...(stone !== 'none' ? ([['Stones', stoneMeta[stone].name]] as [string, string][]) : []),
    ['Material', product.material],
    ['Weight', product.weight],
    ['In the shop', where],
    
  ];

  return (
    <div className="container-x pb-20 pt-6 md:pt-8">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: categoryMeta[product.category].name, href: `/shop/${product.category}` }, { label: product.name }]} />

      <div className="mt-6 grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] xl:gap-x-24">
        {/* Gallery: swipeable on phones, stacked on desktop */}
        <div className="min-w-0">
          <ul
            ref={trackRef}
            className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto lg:grid lg:grid-cols-2 lg:gap-4 lg:overflow-visible"
            onScroll={(e) => {
              const el = e.currentTarget;
              setSlide(Math.round(el.scrollLeft / el.clientWidth));
            }}
            aria-label="Product views"
          >
            {frames.map((f) => (
              <li key={f.key} className={cn('w-full shrink-0 snap-center lg:w-auto', f.cls)}>
                <div className={cn('niche pool relative', f.cls ? 'niche-lg aspect-[4/5] lg:aspect-[7/6]' : 'aspect-[4/5]', f.pool)}>
                  {f.node}
                  <p className="micro pointer-events-none absolute bottom-3 left-5 z-10">{f.label}</p>
                  {f.key === 'macro' ? <p className="micro pointer-events-none absolute bottom-3 right-5 z-10 hidden [@media(hover:hover)]:block">Move your cursor over the stone</p> : null}
                </div>
              </li>
            ))}
            <li className="hidden lg:block">
              <div className="relative flex aspect-[4/5] flex-col justify-between rounded-[1.5rem] bg-veil p-8">
                <h2 className="h3">At a glance</h2>
                <dl className="text-[0.9375rem]">
                  {glance.map(([k, v]) => (
                    <div key={k} className="grid grid-cols-[6.5rem_1fr] gap-4 border-t border-line py-3">
                      <dt className="text-muted">{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </li>
          </ul>
          <div className="mt-4 flex items-center justify-center gap-2 lg:hidden" aria-hidden="true">
            {frames.map((f, i) => (
              <button
                key={f.key}
                type="button"
                tabIndex={-1}
                onClick={() => trackRef.current?.scrollTo({ left: i * (trackRef.current?.clientWidth ?? 0), behavior: 'smooth' })}
                className={cn('h-2 rounded-full border border-night transition-all', slide === i ? 'w-5 bg-night' : 'w-2 bg-transparent')}
              />
            ))}
          </div>
        </div>

        {/* Buying column */}
        <div ref={buyRef} className="buy-sticky">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem]">
            <span className="text-muted">{kindLabel[product.kind]}</span>
            {product.tags.includes('new') ? <span className={tagCls}>New</span> : null}
            {product.tags.includes('bestseller') ? <span className={tagCls}>Bestseller</span> : null}
            {soldOut ? <span className="font-medium text-ruby">Sold out</span> : product.stock <= 5 ? <span className="font-medium text-ruby">Only {product.stock} left</span> : null}
          </div>
          <h1 className="display-m mt-3">{product.name}</h1>
          {s.showReviews && product.reviews > 0 ? (
            <a href="#reviews" className="mt-4 inline-flex">
              <Rating value={product.rating} count={product.reviews} />
            </a>
          ) : null}

          <div className="mt-6">
            <Price value={price} compareAt={was} size="xl" />
            <p className="micro mt-1">
              Inclusive of taxes.{discountPct(product) ? ` ${discountPct(product)}% off the MRP.` : ''}
              {s.codEnabled && price <= s.codMax ? ' Pay on delivery available.' : ''}
            </p>
          </div>
          <p className="mt-5 max-w-[52ch] text-muted">{product.short}</p>

          <div className="mt-7 space-y-6">
            <div>
              <p className="field-label">
                Finish <span className="ml-1 font-medium text-fg">{metalMeta[metal].name}</span>
              </p>
              <ChoiceGroup<Metal>
                label="Finish"
                hideLabel
                value={metal}
                onChange={setMetal}
                options={product.metals.map((m) => ({
                  value: m,
                  label: (
                    <span className="inline-flex items-center gap-2">
                      <MetalSwatch metal={m} size={16} />
                      {metalMeta[m].name}
                      {m !== metal ? <span className="text-[0.8125rem] text-muted">{delta(priceFor(product, m, stone) - price)}</span> : null}
                    </span>
                  ),
                }))}
              />
            </div>

            {product.stones.length > 1 ? (
              <div>
                <p className="field-label">
                  Stone <span className="ml-1 font-medium text-fg">{stoneMeta[stone].name}</span>
                </p>
                <ChoiceGroup<Stone>
                  label="Stone"
                  hideLabel
                  value={stone}
                  onChange={setStone}
                  options={product.stones.map((s) => ({
                    value: s,
                    label: (
                      <span className="inline-flex items-center gap-2">
                        <StoneDot stone={s} size={15} />
                        {stoneMeta[s].name}
                        {s !== stone ? <span className="text-[0.8125rem] text-muted">{delta(priceFor(product, metal, s) - price)}</span> : null}
                      </span>
                    ),
                  }))}
                />
              </div>
            ) : null}

            {sizes ? (
              <div ref={sizeRef}>
                <div className="flex items-baseline justify-between gap-4">
                  <p className="field-label">
                    {sizes.label} {size ? <span className="ml-1 font-medium text-fg">{size}{product.sizeKind === 'ring' ? '' : ' in'}</span> : null}
                  </p>
                  <button type="button" className="link-u mb-2 inline-flex items-center gap-1.5 text-[0.875rem]" onClick={() => setGuide(true)}>
                    <IconRuler size={16} />
                    Size guide
                  </button>
                </div>
                <ChoiceGroup
                  label={sizes.label}
                  hideLabel
                  value={size}
                  onChange={(v) => {
                    setSize(v);
                    setSizeError(false);
                  }}
                  chipClassName="min-w-12 justify-center"
                  options={sizes.options.map((o) => ({ value: o, label: o }))}
                />
                {sizeError ? <FieldError>Choose a {sizes.label.toLowerCase()} to add this to your bag.</FieldError> : null}
              </div>
            ) : null}
          </div>

          <div ref={ctaRef} className="mt-9 flex gap-3">
            <Button size="lg" variant="gold" className="flex-1" onClick={add} disabled={soldOut}>
              {soldOut ? (
                'Sold out'
              ) : added ? (
                <>
                  <IconCheck size={20} />
                  Added to bag
                </>
              ) : (
                <>
                  <IconBag size={20} />
                  Add to bag
                </>
              )}
            </Button>
            <Button variant="tonal" size="lg" className="w-14 px-0" onClick={onWish} aria-pressed={ready && saved} aria-label={ready && saved ? 'Remove from wishlist' : 'Save to wishlist'}>
              <IconHeart size={22} filled={ready && saved} className={cn(ready && saved && 'text-ruby')} />
            </Button>
          </div>

          <p className="mt-4 flex items-start gap-2.5 text-[0.9375rem]">
            <IconTruck size={20} className="mt-0.5 shrink-0" />
            <span>
              Free shipping on any {s.freeShipMinItems} pieces{eta ? <>, arrives <span className="font-semibold">{eta}</span></> : `, delivered in ${s.deliveryDays[0]} to ${s.deliveryDays[1]} working days`}
            </span>
          </p>

          <form onSubmit={checkPin} noValidate className="mt-4 flex max-w-sm items-start gap-2">
            <TextField label="Pincode" hideLabel placeholder="Check your pincode" inputMode="numeric" autoComplete="postal-code" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} wrapperClassName="min-w-0 flex-1" />
            <Button type="submit" variant="tonal" className="shrink-0">
              Check
            </Button>
          </form>
          {pinMsg ? (
            <p role="status" className={cn('mt-2 text-[0.875rem]', pinMsg.ok ? 'text-fg' : 'text-ruby')}>
              {pinMsg.text}
            </p>
          ) : null}

          <ul className="mt-8 grid gap-3 border-t border-line pt-6 text-[0.9375rem]">
            <li className="flex items-center gap-3">
              <IconHallmark size={20} className="shrink-0" />
              {s.autoDiscountPercent}% off when you shop for {formatPrice(s.autoDiscountMin)} or more
            </li>
            <li className="flex items-center gap-3">
              <IconReturn size={20} className="shrink-0" />
              {s.returnDays}-day returns on unused pieces
            </li>
            <li className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link href={`/walk?product=${product.slug}`} className="link-u inline-flex items-center gap-2">
                <IconVideo size={20} />
                See it on the shelf
              </Link>
              {s.whatsapp ? (
                <a href={whatsappLink(s.whatsapp, `Hello, I have a question about the ${product.name}.`)} target="_blank" rel="noopener noreferrer" className="link-u inline-flex items-center gap-2">
                  <IconWhatsapp size={20} />
                  Ask on WhatsApp
                </a>
              ) : null}
            </li>
          </ul>
        </div>
      </div>

      {/* Sticky add to bag, shown once the main button has scrolled away */}
      <div className={cn('fixed inset-x-0 bottom-0 z-[55] border-t border-line bg-pearl pb-[env(safe-area-inset-bottom)] transition-transform duration-300 ease-out', stuck ? 'translate-y-0' : 'translate-y-full')} inert={!stuck}>
        <div className="container-x flex items-center justify-between gap-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-[0.975rem] font-semibold leading-tight">{product.name}</p>
            <p className="micro truncate">
              {materialLine(product, metal, stone)}
              {size ? `, size ${size}` : ''}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-5">
            <Price value={price} className="hidden sm:inline-flex" />
            <Button size="sm" variant="gold" onClick={add} disabled={soldOut}>
              {soldOut ? 'Sold out' : added ? 'Added' : 'Add to bag'}
            </Button>
          </div>
        </div>
      </div>

      {sizes && product.sizeKind ? <SizeGuide open={guide} onOpenChange={setGuide} kind={product.sizeKind} selected={size} /> : null}
    </div>
  );
}
