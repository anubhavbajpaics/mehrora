'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import { useBagCount, useUI, useWishCount } from '@/store';
import { IconArch, IconBag, IconGrid, IconHeart, IconHome } from '@/components/ui/Icon';

/** Phone tab bar. The raised gold arch in the middle is the door into the walk-in shop. */
export function MobileBar() {
  const pathname = usePathname();
  const bag = useBagCount();
  const wish = useWishCount();
  const setCartOpen = useUI((s) => s.setCartOpen);
  const buyBar = useUI((s) => s.buyBar);
  if (pathname.startsWith('/walk') || pathname.startsWith('/admin') || pathname.startsWith('/checkout')) return null;

  const tab = 'relative flex h-full flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold transition-colors';
  const on = (v: boolean) => (v ? 'text-gold' : 'text-moon');
  return (
    <nav aria-label="Quick links" className={cn('on-dark fixed inset-x-0 bottom-0 z-50 bg-night pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_30px_-18px_rgb(0_0_0/0.6)] transition-transform duration-300 lg:hidden', buyBar && 'translate-y-[calc(100%+1.5rem)]')}>
      <div className="grid h-[var(--bar-h)] grid-cols-5 items-stretch">
        <Link href="/" className={cn(tab, on(pathname === '/'))} aria-current={pathname === '/' ? 'page' : undefined}>
          <IconHome size={22} />
          Home
        </Link>
        <Link href="/shop" className={cn(tab, on(pathname.startsWith('/shop') || pathname.startsWith('/product')))}>
          <IconGrid size={22} />
          Shop
        </Link>
        <Link href="/walk" aria-label="Go to shop, walk through the 3D shop" className="relative">
          <span className="glow-gold absolute left-1/2 top-[-1.2rem] flex h-[5rem] w-[4.5rem] -translate-x-1/2 flex-col items-center justify-center gap-1 rounded-[999px_999px_1rem_1rem] bg-gold text-night shadow-[0_8px_20px_-8px_rgb(201_161_74/0.8)] transition-transform active:scale-95">
            <IconArch size={26} />
            <span className="text-[0.6875rem] font-extrabold leading-none">Go to shop</span>
          </span>
        </Link>
        <Link href="/wishlist" className={cn(tab, on(pathname === '/wishlist'))}>
          <span className="relative">
            <IconHeart size={22} />
            {wish > 0 ? <span className="badge !-right-2.5 !-top-1.5">{wish}</span> : null}
          </span>
          Saved
        </Link>
        <button type="button" className={cn(tab, 'text-moon')} onClick={() => setCartOpen(true)} aria-label={`Bag${bag ? `, ${bag} pieces` : ''}`}>
          <span className="relative">
            <IconBag size={22} />
            {bag > 0 ? <span className="badge !-right-2.5 !-top-1.5">{bag}</span> : null}
          </span>
          Bag
        </button>
      </div>
    </nav>
  );
}
