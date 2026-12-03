'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { mainNav, shopGroups } from '@/data/nav';
import { cn } from '@/lib/cn';
import { useBagCount, useUI, useWishCount } from '@/store';
import { IconArch, IconBag, IconHeart, IconMenu, IconSearch } from '@/components/ui/Icon';

export const Wordmark = ({ className }: { className?: string }) => (
  <Link href="/" aria-label="Mehrora, home" className={cn('font-display leading-none tracking-[0.32em]', className)}>
    <span className="pl-[0.32em]">MEHRORA</span>
  </Link>
);

export function Header() {
  const pathname = usePathname();
  const tone = useUI((s) => s.headerTone);
  const setCartOpen = useUI((s) => s.setCartOpen);
  const setSearchOpen = useUI((s) => s.setSearchOpen);
  const setMenuOpen = useUI((s) => s.setMenuOpen);
  const bag = useBagCount();
  const wish = useWishCount();
  const [scrolled, setScrolled] = useState(false);
  const [mega, setMega] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => setMega(false), [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMega(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const open = () => {
    window.clearTimeout(closeTimer.current);
    setMega(true);
  };
  const shut = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setMega(false), 140);
  };

  const dark = tone === 'dark' && !scrolled && !mega;

  return (
    <header
      onMouseLeave={shut}
      className={cn(
        'sticky top-0 z-50 border-b transition-[background-color,border-color,color,backdrop-filter] duration-300',
        dark ? 'on-dark border-transparent bg-transparent text-pearl' : 'border-line bg-pearl/92 text-night backdrop-blur-md',
      )}
    >
      <div className="container-x grid h-[var(--header-h)] grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex items-center">
          <button type="button" className="icon-btn -ml-3 lg:hidden" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
            <IconMenu />
          </button>
          <nav aria-label="Main" className="hidden items-center lg:flex">
            {mainNav.map((n) => (
              <Link
                key={n.label}
                href={n.href}
                className="navlink"
                aria-expanded={n.mega ? mega : undefined}
                aria-haspopup={n.mega ? 'true' : undefined}
                aria-current={!n.href.includes('?') && (pathname === n.href || pathname.startsWith(n.href + '/')) ? 'page' : undefined}
                onMouseEnter={n.mega ? open : shut}
                onFocus={n.mega ? open : undefined}
              >
                {n.label}
              </Link>
            ))}
          </nav>
        </div>

        <Wordmark className="text-[1.45rem] sm:text-[1.7rem]" />

        <div className="flex items-center justify-end">
          <button type="button" className="icon-btn" aria-label="Search" onClick={() => setSearchOpen(true)}>
            <IconSearch />
          </button>
          <Link href="/wishlist" className="icon-btn hidden lg:inline-grid" aria-label={`Wishlist${wish ? `, ${wish} saved` : ''}`}>
            <IconHeart />
            {wish > 0 ? <span className="badge">{wish}</span> : null}
          </Link>
          <button type="button" className="icon-btn hidden lg:inline-grid" aria-label={`Bag${bag ? `, ${bag} pieces` : ''}`} onClick={() => setCartOpen(true)}>
            <IconBag />
            {bag > 0 ? <span className="badge">{bag}</span> : null}
          </button>
          <Link href="/walk" className="btn btn-gold btn-sm ml-2 hidden lg:inline-flex">
            <IconArch size={18} />
            Go to shop
          </Link>
        </div>
      </div>

      {/* big menu */}
      <div
        onMouseEnter={open}
        className={cn(
          'absolute inset-x-0 top-full hidden border-b border-line bg-pearl text-night shadow-[0_24px_40px_-24px_rgb(22_18_15/0.35)] lg:block',
          mega ? 'visible opacity-100' : 'invisible opacity-0',
          'transition-[opacity,visibility] duration-200',
        )}
        aria-hidden={!mega}
      >
        <div className="container-x grid grid-cols-[repeat(3,minmax(0,1fr))_21rem] gap-10 py-9">
          {shopGroups.map((g) => (
            <div key={g.title}>
              <p className="text-[0.8125rem] font-bold text-dusk">{g.title}</p>
              <ul className="mt-3 space-y-0.5">
                {g.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} tabIndex={mega ? 0 : -1} className="inline-block py-1.5 text-[1.05rem] font-medium transition-colors hover:text-gold-deep">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <Link href="/walk" tabIndex={mega ? 0 : -1} className="velvet on-dark group relative flex flex-col justify-end overflow-hidden rounded-[999px_999px_1.25rem_1.25rem] p-6 pt-24 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-gold/60 text-gold transition-transform duration-500 group-hover:scale-110">
              <IconArch size={28} />
            </span>
            <span className="mt-4 font-display text-[1.9rem] leading-none">Walk the shop</span>
            <span className="mt-2 text-[0.875rem] text-moon">Step inside, pick pieces off the shelves.</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
