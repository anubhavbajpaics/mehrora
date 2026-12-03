'use client';

import dynamic from 'next/dynamic';
import { Suspense } from 'react';
import { WalkSplash } from './WalkSplash';

const WalkShop = dynamic(() => import('./WalkShop'), { ssr: false, loading: () => <WalkSplash /> });

export function WalkLoader() {
  return (
    <Suspense fallback={<WalkSplash />}>
      <WalkShop />
    </Suspense>
  );
}
