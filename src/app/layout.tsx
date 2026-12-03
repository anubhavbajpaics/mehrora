import type { Metadata, Viewport } from 'next';
import './globals.css';
import { site } from '@/config/site';
import { getPublicData } from '@/server/public';
import { CatalogProvider } from '@/store/catalog';
import { GemSprite } from '@/components/art/GemSprite';
import { StoreBoot } from '@/components/layout/StoreBoot';
import { Announcement } from '@/components/layout/Announcement';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { MobileMenu } from '@/components/layout/MobileMenu';
import { MobileBar } from '@/components/layout/MobileBar';
import { CartDrawer } from '@/components/cart/CartDrawer';
import { SearchOverlay } from '@/components/search/SearchOverlay';
import { Toaster } from '@/components/ui/Toaster';

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} | ${site.tagline}`, template: `%s | ${site.name}` },
  description: site.description,
  applicationName: site.name,
  openGraph: {
    type: 'website',
    siteName: site.name,
    title: `${site.name} | ${site.tagline}`,
    description: site.description,
    locale: 'en_IN',
    images: [{ url: '/og.jpg', width: 1200, height: 630, alt: 'Mehrora, walk-in jewellery shop' }],
  },
  twitter: { card: 'summary_large_image', images: ['/og.jpg'] },
  icons: { icon: '/icon.svg' },
};

export const viewport: Viewport = {
  themeColor: '#16120f',
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const data = await getPublicData();
  const org = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: site.name,
    url: site.url,
    logo: `${site.url}/icon.svg`,
    sameAs: [data.settings.instagram].filter(Boolean),
  };
  return (
    <html lang="en-IN">
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(org) }} />
        <CatalogProvider data={data}>
          <GemSprite />
          <StoreBoot />
          <Announcement />
          <Header />
          <main id="main">{children}</main>
          <Footer />
          <MobileMenu />
          <MobileBar />
          <CartDrawer />
          <SearchOverlay />
          <Toaster />
        </CatalogProvider>
      </body>
    </html>
  );
}
