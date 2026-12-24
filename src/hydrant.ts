import * as THREE from 'three';
import { glowMat } from './vfx';
import { waterTime } from './materials';

const DROPS = 760, FAN = 150, RINGS = 26, FLIGHT = 1.05, G = 9.8;
const frac = (v: number) => v - Math.floor(v), dice = (i: number, k: number) => frac(Math.sin(i * 127.1 + k * 311.7) * 43758.5453);

/** Wet ground: darker than dry, with what burns and glows round about drawn out in it, and never quite still. */
function wet() {
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = waterTime;
    s.vertexShader = 'attribute float aRim;\nvarying float vRim;\nvarying vec3 vAt;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vRim = aRim; vAt = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = 'layout(location = 1) out highp vec4 gND;\nuniform float uTime;\nvarying float vRim;\nvarying vec3 vAt;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 p = vAt.xz; float t = uTime;
      vec2 slope = .06 * vec2(cos(p.x * 3.1 + p.y * 1.7 + t * 2.1), cos(p.y * 3.7 - p.x * 1.2 + t * 1.7)) + .045 * vec2(cos(p.x * 8.3 - p.y * 5.1 - t * 4.1), cos(p.y * 9.7 + p.x * 3.9 + t * 3.6));
      vec3 eye = normalize(cameraPosition - vAt), up3 = normalize(vec3(slope.x, 1., slope.y)); vec3 R = reflect(-eye, up3);
      float glance = .12 + .88 * pow(1. - clamp(dot(eye, up3), 0., 1.), 2.4), across = atan(R.z, R.x) * 6., side = fract(across);
      float streak = smoothstep(.1, .45, side) * smoothstep(.95, .55, side) * step(.45, fract(sin(floor(across) * 91.17) * 4373.7)) * smoothstep(-.05, .07, slope.x);
      vec3 seen = mix(vec3(.1, .05, .032), vec3(.022, .028, .045), smoothstep(.05, .6, R.y)) + vec3(.55, .24, .06) * streak * smoothstep(.75, .1, R.y);
      diffuseColor.rgb = mix(vec3(.006, .008, .011), seen, glance);
      float edge = vRim + .07 * sin(p.x * 4.3 + p.y * 2.1) + .05 * sin(p.y * 7.9 - p.x * 5.);
      diffuseColor.a = .82 * smoothstep(.99, .8, edge);`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gND = vec4(0.);');
  };
  return m;
}
/** Water under pressure: a hard white core at the nozzle that breaks up as it flies, spray where it lands, and what runs off down the street. */
export class Jet {
  group = new THREE.Group();
  private drops: THREE.InstancedMesh; private fan: THREE.InstancedMesh; private rings: THREE.InstancedMesh; private sheet: THREE.Mesh;
  private d = new THREE.Object3D(); private c = new THREE.Color(); private v = new THREE.Vector3(); private t = 0; private wet = 0;
  /** How hard it runs just now, 0 to 1. */
  force = 0;
  /** The nozzle is at (0, 0.62, 0) of the group; (dx, dz) is where it lands at full force. */
  constructor(private dx: number, private dz: number) {
    const drop = new THREE.BoxGeometry(1, 1, 1), mesh = (g: THREE.BufferGeometry, n: number, p = {}) => { const m = new THREE.InstancedMesh(g, glowMat(0xffffff, p), n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.frustumCulled = false; this.group.add(m); return m; };
    this.drops = mesh(drop, DROPS); this.fan = mesh(drop, FAN);
    this.rings = mesh(new THREE.RingGeometry(0.86, 1, 14).rotateX(-Math.PI / 2), RINGS);
    // What runs off: an uneven pool that grows from under the nozzle to where the water comes down, and on along the gutter.
    const at: number[] = [0, 0, 0], rim: number[] = [0], tri: number[] = [], a = Math.atan2(dz, dx), len = Math.hypot(dx, dz), N = 72;
    at[0] = dx * 0.56; at[2] = dz * 0.56;
    for (let i = 0; i < N; i++) {
      const u = i / N * Math.PI * 2, r = 1 + 0.08 * Math.sin(u * 3 + 1) + 0.05 * Math.sin(u * 5) + 0.03 * Math.sin(u * 11 + 2), l = Math.cos(u) * r * len * 0.62 + len * 0.56, w = Math.sin(u) * r * 3.3;
      at.push(Math.cos(a) * l - Math.sin(a) * w, 0, Math.sin(a) * l + Math.cos(a) * w); rim.push(1); tri.push(0, 1 + (i + 1) % N, 1 + i);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('aRim', new THREE.Float32BufferAttribute(rim, 1)); g.setIndex(tri);
    this.sheet = new THREE.Mesh(g, wet()); this.sheet.position.y = 0.035; this.sheet.renderOrder = 3; this.group.add(this.sheet);
    this.group.visible = false;
  }
  /** `t` is seconds since it was opened. A cough of rusty water first, then all of it, and after a while the pressure drops. */
  update(dt: number, t: number) {
    this.group.visible = true; this.t += dt; const { d, c, v } = this;
    const want = t < 0.35 ? 0.35 : t < 0.7 ? 0.12 : t < 10 ? 1 : 0.62;
    this.force += (want - this.force) * Math.min(1, dt * (t < 0.8 ? 14 : 2.2)); this.wet = Math.min(1, Math.max(this.wet, t / 9));
    const f = this.force, rust = Math.max(0, 1 - t / 1.6), vx = this.dx / FLIGHT * f, vz = this.dz / FLIGHT * f, vy = 5.4 * (0.35 + 0.65 * f);
    const land = (vy + Math.sqrt(vy * vy + 2 * G * 0.6)) / G;
    for (let i = 0; i < DROPS; i++) {
      const life = this.t * 0.98 / land + dice(i, 1), n = Math.floor(life), u = life - n, s = u * land, a = dice(i, n + 2) * 6.283, r = Math.sqrt(dice(i, n + 5)), wide = (0.03 + u * u * 0.52 + u * 0.1) * r, beat = 1 + 0.045 * Math.sin(this.t * 21 + i % 3);
      v.set(vx * beat, vy - G * s, vz * beat);
      d.position.set(vx * beat * s + Math.cos(a) * wide * 0.8, 0.62 + vy * s - G * s * s / 2 + Math.sin(a) * wide, vz * beat * s + Math.cos(a) * wide * 0.6);
      const thin = 0.052 * (1 - u * 0.62) * (0.65 + 0.7 * dice(i, 9)), long = Math.max(0.08, v.length() * 0.052 * (1.15 - u * 0.75) * (0.7 + 0.6 * dice(i, 4)));
      d.up.set(0, 1, 0); d.lookAt(d.position.x + v.x, d.position.y + v.y, d.position.z + v.z); d.scale.set(thin, thin, d.position.y < 0.02 ? 0 : long); d.updateMatrix(); this.drops.setMatrixAt(i, d.matrix);
      const b = (0.3 + 0.42 * dice(i, 6)) * (1 - u * 0.35); this.drops.setColorAt(i, c.setRGB(b * (0.8 + 0.16 * rust), b * (0.92 - 0.38 * rust), b * (1 - 0.66 * rust)));
    }
    // Where it lands it breaks: up, on, and out to the sides.
    const lx = vx * land, lz = vz * land;
    for (let i = 0; i < FAN; i++) {
      const life = this.t * (1.7 + dice(i, 3)) + dice(i, 1), n = Math.floor(life), u = life - n, a = dice(i, n + 4) * 6.283, out = (0.6 + dice(i, n + 7) * 2.1) * f, up = (1.1 + dice(i, n + 8) * 2.7) * f, s = u * up * 2 / G;
      d.position.set(lx + (dice(i, n) - 0.5) * 1.1 + (Math.cos(a) * out + vx * 0.13) * s * 1.9, 0.04 + up * s - G * s * s / 2, lz + (dice(i, n + 1) - 0.5) * 1.1 + (Math.sin(a) * out + vz * 0.13) * s * 1.9);
      const q = (0.025 + 0.055 * dice(i, 5)) * (1 - u * 0.4); d.rotation.set(a, a * 2, 0); d.scale.set(q, q * (1.4 + up * 0.3), q); d.updateMatrix(); this.fan.setMatrixAt(i, d.matrix);
      const b = 0.24 + 0.3 * dice(i, 6); this.fan.setColorAt(i, c.setRGB(b * 0.82, b * 0.93, b));
    }
    for (let i = 0; i < RINGS; i++) {
      const life = this.t * 1.5 + dice(i, 1), n = Math.floor(life), u = life - n, a = dice(i, n + 2) * 6.283, r = dice(i, n + 3) * 2.3;
      d.position.set(lx + Math.cos(a) * r, 0.044, lz + Math.sin(a) * r); d.rotation.set(0, a, 0); d.scale.setScalar((0.1 + u * 0.55) * f); d.updateMatrix(); this.rings.setMatrixAt(i, d.matrix);
      const b = 0.2 * (1 - u); this.rings.setColorAt(i, c.setRGB(b * 0.7, b * 0.85, b));
    }
    for (const m of [this.drops, this.fan, this.rings]) m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true;
    const g = 0.12 + 0.88 * Math.sqrt(this.wet); this.sheet.scale.set(g, 1, g);
  }
  /** Where the water comes down, seen from the nozzle. */
  get landing() { return { x: this.dx * this.force, z: this.dz * this.force }; }
  stop() { this.group.visible = false; this.wet = this.force = this.t = 0; }
}
