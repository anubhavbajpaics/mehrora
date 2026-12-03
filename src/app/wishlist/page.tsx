import type { Metadata } from 'next';
import { WishlistPage } from '@/components/wishlist/WishlistPage';

export const metadata: Metadata = { title: 'Your wishlist', robots: { index: false } };

export default function Page() {
  return <WishlistPage />;
}
