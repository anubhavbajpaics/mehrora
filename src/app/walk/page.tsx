import type { Metadata } from 'next';
import { WalkLoader } from '@/components/walk/WalkLoader';

export const metadata: Metadata = {
  title: 'Walk the shop',
  description: 'Step inside the Mehrora shop. Walk the rooms, pick pieces off the shelves and ask Meera at the counter.',
};

export default function WalkPage() {
  return <WalkLoader />;
}
