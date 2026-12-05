'use client';

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { IconArrowLeft, IconBag, IconClose, IconPin, IconSparkle } from '@/components/ui/Icon';
import { roomThemes } from '@/data/meta';
import { cn } from '@/lib/cn';
import type { HoverInfo, Pose } from './engine';
import { FloorPlan } from './FloorPlan';
import type { Layout } from './layout';

const hudBase = 'h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-night/80 text-[0.9375rem] font-medium text-pearl ring-1 ring-gold/30 backdrop-blur-md transition-colors hover:bg-night focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-hi';
export const hudBtn = `${hudBase} inline-flex px-3.5 sm:px-4`;
const hudIcon = `${hudBase} inline-flex w-11 justify-center`;

/* ───────────────────────────── top bar ───────────────────────────── */

export function TopBar({ onLeave, roomName, roomColor, bagCount, onBag, chatOpen, onChat, onMap, onHelp, mapOpen }: { onLeave: () => void; roomName: string; roomColor: string | null; bagCount: number; onBag: () => void; chatOpen: boolean; onChat: () => void; onMap: () => void; onHelp: () => void; mapOpen: boolean }) {
  const pill = (
    <>
      <span className="h-2.5 w-2.5 shrink-0 rotate-45" style={{ background: roomColor ?? '#E3B865' }} aria-hidden="true" />
      <span className="font-display truncate text-lg leading-none">{roomName}</span>
    </>
  );
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 p-3 sm:p-4">
      <div className="flex items-start justify-between gap-2">
        <button type="button" onClick={onLeave} className={cn(hudBtn, 'pointer-events-auto')}>
          <IconArrowLeft size={18} />
          <span className="hidden sm:inline">Leave shop</span>
          <span className="sm:hidden">Leave</span>
        </button>
        <div className={cn('pointer-events-none mt-1.5 hidden min-w-0 items-center gap-2.5 rounded-full bg-night/75 px-5 py-2 text-pearl ring-1 ring-gold/30 backdrop-blur-md transition-opacity duration-500 sm:flex', !roomName && 'opacity-0')} role="status" aria-live="polite">
          {pill}
        </div>
        <div className="pointer-events-auto flex items-center gap-2">
          <button type="button" onClick={onMap} aria-pressed={mapOpen} className={cn(hudIcon, 'sm:!hidden')} aria-label="Rooms and map">
            <IconPin size={20} />
          </button>
          <button type="button" onClick={onChat} aria-pressed={chatOpen} className={cn(hudBtn, chatOpen && '!bg-gold !text-night')}>
            <IconSparkle size={18} />
            <span>Ask Meera</span>
          </button>
          <button type="button" onClick={onHelp} className={cn(hudBase, 'hidden w-11 justify-center sm:inline-flex')} aria-label="How to walk around">
            <span aria-hidden="true" className="font-display text-lg leading-none">
              ?
            </span>
          </button>
          <button type="button" onClick={onBag} className={cn(hudIcon, 'relative')} aria-label={`Open your bag, ${bagCount} ${bagCount === 1 ? 'piece' : 'pieces'}`}>
            <IconBag size={22} />
            {bagCount > 0 ? <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[0.6875rem] font-bold leading-none text-night">{bagCount}</span> : null}
          </button>
        </div>
      </div>
      <div className="pointer-events-none mt-2 inline-flex max-w-full items-center gap-2 bg-night/70 px-3 py-1.5 text-pearl backdrop-blur-md sm:hidden" role="status">
        {pill}
      </div>
    </div>
  );
}

/* ───────────────────────────── helper card ───────────────────────────── */

export function HelpCard({ onClose }: { onClose: () => void }) {
  const rows: [string, string][] = [
    ['Walk', 'Tap the floor or a wall'],
    ['Look around', 'Drag the picture, or tap the round arrows'],
    ['Open a piece', 'Tap it on the shelf'],
    ['Posters and signs', 'Tap them to see the pieces'],
    ['Go to a room', 'Tap its name at the bottom'],
    ['On a keyboard', 'W A S D or the arrow keys, Esc to step back'],
  ];
  return (
    <div className="absolute right-3 top-[4.25rem] z-30 w-[min(21rem,calc(100vw-1.5rem))] bg-pearl p-5 text-night shadow-xl sm:right-4" role="dialog" aria-label="How to walk around">
      <div className="flex items-start justify-between gap-4">
        <h2 className="font-display text-xl">Walking around</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="-m-2 p-2 text-dusk hover:text-night">
          <IconClose size={18} />
        </button>
      </div>
      <dl className="mt-3 divide-y divide-mist text-[0.9375rem]">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[7.5rem_1fr] gap-3 py-2">
            <dt className="font-medium">{k}</dt>
            <dd className="text-dusk">{v}</dd>
          </div>
        ))}
      </dl>
      <a href="/shop" className="link-u mt-3 inline-block text-[0.9375rem]">
        Prefer a plain list? Browse all jewellery
      </a>
    </div>
  );
}

/* ───────────────────────────── minimap and room list ───────────────────────────── */

function PlayerMarker({ pose }: { pose: Pose }) {
  return (
    <g transform={`translate(${pose.x} ${pose.z}) rotate(${(-pose.yaw * 180) / Math.PI})`} pointerEvents="none">
      <path d="M0 -3.4 L2.2 0.6 L-2.2 0.6 Z" fill="#ffffff" opacity={0.9} />
      <circle r={1.15} fill="#B3123C" stroke="#ffffff" strokeWidth={0.4} />
    </g>
  );
}

export function MapCard({ layout, subscribe, onRoom, onClose, sheet }: { layout: Layout; subscribe: (fn: (p: Pose) => void) => () => void; onRoom: (roomId: string) => void; onClose?: () => void; sheet?: boolean }) {
  const [pose, setPose] = useState<Pose>({ x: layout.intro.x, z: layout.intro.z, yaw: 0, room: -1 });
  useEffect(() => subscribe(setPose), [subscribe]);
  const current = pose.room >= 0 ? layout.rooms[pose.room]?.room.id : null;
  return (
    <section className={cn('bg-pearl text-night', sheet ? 'max-h-[72vh] overflow-y-auto p-4 pb-6' : 'max-h-[calc(100vh-7rem)] w-[15rem] overflow-y-auto p-3 shadow-xl')} aria-label="Shop map">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg">Shop map</h2>
        {onClose ? (
          <button type="button" onClick={onClose} aria-label="Close map" className="-m-2 p-2 text-dusk hover:text-night">
            <IconClose size={18} />
          </button>
        ) : null}
      </div>
      <FloorPlan layout={layout} selectedRoomId={current} onRoomClick={(r) => onRoom(r.id)} units={false} labels={false} counts={false} className={cn('mt-2 w-full bg-veil', sheet ? 'max-h-[32vh]' : 'max-h-[11rem]')} title="Plan of the shop. Choose a room to walk there.">
        <PlayerMarker pose={pose} />
      </FloorPlan>
      <ul className="mt-3 grid gap-1">
        {layout.rooms.map((r) => {
          const n = r.units.reduce((a, u) => a + u.slots.filter((s) => s.product).length, 0);
          const on = current === r.room.id;
          return (
            <li key={r.room.id}>
              <button type="button" onClick={() => onRoom(r.room.id)} aria-current={on ? 'true' : undefined} className={cn('flex w-full items-center gap-3 px-2.5 py-1.5 text-left text-[0.9375rem] transition-colors hover:bg-veil', on && 'bg-veil font-medium')}>
                <span className="h-3 w-3 shrink-0 rotate-45" style={{ background: roomThemes[r.room.theme].accent }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{r.room.name}</span>
                <span className="tnum text-sm text-dusk">{n}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ───────────────────────────── room bar ───────────────────────────── */

/** One tap to be walked into any room: the names sit along the bottom of the picture. */
export function RoomBar({ layout, current, onRoom, onCounter }: { layout: Layout; current: string | null; onRoom: (roomId: string) => void; onCounter: () => void }) {
  const chip = 'pointer-events-auto inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-[0.9375rem] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-gold-hi';
  return (
    <nav aria-label="Rooms" className="pointer-events-none absolute inset-x-0 bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+4.5rem))] z-20 flex justify-center px-3 sm:bottom-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-28">
      <ul className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-night/75 p-1 ring-1 ring-gold/30 backdrop-blur-md [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {layout.rooms.map((r) => {
          const on = current === r.room.id;
          return (
            <li key={r.room.id} className="shrink-0">
              <button type="button" onClick={() => onRoom(r.room.id)} aria-current={on ? 'true' : undefined} className={cn(chip, on ? 'bg-pearl text-night' : 'text-pearl hover:bg-pearl/15')}>
                <span className="h-2.5 w-2.5 shrink-0 rotate-45" style={{ background: roomThemes[r.room.theme].accent }} aria-hidden="true" />
                {r.room.name.split(' ')[0]}
              </button>
            </li>
          );
        })}
        <li className="shrink-0">
          <button type="button" onClick={onCounter} className={cn(chip, 'text-gold-hi hover:bg-pearl/15')}>
            <IconSparkle size={16} />
            Counter
          </button>
        </li>
      </ul>
    </nav>
  );
}

/* ───────────────────────────── turn arrows ───────────────────────────── */

const TURN_STEP = 0.95; // radians, about 55 degrees

/** Two round arrows to look left and right. Tap for one step, hold to keep turning. Walking is done by tapping the floor. */
export function TurnPad({ onTurn }: { onTurn: (rad: number) => void }) {
  const timer = useRef<number | null>(null);
  const stop = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      window.clearInterval(timer.current);
      timer.current = null;
    }
  };
  useEffect(() => stop, []);
  const press = (dir: 1 | -1) => (e: ReactPointerEvent) => {
    e.preventDefault();
    stop();
    onTurn(dir * TURN_STEP);
    timer.current = window.setTimeout(() => {
      timer.current = window.setInterval(() => onTurn(dir * TURN_STEP), 250);
    }, 360);
  };
  const btn = 'pointer-events-auto absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-20 grid h-12 w-12 sm:h-14 sm:w-14 touch-none select-none place-items-center rounded-full bg-night/65 text-pearl ring-1 ring-pearl/35 backdrop-blur-sm transition-colors hover:bg-night active:bg-gold active:text-night focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-moon';
  return (
    <>
      <button type="button" aria-label="Look left" className={cn(btn, 'left-4 sm:left-6')} onPointerDown={press(1)} onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop} onClick={(e) => e.detail === 0 && onTurn(TURN_STEP)} onContextMenu={(e) => e.preventDefault()}>
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
        </svg>
      </button>
      <button type="button" aria-label="Look right" className={cn(btn, 'right-4 sm:right-6')} onPointerDown={press(-1)} onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop} onClick={(e) => e.detail === 0 && onTurn(-TURN_STEP)} onContextMenu={(e) => e.preventDefault()}>
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
          <path d="M21 3v5h-5" />
        </svg>
      </button>
    </>
  );
}

/* ───────────────────────────── small things ───────────────────────────── */

export function HoverLabel({ info, labelRef }: { info: HoverInfo | null; labelRef: React.RefObject<HTMLDivElement | null> }) {
  return (
    <div ref={labelRef} className="pointer-events-none absolute left-0 top-0 z-10 will-change-transform" aria-hidden="true">
      {info ? (
        <div className="mb-2 max-w-[16rem] bg-pearl px-3 py-2 text-night shadow-lg">
          <p className="font-display text-base leading-tight">{info.title}</p>
          {info.sub || info.warn ? (
            <p className="tnum mt-0.5 text-sm text-dusk">
              {info.sub}
              {info.warn ? <span className="ml-2 text-ruby">{info.warn}</span> : null}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function Hint({ children, show }: { children: ReactNode; show: boolean }) {
  return (
    <div className={cn('pointer-events-none absolute inset-x-0 bottom-[max(9.75rem,calc(env(safe-area-inset-bottom)+8.75rem))] z-10 flex justify-center px-4 transition-opacity duration-700 sm:bottom-[max(5rem,calc(env(safe-area-inset-bottom)+4rem))]', show ? 'opacity-100' : 'opacity-0')} aria-hidden={!show}>
      <p className="bg-night/75 px-4 py-2.5 text-center text-[0.9375rem] text-pearl backdrop-blur-md">{children}</p>
    </div>
  );
}

/** Shared frame for the side panel (desktop) / bottom sheet (phone). */
export const panelShell = 'walk-panel absolute z-20 flex flex-col overflow-hidden bg-pearl text-night shadow-2xl max-md:inset-x-0 max-md:bottom-0 max-md:max-h-[58vh] md:bottom-4 md:right-4 md:top-[4.75rem] md:w-[26rem]';
