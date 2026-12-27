import { heightAt, inYard, roofed } from './floors';
import * as THREE from 'three';
import { Puffs } from './puffs';
import { uniqueMat } from './materials';
import { quality } from './quality';
import type { FireLight } from './level';

/**
 * Particle effects. Everything here is ordinary scene geometry, so it goes through the
 * G-buffer and comes out as brush strokes like the rest of the world: blood sprays become
 * red flicks of paint, sparks become hot dabs. All pools are fixed-size InstancedMeshes
 * (one draw call each, no per-frame allocation).
 */

/** Unlit material that also writes the normal/depth attachment the stroke pass reads. */
export function glowMat(color = 0xffffff, params: THREE.MeshBasicMaterialParameters = {}): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, ...params });
  m.onBeforeCompile = (s) => {
    s.fragmentShader =
      'layout(location = 1) out highp vec4 gND;\n' +
      s.fragmentShader.replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        {
          gND = vec4(0.5, 0.5, 0.0, 1.0 / (1.0 + gl_FragCoord.w * 4.0));
        }`,
      );
  };
  return m;
}

/** One tongue of flame, a metre high on the origin: fat near the foot, drawn out to a point. */
export const tongue = new THREE.LatheGeometry([[0.001, 0], [0.62, 0.05], [1, 0.22], [0.7, 0.5], [0.3, 0.8], [0.001, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 6);
{
  // It bends as it rises, and goes from yellow at the foot through orange to a dull red tip.
  const p = tongue.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), a = Math.min(1, y / 0.45), b = Math.max(0, (y - 0.45) / 0.55);
    p.setX(i, p.getX(i) + Math.sin(y * 4.2) * 0.5 - y * 0.2);
    c.set([1.5 - 0.45 * a - 0.4 * b, 0.8 - 0.5 * a - 0.22 * b, 0.13 - 0.1 * a - 0.02 * b], i * 3);
  }
  tongue.setAttribute('color', new THREE.BufferAttribute(c, 3));
}
/** A flame, and the glow of what burns on the floor. */
const FLAMES = [[1, 1, 1], [0.5, 0.24, 0.2]];
const MAX_FLAMES = 640;

const FX = {
  blood: { stretch: 0.012, stick: true, drag: 1.6 },
  clot: { stretch: 0.006, stick: true, drag: 0.7 },
  mist: { grav: 0.5, drag: 3 },
  spark: { glow: true, stretch: 0.07, drag: 0.4 },
  grit: { stick: true },
  smoke: { grav: -0.3, drag: 2.5 },
  chunk: { stick: true, stretch: 0.025 },
  drop: { stick: true, stretch: 0.03 },
  bile: { stick: true, stretch: 0.05, drag: 0.8 },
  dust: { grav: 0.4, drag: 2 },
  glint: { glow: true, grav: 2, drag: 1.5 },
  generator: { glow: true, stretch: 0.05, drag: 0.3 },
  ring: { glow: true, grav: 5, drag: 1, stretch: 0.03 },
  ember: { glow: true, grav: -0.25, drag: 0.5 },
};
const MAX = 1400, AIR = 90;
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Inside the condo footprint there is a roof: no rain. */
const indoors = (x: number, z: number) => x > 80 && x < 195 && !inYard(x, z) || x > 204 && x < 218 && z > -6 && z < 6 || roofed(x, z) || x > 1.4 && x < 38.6 && z > 3.4 && z < 34.6;

const PISTOL_TIP = new THREE.Vector3(0.2, -0.16, -0.62);
/** What has run out on the floor: an uneven edge with a few arms, and drops that landed beside it. Flat, and one shape for all of them. */
function spill() {
  const at: number[] = [], face = (cx: number, cz: number, n: number, r: (a: number) => number) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2; at.push(cx, 0, cz, cx + Math.cos(b) * r(b), 0, cz + Math.sin(b) * r(b), cx + Math.cos(a) * r(a), 0, cz + Math.sin(a) * r(a)); } };
  face(0, 0, 26, (a) => 0.72 + 0.13 * Math.sin(a * 2 + 0.6) + 0.1 * Math.sin(a * 5 + 1.9) + 0.07 * Math.sin(a * 9 + 0.4));
  for (const [x, z, r] of [[0.98, 0.3, 0.09], [-0.86, 0.62, 0.12], [-1.02, -0.36, 0.06], [0.42, -1.04, 0.1], [0.72, -0.86, 0.045], [-0.2, 1.08, 0.055]]) face(x, z, 7, (a) => r * (1 + 0.25 * Math.sin(a * 3 + x * 9)));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(at.length / 3 * 2).fill(0), 2)); return g;
}
export class Vfx {
  // ---- free particles -------------------------------------------------------------
  private pm: THREE.InstancedMesh;   // glowing: sparks, embers, glints
  private lm: THREE.InstancedMesh;   // lit by the scene: blood, grit, splinters, dust
  private n = 0;
  private P = new Float32Array(MAX * 3); private V = new Float32Array(MAX * 3);
  private C = new Float32Array(MAX * 3);
  private life = new Float32Array(MAX); private maxLife = new Float32Array(MAX);
  private size = new Float32Array(MAX); private grav = new Float32Array(MAX); private drag = new Float32Array(MAX);
  private stretch = new Float32Array(MAX); private glow = new Uint8Array(MAX); private stick = new Uint8Array(MAX);
  private dummy = new THREE.Object3D();
  private col = new THREE.Color();

  // ---- soft puffs: steam, dust -------------------------------------------------------------
  private air: { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; tone: number; turn: number }[] = []; private airN = -1; private puffs = new Puffs(AIR);

  // ---- blood pools (ring buffer of flat discs that grow, then stay) -------------------
  private pools: THREE.InstancedMesh;
  private poolData: { x: number; z: number; r: number; age: number; rot: number }[] = [];
  private poolNext = 0;
  private static POOLS = 140;

  // ---- tracers, muzzle flash, rain ------------------------------------------------------
  private tracers: { mesh: THREE.Mesh; t: number }[] = [];
  private flash: THREE.Group;
  private rain: THREE.InstancedMesh;
  private rainP: Float32Array;
  private static RAIN = 480;
  private emberT = 0; private fireT = 0;
  // ---- flames: put up again every frame by whatever is burning ------------------------------
  private fm: THREE.InstancedMesh; private fn = 0;
  rainOn = true;

  constructor(private scene: THREE.Scene, camera: THREE.Camera, private fires: FireLight[]) {
    const g = new THREE.BoxGeometry(1, 1, 1);
    this.pm = new THREE.InstancedMesh(g, glowMat(0xffffff), MAX);
    this.pm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.pm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    this.pm.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.pm.frustumCulled = false; this.pm.count = 0;
    scene.add(this.pm);
    scene.add(this.puffs.mesh);
    const lmat = uniqueMat(0xffffff, 'none', 0x1a0806, 1);
    this.lm = new THREE.InstancedMesh(g, lmat, MAX);
    this.lm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.lm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    this.lm.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.lm.frustumCulled = false; this.lm.count = 0;
    scene.add(this.lm);

    this.fm = new THREE.InstancedMesh(tongue, glowMat(0xffffff, { vertexColors: true }), MAX_FLAMES);
    this.fm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.fm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_FLAMES * 3), 3);
    this.fm.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.fm.frustumCulled = false; this.fm.count = 0;
    scene.add(this.fm);

    this.pools = new THREE.InstancedMesh(spill(), uniqueMat(0x1d0403, 'none', 0x080000, 0.25), Vfx.POOLS);
    this.pools.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < Vfx.POOLS; i++) this.poolData.push({ x: 0, z: 0, r: 0, age: 0, rot: 0 });
    this.pools.frustumCulled = false; this.pools.count = 0;
    this.pools.receiveShadow = true;
    scene.add(this.pools);

    const tg = new THREE.BoxGeometry(0.01, 0.01, 1); tg.translate(0, 0, 0.5);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(tg, glowMat(0xffd890));
      (m.material as THREE.MeshBasicMaterial).color.setRGB(3, 1.9, 0.8);
      m.visible = false; m.frustumCulled = false;
      scene.add(m);
      this.tracers.push({ mesh: m, t: 0 });
    }

    // muzzle flash: a hot core and two crossed petals, parented to the camera at the barrel
    this.flash = new THREE.Group();
    const fm = glowMat(0xffffff); fm.color.setRGB(3.2, 1.9, 0.6);
    const fm2 = glowMat(0xffffff); fm2.color.setRGB(2.4, 0.8, 0.12);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), fm);
    const pa = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.014, 0.01), fm2);
    const pb = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.1, 0.01), fm2);
    const pc = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.12), fm2); pc.position.z = -0.06;
    this.flash.add(core, pa, pb, pc);
    this.flash.position.copy(PISTOL_TIP);
    this.flash.visible = false;
    camera.add(this.flash);

    // rain: thin streaks in a box that follows the player
    const rg = new THREE.BoxGeometry(0.011, 0.42, 0.011);
    const rm = glowMat(0xffffff); rm.color.setRGB(0.17, 0.2, 0.28);
    this.rain = new THREE.InstancedMesh(rg, rm, Vfx.RAIN);
    this.rain.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rain.frustumCulled = false; this.rain.count = 0;
    this.rainP = new Float32Array(Vfx.RAIN * 3);
    for (let i = 0; i < Vfx.RAIN; i++) { this.rainP[i * 3] = rnd(-16, 16); this.rainP[i * 3 + 1] = rnd(0, 14); this.rainP[i * 3 + 2] = rnd(-16, 16); }
    scene.add(this.rain);
  }

  // ---- low-level spawn ---------------------------------------------------------------------
  private spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number,
    r: number, g: number, b: number, opts: { grav?: number; drag?: number; stretch?: number; glow?: boolean; stick?: boolean } = {}) {
    let i: number;
    if (this.n < quality.particles) i = this.n++;
    else i = Math.floor(Math.random() * quality.particles); // pool full: overwrite a random one
    const k = i * 3;
    this.P[k] = x; this.P[k + 1] = y; this.P[k + 2] = z;
    this.V[k] = vx; this.V[k + 1] = vy; this.V[k + 2] = vz;
    this.C[k] = r; this.C[k + 1] = g; this.C[k + 2] = b;
    this.life[i] = this.maxLife[i] = life; this.size[i] = size;
    this.grav[i] = opts.grav ?? 9.8; this.drag[i] = opts.drag ?? 0.6; this.stretch[i] = opts.stretch ?? 0;
    this.glow[i] = opts.glow ? 1 : 0; this.stick[i] = opts.stick ? 1 : 0;
  }

  private kill(i: number) {
    const j = --this.n;
    if (i === j) return;
    for (let a = 0; a < 3; a++) { this.P[i * 3 + a] = this.P[j * 3 + a]; this.V[i * 3 + a] = this.V[j * 3 + a]; this.C[i * 3 + a] = this.C[j * 3 + a]; }
    this.life[i] = this.life[j]; this.maxLife[i] = this.maxLife[j]; this.size[i] = this.size[j];
    this.grav[i] = this.grav[j]; this.drag[i] = this.drag[j]; this.stretch[i] = this.stretch[j];
    this.glow[i] = this.glow[j]; this.stick[i] = this.stick[j];
  }

  // ---- effects -------------------------------------------------------------------------------
  /** Blood spray at a hit point, thrown along (dx,dz) - the direction of the blow. */
  blood(x: number, y: number, z: number, dx: number, dz: number, amount = 1) {
    const n = Math.round(30 * amount * quality.density);
    for (let i = 0; i < n; i++) {
      const sp = rnd(1.5, 5.5) * (0.6 + amount * 0.4);
      // Mostly a fine dark spray, and now and then something heavier that drops short.
      const dark = rnd(0.5, 1), clot = i % 6 === 0, v = clot ? 0.55 : 1;
      this.spawn(x, y, z,
        (dx * sp + rnd(-1.6, 1.6)) * v, rnd(0.1, 2.8) * v, (dz * sp + rnd(-1.6, 1.6)) * v,
        rnd(0.9, 1.8), clot ? rnd(0.024, 0.04) : rnd(0.009, 0.022), 0.17 * dark, 0.007 * dark, 0.006 * dark,
        clot ? FX.clot : FX.blood);
    }
    // a mist puff that hangs for a moment
    for (let i = 0; i < 4 * amount * quality.density; i++) this.spawn(x, y, z, dx * rnd(0.3, 1) + rnd(-0.3, 0.3), rnd(-0.1, 0.4), dz * rnd(0.3, 1) + rnd(-0.3, 0.3), rnd(0.18, 0.3), rnd(0.03, 0.06), 0.13, 0.008, 0.007, FX.mist);
    if (Math.random() < 0.6 * amount) this.pool(x + dx * rnd(0.6, 1.6), z + dz * rnd(0.6, 1.6), rnd(0.09, 0.22) * Math.min(1.5, amount));
  }

  /** Bullet hitting a wall: hot sparks bouncing back towards the shooter, plus grey grit. */
  impact(x: number, y: number, z: number, bx: number, by: number, bz: number) {
    for (let i = 0; i < 12 * quality.density; i++) {
      const sp = rnd(2, 7);
      this.spawn(x, y, z, bx * sp + rnd(-2.5, 2.5), by * sp + rnd(-1, 3), bz * sp + rnd(-2.5, 2.5), rnd(0.25, 0.5), rnd(0.035, 0.055),
        3.2, rnd(1.4, 2.2), 0.4, FX.spark);
    }
    for (let i = 0; i < 8 * quality.density; i++) {
      const v = rnd(0.18, 0.3);
      this.spawn(x, y, z, bx * rnd(0.5, 2) + rnd(-0.6, 0.6), rnd(0, 1.6), bz * rnd(0.5, 2) + rnd(-0.6, 0.6), rnd(0.5, 0.9), rnd(0.03, 0.07), v, v * 0.95, v * 0.88, FX.grit);
    }
    for (let i = 0; i < 3 * quality.density; i++) this.spawn(x, y, z, bx * 0.4 + rnd(-0.2, 0.2), rnd(0.2, 0.5), bz * 0.4 + rnd(-0.2, 0.2), rnd(0.5, 0.8), rnd(0.1, 0.16), 0.24, 0.22, 0.2, FX.smoke);
  }

  /** A body going down: a big burst and a spreading pool. */
  death(x: number, z: number, scale = 1) {
    this.blood(x, 1.2 * scale, z, 0, 0, 1.6 * scale);
    for (let i = 0; i < 18 * scale * quality.density; i++) {
      const a = Math.random() * Math.PI * 2, sp = rnd(1, 3.5);
      this.spawn(x, 0.9 * scale, z, Math.cos(a) * sp, rnd(1, 4), Math.sin(a) * sp, rnd(1, 2), rnd(0.016, 0.045), rnd(0.09, 0.18), 0.007, 0.006, FX.clot);
    }
    this.pool(x, z, rnd(0.42, 0.62) * scale);
    this.pool(x + rnd(-0.6, 0.6), z + rnd(-0.6, 0.6), rnd(0.16, 0.3) * scale);
  }

  /** A single drop off a wounded zombie. */
  drip(x: number, y: number, z: number) {
    this.spawn(x + rnd(-0.15, 0.15), y, z + rnd(-0.15, 0.15), 0, -0.5, 0, 1.2, rnd(0.018, 0.032), 0.16, 0.008, 0.006, FX.drop);
  }

  /** Sea water running off something. */
  water(x: number, y: number, z: number) {
    this.spawn(x, y, z, 0, -0.4, 0, 1, rnd(0.03, 0.055), 0.2, 0.3, 0.32, FX.drop);
  }
  /** Thick yellow-green stuff, `n` drops thrown about at up to `speed`. */
  bile(x: number, y: number, z: number, n: number, speed: number) {
    for (let i = 0; i < Math.max(1, n * quality.density); i++) {
      const a = Math.random() * Math.PI * 2, s = rnd(0.2, 1) * speed, v = rnd(0.6, 1.1);
      this.spawn(x + rnd(-0.1, 0.1), y + rnd(-0.1, 0.1), z + rnd(-0.1, 0.1), Math.cos(a) * s, rnd(0, 0.9) * speed, Math.sin(a) * s, rnd(0.7, 1.4), rnd(0.04, 0.09), 0.4 * v, 0.44 * v, 0.12 * v, FX.bile);
    }
  }
  /** Something heavy going into the sea, or coming out of it. */
  splash(x: number, y: number, z: number, n: number) {
    for (let i = 0; i < n * quality.density; i++) { const a = Math.random() * Math.PI * 2, s = rnd(0.4, 1.8); this.spawn(x + Math.cos(a) * 0.3, y, z + Math.sin(a) * 0.3, Math.cos(a) * s, rnd(2, 5.5), Math.sin(a) * s, rnd(0.6, 1.1), rnd(0.05, 0.12), 0.42, 0.5, 0.5, FX.drop); }
  }
  /** A ring of spray and grit racing out along the floor, drawn anew each frame at its present radius. */
  ring(x: number, z: number, r: number, open: (x: number, z: number) => boolean) {
    const n = Math.round((9 + r * 6) * quality.density), a0 = Math.random() * 7;
    for (let i = 0; i < n; i++) {
      const a = a0 + i / n * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), px = x + s * r, pz = z + c * r;
      if (!open(px, pz)) continue;
      this.spawn(px, heightAt(px, pz) + rnd(0.05, 0.25), pz, s * 4, rnd(0.6, 2), c * 4, rnd(0.16, 0.3), rnd(0.06, 0.13), 0.62, 0.68, 0.62, FX.ring);
    }
  }

  /** Wood splinters off a barricade or a door. */
  splinters(x: number, y: number, z: number, n = 10) {
    for (let i = 0; i < n; i++) {
      const v = rnd(0.45, 0.75);
      this.spawn(x + rnd(-0.4, 0.4), y + rnd(-0.6, 0.6), z + rnd(-0.4, 0.4), rnd(-3, 3), rnd(0.5, 3.5), rnd(-3, 3), rnd(0.8, 1.5), rnd(0.04, 0.1), v, v * 0.66, v * 0.38, FX.chunk);
    }
  }

  /** Dust shaken loose (boss slamming into a wall, a door crashing in). */
  /** `k` is how big: less than 1 for a pinch of it, indoors. */
  dust(x: number, y: number, z: number, n = 14, k = 1) {
    for (let i = 0; i < n; i++) {
      const v = rnd(0.14, 0.24);
      this.spawn(x + rnd(-0.6, 0.6) * k, y + rnd(-0.3, 1) * k, z + rnd(-0.6, 0.6) * k, rnd(-0.8, 0.8) * k, rnd(-0.2, 0.6) * k, rnd(-0.8, 0.8) * k, rnd(0.8, 1.6), rnd(0.08, 0.18) * k, v, v * 0.9, v * 0.78, FX.dust);
    }
  }

  /** Big slow dust or steam, `size` metres to a puff. */
  cloud(x: number, y: number, z: number, n: number, size: number, tone = 0.3) {
    for (let i = 0; i < n * Math.max(0.5, quality.density); i++) {
      const a = Math.random() * Math.PI * 2, s = rnd(0.3, 1.1) * size;
      this.air[this.airN = (this.airN + 1) % AIR] = { x: x + rnd(-1, 1) * size * 0.5, y: y + rnd(0, 1) * size * 0.4, z: z + rnd(-1, 1) * size * 0.5, vx: Math.cos(a) * s, vy: rnd(0.35, 1.1) * size * 0.8, vz: Math.sin(a) * s, age: 0, life: rnd(2.4, 4.6), size: size * rnd(0.7, 1.2), tone: tone * rnd(0.75, 1.1), turn: a };
    }
  }
  /** One flame for this frame, `r` wide and `h` high, leaning `lean` radians towards `turn`. */
  flame(x: number, y: number, z: number, r: number, h: number, lean: number, turn: number, kind: number) {
    if (this.fn >= MAX_FLAMES) return;
    const d = this.dummy, c = FLAMES[kind];
    d.position.set(x, y, z); d.rotation.set(lean, turn, 0, 'YXZ'); d.scale.set(r, h, r); d.updateMatrix(); d.rotation.order = 'XYZ';
    this.fm.setMatrixAt(this.fn, d.matrix);
    this.fm.setColorAt(this.fn++, this.col.setRGB(c[0], c[1], c[2]));
  }
  /** Sparks carried up by a fire. */
  embers(x: number, y: number, z: number, n: number) {
    for (let i = 0; i < n; i++) this.spawn(x + rnd(-0.2, 0.2), y, z + rnd(-0.2, 0.2), rnd(-0.4, 0.4), rnd(0.8, 2), rnd(-0.4, 0.4), rnd(0.6, 1.3), rnd(0.025, 0.05), 3, rnd(1, 1.7), 0.25, FX.ember);
  }
  /** A bottle bursting: green glass, and burning drops. */
  glass(x: number, y: number, z: number) {
    for (let i = 0; i < 16 * quality.density; i++) this.spawn(x, y + 0.05, z, rnd(-3, 3), rnd(0.5, 3.5), rnd(-3, 3), rnd(0.8, 1.6), rnd(0.02, 0.05), 0.24, 0.32, 0.15, FX.chunk);
    for (let i = 0; i < 24 * quality.density; i++) this.spawn(x, y + 0.1, z, rnd(-3.5, 3.5), rnd(1, 4.5), rnd(-3.5, 3.5), rnd(0.35, 0.8), rnd(0.035, 0.07), 3, rnd(1, 1.8), 0.3, FX.spark);
  }

  /** Little golden glints when something is picked up. */
  sparkle(x: number, y: number, z: number, r = 2.6, g = 2.0, b = 0.9) {
    for (let i = 0; i < 16 * quality.density; i++) {
      const a = Math.random() * Math.PI * 2, sp = rnd(0.6, 2);
      this.spawn(x, y, z, Math.cos(a) * sp, rnd(0.8, 2.6), Math.sin(a) * sp, rnd(0.4, 0.8), rnd(0.025, 0.05), r, g, b, FX.glint);
    }
  }

  /** Generator spitting sparks as it catches. */
  generatorSparks(x: number, z: number) {
    for (let i = 0; i < 40 * quality.density; i++) this.spawn(x + rnd(-0.4, 0.4), rnd(0.6, 1.3), z + rnd(-0.4, 0.4), rnd(-4, 4), rnd(1, 5), rnd(-4, 4), rnd(0.3, 0.8), rnd(0.02, 0.04), 3.4, rnd(1.6, 2.6), 0.6, FX.generator);
    this.dust(x, 0.4, z, 10);
  }

  /** Bullet tracer from the barrel to whatever it hit. */
  tracer(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    let t = this.tracers[0];
    for (const candidate of this.tracers) if (candidate.t <= 0) { t = candidate; break; }
    const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    t.mesh.position.set(x0, y0, z0);
    t.mesh.lookAt(x1, y1, z1);
    t.mesh.scale.set(1, 1, len);
    t.mesh.visible = true; t.t = 0.05;
  }

  private pool(x: number, z: number, r: number) {
    const i = this.poolNext; this.poolNext = (this.poolNext + 1) % Vfx.POOLS;
    const p = this.poolData[i];
    p.x = x; p.z = z; p.r = r; p.age = 0; p.rot = Math.random() * Math.PI;
    this.pools.count = Math.max(this.pools.count, i + 1);
  }

  // ---- per frame -------------------------------------------------------------------------------
  /** `tip` is where the shotgun's barrel ends, in camera space. Without it the flash is the pistol's. */
  update(dt: number, px: number, pz: number, muzzle: boolean, tip: THREE.Vector3 | null = null) {
    this.n = Math.min(this.n, quality.particles);
    const d = this.dummy, P = this.P, V = this.V;
    for (let i = this.n - 1; i >= 0; i--) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.kill(i); continue; }
      const k = i * 3;
      if (this.stick[i] && P[k + 1] <= heightAt(P[k], P[k + 2]) + this.size[i] * 0.5 + 0.01 && V[k + 1] <= 0) {
        // landed: lie flat on the floor, blood leaves a tiny pool
        V[k] = V[k + 1] = V[k + 2] = 0;
        P[k + 1] = heightAt(P[k], P[k + 2]) + this.size[i] * 0.3;
        if (this.stick[i] === 1 && this.C[k] > this.C[k + 1] * 4 && Math.random() < 0.06) this.pool(P[k], P[k + 2], rnd(0.05, 0.1));
        this.stick[i] = 2;
        continue;
      }
      if (this.stick[i] === 2) continue;
      const dr = Math.max(0, 1 - this.drag[i] * dt);
      V[k] *= dr; V[k + 2] *= dr; V[k + 1] = V[k + 1] * dr - this.grav[i] * dt;
      P[k] += V[k] * dt; P[k + 1] += V[k + 1] * dt; P[k + 2] += V[k + 2] * dt;
    }
    // Steam slows down as it spreads, goes on rising, and thins to nothing.
    this.air.forEach((k, i) => {
      if (k.age >= k.life) return; k.age += dt; const u = Math.min(1, k.age / k.life), slow = Math.exp(-1.1 * dt); k.vx *= slow; k.vz *= slow; k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt;
      this.puffs.put(i, k.x, k.y, k.z, k.size * (0.7 + 1.7 * Math.sqrt(u)), k.tone, k.tone * 0.97, k.tone * 0.94, 0.62 * Math.min(1, u * 8) * (1 - u) ** 1.3, k.turn + k.age * 0.2);
    });
    this.puffs.mesh.count = Math.max(1, this.air.length); this.puffs.send();
    let ng = 0, nl = 0;
    for (let i = 0; i < this.n; i++) {
      const k = i * 3, f = this.life[i] / this.maxLife[i];
      const s = this.size[i] * (this.glow[i] ? f : Math.min(1, f * 4));
      d.position.set(P[k], P[k + 1], P[k + 2]);
      const sp = Math.hypot(V[k], V[k + 1], V[k + 2]);
      if (this.stretch[i] > 0 && sp > 0.5) {
        d.lookAt(P[k] + V[k], P[k + 1] + V[k + 1], P[k + 2] + V[k + 2]);
        d.scale.set(s, s, s + (this.glow[i] ? sp * this.stretch[i] : Math.min(0.13, sp * this.stretch[i])));
      } else if (this.stick[i] === 2) {
        d.rotation.set(0, i, 0); d.scale.set(s * 1.6, s * 0.25, s * 1.6);
      } else { d.rotation.set(i, i * 1.7, 0); d.scale.setScalar(s); }
      d.updateMatrix();
      const g = this.glow[i] ? 0.35 + f * 0.65 : 1;
      this.col.setRGB(this.C[k] * g, this.C[k + 1] * g, this.C[k + 2] * g);
      const m = this.glow[i] ? this.pm : this.lm, j = this.glow[i] ? ng++ : nl++;
      m.setMatrixAt(j, d.matrix);
      m.setColorAt(j, this.col);
    }
    for (let i = 0; i < 2; i++) {
      const m = i ? this.lm : this.pm;
      // An empty pool still draws one speck of no size: the first real draw costs about 150 ms, better at the title than at the first hit.
      m.count = Math.max(1, i ? nl : ng);
      if (!(i ? nl : ng)) m.setMatrixAt(0, ZERO);
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }

    // The barrel fires: four tongues each, leaning and stretching slowly.
    this.fireT += dt;
    for (const f of this.fires) {
      const q = f.light.position; if (Math.hypot(q.x - px, q.z - pz) > 60) continue;
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7 + f.phase, t = this.fireT * (1.5 + i * 0.3) + a * 3, r = i ? 0.11 : 0;
        this.flame(q.x + Math.cos(a) * r, 0.86, q.z + Math.sin(a) * r, i ? 0.11 : 0.17, (i ? 0.42 : 0.72) * (1 + 0.16 * Math.sin(t)), 0.13 * Math.sin(t * 0.7 + 1), a, 0);
      }
    }
    if (!this.fn) this.fm.setMatrixAt(0, ZERO);
    this.fm.count = Math.max(1, this.fn); this.fn = 0;
    for (const data of [this.fm.instanceMatrix, this.fm.instanceColor!]) { data.clearUpdateRanges(); data.addUpdateRange(0, this.fm.count * data.itemSize); data.needsUpdate = true; }

    // pools grow over half a second, then stay
    let growing = false;
    for (let i = 0; i < this.pools.count; i++) {
      const p = this.poolData[i];
      if (p.age === 1) continue;
      growing = true;
      if (p.age < 1) p.age = Math.min(1, p.age + dt * 1.6);
      const r = p.r * (1 - (1 - p.age) ** 3);
      d.position.set(p.x, heightAt(p.x, p.z) + 0.012 + (i % 7) * 0.0015, p.z);
      d.rotation.set(0, p.rot, 0); d.scale.set(r * (1 + 0.16 * Math.sin(i * 2.7)), 1, r * (0.86 + 0.2 * Math.sin(i * 4.1)));
      d.updateMatrix();
      this.pools.setMatrixAt(i, d.matrix);
    }
    if (growing) this.pools.instanceMatrix.needsUpdate = true;

    for (const t of this.tracers) if (t.t > 0) { t.t -= dt; if (t.t <= 0) t.mesh.visible = false; }

    this.flash.visible = muzzle;
    if (muzzle) { this.flash.rotation.z = Math.random() * Math.PI; this.flash.scale.setScalar(rnd(0.7, 1.25) * (tip ? 1.8 : 1)); this.flash.position.copy(tip ?? PISTOL_TIP); }

    // embers rising from the barrel fires
    this.emberT += dt;
    while (this.emberT > 0.06 / quality.density) {
      this.emberT -= 0.06 / quality.density;
      for (const f of this.fires) {
        const q = f.light.position;
        if (Math.hypot(q.x - px, q.z - pz) > 45) continue;
        this.spawn(q.x + rnd(-0.3, 0.3), q.y - 0.3, q.z + rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(0.8, 1.8), rnd(-0.3, 0.3), rnd(1.2, 2.4), rnd(0.03, 0.055),
          3, rnd(1.0, 1.6), 0.25, FX.ember);
      }
    }

    // rain wraps around the player, hidden under the condo roof
    this.rain.count = this.rainOn ? quality.rain : 0;
    const R = this.rainP;
    for (let i = 0; i < this.rain.count; i++) {
      const k = i * 3;
      R[k + 1] -= 15 * dt;
      if (R[k + 1] < 0) { R[k + 1] += 14; R[k] = rnd(-16, 16); R[k + 2] = rnd(-16, 16); }
      const wx = px + R[k] + R[k + 1] * 0.06, wz = pz + R[k + 2];
      if (indoors(wx, wz) || Math.hypot(R[k] + R[k + 1] * 0.06, R[k + 2]) < 4.5 || (R[k + 1] > 4 && Math.hypot(R[k], R[k + 2]) < 7)) { this.rain.setMatrixAt(i, ZERO); continue; }
      d.position.set(wx, R[k + 1], wz); d.rotation.set(0, 0, 0.06); d.scale.setScalar(1);
      d.updateMatrix();
      this.rain.setMatrixAt(i, d.matrix);
    }
    this.rain.instanceMatrix.needsUpdate = true;
  }

  get particleCount() { return this.n; }
}
