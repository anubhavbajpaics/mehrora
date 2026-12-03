import type { Metadata } from 'next';
import { Home } from '@/components/home/Home';
import { site } from '@/config/site';

export const metadata: Metadata = {
  title: { absolute: `${site.name} | ${site.tagline}` },
  description: 'Premium artificial jewellery for women and men. Walk through the 3D shop or browse earrings, necklaces, bracelets, chains and watches. Cash on delivery across India.',
};

export default function HomePage() {
  return <Home />;
}
