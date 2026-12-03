'use client';

import Link from 'next/link';
import { Accordion } from '@/components/ui/Accordion';
import { IconInstagram, IconMail, IconPhone, IconWhatsapp } from '@/components/ui/Icon';
import { site } from '@/config/site';
import { formatPrice } from '@/lib/format';
import { whatsappLink } from '@/lib/order';
import { useSettings } from '@/store/catalog';

export function ContactView() {
  const s = useSettings();
  const ways = [
    s.whatsapp ? { icon: IconWhatsapp, title: 'WhatsApp', line: 'The quickest way to reach us', href: whatsappLink(s.whatsapp, 'Hi Mehrora, I need help choosing a piece.'), ext: true } : null,
    s.email ? { icon: IconMail, title: 'Email', line: s.email, href: `mailto:${s.email}`, ext: false } : null,
    s.phone ? { icon: IconPhone, title: 'Call', line: s.phone, href: `tel:${s.phone.replace(/\s/g, '')}`, ext: false } : null,
    s.instagram ? { icon: IconInstagram, title: 'Instagram', line: site.instagramHandle, href: s.instagram, ext: true } : null,
  ].filter(Boolean) as { icon: typeof IconMail; title: string; line: string; href: string; ext: boolean }[];

  return (
    <div className="container-x pb-24 pt-10 md:pt-16">
      <h1 className="display-l max-w-[14ch]">We are here to help</h1>
      <p className="lead mt-5 max-w-[52ch]">Ask about a piece, a size, a gift or an order. {s.hours ? `We reply ${s.hours.charAt(0).toLowerCase()}${s.hours.slice(1)}.` : ''}</p>

      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ways.map((w) => (
          <li key={w.title}>
            <a
              href={w.href}
              {...(w.ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className="group flex h-full flex-col gap-3 rounded-[1.5rem] bg-veil p-6 transition-colors hover:bg-night hover:text-pearl"
            >
              <w.icon size={26} className="text-gold-deep transition-colors group-hover:text-gold" />
              <span className="font-semibold">{w.title}</span>
              <span className="micro !text-current opacity-75">{w.line}</span>
            </a>
          </li>
        ))}
      </ul>

      <div className="mt-20 grid gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-24">
        <div className="space-y-12">
          <section id="shipping" className="scroll-mt-28">
            <h2 className="display-m text-[2rem]">Shipping and returns</h2>
            <ul className="mt-5 list-disc space-y-2.5 pl-5 text-[1.0125rem] text-muted">
              <li>
                Delivery in {s.deliveryDays[0]} to {s.deliveryDays[1]} working days, anywhere in India.
              </li>
              <li>
                Free shipping on any {s.freeShipMinItems} pieces. Otherwise shipping is {formatPrice(s.deliveryFee)}.
              </li>
              <li>
                {s.autoDiscountPercent}% off when your pieces add up to {formatPrice(s.autoDiscountMin)} or more.
              </li>
              {s.codEnabled ? <li>Cash on delivery on orders up to {formatPrice(s.codMax)}.</li> : null}
              <li>Pay by UPI or card with a secure link we send on WhatsApp.</li>
              <li>Return an unused piece in its original packaging within {s.returnDays} days of delivery.</li>
            </ul>
            <Link href="/track" className="btn btn-tonal btn-sm mt-6">
              Track your order
            </Link>
          </section>

          <section id="care" className="scroll-mt-28">
            <h2 className="display-m text-[2rem]">Looking after your jewellery</h2>
            <p className="mt-5 max-w-[56ch] text-[1.0125rem] leading-[1.75] text-muted">
              Artificial jewellery keeps its shine longer with a little care. Put it on last and take it off first. Keep it away from water, perfume and sweat, and store each piece in its own pouch. Wipe with a soft dry cloth.
            </p>
          </section>

          {s.address.length ? (
            <section>
              <h2 className="display-m text-[2rem]">Visit</h2>
              <address className="mt-5 not-italic leading-relaxed text-muted">
                {s.address.map((l) => (
                  <span key={l} className="block">
                    {l}
                  </span>
                ))}
                {s.hours ? <span className="mt-3 block">{s.hours}</span> : null}
              </address>
            </section>
          ) : null}
        </div>

        <section id="faq" className="scroll-mt-28">
          <h2 className="display-m text-[2rem]">Questions people ask</h2>
          <div className="mt-6">
            <Accordion
              defaultOpen={['real']}
              items={[
                { value: 'real', title: 'Is this real gold?', content: <p>No. Mehrora is premium artificial jewellery: gold-tone and silver-tone plating over a base metal, set with crystals, glass and pearl-effect beads. That is why it costs a fraction of fine jewellery.</p> },
                { value: 'walk', title: 'What is the walk-in shop?', content: <p>A 3D version of our showroom. Tap Go to shop, walk the rooms, tap a piece to see the price and colours, and add it to your bag. Meera at the counter can suggest a gift.</p> },
                { value: 'delivery', title: 'How long does delivery take?', content: <p>{s.deliveryDays[0]} to {s.deliveryDays[1]} working days across India. You can follow your parcel on the Track your order page.</p> },
                { value: 'offer', title: 'How do the offers work?', content: <p>Shop for {formatPrice(s.autoDiscountMin)} or more and {s.autoDiscountPercent}% comes off automatically. Join the newsletter and use {s.welcomeCode} for {s.welcomePercent}% off your first order. Offers do not add together: you always get the better one.</p> },
                { value: 'pay', title: 'How can I pay?', content: <p>{s.codEnabled ? `Cash on delivery up to ${formatPrice(s.codMax)}, or ` : ''}UPI, card or net banking through a payment link we send you on WhatsApp right after you order.</p> },
                { value: 'return', title: 'Can I return a piece?', content: <p>Yes, within {s.returnDays} days of delivery, if it is unused and in its original packaging. Message us and we will arrange it.</p> },
              ]}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
