/**
 * A few pieces share a kind but are drawn differently (a full-eternity band, a halo stud, a
 * sunburst kada…). The variant name is looked up by slug so the data files stay presentation-free.
 */
const BY_SLUG: Record<string, string> = {
  'sitara-pave-band': 'full',
  'noor-halo-studs': 'halo',
  'surya-kada': 'sunburst',
  'jharokha-bangle': 'arches',
};

export const variantFor = (slug: string): string | undefined => BY_SLUG[slug];
