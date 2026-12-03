import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ShopClient } from '@/components/shop/ShopClient';

export const metadata: Metadata = {
  title: 'Shop all jewellery',
  description: 'Earrings, necklaces, bracelets, chains, watches and rings for women and men. Filter by colour, finish and price. Free shipping on any two pieces.',
};

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="container-x min-h-[60vh] pt-12" aria-busy="true" />}>
      <ShopClient />
    </Suspense>
  );
}
