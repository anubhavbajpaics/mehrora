/**
 * Curved architecture for the shop: arched openings, a barrel vault, domes. Pure geometry, no materials.
 * Arches are segmental (a shallow circle): `w` is the span, `rise` how far the middle lifts above the spring line.
 * Local axes for the flat pieces: x across, y up from the spring line, facing +z.
 */
import * as THREE from 'three';

export function arcOf(w: number, rise: number) {
  const R = ((w * w) / 4 + rise * rise) / (2 * rise);
  return { R, half: Math.asin(Math.min(1, w / 2 / R)), cy: rise - R };
}

/** flip every triangle when the first one faces away from where the normals say it should */
function faceNormals(pos: number[], nor: number[], idx: number[]) {
  const [a, b, c] = [idx[0] * 3, idx[1] * 3, idx[2] * 3];
  const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
  const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  if (nx * nor[a] + ny * nor[a + 1] + nz * nor[a + 2] < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
}

function build(pos: number[], nor: number[], uv: number[], idx: number[]) {
  faceNormals(pos, nor, idx);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function planarUV(g: THREE.BufferGeometry, tile: number, a: 'x' | 'z' = 'x', b: 'y' | 'z' = 'y') {
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const pick = (i: number, k: 'x' | 'y' | 'z') => (k === 'x' ? p.getX(i) : k === 'y' ? p.getY(i) : p.getZ(i));
  for (let i = 0; i < p.count; i++) uv.setXY(i, pick(i, a) / tile, pick(i, b) / tile);
  uv.needsUpdate = true;
}

/** The wall above an arched opening: a flat panel with a curved lower edge, from the spring line up to `top`. */
export function archFill(w: number, rise: number, top: number, tile = 1.2) {
  const { R, half, cy } = arcOf(w, rise);
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.absarc(0, cy, R, Math.PI / 2 + half, Math.PI / 2 - half, true);
  s.lineTo(w / 2, top);
  s.lineTo(-w / 2, top);
  s.closePath();
  const g = new THREE.ShapeGeometry(s, 24);
  planarUV(g, tile);
  return g;
}

/** The underside of the arch: a ribbon `depth` thick that follows the curve, facing down into the opening. */
export function archSoffit(w: number, rise: number, depth: number, tile = 1.2, n = 20) {
  const { R, half, cy } = arcOf(w, rise);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const arc = 2 * half * R;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI / 2 + half - (2 * half * i) / n;
    for (const z of [-depth / 2, depth / 2]) {
      pos.push(R * Math.cos(a), cy + R * Math.sin(a), z);
      nor.push(-Math.cos(a), -Math.sin(a), 0);
      uv.push(((i / n) * arc) / tile, (z + depth / 2) / tile);
    }
  }
  for (let i = 0; i < n; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  return build(pos, nor, uv, idx);
}

/**
 * A moulding that follows the arch, `band` wide and `depth` deep, centred on z = 0.
 * Outward (default) it frames an opening; inward it hangs below a vault as a rib. `offset` moves it away from the curve.
 */
export function archBand(w: number, rise: number, band: number, depth: number, inward = false, offset = 0) {
  const { R, half, cy } = arcOf(w, rise);
  const r0 = inward ? R - offset - band : R + offset;
  const r1 = r0 + band;
  const s = new THREE.Shape();
  s.absarc(0, cy, r1, Math.PI / 2 + half, Math.PI / 2 - half, true);
  s.absarc(0, cy, r0, Math.PI / 2 - half, Math.PI / 2 + half, false);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 22 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** The flat end of a barrel vault: the segment under the arch, from the spring line up. Faces +z. */
export function vaultCap(halfW: number, rise: number, tile = 1.2) {
  const { R, half, cy } = arcOf(halfW * 2, rise);
  const s = new THREE.Shape();
  s.moveTo(-halfW, 0);
  s.absarc(0, cy, R, Math.PI / 2 + half, Math.PI / 2 - half, true);
  s.closePath();
  const g = new THREE.ShapeGeometry(s, 24);
  planarUV(g, tile);
  return g;
}

/** A barrel-vaulted ceiling over a corridor: spring line at y = 0 (x = ±halfW), running from z = 0 to z = -length. */
export function vaultGeo(halfW: number, rise: number, length: number, tile = 1.2, n = 28) {
  const { R, half, cy } = arcOf(halfW * 2, rise);
  const zs = Math.max(1, Math.ceil(length / 2));
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const arc = 2 * half * R;
  for (let j = 0; j <= zs; j++) {
    const z = -(length * j) / zs;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI / 2 + half - (2 * half * i) / n;
      pos.push(R * Math.cos(a), cy + R * Math.sin(a), z);
      nor.push(-Math.cos(a), -Math.sin(a), 0);
      uv.push(((i / n) * arc) / tile, -z / tile);
    }
  }
  const row = n + 1;
  for (let j = 0; j < zs; j++)
    for (let i = 0; i < n; i++) {
      const a = j * row + i;
      idx.push(a, a + 1, a + row + 1, a, a + row + 1, a + row);
    }
  return build(pos, nor, uv, idx);
}

/** A flat ceiling with a round hole for a dome. Faces down; (x, z) are centred on the hole. */
export function ceilingWithHole(w: number, d: number, r: number, tile = 1.2) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -d / 2);
  s.lineTo(w / 2, -d / 2);
  s.lineTo(w / 2, d / 2);
  s.lineTo(-w / 2, d / 2);
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, r, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const g = new THREE.ShapeGeometry(s, 48);
  g.rotateX(Math.PI / 2);
  planarUV(g, tile, 'x', 'z');
  return g;
}

/** A shallow dome seen from below (use BackSide): rim at y = 0 with radius `a`, apex `h` higher. */
export function domeGeo(a: number, h: number, tile = 1.2, radial = false) {
  const Rs = (a * a + h * h) / (2 * h);
  const g = new THREE.SphereGeometry(Rs, 56, 10, 0, Math.PI * 2, 0, Math.asin(a / Rs));
  g.translate(0, -(Rs - h), 0);
  if (radial) {
    // one texture across the whole diameter, for a painted dome
    const p = g.getAttribute('position');
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (2 * a), 0.5 - p.getZ(i) / (2 * a));
    uv.needsUpdate = true;
  } else planarUV(g, tile, 'x', 'z');
  return g;
}

/** A narrow ribbon hugging the underside of the vault from one spring line inwards, for glow decals. v is 1 at the spring and 0 at the far edge, u runs the length. */
export function vaultBand(halfW: number, rise: number, length: number, span: number, side: 1 | -1, n = 8) {
  const { R, half, cy } = arcOf(halfW * 2, rise);
  const turn = Math.min(span / R, half);
  const r = R - 0.004;
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const a0 = side < 0 ? Math.PI / 2 + half : Math.PI / 2 - half;
  const dir = side < 0 ? -1 : 1;
  for (let i = 0; i <= n; i++) {
    const ang = a0 + (dir * turn * i) / n;
    for (const z of [0, -length]) {
      pos.push(r * Math.cos(ang), cy + r * Math.sin(ang), z);
      nor.push(-Math.cos(ang), -Math.sin(ang), 0);
      uv.push(-z / length, 1 - i / n);
    }
  }
  for (let i = 0; i < n; i++) {
    const q = i * 2;
    idx.push(q, q + 1, q + 3, q, q + 3, q + 2);
  }
  return build(pos, nor, uv, idx);
}
