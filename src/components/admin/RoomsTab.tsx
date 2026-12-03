'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { ChoiceGroup } from '@/components/ui/Field';
import { IconArrowUpRight, IconChevronDown, IconChevronUp, IconPlus } from '@/components/ui/Icon';
import { roomThemes } from '@/data/meta';
import { MAX_ISLANDS, MAX_ROOMS, MAX_WALL_UNITS, roomFreeUnits, shelfCapacity } from '@/data/model';
import type { CatalogState, Room, RoomTheme, Shelf, ShelfType } from '@/data/types';
import { cn } from '@/lib/cn';
import { useUI } from '@/store';
import { deleteRoom, deleteShelf, moveRoom, moveShelf, upsertRoom, upsertShelf } from '@/store/admin';
import { FloorPlan } from '@/components/walk/FloorPlan';
import { buildLayout } from '@/components/walk/layout';
import { ConfirmButton, Empty, FormError, IconBtn, panel } from './ui';

const themes = Object.keys(roomThemes) as RoomTheme[];

function RoomForm({ room, onDone }: { room?: Room; onDone: (id?: string) => void }) {
  const toast = useUI((s) => s.toast);
  const [name, setName] = useState(room?.name ?? '');
  const [line, setLine] = useState(room?.line ?? '');
  const [theme, setTheme] = useState<RoomTheme>(room?.theme ?? 'rose');
  const [error, setError] = useState('');
  return (
    <form
      className={cn(panel, 'space-y-4')}
      onSubmit={(e) => {
        e.preventDefault();
        const r = upsertRoom({ id: room?.id, name, line, theme });
        if (!r.ok) return setError(r.error);
        toast(room ? 'Room saved.' : `Added ${name.trim()}.`);
        onDone(room?.id);
      }}
    >
      <h3 className="font-display text-xl">{room ? 'Change this room' : 'Add a room'}</h3>
      <TextField label="Room name" value={name} onChange={(e) => setName(e.target.value)} maxLength={28} placeholder="Festive Corner" autoFocus />
      <TextField label="One line about it" value={line} onChange={(e) => setLine(e.target.value)} maxLength={70} placeholder="Colour for every function." hint="Shown on the room sign and to Meera" />
      <ChoiceGroup<RoomTheme>
        label="Colour of the walls and floor"
        value={theme}
        onChange={setTheme}
        options={themes.map((t) => ({
          value: t,
          label: (
            <>
              <span className="h-3 w-3 rotate-45" style={{ background: roomThemes[t].accent }} aria-hidden="true" />
              {roomThemes[t].name}
            </>
          ),
        }))}
      />
      <FormError>{error}</FormError>
      <div className="flex gap-3">
        <Button type="submit">{room ? 'Save room' : 'Add room'}</Button>
        <Button variant="tonal" onClick={() => onDone()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function ShelfForm({ roomId, shelf, state, onDone }: { roomId: string; shelf?: Shelf; state: CatalogState; onDone: () => void }) {
  const toast = useUI((s) => s.toast);
  const free = roomFreeUnits(state, roomId);
  const [name, setName] = useState(shelf?.name ?? '');
  const [type, setType] = useState<ShelfType>(shelf?.type ?? (free.wall > 0 ? 'wall' : 'island'));
  const [tiers, setTiers] = useState(String(shelf?.tiers ?? 3));
  const [error, setError] = useState('');
  const cap = shelfCapacity({ type, tiers: Number(tiers) });
  return (
    <form
      className={cn(panel, 'space-y-4')}
      onSubmit={(e) => {
        e.preventDefault();
        const r = upsertShelf({ id: shelf?.id, roomId, name, type, tiers: Number(tiers) });
        if (!r.ok) return setError(r.error);
        toast(shelf ? 'Shelf saved.' : `Added ${name.trim()}.`);
        onDone();
      }}
    >
      <h3 className="font-display text-xl">{shelf ? 'Change this shelf' : 'Add a shelf'}</h3>
      <TextField label="Shelf name" value={name} onChange={(e) => setName(e.target.value)} maxLength={28} placeholder="Temple sets" hint="Shown on the sign above it" autoFocus />
      <ChoiceGroup<ShelfType>
        label="Kind of shelf"
        value={type}
        onChange={setType}
        options={[
          { value: 'wall', label: 'Wall shelf' },
          { value: 'island', label: 'Display table' },
        ]}
      />
      {type === 'wall' ? (
        <ChoiceGroup<string>
          label="Planks"
          value={tiers}
          onChange={setTiers}
          options={['1', '2', '3', '4'].map((t) => ({ value: t, label: t }))}
        />
      ) : null}
      <p className="text-[0.9375rem] text-dusk">
        Holds up to <strong className="font-semibold text-night">{cap} pieces</strong>.
      </p>
      <FormError>{error}</FormError>
      <div className="flex gap-3">
        <Button type="submit">{shelf ? 'Save shelf' : 'Add shelf'}</Button>
        <Button variant="tonal" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function RoomsTab({ state }: { state: CatalogState }) {
  const toast = useUI((s) => s.toast);
  const [sel, setSel] = useState(state.rooms[0]?.id ?? '');
  const [roomEd, setRoomEd] = useState<Room | 'new' | null>(null);
  const [shelfEd, setShelfEd] = useState<Shelf | 'new' | null>(null);
  const layout = useMemo(() => buildLayout(state), [state]);
  const room = state.rooms.find((r) => r.id === sel) ?? state.rooms[0];
  const shelves = state.shelves.filter((s) => s.roomId === room?.id);
  const free = room ? roomFreeUnits(state, room.id) : { wall: 0, island: 0 };
  const count = (id: string) => state.products.filter((p) => p.shelfId === id).length;

  return (
    <div className="grid gap-5 lg:grid-cols-[17rem_1fr]">
      <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <div className={cn(panel, '!p-3')}>
          <FloorPlan layout={layout} selectedRoomId={room?.id} selectedShelfId={shelfEd && shelfEd !== 'new' ? shelfEd.id : null} onRoomClick={(r) => (setSel(r.id), setShelfEd(null), setRoomEd(null))} onUnitClick={(u, r) => (setSel(r.room.id), setRoomEd(null), setShelfEd(u.shelf))} counts={false} className="mx-auto h-auto max-h-[26rem] w-full" title="Plan of the shop. Choose a room or a shelf." />
          <p className="micro mt-2 text-center">Tap a room or a shelf to change it.</p>
        </div>
      </div>

      <div className="space-y-5">
        <section>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl">Rooms</h2>
            <Button size="sm" onClick={() => (setRoomEd('new'), setShelfEd(null))} disabled={state.rooms.length >= MAX_ROOMS}>
              <IconPlus size={16} />
              Add a room
            </Button>
          </div>
          {state.rooms.length >= MAX_ROOMS ? <p className="micro mb-2">The shop floor holds {MAX_ROOMS} rooms.</p> : null}
          <ul className="grid gap-2">
            {state.rooms.map((r, i) => (
              <li key={r.id} className={cn(panel, 'flex items-center gap-2 !p-2', r.id === room?.id && 'border-night')}>
                <button type="button" onClick={() => (setSel(r.id), setRoomEd(null), setShelfEd(null))} aria-current={r.id === room?.id ? 'true' : undefined} className="flex min-w-0 flex-1 items-center gap-3 px-2 py-1.5 text-left">
                  <span className="h-3 w-3 shrink-0 rotate-45" style={{ background: roomThemes[r.theme].accent }} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="font-display block truncate text-lg leading-tight">{r.name}</span>
                    <span className="block truncate text-sm text-dusk">{r.line || 'No line yet'}</span>
                  </span>
                </button>
                <IconBtn label="Move towards the entrance" disabled={i === 0} onClick={() => moveRoom(r.id, -1)}>
                  <IconChevronUp size={18} />
                </IconBtn>
                <IconBtn label="Move towards the back" disabled={i === state.rooms.length - 1} onClick={() => moveRoom(r.id, 1)}>
                  <IconChevronDown size={18} />
                </IconBtn>
              </li>
            ))}
          </ul>
          <p className="micro mt-2">Rooms line the hall in this order, two per row: left, right, left, right.</p>
        </section>

        {roomEd ? (
          <RoomForm key={roomEd === 'new' ? 'new' : roomEd.id} room={roomEd === 'new' ? undefined : roomEd} onDone={(id) => (setRoomEd(null), id && setSel(id))} />
        ) : room ? (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl">{room.name}</h2>
                <p className="text-[0.9375rem] text-dusk">
                  {shelves.length} {shelves.length === 1 ? 'shelf' : 'shelves'} <span aria-hidden="true">·</span> room for {Math.max(0, free.wall)} more wall {free.wall === 1 ? 'shelf' : 'shelves'} (of {MAX_WALL_UNITS}) and {Math.max(0, free.island)} display table (of {MAX_ISLANDS})
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium">
                <button type="button" onClick={() => (setRoomEd(room), setShelfEd(null))} className="underline underline-offset-4 hover:text-ruby">
                  Change room
                </button>
                <a href={`/walk?room=${encodeURIComponent(room.id)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-ruby">
                  Walk there <IconArrowUpRight size={14} />
                </a>
                <ConfirmButton
                  label="Delete room"
                  ask={`Delete ${room.name}? Its shelves and posters go, and its pieces move to the stockroom.`}
                  onConfirm={() => {
                    const r = deleteRoom(room.id);
                    if (!r.ok) toast(r.error, undefined, 'error');
                    else toast(`Deleted ${room.name}.`);
                    setSel(state.rooms.find((x) => x.id !== room.id)?.id ?? '');
                  }}
                />
              </div>
            </div>

            {shelfEd ? (
              <ShelfForm key={shelfEd === 'new' ? 'new' : shelfEd.id} roomId={room.id} shelf={shelfEd === 'new' ? undefined : shelfEd} state={state} onDone={() => setShelfEd(null)} />
            ) : (
              <>
                {shelves.length ? (
                  <ul className="grid gap-2">
                    {shelves.map((s) => {
                      const n = count(s.id);
                      const cap = shelfCapacity(s);
                      const mates = shelves.filter((x) => x.type === s.type);
                      const mi = mates.findIndex((x) => x.id === s.id);
                      return (
                        <li key={s.id} className={cn(panel, 'flex flex-wrap items-center gap-x-4 gap-y-2 !p-3')}>
                          <div className="min-w-0 flex-1 basis-40">
                            <p className="font-display truncate text-lg leading-tight">{s.name}</p>
                            <p className="tnum text-sm text-dusk">
                              {s.type === 'island' ? 'Display table' : `Wall shelf, ${s.tiers} ${s.tiers === 1 ? 'plank' : 'planks'}`} <span aria-hidden="true">·</span> {n} of {cap} pieces
                            </p>
                          </div>
                          <div className="flex items-center">
                            <IconBtn label="Move earlier on the wall" disabled={mi <= 0} onClick={() => moveShelf(s.id, -1)}>
                              <IconChevronUp size={18} />
                            </IconBtn>
                            <IconBtn label="Move later on the wall" disabled={mi >= mates.length - 1} onClick={() => moveShelf(s.id, 1)}>
                              <IconChevronDown size={18} />
                            </IconBtn>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium">
                            <button type="button" onClick={() => setShelfEd(s)} className="underline underline-offset-4 hover:text-ruby">
                              Edit
                            </button>
                            <ConfirmButton label="Delete" ask={`Delete ${s.name}? Its ${n} pieces go to the stockroom.`} onConfirm={() => (deleteShelf(s.id), toast(`Deleted ${s.name}.`))} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <Empty title="No shelves in this room yet">Add a wall shelf or a display table, then put pieces on it from the Pieces tab.</Empty>
                )}
                <Button variant="tonal" onClick={() => setShelfEd('new')} disabled={free.wall < 1 && free.island < 1}>
                  <IconPlus size={16} />
                  Add a shelf
                </Button>
                {free.wall < 1 && free.island < 1 ? <p className="micro">This room is full. Delete a shelf or add another room.</p> : null}
              </>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}
