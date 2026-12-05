/**
 * Builds the 3D shop from a Layout: a short hall, small rooms, shelves full of boxed pieces whose lids show the
 * product photo, posters and banners from the admin's list, a billing counter and the shopkeeper.
 * Everything is procedural (no model files). Static geometry is merged per material so the whole shop is a few
 * hundred draw calls, and one baked shadow map gives it depth.
 * The engine owns the renderer, camera and input; this file only makes things and animates the shop's own life.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { roomThemes } from '@/data/meta';
import { livePromos } from '@/data/model';
import type { Product, Promo, PromoTheme } from '@/data/types';
import { loadImage, loadProductPicture } from './artimg';
import { arcOf, archBand, archFill, archSoffit, ceilingWithHole, domeGeo, vaultBand, vaultCap, vaultGeo } from './arch';
import { Kit } from './kit';
import { CARD_H, CARD_W, COLUMN_R, DOOR_W, HALL_H, HALL_HALF, ISLAND_D, ISLAND_L, ISLAND_TRAY_Y, LOBBY, ROOM_D, ROOM_W, TAIL, UNIT_D, UNIT_W, WALL_H, WALL_T, promoSpots, type Layout, type RoomLayout, type SlotLayout, type Spot, type UnitLayout, type Wall } from './layout';
import { bubbleTexture, brandBoardTexture, cardTexture, carpetTexture, clothMaps, domeTexture, glowTexture, marbleMaps, medallionTexture, mirrorTexture, mixHex, outlineTexture, plaqueTexture, plasterMaps, promoTexture, ringTexture, shaftTexture, sheenTexture, softBlobTexture, wallShadeTexture, wallWashTexture, woodMaps, type CardTex, type Fonts, type PromoTex, type SurfaceMaps } from './textures';

export interface WorldOptions {
  fonts: Fonts;
  env: THREE.Texture | null;
  lite: boolean;
  brand: string;
  line: string;
  /** every poster, banner and mirror the admin has set up */
  promos: Promo[];
}

/** Anything on a surface the shopper can tap: a piece on a shelf, a poster, a shelf name, a room sign. */
export interface Target {
  center: THREE.Vector3;
  normal: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  hw: number;
  hh: number;
}
export interface ItemRef extends Target {
  product: Product;
  holder: THREE.Group;
  slot: SlotLayout;
  unit: UnitLayout;
  room: RoomLayout;
  card: CardTex | null;
  front: THREE.Mesh;
  frontMat: THREE.MeshStandardMaterial;
  lid: string;
}
export interface Hotspot extends Target {
  id: string;
  kind: 'promo' | 'shelf' | 'room' | 'counter';
  title: string;
  hint: string;
  promo?: Promo;
  shelfId?: string;
  roomId?: string;
}

export interface World {
  scene: THREE.Scene;
  list: ItemRef[];
  byId: Map<string, ItemRef>;
  hotspots: Hotspot[];
  keeper: { pick: THREE.Vector3; radius: number; head: THREE.Vector3 };
  update(t: number, dt: number, cam: THREE.Camera, px: number, pz: number, roomIndex: number): void;
  setHover(t: Target | null): void;
  /** make every room and piece visible (used once, so the baked shadows cover the whole shop) */
  showAll(): void;
  setBeacon(p: THREE.Vector3 | null): void;
  /** a ring on the floor where the shopper tapped to walk (null clears it) */
  setTap(p: { x: number; z: number } | null): void;
  say(text: string | null): void;
  dispose(): void;
}

type V3 = [number, number, number];

const HALL_WALL = '#E9E0D0';
const EXT = '#221b15';
const BRASS = '#E3B865';
const WT = 1.2; // wallpaper tile, metres
const LIGHT_I = 11;
/** the hall is roofed by a shallow barrel vault that springs at HS and peaks at HALL_H */
const HS = 3.1;
const VAULT = HALL_H - HS;
/** doorways are flat arches: straight up to the spring line, then a shallow rise */
const D_SP = 2.0;
const D_RISE = 0.5;
/** the front opening is a taller arch */
const F_W = 2.2;
const F_SP = 2.1;
const F_RISE = 0.55;
/** every room has a shallow painted dome in its ceiling */
const DOME_A = 1.55;
const DOME_H = 0.5;

const col = (c: string | number) => new THREE.Color(c);
const css = (c: string | number) => `#${col(c).getHexString()}`;
const lum = (c: string | number) => {
  const k = col(c);
  return 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b;
};

/** Collects static pieces and merges them per material into a handful of meshes. */
class Batch {
  private parts = new Map<string, { mat: THREE.Material; cast: boolean; geos: THREE.BufferGeometry[] }>();
  add(geo: THREE.BufferGeometry, mat: THREE.Material, m: THREE.Matrix4, cast = true) {
    const key = mat.uuid + (cast ? 'c' : 'n');
    let p = this.parts.get(key);
    if (!p) this.parts.set(key, (p = { mat, cast, geos: [] }));
    const g = geo.clone();
    // merging needs every piece indexed or none of them: give the unindexed ones (extrusions, gems) a trivial index
    if (!g.index) g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
    g.applyMatrix4(m);
    p.geos.push(g);
  }
  flush(parent: THREE.Object3D) {
    for (const p of this.parts.values()) {
      const merged = p.geos.length ? mergeGeometries(p.geos, false) : null;
      const make = (g: THREE.BufferGeometry) => {
        const mesh = new THREE.Mesh(g, p.mat);
        mesh.castShadow = p.cast;
        mesh.receiveShadow = true;
        parent.add(mesh);
      };
      if (merged) {
        p.geos.forEach((g) => g.dispose());
        make(merged);
      } else p.geos.forEach(make);
    }
    this.parts.clear();
  }
}

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
function xf(p: V3, r: V3 = [0, 0, 0], parent?: THREE.Matrix4, s: V3 | number = 1): THREE.Matrix4 {
  _e.set(r[0], r[1], r[2], 'YXZ');
  _q.setFromEuler(_e);
  if (typeof s === 'number') _s.set(s, s, s);
  else _s.set(s[0], s[1], s[2]);
  const m = new THREE.Matrix4().compose(_v.set(p[0], p[1], p[2]), _q, _s);
  return parent ? m.premultiply(parent) : m;
}

export function buildWorld(layout: Layout, o: WorldOptions): World {
  const kit = new Kit(o.env);
  const extraMats: THREE.Material[] = [];
  const extraTex: THREE.Texture[] = [];
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#14100d');
  scene.fog = new THREE.FogExp2('#14100d', 0.013);
  if (o.env) {
    scene.environment = o.env;
    scene.environmentIntensity = 0.28;
  }
  const shell = new THREE.Group();
  scene.add(shell);
  const roomGroups = layout.rooms.map(() => {
    const g = new THREE.Group();
    scene.add(g);
    return g;
  });
  const shellB = new Batch();
  const roomB = layout.rooms.map(() => new Batch());
  const dyn = (obj: THREE.Object3D) => obj.traverse((c) => (c.userData.dynamic = true));

  /* ───────────── materials and shapes ───────────── */
  const M = (c: string | number, r = 0.85) => kit.matte(c, r);
  const B = (c: string | number, extra: THREE.MeshBasicMaterialParameters = {}) => kit.basic(c, extra);
  /** one neutral plaster, wood and cloth each: every wall, board and lid is that texture tinted by its own colour */
  const TS = o.lite ? 256 : 512;
  const own2 = (m: SurfaceMaps) => {
    kit.own(m.map);
    kit.own(m.grey);
    return m;
  };
  const tint = (c: string | number, k: number) => new THREE.Color(c).multiplyScalar(k);
  const plasterSet = own2(plasterMaps('#f0f0f0'));
  const clothSet = own2(clothMaps('#dcdcdc'));
  const woodSets = new Map<string, SurfaceMaps>();
  const woodSet = (planks: number, vertical = false): SurfaceMaps => {
    const key = `${planks}:${vertical}`;
    let w = woodSets.get(key);
    if (!w) {
      if (vertical) {
        const base = woodSet(planks);
        const turn = (t: THREE.CanvasTexture) => {
          const c = t.clone();
          c.rotation = Math.PI / 2;
          c.center.set(0.5, 0.5);
          c.needsUpdate = true;
          return kit.own(c);
        };
        w = { map: turn(base.map), grey: turn(base.grey) };
      } else w = own2(woodMaps('#c4c4c4', planks, TS));
      woodSets.set(key, w);
    }
    return w;
  };
  const paper = (c: string, bump = 0.7) => kit.mat(`paper:${c}:${bump}`, () => new THREE.MeshStandardMaterial({ color: tint(c, 1.12), map: plasterSet.map, bumpMap: plasterSet.grey, bumpScale: bump, roughness: 0.93 }));
  const wood = (c: string, r = 0.55, vertical = false) =>
    kit.mat(`wood:${c}:${r}:${vertical}`, () => {
      const w = woodSet(1, vertical);
      return new THREE.MeshStandardMaterial({ color: tint(c, 1.5), map: w.map, bumpMap: w.grey, bumpScale: 1, roughness: r, metalness: 0.02 });
    });
  const cloth = (c: string | number, bump = 0.5) => kit.mat(`cloth:${c}:${bump}`, () => new THREE.MeshStandardMaterial({ color: tint(c, 1.38), map: clothSet.map, bumpMap: clothSet.grey, bumpScale: bump, roughness: 0.92 }));
  const marbleFloor = (a: string, b: string, key: string) =>
    kit.mat(`marble:${key}`, () => {
      const m = own2(marbleMaps(a, b, TS));
      const base = { map: m.map, roughnessMap: m.grey, roughness: 1, metalness: 0.02, envMapIntensity: 0.9 };
      return o.lite ? new THREE.MeshStandardMaterial(base) : new THREE.MeshPhysicalMaterial({ ...base, clearcoat: 0.6, clearcoatRoughness: 0.12 });
    });
  const woodFloor = (c: string) =>
    kit.mat(`woodfloor:${c}`, () => {
      const w = woodSet(4);
      const base = { color: tint(c, 1.5), map: w.map, bumpMap: w.grey, bumpScale: 0.8, roughness: 0.42, metalness: 0.02 };
      return o.lite ? new THREE.MeshStandardMaterial(base) : new THREE.MeshPhysicalMaterial({ ...base, clearcoat: 0.35, clearcoatRoughness: 0.2 });
    });
  const brass = kit.mat('brass', () => new THREE.MeshStandardMaterial({ color: BRASS, metalness: 1, roughness: 0.3, envMap: o.env, envMapIntensity: 1.2 }));
  const mirrorMat = kit.mat('mirror', () => {
    const map = mirrorTexture();
    kit.own(map);
    return new THREE.MeshStandardMaterial({ map, color: '#ffffff', metalness: 0.15, roughness: 0.18, emissive: '#dfe6f7', emissiveMap: map, emissiveIntensity: 0.55, envMap: o.env, envMapIntensity: 0.6 });
  });
  const led = B('#fff0d2');
  const ceilMat = (c: string) => kit.mat(`ceil:${c}`, () => new THREE.MeshStandardMaterial({ color: tint(c, 1.1), map: plasterSet.map, bumpMap: plasterSet.grey, bumpScale: 0.4, roughness: 1, emissive: c, emissiveIntensity: 0.1 }));
  const signMat = (t: THREE.Texture) => kit.mat(`sign:${t.uuid}`, () => new THREE.MeshBasicMaterial({ map: t, color: '#e8e2d6', toneMapped: false }));
  const glassMat = kit.mat('glass', () => new THREE.MeshStandardMaterial({ color: '#cfdcff', metalness: 0, roughness: 0.05, transparent: true, opacity: 0.11, envMapIntensity: 1.4, depthWrite: false }));
  const addMat = (key: string, map: THREE.Texture, extra: THREE.MeshBasicMaterialParameters = {}) =>
    kit.mat(key, () => new THREE.MeshBasicMaterial({ map: kit.own(map), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, ...extra }));
  const sheenMat = addMat('sheen', sheenTexture(), { opacity: 0.5 });
  const washMat = addMat('wash', wallWashTexture());
  const washSoft = addMat('washsoft', wallWashTexture(), { opacity: 0.55 });
  const streakMat = addMat('streak', glowTexture('rgba(255,240,222,0.3)', 'rgba(255,240,222,0)'));
  const decalMap = { sq: kit.own(softBlobTexture(false)), round: kit.own(softBlobTexture(true)), edge: kit.own(wallShadeTexture()) };
  const decalMat = (k: 'sq' | 'round' | 'edge', op: number) =>
    kit.mat(`decal:${k}:${op}`, () => new THREE.MeshBasicMaterial({ map: decalMap[k], transparent: true, opacity: op, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));

  const uvPlane = (w: number, h: number, tu: number, tv: number) =>
    kit.geo(`up:${w.toFixed(3)}:${h.toFixed(3)}:${tu}:${tv}`, () => {
      const g = new THREE.PlaneGeometry(w, h);
      if (tu > 0) {
        const uv = g.getAttribute('uv') as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tu, (uv.getY(i) * h) / (tv || tu));
      }
      return g;
    });
  const pl = (b: Batch, mat: THREE.Material, w: number, h: number, pos: V3, rot: V3 = [0, 0, 0], opt: { parent?: THREE.Matrix4; tu?: number; tv?: number; cast?: boolean } = {}) =>
    b.add(uvPlane(w, h, opt.tu ?? 0, opt.tv ?? opt.tu ?? 0), mat, xf(pos, rot, opt.parent), opt.cast ?? true);
  const bx = (b: Batch, mats: THREE.Material | (THREE.Material | null)[], size: V3, pos: V3, opt: { parent?: THREE.Matrix4; tile?: number; ry?: number; cast?: boolean } = {}) => {
    const [w, h, d] = size;
    const m = Array.isArray(mats) ? mats : [mats, mats, mats, mats, mats, mats];
    const P = xf(pos, [0, opt.ry ?? 0, 0], opt.parent);
    const t = opt.tile ?? 0;
    const face = (i: number, gw: number, gh: number, at: V3, rot: V3) => {
      const mat = m[i];
      if (mat) b.add(uvPlane(gw, gh, t, t), mat, xf(at, rot, P), opt.cast ?? true);
    };
    face(0, d, h, [w / 2, 0, 0], [0, Math.PI / 2, 0]);
    face(1, d, h, [-w / 2, 0, 0], [0, -Math.PI / 2, 0]);
    face(2, w, d, [0, h / 2, 0], [-Math.PI / 2, 0, 0]);
    face(3, w, d, [0, -h / 2, 0], [Math.PI / 2, 0, 0]);
    face(4, w, h, [0, 0, d / 2], [0, 0, 0]);
    face(5, w, h, [0, 0, -d / 2], [0, Math.PI, 0]);
  };
  const cyl = (b: Batch, mat: THREE.Material, rt: number, rb: number, h: number, pos: V3, opt: { parent?: THREE.Matrix4; seg?: number; cast?: boolean } = {}) =>
    b.add(kit.geo(`cyl:${rt}:${rb}:${h}:${opt.seg ?? 16}`, () => new THREE.CylinderGeometry(rt, rb, h, opt.seg ?? 16)), mat, xf(pos, [0, 0, 0], opt.parent), opt.cast ?? true);
  const ball = (b: Batch, mat: THREE.Material, r: number, pos: V3, sc: V3 | number = 1, parent?: THREE.Matrix4) => b.add(kit.geo('ball', () => new THREE.SphereGeometry(1, 14, 10)), mat, xf(pos, [0, 0, 0], parent, typeof sc === 'number' ? sc * r : [sc[0] * r, sc[1] * r, sc[2] * r]), true);
  const dyBall = (parent: THREE.Object3D, r: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(kit.geo('ball', () => new THREE.SphereGeometry(1, 14, 10)), mat);
    m.scale.setScalar(r);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const limb = (parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(kit.geo('limb', () => new THREE.CylinderGeometry(1, 1, 1, 10)), mat);
    const dir = b.clone().sub(a);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    m.scale.set(r, dir.length(), r);
    parent.add(m);
    return m;
  };
  const poolMat = kit.mat('pool', () => new THREE.MeshBasicMaterial({ map: kit.own(glowTexture('rgba(255,232,196,0.5)', 'rgba(255,232,196,0)')), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const pool = (parent: THREE.Object3D, x: number, z: number, size: number) => {
    if (o.lite) return;
    const m = new THREE.Mesh(kit.geo(`pool:${size}`, () => new THREE.PlaneGeometry(size, size)), poolMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.016, z);
    parent.add(m);
  };
  const plane = (parent: THREE.Object3D, mat: THREE.Material, w: number, h: number, pos: V3, yaw = 0) => {
    const m = new THREE.Mesh(kit.geo(`pn:${w.toFixed(3)}:${h.toFixed(3)}`, () => new THREE.PlaneGeometry(w, h)), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.y = yaw;
    parent.add(m);
    return m;
  };
  /** a soft shadow on the floor under a piece of furniture */
  const blob = (b: Batch, kind: 'sq' | 'round', w: number, d: number, x: number, z: number, yaw = 0, op = 0.85, y = 0.013) => pl(b, decalMat(kind, op), w, d, [x, y, z], [-Math.PI / 2, yaw, 0], { cast: false });
  /** shade where a wall meets the floor. (dx, dz) points from the strip toward the wall */
  const edgeShade = (b: Batch, wx: number, wz: number, dx: number, dz: number, len: number, wd = 0.5, op = 0.8) =>
    pl(b, decalMat('edge', op), len, wd, [wx - dx * (wd / 2), 0.011, wz - dz * (wd / 2)], [-Math.PI / 2, Math.atan2(-dx, -dz), 0], { cast: false });
  const haloMat = kit.mat('halo', () => new THREE.SpriteMaterial({ map: kit.own(glowTexture('rgba(255,236,205,0.85)', 'rgba(255,236,205,0)')), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  /** a soft bloom round a bright lamp */
  const halo = (parent: THREE.Object3D, x: number, y: number, z: number, size: number) => {
    if (o.lite) return;
    const sp = new THREE.Sprite(haloMat);
    sp.position.set(x, y, z);
    sp.scale.set(size, size, 1);
    sp.renderOrder = 4;
    parent.add(sp);
  };
  const plaque = (title: string, sub: string | null, bg: string, fg: string, border: string, tw = 1024, th = 256, size?: number) => signMat(kit.own(plaqueTexture(o.fonts, title, sub, { bg, fg, border, w: tw, h: th, size })));

  /* ───────────── tappable things ───────────── */
  const hotspots: Hotspot[] = [];
  const basis = (yaw: number) => ({ right: new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), normal: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), up: new THREE.Vector3(0, 1, 0) });
  const hotspot = (h: Omit<Hotspot, keyof Target> & { at: V3; yaw: number; hw: number; hh: number }) => {
    const { at, yaw, hw, hh, ...rest } = h;
    hotspots.push({ ...rest, center: new THREE.Vector3(at[0], at[1], at[2]), hw, hh, ...basis(yaw) });
  };

  /* ───────────── lights ───────────── */
  scene.add(new THREE.HemisphereLight('#fff3ea', '#8a7864', o.lite ? 0.55 : 0.42));
  const sun = new THREE.DirectionalLight('#ffe8cf', 0.6);
  {
    const b = layout.bounds;
    const cx = (b.x0 + b.x1) / 2;
    const cz = (b.z0 + b.z1) / 2;
    const S = Math.hypot(b.x1 - b.x0, b.z1 - b.z0) / 2 + 1.5;
    sun.position.set(cx + 2.5, 16, cz + 3.5);
    sun.target.position.set(cx, 0, cz);
    sun.castShadow = true;
    sun.shadow.mapSize.set(o.lite ? 1024 : 2048, o.lite ? 1024 : 2048);
    const sc = sun.shadow.camera;
    sc.left = -S;
    sc.right = S;
    sc.top = S;
    sc.bottom = -S;
    sc.near = 1;
    sc.far = 40;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);
  }
  // the lamps that really light the shop hang under the chandeliers: one in the lobby, one in every bay, one in every room
  const anchors: THREE.Vector3[] = [];
  const slotsAlong = Math.max(1, Math.round((layout.length - LOBBY - TAIL) / ROOM_D));
  const bays = Array.from({ length: slotsAlong }, (_, k) => -(LOBBY + k * ROOM_D + ROOM_D / 2));
  anchors.push(new THREE.Vector3(0, 2.75, -LOBBY / 2));
  for (const z of bays) anchors.push(new THREE.Vector3(0, 2.85, z));
  for (const r of layout.rooms) anchors.push(new THREE.Vector3(r.center.x, 2.85, r.zc));
  const K = o.lite ? 3 : 5;
  const lights = Array.from({ length: K }, () => {
    const light = new THREE.PointLight('#ffd8ae', 0, 10, 2);
    light.userData.dynamic = true;
    scene.add(light);
    return { light, anchor: -1, k: 0 };
  });
  let lightsPrimed = false;

  /* ───────────── hall ───────────── */
  const L = layout.length;
  const hallW = HALL_HALF * 2;
  const hallP = paper(HALL_WALL);
  const hallFloor = marbleFloor('#f3ede2', '#d9cdb7', 'hall');
  pl(shellB, hallFloor, hallW, L, [0, 0, -L / 2], [-Math.PI / 2, 0, 0], { tu: 1.8, cast: false });
  const runner = kit.mat('runner', () => new THREE.MeshStandardMaterial({ map: kit.own(carpetTexture('#17130f', '#E3B865', 1)), roughness: 0.95 }));
  const medal = kit.mat('medallion', () => new THREE.MeshStandardMaterial({ map: kit.own(medallionTexture()), transparent: true, roughness: 0.4, metalness: 0.05, envMapIntensity: 0.8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  // the runner stops short of an inlaid medallion in front of every pair of doorways
  {
    const MED = 1.2;
    const strip = (a: number, b: number) => {
      if (a - b > 0.2) pl(shellB, runner, 1.3, a - b, [0, 0.006, (a + b) / 2], [-Math.PI / 2, 0, 0], { tu: 1.3, tv: 2.6, cast: false });
    };
    let top = -0.9;
    for (const zb of bays) {
      strip(top, zb + MED);
      pl(shellB, medal, MED * 2, MED * 2, [0, 0.008, zb], [-Math.PI / 2, 0, 0], { cast: false });
      top = zb - MED;
    }
    strip(top, -L + 0.5);
  }
  // a dark marble border with a brass line along both walls
  const borderM = marbleFloor('#2a241f', '#3b332c', 'border');
  for (const sx of [-1, 1]) {
    pl(shellB, borderM, 0.3, L - 0.2, [sx * (HALL_HALF - 0.25), 0.004, -L / 2 - 0.1], [-Math.PI / 2, 0, 0], { tu: 1.8, cast: false });
    bx(shellB, brass, [0.014, 0.004, L - 0.2], [sx * (HALL_HALF - 0.415), 0.005, -L / 2 - 0.1], { cast: false });
  }
  // a shallow barrel vault with a rib over every pier, closed at both ends, and a cove glow along the springing
  const vault = arcOf((HALL_HALF - 0.1) * 2, VAULT);
  const vaultY = (x: number) => HS + vault.cy + Math.sqrt(vault.R * vault.R - x * x);
  const ribM = M('#f3ecde', 0.5);
  shellB.add(vaultGeo(HALL_HALF - 0.1, VAULT, L - 0.2, WT), ceilMat('#ece3d1'), xf([0, HS, -0.2]), false);
  shellB.add(vaultCap(HALL_HALF - 0.1, VAULT, WT), hallP, xf([0, HS, -0.202], [0, Math.PI, 0]), false);
  shellB.add(vaultCap(HALL_HALF - 0.1, VAULT, WT), hallP, xf([0, HS, -L + 0.002]), false);
  for (let k = 0; k <= slotsAlong; k++) shellB.add(archBand((HALL_HALF - 0.1) * 2, VAULT, 0.1, 0.16, true), ribM, xf([0, HS, -(LOBBY + k * ROOM_D)]), false);
  for (const sx of [-1, 1] as const) shellB.add(vaultBand(HALL_HALF - 0.1, VAULT, L - 0.4, 1.1, sx), washSoft, xf([0, HS, -0.3]), false);

  const ext = paper(EXT, 1.1);
  const faceMats = (w: Wall): (THREE.Material | null)[] => {
    const r = w.room >= 0 ? layout.rooms[w.room] : null;
    const th = r ? roomThemes[r.room.theme] : null;
    const roomP = th ? paper(th.wall) : ext;
    if (w.kind === 'hall' || w.kind === 'lintel') {
      const m: THREE.Material[] = [hallP, hallP, hallP, w.kind === 'lintel' ? M(th?.trim ?? '#E8DCC0', 0.5) : hallP, hallP, hallP];
      m[w.side > 0 ? 0 : 1] = roomP;
      if (w.z1 > -0.01) m[4] = ext; // the end that faces the street
      return m;
    }
    if (w.kind === 'far') {
      const m: THREE.Material[] = [ext, ext, ext, ext, ext, ext];
      m[w.side > 0 ? 1 : 0] = roomP;
      return m;
    }
    if (w.kind === 'cross' && r) {
      const m: THREE.Material[] = [ext, ext, ext, ext, ext, ext];
      m[w.z0 < r.zc ? 4 : 5] = roomP;
      return m;
    }
    if (w.kind === 'front') return [hallP, hallP, hallP, hallP, ext, hallP];
    return [hallP, hallP, hallP, hallP, hallP, hallP];
  };
  const skirtH = M('#efe8da', 0.45);
  const railM = M('#efe8da', 0.45);
  const crownH = M('#f3ecde', 0.5);
  const wainM = paper('#201a15', 0.9);
  for (const w of layout.walls) {
    if (w.kind === 'lintel' || (w.kind === 'front' && w.y0 > 0)) continue; // arches close these openings
    const inRoom = w.room >= 0 && (w.kind === 'far' || w.kind === 'cross');
    const b = inRoom ? roomB[w.room] : shellB;
    const len = w.z1 - w.z0;
    const cx = (w.x0 + w.x1) / 2;
    const cz = (w.z0 + w.z1) / 2;
    bx(b, faceMats(w), [w.x1 - w.x0, w.y1 - w.y0, w.z1 - w.z0], [cx, (w.y0 + w.y1) / 2, cz], { tile: WT });
    if (w.kind === 'hall') {
      const xi = w.side * (HALL_HALF - 0.1);
      const into = -w.side;
      // painted wainscot under a dado rail, brass-lined panels, a proper skirting
      bx(shellB, wainM, [0.022, 0.64, len], [xi + into * 0.011, 0.48, cz], { tile: WT });
      bx(shellB, railM, [0.055, 0.05, len], [xi + into * 0.0275, 0.825, cz]);
      bx(shellB, skirtH, [0.04, 0.16, len], [xi + into * 0.02, 0.08, cz]);
      const n = Math.round((len - 0.2) / 1.0);
      if (n >= 1) {
        const pw = (len - 0.1 * (n + 1)) / n;
        for (let i = 0; i < n; i++) {
          const pz = w.z0 + 0.1 + pw / 2 + i * (pw + 0.1);
          const fx = xi + into * 0.026;
          bx(shellB, brass, [0.008, 0.014, pw], [fx, 0.25, pz], { cast: false });
          bx(shellB, brass, [0.008, 0.014, pw], [fx, 0.71, pz], { cast: false });
          for (const sz of [-1, 1]) bx(shellB, brass, [0.008, 0.46, 0.014], [fx, 0.48, pz + sz * (pw / 2 - 0.007)], { cast: false });
        }
      }
      edgeShade(shellB, xi, cz, w.side, 0, len, 0.55, 0.85);
      if (w.room >= 0) {
        const th = roomThemes[layout.rooms[w.room].room.theme];
        const xr = w.side * (HALL_HALF + 0.1);
        bx(roomB[w.room], M(th.trim, 0.5), [0.04, 0.16, len], [xr + w.side * 0.02, 0.08, cz]);
        edgeShade(roomB[w.room], xr, cz, -w.side, 0, len, 0.45, 0.75);
      }
    } else if (inRoom) {
      const r = layout.rooms[w.room];
      const th = roomThemes[r.room.theme];
      if (w.kind === 'far') bx(b, M(th.trim, 0.5), [0.03, 0.14, len], [w.side * (HALL_HALF + ROOM_W) - w.side * 0.115, 0.07, cz]);
      else bx(b, M(th.trim, 0.5), [w.x1 - w.x0, 0.14, 0.03], [cx, 0.07, w.z0 < r.zc ? w.z1 + 0.015 : w.z0 - 0.015]);
    }
  }
  // a cornice round the hall where the vault springs, with the cove light washing the vault and the walls
  for (const sx of [-1, 1] as const) {
    const xi = sx * (HALL_HALF - 0.1);
    bx(shellB, crownH, [0.1, 0.07, L - 0.2], [xi - sx * 0.05, HS - 0.035, -L / 2 - 0.1], { cast: false });
    bx(shellB, crownH, [0.06, 0.05, L - 0.2], [xi - sx * 0.03, HS - 0.095, -L / 2 - 0.1], { cast: false });
    bx(shellB, brass, [0.012, 0.02, L - 0.2], [xi - sx * 0.106, HS - 0.04, -L / 2 - 0.1], { cast: false });
    pl(shellB, washSoft, L - 0.4, 0.6, [xi - sx * 0.006, HS - 0.42, -L / 2], [0, -sx * (Math.PI / 2), 0], { cast: false });
  }
  bx(shellB, crownH, [hallW - 0.2, 0.07, 0.07], [0, HS - 0.035, -L + 0.035], { cast: false });
  bx(shellB, crownH, [hallW - 0.2, 0.07, 0.07], [0, HS - 0.035, -0.2 - 0.035], { cast: false });
  edgeShade(shellB, 0, -L, 0, -1, hallW - 0.2, 0.55, 0.85);
  const trimRing = M('#f1ece6', 0.4);

  // the front: brand board on a parapet, doormat, street, neighbours
  const board = kit.own(brandBoardTexture(o.fonts, o.brand, o.line));
  bx(shellB, M('#16120f', 0.7), [hallW + 0.7, 1.15, 0.3], [0, HALL_H + 0.575, -0.1]);
  bx(shellB, brass, [hallW + 0.8, 0.07, 0.4], [0, HALL_H + 1.18, -0.08]);
  pl(shellB, signMat(board), 3.5, 3.5 * (560 / 2048), [0, HALL_H + 0.56, 0.062], [0, 0, 0], { cast: false });
  // gooseneck lamps over the sign, and a brass frame round the doorway
  pl(shellB, washMat, 3.5, 0.78, [0, HALL_H + 0.66, 0.07], [0, 0, 0], { cast: false });
  const lampM = M('#2c241c', 0.5);
  for (const lx of [-1.2, 0, 1.2]) {
    bx(shellB, lampM, [0.02, 0.1, 0.02], [lx, HALL_H + 1.265, 0.1], { cast: false });
    bx(shellB, lampM, [0.02, 0.02, 0.36], [lx, HALL_H + 1.32, 0.28], { cast: false });
    shellB.add(kit.geo('dome', () => new THREE.SphereGeometry(0.2, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)), brass, xf([lx, HALL_H + 1.22, 0.46], [0, 0, 0], undefined, 0.38), false);
    ball(shellB, B('#fff1d0'), 0.028, [lx, HALL_H + 1.235, 0.46]);
    halo(shell, lx, HALL_H + 1.22, 0.46, 0.6);
  }
  // the entrance is an arch: brass-framed and dark outside, plaster inside
  shellB.add(archFill(F_W, F_RISE, HALL_H - F_SP, WT), ext, xf([0, F_SP, 0.001]), false);
  shellB.add(archFill(F_W, F_RISE, HS - F_SP, WT), hallP, xf([0, F_SP, -0.201], [0, Math.PI, 0]), false);
  shellB.add(archSoffit(F_W, F_RISE, 0.2, WT), brass, xf([0, F_SP, -0.1]), false);
  shellB.add(archBand(F_W, F_RISE, 0.08, 0.12), brass, xf([0, F_SP, 0.06]));
  for (const sx of [-1, 1]) bx(shellB, brass, [0.08, F_SP, 0.12], [sx * (F_W / 2 + 0.04), F_SP / 2, 0.06]);
  bx(shellB, M('#2a2118', 0.5), [hallW + 0.5, 0.14, 0.24], [0, HALL_H + 0.02, 0.0]);
  bx(shellB, brass, [2.2, 0.018, 0.36], [0, 0.009, -0.05], { cast: false });
  pl(shellB, cloth('#2b231c', 1.2), 3.0, 1.5, [0, 0.006, 1.1], [-Math.PI / 2, 0, 0], { cast: false, tu: 0.3 });
  pl(shellB, cloth('#17130f', 1.2), 2.7, 1.2, [0, 0.009, 1.1], [-Math.PI / 2, 0, 0], { cast: false, tu: 0.3 });
  pl(shellB, M('#241e18', 1), 220, 220, [0, -0.02, 40], [-Math.PI / 2, 0, 0], { cast: false });
  pl(shellB, paper('#3a3229', 1.4), 60, 3.2, [0, -0.005, 1.7], [-Math.PI / 2, 0, 0], { cast: false, tu: 1.2 });
  bx(shellB, M('#5a4f40', 0.8), [60, 0.12, 0.2], [0, 0.04, 3.4]);
  const glow = kit.mat('lampglow', () => new THREE.MeshBasicMaterial({ map: kit.own(glowTexture('rgba(255,226,170,0.55)', 'rgba(255,226,170,0)')), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  for (const sx of [-1, 1]) {
    const bxc = sx * (HALL_HALF + 0.2 + 4.2);
    bx(shellB, M(sx < 0 ? '#2a231c' : '#30281f', 0.95), [8.4, 5.2, LOBBY - 0.4], [bxc, 2.6, -(LOBBY - 0.4) / 2]);
    const wf = M('#b79d62', 0.6);
    for (let i = 0; i < 3; i++) {
      const wx = bxc - 2.6 + i * 2.6;
      pl(shellB, B(i === 1 ? '#f2d9a8' : '#2a2118'), 1.7, 1.9, [wx, 1.5, 0.012], [0, 0, 0], { cast: false });
      for (const dy of [-0.99, 0.99]) bx(shellB, wf, [1.86, 0.08, 0.06], [wx, 1.5 + dy, 0.03]);
      for (const dx of [-0.89, 0, 0.89]) bx(shellB, wf, [0.07, 2.06, 0.06], [wx + dx, 1.5, 0.03]);
      bx(shellB, wf, [1.7, 0.05, 0.05], [wx, 1.5, 0.03]);
      bx(shellB, wf, [2.0, 0.07, 0.14], [wx, 0.49, 0.07]);
    }
    const px = sx * 4.6;
    bx(shellB, M('#1b1612', 0.6), [0.07, 3.2, 0.07], [px, 1.6, 2.4]);
    ball(shellB, B('#ffe7bd'), 0.15, [px, 3.25, 2.4]);
    plane(shell, glow, 5, 5, [px, 1.9, 2.5]);
  }

  /* ───────────── chandeliers, wall lamps, columns, domes ───────────── */
  const crystalMat = kit.mat('crystal', () => new THREE.MeshStandardMaterial({ color: '#fff6e6', emissive: '#ffe2b4', emissiveIntensity: 0.7, roughness: 0.1, metalness: 0.15, flatShading: true, envMap: o.env, envMapIntensity: 2 }));
  const candleM = M('#f4ecd8', 0.5);
  const flameM = B('#fff0cc');
  const colM = M('#efe6d3', 0.4);
  const dropGeo = kit.geo('drop', () => new THREE.OctahedronGeometry(0.04));
  const sball = (b: Batch, mat: THREE.Material, r: number, p: V3, sc: V3 | number = 1) =>
    b.add(kit.geo('ball', () => new THREE.SphereGeometry(1, 14, 10)), mat, xf(p, [0, 0, 0], undefined, typeof sc === 'number' ? sc * r : [sc[0] * r, sc[1] * r, sc[2] * r]), false);
  /** a brass ring chandelier: candles round the rim, crystal drops below, a chain up to the ceiling and a soft glow */
  function chandelier(b: Batch, parent: THREE.Object3D, x: number, z: number, topY: number, y: number, R: number, arms: number, tiers: boolean, poolSize: number) {
    const ring = (rr: number, ry: number) => b.add(kit.geo(`chring:${rr.toFixed(2)}`, () => new THREE.TorusGeometry(rr, 0.011, 6, 40)), brass, xf([x, ry, z], [Math.PI / 2, 0, 0]), false);
    const chain = topY - y - 0.16;
    cyl(b, brass, 0.0035, 0.0035, chain, [x, y + 0.16 + chain / 2, z], { seg: 6, cast: false });
    cyl(b, brass, 0.075, 0.05, 0.05, [x, topY - 0.025, z], { seg: 14, cast: false });
    sball(b, brass, 0.05, [x, y + 0.12, z], [1, 1.5, 1]);
    sball(b, brass, 0.06, [x, y + 0.02, z]);
    ring(R, y);
    const crown = (rr: number, ry: number, n: number, drops: boolean, phase: number) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + phase;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const px = x + ca * rr;
        const pz = z + sa * rr;
        bx(b, brass, [rr, 0.012, 0.012], [x + (ca * rr) / 2, ry + 0.01, z + (sa * rr) / 2], { ry: -a, cast: false });
        cyl(b, brass, 0.02, 0.011, 0.034, [px, ry + 0.022, pz], { seg: 8, cast: false });
        cyl(b, candleM, 0.0105, 0.0105, 0.085, [px, ry + 0.082, pz], { seg: 6, cast: false });
        sball(b, flameM, 0.016, [px, ry + 0.14, pz], [0.8, 1.5, 0.8]);
        if (drops && !o.lite) {
          b.add(dropGeo, crystalMat, xf([px, ry - 0.05, pz], [0, 0, 0], undefined, [1, 2.1, 1]), false);
          b.add(dropGeo, crystalMat, xf([x + ca * rr * 0.6, ry - 0.2, z + sa * rr * 0.6], [0, 0, 0], undefined, [1.2, 2.6, 1.2]), false);
        }
      }
    };
    crown(R, y, arms, true, 0.2);
    if (tiers) {
      ring(R * 0.5, y + 0.3);
      crown(R * 0.5, y + 0.3, 6, false, 0);
    }
    if (!o.lite) b.add(dropGeo, crystalMat, xf([x, y - 0.1, z], [0, 0, 0], undefined, [2.2, 6, 2.2]), false);
    halo(parent, x, y + 0.14, z, R * 3.6);
    if (poolSize > 0) {
      pool(parent, x, z, poolSize);
      if (!o.lite) pl(b, streakMat, 0.7, 3.2, [x, 0.014, z], [-Math.PI / 2, 0, 0], { cast: false });
    }
  }
  chandelier(shellB, shell, 0, -LOBBY / 2, HALL_H, 2.62, 0.62, 12, true, 5.4);
  for (const z of bays) chandelier(shellB, shell, 0, z, HALL_H, 2.82, 0.34, 6, false, 4.2);

  const sconceGlow = addMat('sconceglow', glowTexture('rgba(255,214,150,0.3)', 'rgba(255,214,150,0)'));
  const tulipM = kit.mat('tulip', () => new THREE.MeshBasicMaterial({ color: '#ffe8c0', transparent: true, opacity: 0.9, toneMapped: false, side: THREE.DoubleSide }));
  function sconce(sx: number, z: number) {
    const xw = sx * (HALL_HALF - 0.1);
    const into = -sx;
    const y = 2.0;
    const lx = xw + into * 0.14;
    bx(shellB, brass, [0.03, 0.3, 0.075], [xw + into * 0.015, y, z], { cast: false });
    bx(shellB, brass, [0.12, 0.02, 0.02], [xw + into * 0.08, y - 0.08, z], { cast: false });
    cyl(shellB, brass, 0.032, 0.018, 0.04, [lx, y - 0.075, z], { seg: 10, cast: false });
    shellB.add(kit.geo('tulip', () => new THREE.CylinderGeometry(0.05, 0.034, 0.15, 12, 1, true)), tulipM, xf([lx, y + 0.02, z]), false);
    sball(shellB, flameM, 0.02, [lx, y, z], [1, 1.5, 1]);
    pl(shellB, sconceGlow, 1.2, 1.5, [xw + into * 0.004, y + 0.05, z], [0, -sx * (Math.PI / 2), 0], { cast: false });
    halo(shell, lx, y + 0.02, z, 0.5);
  }
  // wall lamps: two in the lobby on each side, and one or two on every plain stretch of hall wall
  for (const sx of [-1, 1]) {
    sconce(sx, -1.2);
    sconce(sx, -4.05);
  }
  for (const w of layout.walls) {
    if (w.kind !== 'hall' || w.room >= 0 || w.z1 > -LOBBY + 0.01) continue;
    const len = w.z1 - w.z0;
    const n = len > 3 ? 2 : len > 0.8 ? 1 : 0;
    for (let i = 0; i < n; i++) sconce(w.side, w.z0 + (len * (i + 0.5)) / n);
  }

  /** a pale column with brass rings, standing against the hall wall beside a doorway */
  function column(x: number, z: number) {
    const H = D_SP;
    const sh = H - 0.405;
    bx(shellB, colM, [0.26, 0.07, 0.26], [x, 0.035, z]);
    cyl(shellB, brass, 0.118, 0.124, 0.035, [x, 0.0875, z], { seg: 20 });
    cyl(shellB, colM, 0.088, 0.1, sh, [x, 0.105 + sh / 2, z], { seg: 20 });
    cyl(shellB, brass, 0.1, 0.1, 0.03, [x, H - 0.285, z], { seg: 20 });
    cyl(shellB, colM, 0.13, 0.1, 0.17, [x, H - 0.185, z], { seg: 20 });
    cyl(shellB, brass, 0.134, 0.134, 0.02, [x, H - 0.09, z], { seg: 20 });
    bx(shellB, colM, [0.27, 0.08, 0.27], [x, H - 0.04, z]);
  }
  /** the painted dome over a room: pale gores with gilded ribs, in the room's own colours */
  const domeMat = (wall: string, trim: string) =>
    kit.mat(`dome:${wall}:${trim}`, () => {
      const map = kit.own(domeTexture(mixHex(wall, '#ffffff', 0.74), mixHex(wall, '#ffffff', 0.58), trim, o.lite ? 256 : 512));
      return new THREE.MeshStandardMaterial({ map, roughness: 1, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.12, side: THREE.BackSide });
    });

  /* ───────────── promos: posters, banners, mirrors ───────────── */
  type PromoRef = { promo: Promo; mat: THREE.MeshStandardMaterial; w: number; h: number; center: THREE.Vector3; colors: { bg: string; fg: string; accent: string }; tex: PromoTex | null; room: number; cue: string | null };
  const promoList: PromoRef[] = [];
  const themeColors = (t: PromoTheme) => {
    if (t === 'night') return { bg: '#16120f', fg: '#F7F2EA', accent: BRASS };
    const th = roomThemes[t] ?? roomThemes.ruby;
    return { bg: th.wall, fg: lum(th.wall) > 0.3 ? '#16120f' : '#ffffff', accent: th.trim };
  };
  const cueFor = (p: Promo) => {
    switch (p.link.kind) {
      case 'none':
        return null;
      case 'meera':
        return 'Ask Meera';
      case 'room':
        return 'Walk there';
      case 'product':
        return 'See the piece';
      default:
        return 'See the pieces';
    }
  };
  const hintFor = (p: Promo) => {
    switch (p.link.kind) {
      case 'meera':
        return 'Tap to ask Meera';
      case 'room':
        return 'Tap to walk there';
      case 'product':
        return 'Tap to see the piece';
      default:
        return 'Tap to see the pieces';
    }
  };

  function hangPromo(p: Promo, sp: Spot, b: Batch, parent: THREE.Object3D, roomIdx: number, where: 'room' | 'lobby' | 'hall' | 'end') {
    const yaw = Math.atan2(sp.nx, sp.nz);
    const F = xf([sp.ox, 0, sp.oz], [0, yaw, 0]);
    const colors = themeColors(p.theme);
    if (p.style === 'mirror') {
      bx(b, brass, [1.2, 2.0, 0.04], [0, 1.13, 0.02], { parent: F });
      pl(b, mirrorMat, 1.08, 1.88, [0, 1.13, 0.043], [0, 0, 0], { parent: F, cast: false });
      if (p.link.kind !== 'none') hotspot({ id: `promo:${p.id}`, kind: 'promo', title: p.title || 'Mirror', hint: hintFor(p), promo: p, at: [sp.ox + sp.nx * 0.05, 1.13, sp.oz + sp.nz * 0.05], yaw, hw: 0.54, hh: 0.94 });
      return;
    }
    const banner = p.style === 'banner';
    const w = banner ? 1.7 : 0.85;
    const h = banner ? 0.6 : 1.2;
    const cy = banner ? (where === 'room' ? 2.3 : 2.25) : 1.5;
    bx(b, banner ? brass : M('#2a2118', 0.5), [w + 0.07, h + 0.07, 0.03], [0, cy, 0.015], { parent: F });
    if (!banner) bx(b, led, [w * 0.6, 0.014, 0.02], [0, cy + h / 2 + 0.07, 0.06], { parent: F, cast: false });
    const mat = new THREE.MeshStandardMaterial({ color: colors.bg, roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0, side: THREE.FrontSide });
    extraMats.push(mat);
    const m = new THREE.Mesh(kit.geo(`pn:${w.toFixed(3)}:${h.toFixed(3)}`, () => new THREE.PlaneGeometry(w, h)), mat);
    m.position.set(sp.ox + sp.nx * 0.032, cy, sp.oz + sp.nz * 0.032);
    m.rotation.y = yaw;
    parent.add(m);
    const center = m.position.clone();
    promoList.push({ promo: p, mat, w, h, center, colors, tex: null, room: roomIdx, cue: cueFor(p) });
    if (p.link.kind !== 'none') hotspot({ id: `promo:${p.id}`, kind: 'promo', title: p.title, hint: hintFor(p), promo: p, at: [center.x, center.y, center.z], yaw, hw: w / 2, hh: h / 2 });
  }

  const promos = livePromos(o.promos);
  const placeGroup = (where: string, b: Batch, parent: THREE.Object3D, roomIdx: number, kind: 'room' | 'lobby' | 'hall' | 'end') => {
    const spots = promoSpots(layout, where);
    promos.filter((p) => p.where === where).slice(0, spots.length).forEach((p, i) => hangPromo(p, spots[i], b, parent, roomIdx, kind));
  };
  placeGroup('lobby', shellB, shell, -1, 'lobby');
  placeGroup('hall', shellB, shell, -1, 'hall');
  placeGroup('end', shellB, shell, -1, 'end');

  /* ───────────── rooms ───────────── */
  const itemList: ItemRef[] = [];
  const byId = new Map<string, ItemRef>();
  const canGeo = kit.geo('can', () => new THREE.CylinderGeometry(0.032, 0.028, 0.1, 12));
  const lensGeo = kit.geo('lens', () => new THREE.CylinderGeometry(0.024, 0.024, 0.006, 12));
  const cardBody = kit.geo('cardbody', () => new THREE.BoxGeometry(CARD_W, CARD_H, 0.035));
  const cardPlane = kit.geo('cardplane', () => new THREE.PlaneGeometry(CARD_W, CARD_H));

  for (const r of layout.rooms) {
    const th = roomThemes[r.room.theme];
    const g = roomGroups[r.index];
    const rb = roomB[r.index];
    const s = r.side;
    const lid = mixHex(th.velvet, '#000000', 0.3);
    const lidMat = kit.mat(`lid:${lid}`, () => new THREE.MeshStandardMaterial({ color: tint(lid, 1.38), map: clothSet.map, bumpMap: clothSet.grey, bumpScale: 0.4, roughness: 0.75, metalness: 0.03 }));
    const woodD = wood(th.wood, 0.6);
    const woodM = wood(mixHex(th.wood, '#ffffff', 0.14), 0.55, true);
    const woodL = wood(mixHex(th.wood, '#ffffff', 0.32), 0.5);
    const backM = M(mixHex(th.wall, '#f6ede2', 0.8), 0.85);
    const runnerM = cloth(mixHex(th.velvet, '#000000', 0.6), 0.6);
    const trackM = M('#241e18', 0.4);
    const trimM = M(th.trim, 0.45);

    // floor, ceiling, lights
    const fm = r.room.theme === 'amber' ? woodFloor(th.floorA) : marbleFloor(th.floorA, th.floorB, r.room.theme);
    const fx = s * (HALL_HALF - 0.1 + ROOM_W / 2);
    pl(rb, fm, ROOM_W, ROOM_D, [fx, 0.003, r.zc], [-Math.PI / 2, 0, 0], { tu: r.room.theme === 'amber' ? 1.0 : 1.8, cast: false });
    // a flat ceiling with a round opening, a painted dome in it, a lit cove round the rim and a chandelier on a chain
    const rcx = r.center.x;
    const rimM = M(mixHex(th.trim, '#ffffff', 0.4), 0.5);
    rb.add(ceilingWithHole(ROOM_W, ROOM_D, DOME_A, WT), ceilMat(mixHex(th.wall, '#ffffff', 0.86)), xf([rcx, WALL_H, r.zc]), false);
    rb.add(domeGeo(DOME_A, DOME_H, 1, true), domeMat(th.wall, th.trim), xf([rcx, WALL_H, r.zc]), false);
    rb.add(kit.geo('domerim', () => new THREE.TorusGeometry(DOME_A + 0.02, 0.035, 8, 64)), rimM, xf([rcx, WALL_H - 0.005, r.zc], [Math.PI / 2, 0, 0]), false);
    rb.add(kit.geo('domecove', () => new THREE.TorusGeometry(DOME_A - 0.05, 0.014, 6, 64)), led, xf([rcx, WALL_H + 0.04, r.zc], [Math.PI / 2, 0, 0]), false);
    chandelier(rb, g, rcx, r.zc, WALL_H + DOME_H - 0.03, 2.72, 0.4, 8, false, 0);
    for (const dx of [-1.75, 1.75])
      for (const dz of [-1.75, 1.75]) {
        cyl(rb, trimRing, 0.115, 0.115, 0.014, [rcx + dx, WALL_H - 0.007, r.zc + dz], { cast: false });
        cyl(rb, B('#fff1d2'), 0.078, 0.078, 0.014, [rcx + dx, WALL_H - 0.012, r.zc + dz], { cast: false });
      }
    // cove light round the room
    const ix0 = r.rect.x0;
    const ix1 = r.rect.x1;
    bx(rb, led, [ix1 - ix0, 0.03, 0.05], [r.center.x, WALL_H - 0.1, r.rect.z0 + 0.04], { cast: false });
    bx(rb, led, [ix1 - ix0, 0.03, 0.05], [r.center.x, WALL_H - 0.1, r.rect.z1 - 0.04], { cast: false });
    bx(rb, led, [0.05, 0.03, r.rect.z1 - r.rect.z0], [s * (HALL_HALF + ROOM_W - 0.14), WALL_H - 0.1, r.zc], { cast: false });
    pool(g, r.center.x, r.zc, 7);
    // crown moulding all round, light washing down the walls, shade where the walls meet the floor
    const iz0 = r.rect.z0;
    const iz1 = r.rect.z1;
    const iw = ix1 - ix0;
    const idp = iz1 - iz0;
    const crownM = M(mixHex(th.trim, '#ffffff', 0.4), 0.5);
    bx(rb, crownM, [iw, 0.075, 0.075], [r.center.x, WALL_H - 0.0375, iz0 + 0.0375], { cast: false });
    bx(rb, crownM, [iw, 0.075, 0.075], [r.center.x, WALL_H - 0.0375, iz1 - 0.0375], { cast: false });
    bx(rb, crownM, [0.075, 0.075, idp], [ix0 + 0.0375, WALL_H - 0.0375, r.zc], { cast: false });
    bx(rb, crownM, [0.075, 0.075, idp], [ix1 - 0.0375, WALL_H - 0.0375, r.zc], { cast: false });
    pl(rb, washMat, iw, 0.42, [r.center.x, WALL_H - 0.31, iz0 + 0.006], [0, 0, 0], { cast: false });
    pl(rb, washMat, iw, 0.42, [r.center.x, WALL_H - 0.31, iz1 - 0.006], [0, Math.PI, 0], { cast: false });
    pl(rb, washMat, idp, 0.42, [ix0 + 0.006, WALL_H - 0.31, r.zc], [0, Math.PI / 2, 0], { cast: false });
    pl(rb, washMat, idp, 0.42, [ix1 - 0.006, WALL_H - 0.31, r.zc], [0, -Math.PI / 2, 0], { cast: false });
    edgeShade(rb, r.center.x, iz0, 0, -1, iw, 0.5, 0.8);
    edgeShade(rb, r.center.x, iz1, 0, 1, iw, 0.5, 0.8);
    edgeShade(rb, s > 0 ? ix1 : ix0, r.zc, s, 0, idp, 0.5, 0.8);
    // rug under the display table
    const rug = new THREE.Mesh(kit.geo('rug', () => new THREE.CircleGeometry(1.5, 40)), M(mixHex(th.velvet, '#000000', 0.2), 1));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(r.islandAt.x, 0.007, r.islandAt.z);
    rug.receiveShadow = true;
    g.add(rug);
    const ring = new THREE.Mesh(kit.geo('rugring', () => new THREE.RingGeometry(1.3, 1.38, 40)), trimM);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(r.islandAt.x, 0.009, r.islandAt.z);
    g.add(ring);

    // doorway: a flat arch in the wall with a plaster band and a brass line round it, a reveal down each side and a column at each end
    const jx = s * HALL_HALF;
    const hx = s * (HALL_HALF - 0.1);
    const rx = s * (HALL_HALF + 0.1);
    shellB.add(archFill(DOOR_W, D_RISE, HS - D_SP, WT), hallP, xf([hx, D_SP, r.zc], [0, -s * (Math.PI / 2), 0]), false);
    rb.add(archFill(DOOR_W, D_RISE, WALL_H - D_SP, WT), paper(th.wall), xf([rx, D_SP, r.zc], [0, s * (Math.PI / 2), 0]), false);
    shellB.add(archSoffit(DOOR_W, D_RISE, WALL_T, WT), trimM, xf([jx, D_SP, r.zc], [0, Math.PI / 2, 0]), false);
    shellB.add(archBand(DOOR_W, D_RISE, 0.03, 0.09), brass, xf([hx - s * 0.045, D_SP, r.zc], [0, Math.PI / 2, 0]), false);
    shellB.add(archBand(DOOR_W, D_RISE, 0.11, 0.07, false, 0.03), crownH, xf([hx - s * 0.035, D_SP, r.zc], [0, Math.PI / 2, 0]), false);
    rb.add(archBand(DOOR_W, D_RISE, 0.09, 0.05), trimM, xf([rx + s * 0.025, D_SP, r.zc], [0, Math.PI / 2, 0]), false);
    for (const dz of [-1, 1]) {
      bx(shellB, trimM, [WALL_T + 0.02, D_SP, 0.03], [jx, D_SP / 2, r.zc + dz * (DOOR_W / 2 - 0.015)], { cast: false });
      column(s * (HALL_HALF - 0.1 - COLUMN_R), r.zc + dz * (DOOR_W / 2 + 0.16));
    }
    bx(shellB, brass, [0.3, 0.012, DOOR_W], [jx, 0.008, r.zc], { cast: false });

    // signs: over the door and hanging in the hall. Tap either to walk in.
    const dark = lum(th.wall) <= 0.3;
    const signFg = dark ? '#ffffff' : '#16120f';
    const lintelMat = plaque(r.room.name, r.room.line, css(th.wall), signFg, th.trim, 1024, 240, 84);
    const lintelX = hx - s * 0.019;
    bx(shellB, brass, [0.016, 0.37, 1.49], [hx - s * 0.008, 2.82, r.zc], { cast: false });
    plane(shell, lintelMat, 1.45, 0.34, [lintelX, 2.82, r.zc], -s * (Math.PI / 2));
    hotspot({ id: `room:${r.room.id}:lintel`, kind: 'room', title: r.room.name, hint: 'Tap to walk in', roomId: r.room.id, at: [lintelX, 2.82, r.zc], yaw: -s * (Math.PI / 2), hw: 0.725, hh: 0.17 });
    const bladeMat = plaque(r.room.name, null, css(th.wall), signFg, th.trim, 1024, 400, 150);
    const bladeX = s * (HALL_HALF - 0.65);
    const bladeY = 2.55;
    for (const dz of [-1, 1]) {
      plane(shell, bladeMat, 1.0, 0.39, [bladeX, bladeY, r.zc + dz * 0.021], dz > 0 ? 0 : Math.PI);
      hotspot({ id: `room:${r.room.id}:blade${dz}`, kind: 'room', title: r.room.name, hint: 'Tap to walk in', roomId: r.room.id, at: [bladeX, bladeY, r.zc + dz * 0.025], yaw: dz > 0 ? 0 : Math.PI, hw: 0.5, hh: 0.195 });
    }
    bx(shellB, M(th.wall, 0.8), [0.96, 0.4, 0.04], [bladeX, bladeY, r.zc]);
    for (const sx of [-0.4, 0.4]) {
      const top = bladeY + 0.2;
      const up = vaultY(Math.abs(bladeX + sx));
      bx(shellB, M('#2c241c'), [0.01, up - top, 0.01], [bladeX + sx, (top + up) / 2, r.zc], { cast: false });
    }

    // shelves and display table
    for (const u of r.units) {
      const F = xf([u.x, 0, u.z], [0, u.yaw, 0]);
      const plateTex = kit.own(plaqueTexture(o.fonts, u.shelf.name, null, { bg: css(th.wood), fg: th.trim, border: th.trim, w: 1024, h: 256, size: 110 }));
      const plateMat = signMat(plateTex);
      if (u.kind === 'wall') {
        const H = u.height;
        const P0 = Math.min(...u.planks);
        const baseH = Math.max(0.3, P0 - 0.05);
        const bodyH = H - baseH;
        bx(rb, woodD, [UNIT_W, baseH, UNIT_D], [0, baseH / 2, UNIT_D / 2], { parent: F, tile: 0.6 });
        for (const sx of [-1, 1]) {
          bx(rb, woodM, [UNIT_W / 2 - 0.05, baseH - 0.14, 0.014], [sx * (UNIT_W / 4), baseH / 2, UNIT_D + 0.006], { parent: F, tile: 0.6 });
          bx(rb, brass, [0.02, 0.1, 0.02], [sx * 0.06, baseH / 2 + 0.02, UNIT_D + 0.02], { parent: F });
        }
        for (const sx of [-1, 1]) bx(rb, woodD, [0.04, bodyH, UNIT_D], [sx * (UNIT_W / 2 - 0.02), baseH + bodyH / 2, UNIT_D / 2], { parent: F, tile: 0.6 });
        bx(rb, backM, [UNIT_W - 0.08, bodyH, 0.03], [0, baseH + bodyH / 2, 0.015], { parent: F });
        for (const y of u.planks) {
          bx(rb, woodL, [UNIT_W - 0.08, 0.03, UNIT_D - 0.03], [0, y - 0.015, 0.03 + (UNIT_D - 0.03) / 2], { parent: F, tile: 0.6 });
          bx(rb, runnerM, [UNIT_W - 0.16, 0.006, UNIT_D - 0.1], [0, y + 0.003, 0.06 + (UNIT_D - 0.1) / 2], { parent: F, tile: 0.3 });
          bx(rb, led, [UNIT_W - 0.2, 0.012, 0.014], [0, y - 0.036, UNIT_D - 0.03], { parent: F, cast: false });
        }
        bx(rb, woodD, [UNIT_W + 0.04, 0.05, UNIT_D + 0.03], [0, H + 0.025, UNIT_D / 2 + 0.005], { parent: F, tile: 0.6 });
        // a ceiling track with three small spotlights aimed at the shelves
        bx(rb, trackM, [UNIT_W, 0.02, 0.03], [0, WALL_H - 0.01, 0.45], { parent: F, cast: false });
        for (const lx of [-0.55, 0, 0.55]) {
          const Lm = xf([lx, WALL_H - 0.075, 0.45], [0.5, 0, 0], F);
          rb.add(canGeo, trackM, Lm, false);
          rb.add(lensGeo, led, xf([0, -0.05, 0], [0, 0, 0], Lm), false);
        }
        // shade at the foot of the unit, and under each shelf board
        edgeShade(rb, u.x + u.nx * UNIT_D, u.z + u.nz * UNIT_D, -u.nx, -u.nz, UNIT_W + 0.1, 0.42, 0.75);
        for (const y of u.planks) if (y > P0 + 0.2) pl(rb, decalMat('edge', 0.5), UNIT_W - 0.12, 0.26, [0, y - 0.03 - 0.13, 0.0315], [0, 0, 0], { parent: F, cast: false });
        pl(rb, decalMat('edge', 0.5), UNIT_W - 0.12, 0.26, [0, H - 0.13, 0.0315], [0, 0, 0], { parent: F, cast: false });
        const plateY = Math.min(H + 0.2, WALL_H - 0.17);
        const pm = plane(g, plateMat, 1.2, 0.3, [0, 0, 0]);
        const pw = new THREE.Vector3(u.x, plateY, u.z).add(new THREE.Vector3(u.nx, 0, u.nz).multiplyScalar(UNIT_D + 0.02));
        pm.position.copy(pw);
        pm.rotation.y = u.yaw;
        hotspot({ id: `shelf:${u.shelf.id}`, kind: 'shelf', title: u.shelf.name, hint: 'Tap to see this shelf', shelfId: u.shelf.id, at: [pw.x, pw.y, pw.z], yaw: u.yaw, hw: 0.6, hh: 0.15 });
      } else {
        bx(rb, woodD, [ISLAND_L, 0.72, ISLAND_D], [0, 0.36, 0], { parent: F, tile: 0.6 });
        bx(rb, brass, [ISLAND_L + 0.02, 0.05, ISLAND_D + 0.02], [0, 0.03, 0], { parent: F });
        bx(rb, brass, [ISLAND_L + 0.06, 0.04, ISLAND_D + 0.06], [0, 0.735, 0], { parent: F });
        bx(rb, runnerM, [ISLAND_L - 0.08, 0.006, ISLAND_D - 0.08], [0, ISLAND_TRAY_Y - 0.002, 0], { parent: F, tile: 0.3 });
        bx(rb, brass, [ISLAND_L - 0.2, 0.07, 0.05], [0, ISLAND_TRAY_Y + 0.035, 0], { parent: F });
        for (const dz of [-1, 1]) {
          const at = new THREE.Vector3(u.x, 0.38, u.z).add(new THREE.Vector3(dz > 0 ? 1 : -1, 0, 0).multiplyScalar(ISLAND_D / 2 + 0.012));
          const yaw = dz > 0 ? u.yaw : u.yaw + Math.PI;
          const pm = plane(g, plateMat, 1.1, 0.275, [at.x, at.y, at.z], yaw);
          void pm;
          hotspot({ id: `shelf:${u.shelf.id}:${dz}`, kind: 'shelf', title: u.shelf.name, hint: 'Tap to see this shelf', shelfId: u.shelf.id, at: [at.x, at.y, at.z], yaw, hw: 0.55, hh: 0.14 });
        }
        pool(g, u.x, u.z, 3.2);
        // a glass hood over the pieces, in a thin brass frame
        const hy = ISLAND_TRAY_Y;
        const hh = 0.46;
        const gw = ISLAND_L - 0.12;
        const gd = ISLAND_D - 0.12;
        const gl = (w: number, h: number, pos: V3, rot: V3, mat: THREE.Material = glassMat) => pl(rb, mat, w, h, pos, rot, { parent: F, cast: false });
        gl(gw, hh, [0, hy + hh / 2, gd / 2], [0, 0, 0]);
        gl(gw, hh, [0, hy + hh / 2, -gd / 2], [0, Math.PI, 0]);
        gl(gd, hh, [gw / 2, hy + hh / 2, 0], [0, Math.PI / 2, 0]);
        gl(gd, hh, [-gw / 2, hy + hh / 2, 0], [0, -Math.PI / 2, 0]);
        gl(gw, gd, [0, hy + hh, 0], [-Math.PI / 2, 0, 0]);
        gl(gw * 0.9, hh * 0.9, [0, hy + hh / 2, gd / 2 + 0.003], [0, 0, 0], sheenMat);
        gl(gw * 0.9, hh * 0.9, [0, hy + hh / 2, -gd / 2 - 0.003], [0, Math.PI, 0], sheenMat);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(rb, brass, [0.016, hh, 0.016], [(sx * gw) / 2, hy + hh / 2, (sz * gd) / 2], { parent: F });
        for (const sz of [-1, 1]) bx(rb, brass, [gw + 0.016, 0.016, 0.016], [0, hy + hh, (sz * gd) / 2], { parent: F });
        for (const sx of [-1, 1]) bx(rb, brass, [0.016, 0.016, gd], [(sx * gw) / 2, hy + hh, 0], { parent: F });
        blob(rb, 'sq', ISLAND_L + 0.9, ISLAND_D + 0.9, u.x, u.z, u.yaw, 0.8);
      }

      // the boxed pieces: the lid shows the photo
      for (const sl of u.slots) {
        const p = sl.product;
        if (!p) continue;
        const holder = new THREE.Group();
        holder.position.set(sl.x, sl.y, sl.z);
        holder.rotation.y = sl.yaw;
        const lean = new THREE.Group();
        lean.rotation.x = -sl.tilt;
        holder.add(lean);
        const body = new THREE.Mesh(cardBody, lidMat);
        body.position.y = CARD_H / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        lean.add(body);
        const frontMat = new THREE.MeshStandardMaterial({ color: mixHex(lid, '#ffffff', 0.25), roughness: 0.5, metalness: 0, emissive: '#000000' });
        extraMats.push(frontMat);
        const front = new THREE.Mesh(cardPlane, frontMat);
        front.position.set(0, CARD_H / 2, 0.0185);
        lean.add(front);
        g.add(holder);
        // spare boxes behind: one for each piece still in stock, up to two
        const Hm = xf([sl.x, sl.y, sl.z], [0, sl.yaw, 0]);
        const Lm = xf([0, 0, 0], [-sl.tilt, 0, 0], Hm);
        for (let k = 1; k <= Math.min(2, Math.max(0, p.stock - 1)); k++) rb.add(cardBody, lidMat, xf([0, CARD_H / 2 + 0.026 * k, -0.045 * k], [0, 0, 0], Lm), true);
        const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-sl.tilt, sl.yaw, 0, 'YXZ'));
        const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quat);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quat);
        const center = new THREE.Vector3(sl.x, sl.y, sl.z).addScaledVector(up, CARD_H / 2).addScaledVector(normal, 0.02);
        const ref: ItemRef = { product: p, holder, slot: sl, unit: u, room: r, card: null, front, frontMat, lid, center, normal, right, up, hw: CARD_W / 2 + 0.012, hh: CARD_H / 2 + 0.012 };
        itemList.push(ref);
        byId.set(p.id, ref);
      }
    }

    // wall spots with nothing on them: the admin's mirrors and posters
    placeGroup(r.room.id, rb, g, r.index, 'room');
  }

  /* ───────────── furniture ───────────── */
  const potM = kit.mat('pot', () => new THREE.MeshStandardMaterial({ color: '#8a6a52', roughness: 0.5, metalness: 0.05 }));
  const soilM = M('#2b2119', 1);
  const leafMs = [M('#2f6b4f', 0.7), M('#3b8060', 0.7), M('#265a42', 0.7), M('#4b8f68', 0.65)];
  const leafGeo = kit.geo('ball', () => new THREE.SphereGeometry(1, 14, 10));
  /** a bushy pot plant: a ring of long, flat leaves leaning out from the middle */
  function plantAt(b: Batch, x: number, z: number) {
    b.add(kit.geo('pot', () => new THREE.CylinderGeometry(0.22, 0.16, 0.38, 18)), potM, xf([x, 0.19, z]));
    b.add(kit.geo('potrim', () => new THREE.TorusGeometry(0.22, 0.02, 8, 22)), potM, xf([x, 0.38, z], [Math.PI / 2, 0, 0]));
    cyl(b, soilM, 0.205, 0.205, 0.02, [x, 0.37, z], { cast: false });
    for (let i = 0; i < 20; i++) {
      const a = i * 2.399 + 0.4;
      const lean = 0.18 + ((i * 7) % 10) * 0.08;
      const len = 0.28 + ((i * 5) % 10) * 0.038;
      const dx = Math.sin(a) * Math.sin(lean);
      const dy = Math.cos(lean);
      const dz = Math.cos(a) * Math.sin(lean);
      b.add(leafGeo, leafMs[i % 4], xf([x + Math.sin(a) * 0.03 + dx * len, 0.38 + dy * len, z + Math.cos(a) * 0.03 + dz * len], [lean, a, 0], undefined, [0.065, len, 0.016]), true);
    }
    blob(b, 'round', 1.0, 1.0, x, z, 0, 0.8);
  }
  for (const p of layout.props) {
    if (p.kind === 'plant') plantAt(shellB, p.x, p.z);
    else {
      const F = xf([p.x, 0, p.z], [0, p.yaw, 0]);
      // an upholstered bench: a plump cushion on a brass rail, turned legs with ball feet
      shellB.add(kit.geo('benchseat', () => new THREE.SphereGeometry(1, 24, 12)), cloth('#8e1a3f', 0.6), xf([0, 0.54, 0], [0, 0, 0], F, [0.8, 0.1, 0.23]));
      bx(shellB, brass, [1.62, 0.025, 0.42], [0, 0.44, 0], { parent: F });
      for (const [lx, lz] of [[-0.7, -0.15], [0.7, -0.15], [-0.7, 0.15], [0.7, 0.15]]) {
        shellB.add(kit.geo('benchleg', () => new THREE.CylinderGeometry(0.03, 0.016, 0.4, 12)), brass, xf([lx, 0.23, lz], [0, 0, 0], F));
        ball(shellB, brass, 0.032, [lx, 0.03, lz], 1, F);
      }
      blob(shellB, 'sq', 2.2, 0.95, p.x, p.z, p.yaw, 0.8);
    }
  }

  // billing counter
  {
    const c = layout.counter;
    const cx = (c.x0 + c.x1) / 2;
    const cz = (c.z0 + c.z1) / 2;
    const cw = c.x1 - c.x0;
    const cd = c.z1 - c.z0;
    bx(shellB, wood('#4a2f35', 0.5, true), [cw, 0.92, cd], [cx, 0.46, cz], { tile: 0.6 });
    blob(shellB, 'sq', cw + 0.7, cd + 0.7, cx, cz, 0, 0.85);
    bx(shellB, brass, [cw + 0.02, 0.05, cd + 0.02], [cx, 0.03, cz]);
    bx(shellB, marbleFloor('#f6f1e6', '#e2d8c4', 'counter'), [cw + 0.1, 0.05, cd + 0.1], [cx, 0.945, cz], { tile: 1.8 });
    bx(shellB, brass, [0.02, 0.05, cd - 0.3], [c.x1 + 0.005, 0.82, cz]);
    const pm = plaque('Billing & gift wrap', null, '#16120f', '#F7F2EA', BRASS, 1024, 256);
    plane(shell, pm, 1.15, 0.2875, [c.x1 + 0.014, 0.5, cz], Math.PI / 2);
    hotspot({ id: 'counter', kind: 'counter', title: 'Billing and gift wrap', hint: 'Tap to talk to Meera', at: [c.x1 + 0.02, 0.5, cz], yaw: Math.PI / 2, hw: 0.575, hh: 0.14 });
    bx(shellB, M('#1a1612', 0.4), [0.26, 0.012, 0.34], [cx + 0.1, 0.976, cz + 0.7]);
    const scr = new THREE.Mesh(kit.geo('scr', () => new THREE.PlaneGeometry(0.22, 0.28)), B('#bfe3ff'));
    scr.position.set(cx + 0.1, 1.0, cz + 0.7);
    scr.rotation.set(-Math.PI / 2 + 0.25, 0, Math.PI / 2);
    shell.add(scr);
    ball(shellB, brass, 0.07, [cx + 0.2, 0.98, cz - 0.9], [1, 0.64, 1]);
    ([['#B3123C', 0.3, 0.17, 0.24, -0.35], ['#16120f', 0.24, 0.13, 0.2, -0.05], ['#F7F2EA', 0.2, 0.12, 0.18, 0.25]] as const).forEach(([colr, bw, bh, bd, dz]) => {
      const gz = cz + dz * 1.4;
      const gy = 0.97 + bh / 2;
      bx(shellB, M(colr, 0.6), [bw, bh, bd], [cx - 0.1, gy, gz]);
      bx(shellB, brass, [bw + 0.004, bh + 0.004, 0.03], [cx - 0.1, gy, gz]);
      bx(shellB, brass, [0.03, bh + 0.004, bd + 0.004], [cx - 0.1, gy, gz]);
    });
  }

  /* ───────────── Meera, the shopkeeper ───────────── */
  const keeperGroup = new THREE.Group();
  keeperGroup.position.set(layout.keeper.x, 0, layout.keeper.z);
  keeperGroup.rotation.y = layout.keeper.yaw;
  shell.add(keeperGroup);
  blob(shellB, 'round', 0.95, 0.95, layout.keeper.x, layout.keeper.z, 0, 0.8);
  const skin = M('#d8a07f', 0.65);
  const hairM = M('#1d1426', 0.5);
  const kurta = M('#B3123C', 0.7);
  const shawl = M('#D9B867', 0.8);
  const body = new THREE.Mesh(kit.geo('keeper:body', () => new THREE.LatheGeometry([[0, 0], [0.25, 0], [0.24, 0.3], [0.2, 0.78], [0.15, 0.98], [0.17, 1.1], [0.19, 1.2], [0.14, 1.32], [0.06, 1.37], [0, 1.37]].map(([x, y]) => new THREE.Vector2(x, y)), 22)), kurta);
  body.scale.z = 0.72;
  body.castShadow = true;
  keeperGroup.add(body);
  const cape = new THREE.Mesh(kit.geo('keeper:cape', () => new THREE.SphereGeometry(0.205, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.3)), shawl);
  cape.position.y = 1.2;
  cape.scale.set(1, 1, 0.78);
  keeperGroup.add(cape);
  const neck = new THREE.Mesh(kit.geo('keeper:neck', () => new THREE.CylinderGeometry(0.04, 0.045, 0.1, 10)), skin);
  neck.position.y = 1.38;
  keeperGroup.add(neck);
  const head = new THREE.Group();
  head.position.y = 1.5;
  keeperGroup.add(head);
  dyBall(head, 0.108, skin, 0, 0, 0.01).scale.set(0.1, 0.115, 0.105);
  dyBall(head, 0.113, hairM, 0, 0.01, -0.02).scale.set(0.113, 0.118, 0.108);
  dyBall(head, 0.06, hairM, 0, 0.09, -0.09);
  for (const sx of [-1, 1]) {
    dyBall(head, 0.011, B('#120c1a'), sx * 0.037, 0.008, 0.101);
    dyBall(head, 0.012, brass, sx * 0.104, -0.045, 0);
    dyBall(head, 0.009, brass, sx * 0.104, -0.075, 0);
  }
  dyBall(head, 0.008, B('#d01846'), 0, 0.05, 0.106);
  const mouth = new THREE.Mesh(kit.geo('keeper:smile', () => new THREE.TorusGeometry(0.03, 0.005, 6, 12, Math.PI)), M('#9b3a4a', 0.6));
  mouth.rotation.z = Math.PI;
  mouth.position.set(0, -0.032, 0.1);
  head.add(mouth);
  for (const sx of [-1, 1]) {
    const sh = new THREE.Vector3(sx * 0.17, 1.27, 0.0);
    const el = new THREE.Vector3(sx * 0.2, 1.04, 0.14);
    const hd = new THREE.Vector3(sx * 0.13, 0.99, 0.44);
    limb(keeperGroup, sh, el, 0.046, kurta);
    limb(keeperGroup, el, hd, 0.034, skin);
    dyBall(keeperGroup, 0.04, skin, hd.x, hd.y, hd.z);
  }
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
  bubble.position.set(0, 1.95, 0.1);
  bubble.scale.set(0.95, 0.356, 1);
  bubble.visible = false;
  bubble.renderOrder = 8;
  keeperGroup.add(bubble);
  dyn(keeperGroup);
  const keeperPick = new THREE.Vector3(layout.keeper.x, 1.0, layout.keeper.z);
  const keeperHead = new THREE.Vector3(layout.keeper.x, 1.5, layout.keeper.z);

  /* ───────────── hover frame and beacon ───────────── */
  const frameMat = new THREE.MeshBasicMaterial({ map: kit.own(outlineTexture()), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, toneMapped: false });
  extraMats.push(frameMat);
  const hoverFrame = new THREE.Mesh(kit.geo('hoverframe', () => new THREE.PlaneGeometry(1, 1)), frameMat);
  hoverFrame.visible = false;
  hoverFrame.renderOrder = 6;
  hoverFrame.userData.dynamic = true;
  scene.add(hoverFrame);
  const beacon = new THREE.Group();
  beacon.visible = false;
  const shaft = new THREE.Mesh(
    kit.geo('shaft', () => new THREE.CylinderGeometry(0.03, 0.05, 0.9, 12, 1, true)),
    kit.mat('shaft', () => new THREE.MeshBasicMaterial({ map: kit.own(shaftTexture()), color: '#ffc2d2', opacity: 0.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })),
  );
  shaft.rotation.x = Math.PI;
  shaft.position.y = 0.55;
  beacon.add(shaft);
  const gemMark = new THREE.Mesh(kit.geo('beaconGem', () => new THREE.OctahedronGeometry(0.06)), B('#ffd9e3'));
  gemMark.scale.set(1.3, 1.9, 1.3);
  gemMark.position.y = 1.08;
  beacon.add(gemMark);
  dyn(beacon);
  scene.add(beacon);
  const beaconAt = new THREE.Vector3();
  const tapMat = new THREE.MeshBasicMaterial({ map: kit.own(ringTexture()), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const tapRing = new THREE.Mesh(kit.geo('tapring', () => new THREE.PlaneGeometry(1, 1)), tapMat);
  tapRing.rotation.x = -Math.PI / 2;
  tapRing.visible = false;
  tapRing.renderOrder = 5;
  tapRing.userData.dynamic = true;
  scene.add(tapRing);

  /* ───────────── merge the static pieces, then freeze them ───────────── */
  shellB.flush(shell);
  layout.rooms.forEach((r) => roomB[r.index].flush(roomGroups[r.index]));
  scene.updateMatrixWorld(true);
  scene.traverse((c) => {
    if (c.userData.dynamic || c === scene) return;
    c.updateMatrix();
    c.matrixAutoUpdate = false;
  });

  /* ───────────── per-frame ───────────── */
  let hover: Target | null = null;
  let sayText: string | null = null;
  const wantIdx: number[] = [];
  const wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const mBasis = new THREE.Matrix4();
  const mQuat = new THREE.Quaternion();
  let disposed = false;

  function makeCard(it: ItemRef) {
    it.card = cardTexture(o.fonts, it.product, { lid: it.lid });
    extraTex.push(it.card.texture);
    const m = it.frontMat;
    m.map = it.card.texture;
    m.emissiveMap = it.card.texture;
    m.emissive.set('#ffffff');
    m.emissiveIntensity = 0.5;
    m.color.set('#ffffff');
    m.needsUpdate = true;
    loadProductPicture(it.product).then((pic) => {
      if (!disposed && pic && it.card) it.card.setPicture(pic.img, pic.kind);
    });
  }
  function makePromo(pr: PromoRef) {
    pr.tex = promoTexture(o.fonts, { title: pr.promo.title, sub: pr.promo.sub, ...pr.colors, w: pr.h >= pr.w ? 512 : 1024, h: pr.h >= pr.w ? 720 : 360, cue: pr.cue });
    extraTex.push(pr.tex.texture);
    const m = pr.mat;
    m.map = pr.tex.texture;
    m.emissiveMap = pr.tex.texture;
    m.emissive.set('#ffffff');
    m.emissiveIntensity = 0.55;
    m.color.set('#ffffff');
    m.needsUpdate = true;
    if (pr.promo.image) {
      loadImage(pr.promo.image).then((img) => {
        if (!disposed && img && pr.tex) pr.tex.setImage(img);
      });
    }
  }

  function update(t: number, dt: number, cam: THREE.Camera, px: number, pz: number, roomIndex: number) {
    // a few lights follow the nearest rooms and lamps
    const sorted = anchors.map((a, i) => ({ i, d: (a.x - px) ** 2 + (a.z - pz) ** 2 })).sort((a, b) => a.d - b.d);
    wantIdx.length = 0;
    for (let i = 0; i < Math.min(lights.length, sorted.length); i++) wantIdx.push(sorted[i].i);
    for (const pl2 of lights) {
      const keep = wantIdx.includes(pl2.anchor);
      pl2.k = THREE.MathUtils.clamp(pl2.k + (keep ? 1 : -1) * dt * 3.2, 0, 1);
      if (!keep && pl2.k <= 0.001) pl2.anchor = -1;
    }
    for (const a of wantIdx) {
      if (lights.some((pl2) => pl2.anchor === a)) continue;
      const free = lights.find((pl2) => pl2.anchor === -1);
      if (!free) continue;
      free.anchor = a;
      free.light.position.copy(anchors[a]);
      free.k = lightsPrimed ? 0 : 1;
    }
    lightsPrimed = true;
    for (const pl2 of lights) pl2.light.intensity = LIGHT_I * pl2.k;

    // only draw the rooms near enough to matter
    for (const r of layout.rooms) roomGroups[r.index].visible = Math.hypot(r.center.x - px, r.zc - pz) < 15 || r.index === roomIndex;
    let budget = 3;
    for (const it of itemList) {
      const near = (it.center.x - px) ** 2 + (it.center.z - pz) ** 2;
      it.holder.visible = near < 11 * 11;
      if (!it.card && near < 100 && roomGroups[it.room.index].visible && budget > 0) {
        makeCard(it);
        budget--;
      }
    }
    for (const pr of promoList) {
      if (pr.tex || budget <= 0) continue;
      const near = (pr.center.x - px) ** 2 + (pr.center.z - pz) ** 2;
      if (near < 150) {
        makePromo(pr);
        budget--;
      }
    }

    // Meera looks at whoever walks up
    const ang = wrapA(Math.atan2(px - layout.keeper.x, pz - layout.keeper.z) - layout.keeper.yaw);
    const dist = Math.hypot(px - layout.keeper.x, pz - layout.keeper.z);
    const goal = dist < 9 && Math.abs(ang) < 1.7 ? THREE.MathUtils.clamp(ang, -0.9, 0.9) : 0;
    head.rotation.y += (goal - head.rotation.y) * Math.min(1, dt * 4);
    head.rotation.z = Math.sin(t * 0.9) * 0.035;
    body.scale.y = 1 + Math.sin(t * 1.7) * 0.006;

    if (hover) {
      hoverFrame.visible = true;
      hoverFrame.position.copy(hover.center).addScaledVector(hover.normal, 0.012);
      mBasis.makeBasis(hover.right, hover.up, hover.normal);
      mQuat.setFromRotationMatrix(mBasis);
      hoverFrame.quaternion.copy(mQuat);
      const k = 1 + Math.sin(t * 5) * 0.012;
      hoverFrame.scale.set((hover.hw * 2 + 0.05) * k, (hover.hh * 2 + 0.05) * k, 1);
    } else hoverFrame.visible = false;
    if (tapRing.visible) {
      const k = 0.5 + 0.5 * Math.sin(t * 5);
      const sc = 0.62 + k * 0.1;
      tapRing.scale.set(sc, sc, 1);
      tapMat.opacity = 0.65 + k * 0.3;
    }
    if (beacon.visible) {
      beacon.position.copy(beaconAt);
      gemMark.position.y = 1.08 + Math.sin(t * 3) * 0.04;
      gemMark.rotation.y = t * 1.6;
    }
    void cam;
  }

  return {
    scene,
    list: itemList,
    byId,
    hotspots,
    keeper: { pick: keeperPick, radius: 0.62, head: keeperHead },
    update,
    setHover(tg) {
      hover = tg;
    },
    showAll() {
      roomGroups.forEach((g) => (g.visible = true));
      itemList.forEach((it) => (it.holder.visible = true));
    },
    setTap(p) {
      if (p) {
        tapRing.position.set(p.x, 0.035, p.z);
        tapRing.visible = true;
      } else tapRing.visible = false;
    },
    setBeacon(p) {
      if (p) {
        beaconAt.copy(p);
        beacon.visible = true;
      } else beacon.visible = false;
    },
    say(text) {
      if (text === sayText) return;
      sayText = text;
      const mat = bubble.material;
      if (mat.map) mat.map.dispose();
      if (!text) {
        bubble.visible = false;
        mat.map = null;
        return;
      }
      mat.map = bubbleTexture(o.fonts, text);
      mat.needsUpdate = true;
      bubble.visible = true;
    },
    dispose() {
      disposed = true;
      scene.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
      const bm = bubble.material;
      if (bm.map) bm.map.dispose();
      bm.dispose();
      extraMats.forEach((m) => m.dispose());
      extraTex.forEach((t) => t.dispose());
      sun.shadow.map?.dispose();
      kit.dispose();
    },
  };
}
