'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { Drawer } from '@/components/ui/Drawer';
import { IconArch, IconInstagram, IconWhatsapp } from '@/components/ui/Icon';
import { categoryMeta, categoryOrder } from '@/data/meta';
import { whatsappLink } from '@/lib/order';
import { useUI } from '@/store';
import { useSettings } from '@/store/catalog';

const big = [
  { label: 'New arrivals', href: '/shop?sort=newest' },
  { label: 'Women', href: '/shop?for=women' },
  { label: 'Men', href: '/shop?for=men' },
  { label: 'Exclusive', href: '/shop?tag=exclusive' },
];

export function MobileMenu() {
  const open = useUI((s) => s.menuOpen);
  const setOpen = useUI((s) => s.setMenuOpen);
  const pathname = usePathname();
  const s = useSettings();
  useEffect(() => setOpen(false), [pathname, setOpen]);

  const close = () => setOpen(false);
  return (
    <Drawer open={open} onOpenChange={setOpen} side="left" title="Menu" className="on-dark !bg-night">
      <div className="flex-1 overflow-y-auto px-6 pb-8 pt-2 md:px-8">
        <Link href="/walk" onClick={close} className="btn btn-gold btn-lg btn-block mt-3">
          <IconArch size={22} />
          Go to shop
        </Link>
        <p className="micro mt-2 text-center">Walk through the shop in 3D. Tap to move.</p>

        <ul className="mt-7">
          {big.map((l) => (
            <li key={l.href}>
              <Link href={l.href} onClick={close} className="block border-b border-line py-3.5 font-display text-[2rem] leading-none">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-8 text-[0.8125rem] font-bold text-gold">By category</p>
        <ul className="mt-2 grid grid-cols-2 gap-x-4">
          {categoryOrder.map((c) => (
            <li key={c}>
              <Link href={`/shop/${c}`} onClick={close} className="block py-2.5 text-[1.05rem] font-medium">
                {categoryMeta[c].name}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/shop" onClick={close} className="block py-2.5 text-[1.05rem] font-medium">
              All jewellery
            </Link>
          </li>
        </ul>

        <ul className="mt-6 space-y-0.5 border-t border-line pt-5 text-[0.95rem] text-moon">
          <li>
            <Link href="/track" onClick={close} className="block py-2">
              Track your order
            </Link>
          </li>
          <li>
            <Link href="/contact" onClick={close} className="block py-2">
              Contact and help
            </Link>
          </li>
          <li>
            <Link href="/wishlist" onClick={close} className="block py-2">
              Wishlist
            </Link>
          </li>
        </ul>

        <div className="mt-6 flex gap-3">
          {s.instagram ? (
            <a href={s.instagram} target="_blank" rel="noopener noreferrer" className="btn btn-tonal-dark btn-sm">
              <IconInstagram size={18} />
              Instagram
            </a>
          ) : null}
          {s.whatsapp ? (
            <a href={whatsappLink(s.whatsapp, 'Hi Mehrora, I need help choosing a piece.')} target="_blank" rel="noopener noreferrer" className="btn btn-tonal-dark btn-sm">
              <IconWhatsapp size={18} />
              WhatsApp
            </a>
          ) : null}
        </div>
      </div>
    </Drawer>
  );
}
