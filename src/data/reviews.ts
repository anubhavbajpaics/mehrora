import type { Review } from './types';

/**
 * SAMPLE REVIEWS – placeholder text so the UI can be designed and tested.
 * Replace with real customer reviews from your backend before launch.
 */
export const sampleReviews: Review[] = [
  { id: 'r1', name: 'Anika R.', city: 'Mumbai', rating: 5, title: 'Even prettier in person', body: 'It arrived in a beautiful box and looks far better than the photos. The finish is flawless and it feels solid on the hand.', date: '2026-09-12', verified: true },
  { id: 'r2', name: 'Priya S.', city: 'Bengaluru', rating: 5, title: 'Wore it straight out of the box', body: 'Fits perfectly, and the sizing guide was accurate. I have had three comments in a week.', date: '2026-08-29', verified: true },
  { id: 'r3', name: 'Meera K.', city: 'Delhi', rating: 4, title: 'Lovely, but arrived a day late', body: 'The piece itself is excellent and well made. Delivery took a day longer than promised, though support kept me informed throughout.', date: '2026-08-03', verified: true },
  { id: 'r4', name: 'Sana A.', city: 'Hyderabad', rating: 5, title: 'A gift that landed well', body: 'Bought this as an anniversary gift. The packaging made it feel special and she has not taken it off since.', date: '2026-07-21', verified: true },
  { id: 'r5', name: 'Rhea D.', city: 'Pune', rating: 5, title: 'Quality you can feel', body: 'Comfortable, light and the stone catches the light from every angle. Worth the price.', date: '2026-07-02', verified: false },
  { id: 'r6', name: 'Kavya N.', city: 'Chennai', rating: 4, title: 'Beautiful, runs slightly small', body: 'I went up half a size from my usual and it is perfect now. The metal tone is exactly as pictured.', date: '2026-06-14', verified: true },
  { id: 'r7', name: 'Ishaan M.', city: 'Jaipur', rating: 5, title: 'Wedding day piece', body: 'Ordered for my wife for a family wedding. It arrived in a proper gift box and looked wonderful in the photographs.', date: '2026-05-30', verified: true },
  { id: 'r8', name: 'Tara B.', city: 'Kolkata', rating: 5, title: 'Looks like it costs more', body: 'Simple, clean and well proportioned. It sits where it should and does not slide around.', date: '2026-05-08', verified: true },
];

/** Deterministic pick so each product shows a stable, varied set of sample reviews. */
export function reviewsFor(slug: string, count = 6): Review[] {
  let h = 0;
  for (let i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) >>> 0;
  const start = h % sampleReviews.length;
  return Array.from({ length: Math.min(count, sampleReviews.length) }, (_, i) => sampleReviews[(start + i) % sampleReviews.length]);
}

/** Star distribution for the summary bars (sample). */
export function ratingBreakdown(rating: number, total: number) {
  const five = Math.round(total * Math.min(0.92, Math.max(0.55, (rating - 3.9) * 0.82)));
  const four = Math.round((total - five) * 0.68);
  const three = Math.round((total - five - four) * 0.6);
  const two = Math.round((total - five - four - three) * 0.5);
  const one = Math.max(0, total - five - four - three - two);
  return [
    { stars: 5, count: five },
    { stars: 4, count: four },
    { stars: 3, count: three },
    { stars: 2, count: two },
    { stars: 1, count: one },
  ];
}
