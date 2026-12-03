import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { IconArch } from '@/components/ui/Icon';
import { categoryMeta } from '@/data/meta';
import type { Category } from '@/data/types';

export default function NotFound() {
  return (
    <section className="container-x section-y">
      <div className="mx-auto grid max-w-5xl items-center gap-x-16 gap-y-10 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)]">
        <div className="mx-auto w-[min(56vw,16rem)] md:w-full md:max-w-xs">
          {/* An empty display arch: the piece you were looking for is not on this shelf. */}
          <div className="niche niche-lg velvet relative aspect-[4/5]">
            <div className="absolute inset-0 grid place-items-center text-gold">
              <IconArch size={72} />
            </div>
            <div className="absolute inset-x-0 bottom-0 h-1/4 bg-[linear-gradient(to_top,rgb(0_0_0/0.35),transparent)]" />
          </div>
        </div>
        <div>
          <h1 className="display-m">Nothing on this shelf</h1>
          <p className="lead mt-4 max-w-[40ch]">The link may be old, or the piece may no longer be made. Try a search, or start from one of these.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button href="/walk" variant="gold" size="lg">
              <IconArch size={20} />
              Go to shop
            </Button>
            <Button href="/shop" variant="tonal" size="lg">
              Browse all jewellery
            </Button>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-1">
            {(Object.keys(categoryMeta) as Category[]).map((c) => (
              <li key={c}>
                <Link href={`/shop/${c}`} className="link-u inline-block py-1.5">
                  {categoryMeta[c].name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
