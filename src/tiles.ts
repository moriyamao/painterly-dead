import * as THREE from 'three';

/** Metres along the side of a tile, how far a mesh must reach to be worth cutting, and how many corners it must have. */
export const TILE = { side: 40, reach: 60, corners: 3000 };

/**
 * A street or a city is merged into one mesh for each material, so all of it is drawn even when only one corner is in the picture.
 * This cuts such a mesh into square tiles that can be left out one by one. The first tile stays in the mesh and the others hang
 * from it, so whatever hides, moves or colours the mesh still does so to all of it.
 */
export function tiles(root: THREE.Object3D) {
  const found: THREE.Mesh[] = [];
  root.traverse((o) => { const m = o as THREE.Mesh, g = m.geometry; if (m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh && m.frustumCulled && !g.index && !g.groups.length && g.attributes.position.count >= TILE.corners) found.push(m); });
  for (const m of found) {
    const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox!;
    if (Math.max(b.max.x - b.min.x, b.max.z - b.min.z) < TILE.reach) continue;
    const p = g.attributes.position.array, bins = new Map<number, number[]>();
    for (let t = 0; t < p.length; t += 9) {
      const k = Math.floor((p[t] + p[t + 3] + p[t + 6]) / 3 / TILE.side) * 1000 + Math.floor((p[t + 2] + p[t + 5] + p[t + 8]) / 3 / TILE.side), bin = bins.get(k);
      if (bin) bin.push(t / 3); else bins.set(k, [t / 3]);
    }
    if (bins.size < 2) continue;
    let first = true;
    for (const bin of bins.values()) {
      const part = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) {
        const n = a.itemSize, from = a.array, to = new (from.constructor as new (n: number) => THREE.TypedArray)(bin.length * 3 * n);
        for (let i = 0, k = 0; i < bin.length; i++) for (let c = bin[i] * n, end = c + 3 * n; c < end; c++) to[k++] = from[c];
        part.setAttribute(name, new THREE.BufferAttribute(to, n, a.normalized));
      }
      part.computeBoundingSphere();
      if (first) { m.geometry = part; first = false; continue; }
      const o = new THREE.Mesh(part, m.material); o.name = m.name; o.userData = m.userData; o.matrixAutoUpdate = false; o.renderOrder = m.renderOrder; o.layers.mask = m.layers.mask; o.castShadow = m.castShadow; o.receiveShadow = m.receiveShadow; m.add(o);
    }
    g.dispose();
  }
}
