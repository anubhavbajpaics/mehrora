'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { HeaderTone } from '@/components/layout/HeaderTone';
import { NewsletterForm } from '@/components/layout/NewsletterForm';
import { ProductArtFor } from '@/components/art/ProductArt';
import { ProductRail } from '@/components/product/ProductRail';
import { IconArch, IconBox, IconCard, IconInstagram, IconReturn, IconTruck } from '@/components/ui/Icon';
import { Lamp } from '@/components/ui/Lamp';
import { StoneDot } from '@/components/ui/Swatch';
import { categoryMeta, categoryOrder, stoneMeta } from '@/data/meta';
import { bestsellers, newArrivals } from '@/data/model';
import type { Category, Product, Stone } from '@/data/types';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/cn';
import { useCatalog, useSettings } from '@/store/catalog';
import { site } from '@/config/site';

const TILE_POOL: Record<Category, string> = {
  earrings: 'pool-pearl',
  necklaces: 'pool-sapphire',
  bracelets: 'pool-emerald',
  chains: 'pool-night',
  watches: 'pool-none',
  rings: 'pool-ruby',
};

const COLOURS: Stone[] = ['diamond', 'ruby', 'emerald', 'sapphire', 'pearl'];

/** best piece to stand in a tile: in stock, then bestseller, then new */
function showpiece(list: Product[]): Product | undefined {
  const ok = list.filter((p) => p.stock > 0);
  return ok.find((p) => p.tags.includes('bestseller')) ?? ok.find((p) => p.tags.includes('new')) ?? ok[0] ?? list[0];
}

function Art({ product, dark }: { product?: Product; dark?: boolean }) {
  if (!product) return null;
  if (product.image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={product.image} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />;
  }
  return <ProductArtFor product={product} view={dark ? 'night' : undefined} />;
}

function Head({ title, lead, href, cta, className }: { title: string; lead?: string; href?: string; cta?: string; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-x-10 gap-y-3', className)}>
      <div className="max-w-2xl">
        <h2 className="display-m">{title}</h2>
        {lead ? <p className="lead mt-3">{lead}</p> : null}
      </div>
      {href && cta ? (
        <Link href={href} className="link-u pb-1 font-semibold">
          {cta}
        </Link>
      ) : null}
    </div>
  );
}

export function Home() {
  const catalog = useCatalog();
  const s = useSettings();
  const list = catalog.products;
  const onShelves = useMemo(() => list.filter((p) => p.shelfId), [list]);
  const fresh = useMemo(() => newArrivals(list).filter((p) => p.stock > 0).slice(0, 10), [list]);
  const loved = useMemo(() => bestsellers(list).filter((p) => p.stock > 0).slice(0, 10), [list]);
  const cheapest = useMemo(() => Math.min(...list.map((p) => p.price)), [list]);
  const byCat = useMemo(() => Object.fromEntries(categoryOrder.map((c) => [c, list.filter((p) => p.category === c)])) as Record<Category, Product[]>, [list]);
  const her = showpiece(list.filter((p) => p.audience === 'women' && (p.category === 'necklaces' || p.category === 'earrings')));
  const him = showpiece(list.filter((p) => p.audience === 'men' && (p.category === 'chains' || p.category === 'watches')));
  const insta = useMemo(() => {
    const seen = new Set<string>();
    return list.filter((p) => p.stock > 0 && !seen.has(p.category + p.kind) && seen.add(p.category + p.kind)).slice(0, 6);
  }, [list]);
  const colourCount = (st: Stone) => list.filter((p) => p.stones.includes(st)).length;

  const perks = [
    { icon: IconTruck, text: `Free shipping on any ${s.freeShipMinItems} pieces` },
    { icon: IconCard, text: `${s.autoDiscountPercent}% off at ${formatPrice(s.autoDiscountMin)}` },
    { icon: IconBox, text: s.codEnabled ? `Cash on delivery up to ${formatPrice(s.codMax)}` : 'UPI and card by link' },
    { icon: IconReturn, text: `${s.returnDays}-day returns` },
  ];

  return (
    <>
      {/* ───────── hero ───────── */}
      <Lamp className="on-dark under-header relative isolate overflow-hidden bg-night text-pearl">
        <HeaderTone tone="dark" />
        <div className="container-x grid items-center gap-12 pb-14 pt-[calc(var(--header-h)+2.25rem)] lg:min-h-[min(54rem,calc(100svh-2.5rem))] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-10 lg:pb-20 lg:pt-[calc(var(--header-h)+1.5rem)]">
          <div className="order-2 lg:order-1">
            <h1 className="display-xl">
              <span className="rise block" style={{ '--d': '120ms' } as React.CSSProperties}>
                Elegance
              </span>
              <span className="rise block" style={{ '--d': '240ms' } as React.CSSProperties}>
                beyond time.
              </span>
            </h1>
            <p className="rise lead mt-7 max-w-[42ch] !text-moon" style={{ '--d': '380ms' } as React.CSSProperties}>
              Premium artificial jewellery for women and men, from {formatPrice(cheapest)}. Walk through the shop in 3D, or browse the collection.
            </p>
            <div className="rise mt-9 flex flex-wrap gap-3" style={{ '--d': '480ms' } as React.CSSProperties}>
              <Link href="/walk" className="btn btn-gold btn-lg">
                <IconArch size={22} />
                Go to shop
              </Link>
              <Link href="/shop" className="btn btn-tonal-dark btn-lg">
                Explore collection
              </Link>
            </div>
          </div>

          <div className="relative order-1 mx-auto w-full max-w-[26rem] lg:order-2 lg:max-w-[33rem]">
            <div className="arch-ring">
              <div className="arch-open niche niche-lg velvet relative aspect-square sm:aspect-[4/5]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/walk-hero.jpg" alt="Inside the Mehrora walk-in shop" className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" />
                <div className="absolute inset-0 bg-[linear-gradient(to_top,rgb(22_18_15/0.72),transparent_42%)]" />
                <Link href="/walk" className="absolute inset-x-0 bottom-6 mx-auto flex w-fit items-center gap-2.5 rounded-full bg-pearl/95 px-5 py-3 text-[0.9rem] font-bold text-night backdrop-blur transition-colors hover:bg-gold-hi">
                  <span className="glow-gold grid h-7 w-7 place-items-center rounded-full bg-night text-gold">
                    <IconArch size={16} />
                  </span>
                  Walk in, tap to move
                </Link>
              </div>
            </div>
            <span className="hang hang-gold drift absolute -left-6 top-[20%] hidden xl:inline-flex" style={{ '--d': '0s' } as React.CSSProperties}>
              Free shipping on {s.freeShipMinItems} pieces
            </span>
          </div>
        </div>

        <div className="border-t border-line">
          <ul className="container-x grid grid-cols-2 gap-x-6 gap-y-3 py-5 text-[0.875rem] font-medium text-moon lg:grid-cols-4">
            {perks.map((p) => (
              <li key={p.text} className="flex items-center gap-3">
                <p.icon size={20} className="shrink-0 text-gold" />
                {p.text}
              </li>
            ))}
          </ul>
        </div>
      </Lamp>

      {/* ───────── her / him ───────── */}
      <section className="section-y">
        <div className="container-x">
          <Head title="Shop by gender" />
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:gap-10">
            {[
              { href: '/shop?for=women', title: 'For women', line: 'Earrings, necklaces, bracelets and watches', piece: her, pool: 'pool-pearl', dark: false },
              { href: '/shop?for=men', title: 'For men', line: 'Chains, bracelets and watches', piece: him, pool: 'pool-night', dark: true },
            ].map((t) => (
              <Link key={t.href} href={t.href} className={cn('group relative block', t.dark && 'on-dark')}>
                <div className={cn('niche niche-lg pool relative aspect-[5/6]', t.pool)}>
                  <Art product={t.piece} dark={t.dark} />
                </div>
                <div className="mt-5 flex items-end justify-between gap-4">
                  <div>
                    <h3 className="font-display text-[clamp(2rem,4vw,3rem)] leading-none text-night">{t.title}</h3>
                    <p className="micro mt-2">{t.line}</p>
                  </div>
                  <span className="btn btn-tonal btn-sm shrink-0 transition-colors group-hover:!bg-night group-hover:!text-pearl">Shop now</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── categories ───────── */}
      <section className="bg-veil section-y">
        <div className="container-x">
          <Head title="Shop by category" lead="Every piece is ready to ship. Pick a room, or walk into it." href="/shop" cta="See everything" />
          <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-3 lg:grid-cols-6 lg:gap-x-5">
            {categoryOrder.map((c) => {
              const dark = TILE_POOL[c] === 'pool-night';
              return (
                <Link key={c} href={`/shop/${c}`} className="group block">
                  <div className={cn('niche pool relative aspect-[3/4] transition-transform duration-500 ease-out group-hover:-translate-y-1', TILE_POOL[c])}>
                    <Art product={showpiece(byCat[c])} dark={dark} />
                  </div>
                  <p className="mt-4 text-center font-display text-[1.75rem] leading-none">{categoryMeta[c].name}</p>
                  <p className="micro mt-1.5 text-center">{byCat[c].length} pieces</p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ───────── walk-in ───────── */}
      <Lamp className="on-dark relative isolate overflow-hidden bg-night text-pearl">
        <div className="container-x section-y grid items-center gap-14 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-20">
          <div>
            <h2 className="display-l">A shop you can walk through</h2>
            <p className="lead mt-6 max-w-[44ch] !text-moon">
              {onShelves.length} pieces on real shelves, in {catalog.rooms.length} rooms. Walk the floor, pick a piece off the wall and see exactly what it costs. Ask Meera at the counter if you want help choosing.
            </p>
            <ol className="mt-9 space-y-5">
              {[
                ['Tap the floor to walk', 'Or drag to look around. Nothing to download.'],
                ['Tap a piece to see it up close', 'Price, finishes, colours and how many are left.'],
                ['Add to bag and pay', `Cash on delivery or a UPI link. Free shipping on ${s.freeShipMinItems} pieces.`],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-gold/60 text-[0.9rem] font-bold text-gold">{i + 1}</span>
                  <div>
                    <p className="font-semibold">{t}</p>
                    <p className="micro">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/walk" className="btn btn-gold btn-lg">
                <IconArch size={22} />
                Go to shop
              </Link>
            </div>
          </div>

          <div>
            <div className="niche niche-lg velvet relative aspect-[5/4] !rounded-[1.75rem] sm:aspect-[16/11]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/walk-room.jpg" alt="A room in the Mehrora shop" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
            </div>
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Go straight to a room">
              {catalog.rooms.map((r) => (
                <li key={r.id}>
                  <Link href={`/walk?room=${r.id}`} className="chip btn-tonal-dark !min-h-[2.25rem] text-[0.8125rem]">
                    {r.name}
                    <span className="text-moon">{onShelves.filter((p) => p.roomId === r.id).length}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Lamp>

      {/* ───────── new arrivals ───────── */}
      {fresh.length ? (
        <section className="section-y">
          <div className="container-x">
            <Head title="New arrivals" href="/shop?sort=newest" cta="Shop all new" />
            <ProductRail products={fresh} label="New arrivals" className="mt-9" priorityCount={0} />
          </div>
        </section>
      ) : null}

      {/* ───────── offer ───────── */}
      <section className="on-dark bg-night text-pearl">
        <div className="container-x grid items-center gap-10 py-14 md:py-20 lg:grid-cols-2 lg:gap-20">
          <div>
            <h2 className="display-l text-gold-hi">
              {s.welcomePercent}% off your first order
            </h2>
            <p className="lead mt-5 max-w-[40ch] !text-moon">
              Join the list for new arrivals and offers. Shop for {formatPrice(s.autoDiscountMin)} and get {s.autoDiscountPercent}% flat off, any time.
            </p>
          </div>
          <NewsletterForm source="home" dark />
        </div>
      </section>

      {/* ───────── popular ───────── */}
      {loved.length ? (
        <section className="section-y">
          <div className="container-x">
            <Head title="Popular this week" href="/shop?sort=bestselling" cta="Shop bestsellers" />
            <ProductRail products={loved} label="Popular this week" className="mt-9" />
          </div>
        </section>
      ) : null}

      {/* ───────── colour ───────── */}
      <section className="bg-veil section-y-sm">
        <div className="container-x">
          <Head title="Shop by colour" lead="Stones in the shades we are known for." />
          <ul className="mt-9 grid grid-cols-3 gap-x-3 gap-y-8 sm:grid-cols-5">
            {COLOURS.map((st) => (
              <li key={st}>
                <Link href={`/shop?stone=${st}`} className="group flex flex-col items-center gap-3 text-center">
                  <span className="grid h-20 w-20 place-items-center transition-transform duration-500 group-hover:scale-110 group-hover:rotate-[22deg] sm:h-24 sm:w-24">
                    <StoneDot stone={st} size={92} />
                  </span>
                  <span className="text-[0.95rem] font-semibold">{stoneMeta[st].name}</span>
                  <span className="micro -mt-2">{colourCount(st)} pieces</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ───────── instagram ───────── */}
      <section className="section-y">
        <div className="container-x">
          <Head title="Follow us on Instagram" lead={`${site.instagramHandle} · new pieces and styling every week`} href={s.instagram || undefined} cta="Open Instagram" />
          <ul className="rail mt-9 [--rail-item:44%] sm:[--rail-item:30%] lg:[--rail-item:16%]" aria-label="From our feed">
            {insta.map((p) => (
              <li key={p.id}>
                <a href={s.instagram || '#'} target="_blank" rel="noopener noreferrer" className="group block" aria-label={`${p.name} on Instagram`}>
                  <div className={cn('niche pool relative aspect-[4/5]', stoneMeta[p.stones[0]].pool)}>
                    <Art product={p} />
                    <span className="absolute inset-0 grid place-items-center bg-night/55 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                      <IconInstagram size={30} className="text-pearl" />
                    </span>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
