import * as THREE from 'three';
import type { Level } from '../../level';
import { mat, uniqueMat } from '../../materials';
import { CITY, DEPOT } from '../../floors';
import { attach } from '../../zombies';
import { cube, Person } from '../../people';
import type { Game } from '../../game';
import { trooper } from '../../dizon';

/** What is left of the four who went in the night before, in the city's own metres. `y` is how high the recorder lies. */
export const TRACES = {
  cruz: { x: 132.9, z: 28.3, yaw: Math.PI },
  tapes: [
    { id: 'heard1', x: 133.42, y: 0.02, z: 27.75 }, { id: 'heard2', x: 172.9, y: 0.02, z: 63.6 }, { id: 'heard3', x: 109.5, y: 0.02, z: -12.35 }, { id: 'heard4', x: 100.72, y: 0.77, z: 38.15 },
  ],
  /** Dizon sits on a bed of the first tent. */
  dizon: { x: 113.0, z: 40.5, yaw: Math.PI / 2 },
} as const;

/** A body that never moves again, as a handful of plain meshes: one for each of its materials. */
export function still(p: Person, sink = 0, dim = 1): THREE.Group {
  const g = new THREE.Group(), by = new Map<THREE.Material, THREE.BufferGeometry[]>(); p.root.updateMatrixWorld(true); const back = p.root.matrixWorld.clone().invert();
  p.root.traverse((o) => { if (!(o instanceof THREE.Mesh) || !shown(o, p.root)) return; const k = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, o.matrixWorld)), m = o.material as THREE.Material; if (!by.has(m)) by.set(m, []); by.get(m)!.push(k.index ? k.toNonIndexed() : k); });
  for (const [m, list] of by) {
    const n = list.reduce((a, k) => a + k.attributes.position.count, 0), out = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]] as const) { const a = new Float32Array(n * size); let at = 0; for (const k of list) { const q = k.attributes[name]; if (q) a.set(q.array as Float32Array, at); at += k.attributes.position.count * size; } out.setAttribute(name, new THREE.BufferAttribute(a, size)); }
    let own = m; if (dim < 1 && m instanceof THREE.MeshLambertMaterial) { const k = uniqueMat(0xffffff); k.map = m.map; k.color.copy(m.color).multiplyScalar(dim); own = k; }
    const o = new THREE.Mesh(out, own); o.castShadow = o.receiveShadow = true; g.add(o);
  }
  g.position.y = -sink; return g;
}
function shown(o: THREE.Object3D, top: THREE.Object3D) { for (let q: THREE.Object3D | null = o; q && q !== top; q = q.parent) if (!q.visible) return false; return true; }

/** A small grey recorder with a red lamp, and the dog tags that hang from a neck. */
export function recorder() { const g = new THREE.Group(), b = (c: number, w: number, h: number, d: number, x: number, y: number, z: number, glow = 0) => attach(g, mat(c, 'none', glow, glow ? 2.4 : 0), w, h, d, x, y, z, 0, 0, 0, cube); b(0x59605f, 0.09, 0.035, 0.15, 0, 0.018, 0); b(0x23282b, 0.07, 0.008, 0.06, 0, 0.038, -0.03); b(0xb9b39c, 0.012, 0.01, 0.03, -0.02, 0.04, 0.04); b(0xff3020, 0.014, 0.012, 0.014, 0.026, 0.041, 0.052, 0xff2010); return g; }
export function tags() {
  const g = new THREE.Group(), steel = mat(0x9aa1a3), dark = mat(0x3c4346);
  for (const s of [-1, 1]) {
    const t = new THREE.Group(); t.position.set(s * 0.013, 0, 0.004 * s); t.rotation.set(0.06, 0, s * 0.22); g.add(t);
    // A plate with cut corners, a hole for the chain, and the lines stamped into it.
    attach(t, steel, 0.028, 0.044, 0.003, 0, 0, 0, 0, 0, 0, cube); attach(t, steel, 0.02, 0.052, 0.003, 0, 0, 0, 0, 0, 0, cube); attach(t, dark, 0.006, 0.006, 0.005, 0, 0.02, 0, 0, 0, 0, cube);
    for (let i = 0; i < 4; i++) attach(t, dark, 0.018 - (i % 2) * 0.005, 0.0022, 0.0046, -(i % 2) * 0.0025, 0.009 - i * 0.0075, 0, 0, 0, 0, cube);
  }
  // The chain in one loose loop, thin enough to be a chain.
  const at = (a: number) => new THREE.Vector3(Math.sin(a) * (0.034 + 0.01 * Math.sin(a * 2)), 0.062 - Math.cos(a) * 0.044, 0.002 * Math.sin(a * 3));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => at(i / 12 * Math.PI * 2)), true), 36, 0.0017, 4, true), mat(0x7f878a)));
  return g;
}

/** The army's field radio: an olive box with a carrying frame, dials, a speaker, a handset on its curly line, and one lamp. */
function fieldRadio() {
  const g = new THREE.Group(), b = (c: number, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, rz = 0, glow = 0) => attach(g, mat(c, glow ? 'none' : 'grunge', glow, glow ? 2.2 : 0), w, h, d, x, y, z, rx, 0, rz, cube);
  b(0x4b5238, 0.46, 0.3, 0.24, 0, 0.15, 0); b(0x23282b, 0.42, 0.24, 0.012, 0, 0.15, -0.124); b(0x3a4030, 0.48, 0.03, 0.26, 0, 0.31, 0);
  for (let i = 0; i < 3; i++) b(0xb9b39c, 0.045, 0.045, 0.03, -0.15 + i * 0.075, 0.215, -0.14); for (let i = 0; i < 5; i++) b(0x101415, 0.012, 0.11, 0.006, 0.075 + i * 0.024, 0.14, -0.133); b(0xc9bf9c, 0.12, 0.03, 0.006, -0.1, 0.1, -0.133);
  b(0xff7a20, 0.018, 0.018, 0.012, 0.17, 0.235, -0.134, 0, 0, 0xff6a10);
  b(0x1b1f21, 0.2, 0.045, 0.055, 0.03, 0.35, -0.02); for (const s of [-1, 1]) b(0x1b1f21, 0.05, 0.05, 0.065, 0.03 + s * 0.085, 0.332, -0.02); for (let i = 0; i < 9; i++) b(0x1b1f21, 0.012, 0.03, 0.012, 0.2 + Math.sin(i * 1.3) * 0.012, 0.3 - i * 0.026, -0.1, 0, 0.3);
  b(0x59605f, 0.012, 0.9, 0.012, -0.19, 0.75, 0.06, 0.06, 0.05); return g;
}
export class Traces {
  readonly group = new THREE.Group(); private tapes = new Map<string, THREE.Object3D>(); private neck = tags(); private left = new THREE.Group(); readonly radio = fieldRadio();
  constructor(level: Level, stand: Game) {
    const home = level.storeys[CITY], c = TRACES.cruz, p = new Person('corporal', 0, 0, 0, (b) => trooper(b, { skin: 0x8f6040, hair: 0x1b1512, helmet: false })); p.free = true;
    p.seat = 'seat'; for (let i = 0; i < 90; i++) { p.stage(1 / 30, stand, 0, 0, 0, ''); } p.slump();
    const body = still(p, 0.44, 0.34); body.position.x = c.x; body.position.z = c.z; body.rotation.y = c.yaw; this.group.add(body);
    this.neck.position.set(c.x + Math.sin(c.yaw) * 0.13, 0.64, c.z + Math.cos(c.yaw) * 0.13); this.neck.rotation.y = c.yaw; this.group.add(this.neck);
    for (const t of TRACES.tapes) { const r = recorder(); r.position.set(t.x, t.y, t.z); r.rotation.y = 0.6; this.tapes.set(t.id, r); this.group.add(r); }
    // What lies on the floor where Bautista fell: his tags, and a brass lighter.
    // In a little of his blood: pale metal does not show on pale paving.
    for (const [x, z, a, b] of [[0.02, 0.02, 0.36, 0.27], [-0.22, 0.12, 0.17, 0.13], [0.26, -0.12, 0.14, 0.16]]) { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 12), mat(0x0e0201, 'none')); m.rotation.x = -Math.PI / 2; m.scale.set(a, b, 1); m.position.set(x, 0.026 + x * 0.004, z); m.receiveShadow = true; this.left.add(m); }
    const flat = tags(); flat.rotation.x = -Math.PI / 2 + 0.05; flat.scale.setScalar(1.9); flat.position.y = 0.04; this.left.add(flat); attach(this.left, mat(0xc79a48, 'none'), 0.06, 0.024, 0.1, 0.17, 0.042, 0.03, 0, 0.5, 0, cube); attach(this.left, mat(0xd8d2bd, 'none'), 0.06, 0.025, 0.035, 0.196, 0.042, -0.028, 0, 0.5, 0, cube); this.left.visible = false; this.group.add(this.left);
    home.add(this.group); this.group.updateMatrixWorld(true);
    this.radio.position.set(31.75, 0.46, 33.62); level.storeys[DEPOT].add(this.radio); this.radio.updateMatrixWorld(true);
  }
  show(cruz: boolean, heard: (id: string) => boolean, fell: [number, number] | null = null) { this.neck.visible = !cruz; this.left.visible = !!fell; if (fell) { this.left.position.set(fell[0], 0, fell[1]); this.left.updateMatrixWorld(true); } for (const [id, r] of this.tapes) (r.children.at(-1) as THREE.Mesh).visible = !heard(id); }
}
