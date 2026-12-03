import type { Metadata } from 'next';
import { Suspense } from 'react';
import { TrackView } from '@/components/track/TrackView';

export const metadata: Metadata = { title: 'Track your order', description: 'Follow your Mehrora order with your order number and mobile number.' };

export default function Page() {
  return (
    <Suspense fallback={<div className="container-x min-h-[60vh] pt-12" aria-busy="true" />}>
      <TrackView />
    </Suspense>
  );
}
