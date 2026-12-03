import type { MetadataRoute } from 'next';
import { site } from '@/config/site';
import { categoryMeta } from '@/data/meta';
import { getPublicData } from '@/server/public';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { catalog } = await getPublicData();
  const now = new Date();
  const paths = ['', '/walk', '/shop', ...Object.keys(categoryMeta).map((c) => `/shop/${c}`), ...catalog.products.map((p) => `/product/${p.slug}`), '/contact', '/track'];
  return paths.map((p) => ({ url: `${site.url}${p}`, lastModified: now }));
}
