'use client';

import { Button } from '@/components/ui/Button';
import { IconArch } from '@/components/ui/Icon';

/** Shown inside the page frame when a page cannot load, for example while the database wakes up. */
export default function PageError({ retry, reset }: { error: unknown; retry?: () => void; reset?: () => void }) {
  return (
    <section className="container-x section-y">
      <div className="mx-auto grid max-w-5xl items-center gap-x-16 gap-y-10 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)]">
        <div className="mx-auto w-[min(56vw,16rem)] md:w-full md:max-w-xs">
          <div className="niche niche-lg velvet relative aspect-[4/5]">
            <div className="absolute inset-0 grid place-items-center text-gold">
              <IconArch size={72} />
            </div>
            <div className="absolute inset-x-0 bottom-0 h-1/4 bg-[linear-gradient(to_top,rgb(0_0_0/0.35),transparent)]" />
          </div>
        </div>
        <div>
          <h1 className="display-m">This page did not load</h1>
          <p className="lead mt-4 max-w-[40ch]">That was on our side, not yours. Your bag is safe. Try again in a moment, or carry on from the shop.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button variant="gold" size="lg" onClick={() => (retry ?? reset)?.()}>
              Try again
            </Button>
            <Button href="/shop" variant="tonal" size="lg">
              Browse all jewellery
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
