import * as THREE from 'three';
import { mulberry32 } from './materials';

/**
 * Painterly renderer, tuned for integrated GPUs (Intel Iris Xe first).
 *
 *  1. The 3D scene is rendered into a small MRT G-buffer: lit colour +
 *     view-space normal / linear depth.
 *  2. A wash of the G-buffer colour is blitted to the 1280x720 canvas.
 *  3. Three instanced stroke layers (underpaint, detail, edge/highlight) are
 *     drawn over it. All per-stroke work happens in the vertex shader, which
 *     reads the G-buffer. The CPU only updates a handful of uniforms.
 *
 * Fill-rate is the budget that matters on an iGPU, so stroke *size* is derived
 * from a fixed overdraw budget: fewer strokes means bigger strokes, and the
 * number of blended pixels per frame stays roughly constant across presets.
 */

export const OUT_W = 1280, OUT_H = 720;
export const MIN_STROKES = 60_000;
export type PresetName = 'low' | 'medium' | 'high' | 'ultra';
export const PRESET_ORDER: PresetName[] = ['low', 'medium', 'high', 'ultra'];
export const G_LEVELS: [number, number][] = [[320, 180], [400, 225], [480, 270], [640, 360], [960, 540]];
export const PRESETS: Record<PresetName, { max: number; gLevel: number; label: string }> = {
  low: { max: 80_000, gLevel: 2, label: 'Low' },
  medium: { max: 250_000, gLevel: 2, label: 'Medium' },
  high: { max: 600_000, gLevel: 3, label: 'High' },
  ultra: { max: 1_100_000, gLevel: 4, label: 'Ultra' },
};
const SHARE_UNDER = 0.15, SHARE_HL = 0.13;
const MAX_INSTANCES = Math.ceil(PRESETS.ultra.max * (1 - SHARE_UNDER - SHARE_HL)) + 16;

export interface AdaptState { q: number; gLevel: number }

/**
 * Pure adaptation rule (unit-tested). Target band is 45-60 fps.
 * Falling behind: cut strokes first, and only when strokes are at the floor
 * shrink the G-buffer. Recovering: restore the G-buffer first, then strokes.
 * Below 30 fps the cut is drastic so we never sit there by choice.
 */
export function adaptStep(s: AdaptState, fps: number, gMax: number): AdaptState {
  let { q, gLevel } = s;
  if (fps < 45) {
    if (q > 0) q = Math.max(0, q - (fps < 30 ? 0.4 : 0.12));
    else if (gLevel > 0) gLevel--;
  } else if (fps > 56) {
    if (gLevel < gMax) gLevel++;
    else q = Math.min(1, q + 0.04);
  }
  return { q, gLevel: Math.min(gLevel, gMax) };
}

/** Total strokes drawn for a preset at density (0..1] and adaptive quality q (0..1). */
export function strokeTotal(preset: PresetName, density: number, q: number): number {
  const max = Math.max(MIN_STROKES, Math.round(PRESETS[preset].max * density));
  return Math.round(MIN_STROKES + (max - MIN_STROKES) * Math.max(0, Math.min(1, q)));
}

/** Highest preset that held >= 50 fps in a benchmark; Low if none did. */
export function recommendPreset(results: Partial<Record<PresetName, number>>): PresetName {
  let best: PresetName = 'low';
  for (const p of PRESET_ORDER) if ((results[p] ?? 0) >= 50) best = p; else break;
  return best;
}

const COMMON = /* glsl */ `
uniform float uExposure;
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 tone(vec3 c) {
  c *= uExposure;
  c = c / (1.0 + c);
  c = pow(c, vec3(0.4545));
  // cool, slightly lifted shadows keep dark rooms readable
  return c + vec3(0.010, 0.014, 0.024) * (1.0 - c);
}
`;

const STROKE_VS = /* glsl */ `
precision highp float;
precision highp sampler2D;
in vec3 position;
in vec4 aData;                 // anchor.xy (0..1), seed.xy
uniform sampler2D tColor;
uniform sampler2D tND;
uniform vec2 uRes, uGRes, uOffset;
uniform float uBoil, uJitter, uBoilRot;
uniform vec2 uLen, uWid;
uniform float uOpacity, uDamage;
uniform int uLayer;
${COMMON}
out vec2 vUv;
flat out vec3 vCol;
flat out float vVar;
flat out float vLight;
flat out float vAlpha;

float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float tl(vec2 uv) { float l = lum(textureLod(tColor, uv, 0.0).rgb) * uExposure; return l / (1.0 + l); }

void main() {
  vec2 seed = aData.zw;
  vec2 bj = vec2(h1(seed + uBoil * 0.37), h1(seed.yx + uBoil * 0.71 + 3.1)) - 0.5;
  vec2 uv = fract(aData.xy + uOffset) + bj * uJitter / uRes;

  vec3 raw = textureLod(tColor, uv, 0.0).rgb;
  vec4 nd = textureLod(tND, uv, 0.0);
  vec3 n = nd.xyz * 2.0 - 1.0;
  float depth = max(nd.a, 0.05);
  vec2 g = 1.5 / uGRes;

  // luminance gradient (tone-mapped so it behaves the same in light and dark)
  vec2 grad = vec2(tl(uv + vec2(g.x, 0.0)) - tl(uv - vec2(g.x, 0.0)), tl(uv + vec2(0.0, g.y)) - tl(uv - vec2(0.0, g.y)));
  float gl = length(grad);

  // stroke direction: screen-projected surface tangent, blended towards the
  // isophote direction where the image has contrast, with a smooth flow field
  // fallback on camera-facing surfaces.
  vec2 tn = vec2(-n.y, n.x);
  float tlen = length(tn);
  float fa = sin(uv.x * 7.0 + uv.y * 3.0) * 1.2 + cos(uv.y * 9.0 - uv.x * 2.0);
  vec2 dir = mix(vec2(cos(fa), sin(fa)), tn / max(tlen, 1e-4), smoothstep(0.12, 0.45, tlen));
  vec2 iso = vec2(-grad.y, grad.x);
  if (dot(iso, dir) < 0.0) iso = -iso;
  dir = normalize(mix(dir, iso / max(gl, 1e-5), smoothstep(0.03, 0.25, gl) * 0.65) + vec2(1e-4, 0.0));
  float ja = (h1(seed * 1.7 + 0.3) - 0.5) * 0.45 + bj.x * uBoilRot;
  float ca = cos(ja), sa = sin(ja);
  dir = vec2(dir.x * ca - dir.y * sa, dir.x * sa + dir.y * ca);

  float r1 = h1(seed + 7.0), r2 = h1(seed + 13.0), r3 = h1(seed + 21.0);
  // nearer surfaces get bolder strokes; contrasty areas get finer ones
  float dscale = clamp(2.6 / depth, 0.75, 1.45) * mix(1.15, 0.8, smoothstep(0.02, 0.2, gl));
  float len = mix(uLen.x, uLen.y, r1) * dscale;
  float wid = mix(uWid.x, uWid.y, r2) * dscale;

  vec3 col = tone(raw);
  float alpha = uOpacity;
  float lenA = 1.0, lenB = 1.0;

  if (uLayer == 2) {
    float dL = textureLod(tND, uv - vec2(g.x, 0.0), 0.0).a, dR = textureLod(tND, uv + vec2(g.x, 0.0), 0.0).a;
    float dD = textureLod(tND, uv - vec2(0.0, g.y), 0.0).a, dU = textureLod(tND, uv + vec2(0.0, g.y), 0.0).a;
    vec2 dg = vec2(dR - dL, dU - dD);
    float e = length(dg) / depth;
    float hi = lum(col);
    if (e > 0.09) {
      // silhouette: a dark contour stroke laid along the depth edge
      dir = normalize(vec2(-dg.y, dg.x) + vec2(1e-4, 0.0));
      dir = vec2(dir.x * ca - dir.y * sa * 0.4, dir.x * sa * 0.4 + dir.y * ca);
      col = col * 0.3 + vec3(0.0, 0.004, 0.012);
      len *= 1.7; wid *= 0.6; alpha *= 0.9;
    } else if (hi > 0.5 && gl > 0.015) {
      // impasto highlight
      col = col * 1.22 + 0.035;
      len *= 0.9; wid *= 0.8;
    } else if (gl > 0.09) {
      // crisp accent along a strong value change
      len *= 1.2; wid *= 0.55;
    } else {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
  } else {
    // clip at silhouettes: shorten whichever half would cross a depth edge
    vec2 e = dir * len * 0.5 / uRes;
    float thr = 0.1 * depth + 0.06;
    lenA = abs(textureLod(tND, uv + e, 0.0).a - depth) > thr ? 0.25 : 1.0;
    lenB = abs(textureLod(tND, uv - e, 0.0).a - depth) > thr ? 0.25 : 1.0;
    if (uLayer == 0) col = mix(vec3(lum(col)), col, 0.85) * 0.93;
  }

  // damage: strokes smear outwards around the screen edges and bleed red
  vec2 c = uv * 2.0 - 1.0;
  float sm = uDamage * smoothstep(0.5, 1.15, length(c));
  if (sm > 0.001) {
    dir = normalize(mix(dir, normalize(c * vec2(1.78, 1.0)), min(1.0, sm * 1.5)));
    len *= 1.0 + sm * 4.0;
    col = mix(col, vec3(0.55, 0.03, 0.02), sm * 0.7);
  }

  // per-stroke colour variation: value plus a warm/cool shift
  float v = r3 - 0.5;
  col *= 1.0 + v * (uLayer == 1 ? 0.34 : 0.2);
  col += vec3(v, 0.0, -v) * 0.03 * (h1(seed + 31.0) - 0.5) * 4.0;

  vec2 perp = vec2(-dir.y, dir.x);
  float along = position.x > 0.0 ? lenA : -lenB;
  vec2 p = uv * uRes + dir * (along * len * 0.5) + perp * (position.y * wid * 0.5);
  gl_Position = vec4(p / uRes * 2.0 - 1.0, 0.0, 1.0);
  vUv = position.xy * 0.5 + 0.5;
  vCol = col;
  vVar = floor(h1(seed + 5.0) * 8.0);
  vLight = dot(perp, vec2(-0.53, 0.85));
  vAlpha = alpha;
}
`;

const STROKE_FS = /* glsl */ `
precision highp float;
precision highp sampler2DArray;
uniform sampler2DArray tBrush;
uniform float uRidge;
in vec2 vUv;
flat in vec3 vCol;
flat in float vVar;
flat in float vLight;
flat in float vAlpha;
out vec4 frag;
void main() {
  vec4 b = texture(tBrush, vec3(vUv, vVar));
  float a = b.r * vAlpha;
  if (a < 0.02) discard;
  // paint-ridge lighting: bristle height slope lit from the top-left
  float l = (b.b - 0.5) * 2.0 * vLight;
  vec3 c = vCol * (1.0 + l * uRidge) + max(l, 0.0) * 0.05 * uRidge;
  frag = vec4(c, a);
}
`;

const BLIT_VS = /* glsl */ `
precision highp float;
in vec3 position;
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const BLIT_FS = /* glsl */ `
precision highp float;
uniform sampler2D tColor;
uniform float uWash;
${COMMON}
in vec2 vUv;
out vec4 frag;
void main() { frag = vec4(tone(texture(tColor, vUv).rgb) * uWash, 1.0); }
`;

/** 8 procedural brush footprints: R = alpha (bristle streaks, ragged dry ends), B = height slope across the stroke. */
function makeBrushTexture(): THREE.DataArrayTexture {
  const W = 64, H = 16, D = 8;
  const data = new Uint8Array(W * H * D * 4);
  const rnd = mulberry32(99);
  const height = new Float32Array(W * H);
  const sstep = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let k = 0; k < D; k++) {
    const rowS = new Float32Array(H), rowStart = new Float32Array(H), rowEnd = new Float32Array(H);
    let s = rnd();
    for (let y = 0; y < H; y++) {
      s = s * 0.7 + rnd() * 0.3;
      rowS[y] = 0.6 + 0.4 * s;
      rowStart[y] = 0.02 + rnd() * 0.1;
      rowEnd[y] = 0.72 + rnd() * 0.28;
    }
    const dry = 0.35 + rnd() * 0.5;
    for (let y = 0; y < H; y++) {
      const v = ((y + 0.5) / H) * 2 - 1;
      const edge = 1 - sstep(0.62, 1.0, Math.abs(v));
      let streak = rnd();
      for (let x = 0; x < W; x++) {
        const u = (x + 0.5) / W;
        streak = streak * 0.85 + rnd() * 0.15;
        const body = sstep(rowStart[y], rowStart[y] + 0.08, u) * (1 - sstep(rowEnd[y] - 0.16, rowEnd[y], u));
        const load = rowS[y] * 0.7 + streak * 0.5;
        const thr = u * u * dry;
        const a = body * edge * sstep(thr - 0.05, thr + 0.3, load);
        height[y * W + x] = load * a;
        data[((k * H + y) * W + x) * 4] = Math.round(a * 255);
      }
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const up = height[Math.min(H - 1, y + 1) * W + x], dn = height[Math.max(0, y - 1) * W + x];
      const i = ((k * H + y) * W + x) * 4;
      data[i + 1] = Math.round(height[y * W + x] * 200);
      data[i + 2] = Math.round(Math.max(0, Math.min(1, 0.5 + (up - dn) * 1.6)) * 255);
      data[i + 3] = 255;
    }
  }
  const t = new THREE.DataArrayTexture(data, W, H, D);
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

interface Layer { geo: THREE.InstancedBufferGeometry; mat: THREE.RawShaderMaterial; mesh: THREE.Mesh }

export class Painter {
  preset: PresetName = 'medium';
  density = 1;
  q = 1;
  gLevel = PRESETS.medium.gLevel;
  plain = false;
  boil = true;
  adaptive = true;
  strokeCount = 0;
  exposure = 2.1;

  private rt: THREE.WebGLRenderTarget;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private layers: Layer[] = [];
  private blit: THREE.RawShaderMaterial;
  private gSize = new THREE.Vector2(G_LEVELS[2][0], G_LEVELS[2][1]);
  private clear = new THREE.Color(0x04060a);

  constructor(private renderer: THREE.WebGLRenderer) {
    this.rt = new THREE.WebGLRenderTarget(this.gSize.x, this.gSize.y, {
      count: 2, type: THREE.HalfFloatType, depthBuffer: true, samples: 0,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false,
    });
    this.rt.textures[1].minFilter = this.rt.textures[1].magFilter = THREE.NearestFilter;

    // Stroke anchors: an R2 low-discrepancy sequence, so *any* prefix of the
    // buffer is evenly spread. Adapting the stroke count is then just a change
    // of instanceCount: no buffer rebuilds, no per-frame allocation.
    const data = new Float32Array(MAX_INSTANCES * 4);
    const rnd = mulberry32(7);
    const g = 1.32471795724474602596, a1 = 1 / g, a2 = 1 / (g * g);
    for (let i = 1, k = 0; k < MAX_INSTANCES; i++) {
      const y = (0.5 + a2 * i) % 1;
      if (y >= 0.5625) continue; // keep a 16:9 window so density is isotropic
      data[k * 4] = (0.5 + a1 * i) % 1;
      data[k * 4 + 1] = y / 0.5625;
      data[k * 4 + 2] = rnd();
      data[k * 4 + 3] = rnd();
      k++;
    }
    const quad = new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3);
    const index = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
    const inst = new THREE.InstancedBufferAttribute(data, 4);
    const brush = makeBrushTexture();
    const res = new THREE.Vector2(OUT_W, OUT_H);
    const offsets: [number, number][] = [[0, 0], [0.37, 0.61], [0.71, 0.23]];
    for (let i = 0; i < 3; i++) {
      const geo = new THREE.InstancedBufferGeometry();
      geo.setAttribute('position', quad);
      geo.setAttribute('aData', inst);
      geo.setIndex(index);
      geo.instanceCount = 0;
      const m = new THREE.RawShaderMaterial({
        glslVersion: THREE.GLSL3, vertexShader: STROKE_VS, fragmentShader: STROKE_FS,
        transparent: true, depthTest: false, depthWrite: false,
        uniforms: {
          tColor: { value: this.rt.textures[0] }, tND: { value: this.rt.textures[1] }, tBrush: { value: brush },
          uRes: { value: res }, uGRes: { value: this.gSize }, uOffset: { value: new THREE.Vector2(...offsets[i]) },
          uBoil: { value: 0 }, uJitter: { value: 1 }, uBoilRot: { value: 0.2 },
          uLen: { value: new THREE.Vector2(8, 16) }, uWid: { value: new THREE.Vector2(2, 4) },
          uOpacity: { value: [1, 0.92, 0.95][i] }, uDamage: { value: 0 }, uLayer: { value: i },
          uExposure: { value: this.exposure }, uRidge: { value: [0.25, 0.45, 0.6][i] },
        },
      });
      const mesh = new THREE.Mesh(geo, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = i + 1;
      this.scene.add(mesh);
      this.layers.push({ geo, mat: m, mesh });
    }
    this.blit = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: BLIT_VS, fragmentShader: BLIT_FS, depthTest: false, depthWrite: false,
      uniforms: { tColor: { value: this.rt.textures[0] }, uWash: { value: 0.85 }, uExposure: { value: this.exposure } },
    });
    const bq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blit);
    bq.frustumCulled = false;
    bq.renderOrder = 0;
    this.scene.add(bq);
    this.applyCounts();
  }

  get gMax(): number { return PRESETS[this.preset].gLevel; }
  get gBufferSize(): [number, number] { return G_LEVELS[this.gLevel]; }

  setPreset(p: PresetName) {
    this.preset = p;
    this.q = 1;
    this.setGLevel(PRESETS[p].gLevel);
    this.applyCounts();
  }
  setDensity(d: number) { this.density = Math.max(0.05, Math.min(1, d)); this.applyCounts(); }

  private setGLevel(l: number) {
    this.gLevel = l;
    const [w, h] = G_LEVELS[l];
    if (this.gSize.x !== w) { this.gSize.set(w, h); this.rt.setSize(w, h); }
  }

  /** Feed a measured fps (call ~2x per second). */
  adapt(fps: number) {
    if (!this.adaptive) return;
    const n = adaptStep({ q: this.q, gLevel: this.gLevel }, fps, this.gMax);
    if (n.gLevel !== this.gLevel) this.setGLevel(n.gLevel);
    if (n.q !== this.q) { this.q = n.q; this.applyCounts(); }
  }

  /** Split the total into layers and size strokes from the overdraw budget. */
  applyCounts() {
    const total = strokeTotal(this.preset, this.density, this.q);
    const under = Math.round(total * SHARE_UNDER), hl = Math.round(total * SHARE_HL);
    const detail = Math.min(MAX_INSTANCES, total - under - hl);
    const px = OUT_W * OUT_H;
    // coverage budgets (average layers of paint per pixel)
    const sU = Math.sqrt((2.6 * px) / under / (1.8 * 0.72));
    const covD = 2.6 + 1.6 * Math.min(1, Math.max(0, (detail - 180_000) / 600_000));
    const sD = Math.sqrt((covD * px) / detail / (2.3 * 0.56));
    const [u, d, h] = this.layers;
    u.geo.instanceCount = under; d.geo.instanceCount = detail; h.geo.instanceCount = hl;
    u.mat.uniforms.uLen.value.set(1.3 * sU, 2.3 * sU); u.mat.uniforms.uWid.value.set(0.55 * sU, 0.9 * sU);
    d.mat.uniforms.uLen.value.set(1.6 * sD, 3.0 * sD); d.mat.uniforms.uWid.value.set(0.42 * sD, 0.7 * sD);
    const sH = Math.max(sD, 3.2);
    h.mat.uniforms.uLen.value.set(1.3 * sH, 2.4 * sH); h.mat.uniforms.uWid.value.set(0.4 * sH, 0.6 * sH);
    u.mat.uniforms.uJitter.value = sU * 0.5; d.mat.uniforms.uJitter.value = sD * 0.3; h.mat.uniforms.uJitter.value = sH * 0.25;
    this.strokeCount = total;
  }

  render(scene: THREE.Scene, camera: THREE.Camera, time: number, damage: number) {
    const r = this.renderer;
    r.setRenderTarget(this.rt);
    r.setClearColor(this.clear, 1);
    r.clear();
    r.render(scene, camera);
    r.setRenderTarget(null);
    const boil = this.boil ? Math.floor(time * 12) : 0; // re-jitter at 12 fps: hand-made "boil", otherwise stable seeds
    for (let i = 0; i < 3; i++) {
      const l = this.layers[i];
      l.mesh.visible = !this.plain;
      const un = l.mat.uniforms;
      un.uBoil.value = boil;
      un.uDamage.value = damage;
      un.uExposure.value = this.exposure;
    }
    this.blit.uniforms.uWash.value = this.plain ? 1 : 0.85;
    this.blit.uniforms.uExposure.value = this.exposure;
    r.render(this.scene, this.cam);
  }
}
