import * as THREE from 'three';
import { mulberry32 } from './materials';

/**
 * The Painted look: brush strokes laid into the textures themselves, once, instead of over the picture in every frame.
 * They belong to the walls, so they stay where they are when the player turns, and they are as broad as they should be
 * whatever the paint quality is. Every sheet keeps both of its pictures, and changing the look swaps them.
 */
export interface Brush {
  /** Broad, middle and fine: how many strokes, how long, how wide, and how much of an edge there has to be. In pixels of the painted sheet. */
  passes: [number, number, number, number][];
  /** How far one stroke is from the next in value, and from warm to cool. */
  value: number; warm: number;
  /** Which way the strokes lie where the picture does not say: across, along the boards (down the sheet), or drifting. */
  lie: 'flow' | 'down' | 'across';
  /** How much of an edge turns the brush along it. Under that, stains and blotches are painted straight over. */
  follow: number;
  /** A stroke stops where the picture under it changes by more than this. Boards, tiles and windows keep their edges. */
  stop: number;
  /** Size of the painted sheet, as a multiple of the drawn one. */
  scale: number;
  /** For a sheet with a top and a bottom, like the sky: how far down there is anything to see. */
  down?: number;
}
const WALL: Brush = { passes: [[260, 210, 40, 0], [300, 130, 22, 8], [500, 46, 7, 34]], value: 0.27, warm: 24, lie: 'flow', follow: 44, stop: 90, scale: 2 };
export const BRUSHES = {
  wall: WALL,
  /** Underfoot. Quiet, and inside the lines: the boards and the tiles have to be read before the paint is. */
  boards: { passes: [[420, 190, 17, 0], [420, 90, 9, 12], [700, 44, 4, 34]], value: 0.17, warm: 12, lie: 'down', follow: 14, stop: 24, scale: 2 },
  tiles: { passes: [[460, 78, 26, 0], [420, 44, 13, 12], [900, 30, 5, 30]], value: 0.16, warm: 12, lie: 'flow', follow: 14, stop: 22, scale: 2 },
  cloth: { passes: [[620, 60, 20, 0], [900, 34, 10, 14], [900, 20, 5, 34]], value: 0.24, warm: 16, lie: 'flow', follow: 14, stop: 34, scale: 2 },
  grass: { passes: [[420, 90, 24, 0], [900, 52, 10, 10], [1200, 30, 5, 20]], value: 0.4, warm: 24, lie: 'down', follow: 60, stop: 90, scale: 2 },
  /** Fronts of buildings. The sheet covers many metres, so the strokes are small on it. */
  front: { passes: [[4200, 46, 13, 0], [3800, 26, 7, 12], [4200, 15, 3.4, 30]], value: 0.36, warm: 22, lie: 'flow', follow: 14, stop: 26, scale: 1 },
  sky: { passes: [[970, 120, 24, 0], [1480, 70, 12, 5], [1480, 34, 6, 12]], value: 0.2, warm: 8, lie: 'across', follow: 14, stop: 30, scale: 2, down: 0.57 },
} satisfies Record<string, Brush>;
export type BrushName = keyof typeof BRUSHES;

/** Paint sheets, whose sides are powers of two, again with one set of strokes: a wall and the light in its windows must stay in step. It stops to breathe after every few strokes. */
function* repaint(sheets: HTMLCanvasElement[], seed: number, brush: Brush): Generator<void, HTMLCanvasElement[]> {
  const W = sheets[0].width, H = sheets[0].height, k = brush.scale, SW = W * k, SH = H * k, r = mulberry32(seed + 900), wrapY = !brush.down;
  const src = sheets.map((c) => c.getContext('2d')!.getImageData(0, 0, W, H).data);
  const out = sheets.map((c) => { const o = document.createElement('canvas'); o.width = SW; o.height = SH; const x = o.getContext('2d', { willReadFrequently: true })!; x.drawImage(c, 0, 0, SW, SH); return { ctx: x, img: x.getImageData(0, 0, SW, SH) }; });
  const value = new Float32Array(W * H);
  for (const px of src) for (let i = 0; i < value.length; i++) value[i] += px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11;
  const at = (x: number, y: number) => {
    const ix = ((Math.floor(x / k) % W) + W) % W, iy = wrapY ? ((Math.floor(y / k) % H) + H) % H : Math.max(0, Math.min(H - 1, Math.floor(y / k)));
    return iy * W + ix;
  };
  const L = (x: number, y: number) => value[at(x, y)];
  const shade = new Float32Array(24), from = new Float32Array(24), to = new Float32Array(24), load = new Float32Array(24);
  for (const [n, long, wide, need] of brush.passes) for (let i = 0; i < n; i++) {
    if (i % 16 === 15) yield;
    const x = r() * SW, y = r() * SH * (brush.down ?? 1), e = Math.max(k, wide * 0.6), gx = L(x + e, y) - L(x - e, y), gy = L(x, y + e) - L(x, y - e), edge = Math.hypot(gx, gy);
    const turn = r() - 0.5, sl = 0.6 + r() * 0.7, sw = 0.7 + r() * 0.6, bow = r() - 0.5, tint = r() - 0.5, heat = (r() - 0.5) * brush.warm;
    if (edge < need) continue;
    // A sine of a whole turn over the sheet, so that the lie of the strokes meets itself at the seams.
    const drift = Math.sin(x / SW * 6.2832) * 0.7 + Math.cos(y / SH * 6.2832) * 0.6 + 0.5;
    const lie = brush.lie === 'down' ? Math.PI / 2 : brush.lie === 'across' ? 0 : drift;
    const a = edge > brush.follow ? Math.atan2(gx, -gy) + turn * 0.3 : lie + turn * (brush.lie === 'flow' ? 0.75 : 0.16), ca = Math.cos(a), sa = Math.sin(a);
    let w = wide * sw; const l = long * sl, here = L(x, y), step = Math.max(1.5, w * 0.3);
    // How far each way before the picture changes, and whether the brush has to be turned on its side.
    let back = 0, on = 0;
    while (back < l / 2 && Math.abs(L(x - ca * (back + step), y - sa * (back + step)) - here) < brush.stop) back += step;
    while (on < l / 2 && Math.abs(L(x + ca * (on + step), y + sa * (on + step)) - here) < brush.stop) on += step;
    let side = 0; while (side < w / 2 && Math.abs(L(x - sa * side, y + ca * side) - here) < brush.stop && Math.abs(L(x + sa * side, y - ca * side) - here) < brush.stop) side += 1;
    w = Math.min(w, side * 2);
    if (w < 2 || back + on < w * 0.8) continue;
    const s0 = -back, s1 = on, bend = back + on < l * 0.8 ? 0 : bow * l * 0.34, j = at(x, y) * 4, hairs = Math.max(3, Math.min(24, Math.round(w / 2.4)));
    for (let b = 0; b < hairs; b++) {
      // One edge of the stroke catches the light and the other is in its own shade: that is what makes it thick.
      const ridge = b === 0 ? 1 + brush.value * 0.45 : b === hairs - 1 ? 1 - brush.value * 0.55 : 1 + (r() - 0.5) * brush.value * 0.55, round = Math.min((s1 - s0) * 0.3, Math.abs(b / (hairs - 1) - 0.5) * w * 0.6);
      shade[b] = (1 + tint * brush.value * 1.4) * ridge; from[b] = s0 + round + r() * (s1 - s0) * 0.07; to[b] = s1 - round - r() * r() * (s1 - s0) * 0.42; load[b] = 0.78 + r() * 0.22;
    }
    // Written straight into the pixels: a canvas would take twenty times as long over it.
    const mid = (s0 + s1) / 2, half = Math.max(1, (s1 - s0) / 2);
    for (let m = 0; m < out.length; m++) {
      const px = src[m], full = px[j] + px[j + 1] + px[j + 2]; if (full < 20) continue;   // black on black
      const h = heat * Math.min(1, full / 160), R = px[j], G = px[j + 1], B = px[j + 2], to8 = out[m].img.data;
      for (let o = -w / 2; o <= w / 2; o += 0.75) {
        const b = Math.min(hairs - 1, Math.floor((o / w + 0.5) * hairs)), q = shade[b], cr = R * q + h, cg = G * q, cb = B * q - h, soft = load[b] * Math.min(1, w / 2 - Math.abs(o) + 0.35);
        for (let t = from[b]; t <= to[b]; t += 0.75) {
          const u = (t - mid) / half, v = o + bend * (1 - u * u), X = Math.floor(x + ca * t - sa * v) & (SW - 1); let Y = Math.floor(y + sa * t + ca * v);
          if (wrapY) Y &= SH - 1; else if (Y < 0 || Y >= SH) continue;
          const d = (Y * SW + X) * 4, k1 = soft * Math.min(1, (to[b] - t) * 0.2 + 0.25), k0 = 1 - k1;
          to8[d] = to8[d] * k0 + cr * k1; to8[d + 1] = to8[d + 1] * k0 + cg * k1; to8[d + 2] = to8[d + 2] * k0 + cb * k1;
        }
      }
    }
  }
  return out.map(({ ctx, img }) => { ctx.putImageData(img, 0, 0); return ctx.canvas; });
}

interface Sheet { work: Generator<void, HTMLCanvasElement[]> | null; textures: THREE.Texture[]; plain: HTMLCanvasElement[]; painted: HTMLCanvasElement[] | null; seed: number; brush: Brush; finish?: (painted: HTMLCanvasElement[], plain: HTMLCanvasElement[]) => void }
const sheets: Sheet[] = [];
/** 1 while the Painted look is on. Materials without a texture read it: their strokes come from `strokes`. */
export const painted = { value: 0 };

function dress(s: Sheet) {
  const pictures = painted.value && s.painted || s.plain;
  s.textures.forEach((t, i) => {
    if (t.image === pictures[i]) return;
    t.dispose();   // the two pictures are not the same size
    t.image = pictures[i]; t.anisotropy = pictures === s.painted ? 8 : 1; t.needsUpdate = true;
  });
}
/** Give drawn textures a painted version. `finish` puts back what the brush lost. */
export function paintable(textures: THREE.Texture[], seed: number, brush: BrushName, finish?: Sheet['finish']) {
  const s: Sheet = { work: null, textures, plain: textures.map((t) => t.image as HTMLCanvasElement), painted: null, seed, brush: BRUSHES[brush], finish };
  sheets.push(s);
}
export function setPainted(on: boolean) {
  if (Boolean(painted.value) === on) return;
  painted.value = on ? 1 : 0; if (on) bare();
  for (const s of sheets) dress(s);
}
/** Paint for about this many milliseconds. The sheets are hung one by one as they are done, small ones first, and the game goes on meanwhile. True while there is more to do. */
export function paintOn(ms: number): boolean {
  if (!painted.value) return false;
  const until = performance.now() + ms;
  for (;;) {
    let s: Sheet | null = null;
    for (const q of sheets) if (!q.painted && (!s || q.plain[0].width < s.plain[0].width)) s = q;
    if (!s) return false;
    s.work ??= repaint(s.plain, s.seed, s.brush);
    for (;;) {
      const step = s.work.next();
      if (step.done) { s.painted = step.value; s.work = null; s.finish?.(s.painted, s.plain); dress(s); break; }
      if (performance.now() > until) return true;
    }
    if (performance.now() > until) return true;
  }
}

/** Strokes with no picture under them, for everything that is one plain colour. Middle grey leaves the colour as it is. */
export const strokes: { value: THREE.Texture | null } = { value: null };
function bare() {
  if (strokes.value) return;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d')!; x.fillStyle = 'rgb(128,128,128)'; x.fillRect(0, 0, 256, 256);
  const work = repaint([c], 77, { ...WALL, passes: [[420, 150, 36, 0], [260, 90, 18, 0]], value: 0.36, warm: 14 });
  let step = work.next(); while (!step.done) step = work.next();
  const t = strokes.value = new THREE.CanvasTexture(step.value[0]); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
}
