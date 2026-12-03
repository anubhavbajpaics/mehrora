'use client';

import Link from 'next/link';
import { footerNav } from '@/data/nav';
import { site } from '@/config/site';
import { whatsappLink } from '@/lib/order';
import { useSettings } from '@/store/catalog';
import { IconArch, IconInstagram, IconWhatsapp } from '@/components/ui/Icon';
import { NewsletterForm } from './NewsletterForm';

export function Footer() {
  const s = useSettings();
  return (
    <footer className="on-dark has-bar bg-night text-pearl">
      <div className="container-x pb-8 pt-16 md:pt-24">
        <div className="grid gap-14 lg:grid-cols-[1.25fr_1fr]">
          <div>
            <p className="font-display text-[clamp(3.2rem,9vw,7.5rem)] leading-[0.9] tracking-[0.12em] text-gold-hi">MEHRORA</p>
            <p className="mt-5 max-w-[34ch] font-display text-[clamp(1.5rem,3vw,2.1rem)] leading-tight text-moon">{site.voice}</p>
            <Link href="/walk" className="btn btn-gold btn-lg mt-9">
              <IconArch size={22} />
              Go to shop
            </Link>
          </div>
          <div>
            <p className="text-[1.0625rem] font-semibold">{s.welcomePercent}% off your first order</p>
            <p className="micro mt-1">Join the list for new arrivals and offers. We write rarely.</p>
            <NewsletterForm className="mt-5" source="footer" dark />
          </div>
        </div>

        <div className="rule-gem mt-16" />

        <div className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {footerNav.map((g) => (
            <nav key={g.title} aria-label={g.title}>
              <p className="text-[0.8125rem] font-bold text-gold">{g.title}</p>
              <ul className="mt-3 space-y-0.5">
                {g.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="inline-block py-1.5 text-[0.975rem] text-moon transition-colors hover:text-pearl">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
          <div>
            <p className="text-[0.8125rem] font-bold text-gold">Talk to us</p>
            <ul className="mt-3 space-y-1.5 text-[0.975rem] text-moon">
              {s.email ? (
                <li>
                  <a href={`mailto:${s.email}`} className="inline-block py-1 transition-colors hover:text-pearl">
                    {s.email}
                  </a>
                </li>
              ) : null}
              {s.phone ? (
                <li>
                  <a href={`tel:${s.phone.replace(/\s/g, '')}`} className="inline-block py-1 transition-colors hover:text-pearl">
                    {s.phone}
                  </a>
                </li>
              ) : null}
              {s.hours ? <li className="max-w-[24ch] leading-snug">{s.hours}</li> : null}
            </ul>
          </div>
          <div>
            <p className="text-[0.8125rem] font-bold text-gold">Follow</p>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {s.instagram ? (
                <a href={s.instagram} target="_blank" rel="noopener noreferrer" className="btn btn-tonal-dark btn-sm">
                  <IconInstagram size={18} />
                  {site.instagramHandle}
                </a>
              ) : null}
              {s.whatsapp ? (
                <a href={whatsappLink(s.whatsapp, 'Hi Mehrora!')} target="_blank" rel="noopener noreferrer" className="btn btn-tonal-dark btn-sm">
                  <IconWhatsapp size={18} />
                  WhatsApp
                </a>
              ) : null}
            </div>
            <p className="micro mt-5 max-w-[26ch]">Pay on delivery or by UPI and card link. Delivered across India.</p>
          </div>
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-line pt-6 text-[0.8125rem] text-moon">
          <p>© {new Date().getFullYear()} Mehrora. All rights reserved.</p>
          <p>
            <Link href="/admin" className="link-quiet">
              Staff sign in
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
