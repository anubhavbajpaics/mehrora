import type { ReactNode } from 'react';
import { roomThemes } from '@/data/meta';
import { shelfCapacity } from '@/data/model';
import type { Room } from '@/data/types';
import { HALL_HALF, ISLAND_D, ISLAND_L, ROOM_D, ROOM_W, UNIT_D, UNIT_W, type Layout, type RoomLayout, type UnitLayout } from './layout';

const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

interface Props {
  layout: Layout;
  selectedRoomId?: string | null;
  selectedShelfId?: string | null;
  onRoomClick?: (room: Room) => void;
  onUnitClick?: (unit: UnitLayout, room: RoomLayout) => void;
  hrefFor?: (room: Room) => string;
  /** draw the shelves */
  units?: boolean;
  /** room names */
  labels?: boolean;
  /** "12 pieces" under each name */
  counts?: boolean;
  className?: string;
  title?: string;
  /** drawn on top, in shop metres (x right, z down the page) */
  children?: ReactNode;
}

/** Top-down plan of the shop. Entrance at the bottom, the hall runs up the page. */
export function FloorPlan({ layout, selectedRoomId, selectedShelfId, onRoomClick, onUnitClick, hrefFor, units = true, labels = true, counts = true, className, title = 'Plan of the shop', children }: Props) {
  const b = layout.bounds;
  const h = layout.hall;
  return (
    <svg viewBox={`${b.x0} ${b.z0} ${b.x1 - b.x0} ${b.z1 - b.z0}`} className={className} role="img" aria-label={title} preserveAspectRatio="xMidYMid meet">
      <rect x={h.x0} y={h.z0} width={h.x1 - h.x0} height={h.z1 - h.z0} fill="#EEE7EF" />
      <rect x={-0.55} y={h.z0 + 0.5} width={1.1} height={layout.length - 1} fill="#B3123C" opacity={0.14} />
      {/* entrance */}
      <rect x={-1.7} y={-0.12} width={3.4} height={0.3} fill="#F7F2F5" />
      <text x={0} y={0.62} textAnchor="middle" fontSize={0.5} fill="#5D5784" className="font-sans">
        Entrance
      </text>
      <rect x={layout.counter.x0} y={layout.counter.z0} width={layout.counter.x1 - layout.counter.x0} height={layout.counter.z1 - layout.counter.z0} fill="#DDD4E4" rx={0.1} />
      <text x={(layout.counter.x0 + layout.counter.x1) / 2} y={(layout.counter.z0 + layout.counter.z1) / 2} textAnchor="middle" fontSize={0.42} fill="#1A1646" className="font-sans" transform={`rotate(-90 ${(layout.counter.x0 + layout.counter.x1) / 2} ${(layout.counter.z0 + layout.counter.z1) / 2})`} dy={0.15}>
        Counter
      </text>

      {layout.rooms.map((r) => {
        const t = roomThemes[r.room.theme];
        const sel = selectedRoomId === r.room.id;
        const x0 = r.side > 0 ? HALL_HALF : -HALL_HALF - ROOM_W;
        const z0 = r.zc - ROOM_D / 2;
        const placed = r.units.reduce((n, u) => n + u.slots.filter((s) => s.product).length, 0);
        const ink = lum(t.floorA) > 0.35 ? '#1A1646' : '#ffffff';
        const body = (
          <g className={onRoomClick || hrefFor ? 'cursor-pointer' : undefined}>
            <rect x={x0} y={z0} width={ROOM_W} height={ROOM_D} fill={t.wall} stroke="#EEE7EF" strokeWidth={0.12} />
            <rect x={r.rect.x0} y={r.rect.z0} width={r.rect.x1 - r.rect.x0} height={r.rect.z1 - r.rect.z0} fill={t.floorA} />
            {sel ? <rect x={x0 + 0.06} y={z0 + 0.06} width={ROOM_W - 0.12} height={ROOM_D - 0.12} fill="none" stroke="#ffffff" strokeWidth={0.22} /> : null}
            <rect x={r.side * HALL_HALF - 0.2} y={r.door.z0} width={0.4} height={r.door.z1 - r.door.z0} fill="#EEE7EF" />
            {units
              ? r.units.map((u) => {
                  const filled = u.slots.filter((s) => s.product).length;
                  const cap = shelfCapacity(u.shelf);
                  const isI = u.kind === 'island';
                  const cx = isI ? u.x : u.x + u.nx * (UNIT_D / 2);
                  const cz = isI ? u.z : u.z + u.nz * (UNIT_D / 2);
                  const w = isI ? ISLAND_L : UNIT_W;
                  const d = isI ? ISLAND_D : UNIT_D;
                  const picked = selectedShelfId === u.shelf.id;
                  return (
                    <g key={u.shelf.id} transform={`translate(${cx} ${cz}) rotate(${(-u.yaw * 180) / Math.PI})`} onClick={onUnitClick ? (e) => (e.stopPropagation(), onUnitClick(u, r)) : undefined} className={onUnitClick ? 'cursor-pointer' : undefined}>
                      <title>{`${u.shelf.name}: ${filled} of ${cap}`}</title>
                      <rect x={-w / 2} y={-d / 2} width={w} height={d} rx={isI ? 0.2 : 0.06} fill={t.wood} />
                      <rect x={-w / 2 + 0.05} y={-d / 2 + 0.05} width={Math.max(0, (w - 0.1) * Math.min(1, filled / cap))} height={d - 0.1} rx={isI ? 0.15 : 0.04} fill={t.accent} opacity={0.95} />
                      {picked ? <rect x={-w / 2 - 0.12} y={-d / 2 - 0.12} width={w + 0.24} height={d + 0.24} rx={0.2} fill="none" stroke="#ffffff" strokeWidth={0.16} /> : null}
                    </g>
                  );
                })
              : null}
            {labels ? (
              <g className="pointer-events-none">
                <text x={r.center.x} y={r.zc - (counts ? 0.1 : -0.25)} textAnchor="middle" fontSize={0.95} fill={ink} className="font-display" fontWeight={600}>
                  {r.room.name}
                </text>
                {counts ? (
                  <text x={r.center.x} y={r.zc + 0.8} textAnchor="middle" fontSize={0.52} fill={ink} opacity={0.75} className="font-sans">
                    {placed} {placed === 1 ? 'piece' : 'pieces'}
                  </text>
                ) : null}
              </g>
            ) : null}
          </g>
        );
        const label = `${r.room.name}, ${placed} pieces`;
        if (hrefFor) {
          return (
            <a
              key={r.room.id}
              href={hrefFor(r.room)}
              aria-label={label}
              onClick={
                onRoomClick
                  ? (e) => {
                      e.preventDefault();
                      onRoomClick(r.room);
                    }
                  : undefined
              }
              className="outline-none focus-visible:opacity-80 [&:hover_rect:first-child]:brightness-110"
            >
              {body}
            </a>
          );
        }
        return (
          <g
            key={r.room.id}
            onClick={onRoomClick ? () => onRoomClick(r.room) : undefined}
            role={onRoomClick ? 'button' : undefined}
            tabIndex={onRoomClick ? 0 : undefined}
            aria-label={onRoomClick ? label : undefined}
            aria-pressed={onRoomClick ? sel : undefined}
            onKeyDown={onRoomClick ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onRoomClick(r.room)) : undefined}
            className="outline-none focus-visible:opacity-80"
          >
            {body}
          </g>
        );
      })}
      {children}
    </svg>
  );
}
