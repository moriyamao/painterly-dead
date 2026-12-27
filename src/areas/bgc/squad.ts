import * as THREE from 'three';
import type { Level } from '../../level';
import { mat } from '../../materials';
import { CITY } from '../../floors';
import { attach } from '../../zombies';
import { cube, Person } from '../../people';
import type { Game } from '../../game';
import { trooper } from '../../dizon';

/** What is left of the four who went in the night before, in the city's own metres. `y` is how high the recorder lies. */
export const TRACES = {
  cruz: { x: 132.75, z: 26.85, yaw: -Math.PI / 2 },
  tapes: [
    { id: 'heard1', x: 132.2, y: 0.02, z: 27.4 }, { id: 'heard2', x: 172.9, y: 0.02, z: 63.6 }, { id: 'heard3', x: 109.5, y: 0.02, z: -12.35 }, { id: 'heard4', x: 100.72, y: 0.77, z: 38.15 },
  ],
  /** Dizon sits on a bed of the first tent. */
  dizon: { x: 111 + 1.85, z: 40.35, yaw: 0 },
} as const;

/** A body that never moves again, as a handful of plain meshes: one for each of its materials. */
export function still(p: Person, sink = 0): THREE.Group {
  const g = new THREE.Group(), by = new Map<THREE.Material, THREE.BufferGeometry[]>(); p.root.updateMatrixWorld(true); const back = p.root.matrixWorld.clone().invert();
  p.root.traverse((o) => { if (!(o instanceof THREE.Mesh) || !shown(o, p.root)) return; const k = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, o.matrixWorld)), m = o.material as THREE.Material; if (!by.has(m)) by.set(m, []); by.get(m)!.push(k.index ? k.toNonIndexed() : k); });
  for (const [m, list] of by) {
    const n = list.reduce((a, k) => a + k.attributes.position.count, 0), out = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]] as const) { const a = new Float32Array(n * size); let at = 0; for (const k of list) { const q = k.attributes[name]; if (q) a.set(q.array as Float32Array, at); at += k.attributes.position.count * size; } out.setAttribute(name, new THREE.BufferAttribute(a, size)); }
    const o = new THREE.Mesh(out, m); o.castShadow = o.receiveShadow = true; g.add(o);
  }
  g.position.y = -sink; return g;
}
function shown(o: THREE.Object3D, top: THREE.Object3D) { for (let q: THREE.Object3D | null = o; q && q !== top; q = q.parent) if (!q.visible) return false; return true; }

/** A small grey recorder with a red lamp, and the dog tags that hang from a neck. */
export function recorder() { const g = new THREE.Group(), b = (c: number, w: number, h: number, d: number, x: number, y: number, z: number, glow = 0) => attach(g, mat(c, 'none', glow, glow ? 2.4 : 0), w, h, d, x, y, z, 0, 0, 0, cube); b(0x59605f, 0.09, 0.035, 0.15, 0, 0.018, 0); b(0x23282b, 0.07, 0.008, 0.06, 0, 0.038, -0.03); b(0xb9b39c, 0.012, 0.01, 0.03, -0.02, 0.04, 0.04); b(0xff3020, 0.014, 0.012, 0.014, 0.026, 0.041, 0.052, 0xff2010); return g; }
export function tags() { const g = new THREE.Group(); for (const s of [-1, 1]) attach(g, mat(0xaab0b2), 0.03, 0.05, 0.004, s * 0.016, 0, 0.004 * s, 0.1, 0, s * 0.25, cube); for (let i = 0; i < 9; i++) attach(g, mat(0x7d8488), 0.008, 0.008, 0.008, Math.sin(i * 0.7) * 0.045, 0.04 + i * 0.008, 0, 0, 0, 0, cube); return g; }

export class Traces {
  readonly group = new THREE.Group(); private tapes = new Map<string, THREE.Object3D>(); private neck = tags();
  constructor(level: Level, stand: Game) {
    const home = level.storeys[CITY], c = TRACES.cruz, p = new Person('corporal', 0, 0, 0, (b) => trooper(b, { skin: 0x8f6040, hair: 0x1b1512, helmet: false })); p.free = true;
    p.seat = 'seat'; for (let i = 0; i < 90; i++) { p.stage(1 / 30, stand, 0, 0, 0, ''); } p.slump();
    const body = still(p, 0.44); body.position.x = c.x; body.position.z = c.z; body.rotation.y = c.yaw; this.group.add(body);
    this.neck.position.set(c.x + Math.sin(c.yaw) * 0.3, 0.42, c.z + Math.cos(c.yaw) * 0.3); this.neck.rotation.y = c.yaw; this.group.add(this.neck);
    for (const t of TRACES.tapes) { const r = recorder(); r.position.set(t.x, t.y, t.z); r.rotation.y = 0.6; this.tapes.set(t.id, r); this.group.add(r); }
    home.add(this.group); this.group.updateMatrixWorld(true);
  }
  show(cruz: boolean, heard: (id: string) => boolean) { this.neck.visible = !cruz; for (const [id, r] of this.tapes) (r.children.at(-1) as THREE.Mesh).visible = !heard(id); }
}
