/**
 * The walking engine: renderer, camera, input, collisions, auto-walk and the "look closely" view.
 * The React layer (WalkShop) talks to it through the methods and handlers below and never touches three.js.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CatalogState, Product } from '@/data/types';
import { formatPrice } from '@/lib/format';
import { EYE, buildLayout, findPath, rayWallDistance, roomIndexAt, walkable, type Layout, type V2 } from './layout';
import { buildWorld, type Hotspot, type ItemRef, type Target, type World } from './world';
import { loadFonts, readFonts } from './textures';

export type ShopState = Pick<CatalogState, 'rooms' | 'shelves' | 'products' | 'promos'>;

/** What the little label near the pointer says. */
export interface HoverInfo {
  title: string;
  sub?: string;
  warn?: string;
}

export interface Pose {
  x: number;
  z: number;
  yaw: number;
  /** index into layout.rooms, -1 = hall */
  room: number;
}
export interface Handlers {
  pose?: (p: Pose) => void;
  hover?: (info: HoverInfo | null) => void;
  /** a piece is being looked at closely (null = back to walking) */
  inspect?: (p: Product | null) => void;
  /** the shopper tapped Meera or walked up to her */
  keeper?: () => void;
  /** a poster, shelf name or room sign was tapped */
  hotspot?: (h: Hotspot) => void;
  /** an auto-walk to a room finished */
  arrive?: (roomIndex: number) => void;
  intro?: (on: boolean) => void;
  error?: (message: string) => void;
}
export interface EngineOptions {
  canvas: HTMLCanvasElement;
  state: ShopState;
  brand: string;
  line: string;
  handlers: Handlers;
  compact: boolean;
  /** polled once the fonts are ready, so a cancelled start (React strict mode, fast navigation) never makes a renderer */
  cancelled?: () => boolean;
}
export interface Engine {
  getLayout(): Layout;
  setCatalog(state: ShopState): void;
  walkToRoom(roomId: string): boolean;
  walkToProduct(productId: string, inspect?: boolean): boolean;
  walkToKeeper(): void;
  inspect(productId: string): boolean;
  release(): void;
  /** turn on the spot by this many radians (positive = to the left). Used by the on-screen arrows. */
  turnBy(rad: number): void;
  setCompact(on: boolean): void;
  setLabel(el: HTMLElement | null): void;
  say(text: string | null, ms?: number): void;
  skipIntro(): void;
  pose(): Pose;
  dispose(): void;
}

interface CamPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}
interface AutoWalk {
  path: V2[];
  i: number;
  /** 0 → 1 while the walk picks up speed */
  v: number;
  phase: 'move' | 'turn';
  face: number | null;
  then?: () => void;
}
interface Cine {
  from: CamPose;
  to: () => CamPose;
  t: number;
  dur: number;
  done?: () => void;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const yawTo = (dx: number, dz: number) => Math.atan2(-dx, -dz);

export async function createEngine(o: EngineOptions): Promise<Engine> {
  const { canvas, handlers } = o;
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const lite = coarse || (navigator.hardwareConcurrency || 8) <= 4;
  const query = new URLSearchParams(location.search);
  const adaptive = !query.has('hq');

  const fonts = readFonts();
  await loadFonts(fonts);
  if (o.cancelled?.()) throw new Error('cancelled');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  // the shop never changes shape while you walk, so its shadows are drawn once and kept
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const pixelCap = Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2);
  let pixel = pixelCap;
  renderer.setPixelRatio(pixel);

  const pm = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const env = pm.fromScene(roomEnv, 0.04).texture;
  pm.dispose();
  roomEnv.dispose();

  const worldOptions = (s: ShopState) => ({ fonts, env, lite, brand: o.brand, line: o.line, promos: s.promos });
  let layout = buildLayout(o.state);
  let world: World = buildWorld(layout, worldOptions(o.state));

  const camera = new THREE.PerspectiveCamera(68, 1, 0.05, 90);
  camera.rotation.order = 'YXZ';
  /** draw the shadows once with everything visible, then keep them */
  function bakeShadows() {
    world.showAll();
    world.scene.updateMatrixWorld(true);
    renderer.shadowMap.needsUpdate = true;
    renderer.render(world.scene, camera);
  }

  /* ───────────── state ───────────── */
  const P = { x: layout.intro.x, z: layout.intro.z, yaw: 0, pitch: 0, vx: 0, vz: 0, bob: 0, speed: 0 };
  let mode: 'intro' | 'walk' | 'inspect' = 'intro';
  let introT = 0;
  let auto: AutoWalk | null = null;
  let cine: Cine | null = null;
  let cam: CamPose = { x: P.x, y: EYE, z: P.z, yaw: 0, pitch: 0 };
  let inspected: ItemRef | null = null;
  let zoom = 1;
  let compact = o.compact;
  let shift = 0;
  let label: HTMLElement | null = null;
  let hoverTarget: object | null = null;
  let sayTimer = 0;
  let clock = 0;
  let last = performance.now();
  let acc = 0;
  let frames = 0;
  let poseT = 0;
  let disposed = false;
  const keys = new Set<string>();
  let turnAnim: { from: number; to: number; t: number; dur: number } | null = null;
  /** seconds left in which the shopper's own looking wins over the walk's own steering */
  let lookHold = 0;
  /** how fast the picture keeps turning after a flick (radians per second) */
  const fling = { yaw: 0, pitch: 0 };
  const pointer = { x: 0, y: 0, lx: 0, ly: 0, lt: 0, active: false, id: -1, down: false, dragged: false, sx: 0, sy: 0, st: 0, touch: false };

  handlers.intro?.(true);

  /* ───────────── helpers ───────────── */
  const currentRoom = () => roomIndexAt(layout, P.x, P.z);
  const walkingPose = (): CamPose => ({ x: P.x, y: EYE + Math.sin(P.bob) * 0.014 * clamp(P.speed / 2, 0, 1), z: P.z, yaw: P.yaw, pitch: P.pitch });
  const lerpPose = (a: CamPose, b: CamPose, k: number): CamPose => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, yaw: a.yaw + wrap(b.yaw - a.yaw) * k, pitch: a.pitch + (b.pitch - a.pitch) * k });

  function snap(p: V2): V2 {
    if (walkable(layout, p.x, p.z)) return p;
    for (let r = 0.25; r <= 2.5; r += 0.25)
      for (let a = 0; a < 16; a++) {
        const x = p.x + Math.cos((a / 16) * Math.PI * 2) * r;
        const z = p.z + Math.sin((a / 16) * Math.PI * 2) * r;
        if (walkable(layout, x, z)) return { x, z };
      }
    return { x: layout.spawn.x, z: layout.spawn.z };
  }

  function inspectPose(it: ItemRef): CamPose {
    const v = it.slot.view;
    const c = it.center;
    const zm = zoom * (compact ? 0.82 : 1);
    const x = c.x + (v.x - c.x) * zm;
    const y = c.y + (v.y - c.y) * zm;
    const z = c.z + (v.z - c.z) * zm;
    return { x, y, z, yaw: yawTo(c.x - x, c.z - z), pitch: Math.atan2(c.y - y, Math.hypot(c.x - x, c.z - z)) };
  }

  function stopAuto() {
    auto = null;
    world.setBeacon(null);
    world.setTap(null);
  }

  /** the nearest spot a person can stand on, or null when nothing is close enough */
  function nearWalkable(x: number, z: number, maxR = 1.2): V2 | null {
    if (walkable(layout, x, z)) return { x, z };
    for (let r = 0.2; r <= maxR + 1e-6; r += 0.2)
      for (let a = 0; a < 20; a++) {
        const px = x + Math.cos((a / 20) * Math.PI * 2) * r;
        const pz = z + Math.sin((a / 20) * Math.PI * 2) * r;
        if (walkable(layout, px, pz)) return { x: px, z: pz };
      }
    return null;
  }

  function turnBy(rad: number) {
    if (mode === 'intro') finishIntro();
    if (mode === 'inspect') leaveInspect(true);
    stopAuto();
    lookHold = 0;
    fling.yaw = 0;
    const base = turnAnim ? turnAnim.to : P.yaw;
    turnAnim = { from: P.yaw, to: base + rad, t: 0, dur: 0.38 };
  }
  function stepTurn(dt: number) {
    if (!turnAnim) return;
    turnAnim.t += dt;
    const k = ease(clamp(turnAnim.t / turnAnim.dur, 0, 1));
    P.yaw = turnAnim.from + (turnAnim.to - turnAnim.from) * k;
    if (turnAnim.t >= turnAnim.dur) turnAnim = null;
  }

  function walkTo(to: V2, opt: { face?: V2 | number; then?: () => void; beacon?: THREE.Vector3 } = {}) {
    if (mode === 'intro') finishIntro();
    if (mode === 'inspect') leaveInspect(true);
    turnAnim = null;
    lookHold = 0;
    fling.yaw = 0;
    world.setTap(null);
    const dest = snap(to);
    const from = { x: P.x, z: P.z };
    const path = walkable(layout, from.x, from.z) ? findPath(layout, from, dest) : [dest];
    const face = opt.face === undefined ? null : typeof opt.face === 'number' ? opt.face : yawTo(opt.face.x - dest.x, opt.face.z - dest.z);
    auto = { path, i: 0, v: 0, phase: 'move', face, then: opt.then };
    world.setBeacon(opt.beacon ?? null);
  }

  /* ───────────── intro ───────────── */
  function finishIntro() {
    if (mode !== 'intro') return;
    mode = 'walk';
    P.x = layout.spawn.x;
    P.z = layout.spawn.z;
    P.yaw = layout.spawn.yaw;
    handlers.intro?.(false);
    world.say('Namaste! Ask me anything.');
    window.clearTimeout(sayTimer);
    sayTimer = window.setTimeout(() => world.say(null), 4200);
  }

  /* ───────────── looking closely ───────────── */
  function enterInspect(it: ItemRef) {
    if (mode === 'intro') finishIntro();
    stopAuto();
    world.setHover(null);
    hoverTarget = null;
    handlers.hover?.(null);
    inspected = it;
    mode = 'inspect';
    zoom = 1;
    const sp = snap({ x: it.slot.view.x, z: it.slot.view.z });
    P.x = sp.x;
    P.z = sp.z;
    const to = inspectPose(it);
    P.yaw = to.yaw;
    P.pitch = 0;
    cine = { from: cam, to: () => inspectPose(it), t: 0, dur: 0.85 };
    handlers.inspect?.(it.product);
  }

  function leaveInspect(instant = false) {
    if (mode !== 'inspect') return;
    inspected = null;
    mode = 'walk';
    handlers.inspect?.(null);
    if (instant) {
      cine = null;
      cam = walkingPose();
    } else cine = { from: cam, to: walkingPose, t: 0, dur: 0.6 };
  }

  function focus(it: ItemRef) {
    if (inspected === it) return;
    const v = it.slot.view;
    const d = Math.hypot(v.x - P.x, v.z - P.z);
    if (d < 0.8 || (d < 3 && currentRoom() === it.room.index && mode !== 'intro')) {
      enterInspect(it);
      return;
    }
    walkTo({ x: v.x, z: v.z }, { face: { x: it.center.x, z: it.center.z }, beacon: it.center, then: () => enterInspect(it) });
  }

  /* ───────────── picking ───────────── */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const tmpA = new THREE.Vector3();
  type Hit = { kind: 'item'; it: ItemRef; t: number } | { kind: 'hot'; h: Hotspot; t: number } | { kind: 'keeper'; t: number } | { kind: 'floor'; x: number; z: number; t: number } | { kind: 'wall'; x: number; z: number; fx: number; fz: number; t: number };
  function pick(cx: number, cy: number): Hit | null {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const ro = ray.ray.origin;
    const rd = ray.ray.direction;
    /** distance along the ray to a flat rectangle, or -1. Only the face turned towards the shopper counts. */
    const rectHit = (tg: Target, max: number) => {
      const denom = rd.dot(tg.normal);
      if (denom > -1e-4) return -1;
      const t = tmpA.copy(tg.center).sub(ro).dot(tg.normal) / denom;
      if (t < 0.02 || t > max) return -1;
      tmpA.copy(ro).addScaledVector(rd, t).sub(tg.center);
      return Math.abs(tmpA.dot(tg.right)) <= tg.hw && Math.abs(tmpA.dot(tg.up)) <= tg.hh ? t : -1;
    };
    const sphere = (c: THREE.Vector3, r: number, max: number) => {
      const ox = c.x - ro.x;
      const oy = c.y - ro.y;
      const oz = c.z - ro.z;
      const tca = ox * rd.x + oy * rd.y + oz * rd.z;
      if (tca < 0) return -1;
      const d2 = ox * ox + oy * oy + oz * oz - tca * tca;
      if (d2 > r * r) return -1;
      const t = tca - Math.sqrt(r * r - d2);
      return t > 0.02 && t < max ? t : -1;
    };
    let best: Hit | null = null;
    for (const it of world.list) {
      if (!it.holder.visible) continue;
      const t = rectHit(it, 12);
      if (t < 0 || (best && t >= best.t)) continue;
      if (rayWallDistance(layout, ro, rd, t) < t) continue;
      best = { kind: 'item', it, t };
    }
    for (const h of world.hotspots) {
      const t = rectHit(h, 16);
      if (t < 0 || (best && t >= best.t)) continue;
      if (rayWallDistance(layout, ro, rd, t) < t) continue;
      best = { kind: 'hot', h, t };
    }
    const tk = sphere(world.keeper.pick, world.keeper.radius, 14);
    if (tk > 0 && (!best || tk < best.t) && rayWallDistance(layout, ro, rd, tk) >= tk) best = { kind: 'keeper', t: tk };
    if (!best) {
      // the floor, or failing that the wall: either way the shopper walks there
      const wallT = rayWallDistance(layout, ro, rd, 30);
      const floorT = rd.y < -0.02 ? -ro.y / rd.y : Infinity;
      const flat = Math.hypot(rd.x, rd.z);
      if (floorT > 0 && floorT < 24 && floorT <= wallT) best = { kind: 'floor', x: ro.x + rd.x * floorT, z: ro.z + rd.z * floorT, t: floorT };
      else if (wallT < 30 && wallT > 0.4 && flat > 0.05) {
        const fx = ro.x + rd.x * wallT;
        const fz = ro.z + rd.z * wallT;
        best = { kind: 'wall', x: fx - (rd.x / flat) * 1.05, z: fz - (rd.z / flat) * 1.05, fx, fz, t: wallT };
      }
    }
    return best;
  }

  function walkToKeeper() {
    const k = layout.keeper;
    const c = layout.counter;
    walkTo({ x: c.x1 + 0.85, z: k.z }, { face: { x: k.x, z: k.z }, then: () => handlers.keeper?.() });
  }

  /* ───────────── input ───────────── */
  const typing = (e: Event) => {
    const t = e.target as HTMLElement | null;
    return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') {
      if (mode === 'inspect') {
        leaveInspect();
        e.preventDefault();
      }
      return;
    }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'q', 'e', 'shift'].includes(k)) {
      if (mode === 'intro') finishIntro();
      if (mode === 'inspect' && k !== 'shift') leaveInspect(true);
      keys.add(k);
      if (!['shift'].includes(k)) stopAuto();
      e.preventDefault();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
  const onBlur = () => keys.clear();

  const onPointerDown = (e: PointerEvent) => {
    if (pointer.down) return;
    if (mode === 'intro') finishIntro();
    pointer.down = true;
    pointer.id = e.pointerId;
    pointer.dragged = false;
    pointer.sx = pointer.x = pointer.lx = e.clientX;
    pointer.sy = pointer.y = pointer.ly = e.clientY;
    pointer.st = pointer.lt = performance.now();
    fling.yaw = fling.pitch = 0;
    pointer.touch = e.pointerType !== 'mouse';
    pointer.active = true;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };
  const onPointerMove = (e: PointerEvent) => {
    if (pointer.down && e.pointerId === pointer.id) {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      if (!pointer.dragged && Math.hypot(e.clientX - pointer.sx, e.clientY - pointer.sy) > (pointer.touch ? 9 : 6)) pointer.dragged = true;
      // drag to look, the way a street-view photo turns: the picture follows the finger
      if (pointer.dragged && mode === 'walk' && !cine) {
        const now = e.timeStamp || performance.now();
        const dt = Math.max(8, now - pointer.lt) / 1000;
        const k = (pointer.touch ? 0.0046 : 0.0034) * (78 / camera.fov);
        const dyaw = (e.clientX - pointer.lx) * k;
        const dpitch = (e.clientY - pointer.ly) * k;
        turnAnim = null;
        P.yaw += dyaw;
        P.pitch = clamp(P.pitch + dpitch, -0.8, 0.8);
        lookHold = 2.2;
        fling.yaw = fling.yaw * 0.5 + (dyaw / dt) * 0.5;
        fling.pitch = 0;
        pointer.lx = e.clientX;
        pointer.ly = e.clientY;
        pointer.lt = now;
      }
    } else {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = e.pointerType === 'mouse';
    }
  };
  const onPointerUp = (e: PointerEvent) => {
    if (e.pointerId !== pointer.id) return;
    pointer.down = false;
    pointer.id = -1;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (pointer.dragged && performance.now() - pointer.lt > 90) fling.yaw = 0;
    if (pointer.dragged || performance.now() - pointer.st > 700 || cine) return;
    const hit = pick(e.clientX, e.clientY);
    if (hit?.kind === 'item') focus(hit.it);
    else if (hit?.kind === 'hot') handlers.hotspot?.(hit.h);
    else if (hit?.kind === 'keeper') walkToKeeper();
    else if (hit?.kind === 'floor' || hit?.kind === 'wall') {
      const dest = nearWalkable(hit.x, hit.z, hit.kind === 'wall' ? 1.6 : 1.2);
      if (dest) {
        walkTo(dest, hit.kind === 'wall' ? { face: { x: hit.fx, z: hit.fz } } : {});
        world.setTap(dest);
      } else if (mode === 'inspect') leaveInspect();
    } else if (mode === 'inspect') leaveInspect();
  };
  const onPointerLeave = () => {
    if (!pointer.down) pointer.active = false;
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    if (mode === 'intro') finishIntro();
    if (mode === 'inspect') {
      zoom = clamp(zoom + e.deltaY * 0.0012, 0.55, 1.35);
      return;
    }
    stopAuto();
    const f = clamp(-e.deltaY * 0.0045, -1.2, 1.2);
    const dx = -Math.sin(P.yaw) * f;
    const dz = -Math.cos(P.yaw) * f;
    tryMove(dx, dz);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  const onLost = (e: Event) => {
    e.preventDefault();
    handlers.error?.('The 3D view was interrupted. Reload to walk in again.');
  };
  canvas.addEventListener('webglcontextlost', onLost);

  /* ───────────── movement ───────────── */
  function tryMove(dx: number, dz: number) {
    const nx = P.x + dx;
    const nz = P.z + dz;
    if (walkable(layout, nx, nz)) {
      P.x = nx;
      P.z = nz;
    } else if (walkable(layout, nx, P.z)) P.x = nx;
    else if (walkable(layout, P.x, nz)) P.z = nz;
  }

  function stepManual(dt: number) {
    const fwd = clamp((keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0), -1, 1);
    const side = (keys.has('e') ? 1 : 0) - (keys.has('q') ? 1 : 0);
    // left is +yaw: A/D and the arrow keys turn the way they point
    const turn = clamp((keys.has('arrowleft') || keys.has('a') ? 1 : 0) - (keys.has('arrowright') || keys.has('d') ? 1 : 0), -1, 1);
    if (turn) {
      turnAnim = null;
      fling.yaw = 0;
      P.yaw += turn * dt * 1.9;
    }
    const m = Math.hypot(fwd, side);
    const sp = (keys.has('shift') ? 3.8 : 2.3) * (m > 1 ? 1 / m : 1);
    const tx = (-Math.sin(P.yaw) * fwd + Math.cos(P.yaw) * side) * sp;
    const tz = (-Math.cos(P.yaw) * fwd - Math.sin(P.yaw) * side) * sp;
    const a = Math.min(1, dt * 9);
    P.vx += (tx - P.vx) * a;
    P.vz += (tz - P.vz) * a;
    if (Math.abs(P.vx) + Math.abs(P.vz) > 0.01) tryMove(P.vx * dt, P.vz * dt);
    P.speed = Math.hypot(P.vx, P.vz);
    if (lookHold <= 0 || fwd || side) P.pitch += -P.pitch * Math.min(1, dt * 3);
    if (fwd || side || turn) stopAuto();
  }

  function stepAuto(dt: number) {
    if (!auto) return;
    P.vx = P.vz = 0;
    if (auto.phase === 'move') {
      const wp = auto.path[auto.i];
      const dx = wp.x - P.x;
      const dz = wp.z - P.z;
      const d = Math.hypot(dx, dz);
      const lastLeg = auto.i === auto.path.length - 1;
      auto.v = Math.min(1, auto.v + dt * 2.6);
      const sp = (lastLeg ? clamp(d * 2.4 + 0.7, 0.7, 3.4) : 3.4) * (0.3 + 0.7 * auto.v);
      const step = Math.min(d, sp * dt);
      if (d > 1e-4) {
        P.x += (dx / d) * step;
        P.z += (dz / d) * step;
      }
      P.speed = step / Math.max(dt, 1e-4);
      if (lookHold <= 0) {
        if (d > 0.08) P.yaw += wrap(yawTo(dx, dz) - P.yaw) * Math.min(1, dt * 7);
        P.pitch += -P.pitch * Math.min(1, dt * 3);
      }
      if (step >= d - 1e-4) {
        auto.i++;
        if (auto.i >= auto.path.length) auto.phase = 'turn';
      }
    } else {
      P.speed = 0;
      const face = auto.face;
      if (face === null || lookHold > 0) return finishAuto();
      const diff = wrap(face - P.yaw);
      P.yaw += diff * Math.min(1, dt * 6);
      P.pitch += -P.pitch * Math.min(1, dt * 4);
      if (Math.abs(diff) < 0.03) finishAuto();
    }
  }
  function finishAuto() {
    const a = auto;
    auto = null;
    world.setBeacon(null);
    if (a?.then) a.then();
    else handlers.arrive?.(currentRoom());
  }

  /* ───────────── per frame ───────────── */
  const proj = new THREE.Vector3();
  function resize() {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(pixel);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 78 : w / h < 1.2 ? 72 : 68;
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  function tick(now: number) {
    if (disposed) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;

    if (mode === 'intro') {
      introT += dt;
      const k = ease(clamp(introT / 3.4, 0, 1));
      // on a tall, narrow screen start further back so the whole shop front fits
      const z0 = layout.intro.z + Math.max(0, (0.9 - camera.aspect) * 5);
      P.x = layout.intro.x + (layout.spawn.x - layout.intro.x) * k;
      P.z = z0 + (layout.spawn.z - z0) * k;
      P.yaw = layout.spawn.yaw;
      P.speed = k > 0 && k < 1 ? 1.8 : 0;
      if (introT >= 3.4) finishIntro();
    } else if (mode === 'walk' && !cine) {
      if (auto) stepAuto(dt);
      else {
        stepManual(dt);
        stepTurn(dt);
      }
    } else if (mode === 'walk') {
      P.speed = 0;
    }
    if (lookHold > 0) lookHold = Math.max(0, lookHold - dt);
    if (!pointer.down && (fling.yaw !== 0 || fling.pitch !== 0) && mode === 'walk' && !cine) {
      P.yaw += fling.yaw * dt;
      fling.yaw *= Math.exp(-dt * 5.5);
      if (Math.abs(fling.yaw) < 0.03) fling.yaw = 0;
    }
    if (P.speed > 0.1) P.bob += dt * (6 + P.speed * 1.6);

    // camera pose
    if (cine) {
      cine.t += dt;
      const k = ease(clamp(cine.t / cine.dur, 0, 1));
      cam = lerpPose(cine.from, cine.to(), k);
      if (cine.t >= cine.dur) {
        const d = cine.done;
        cam = cine.to();
        cine = null;
        d?.();
      }
    } else if (mode === 'inspect' && inspected) cam = inspectPose(inspected);
    else cam = walkingPose();
    camera.position.set(cam.x, cam.y, cam.z);
    camera.rotation.set(cam.pitch, cam.yaw, 0);

    // shift the picture so the piece sits beside the panel
    const wantShift = mode === 'inspect' ? 1 : 0;
    shift += (wantShift - shift) * Math.min(1, dt * 5);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (shift > 0.002) camera.setViewOffset(w, h, compact ? 0 : w * 0.17 * shift, compact ? h * 0.2 * shift : 0, w, h);
    else if (camera.view) camera.clearViewOffset();

    const room = roomIndexAt(layout, camera.position.x, camera.position.z);
    world.update(clock, dt, camera, camera.position.x, camera.position.z, room);

    // hover (mouse only): a frame round whatever is under the pointer, and a label
    let hoverInfo: HoverInfo | null = null;
    let hoverAt: Target | null = null;
    let cursor = 'default';
    if (pointer.active && !pointer.down && mode === 'walk' && !cine && !pointer.touch) {
      const h2 = pick(pointer.x, pointer.y);
      if (h2?.kind === 'item') {
        const p = h2.it.product;
        hoverAt = h2.it;
        hoverInfo = { title: p.name, sub: p.stock <= 0 ? 'Sold out' : formatPrice(p.price), warn: p.stock > 0 && p.stock <= 3 ? `Only ${p.stock} left` : undefined };
        cursor = 'pointer';
      } else if (h2?.kind === 'hot') {
        hoverAt = h2.h;
        hoverInfo = { title: h2.h.title, sub: h2.h.hint };
        cursor = 'pointer';
      } else if (h2?.kind === 'keeper') cursor = 'pointer';
    }
    const key = hoverAt ?? null;
    if (key !== hoverTarget) {
      hoverTarget = key;
      world.setHover(hoverAt);
      handlers.hover?.(hoverInfo);
    }
    canvas.style.cursor = cursor;
    if (label && hoverAt) {
      proj.set(hoverAt.center.x, hoverAt.center.y + hoverAt.hh + 0.06, hoverAt.center.z).project(camera);
      label.style.transform = `translate(${((proj.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-proj.y * 0.5 + 0.5) * h).toFixed(1)}px) translate(-50%, -100%)`;
    }

    renderer.render(world.scene, camera);

    poseT += dt;
    if (poseT > 0.1) {
      poseT = 0;
      handlers.pose?.({ x: P.x, z: P.z, yaw: P.yaw, room });
    }

    // keep the frame rate smooth on weak devices
    if (adaptive && clock > 4) {
      acc += dt;
      frames++;
      if (acc > 1.6) {
        const ms = (acc / frames) * 1000;
        acc = 0;
        frames = 0;
        if (ms > 32 && pixel > 0.75) {
          pixel = Math.max(0.75, pixel - 0.25);
          resize();
        } else if (ms < 17 && pixel < pixelCap) {
          pixel = Math.min(pixelCap, pixel + 0.25);
          resize();
        }
      }
    }
  }
  bakeShadows();
  renderer.setAnimationLoop(tick);

  const engine: Engine = {
    getLayout: () => layout,
    setCatalog(next) {
      const id = inspected?.product.id ?? null;
      leaveInspect(true);
      stopAuto();
      hoverTarget = null;
      handlers.hover?.(null);
      world.dispose();
      layout = buildLayout(next);
      world = buildWorld(layout, worldOptions(next));
      bakeShadows();
      if (mode !== 'intro') {
        const s = snap({ x: P.x, z: P.z });
        P.x = s.x;
        P.z = s.z;
      }
      const again = id ? world.byId.get(id) : null;
      if (again) enterInspect(again);
    },
    walkToRoom(roomId) {
      const r = layout.rooms.find((x) => x.room.id === roomId);
      if (!r) return false;
      walkTo(r.entry, { face: { x: r.center.x, z: r.center.z }, then: () => handlers.arrive?.(r.index) });
      return true;
    },
    walkToProduct(productId, doInspect = true) {
      const it = world.byId.get(productId);
      if (!it) return false;
      if (doInspect) focus(it);
      else walkTo({ x: it.slot.view.x, z: it.slot.view.z }, { face: { x: it.center.x, z: it.center.z }, beacon: it.center });
      return true;
    },
    walkToKeeper,
    inspect(productId) {
      const it = world.byId.get(productId);
      if (!it) return false;
      focus(it);
      return true;
    },
    release: () => leaveInspect(),
    turnBy,
    setCompact(on) {
      compact = on;
    },
    setLabel(el) {
      label = el;
    },
    say(text, ms = 4200) {
      world.say(text);
      window.clearTimeout(sayTimer);
      if (text) sayTimer = window.setTimeout(() => world.say(null), ms);
    },
    skipIntro: finishIntro,
    pose: () => ({ x: P.x, z: P.z, yaw: P.yaw, room: currentRoom() }),
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      window.clearTimeout(sayTimer);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('webglcontextlost', onLost);
      ro.disconnect();
      world.dispose();
      env.dispose();
      renderer.dispose();
    },
  };
  if (query.has('debug')) {
    /** where a hotspot or piece sits on the screen, for tests that tap it */
    const screen = (id: string) => {
      const t = world.hotspots.find((h) => h.id === id) ?? world.byId.get(id);
      if (!t) return null;
      const v = t.center.clone().project(camera);
      const r = canvas.getBoundingClientRect();
      return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height, depth: v.z };
    };
    const target = (id: string) => {
      const t = world.byId.get(id);
      return t ? { x: t.center.x, y: t.center.y, z: t.center.z, nx: t.normal.x, nz: t.normal.z } : null;
    };
    const hot = () => world.hotspots.map((h) => ({ id: h.id, kind: h.kind, title: h.title, x: h.center.x, y: h.center.y, z: h.center.z }));
    (window as unknown as { __walk?: unknown }).__walk = { engine, P, THREE, screen, hot, renderer, target, scene: () => world.scene, camera };
  }
  return engine;
}
