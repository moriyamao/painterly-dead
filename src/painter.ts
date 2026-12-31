import * as THREE from 'three';
import { quality, tiers } from './quality';
import { mulberry32 } from './materials';
import { painted, paintOn, setPainted } from './paint';

/**
 * Painterly renderer, tuned for integrated GPUs (Intel Iris Xe first).
 *
 *  1. The 3D scene is rendered into a small MRT G-buffer: lit colour +
 *     view-space normal.xy, enemy mask and bounded perspective depth.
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
export const G_LEVELS: [number, number][] = [[320, 180], [400, 225], [480, 270], [640, 360], [960, 540], [1280, 720]];
export const PRESETS: Record<PresetName, { max: number; gLevel: number; label: string }> = {
  low: { max: 80_000, gLevel: 2, label: 'Low' },
  medium: { max: 250_000, gLevel: 2, label: 'Medium' },
  high: { max: 600_000, gLevel: 3, label: 'High' },
  ultra: { max: 1_100_000, gLevel: 4, label: 'Ultra' },
};
/**
 * As far down as a slow computer may take each setting: strokes, G-buffer and output size. A setting never ends up looking
 * worse than about the one below it, so whoever asks for more paint always gets it.
 */
export const FLOORS: Record<PresetName, { strokes: number; gLevel: number; scale: number }> = {
  low: { strokes: MIN_STROKES, gLevel: 1, scale: 0.7 },
  medium: { strokes: 140_000, gLevel: 2, scale: 0.8 },
  high: { strokes: 250_000, gLevel: 2, scale: 0.8 },
  ultra: { strokes: 500_000, gLevel: 3, scale: 0.9 },
};
/** The Painted look draws the picture once, sharp, with a line round things: the best size of it for each setting, how far it may fall, and how many strokes look for an edge. */
export const PAINTED: Record<PresetName, { gLevel: number; floor: number; lines: number }> = {
  low: { gLevel: 3, floor: 2, lines: 45_000 }, medium: { gLevel: 4, floor: 3, lines: 70_000 }, high: { gLevel: 5, floor: 4, lines: 110_000 }, ultra: { gLevel: 5, floor: 4, lines: 140_000 },
};
const SHARE_UNDER = 0.15, SHARE_HL = 0.13;
const MAX_INSTANCES = Math.ceil(PRESETS.ultra.max * (1 - SHARE_UNDER - SHARE_HL)) + 16;

export interface AdaptState { q: number; gLevel: number }

/**
 * Pure adaptation rule (unit-tested). Target band is 50-60 fps.
 * Falling behind: cut strokes first, and only when strokes are at the floor
 * shrink the G-buffer. Recovering: restore the G-buffer first, then strokes.
 * Below 30 fps the cut is drastic so we never sit there by choice.
 */
export function adaptStep(s: AdaptState, fps: number, gMax: number, floor: AdaptState = { q: 0, gLevel: 0 }): AdaptState {
  let { q, gLevel } = s;
  if (fps < 50) {
    if (q > floor.q) q = Math.max(floor.q, q - (fps < 30 ? 0.4 : 0.12));
    else if (gLevel > floor.gLevel) gLevel--;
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
uniform float uOpacity, uDamage, uContrast, uLines;
${COMMON}
out vec2 vUv;
flat out vec3 vCol;
flat out float vVar;
flat out float vLight;
flat out float vAlpha;

float unpackDepth(float a) { return max(0.05, 4.0 * a / max(1.0 - a, 0.0001)); }
float tl(vec2 uv) { float l = lum(textureLod(tColor, uv, 0.0).rgb) * uExposure; return l / (1.0 + l); }

void main() {
  vec2 seed = aData.zw;
  // Each uniform seed supplies three random bytes. Use lower bits for angle,
  // value, warmth and footprint without re-hashing every corner of the quad.
  vec2 variation = fract(seed * 256.0);
  vec2 finish = fract(seed * 65536.0);
  vec2 bj = fract(seed * 97.0 + seed.yx * uBoil) - 0.5;
  // Screen-fixed anchors keep the grain stable through turns. Boil only
  // perturbs the footprint, never which surface supplies the sample.
  vec2 uv = fract(aData.xy + uOffset);

  vec3 raw = textureLod(tColor, uv, 0.0).rgb;
  vec4 nd = textureLod(tND, uv, 0.0);
  vec3 n = nd.xyz * 2.0 - 1.0;
  float depth = unpackDepth(nd.a);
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
  float ja = (variation.x - 0.5) * 0.45 + bj.x * uBoilRot;
  // |ja| < 0.243 radians. These polynomials stay within 0.00015.
  float ca = 1.0 - 0.5 * ja * ja, sa = ja * (1.0 - ja * ja / 6.0);
  dir = vec2(dir.x * ca - dir.y * sa, dir.x * sa + dir.y * ca);

  // nearer surfaces get bolder strokes; contrasty areas get finer ones
  float dscale = clamp(2.6 / depth, 0.75, 1.45) * mix(1.15, 0.8, smoothstep(0.02, 0.2, gl));
  float len = mix(uLen.x, uLen.y, seed.x) * dscale;
  float wid = mix(uWid.x, uWid.y, seed.y) * dscale;

  vec3 col = tone(raw);
  float alpha = uOpacity;
  float along = position.x;

  if (uLayer == 2) {
    float dL = textureLod(tND, uv - vec2(g.x, 0.0), 0.0).a, dR = textureLod(tND, uv + vec2(g.x, 0.0), 0.0).a;
    float dD = textureLod(tND, uv - vec2(0.0, g.y), 0.0).a, dU = textureLod(tND, uv + vec2(0.0, g.y), 0.0).a;
    vec4 near = vec4(unpackDepth(dL), unpackDepth(dR), unpackDepth(dD), unpackDepth(dU));
    vec2 dg = vec2(near.y - near.x, near.w - near.z);
    float e = length(dg) / depth;
    // One over the depth runs straight across anything flat, however steeply it is seen, and only breaks at an edge.
    // Without this the far ground is covered in outlines. The samples sit up to a texel off, hence the margin.
    vec4 inv = depth / near;
    float edge = length(vec2(inv.x + inv.y, inv.z + inv.w) - 2.0);
    float hi = lum(col);
    if (e > 0.09 && edge > 0.42 * min(e, 1.0)) {
      // silhouette: a dark contour stroke laid along the depth edge
      dir = normalize(vec2(-dg.y, dg.x) + vec2(1e-4, 0.0));
      dir = vec2(dir.x * ca - dir.y * sa * 0.4, dir.x * sa * 0.4 + dir.y * ca);
      col = col * 0.3 + vec3(0.0, 0.004, 0.012);
      if (nd.b > 0.5) {
        col = mix(vec3(0.21, 0.05, 0.035), vec3(1., 0.85, 0.49), uContrast);
        wid *= 1.1 + uContrast * 0.6;
      } else wid *= 0.6;
      len *= 1.7; alpha *= 0.9;
      // Far off the haze takes the line too, or everything out there is a wire frame.
      if (nd.b <= 0.5) alpha *= 1.0 - 0.8 * smoothstep(12.0, 45.0, depth);
    } else if (uLines > 0.5) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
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
    // Each vertex only needs the depth at its own end of the stroke.
    vec2 e = dir * (along * len * 0.5) / uRes;
    float thr = 0.1 * depth + 0.06;
    float delta = abs(unpackDepth(textureLod(tND, uv + e, 0.0).a) - depth);
    along *= 1.0 - 0.75 * smoothstep(thr * 0.75, thr * 1.25, delta);
    if (nd.b > 0.5) col += vec3(0.09, 0.025, 0.015) * (0.45 + 1.55 * uContrast);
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
  float v = variation.y - 0.5;
  col *= 1.0 + v * (uLayer == 1 ? 0.34 : 0.2);
  col += vec3(v, 0.0, -v) * 0.12 * (finish.x - 0.5);

  vec2 perp = vec2(-dir.y, dir.x);
  vec2 p = uv * uRes + bj * uJitter + dir * (along * len * 0.5) + perp * (position.y * wid * 0.5);
  gl_Position = vec4(p / uRes * 2.0 - 1.0, 0.0, 1.0);
  vUv = position.xy * 0.5 + 0.5;
  vCol = col;
  vVar = floor(finish.y * 8.0);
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
uniform float uWash, uDamage;
${COMMON}
in vec2 vUv;
out vec4 frag;
void main() {
  vec3 c = tone(texture(tColor, vUv).rgb) * uWash;
  // Without strokes to smear, a hit bleeds in from the sides here.
  frag = vec4(mix(c, vec3(0.55, 0.03, 0.02), uDamage * smoothstep(0.5, 1.15, length(vUv * 2.0 - 1.0)) * 0.7), 1.0);
}
`;

/** The bright parts alone, small, then blurred across and down. The painted picture is not blurred: the glow is laid over it. */
const BRIGHT_FS = /* glsl */ `
precision highp float;
uniform sampler2D tColor; uniform vec2 uStep; uniform float uFirst;
in vec2 vUv; out vec4 frag;
vec3 at(vec2 uv) { vec3 c = min(texture(tColor, uv).rgb, vec3(6.)); return uFirst > .5 ? c * smoothstep(.62, 1.7, max(c.r, max(c.g, c.b))) : c; }
void main() {
  vec3 c = at(vUv) * .204;
  c += (at(vUv + uStep * 1.407) + at(vUv - uStep * 1.407)) * .304;
  c += (at(vUv + uStep * 3.294) + at(vUv - uStep * 3.294)) * .094;
  frag = vec4(c, 1.);
}
`;
const GLOW_FS = /* glsl */ `
precision highp float;
uniform sampler2D tColor; uniform float uGlow;
in vec2 vUv; out vec4 frag;
void main() { vec3 c = texture(tColor, vUv).rgb * uGlow; frag = vec4(c / (1. + c), 1.); }
`;

/** 8 procedural brush footprints: R = alpha (bristle streaks, ragged dry ends), B = height slope across the stroke. */
function makeBrushTexture(W: number): THREE.DataArrayTexture {
  const H = W / 4, D = 8;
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
  highContrast = false;
  scale = 1;
  private ceiling = 1;
  private headroom = 0;
  /** Slow seconds in a row. One alone is a door, a new place or another window, not a slow computer. */
  private behind = 0;
  private shadowSize = -1;
  private lastScene?: THREE.Scene;
  /** The textures are still being painted. Slow frames meanwhile say nothing about the computer. */
  painting = false;
  private brushes = new Map<number, THREE.DataArrayTexture>();
  profile = false;
  timings = { scene: -1, paint: -1 };
  private timer?: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number };
  private pending?: [WebGLQuery, WebGLQuery];

  private rt: THREE.WebGLRenderTarget;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private layers: Layer[] = [];
  private blit: THREE.RawShaderMaterial;
  private soft: THREE.WebGLRenderTarget[]; private bright: THREE.RawShaderMaterial; private halo: THREE.RawShaderMaterial; private haloMesh: THREE.Mesh; private blurScene = new THREE.Scene();
  private gSize = new THREE.Vector2(G_LEVELS[2][0], G_LEVELS[2][1]);
  private clear = new THREE.Color(0x04060a);

  constructor(private renderer: THREE.WebGLRenderer) {
    renderer.info.autoReset = false;
    const gl = renderer.getContext();
    this.timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    renderer.domElement.addEventListener('webglcontextlost', () => {
      // Detach Three's old-context disposal listeners before restoration creates
      // a fresh cache. The CPU buffers stay available for the next draw.
      this.rt.dispose(); this.soft.forEach((t) => t.dispose()); this.bright.dispose();
      for (const brush of this.brushes.values()) brush.dispose();
      for (const child of this.scene.children) if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        child.material.dispose();
      }
      this.shadowSize = -1;
      this.pending = undefined;
      this.timer = undefined;
      this.timings.scene = this.timings.paint = -1;
    });
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    });
    // Bounded depth and mask fit RGBA8 when float attachments are unavailable.
    const hdr = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    this.rt = new THREE.WebGLRenderTarget(this.gSize.x, this.gSize.y, {
      count: 2, type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: true, samples: 0,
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
    const brush = makeBrushTexture(quality.brush);
    this.brushes.set(quality.brush, brush);
    const res = new THREE.Vector2(OUT_W, OUT_H);
    const offsets: [number, number][] = [[0, 0], [0.37, 0.61], [0.71, 0.23]];
    for (let i = 0; i < 3; i++) {
      const geo = new THREE.InstancedBufferGeometry();
      geo.setAttribute('position', quad);
      geo.setAttribute('aData', inst);
      geo.setIndex(index);
      geo.instanceCount = 0;
      const m = new THREE.RawShaderMaterial({
        defines: { uLayer: i },
        glslVersion: THREE.GLSL3, vertexShader: STROKE_VS, fragmentShader: STROKE_FS,
        transparent: true, depthTest: false, depthWrite: false,
        uniforms: {
          tColor: { value: this.rt.textures[0] }, tND: { value: this.rt.textures[1] }, tBrush: { value: brush },
          uRes: { value: res }, uGRes: { value: this.gSize }, uOffset: { value: new THREE.Vector2(...offsets[i]) },
          uBoil: { value: 0 }, uJitter: { value: 1 }, uBoilRot: { value: 0.035 }, uContrast: { value: 0 }, uLines: { value: 0 },
          uLen: { value: new THREE.Vector2(8, 16) }, uWid: { value: new THREE.Vector2(2, 4) },
          uOpacity: { value: [1, 0.92, 0.95][i] }, uDamage: { value: 0 },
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
      uniforms: { tColor: { value: this.rt.textures[0] }, uWash: { value: 0.85 }, uDamage: { value: 0 }, uExposure: { value: this.exposure } },
    });
    const bq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blit);
    bq.frustumCulled = false;
    bq.renderOrder = 0;
    this.scene.add(bq);
    this.soft = [0, 1].map(() => new THREE.WebGLRenderTarget(160, 90, { type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }));
    const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, more: THREE.ShaderMaterialParameters = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: BLIT_VS, fragmentShader, depthTest: false, depthWrite: false, uniforms, ...more });
    this.bright = pass(BRIGHT_FS, { tColor: { value: null }, uStep: { value: new THREE.Vector2() }, uFirst: { value: 1 } });
    this.halo = pass(GLOW_FS, { tColor: { value: this.soft[0].texture }, uGlow: { value: 0 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneFactor });
    const blur = new THREE.Mesh(bq.geometry, this.bright); blur.frustumCulled = false; this.blurScene.add(blur);
    this.haloMesh = new THREE.Mesh(bq.geometry, this.halo); this.haloMesh.frustumCulled = false; this.haloMesh.renderOrder = 9; this.scene.add(this.haloMesh);
    this.applyCounts();
  }
  /** Four small passes: two narrow, two wide. */
  private bloom(r: THREE.WebGLRenderer) {
    const u = this.bright.uniforms, [a, b] = this.soft; let from = this.rt.textures[0];
    [[1, 0, b], [0, 1, a], [2.3, 0, b], [0, 2.3, a]].forEach(([x, y, to], i) => {
      u.tColor.value = from; u.uFirst.value = i ? 0 : 1; u.uStep.value.set((x as number) / 160, (y as number) / 90); r.setRenderTarget(to as THREE.WebGLRenderTarget); r.render(this.blurScene, this.cam); from = (to as THREE.WebGLRenderTarget).texture;
    });
  }

  /** Strokes in the textures instead of over the picture. */
  get painted(): boolean { return painted.value > 0; }
  set painted(on: boolean) {
    if (on === this.painted) return;
    setPainted(on);
    this.behind = this.headroom = 0; this.setGLevel(this.gMax); this.applyCounts();
  }
  get gMax(): number { return this.painted ? PAINTED[this.preset].gLevel : PRESETS[this.preset].gLevel; }
  get gBufferSize(): [number, number] { return G_LEVELS[this.gLevel]; }

  setPreset(p: PresetName) {
    if (!PRESET_ORDER.includes(p)) return;
    this.preset = p;
    Object.assign(quality, tiers[p]);
    if (!this.brushes.has(quality.brush)) this.brushes.set(quality.brush, makeBrushTexture(quality.brush));
    for (const l of this.layers) l.mat.uniforms.tBrush.value = this.brushes.get(quality.brush);
    this.behind = 0; this.setScale(this.ceiling);
    this.q = 1;
    this.setGLevel(this.gMax);
    this.applyCounts();
  }
  setDensity(d: number) { this.density = Math.max(0.05, Math.min(1, d)); this.applyCounts(); }

  private setGLevel(l: number) {
    this.gLevel = l;
    const [w, h] = G_LEVELS[l];
    if (this.gSize.x !== w) { this.gSize.set(w, h); this.rt.setSize(w, h); }
  }

  setScale(scale: number) {
    this.ceiling = Number.isFinite(scale) ? Math.min(1, Math.max(0.6, scale)) : 1;
    this.headroom = 0;
    this.resize(this.ceiling);
  }

  private resize(scale: number) {
    this.scale = scale;
    const ratio = Math.min(window.devicePixelRatio || 1, quality.dpr) * scale;
    if (this.renderer.getPixelRatio() !== ratio) this.renderer.setPixelRatio(ratio);
  }

  /** Feed one second of measured frames. Recover only after three healthy windows. */
  adapt(fps: number) {
    if (!this.adaptive || this.painting || !Number.isFinite(fps) || fps <= 0) return;
    this.headroom = fps >= 58 ? this.headroom + 1 : 0; this.behind = fps < 50 ? this.behind + 1 : 0;
    if (this.behind === 1) return;
    const floor = FLOORS[this.preset];
    // Without live paint there are no strokes to save and nothing to gain from a smaller canvas: only the picture itself counts.
    if (this.plain || this.painted) {
      if (this.behind ? this.gLevel > (this.painted ? PAINTED[this.preset].floor : floor.gLevel) : this.headroom >= 3 && this.gLevel < this.gMax) { this.setGLevel(this.gLevel + (this.behind ? -1 : 1)); this.headroom = 0; }
      return;
    }
    if (this.behind) this.resize(Math.max(Math.min(this.ceiling, floor.scale), Math.round((this.scale - 0.1) * 100) / 100));
    else if (this.scale < this.ceiling && this.headroom >= 3) {
      this.resize(Math.min(this.ceiling, Math.round((this.scale + 0.1) * 100) / 100));
      this.headroom = 0;
      return;
    }
    // With dense layers the GPU can hover at 50-57 fps for minutes. That plays well, so the paint stays as it was asked for,
    // and what was taken away only comes back after sustained headroom.
    if ((this.preset === 'high' || this.preset === 'ultra') && fps >= 50) {
      if (this.headroom < 4) return;
      this.headroom = 0;
    }
    // Restore the output size before adding strokes to avoid concurrent
    // jumps in fragment and vertex costs on the same recovery window.
    if (fps > 56 && this.scale < this.ceiling) return;
    const most = strokeTotal(this.preset, this.density, 1), q = most > floor.strokes ? (floor.strokes - MIN_STROKES) / (most - MIN_STROKES) : 1;
    const n = adaptStep({ q: this.q, gLevel: this.gLevel }, fps, this.gMax, { q: Math.min(this.q, q), gLevel: floor.gLevel });
    if (this.preset === 'ultra' && n.q > this.q) n.q = Math.min(1, this.q + 0.12);
    if (n.gLevel !== this.gLevel) this.setGLevel(n.gLevel);
    if (n.q !== this.q) { this.q = n.q; this.applyCounts(); }
  }

  /** Split the total into layers and size strokes from the overdraw budget. */
  applyCounts() {
    const total = strokeTotal(this.preset, this.density, this.q);
    const under = this.preset === 'low' ? 0 : Math.round(total * SHARE_UNDER), hl = Math.round(total * SHARE_HL);
    const detail = Math.min(MAX_INSTANCES, total - under - hl);
    const px = OUT_W * OUT_H;
    // coverage budgets (average layers of paint per pixel)
    const sU = Math.sqrt((2.6 * px) / Math.max(1, under) / (1.8 * 0.72));
    const covD = 2.6 + 1.6 * Math.min(1, Math.max(0, (detail - 180_000) / 600_000));
    const sFine = Math.sqrt((covD * px) / detail / (2.3 * 0.56)), sD = Math.max(sFine, 2.4); // any finer and it no longer looks painted
    const [u, d, h] = this.layers;
    u.geo.instanceCount = under; d.geo.instanceCount = detail; h.geo.instanceCount = hl;
    u.mat.uniforms.uLen.value.set(1.3 * sU, 2.3 * sU); u.mat.uniforms.uWid.value.set(0.55 * sU, 0.9 * sU);
    d.mat.uniforms.uLen.value.set(1.6 * sD, 3.0 * sD); d.mat.uniforms.uWid.value.set(0.42 * sD, 0.7 * sD);
    const sH = Math.max(sD, 3.2);
    h.mat.uniforms.uLen.value.set(1.3 * sH, 2.4 * sH); h.mat.uniforms.uWid.value.set(0.4 * sH, 0.6 * sH);
    u.mat.uniforms.uJitter.value = sU * 0.08; d.mat.uniforms.uJitter.value = sD * 0.06; h.mat.uniforms.uJitter.value = sH * 0.04;
    this.strokeCount = total;
    if (!this.painted) return;
    h.geo.instanceCount = this.strokeCount = PAINTED[this.preset].lines;
    h.mat.uniforms.uLen.value.set(7, 13); h.mat.uniforms.uWid.value.set(2.2, 3.4); h.mat.uniforms.uJitter.value = 0.15;
  }

  // Sample whole render passes asynchronously. Never stall on a GPU readback.
  private beginSample(gl: WebGL2RenderingContext) {
    const ext = this.timer;
    if (!this.profile || !ext) return false;
    if (this.pending) {
      const [world, paint] = this.pending;
      const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
      if (!disjoint && !gl.getQueryParameter(paint, gl.QUERY_RESULT_AVAILABLE)) return false;
      this.timings.scene = disjoint ? -1 : gl.getQueryParameter(world, gl.QUERY_RESULT) / 1e6;
      this.timings.paint = disjoint ? -1 : gl.getQueryParameter(paint, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(world);
      gl.deleteQuery(paint);
      this.pending = undefined;
    }
    const world = gl.createQuery(), paint = gl.createQuery();
    if (!world || !paint) {
      gl.deleteQuery(world);
      gl.deleteQuery(paint);
      return false;
    }
    this.pending = [world, paint];
    gl.beginQuery(ext.TIME_ELAPSED_EXT, world);
    return true;
  }

  /** `gain`: how much more light is let in, for glass that gathers it. The curve in `tone` keeps what is bright already from burning out. */
  render(scene: THREE.Scene, camera: THREE.Camera, time: number, damage: number, gain = 1) {
    const r = this.renderer;
    if (r.getContext().isContextLost()) return;
    r.info.reset();
    this.painting = paintOn(16);
    if (camera instanceof THREE.PerspectiveCamera && camera.far !== (scene.userData.far || quality.far)) {
      camera.far = scene.userData.far || quality.far;
      camera.updateProjectionMatrix();
    }
    // The moon's map is drawn from the street. A run continued upstairs draws it on the way down.
    // The street and the city each have their own, drawn on arrival.
    const ground = scene.userData.moonOver ?? 0;
    if (this.shadowSize !== quality.shadow || this.lastScene !== scene || (ground && scene.userData.moonDrawn !== ground)) {
      scene.userData.moonDrawn = ground;
      this.lastScene = scene;
      this.shadowSize = quality.shadow;
      r.shadowMap.enabled = this.shadowSize > 0;
      r.shadowMap.needsUpdate = r.shadowMap.enabled;
      for (const moon of scene.children) if (moon instanceof THREE.DirectionalLight) {
        moon.castShadow = r.shadowMap.enabled;
        moon.shadow.map?.dispose();
        moon.shadow.map = null;
        if (this.shadowSize) moon.shadow.mapSize.setScalar(this.shadowSize);
      }
    }
    const gl = r.getContext() as WebGL2RenderingContext;
    const sample = this.beginSample(gl);
    r.setRenderTarget(this.rt);
    r.setClearColor(this.clear, 1);
    r.render(scene, camera);
    if (sample) {
      gl.endQuery(this.timer!.TIME_ELAPSED_EXT);
      gl.beginQuery(this.timer!.TIME_ELAPSED_EXT, this.pending![1]);
    }
    const glow = this.plain || this.preset === 'low' ? 0 : scene.userData.glow || 0;
    this.haloMesh.visible = glow > 0; this.halo.uniforms.uGlow.value = glow; if (glow > 0) this.bloom(r);
    r.setRenderTarget(null);
    const boil = this.boil ? Math.floor(time * 12) % 4096 : 0; // keep jitter precision during long runs
    for (let i = 0; i < 3; i++) {
      const l = this.layers[i];
      l.mesh.visible = !this.plain && (i === 2 || !this.painted) && l.geo.instanceCount > 0;
      const un = l.mat.uniforms;
      un.uLines.value = this.painted ? 1 : 0;
      un.uBoil.value = boil;
      un.uContrast.value = this.highContrast ? 1 : 0;
      un.uDamage.value = damage;
      un.uExposure.value = this.exposure * gain;
    }
    this.blit.uniforms.uWash.value = this.plain || this.painted || this.preset === 'low' ? 1 : 0.85;
    this.blit.uniforms.uDamage.value = this.painted ? damage : 0;
    this.blit.uniforms.uExposure.value = this.exposure * gain;
    r.render(this.scene, this.cam);
    if (sample) gl.endQuery(this.timer!.TIME_ELAPSED_EXT);
  }
}
