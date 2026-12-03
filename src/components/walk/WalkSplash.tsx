import { BrilliantMark } from '@/components/art/Brand';

export function WalkSplash({ note = 'Opening the shop' }: { note?: string }) {
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-night text-pearl" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-5">
        <BrilliantMark className="h-14 w-14 animate-pulse text-moon" />
        <p className="micro text-moon">{note}</p>
      </div>
    </div>
  );
}
