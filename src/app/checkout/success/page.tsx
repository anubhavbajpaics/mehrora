import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SuccessView } from '@/components/checkout/SuccessView';

export const metadata: Metadata = { title: 'Order confirmed', robots: { index: false } };

export default function Page() {
  return (
    <Suspense fallback={<div className="container-x min-h-[60vh] pt-12" aria-busy="true" />}>
      <SuccessView />
    </Suspense>
  );
}
