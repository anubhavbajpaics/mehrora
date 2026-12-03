'use client';

import Link from 'next/link';
import { useSettings } from '@/store/catalog';

/** The thin bar above the header. The words come from the admin (Settings). */
export function Announcement() {
  const { announcement } = useSettings();
  if (!announcement) return null;
  return (
    <div className="on-dark bg-night px-4 py-2 text-center text-[0.8125rem] font-medium text-moon">
      <p className="mx-auto max-w-4xl">
        {announcement}{' '}
        <Link href="/walk" className="link-u whitespace-nowrap font-semibold text-gold-hi">
          Go to shop
        </Link>
      </p>
    </div>
  );
}
