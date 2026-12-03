import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ShopClient } from '@/components/shop/ShopClient';
import { categoryMeta } from '@/data/meta';
import type { Category } from '@/data/types';

const categories = Object.keys(categoryMeta) as Category[];

export const dynamicParams = false;
export function generateStaticParams() {
  return categories.map((category) => ({ category }));
}

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await params;
  const meta = categoryMeta[category as Category];
  if (!meta) return {};
  return { title: meta.name, description: `${meta.line} Shop ${meta.name.toLowerCase()} from Mehrora. Premium artificial jewellery delivered across India, with cash on delivery.` };
}

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  if (!categories.includes(category as Category)) notFound();
  return (
    <Suspense fallback={<div className="container-x min-h-[60vh] pt-12" aria-busy="true" />}>
      <ShopClient category={category as Category} />
    </Suspense>
  );
}
