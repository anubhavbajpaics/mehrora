/**
 * The floor plan of the walk-in shop, generated from the catalogue (rooms → shelves → products).
 * Pure TypeScript with no three.js, so the same plan drives the 3D world, the minimap, the home page map and the admin.
 *
 * Units are metres. +x is the shopper's right when facing the back of the hall, -z is "forward".
 * The entrance is at z = 0; the hall runs towards -z. Rooms open off both sides of the hall.
 * The shop is deliberately small: a short hall, rooms of about 4 m, shelves filled edge to edge.
 */
import type { CatalogState, Product, Room, Shelf } from '@/data/types';
import { ISLAND_SLOTS, MAX_ISLANDS, MAX_WALL_UNITS, SLOTS_PER_TIER, productsOnShelf } from '@/data/model';

export const HALL_HALF = 1.7;
export const ROOM_W = 4.5; // how far a room reaches away from the hall
export const ROOM_D = 4.5; // width of a room along the hall
export const WALL_T = 0.2;
export const DOOR_W = 3;
export const DOOR_H = 2.45;
export const WALL_H = 3.4;
/** the hall is taller than the rooms and roofed by a barrel vault */
export const HALL_H = 3.8;
/** engaged columns on the hall side of each doorway */
export const COLUMN_R = 0.13;
export const LOBBY = 4.6;
export const TAIL = 1.4;
export const EYE = 1.6;
export const RADIUS = 0.28;
export const UNIT_W = 1.8;
export const UNIT_D = 0.5;
export const ISLAND_L = 1.7;
export const ISLAND_D = 0.8;
export const ISLAND_TRAY_Y = 0.76;
/** a boxed piece on the shelf: the printed lid shows the photo */
export const CARD_W = 0.26;
export const CARD_H = 0.31;
export const CARD_TILT = 0.17;
export const ISLAND_TILT = 0.3;
/** plank heights for 1..4 planks (metres), and which plank to fill first: eye level, then up, then down */
const PLANKS: number[][] = [[1.3], [1.0, 1.6], [0.75, 1.3, 1.85], [0.55, 1.05, 1.55, 2.05]];
const PRIORITY: number[][] = [[0], [1, 0], [1, 2, 0], [2, 1, 3, 0]];

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}
export interface Wall extends Rect {
  y0: number;
  y1: number;
  /** index of the room this wall belongs to (-1 = hall) */
  room: number;
  side: 1 | -1;
  /** what the wall is, for the builder */
  kind: 'hall' | 'lintel' | 'far' | 'cross' | 'end' | 'front';
}
export interface SlotLayout {
  index: number;
  product: Product | null;
  /** base of the box, world coordinates */
  x: number;
  y: number;
  z: number;
  /** direction the box faces */
  nx: number;
  nz: number;
  yaw: number;
  /** how far the box leans back (radians) */
  tilt: number;
  /** where the camera stands to look at it */
  view: { x: number; y: number; z: number };
}
export interface UnitLayout {
  shelf: Shelf;
  kind: 'wall' | 'island';
  /** wall units: point on the wall surface; islands: centre */
  x: number;
  z: number;
  yaw: number;
  nx: number;
  nz: number;
  height: number;
  /** plank heights actually built (only as many as the stock needs) */
  planks: number[];
  slots: SlotLayout[];
  overflow: Product[];
  box: Rect;
}
export interface Spot {
  ox: number;
  oz: number;
  nx: number;
  nz: number;
}
export interface RoomLayout {
  room: Room;
  index: number;
  side: 1 | -1;
  zc: number;
  /** floor area inside the walls */
  rect: Rect;
  /** the gap in the hall wall */
  door: Rect;
  units: UnitLayout[];
  unplaced: Shelf[];
  /** wall spots with no shelf on them: the builder hangs a mirror or a poster there */
  free: Spot[];
  /** centre of the display table */
  islandAt: { x: number; z: number };
  center: { x: number; z: number };
  /** where to stand just inside the door */
  entry: { x: number; z: number };
}
export interface Prop {
  kind: 'plant' | 'bench';
  x: number;
  z: number;
  yaw: number;
}
export interface Layout {
  rooms: RoomLayout[];
  hall: Rect;
  length: number;
  walls: Wall[];
  colliders: Rect[];
  props: Prop[];
  counter: Rect;
  keeper: { x: number; z: number; yaw: number };
  spawn: { x: number; z: number; yaw: number };
  /** where the visit starts: outside the door, walks in to `spawn` */
  intro: { x: number; z: number };
  bounds: Rect;
  /** where posters, banners and mirrors can hang outside the rooms (rooms keep their own in `free`) */
  spots: { lobby: Spot[]; hall: Spot[]; end: Spot[] };
  byProduct: Map<string, { room: RoomLayout; unit: UnitLayout; slot: SlotLayout }>;
}

/** The places a promo with this `where` can hang, nearest the entrance first. */
export function promoSpots(l: Layout, where: string): Spot[] {
  if (where === 'lobby') return l.spots.lobby;
  if (where === 'hall') return l.spots.hall;
  if (where === 'end') return l.spots.end;
  return l.rooms.find((r) => r.room.id === where)?.free ?? [];
}

const rectOf = (pts: [number, number][]): Rect => ({
  x0: Math.min(...pts.map((p) => p[0])),
  x1: Math.max(...pts.map((p) => p[0])),
  z0: Math.min(...pts.map((p) => p[1])),
  z1: Math.max(...pts.map((p) => p[1])),
});

/** local (lx, lz) of a unit → world, for a unit at (ox, oz) turned by yaw */
const toWorld = (ox: number, oz: number, yaw: number, lx: number, lz: number): [number, number] => [
  ox + lx * Math.cos(yaw) + lz * Math.sin(yaw),
  oz - lx * Math.sin(yaw) + lz * Math.cos(yaw),
];

function wallSpots(s: 1 | -1, zc: number): Spot[] {
  const X = (d: number) => s * (HALL_HALF + d);
  const far = ROOM_W - 0.1;
  const zin = ROOM_D / 2 - 0.1;
  return [
    { ox: X(far), oz: zc - 1.0, nx: -s, nz: 0 },
    { ox: X(far), oz: zc + 1.0, nx: -s, nz: 0 },
    { ox: X(2.95), oz: zc - zin, nx: 0, nz: 1 },
    { ox: X(2.95), oz: zc + zin, nx: 0, nz: -1 },
    { ox: X(1.05), oz: zc - zin, nx: 0, nz: 1 },
    { ox: X(1.05), oz: zc + zin, nx: 0, nz: -1 },
  ].slice(0, MAX_WALL_UNITS);
}

/** Boxes spread evenly over as many planks as the stock needs, eye-level plank first. */
function wallUnit(shelf: Shelf, spot: Spot, items: Product[]): UnitLayout {
  const yaw = Math.atan2(spot.nx, spot.nz);
  const tiers = clamp(Math.round(shelf.tiers) || 1, 1, 4);
  const placed = items.slice(0, tiers * SLOTS_PER_TIER);
  const used = clamp(Math.ceil(placed.length / SLOTS_PER_TIER), 1, tiers);
  const planks = PLANKS[used - 1];
  const base = Math.floor(placed.length / used);
  const extra = placed.length % used;
  const slots: SlotLayout[] = [];
  let k = 0;
  PRIORITY[used - 1].forEach((pi, rank) => {
    const cnt = base + (rank < extra ? 1 : 0);
    const pitch = cnt <= 3 ? 0.46 : cnt === 4 ? 0.4 : 0.29;
    for (let c = 0; c < cnt; c++) {
      const [x, z] = toWorld(spot.ox, spot.oz, yaw, (c - (cnt - 1) / 2) * pitch, UNIT_D * 0.62);
      const y = planks[pi];
      const vy = clamp(y + 0.2, 1.15, 1.75);
      slots.push({ index: k, product: placed[k], x, y, z, nx: spot.nx, nz: spot.nz, yaw, tilt: CARD_TILT, view: { x: x + spot.nx * 0.9, y: vy, z: z + spot.nz * 0.9 } });
      k++;
    }
  });
  const corners = [
    toWorld(spot.ox, spot.oz, yaw, -UNIT_W / 2, 0),
    toWorld(spot.ox, spot.oz, yaw, UNIT_W / 2, 0),
    toWorld(spot.ox, spot.oz, yaw, -UNIT_W / 2, UNIT_D),
    toWorld(spot.ox, spot.oz, yaw, UNIT_W / 2, UNIT_D),
  ];
  return { shelf, kind: 'wall', x: spot.ox, z: spot.oz, yaw, nx: spot.nx, nz: spot.nz, height: Math.max(...planks) + 0.62, planks, slots, overflow: items.slice(tiers * SLOTS_PER_TIER), box: rectOf(corners) };
}

/** Display table: two rows of boxes leaning on a low spine, facing the hall side and the far side. */
function islandUnit(shelf: Shelf, at: { x: number; z: number }, items: Product[]): UnitLayout {
  const yaw = Math.PI / 2; // local x runs along the hall
  const placed = items.slice(0, ISLAND_SLOTS);
  const rows = [Math.ceil(placed.length / 2), Math.floor(placed.length / 2)];
  const slots: SlotLayout[] = [];
  let k = 0;
  rows.forEach((cnt, row) => {
    const pitch = cnt <= 2 ? 0.5 : 0.4;
    for (let c = 0; c < cnt; c++) {
      const [x, z] = toWorld(at.x, at.z, yaw, (c - (cnt - 1) / 2) * pitch, row === 0 ? 0.2 : -0.2);
      const nx = row === 0 ? 1 : -1; // local +z is world +x at yaw = π/2
      slots.push({ index: k, product: placed[k], x, y: ISLAND_TRAY_Y, z, nx, nz: 0, yaw: row === 0 ? yaw : yaw + Math.PI, tilt: ISLAND_TILT, view: { x: x + nx * 0.9, y: 1.3, z } });
      k++;
    }
  });
  const box: Rect = { x0: at.x - ISLAND_D / 2, x1: at.x + ISLAND_D / 2, z0: at.z - ISLAND_L / 2, z1: at.z + ISLAND_L / 2 };
  return { shelf, kind: 'island', x: at.x, z: at.z, yaw, nx: 1, nz: 0, height: 1.15, planks: [], slots, overflow: items.slice(ISLAND_SLOTS), box };
}

export function buildLayout(state: Pick<CatalogState, 'rooms' | 'shelves' | 'products'>): Layout {
  const n = state.rooms.length;
  const slotsAlong = Math.max(1, Math.ceil(n / 2));
  const length = LOBBY + slotsAlong * ROOM_D + TAIL;
  const hall: Rect = { x0: -HALL_HALF, x1: HALL_HALF, z0: -length, z1: 0 };
  const walls: Wall[] = [];
  const colliders: Rect[] = [];
  const byProduct: Layout['byProduct'] = new Map();
  const rooms: RoomLayout[] = [];

  state.rooms.forEach((room, index) => {
    const side: 1 | -1 = index % 2 === 0 ? -1 : 1;
    const k = Math.floor(index / 2);
    const zc = -(LOBBY + k * ROOM_D + ROOM_D / 2);
    const xa = side * (HALL_HALF + 0.1);
    const xb = side * (HALL_HALF + ROOM_W - 0.1);
    const rect: Rect = { x0: Math.min(xa, xb), x1: Math.max(xa, xb), z0: zc - ROOM_D / 2 + 0.1, z1: zc + ROOM_D / 2 - 0.1 };
    const door: Rect = { x0: Math.min(side * (HALL_HALF - 0.5), side * (HALL_HALF + 0.5)), x1: Math.max(side * (HALL_HALF - 0.5), side * (HALL_HALF + 0.5)), z0: zc - DOOR_W / 2, z1: zc + DOOR_W / 2 };

    const shelves = state.shelves.filter((s) => s.roomId === room.id);
    const spots = wallSpots(side, zc);
    const islandAt = { x: side * (HALL_HALF + 2.15), z: zc };
    const units: UnitLayout[] = [];
    const unplaced: Shelf[] = [];
    let w = 0;
    let isl = 0;
    for (const shelf of shelves) {
      const items = productsOnShelf(state.products, shelf.id);
      if (shelf.type === 'island') {
        if (isl < MAX_ISLANDS) {
          units.push(islandUnit(shelf, islandAt, items));
          isl++;
        } else unplaced.push(shelf);
      } else if (w < spots.length) units.push(wallUnit(shelf, spots[w++], items));
      else unplaced.push(shelf);
    }
    for (const u of units) {
      colliders.push(u.box);
      for (const sl of u.slots) if (sl.product) byProduct.set(sl.product.id, { room: null as unknown as RoomLayout, unit: u, slot: sl });
    }
    const rl: RoomLayout = {
      room,
      index,
      side,
      zc,
      rect,
      door,
      units,
      unplaced,
      free: spots.slice(w),
      islandAt,
      center: { x: (rect.x0 + rect.x1) / 2, z: zc },
      entry: { x: side * (HALL_HALF + 1.0), z: zc },
    };
    for (const u of units) for (const sl of u.slots) if (sl.product) byProduct.get(sl.product.id)!.room = rl;
    rooms.push(rl);

    // walls of the room
    const hx0 = Math.min(side * HALL_HALF - 0.1, side * HALL_HALF + 0.1);
    const hx1 = Math.max(side * HALL_HALF - 0.1, side * HALL_HALF + 0.1);
    walls.push({ x0: hx0, x1: hx1, z0: zc - ROOM_D / 2, z1: zc - DOOR_W / 2, y0: 0, y1: HALL_H, room: index, side, kind: 'hall' });
    walls.push({ x0: hx0, x1: hx1, z0: zc + DOOR_W / 2, z1: zc + ROOM_D / 2, y0: 0, y1: HALL_H, room: index, side, kind: 'hall' });
    walls.push({ x0: hx0, x1: hx1, z0: zc - DOOR_W / 2, z1: zc + DOOR_W / 2, y0: DOOR_H, y1: HALL_H, room: index, side, kind: 'lintel' });
    for (const dz of [-1, 1]) {
      const cxm = side * (HALL_HALF - 0.1 - COLUMN_R);
      colliders.push({ x0: cxm - COLUMN_R, x1: cxm + COLUMN_R, z0: zc + dz * (DOOR_W / 2 + 0.16) - COLUMN_R, z1: zc + dz * (DOOR_W / 2 + 0.16) + COLUMN_R });
    }
    const fx = side * (HALL_HALF + ROOM_W);
    walls.push({ x0: Math.min(fx - 0.1, fx + 0.1), x1: Math.max(fx - 0.1, fx + 0.1), z0: zc - ROOM_D / 2, z1: zc + ROOM_D / 2, y0: 0, y1: WALL_H, room: index, side, kind: 'far' });
    const cx0 = Math.min(side * HALL_HALF, side * (HALL_HALF + ROOM_W));
    const cx1 = Math.max(side * HALL_HALF, side * (HALL_HALF + ROOM_W));
    walls.push({ x0: cx0, x1: cx1, z0: zc - ROOM_D / 2, z1: zc - ROOM_D / 2 + 0.1, y0: 0, y1: WALL_H, room: index, side, kind: 'cross' });
    walls.push({ x0: cx0, x1: cx1, z0: zc + ROOM_D / 2 - 0.1, z1: zc + ROOM_D / 2, y0: 0, y1: WALL_H, room: index, side, kind: 'cross' });
  });

  // hall wall stretches with no room behind them
  for (const side of [-1, 1] as const) {
    const hx0 = Math.min(side * HALL_HALF - 0.1, side * HALL_HALF + 0.1);
    const hx1 = Math.max(side * HALL_HALF - 0.1, side * HALL_HALF + 0.1);
    const mine = rooms.filter((r) => r.side === side);
    const stretch = (z0: number, z1: number) => walls.push({ x0: hx0, x1: hx1, z0, z1, y0: 0, y1: HALL_H, room: -1, side, kind: 'hall' });
    stretch(-LOBBY, 0);
    for (let k = 0; k < slotsAlong; k++) {
      const zc = -(LOBBY + k * ROOM_D + ROOM_D / 2);
      if (!mine.some((r) => Math.abs(r.zc - zc) < 0.01)) stretch(zc - ROOM_D / 2, zc + ROOM_D / 2);
    }
    stretch(-length, -(LOBBY + slotsAlong * ROOM_D));
  }
  walls.push({ x0: -HALL_HALF, x1: HALL_HALF, z0: -length - 0.2, z1: -length, y0: 0, y1: HALL_H, room: -1, side: 1, kind: 'end' });
  // entrance wall with a wide opening
  walls.push({ x0: -HALL_HALF, x1: -1.1, z0: -0.2, z1: 0, y0: 0, y1: HALL_H, room: -1, side: 1, kind: 'front' });
  walls.push({ x0: 1.1, x1: HALL_HALF, z0: -0.2, z1: 0, y0: 0, y1: HALL_H, room: -1, side: 1, kind: 'front' });
  walls.push({ x0: -1.1, x1: 1.1, z0: -0.2, z1: 0, y0: DOOR_H, y1: HALL_H, room: -1, side: 1, kind: 'front' });

  // lobby: billing counter on the left with Meera behind it, a bench on the right
  const counter: Rect = { x0: -1.1, x1: -0.3, z0: -3.9, z1: -1.5 };
  const props: Prop[] = [
    { kind: 'plant', x: -1.2, z: -0.7, yaw: 0 },
    { kind: 'plant', x: 1.2, z: -0.7, yaw: 0 },
    { kind: 'bench', x: 1.3, z: -3.0, yaw: -Math.PI / 2 },
    { kind: 'plant', x: -1.1, z: -length + 0.6, yaw: 0 },
    { kind: 'plant', x: 1.1, z: -length + 0.6, yaw: 0 },
  ];
  colliders.push(counter);
  colliders.push({ x0: -HALL_HALF, x1: -1.1, z0: -3.9, z1: -1.5 });
  colliders.push({ x0: 0.98, x1: 1.62, z0: -3.95, z1: -2.05 });
  for (const p of props) if (p.kind === 'plant') colliders.push({ x0: p.x - 0.26, x1: p.x + 0.26, z0: p.z - 0.26, z1: p.z + 0.26 });

  // posters: two notices in the lobby, one on each side of every doorway pair along the hall, one at the end
  const inner = HALL_HALF - 0.1;
  const hallSpots: Spot[] = [];
  for (let k = 0; k <= slotsAlong; k++) {
    const z = -(LOBBY + k * ROOM_D);
    hallSpots.push({ ox: -inner, oz: z, nx: 1, nz: 0 }, { ox: inner, oz: z, nx: -1, nz: 0 });
  }
  const spots = {
    lobby: [
      { ox: -inner, oz: -2.7, nx: 1, nz: 0 },
      { ox: inner, oz: -3.1, nx: -1, nz: 0 },
    ] as Spot[],
    hall: hallSpots,
    end: [{ ox: 0, oz: -length, nx: 0, nz: 1 }] as Spot[],
  };

  const xs = [hall.x0, hall.x1, ...rooms.flatMap((r) => [r.rect.x0 - 0.1, r.rect.x1 + 0.1])];
  const bounds: Rect = { x0: Math.min(...xs), x1: Math.max(...xs), z0: -length - 0.4, z1: 0.4 };

  return {
    rooms,
    hall,
    length,
    walls,
    colliders,
    props,
    counter,
    keeper: { x: -1.35, z: -2.7, yaw: Math.PI / 2 },
    spawn: { x: 0.3, z: -1.8, yaw: 0 },
    intro: { x: 0.2, z: 3.4 },
    bounds,
    spots,
    byProduct,
  };
}

/* ───────────────────────────── walking ───────────────────────────── */

export function walkable(l: Layout, x: number, z: number, r = RADIUS): boolean {
  let ok = false;
  const h = l.hall;
  if (x > h.x0 + r && x < h.x1 - r && z > h.z0 + r && z < h.z1 - r) ok = true;
  else {
    for (const rm of l.rooms) {
      const q = rm.rect;
      if (x > q.x0 + r && x < q.x1 - r && z > q.z0 + r && z < q.z1 - r) {
        ok = true;
        break;
      }
      const d = rm.door;
      if (x > d.x0 && x < d.x1 && z > d.z0 + r && z < d.z1 - r) {
        ok = true;
        break;
      }
    }
  }
  if (!ok) return false;
  for (const c of l.colliders) if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) return false;
  return true;
}

/** Index of the room the point is in, or -1 for the hall / lobby. */
export function roomIndexAt(l: Layout, x: number, z: number): number {
  for (const rm of l.rooms) {
    const q = rm.rect;
    if (x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1) return rm.index;
  }
  return -1;
}

export interface V2 {
  x: number;
  z: number;
}

interface Grid {
  minX: number;
  minZ: number;
  w: number;
  h: number;
  cell: number;
  state: Int8Array; // 0 unknown, 1 free, 2 blocked
}
const GRIDS = new WeakMap<Layout, Grid>();
const CELL = 0.25;

function gridOf(l: Layout): Grid {
  let g = GRIDS.get(l);
  if (!g) {
    const minX = l.bounds.x0 - 1;
    const minZ = l.bounds.z0 - 1;
    const w = Math.ceil((l.bounds.x1 - minX + 1) / CELL);
    const h = Math.ceil((l.bounds.z1 + 1 - minZ) / CELL);
    g = { minX, minZ, w, h, cell: CELL, state: new Int8Array(w * h) };
    GRIDS.set(l, g);
  }
  return g;
}

const cellCenter = (g: Grid, i: number): V2 => ({ x: g.minX + ((i % g.w) + 0.5) * g.cell, z: g.minZ + (Math.floor(i / g.w) + 0.5) * g.cell });
const cellOf = (g: Grid, p: V2) => {
  const cx = Math.floor((p.x - g.minX) / g.cell);
  const cz = Math.floor((p.z - g.minZ) / g.cell);
  return cx < 0 || cz < 0 || cx >= g.w || cz >= g.h ? -1 : cz * g.w + cx;
};
function free(l: Layout, g: Grid, i: number) {
  if (i < 0) return false;
  let s = g.state[i];
  if (!s) {
    const c = cellCenter(g, i);
    s = walkable(l, c.x, c.z) ? 1 : 2;
    g.state[i] = s;
  }
  return s === 1;
}

function nearestFree(l: Layout, g: Grid, p: V2): number {
  const c = cellOf(g, p);
  if (free(l, g, c)) return c;
  const cx = Math.floor((p.x - g.minX) / g.cell);
  const cz = Math.floor((p.z - g.minZ) / g.cell);
  for (let r = 1; r <= 16; r++) {
    let best = -1;
    let bd = Infinity;
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const x = cx + dx;
        const z = cz + dz;
        if (x < 0 || z < 0 || x >= g.w || z >= g.h) continue;
        const i = z * g.w + x;
        if (!free(l, g, i)) continue;
        const d = dx * dx + dz * dz;
        if (d < bd) (bd = d), (best = i);
      }
    if (best >= 0) return best;
  }
  return -1;
}

function clearLine(l: Layout, a: V2, b: V2) {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(1, Math.ceil(d / 0.12));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (!walkable(l, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, RADIUS * 0.92)) return false;
  }
  return true;
}

/** A* over a coarse grid, then string-pulled into a few straight legs. Always returns at least [to]. */
export function findPath(l: Layout, from: V2, to: V2): V2[] {
  const g = gridOf(l);
  const s = nearestFree(l, g, from);
  const e = nearestFree(l, g, to);
  if (s < 0 || e < 0) return [to];
  if (s === e) return [to];
  const total = g.w * g.h;
  const gs = new Float32Array(total).fill(Infinity);
  const prev = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const heap: [number, number][] = []; // [f, index]
  const push = (f: number, i: number) => {
    heap.push([f, i]);
    let k = heap.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (heap[p][0] <= heap[k][0]) break;
      [heap[p], heap[k]] = [heap[k], heap[p]];
      k = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let k = 0;
      for (;;) {
        const a = k * 2 + 1;
        const b = a + 1;
        let m = k;
        if (a < heap.length && heap[a][0] < heap[m][0]) m = a;
        if (b < heap.length && heap[b][0] < heap[m][0]) m = b;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k], heap[m]];
        k = m;
      }
    }
    return top;
  };
  const ex = e % g.w;
  const ez = Math.floor(e / g.w);
  const hfn = (i: number) => {
    const dx = Math.abs((i % g.w) - ex);
    const dz = Math.abs(Math.floor(i / g.w) - ez);
    return (dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz)) * g.cell;
  };
  gs[s] = 0;
  push(hfn(s), s);
  let found = false;
  while (heap.length) {
    const [, i] = pop();
    if (closed[i]) continue;
    closed[i] = 1;
    if (i === e) {
      found = true;
      break;
    }
    const ix = i % g.w;
    const iz = Math.floor(i / g.w);
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const x = ix + dx;
        const z = iz + dz;
        if (x < 0 || z < 0 || x >= g.w || z >= g.h) continue;
        const j = z * g.w + x;
        if (closed[j] || !free(l, g, j)) continue;
        if (dx && dz && (!free(l, g, iz * g.w + x) || !free(l, g, z * g.w + ix))) continue; // no corner cutting
        const ng = gs[i] + (dx && dz ? Math.SQRT2 : 1) * g.cell;
        if (ng < gs[j]) {
          gs[j] = ng;
          prev[j] = i;
          push(ng + hfn(j), j);
        }
      }
  }
  if (!found) return [to];
  const cells: V2[] = [];
  for (let i = e; i >= 0; i = prev[i]) cells.push(cellCenter(g, i));
  cells.reverse();
  cells[0] = from;
  const pts = walkable(l, to.x, to.z) ? [...cells, to] : cells;
  // string pulling
  const out: V2[] = [];
  let a = 0;
  while (a < pts.length - 1) {
    let b = pts.length - 1;
    while (b > a + 1 && !clearLine(l, pts[a], pts[b])) b--;
    out.push(pts[b]);
    a = b;
  }
  return out.length ? out : [to];
}

/** Ray against the wall boxes. Returns the distance to the first wall, or Infinity. */
export function rayWallDistance(l: Layout, o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, max: number): number {
  let best = Infinity;
  for (const w of l.walls) {
    let t0 = 0;
    let t1 = max;
    const axes: [number, number, number, number][] = [
      [o.x, d.x, w.x0, w.x1],
      [o.y, d.y, w.y0, w.y1],
      [o.z, d.z, w.z0, w.z1],
    ];
    let hit = true;
    for (const [oo, dd, lo, hi] of axes) {
      if (Math.abs(dd) < 1e-9) {
        if (oo < lo || oo > hi) {
          hit = false;
          break;
        }
      } else {
        let a = (lo - oo) / dd;
        let b = (hi - oo) / dd;
        if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a);
        t1 = Math.min(t1, b);
        if (t0 > t1) {
          hit = false;
          break;
        }
      }
    }
    if (hit && t0 < best) best = t0;
  }
  return best;
}
