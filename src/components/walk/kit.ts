import * as THREE from 'three';

/** Caches the materials, geometries and textures one world makes, so they are freed together. */
export class Kit {
  private mats = new Map<string, THREE.Material>();
  private geos = new Map<string, THREE.BufferGeometry>();
  private texs: THREE.Texture[] = [];
  constructor(public env: THREE.Texture | null) {}

  mat<T extends THREE.Material>(key: string, make: () => T): T {
    let m = this.mats.get(key) as T | undefined;
    if (!m) {
      m = make();
      this.mats.set(key, m);
    }
    return m;
  }
  geo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
    let g = this.geos.get(key) as T | undefined;
    if (!g) {
      g = make();
      this.geos.set(key, g);
    }
    return g;
  }
  own<T extends THREE.Texture>(t: T): T {
    this.texs.push(t);
    return t;
  }
  matte(color: string | number, rough = 0.85) {
    return this.mat(`matte:${color}:${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }));
  }
  basic(color: string | number, extra: THREE.MeshBasicMaterialParameters = {}) {
    return this.mat(`basic:${color}:${JSON.stringify(extra)}`, () => new THREE.MeshBasicMaterial({ color, ...extra }));
  }
  dispose() {
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.texs.forEach((t) => t.dispose());
    this.geos.clear();
    this.mats.clear();
    this.texs.length = 0;
  }
}
