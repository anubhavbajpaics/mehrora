import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductPage } from '@/components/product/ProductPage';
import { site } from '@/config/site';
import { materialLine, productBySlug } from '@/data/model';
import { getPublicData } from '@/server/public';

// Pieces are rendered on first visit and then cached; saving in the admin refreshes them (server/public.ts).
export const dynamicParams = true;
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { catalog } = await getPublicData();
  const p = productBySlug(catalog.products, slug);
  if (!p) return { title: 'Jewellery' };
  const description = `${p.short} ${materialLine(p)}.`;
  return {
    title: p.name,
    description,
    alternates: { canonical: `/product/${p.slug}` },
    openGraph: { title: p.name, description, type: 'website', ...(p.image ? { images: [{ url: p.image }] } : {}) },
  };
}

export default async function ProductRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { catalog, settings } = await getPublicData();
  const product = productBySlug(catalog.products, slug);
  if (!product) notFound();
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.short,
    sku: product.id,
    brand: { '@type': 'Brand', name: site.name },
    ...(product.image ? { image: product.image } : {}),
    ...(settings.showReviews && product.reviews > 0 ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: product.rating, reviewCount: product.reviews } } : {}),
    offers: {
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: product.price,
      availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: `${site.url}/product/${product.slug}`,
    },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <ProductPage slug={slug} />
    </>
  );
}
