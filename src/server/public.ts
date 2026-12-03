import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache';
import { dbMode } from './db';
import { loadPublicData, samplePublicData, type PublicData } from './store';

const cached = unstable_cache(loadPublicData, ['mr-public-v1'], { tags: ['catalog'], revalidate: 60 });

/**
 * What every visitor sees: the catalogue + settings, cached for a minute and refreshed the moment the admin saves.
 * Bump the key if the shape of the data ever changes (entries survive deployments).
 *
 *  - With no database the sample shop is returned directly and never stored in the shared cache, so it can never be
 *    served after a database is connected.
 *  - If the database cannot be read this throws. The cache does not remember errors, and Next.js keeps showing the last
 *    good page while it tries again on the next visit. While building, a hiccup falls back to the sample shop so a
 *    deploy never fails because of it.
 */
export async function getPublicData(): Promise<PublicData> {
  if (dbMode() === 'none') return loadPublicData();
  try {
    return await cached();
  } catch (e) {
    if (process.env.NEXT_PHASE === 'phase-production-build') return samplePublicData();
    throw e;
  }
}

export function refreshSite() {
  revalidateTag('catalog', { expire: 0 });
  revalidatePath('/', 'layout');
}
