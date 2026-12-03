'use client';

import { useEffect } from 'react';
import { useUI, type HeaderTone as Tone } from '@/store';

/**
 * Drop this into any page whose first section is dark (a night hero).
 * The header stays transparent with light text until the person scrolls.
 *
 *   <HeaderTone tone="dark" />
 */
export function HeaderTone({ tone = 'dark' }: { tone?: Tone }) {
  const set = useUI((s) => s.setHeaderTone);
  useEffect(() => {
    set(tone);
    return () => set('light');
  }, [tone, set]);
  return null;
}
