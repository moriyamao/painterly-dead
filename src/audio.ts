import { VOICES, murmur, seedOf, type Phrase, type Voice, type VoiceId } from './voices';

export type Creature = 'walker' | 'runner' | 'brute' | 'boss' | 'screamer' | 'hulk' | 'listener' | 'bilge' | 'drowned' | 'dog' | 'armor';
export type Mood = 'idle' | 'chase' | 'alert' | 'attack' | 'charge' | 'hurt' | 'roar' | 'death';
/** Anything that can make a noise with its throat. A Zombie fits. */
export interface Speaker { id: number; type: Creature; x: number; z: number }
type Render = Generator<void, Float32Array>;

// ---- Synthesis: every variation is written once into a buffer, then only played back ----
const RATE = 24000;
const BLOCK = 512;
/** Contours are evenly spaced key values over the length of a sound. */
function along(keys: number[], u: number): number {
  const p = Math.min(0.99999, Math.max(0, u)) * (keys.length - 1), i = Math.floor(p);
  return keys.length < 2 ? keys[0] : keys[i] + (keys[i + 1] - keys[i]) * (p - i);
}
/** Audio-only seeded noise, so the sounds are the same every run and gameplay randomness is untouched. */
function dice(seed: number) {
  let s = Math.imul(seed + 1, 0x9e3779b1) | 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) | 0) / 4294967296 + 0.5;
}

export interface Throat {
  dur: number;
  pitch: number[]; // Hz
  amp: number[];
  vowels: number[][]; // first three formants, Hz
  breath: number[]; // throat noise
  voiced?: number[];
  rough: number; // cycle to cycle jitter and shimmer
  fry: number[]; // how much of every second pulse is lost: the subharmonic growl
  flutter?: [number, number]; // false-fold rattle: rate, depth
  wet: number[]; // bubbles a second
  drive: number;
  body?: number; // chest resonance
  dark?: number; // low-pass, Hz: how big the head around the voice is
  sub?: number; // sine under the voice, for the big ones
  tail?: number; // seconds of room after the mouth closes
}

/** Glottal pulses and throat noise through moving formants, then saturation and a short room. */
function* throat(p: Throat, seed: number): Render {
  const rnd = dice(seed), n = Math.floor(p.dur * RATE), tail = p.tail ?? 0.22;
  const out = new Float32Array(n + Math.floor(tail * RATE));
  const mix = [1, 0.75, 0.42, 0.2];
  const b0 = [0, 0, 0, 0], a1 = [0, 0, 0, 0], a2 = [0, 0, 0, 0], y1 = [0, 0, 0, 0], y2 = [0, 0, 0, 0];
  let x1 = 0, x2 = 0, phase = 0, stretch = 1, level = 1, odd = false, flow0 = 0;
  let flut = 0, flutRate = 1, chest = 0, chest2 = 0, subPhase = 0, dcX = 0, dcY = 0;
  let bub = 0, bubPhase = 0, bubStep = 0, drift = 0, driftTo = 0, waver = 1, waverTo = 1, dull = 0;
  const dark = p.dark ? 1 - Math.exp(-2 * Math.PI * p.dark / RATE) : 1;
  for (let start = 0; start < n; start += 32) {
    const u = start / n, f0 = along(p.pitch, u) * (1 + drift), amp = along(p.amp, u) * waver, air = along(p.breath, u);
    const voiced = p.voiced ? along(p.voiced, u) : 1, fry = along(p.fry, u), wet = along(p.wet, u) / RATE;
    if (start % 1536 === 0) { driftTo = (rnd() - 0.5) * p.rough * 1.6; waverTo = 1 - rnd() * 0.55; }
    drift += (driftTo - drift) * 0.05; waver += (waverTo - waver) * 0.06;
    const v = u * (p.vowels.length - 1), k = Math.min(p.vowels.length - 2, Math.floor(v)), m = v - k;
    for (let i = 0; i < 4; i++) {
      const f = i === 3 ? p.vowels[k][2] * 1.45 : p.vowels[k][i] + (p.vowels[k + 1][i] - p.vowels[k][i]) * m;
      const w = Math.min(3, 2 * Math.PI * f / RATE), al = Math.sin(w) / (2 * (4.5 + i * 1.5)), a0 = 1 + al;
      b0[i] = al / a0; a1[i] = -2 * Math.cos(w) / a0; a2[i] = (1 - al) / a0;
    }
    const step = f0 / RATE, slope = RATE / (f0 * 10), body = (p.body ?? 0.5), chestK = Math.min(0.2, 2 * Math.PI * Math.max(110, f0 * 2.2) / RATE);
    const pre = Math.sqrt(amp) * p.drive, post = Math.sqrt(amp);
    for (let i = start, end = Math.min(n, start + 32); i < end; i++) {
      phase += step * stretch;
      if (phase >= 1) {
        phase -= 1; odd = !odd;
        stretch = 1 + (rnd() + rnd() - 1) * p.rough;
        level = (1 - rnd() * Math.min(0.8, p.rough * 5)) * (odd ? 1 - fry : 1);
      }
      const flow = phase < 0.4 ? 0.5 - 0.5 * Math.cos(phase * 7.853982) : phase < 0.56 ? Math.cos((phase - 0.4) * 9.817477) : 0;
      let x = (flow - flow0) * slope * level * voiced + (rnd() * 2 - 1) * air * (0.4 + flow * 0.6 * voiced);
      flow0 = flow;
      if (p.flutter) {
        flut += p.flutter[0] * flutRate / RATE;
        if (flut >= 1) { flut -= 1; flutRate = 0.75 + rnd() * 0.5; }
        x *= 1 - p.flutter[1] * (0.5 + 0.5 * Math.cos(flut * 6.283185));
      }
      let y = 0;
      for (let j = 0; j < 4; j++) {
        const o = b0[j] * (x - x2) - a1[j] * y1[j] - a2[j] * y2[j];
        y2[j] = y1[j]; y1[j] = o; y += o * mix[j];
      }
      x2 = x1; x1 = x;
      chest += (x - chest) * chestK; chest2 += (chest - chest2) * chestK;
      y = y * 1.6 + chest2 * body;
      if (p.sub) { subPhase += step; y += Math.sin(subPhase * 6.283185) * p.sub * voiced; }
      if (rnd() < wet) { bub = 0.25 + rnd() * 0.55; bubPhase = 0; bubStep = (260 + rnd() * 700) * 6.283185 / RATE; }
      if (bub > 0.002) { bubPhase += bubStep; bubStep *= 1.00035; y += Math.sin(bubPhase) * bub * 0.45; bub *= 0.9965; }
      dull += (Math.tanh(y * pre) - dull) * dark; y = dull * post;
      dcY = y - dcX + 0.995 * dcY; dcX = y;
      out[i] = dcY;
    }
    if (start % BLOCK === 0) yield;
  }
  yield;
  return yield* finish(out, 0.004, 0.03, tail > 0.05 ? 0.13 : 0);
}

/** Room, level, soft ceiling and faded ends. */
function* finish(out: Float32Array, fadeIn: number, fadeOut: number, room: number, level = 0.21): Render {
  const n = out.length;
  if (room) {
    const d1 = Math.floor(RATE * 0.0231), d2 = Math.floor(RATE * 0.0379), d3 = Math.floor(RATE * 0.0617);
    let lp = 0;
    for (let i = d1; i < n; i++) {
      const e = out[i - d1] + (i >= d2 ? out[i - d2] : 0) - (i >= d3 ? out[i - d3] : 0);
      lp += (e - lp) * 0.35;
      out[i] += lp * room * 1.7;
    }
  }
  yield;
  let peak = 0, low = 0, bass = 0, sum = 0, count = 1;
  for (let i = 0; i < n; i++) { low += (out[i] - low) * 0.009; out[i] -= low; peak = Math.max(peak, Math.abs(out[i])); }
  // Loudness counts what small speakers and ears pick up: bass below about 250 Hz barely registers.
  for (let i = 0; i < n; i++) if (Math.abs(out[i]) > peak * 0.05) { bass += (out[i] - bass) * 0.065; sum += (out[i] - bass) ** 2 + bass * bass * 0.1; count++; }
  yield;
  const gain = level / Math.sqrt(sum / count || 1), a = Math.floor(fadeIn * RATE), b = Math.floor(fadeOut * RATE);
  for (let i = 0; i < n; i++) {
    const x = out[i] * gain, m = Math.abs(x);
    out[i] = (m > 0.6 ? Math.sign(x) * (0.6 + 0.35 * Math.tanh((m - 0.6) / 0.35)) : x) * Math.min(1, i / a, (n - 1 - i) / b);
  }
  return out;
}

interface Layer {
  at?: number; dur: number; gain: number;
  tone?: [number, number]; // sine sweep, Hz
  noise?: [number, number]; // bandpassed noise sweep, Hz
  q?: number;
  attack?: number; // fraction of dur spent rising
  grit?: number; // how much the level stutters
}
/** Impacts, scrapes and swishes: layered sweeps with their own envelopes. */
function* strike(layers: Layer[], seed: number, opts: { room?: number; level?: number; tail?: number; fadeIn?: number } = {}): Render {
  const rnd = dice(seed);
  const end = Math.max(...layers.map(l => (l.at ?? 0) + l.dur)) + (opts.tail ?? 0.02);
  const out = new Float32Array(Math.floor(end * RATE));
  for (const l of layers) {
    yield;
    const from = Math.floor((l.at ?? 0) * RATE), n = Math.floor(l.dur * RATE), rise = Math.max(12, (l.attack ?? 0) * n);
    const [f0, f1] = l.tone ?? l.noise!;
    let f = f0, ph = 0, y1 = 0, y2 = 0, x1 = 0, x2 = 0, b0 = 0, a1 = 0, a2 = 0, stutter = 1, to = 1;
    const glide = Math.pow(f1 / f0, 1 / n), fall = Math.pow(0.002, 1 / (n - rise || 1));
    let env = 1;
    for (let i = 0; i < n; i++, f *= glide) {
      if (i % 2048 === 2047) yield;
      if (i >= rise) env *= fall;
      if (l.grit && i % 180 === 0) to = 1 - l.grit * rnd();
      stutter += (to - stutter) * 0.03;
      const g = Math.min(1, i / rise) * env * Math.min(1, (n - i) / 60) * stutter * l.gain;
      if (l.tone) { ph += f / RATE; out[from + i] += Math.sin(ph * 6.283185) * g; continue; }
      if (i % 32 === 0) {
        const w = 2 * Math.PI * Math.min(f, RATE * 0.45) / RATE, al = Math.sin(w) / (2 * (l.q ?? 0.8)), a0 = 1 + al;
        b0 = al / a0; a1 = -2 * Math.cos(w) / a0; a2 = (1 - al) / a0;
      }
      const x = rnd() * 2 - 1, y = b0 * (x - x2) - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      out[from + i] += y * 2.2 * g;
    }
  }
  yield;
  return yield* finish(out, opts.fadeIn ?? 0.0005, 0.012, opts.room ?? 0, opts.level);
}

/** Water: `jet` is a hydrant at full pressure (a hard hiss, a body under it, and slaps where it lands), `pool` hardly moves. */
function* stream(seed: number, seconds: number, kind: 'jet' | 'pool'): Render {
  const rnd = dice(seed), n = Math.floor(seconds * RATE), out = new Float32Array(n), jet = kind === 'jet';
  let a = 0, b = 0, c = 0, slap = 0, sl = 0, sway = 0.8, to = 0.8; const drops = Array.from({ length: jet ? 9 : 3 }, () => ({ p: 0, f: 0, g: 0, u: 0 }));
  for (let i = 0; i < n; i++) {
    if (i % 256 === 255) yield;
    if (i % 900 === 0) to = 0.7 + rnd() * 0.3;
    sway += (to - sway) * 0.0012;
    const x = rnd() * 2 - 1; a += (x - a) * 0.52; b += (x - b) * 0.16; c += (x - c) * 0.035;
    if (rnd() < (jet ? 16 : 0.7) / RATE) slap = 0.5 + rnd() * 0.5;
    slap *= 0.9989; sl += (x * slap - sl) * 0.24;
    // Single drops: a short note that climbs, as a bubble does when it closes.
    let ring = 0; for (const k of drops) { if (k.g < 0.01 && rnd() < (jet ? 26 : 1.6) / RATE / 3) { k.f = 500 + rnd() * 1500; k.g = 0.4 + rnd() * 0.6; k.u = 0; } if (k.g > 0.01) { k.p += k.f * (1 + k.u * 7) / RATE; k.u += 1 / RATE; k.g *= 0.9983; ring += Math.sin(k.p * 6.283) * k.g; } }
    out[i] = jet ? ((x - a) * 0.34 + (a - b) * 0.75 + (b - c) * 1.1 + c * 1.6) * sway + sl * 1.7 + ring * 0.11 : (b - c) * 0.16 * sway + c * 0.5 * sway + ring * 0.3 + sl * 0.1;
  }
  yield;
  return yield* finish(out, 0.01, 0.01, 0, jet ? 0.2 : 0.07);
}
/** A tower giving way: steel and concrete that crack faster and faster over a roar that grows, until it lands (`land`: the blow, and then stone and glass for as long as it takes). */
function* ruin(seed: number, land: boolean): Render {
  const rnd = dice(seed), secs = land ? 8.5 : 6.2, n = Math.floor(secs * RATE), out = new Float32Array(n);
  let low = 0, mid = 0, hi = 0, crack = 0, cl = 0, cf = 0.3, thump = 0, tp = 0, tf = 0, slab = 0, grit = 0, gust = 0.7, to = 0.7; const shards = Array.from({ length: 12 }, () => ({ p: 0, f: 0, g: 0 }));
  for (let i = 0; i < n; i++) {
    if (i % 256 === 255) yield;
    const s = i / RATE, u = s / secs, x = rnd() * 2 - 1;
    if (i % 1400 === 0) to = 0.55 + rnd() * 0.45; gust += (to - gust) * 0.002;
    const roar = land ? Math.min(1, s / 0.05) * Math.exp(-s * 0.55) + 0.1 * Math.exp(-s * 0.18) : 0.05 + 0.95 * u * u * Math.min(1, (secs - s) * 4);
    low += (x - low) * 0.022; mid += (x - mid) * 0.11; hi += (x - hi) * 0.42;
    // Things that break: each a dry crack with a dull knock under it.
    const rate = land ? 26 * Math.exp(-s * 0.62) + 1.4 : 1.6 + 24 * u * u;
    if (rnd() < rate / RATE) { crack = 0.45 + rnd() * 0.75; cf = 0.12 + rnd() * 0.5; if (rnd() < 0.55) { thump = 0.6 + rnd() * 0.6; tf = 44 + rnd() * 60; } }
    crack *= 0.9972; cl += (x * crack - cl) * cf; thump *= 0.99965; tp += tf / RATE; tf *= 0.99996;
    if (land && i === 0) { slab = 1.6; } slab *= 0.99986;
    grit += (x * (rnd() < 0.02 + 0.1 * roar ? 1 : 0) - grit) * 0.5;
    let glass = 0; for (const k of shards) { if (k.g < 0.01 && rnd() < (land ? 9 * Math.exp(-s * 0.5) : 7 * u) / RATE) { k.f = 2100 + rnd() * 4300; k.g = 0.3 + rnd() * 0.7; } if (k.g > 0.01) { k.p += k.f / RATE; k.g *= 0.9985; glass += Math.sin(k.p * 6.283) * k.g; } }
    out[i] = (low * 5.2 + (mid - low) * 1.5 + (hi - mid) * 0.3) * roar * gust + cl * 1.25 + Math.sin(tp * 6.283) * thump * 0.5 + Math.sin(s * 6.283 * (38 - 9 * Math.min(1, s / 2))) * slab * 0.8 + grit * 0.9 * (0.15 + roar) + glass * 0.075;
  }
  yield;
  return yield* finish(out, land ? 0.004 : 0.25, land ? 2.2 : 0.1, 0.13, land ? 0.27 : 0.23);
}
/** A long quiet bed: a fire close by (roar, and wood that cracks), or a burning city (wind between towers, and a rumble far off). */
function* bed(seed: number, seconds: number, kind: 'fire' | 'city'): Render {
  const rnd = dice(seed), n = Math.floor(seconds * RATE), out = new Float32Array(n), fire = kind === 'fire';
  let low = 0, mid = 0, a = 0, b = 0, pop = 0, tone = 0, f = 0, swell = 0.7, to = 0.7;
  for (let i = 0; i < n; i++) {
    if (i % 1024 === 1023) yield;
    if (i % 2400 === 0) to = 0.45 + rnd() * 0.55;
    swell += (to - swell) * (fire ? 0.0009 : 0.00012);
    const x = rnd() * 2 - 1; low += (x - low) * (fire ? 0.05 : 0.012); mid += (x - mid) * (fire ? 0.28 : 0.09);
    if (fire && rnd() < 11 / RATE) { pop = 0.25 + rnd() * 0.9; f = (900 + rnd() * 2600) / RATE; }
    pop *= 0.9945; tone += f;
    // Wind: noise through a peak that wanders.
    const w = fire ? 0 : 2 * Math.PI * (260 + 190 * Math.sin(i / n * 12.566) + 90 * Math.sin(i / n * 31.4)) / RATE;
    if (!fire) { a += w * b; b += w * (x * 0.12 - a - 0.14 * b); }
    out[i] = fire ? low * 2.4 * swell + (mid - low) * 0.5 * swell + (x * 0.6 + Math.sin(tone * 6.283)) * pop * 0.5 : low * 5 * swell + a * 1.3 * swell;
  }
  yield;
  return yield* finish(out, 0.01, 0.01, 0, fire ? 0.16 : 0.12);
}

// Mouth shapes, before scaling to the size of the throat.
const MM = [360, 900, 2200], UH = [560, 1050, 2350], AH = [760, 1180, 2500], OH = [500, 830, 2350], EH = [610, 1720, 2550], AE = [820, 1650, 2700], EE = [420, 2100, 2950];
const size = { walker: 0.94, runner: 1.2, brute: 0.74, boss: 0.6, screamer: 1.28, hulk: 0.56, person: 1.02, listener: 1.12, bilge: 0.68, drowned: 0.84, dog: 1.35, armor: 0.72 };
/** Several takes of one line: the same shape with the pitch, length and mouth nudged. */
function takes(type: keyof typeof size, count: number, make: (r: (a: number, b: number) => number, i: number) => Throat): ((seed: number) => Render)[] {
  return Array.from({ length: count }, (_, i) => (seed: number) => {
    const rnd = dice(seed * 7 + 3);
    rnd();
    const p = make((a, b) => a + (b - a) * rnd(), i), k = 0.93 + rnd() * 0.14;
    p.pitch = p.pitch.map(f => f * k);
    p.vowels = p.vowels.map(v => v.map(f => f * size[type] * (0.95 + rnd() * 0.1)));
    return throat(p, seed);
  });
}
const hits = (count: number, make: (r: (a: number, b: number) => number) => Layer[], opts?: Parameters<typeof strike>[2]) =>
  Array.from({ length: count }, () => (seed: number) => {
    const rnd = dice(seed * 5 + 1);
    rnd();
    return strike(make((a, b) => a + (b - a) * rnd()), seed, opts);
  });

/** In build order: what the player meets first comes first. */
const recipes: Record<string, ((seed: number) => Render)[]> = {
  // Walker: low, wet and tired
  'walker.chase': takes('walker', 5, r => ({ dur: r(1.15, 1.6), pitch: [84, 108, 112, 98, 76], amp: [0, 0.75, 1, 0.8, 0.45, 0], vowels: [MM, AH, r(0, 1) < 0.5 ? OH : AH, UH, MM], breath: [0.35, 0.25, 0.3, 0.5, 0.8], rough: 0.05, fry: [0.25, 0.45, 0.6, 0.7], flutter: [24, 0.35], wet: [6, 10, 22], drive: 3.2, body: 0.42 })),
  'walker.idle': takes('walker', 5, (r, i) => i < 3
    ? { dur: r(1.7, 2.3), pitch: [72, 84, 80, 66, 58], amp: [0, 0.6, 1, 0.7, 0.35, 0], vowels: [MM, UH, OH, MM], breath: [0.3, 0.2, 0.35, 0.7, 0.9], rough: 0.045, fry: [0.3, 0.4, 0.7], wet: [5, 9, 18], drive: 2.2, body: 0.8 }
    : { dur: r(2.1, 2.7), pitch: [78, 70, 60, 52], amp: [0, 0.8, 1, 0.75, 0.5, 0.25, 0], vowels: [AH, UH, OH, OH], breath: [0.7, 1, 1.1, 1.1, 0.9], voiced: [0.5, 0.45, 0.2, 0.05, 0], rough: 0.09, fry: [0.6, 0.85], wet: [12, 20, 14], drive: 2, body: 0.5 }),
  'walker.alert': takes('walker', 3, r => ({ dur: r(0.95, 1.15), pitch: [74, 106, 132, 124, 88], amp: [0, 0.7, 1, 0.9, 0.5, 0], vowels: [MM, AH, AH, UH], breath: [0.4, 0.35, 0.5, 0.8], rough: 0.075, fry: [0.4, 0.5, 0.7], flutter: [29, 0.55], wet: [8, 14], drive: 5, body: 0.42 })),
  'walker.attack': takes('walker', 3, r => ({ dur: r(0.6, 0.7), pitch: [96, 142, 172, 158, 104], amp: [0.05, 0.6, 1, 1, 0.5, 0], vowels: [UH, AE, EH, UH], breath: [0.5, 0.7, 0.9], rough: 0.1, fry: [0.4, 0.6], flutter: [36, 0.6], wet: [10, 20], drive: 7, body: 0.30 })),
  'walker.hurt': takes('walker', 3, r => ({ dur: r(0.32, 0.42), pitch: [165, 142, 104, 84], amp: [0.7, 1, 0.55, 0.2, 0], vowels: [AH, UH, MM], breath: [0.6, 0.4, 0.7], rough: 0.08, fry: [0.2, 0.6], wet: [15, 30], drive: 4.5, body: 0.48 })),
  'walker.death': takes('walker', 2, r => ({ dur: r(2, 2.4), pitch: [152, 134, 98, 74, 56, 44, 36], amp: [0.75, 1, 0.75, 0.5, 0.42, 0.34, 0.2, 0], vowels: [AH, AH, UH, OH, OH], breath: [0.5, 0.5, 0.8, 1, 0.9], voiced: [1, 1, 0.8, 0.7, 0.7], rough: 0.12, fry: [0.3, 0.6, 0.9, 0.95], flutter: [17, 0.6], wet: [14, 45, 60], drive: 3.8, body: 0.42, tail: 0.3 })),
  // Runner: high, ragged, out of breath
  'runner.chase': takes('runner', 6, (r, i) => i < 4
    ? { dur: r(0.95, 1.2), pitch: [230, 300, 240, 320, 250, 340, 230], amp: [0, 1, 0.12, 0.6, 0.08, 1, 0.1, 0.55, 0.06, 0.95, 0.12, 0], vowels: [EH, EE, AE, EE, EH, AE], breath: [1.1, 1.3, 1, 1.4, 1.1], voiced: [0.3, 0.55, 0.05, 0.6, 0.05, 0.7, 0.1], rough: 0.14, fry: [0.4, 0.6], flutter: [47, 0.4], wet: [6, 10], drive: 3.5, body: 0.15 }
    : { dur: r(0.55, 0.75), pitch: [300, 430, 520, 410, 280], amp: [0, 0.8, 1, 0.7, 0], vowels: [EH, AE, EE, EE], breath: [0.5, 0.7, 1.5], voiced: [1, 1, 0.35], rough: 0.15, fry: [0.4, 0.6], flutter: [62, 0.5], wet: [4], drive: 5, body: 0.1 }),
  'runner.alert': takes('runner', 3, r => ({ dur: r(0.6, 0.75), pitch: [280, 560, 690, 640, 420], amp: [0.1, 0.9, 1, 0.8, 0], vowels: [EH, AE, AE, EE], breath: [0.35, 0.4, 1.1], rough: 0.09, fry: [0.2, 0.3, 0.5], flutter: [68, 0.4], wet: [3], drive: 7, body: 0.1 })),
  'runner.idle': takes('runner', 3, r => ({ dur: r(1.2, 1.5), pitch: [200, 240, 190, 230, 180], amp: [0, 0.8, 0.1, 0.5, 0.05, 1, 0.3, 0], vowels: [EH, EE, EH, UH], breath: [1, 1.2, 1], voiced: [0.25, 0.3, 0, 0.35, 0.1], rough: 0.13, fry: [0.5, 0.7], flutter: [38, 0.45], wet: [8, 14], drive: 2.4, body: 0.15 })),
  'runner.attack': takes('runner', 3, r => ({ dur: r(0.38, 0.46), pitch: [240, 420, 470, 300], amp: [0.1, 0.8, 1, 0.7, 0], vowels: [EH, AE, AH], breath: [0.4, 0.5, 1], rough: 0.11, fry: [0.25, 0.5], flutter: [58, 0.45], wet: [6], drive: 7, body: 0.2 })),
  'runner.hurt': takes('runner', 3, r => ({ dur: r(0.26, 0.34), pitch: [520, 660, 480, 300], amp: [0.7, 1, 0.6, 0], vowels: [AE, EH, EE], breath: [0.25, 0.35, 0.9], rough: 0.07, fry: [0.15, 0.5], wet: [6], drive: 4.5, body: 0.15 })),
  'runner.death': takes('runner', 2, r => ({ dur: r(1.2, 1.5), pitch: [600, 560, 420, 290, 190, 130], amp: [0.7, 1, 0.8, 0.55, 0.35, 0.15, 0], vowels: [AE, AE, EH, UH], breath: [0.3, 0.45, 0.9, 1.2], voiced: [1, 1, 0.8, 0.4], rough: 0.14, fry: [0.3, 0.6, 0.85], flutter: [44, 0.55], wet: [6, 24], drive: 5, body: 0.2 })),
  // Brute: a bull in a stairwell
  'brute.chase': takes('brute', 4, r => ({ dur: r(1.2, 1.6), pitch: [50, 62, 66, 58, 48], amp: [0, 0.8, 1, 0.8, 0.4, 0], vowels: [OH, AH, UH, OH], breath: [0.4, 0.4, 0.7], rough: 0.06, fry: [0.4, 0.6], flutter: [21, 0.5], wet: [5, 10], drive: 6, dark: 750, body: 0.45 })),
  'brute.idle': takes('brute', 3, r => ({ dur: r(1.4, 1.9), pitch: [46, 54, 50, 42], amp: [0, 0.7, 1, 0.6, 0], vowels: [MM, OH, MM], breath: [0.4, 0.6, 1], rough: 0.05, fry: [0.4, 0.7], flutter: [16, 0.5], wet: [4, 8], drive: 3.5, dark: 750, body: 0.45 })),
  'brute.alert': takes('brute', 2, r => ({ dur: r(1.2, 1.4), pitch: [48, 74, 84, 76, 52], amp: [0, 0.8, 1, 0.9, 0.5, 0], vowels: [OH, AH, AH, OH], breath: [0.4, 0.6, 0.9], rough: 0.08, fry: [0.4, 0.65], flutter: [26, 0.6], wet: [6], drive: 9, dark: 750, body: 0.45, tail: 0.3 })),
  'brute.attack': takes('brute', 3, r => ({ dur: r(0.75, 0.88), pitch: [54, 78, 98, 90, 60], amp: [0.05, 0.6, 1, 1, 0.4, 0], vowels: [OH, AH, AE, UH], breath: [0.5, 0.9], rough: 0.09, fry: [0.4, 0.6], flutter: [30, 0.6], wet: [6], drive: 10, dark: 750, body: 0.45 })),
  'brute.hurt': takes('brute', 2, r => ({ dur: r(0.42, 0.5), pitch: [96, 86, 64, 52], amp: [0.7, 1, 0.5, 0], vowels: [AH, OH, MM], breath: [0.5, 0.8], rough: 0.07, fry: [0.3, 0.6], wet: [8], drive: 6, dark: 750, body: 0.45 })),
  'brute.death': takes('brute', 2, r => ({ dur: r(2, 2.4), pitch: [92, 84, 66, 50, 38, 30], amp: [0.8, 1, 0.8, 0.55, 0.35, 0.15, 0], vowels: [AH, AH, OH, OH], breath: [0.5, 0.8, 1.1], rough: 0.1, fry: [0.4, 0.8, 0.95], flutter: [15, 0.6], wet: [8, 30], drive: 7, dark: 750, body: 0.45, tail: 0.35 })),
  // The Super: sub-heavy, the whole stairwell answers
  'boss.roar': takes('boss', 2, r => ({ dur: r(1.6, 1.8), pitch: [36, 58, 72, 70, 60, 40], amp: [0, 0.7, 1, 1, 0.8, 0.4, 0], vowels: [OH, AH, AH, AH, OH], breath: [0.5, 0.7, 1, 0.9], rough: 0.08, fry: [0.4, 0.55, 0.7], flutter: [23, 0.6], wet: [4, 8], drive: 11, dark: 520, body: 0.35, sub: 0.07, tail: 0.6 })),
  'boss.charge': takes('boss', 2, () => ({ dur: 1.15, pitch: [44, 52, 62, 74, 80], amp: [0.1, 0.7, 0.9, 1, 1, 0], vowels: [OH, OH, AH, AE], breath: [0.6, 1], rough: 0.09, fry: [0.5, 0.6], flutter: [31, 0.7], wet: [5], drive: 10, dark: 520, body: 0.35, sub: 0.07 })),
  'boss.chase': takes('boss', 3, r => ({ dur: r(1.3, 1.7), pitch: [36, 45, 48, 42, 34], amp: [0, 0.8, 1, 0.8, 0.4, 0], vowels: [OH, UH, AH, OH], breath: [0.5, 0.6, 1], rough: 0.06, fry: [0.4, 0.7], flutter: [17, 0.55], wet: [5, 9], drive: 7, dark: 520, body: 0.35, sub: 0.07, tail: 0.35 })),
  'boss.idle': takes('boss', 2, r => ({ dur: r(1.7, 2.1), pitch: [34, 40, 37, 31], amp: [0, 0.7, 1, 0.6, 0], vowels: [MM, OH, MM], breath: [0.5, 0.9, 1.1], rough: 0.05, fry: [0.4, 0.7], flutter: [13, 0.5], wet: [4, 8], drive: 4, dark: 520, body: 0.35, sub: 0.07, tail: 0.35 })),
  'boss.attack': takes('boss', 3, r => ({ dur: r(0.62, 0.72), pitch: [44, 66, 84, 76, 48], amp: [0.05, 0.7, 1, 0.9, 0.4, 0], vowels: [OH, AH, AE, OH], breath: [0.6, 1], rough: 0.09, fry: [0.4, 0.6], flutter: [28, 0.65], wet: [5], drive: 11, dark: 520, body: 0.35, sub: 0.07 })),
  'boss.hurt': takes('boss', 3, r => ({ dur: r(0.42, 0.52), pitch: [82, 74, 54, 42], amp: [0.7, 1, 0.5, 0], vowels: [AH, OH, MM], breath: [0.6, 0.9], rough: 0.08, fry: [0.3, 0.6], wet: [8], drive: 7, dark: 520, body: 0.35, sub: 0.07 })),
  'boss.death': takes('boss', 1, () => ({ dur: 3.3, pitch: [84, 90, 78, 62, 52, 42, 34, 28, 25], amp: [0.8, 1, 0.95, 0.8, 0.7, 0.55, 0.4, 0.25, 0.1, 0], vowels: [AH, AH, AH, OH, UH, OH, OH], breath: [0.6, 0.9, 1.1, 1.2], rough: 0.11, fry: [0.4, 0.7, 0.9, 0.95], flutter: [14, 0.65], wet: [6, 22, 44], drive: 9, dark: 520, body: 0.35, sub: 0.07, tail: 0.7 })),

  // Screamer: a thin breath in the throat, until she uses all of it
  'screamer.roar': takes('screamer', 2, () => ({ dur: 1.3, pitch: [260, 300, 620, 980, 1040, 1010, 1060, 980, 760], amp: [0.12, 0.2, 0.75, 1, 1, 0.95, 1, 0.8, 0], vowels: [EE, EH, AE, AE, AE, AE, EE], breath: [1.4, 1.3, 0.3, 0.25, 0.3, 0.4, 0.8], voiced: [0.1, 0.3, 1, 1, 1, 1, 0.8], rough: 0.05, fry: [0.3, 0.1, 0.12, 0.2, 0.35], flutter: [78, 0.35], wet: [2], drive: 8, body: 0.05, tail: 0.5 })),
  'screamer.chase': takes('screamer', 4, r => ({ dur: r(0.9, 1.3), pitch: [340, 380, 330, 410, 300], amp: [0, 0.5, 0.15, 0.9, 0.3, 0.7, 0], vowels: [EE, EH, EE, UH], breath: [1.3, 1, 1.5], voiced: [0.3, 0.7, 0.2, 0.8, 0.2], rough: 0.05, fry: [0.6, 0.8], flutter: [19, 0.7], wet: [3], drive: 2.6, body: 0.05 })),
  'screamer.idle': takes('screamer', 3, r => ({ dur: r(1.5, 2), pitch: [300, 340, 320, 280, 250], amp: [0, 0.7, 1, 0.8, 0.5, 0], vowels: [MM, EE, MM, UH], breath: [0.5, 0.4, 0.8], voiced: [0.8, 1, 0.8, 0.4], rough: 0.025, fry: [0.1, 0.3], flutter: [6, 0.4], wet: [2], drive: 1.6, body: 0.1 })),
  'screamer.alert': takes('screamer', 2, r => ({ dur: r(0.45, 0.55), pitch: [420, 560, 500], amp: [0.1, 1, 0.8, 0], vowels: [EH, EE, EE], breath: [1.2, 0.9, 1.4], voiced: [0.3, 0.8, 0.3], rough: 0.08, fry: [0.4], flutter: [40, 0.4], wet: [2], drive: 4, body: 0.05 })),
  'screamer.attack': takes('screamer', 2, r => ({ dur: r(0.36, 0.44), pitch: [380, 640, 700, 460], amp: [0.1, 0.9, 1, 0], vowels: [EH, AE, EE], breath: [0.5, 0.8], rough: 0.09, fry: [0.2, 0.4], flutter: [66, 0.4], wet: [3], drive: 6, body: 0.05 })),
  'screamer.hurt': takes('screamer', 2, r => ({ dur: r(0.24, 0.32), pitch: [820, 900, 640], amp: [0.8, 1, 0], vowels: [AE, EE, EE], breath: [0.3, 0.9], rough: 0.06, fry: [0.1, 0.4], wet: [3], drive: 5, body: 0.05 })),
  'screamer.death': takes('screamer', 2, r => ({ dur: r(1.2, 1.4), pitch: [900, 700, 420, 300, 220], amp: [0.8, 1, 0.6, 0.35, 0.15, 0], vowels: [AE, EE, EH, UH], breath: [0.3, 0.8, 1.4], voiced: [1, 0.8, 0.3], rough: 0.1, fry: [0.2, 0.7], flutter: [30, 0.6], wet: [4, 18], drive: 4, body: 0.1 })),
  // Hulk: a drain that has learned to growl
  'hulk.roar': takes('hulk', 2, r => ({ dur: r(1.7, 1.9), pitch: [30, 44, 58, 54, 46, 30], amp: [0.1, 0.6, 1, 1, 0.8, 0.5, 0], vowels: [MM, OH, AH, OH, UH], breath: [0.8, 1, 1.3, 1.2], rough: 0.12, fry: [0.5, 0.7, 0.85], flutter: [11, 0.75], wet: [60, 40, 90], drive: 7, dark: 640, body: 0.4, sub: 0.06, tail: 0.6 })),
  'hulk.charge': takes('hulk', 2, () => ({ dur: 1.2, pitch: [32, 40, 50, 62], amp: [0.2, 0.7, 1, 1, 0], vowels: [OH, UH, AH], breath: [1, 1.4], rough: 0.13, fry: [0.6, 0.8], flutter: [14, 0.8], wet: [70, 90], drive: 7, dark: 640, body: 0.4, sub: 0.06 })),
  'hulk.chase': takes('hulk', 3, r => ({ dur: r(1.5, 2), pitch: [30, 37, 33, 38, 28], amp: [0, 0.8, 0.35, 1, 0.4, 0], vowels: [OH, MM, UH, OH], breath: [0.9, 1.2, 1.4], rough: 0.11, fry: [0.6, 0.85], flutter: [8, 0.8], wet: [45, 75], drive: 4.5, dark: 640, body: 0.4, sub: 0.06, tail: 0.35 })),
  'hulk.idle': takes('hulk', 2, r => ({ dur: r(1.8, 2.2), pitch: [28, 32, 27], amp: [0, 0.8, 0.4, 0.9, 0], vowels: [MM, OH, MM], breath: [1, 1.3], rough: 0.1, fry: [0.7, 0.9], flutter: [6, 0.8], wet: [35, 60], drive: 3, dark: 640, body: 0.4, sub: 0.06, tail: 0.35 })),
  'hulk.alert': takes('hulk', 1, () => ({ dur: 1.3, pitch: [30, 46, 54, 40], amp: [0, 0.8, 1, 0.6, 0], vowels: [OH, AH, OH], breath: [0.9, 1.2], rough: 0.12, fry: [0.6, 0.8], flutter: [12, 0.75], wet: [60, 80], drive: 6, dark: 640, body: 0.4, sub: 0.06 })),
  'hulk.attack': takes('hulk', 3, r => ({ dur: r(0.75, 0.85), pitch: [34, 52, 68, 40], amp: [0.1, 0.7, 1, 0.5, 0], vowels: [OH, AH, OH], breath: [0.9, 1.4], rough: 0.12, fry: [0.5, 0.8], flutter: [16, 0.75], wet: [50, 90], drive: 7, dark: 640, body: 0.4, sub: 0.06 })),
  'hulk.hurt': takes('hulk', 2, r => ({ dur: r(0.45, 0.55), pitch: [66, 56, 38], amp: [0.8, 1, 0.4, 0], vowels: [AH, OH, MM], breath: [0.9, 1.2], rough: 0.11, fry: [0.5, 0.8], wet: [80], drive: 5, dark: 640, body: 0.4, sub: 0.06 })),
  'hulk.death': takes('hulk', 1, () => ({ dur: 3.6, pitch: [66, 72, 56, 42, 34, 28, 25], amp: [0.8, 1, 0.85, 0.7, 0.5, 0.35, 0.2, 0], vowels: [AH, AH, OH, UH, OH, MM], breath: [0.9, 1.2, 1.4], rough: 0.14, fry: [0.6, 0.85, 0.95], flutter: [9, 0.8], wet: [50, 90, 130], drive: 6, dark: 640, body: 0.4, sub: 0.06, tail: 0.7 })),
  // The blind one: a dry tongue against the roof of a mouth, and a breath drawn in through teeth
  'listener.idle': hits(4, r => Array.from({ length: 3 + Math.floor(r(0, 3.9)) }, (_, i) => i * r(0.11, 0.13) + (i > 2 ? 0.16 : 0)).flatMap(at => [{ at, dur: 0.011, gain: 1.4, noise: [r(2300, 2900), 1900] as [number, number], q: 3 }, { at: at + 0.002, dur: 0.035, gain: 0.9, tone: [r(1250, 1500), 780] as [number, number] }]), { level: 0.15, room: 0.12, tail: 0.12 }),
  'listener.chase': takes('listener', 4, r => ({ dur: r(0.6, 0.8), pitch: [150, 210, 170, 230, 160], amp: [0, 1, 0.15, 0.9, 0.12, 0.7, 0], vowels: [EH, EE, EH, UH], breath: [1.5, 1.2, 1.6], voiced: [0.2, 0.45, 0.1, 0.5, 0.1], rough: 0.16, fry: [0.7, 0.9], flutter: [33, 0.75], wet: [4, 9], drive: 3.2, body: 0.1 })),
  'listener.alert': takes('listener', 2, r => ({ dur: r(0.7, 0.85), pitch: [190, 260, 420, 610], amp: [0, 0.5, 0.8, 1, 0], vowels: [UH, EH, EE, EE], breath: [1.6, 1.3, 0.8], voiced: [0.1, 0.3, 0.8, 1], rough: 0.12, fry: [0.8, 0.5], flutter: [41, 0.7], wet: [3], drive: 4.5, body: 0.08 })),
  'listener.charge': takes('listener', 2, () => ({ dur: 0.62, pitch: [120, 170, 240, 340], amp: [0.05, 0.4, 0.8, 1, 0], vowels: [UH, EH, AE], breath: [1.8, 1.5, 1.2], voiced: [0.1, 0.3, 0.6], rough: 0.14, fry: [0.85, 0.7], flutter: [27, 0.8], wet: [6], drive: 4, body: 0.1 })),
  'listener.attack': takes('listener', 2, r => ({ dur: r(0.45, 0.52), pitch: [380, 720, 640, 360], amp: [0.2, 1, 0.9, 0], vowels: [EE, AE, EH], breath: [0.7, 0.9, 1.3], rough: 0.14, fry: [0.4, 0.6], flutter: [57, 0.6], wet: [3], drive: 6, body: 0.08 })),
  'listener.hurt': takes('listener', 2, r => ({ dur: r(0.28, 0.34), pitch: [560, 480, 260], amp: [0.9, 1, 0], vowels: [EE, EH, UH], breath: [0.6, 1.1], rough: 0.12, fry: [0.4, 0.7], wet: [5], drive: 5, body: 0.08 })),
  'listener.death': takes('listener', 1, () => ({ dur: 1.5, pitch: [520, 430, 260, 170, 120, 90], amp: [0.9, 1, 0.6, 0.45, 0.25, 0.1, 0], vowels: [EE, EH, UH, UH], breath: [0.6, 1.1, 1.6], voiced: [1, 0.7, 0.4, 0.2], rough: 0.15, fry: [0.5, 0.85], flutter: [21, 0.8], wet: [4, 20], drive: 4, body: 0.12 })),
  // The bilge: everything it says comes up through water
  'bilge.idle': takes('bilge', 3, r => ({ dur: r(1.5, 2), pitch: [58, 70, 62, 50], amp: [0, 0.7, 0.3, 1, 0.4, 0], vowels: [MM, OH, MM], breath: [0.5, 0.8], rough: 0.08, fry: [0.5, 0.8], flutter: [9, 0.7], wet: [55, 95], drive: 2.8, dark: 900, body: 0.4 })),
  'bilge.chase': takes('bilge', 3, r => ({ dur: r(1.2, 1.6), pitch: [62, 84, 70, 88, 60], amp: [0, 0.9, 0.3, 1, 0.4, 0], vowels: [OH, UH, OH, MM], breath: [0.6, 0.9], rough: 0.1, fry: [0.5, 0.8], flutter: [13, 0.7], wet: [60, 100], drive: 3.6, dark: 1000, body: 0.4 })),
  'bilge.alert': takes('bilge', 1, () => ({ dur: 1, pitch: [64, 104, 96, 66], amp: [0, 1, 0.8, 0], vowels: [OH, AH, OH], breath: [0.6, 1], rough: 0.1, fry: [0.5, 0.8], flutter: [15, 0.7], wet: [50, 90], drive: 4.5, dark: 1100, body: 0.4 })),
  'bilge.charge': takes('bilge', 2, () => ({ dur: 1.12, pitch: [48, 60, 78, 104, 128], amp: [0.1, 0.5, 0.7, 0.9, 1, 0], vowels: [MM, MM, OH, UH], breath: [0.4, 0.8, 1.2], rough: 0.12, fry: [0.7, 0.8], flutter: [8, 0.8], wet: [70, 130, 190], drive: 4, dark: 900, body: 0.45 })),
  'bilge.attack': takes('bilge', 2, r => ({ dur: r(0.6, 0.7), pitch: [70, 118, 92], amp: [0.1, 1, 0.7, 0], vowels: [OH, AH, OH], breath: [0.8, 1.2], rough: 0.12, fry: [0.5, 0.8], wet: [60], drive: 5, dark: 1100, body: 0.4 })),
  'bilge.hurt': takes('bilge', 2, r => ({ dur: r(0.38, 0.46), pitch: [122, 98, 66], amp: [0.9, 1, 0], vowels: [AH, OH, MM], breath: [0.7, 1], rough: 0.1, fry: [0.4, 0.8], wet: [90], drive: 4.5, dark: 1200, body: 0.35 })),
  'bilge.death': takes('bilge', 1, () => ({ dur: 2, pitch: [120, 104, 74, 54, 42], amp: [0.9, 1, 0.7, 0.5, 0.2, 0], vowels: [AH, OH, UH, MM], breath: [0.7, 1.2, 1.5], rough: 0.13, fry: [0.5, 0.9], flutter: [10, 0.8], wet: [80, 160], drive: 4, dark: 1000, body: 0.4, tail: 0.35 })),
  // The drowned: a voice with the lungs still full
  'drowned.idle': takes('drowned', 3, r => ({ dur: r(1.5, 2), pitch: [76, 88, 74, 62], amp: [0, 0.8, 0.5, 1, 0], vowels: [MM, UH, OH], breath: [0.7, 1], rough: 0.06, fry: [0.4, 0.7], flutter: [7, 0.6], wet: [30, 55], drive: 2.3, dark: 1500, body: 0.6 })),
  'drowned.chase': takes('drowned', 4, r => ({ dur: r(1.2, 1.5), pitch: [80, 112, 104, 78], amp: [0, 1, 0.7, 0.9, 0], vowels: [OH, AH, OH, UH], breath: [0.6, 0.9], rough: 0.07, fry: [0.4, 0.7], flutter: [16, 0.6], wet: [35, 65], drive: 3.2, dark: 1700, body: 0.5 })),
  'drowned.alert': takes('drowned', 2, r => ({ dur: r(1, 1.15), pitch: [78, 134, 128, 84], amp: [0, 1, 0.9, 0], vowels: [UH, AH, OH], breath: [0.7, 1.1], rough: 0.09, fry: [0.4, 0.7], flutter: [22, 0.6], wet: [40, 70], drive: 4.4, dark: 1900, body: 0.45 })),
  'drowned.attack': takes('drowned', 2, r => ({ dur: r(0.75, 0.85), pitch: [82, 122, 158, 92], amp: [0.05, 0.6, 1, 0], vowels: [OH, AH, AE, OH], breath: [0.8, 1.2], rough: 0.1, fry: [0.4, 0.7], flutter: [26, 0.6], wet: [35, 70], drive: 5.5, dark: 2000, body: 0.4 })),
  'drowned.hurt': takes('drowned', 2, r => ({ dur: r(0.36, 0.44), pitch: [150, 124, 84], amp: [0.8, 1, 0], vowels: [AH, OH, MM], breath: [0.7, 1], rough: 0.08, fry: [0.3, 0.7], wet: [60], drive: 4, dark: 1900, body: 0.45 })),
  'drowned.death': takes('drowned', 2, r => ({ dur: r(1.9, 2.2), pitch: [146, 118, 82, 60, 44], amp: [0.8, 1, 0.6, 0.45, 0.2, 0], vowels: [AH, OH, UH, MM], breath: [0.8, 1.2], rough: 0.11, fry: [0.4, 0.9], flutter: [12, 0.7], wet: [40, 120], drive: 3.6, dark: 1700, body: 0.5, tail: 0.35 })),
  // Dogs
  'dog.idle': takes('dog', 2, r => ({ dur: r(0.9, 1.2), pitch: [150, 170, 150], amp: [0, 1, 0.1, 0.9, 0.1, 0.8, 0], vowels: [EH, EE, EH], breath: [1.6, 1.4], voiced: [0.1, 0.2, 0.1], rough: 0.1, fry: [0.6], wet: [6], drive: 2, body: 0.1 })),
  'dog.chase': takes('dog', 4, r => ({ dur: r(0.62, 0.8), pitch: [92, 118, 104, 126, 96], amp: [0, 0.9, 0.7, 1, 0.5, 0], vowels: [EH, UH, EH], breath: [0.7, 0.9], rough: 0.16, fry: [0.6, 0.85], flutter: [31, 0.8], wet: [8, 14], drive: 6, body: 0.3 })),
  'dog.alert': takes('dog', 3, r => ({ dur: r(0.5, 0.58), pitch: [230, 330, 210, 140, 260, 340, 200], amp: [0.2, 1, 0.25, 0.02, 0.6, 1, 0.1, 0], vowels: [AH, AE, UH, AH, AE, UH], breath: [0.5, 0.7, 0.6], rough: 0.13, fry: [0.35, 0.6], flutter: [52, 0.4], wet: [6], drive: 7, body: 0.25 })),
  'dog.attack': takes('dog', 3, r => ({ dur: r(0.34, 0.4), pitch: [190, 330, 290, 150], amp: [0.3, 1, 0.9, 0], vowels: [EH, AE, AH], breath: [0.6, 0.9], rough: 0.15, fry: [0.4, 0.7], flutter: [44, 0.6], wet: [8], drive: 8, body: 0.25 })),
  'dog.hurt': takes('dog', 2, r => ({ dur: r(0.24, 0.3), pitch: [620, 940, 700], amp: [0.6, 1, 0], vowels: [EE, AE, EH], breath: [0.3, 0.7], rough: 0.07, fry: [0.1, 0.3], wet: [3], drive: 4, body: 0.05 })),
  'dog.death': takes('dog', 1, () => ({ dur: 0.95, pitch: [820, 940, 600, 420, 300], amp: [0.8, 1, 0.5, 0.35, 0.1, 0], vowels: [EE, AE, EE, UH], breath: [0.3, 0.8, 1.4], voiced: [1, 0.9, 0.4], rough: 0.08, fry: [0.1, 0.6], wet: [3, 12], drive: 4, body: 0.08 })),
  // The big soldier. All of it stays inside the helmet: a deep voice with the top cut off, and the room is his own breath.
  'armor.roar': takes('armor', 2, r => ({ dur: r(1.5, 1.7), pitch: [58, 82, 104, 98, 84, 56], amp: [0, 0.7, 1, 0.9, 0.7, 0.3, 0], vowels: [OH, OH, AH, OH, UH], breath: [0.7, 0.9, 1.2], rough: 0.09, fry: [0.35, 0.5, 0.7], flutter: [19, 0.6], wet: [6, 12], drive: 8, dark: 430, body: 0.65, sub: 0.05, tail: 0.5 })),
  'armor.charge': takes('armor', 2, () => ({ dur: 1.1, pitch: [62, 74, 92, 118, 126], amp: [0.1, 0.8, 0.9, 1, 1, 0], vowels: [MM, OH, OH, AH], breath: [0.6, 1], rough: 0.09, fry: [0.4, 0.5], flutter: [26, 0.65], wet: [6], drive: 9, dark: 460, body: 0.65, sub: 0.05 })),
  'armor.chase': takes('armor', 3, r => ({ dur: r(1.3, 1.7), pitch: [54, 66, 60, 62, 50], amp: [0, 0.8, 0.2, 0.9, 0.3, 0], vowels: [MM, OH, UH, MM], breath: [1.1, 1.4, 1.2], voiced: [0.5, 0.8, 0.4], rough: 0.08, fry: [0.5, 0.75], flutter: [12, 0.6], wet: [8, 14], drive: 4.5, dark: 420, body: 0.65, sub: 0.04, tail: 0.3 })),
  'armor.idle': takes('armor', 2, r => ({ dur: r(1.9, 2.3), pitch: [50, 56, 52, 46], amp: [0, 0.8, 0.1, 0.05, 0.7, 0], vowels: [MM, UH, MM], breath: [1.6, 1.8, 1.5], voiced: [0.25, 0.4, 0.2], rough: 0.08, fry: [0.6, 0.85], wet: [8, 16], drive: 2.6, dark: 420, body: 0.65, tail: 0.3 })),
  'armor.alert': takes('armor', 1, () => ({ dur: 1.1, pitch: [56, 90, 102, 74], amp: [0, 0.9, 1, 0.6, 0], vowels: [MM, OH, AH, OH], breath: [0.8, 1.1], rough: 0.09, fry: [0.4, 0.65], flutter: [18, 0.6], wet: [8], drive: 7, dark: 440, body: 0.65, sub: 0.05 })),
  'armor.attack': takes('armor', 2, r => ({ dur: r(0.7, 0.8), pitch: [62, 92, 116, 78], amp: [0.1, 0.7, 1, 0.6, 0], vowels: [MM, OH, AH, OH], breath: [0.7, 1.1], rough: 0.09, fry: [0.35, 0.6], flutter: [24, 0.6], wet: [6], drive: 8, dark: 460, body: 0.65, sub: 0.05 })),
  'armor.hurt': takes('armor', 2, r => ({ dur: r(0.4, 0.5), pitch: [118, 104, 72, 58], amp: [0.8, 1, 0.5, 0], vowels: [AH, OH, MM], breath: [0.8, 1.1], rough: 0.08, fry: [0.25, 0.6], wet: [10], drive: 6, dark: 480, body: 0.6, sub: 0.04 })),
  'armor.death': takes('armor', 1, () => ({ dur: 3.4, pitch: [112, 118, 96, 78, 66, 58, 50, 44], amp: [0.8, 1, 0.85, 0.6, 0.5, 0.2, 0.4, 0.1, 0.25, 0], vowels: [AH, OH, OH, UH, MM, MM], breath: [0.7, 1, 1.4, 1.8], voiced: [1, 0.9, 0.6, 0.3], rough: 0.1, fry: [0.3, 0.6, 0.9], flutter: [13, 0.6], wet: [8, 24, 50], drive: 6, dark: 440, body: 0.65, sub: 0.05, tail: 0.8 })),
  // Somebody who is ill, and then no longer somebody
  'person.cough': takes('person', 3, r => ({ dur: r(0.85, 1), pitch: [190, 150, 180, 140, 160, 120], amp: [0, 1, 0.05, 0.02, 0.85, 0.05, 0.02, 0.6, 0.05, 0], vowels: [UH, AH, UH, UH], breath: [1.4, 1.1, 1.5], voiced: [0.4, 0.5, 0.2, 0.45, 0.2], rough: 0.12, fry: [0.3, 0.5], wet: [10, 20], drive: 3, body: 0.3 })),
  'person.choke': takes('person', 2, r => ({ dur: r(0.8, 0.95), pitch: [170, 220, 180, 240, 150], amp: [0, 0.8, 0.1, 1, 0.15, 0.7, 0], vowels: [UH, EH, UH, OH], breath: [1.1, 0.8, 1.4], voiced: [0.4, 0.8, 0.3, 0.9, 0.3], rough: 0.13, fry: [0.4, 0.7], flutter: [27, 0.6], wet: [14, 26], drive: 3.4, body: 0.3 })),
  'person.turn': takes('person', 2, () => ({ dur: 1.7, pitch: [210, 330, 360, 280, 190, 120, 92, 80], amp: [0.3, 0.9, 1, 0.9, 0.8, 0.75, 0.6, 0.3, 0], vowels: [EH, AH, AH, UH, OH, UH], breath: [0.5, 0.4, 0.7, 0.9, 0.8], rough: 0.09, fry: [0.1, 0.25, 0.55, 0.75, 0.8], flutter: [31, 0.55], wet: [6, 14, 26], drive: 5, body: 0.4, tail: 0.35 })),

  // Feet
  'step.walker': hits(4, r => [{ dur: 0.13, gain: 0.6, tone: [r(105, 120), 52] }, { dur: 0.1, gain: 1.1, noise: [r(420, 520), 220] }, { dur: 0.04, gain: 0.7, noise: [r(1300, 1700), 900] }]),
  'step.drag': hits(4, r => [{ dur: r(0.52, 0.6), gain: 0.7, noise: [r(700, 900), r(1200, 1600)], q: 0.7, attack: 0.45, grit: 0.85 }, { dur: 0.5, gain: 0.5, noise: [260, 320], attack: 0.5, grit: 0.5 }, { at: 0.5, dur: 0.09, gain: 0.35, tone: [90, 55] }], { level: 0.16, fadeIn: 0.02 }),
  'step.soleA': hits(3, r => [{ dur: 0.014, gain: 1, noise: [r(3200, 3900), 2500] }, { dur: 0.06, gain: 0.8, noise: [r(1150, 1350), 700], q: 1.4 }, { dur: 0.06, gain: 0.5, tone: [r(165, 185), 95] }]),
  'step.soleB': hits(3, r => [{ dur: 0.02, gain: 0.45, noise: [r(1700, 2000), 1400] }, { at: 0.009, dur: 0.075, gain: 0.8, noise: [r(720, 860), 420], q: 1.4 }, { at: 0.009, dur: 0.075, gain: 0.6, tone: [r(120, 135), 70] }]),
  'step.brute': hits(3, r => [{ dur: 0.24, gain: 0.8, tone: [r(92, 104), 38] }, { dur: 0.16, gain: 1.2, noise: [r(320, 400), 130] }, { dur: 0.06, gain: 0.7, noise: [r(900, 1200), 500] }], { room: 0.1, tail: 0.1 }),
  'step.boss': hits(3, r => [{ dur: 0.34, gain: 0.9, tone: [r(78, 88), 30] }, { dur: 0.22, gain: 1.2, noise: [r(260, 320), 100] }, { dur: 0.03, gain: 0.9, noise: [r(1500, 1900), 1000] }, { at: 0.07, dur: 0.09, gain: 0.5, noise: [700, 400] }], { room: 0.14, tail: 0.18 }),

  // Hits and swings
  flesh: hits(4, r => [{ dur: 0.02, gain: 0.8, noise: [r(1800, 2400), 1200] }, { dur: 0.11, gain: 1, noise: [r(800, 1000), 260], q: 1.1 }, { dur: 0.09, gain: 0.8, tone: [r(150, 180), 58] }, { at: 0.035, dur: 0.1, gain: 0.5, noise: [r(1200, 1500), 500], q: 3, grit: 0.9 }]),
  pipe: hits(3, r => [{ dur: 0.012, gain: 0.7, noise: [r(2600, 3200), 1800] }, { dur: 0.17, gain: 0.9, tone: [r(120, 140), 42] }, { dur: 0.14, gain: 1.3, noise: [r(620, 760), 200], q: 1 }, { at: 0.02, dur: 0.05, gain: 0.6, noise: [r(1900, 2400), 1300], q: 2.5, grit: 1 }, { at: 0.05, dur: 0.14, gain: 0.45, noise: [1100, 420], q: 3, grit: 0.95 }]),
  head: hits(3, r => [{ dur: 0.01, gain: 1.8, noise: [r(4200, 5200), 3500] }, { at: r(0.008, 0.012), dur: 0.012, gain: 1.4, noise: [r(2800, 3400), 2400], q: 2 }, { at: r(0.022, 0.028), dur: 0.014, gain: 1.1, noise: [r(3600, 4300), 2600], q: 2 }, { dur: 0.045, gain: 0.9, tone: [r(980, 1150), 820] }, { dur: 0.09, gain: 0.9, tone: [r(170, 200), 60] }, { at: 0.03, dur: 0.2, gain: 0.7, noise: [r(1500, 1900), 380], q: 1.8, grit: 0.9 }], { level: 0.2 }),
  // The hospital: a spark, a machine that runs, a switch, and the bell over an office door.
  zap: hits(3, r => [0, 1, 2, 3, 4].map(i => { const at = i * r(0.03, 0.07); return { at, dur: r(0.02, 0.05), gain: 1 - i * 0.12, noise: [r(3800, 5200), r(1600, 2400)] as [number, number], q: 1.6, grit: 0.7 }; }), { level: 0.2 }),
  hum: hits(1, () => [{ dur: 4, gain: 0.8, tone: [58, 56], attack: 0.3 }, { dur: 4, gain: 0.35, tone: [117, 114], attack: 0.3 }], { level: 0.12 }),
  click: hits(2, r => [{ dur: 0.02, gain: 1, noise: [r(2600, 3200), 1500], q: 1.4 }, { at: 0.05, dur: 0.025, gain: 0.7, noise: [r(1700, 2100), 1100], q: 1.4 }], { level: 0.2 }),
  'door.bell': hits(1, () => Array.from({ length: 12 }, (_, i) => ({ at: i * 0.07, dur: 0.12, gain: 0.9, tone: [1520, 1500] as [number, number] })), { level: 0.22 }),
  swish: hits(3, r => [{ dur: r(0.2, 0.24), gain: 1, noise: [r(650, 800), r(2300, 2900)], q: 1.3, attack: 0.55 }, { at: 0.05, dur: 0.14, gain: 0.4, noise: [3200, 4200], attack: 0.5 }], { level: 0.16, fadeIn: 0.01 }),
  claw: hits(3, r => [{ dur: 0.1, gain: 0.9, tone: [r(135, 160), 55] }, { dur: 0.05, gain: 0.8, noise: [r(900, 1100), 500] }, { at: 0.012, dur: 0.04, gain: 0.7, noise: [r(3000, 3600), 2200], q: 1.5 }, { at: 0.042, dur: 0.045, gain: 0.6, noise: [r(2600, 3100), 1900], q: 1.5 }, { at: 0.075, dur: 0.07, gain: 0.5, noise: [r(2100, 2600), 1300], q: 1.5, grit: 0.7 }]),
  fall: hits(3, r => [{ dur: 0.2, gain: 0.8, tone: [r(100, 115), 42] }, { dur: 0.18, gain: 1.3, noise: [r(420, 520), 150] }, { at: r(0.1, 0.15), dur: 0.1, gain: 0.5, tone: [130, 70] }, { at: r(0.1, 0.15), dur: 0.08, gain: 0.5, noise: [900, 400] }, { at: 0.02, dur: 0.3, gain: 0.25, noise: [1600, 900], grit: 0.8 }], { room: 0.1, tail: 0.1 }),
  crumple: hits(1, () => [{ dur: 0.5, gain: 1, tone: [84, 28] }, { dur: 0.32, gain: 1.4, noise: [340, 100] }, { at: 0.16, dur: 0.25, gain: 0.8, tone: [92, 42] }, { at: 0.16, dur: 0.12, gain: 0.5, noise: [700, 300] }, { at: 0.2, dur: 0.12, gain: 0.2, noise: [4200, 3600], q: 5, grit: 0.9 }], { room: 0.14, tail: 0.3 }),
  pound: hits(3, r => [{ dur: 0.18, gain: 0.8, tone: [r(112, 128), 54] }, { dur: 0.09, gain: 0.9, tone: [r(205, 230), 190] }, { dur: 0.06, gain: 0.45, tone: [r(355, 400), 340] }, { dur: 0.06, gain: 0.8, noise: [r(620, 760), 380] }, { at: 0.045, dur: 0.07, gain: 0.18, noise: [2600, 2300], q: 4, grit: 0.8 }], { room: 0.12, tail: 0.12 }),
  /** Three dull brass taps in 0.2 s, dry. */
  keys: hits(1, () => [[0, 1, 1], [0.055, 0.8, 1.07], [0.115, 0.5, 0.94]].flatMap(([at, g, k]) => [
    { at, dur: 0.008, gain: g * 0.6, noise: [4600, 3800] as [number, number], q: 1.5 },
    ...[[1720, 1, 0.075], [2610, 0.75, 0.06], [3380, 0.55, 0.05], [4890, 0.3, 0.035]].map(([f, a, d]) => ({ at, dur: d, gain: g * a * 0.5, tone: [f * k, f * k * 0.998] as [number, number] })),
  ]), { level: 0.2, tail: 0.01 }),
  /** An old lift bell on a stand: the clapper, then a long brass hum. */
  /** The small one: three quick strokes, each before the last has died away. */
  handbell: hits(1, () => [0, 0.15, 0.31].flatMap((at, i) => [[1190, 1, 1.5], [2390, 0.55, 1], [3180, 0.4, 0.6], [4720, 0.25, 0.35]].flatMap(([f, a, d]) => [
    { at, dur: d, gain: a * (0.5 - i * 0.06), tone: [f * (1 + i * 0.002), f] as [number, number] }, { at, dur: 0.01, gain: 0.3, noise: [6000, 4200] as [number, number], q: 1.4 }])), { level: 0.16, room: 0.2, tail: 0.3 }),
  bell: hits(1, () => [
    { dur: 0.012, gain: 0.8, noise: [5200, 3600], q: 1.2 },
    ...[[312, 0.55, 2.4], [622, 1, 2], [746, 0.6, 1.5], [935, 0.45, 1.1], [1248, 0.6, 0.9], [1866, 0.3, 0.5], [2590, 0.22, 0.28]].flatMap(([f, a, d]) => [
      { dur: d, gain: a * 0.5, tone: [f, f] as [number, number] }, { dur: d * 0.9, gain: a * 0.25, tone: [f * 1.004, f * 1.004] as [number, number] }]),
  ], { room: 0.12, tail: 0.3 }),
  /** Wet, heavy and with water in the boots. */
  'step.hulk': hits(3, r => [{ dur: 0.36, gain: 0.9, tone: [r(70, 80), 28] }, { dur: 0.2, gain: 1.1, noise: [r(300, 360), 110] }, { at: 0.05, dur: 0.24, gain: 0.7, noise: [r(1300, 1700), 420], q: 2.4, grit: 0.9 }, { at: 0.16, dur: 0.14, gain: 0.4, noise: [900, 1500], q: 3, grit: 1 }], { room: 0.14, tail: 0.18 }),
  /** Boots, and the plates that knock together over them. */
  'step.armor': hits(3, r => [{ dur: 0.3, gain: 0.9, tone: [r(80, 92), 32] }, { dur: 0.18, gain: 1.1, noise: [r(300, 380), 120] }, { at: 0.05, dur: 0.06, gain: 0.35, tone: [r(520, 640), 500] }, { at: 0.055, dur: 0.03, gain: 0.5, noise: [r(2100, 2700), 1500], q: 2.4 }, { at: r(0.12, 0.16), dur: 0.05, gain: 0.22, tone: [r(780, 900), 760] }], { room: 0.12, tail: 0.14 }),
  /** A bullet that a steel plate sends somewhere else: the knock, the plate that rings, and the whine as it goes. */
  clang: hits(4, r => { const f = r(620, 860); return [{ dur: 0.012, gain: 1.5, noise: [r(4200, 5200), 2600] }, ...[[1, 0.8, 0.34], [2.31, 0.6, 0.24], [3.87, 0.4, 0.16], [5.4, 0.22, 0.1]].map(([k, a, d]) => ({ dur: d, gain: a, tone: [f * k, f * k * 0.992] as [number, number] })), { dur: 0.1, gain: 0.7, tone: [r(190, 230), 110] as [number, number] }, { at: 0.02, dur: r(0.2, 0.34), gain: 0.26, tone: [r(2700, 3600), r(1200, 1700)] as [number, number] }]; }, { room: 0.1, tail: 0.1 }),
  /** The bottom edge of the shield over asphalt. */
  scrape: hits(3, r => [{ dur: r(0.95, 1.15), gain: 1, noise: [r(1700, 2100), r(2300, 2800)], q: 3.2, attack: 0.3, grit: 1 }, { dur: 1, gain: 0.55, noise: [r(620, 760), r(800, 940)], q: 2.2, attack: 0.35, grit: 0.9 }, { at: 0.1, dur: 0.8, gain: 0.3, tone: [r(1180, 1320), r(1380, 1560)], attack: 0.4, grit: 1 }, { at: 0.15, dur: 0.75, gain: 0.16, tone: [r(2900, 3200), r(3300, 3700)], attack: 0.5, grit: 1 }], { room: 0.14, tail: 0.15, fadeIn: 0.03, level: 0.17 }),
  /** The flat of the shield, with all of him behind it. */
  bash: hits(2, r => [{ dur: 0.4, gain: 1.2, tone: [r(98, 112), 34] }, { dur: 0.16, gain: 1.4, noise: [r(700, 860), 180] }, { dur: 0.015, gain: 1.2, noise: [3600, 2200] }, { dur: 0.42, gain: 0.5, tone: [r(290, 330), 284] }, { dur: 0.3, gain: 0.35, tone: [r(700, 780), 690] }, { at: 0.03, dur: 0.2, gain: 0.3, noise: [2300, 1500], q: 3, grit: 1 }], { room: 0.14, tail: 0.25, level: 0.24 }),
  /** Nobody on the other end, for a long time now. */
  static: hits(3, r => [{ dur: 0.03, gain: 1.1, noise: [2400, 1700], q: 1.4 }, { at: 0.04, dur: r(0.8, 1.3), gain: 0.8, noise: [r(1900, 2300), r(1600, 2000)], q: 1.2, attack: 0.06, grit: 1 }, { at: r(0.3, 0.45), dur: 0.16, gain: 0.3, tone: [r(420, 520), r(300, 380)], attack: 0.3, grit: 0.9 }, { at: r(0.55, 0.7), dur: 0.2, gain: 0.26, tone: [r(360, 440), r(240, 320)], attack: 0.3, grit: 0.9 }], { level: 0.12, tail: 0.02 }),
  /** Iron links running over one another. */
  chain: hits(3, r => [0, 1, 2, 3, 4, 5, 6].flatMap(i => { const at = i * r(0.05, 0.075), k = r(0.85, 1.2), g = 1 - i * 0.1; return [{ at, dur: 0.01, gain: g * 0.7, noise: [r(3000, 4200), 2400] as [number, number], q: 1.6 }, { at, dur: 0.07, gain: g * 0.4, tone: [930 * k, 925 * k] as [number, number] }, { at, dur: 0.05, gain: g * 0.3, tone: [2210 * k, 2200 * k] as [number, number] }]; }), { level: 0.18, tail: 0.03, room: 0.08 }),
  /** Both fists on the ground, and the water that jumps out of it. */
  slam: hits(2, r => [{ dur: 0.6, gain: 1.1, tone: [r(82, 92), 26] }, { dur: 0.36, gain: 1.5, noise: [r(420, 520), 90] }, { dur: 0.03, gain: 1, noise: [2400, 1500] }, { at: 0.07, dur: 0.5, gain: 0.6, noise: [r(1500, 1900), 500], attack: 0.15, grit: 0.7 }], { room: 0.16, tail: 0.35, level: 0.24 }),
  /** A breath drawn in where there should not be one. */
  gasp: takes('walker', 3, r => ({ dur: r(0.62, 0.72), pitch: [70, 84, 110], amp: [0, 0.35, 0.7, 1, 0.5, 0], vowels: [OH, UH, EH, EH], breath: [1.4, 1.7, 1.9], voiced: [0.15, 0.1, 0.2], rough: 0.14, fry: [0.9, 0.8], flutter: [19, 0.6], wet: [40, 70, 30], drive: 3, body: 0.2 })),
  /** Up it comes, and down it lands. */
  spit: hits(2, r => [{ dur: 0.3, gain: 1.2, noise: [r(500, 620), r(1500, 1900)], q: 1.2, attack: 0.2, grit: 0.7 }, { dur: 0.22, gain: 0.8, tone: [r(130, 150), 70] }, { at: 0.08, dur: 0.3, gain: 0.7, noise: [1100, 420], q: 3, grit: 1 }], { room: 0.1, tail: 0.1 }),
  splat: hits(3, r => [{ dur: 0.05, gain: 1, noise: [r(1500, 2000), 700] }, { dur: 0.16, gain: 0.9, tone: [r(140, 170), 60] }, { at: 0.03, dur: 0.34, gain: 0.8, noise: [r(900, 1200), 380], q: 3, grit: 1 }], { tail: 0.05 }),
  burst: hits(2, r => [{ dur: 0.03, gain: 1.4, noise: [2600, 1500] }, { dur: 0.4, gain: 1.1, tone: [r(105, 120), 32] }, { dur: 0.35, gain: 1.4, noise: [r(620, 760), 160] }, { at: 0.06, dur: 0.6, gain: 0.8, noise: [r(1300, 1700), 420], q: 2.6, grit: 1 }], { room: 0.14, tail: 0.25, level: 0.24 }),
  /** Out of the water, or into it. */
  splash: hits(2, r => [{ dur: 0.7, gain: 1.1, noise: [r(900, 1200), r(1900, 2500)], q: 0.7, attack: 0.12, grit: 0.4 }, { dur: 0.3, gain: 0.9, tone: [r(110, 130), 44] }, { at: 0.25, dur: 0.6, gain: 0.5, noise: [2300, 1200], q: 1.2, attack: 0.2, grit: 0.9 }], { room: 0.08, tail: 0.1 }),
  /** Skin that has held for too long. */
  tear: hits(1, r => [...[0.1, 0.34, 0.52, 0.74].map((at, i) => ({ at, dur: 0.24, gain: 0.8 + i * 0.12, noise: [r(1500, 2100), 700] as [number, number], q: 1.6, attack: 0.5, grit: 1 })), { at: 0.95, dur: 0.5, gain: 1.5, noise: [900, 200] as [number, number], q: 1 }, { at: 0.95, dur: 0.45, gain: 1, tone: [110, 34] as [number, number] }, { at: 1.05, dur: 0.6, gain: 0.7, noise: [1500, 420] as [number, number], q: 3, grit: 1 }], { room: 0.14, tail: 0.3 }),
  'step.claw': hits(3, r => [{ dur: 0.012, gain: 1, noise: [r(3000, 3700), 2400] }, { at: 0.006, dur: 0.05, gain: 0.8, noise: [r(800, 1000), 480], q: 1.4 }, { at: 0.07, dur: 0.012, gain: 0.7, noise: [r(2800, 3500), 2200] }, { at: 0.075, dur: 0.05, gain: 0.6, noise: [r(700, 900), 420], q: 1.4 }]),
  'step.palm': hits(3, r => [{ dur: 0.05, gain: 0.9, noise: [r(1000, 1250), 520], q: 1.2 }, { dur: 0.07, gain: 0.7, tone: [r(130, 150), 72] }, { at: 0.05, dur: 0.07, gain: 0.35, noise: [2400, 3000], q: 2, grit: 0.8 }]),
  'step.wet': hits(3, r => [{ dur: 0.15, gain: 0.7, tone: [r(96, 110), 46] }, { dur: 0.1, gain: 0.9, noise: [r(460, 560), 200] }, { at: 0.04, dur: 0.18, gain: 0.8, noise: [r(1400, 1800), 520], q: 2.6, grit: 1 }], { tail: 0.03 }),
  // ---- the soldier's own things ----
  casing: hits(5, r => { const f = r(3400, 4700); return [0, r(0.11, 0.15), r(0.21, 0.25), r(0.28, 0.32)].flatMap((at, i) => [{ at, dur: 0.06 - i * 0.008, gain: 0.7 / (i + 1), tone: [f * (1 + i * 0.03), f * 0.98] as [number, number] }, { at, dur: 0.012, gain: 0.5 / (i + 1), noise: [5200, 3800] as [number, number] }]); }),
  'rifle.tail': hits(3, r => [{ dur: 0.9, gain: 1, noise: [r(900, 1200), 170], q: 0.5, attack: 0.02 }, { at: 0.16, dur: 0.6, gain: 0.45, noise: [r(600, 800), 200], q: 0.6, attack: 0.08 }, { at: 0.36, dur: 0.6, gain: 0.25, noise: [r(500, 640), 160], q: 0.6, attack: 0.1 }], { room: 0.16, tail: 0.25, level: 0.13 }),
  'mag.out': hits(3, r => [{ dur: 0.02, gain: 1, noise: [r(2600, 3200), 1800], q: 2 }, { at: 0.03, dur: 0.16, gain: 0.5, noise: [r(1300, 1700), 2600], q: 1.6, attack: 0.4, grit: 0.6 }, { at: 0.17, dur: 0.03, gain: 0.5, tone: [r(420, 520), 240] }]),
  'mag.in': hits(3, r => [{ dur: 0.09, gain: 0.5, noise: [1500, 2600], q: 1.5, attack: 0.5, grit: 0.5 }, { at: 0.1, dur: 0.025, gain: 1.3, noise: [r(1900, 2300), 1100], q: 1.6 }, { at: 0.1, dur: 0.07, gain: 0.9, tone: [r(230, 280), 110] }]),
  bolt: hits(3, r => [{ dur: 0.09, gain: 0.7, noise: [r(1700, 2100), 3000], q: 2, attack: 0.3, grit: 0.4 }, { at: 0.11, dur: 0.02, gain: 1.3, noise: [r(2800, 3400), 1500], q: 1.5 }, { at: 0.115, dur: 0.06, gain: 0.7, tone: [r(360, 430), 180] }]),
  sling: hits(3, r => [{ dur: 0.2, gain: 0.6, noise: [r(1100, 1500), 2300], attack: 0.4, grit: 0.8 }, { at: 0.13, dur: 0.02, gain: 0.8, noise: [r(2500, 3300), 1800], q: 2.5 }, { at: 0.2, dur: 0.05, gain: 0.7, tone: [r(260, 320), 150] }]),
  draw: hits(2, r => [{ dur: 0.24, gain: 0.7, noise: [r(2600, 3100), 6200], q: 3, attack: 0.5 }, { at: 0.2, dur: 0.3, gain: 0.35, tone: [r(3900, 4300), 3800] }]),
  wrap: hits(3, r => [{ dur: 0.34, gain: 1, noise: [r(2100, 2600), 1300], q: 1, attack: 0.3, grit: 1 }, { at: 0.5, dur: 0.22, gain: 0.7, noise: [1500, 2300], q: 1, attack: 0.5, grit: 0.9 }, { at: 0.85, dur: 0.24, gain: 0.7, noise: [1400, 2200], q: 1, attack: 0.5, grit: 0.9 }]),
  zip: hits(2, r => [{ dur: 0.45, gain: 1, noise: [r(1700, 2000), 4300], q: 2.4, attack: 0.2, grit: 1 }, { at: 0.5, dur: 0.06, gain: 0.8, noise: [900, 500] }]),
  boom: hits(2, r => [{ dur: 0.02, gain: 1.6, noise: [3800, 2200] }, { dur: 1.5, gain: 1.8, tone: [r(74, 84), 24] }, { dur: 0.9, gain: 2, noise: [r(800, 1000), 90], q: 0.5 }, { at: 0.12, dur: 1.8, gain: 0.6, noise: [420, 120], q: 0.5, attack: 0.08 }, { at: 0.35, dur: 1.1, gain: 0.5, noise: [r(2200, 2700), 1100], q: 1.4, attack: 0.2, grit: 1 }], { room: 0.14, tail: 0.3 }),
  /** Somebody lets go of a button on the other end. */
  radio: hits(3, r => [{ dur: 0.09, gain: 1, noise: [r(1700, 2100), 1500], q: 1.1 }, { at: 0.02, dur: 0.05, gain: 0.4, tone: [1180, 1180] }, { at: 0.09, dur: 0.16, gain: 0.45, noise: [2300, 1900], q: 1.4, grit: 0.8 }], { level: 0.12 }),
  // ---- the city, a few streets away ----
  shots: hits(4, r => { const gap = r(0.085, 0.12), n = 3 + Math.floor(r(0, 3)); return Array.from({ length: n }, (_, i) => [{ at: i * gap, dur: 0.05, gain: 0.9, noise: [r(1100, 1500), 500] as [number, number] }, { at: i * gap, dur: 0.24, gain: 0.7, noise: [r(420, 560), 130] as [number, number], q: 0.6 }]).flat().concat([{ at: n * gap, dur: 0.9, gain: 0.35, noise: [330, 110], q: 0.6 }]); }, { room: 0.2, tail: 0.3 }),
  glass: hits(3, r => [{ dur: 0.02, gain: 1.2, noise: [5200, 3000] }, ...Array.from({ length: 13 }, (_, i) => ({ at: 0.03 + i * r(0.035, 0.07), dur: r(0.05, 0.13), gain: 0.6 * (1 - i / 16), tone: [r(2300, 5600), r(2200, 5200)] as [number, number] })), { at: 0.05, dur: 0.6, gain: 0.5, noise: [6200, 3600], q: 1.2, grit: 1 }], { room: 0.12, tail: 0.2 }),
  /** Steel that is carrying more than it was built for. */
  groan: hits(3, r => { const f = r(62, 88); return [{ dur: 2.6, gain: 1, tone: [f, f * r(0.72, 0.85)], attack: 0.45, grit: 0.5 }, { at: 0.2, dur: 2.2, gain: 0.55, tone: [f * 2.76, f * 2.2], attack: 0.5, grit: 0.8 }, { at: 0.5, dur: 1.6, gain: 0.35, tone: [f * 5.4, f * 4.1], attack: 0.5, grit: 1 }, { at: 1.1, dur: 1.2, gain: 0.4, noise: [700, 260], q: 2.4, attack: 0.3, grit: 1 }]; }, { room: 0.2, tail: 0.4 }),
  alarm: hits(1, () => Array.from({ length: 12 }, (_, i) => ({ at: i * 0.34, dur: 0.3, gain: 0.5, tone: (i % 2 ? [740, 735] : [960, 955]) as [number, number], attack: 0.04 })), { room: 0.2, tail: 0.3 }),
  siren: hits(1, () => Array.from({ length: 6 }, (_, i) => ({ at: i * 1.3, dur: 1.32, gain: 0.6, tone: (i % 2 ? [1040, 610] : [610, 1040]) as [number, number], attack: 0.5 })), { room: 0.2, tail: 0.5 }),
  // ---- boots ----
  'step.stone': hits(5, r => [{ dur: 0.018, gain: 1, noise: [r(1500, 2100), 900], q: 1 }, { dur: 0.08, gain: 0.8, tone: [r(110, 140), 58] }, { at: 0.05, dur: 0.05, gain: 0.35, noise: [r(2300, 3000), 1600], q: 1.2, grit: 0.7 }]),
  'step.grass': hits(5, r => [{ dur: 0.13, gain: 0.9, noise: [r(2500, 3300), 1400], q: 0.8, attack: 0.25, grit: 0.9 }, { dur: 0.09, gain: 0.7, tone: [r(80, 96), 46] }]),
  'step.tile': hits(5, r => [{ dur: 0.012, gain: 1, noise: [r(2600, 3300), 1700], q: 1.4 }, { dur: 0.06, gain: 0.8, tone: [r(170, 210), 88] }, { at: 0.045, dur: 0.02, gain: 0.4, noise: [3600, 2400], q: 1.6 }], { room: 0.08, tail: 0.1 }),
  // ---- things that never stop ----
  'loop.fire': [(seed) => bed(seed, 7, 'fire')],
  'loop.city': [(seed) => bed(seed, 11, 'city')],
  'loop.jet': [(seed) => stream(seed, 6, 'jet')],
  'loop.pool': [(seed) => stream(seed, 9, 'pool')],
  'tower.break': [(seed) => ruin(seed, false)],
  'tower.land': [(seed) => ruin(seed, true)],
  /** A door that somebody opens slowly, so as not to be heard. */
  creak: hits(3, r => { const f = r(250, 330); let at = 0; return Array.from({ length: 22 }, (_, i) => { at += r(0.035, 0.05) + 0.03 * Math.sin(i / 21 * Math.PI); const k = f * (1 + i * 0.022 + r(-0.02, 0.02)); return [{ at, dur: 0.05, gain: 0.55, tone: [k, k * 0.985] as [number, number] }, { at, dur: 0.035, gain: 0.5, noise: [k * 5, k * 4.4] as [number, number], q: 6 }]; }).flat(); }, { level: 0.2, room: 0.25, tail: 0.3 }),
  /** A joint giving way. */
  crack: hits(4, r => [{ dur: 0.012, gain: 1.6, noise: [r(2300, 3300), 1700], q: 2 }, { at: r(0.02, 0.035), dur: 0.016, gain: 1.1, noise: [r(1500, 2100), 1200], q: 2.4 }, { at: r(0.05, 0.075), dur: 0.02, gain: 0.8, noise: [r(1900, 2600), 1300], q: 2.4 }, { dur: 0.05, gain: 0.6, tone: [r(230, 300), 120] }], { level: 0.18 }),
};
export const soundNames = Object.keys(recipes);

const bank = new Map<string, AudioBuffer[]>(); // shared by every run in this page
/** `then` takes the finished sound instead of the bank: for one that is only played once. */
interface Job { name: string; render: Render; then?: (data: Float32Array) => void }
const jobs: Job[] = [];
let queued = false, building = false;
function store(name: string, data: Float32Array) {
  const buffer = new AudioBuffer({ length: data.length, sampleRate: RATE, numberOfChannels: 1 });
  buffer.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
  bank.set(name, [...(bank.get(name) ?? []), buffer]);
}
/** Longest single stretch spent rendering, in ms, and takes still to do. Read by the tests. */
export const buildStats = { worst: 0, total: 0, seconds: 0, left: 0 };
export const soundTakes = (name: string) => bank.get(name) ?? [];
/** Render in slices of a few milliseconds between frames, so starting a run never hitches. */
function buildSlice() {
  const t = performance.now();
  while (jobs.length && performance.now() - t < 2.5) {
    const r = jobs[0].render.next();
    if (!r.done) continue;
    const job = jobs.shift()!; if (job.then) job.then(r.value); else { store(job.name, r.value); buildStats.seconds += r.value.length / RATE; }
  }
  const spent = performance.now() - t;
  buildStats.worst = Math.max(buildStats.worst, spent); buildStats.total += spent;
  buildStats.left = jobs.length;
  building = jobs.length > 0; if (building) setTimeout(buildSlice, 12);
}
/** Something that is needed now goes before everything that only will be. */
function rush(...list: Job[]) { jobs.unshift(...list); if (!building) { building = true; setTimeout(buildSlice, 0); } }
function buildBank() {
  if (queued) return;
  queued = true;
  let seed = 11;
  // First one take of everything, then the rest, so nothing is silent for long.
  const all = soundNames.flatMap(name => recipes[name].map((make, i) => ({ name, i, render: make(seed++) })));
  jobs.push(...all.filter(j => !j.i), ...all.filter(j => j.i));
  buildStats.left = jobs.length;
  building = true; setTimeout(buildSlice, 0);
}
/** Pull a missing sound to the front. Short ones are rendered on the spot (well under a millisecond), voices wait. */
function hurry(name: string): AudioBuffer[] | undefined {
  const i = jobs.findIndex(j => j.name === name);
  if (i < 0) return;
  const [job] = jobs.splice(i, 1);
  if (/^(walker|runner|brute|boss|screamer|hulk|person|listener|bilge|drowned|dog|armor|gasp|loop|tower)/.test(name)) { jobs.unshift(job); return; }
  let r = job.render.next();
  while (!r.done) r = job.render.next();
  store(name, r.value);
  return bank.get(name);
}

/**
 * Recordings by other people, credited in public/sfx/CREDITS.txt and on the credits screen: how many takes there are of each.
 * They lie over the rendered sounds, never in place of them, so the game is whole while they load or if they never do.
 */
export const RECORDED: Record<string, number> = { breath: 6, crack: 4, laugh: 3, roar: 3, growl: 3, scream: 5, moan: 3, gate: 1, crows: 1, low: 4, sting: 4, wail: 2, puke: 1, stomp: 1, slime: 1, chomp: 1 };
const LOOPS: [string, string, number][] = [['rec.loop-condo', 'condo', 0.5], ['rec.loop-drip', 'condo', 0.3], ['rec.loop-street', 'street', 0.42], ['rec.loop-depot', 'depot', 0.4], ['rec.loop-deep', 'deep', 0.7], ['loop.city', 'city', 0.55], ['loop.fire', 'fire', 1.7], ['loop.jet', 'water', 1.5], ['loop.pool', 'pond', 1.3]];
/** What lies under which sound: its name, share of the gain, how often, and its rate. */
const UNDER: Record<string, [string, number, number, number?]> = {
  'hulk.roar': ['rec.roar', 0.6, 1, 0.68], 'hulk.charge': ['rec.growl', 0.5, 1, 0.7], 'hulk.death': ['rec.roar', 0.7, 1, 0.5], 'boss.roar': ['rec.roar', 0.5, 1, 0.85], 'boss.charge': ['rec.growl', 0.45, 1, 0.85],
  'brute.alert': ['rec.growl', 0.35, 0.7, 0.95], 'walker.idle': ['rec.moan', 0.45, 0.35, 0.86], 'walker.alert': ['rec.moan', 0.5, 0.5, 1], 'drowned.idle': ['rec.moan', 0.4, 0.4, 0.7],
  slam: ['rec.stomp', 0.8, 1, 0.8], spit: ['rec.puke', 0.6, 1], splat: ['rec.slime', 0.5, 1], crack: ['rec.crack', 0.8, 1], claw: ['rec.chomp', 0.4, 0.4],
};
let fetched = false;
/** One after another, so they never hold up the first frames. Tests hear the game without them unless they ask. */
async function fetchRecordings(c: AudioContext) {
  const q = new URLSearchParams(location.search); if (fetched || (q.has('test') && !q.has('sfx'))) return;
  fetched = true;
  const get = async (file: string, name: string) => {
    try { const r = await fetch(`sfx/${file}.mp3`); if (!r.ok) return; const b = await c.decodeAudioData(await r.arrayBuffer()); bank.set(name, [...(bank.get(name) ?? []), b]); } catch { /* the game does without it */ }
  };
  for (const [name] of LOOPS) if (name.startsWith('rec.')) await get(name.slice(4), name);
  for (const [name, n] of Object.entries(RECORDED)) for (let i = 1; i <= n; i++) await get(`${name}-${i}`, 'rec.' + name);
}

const RANK: Record<Mood, number> = { idle: 0, chase: 1, alert: 2, attack: 3, hurt: 4, roar: 5, charge: 6, death: 7 };
const LOUD: Record<Mood, number> = { idle: 0.6, chase: 0.8, alert: 0.95, attack: 0.9, charge: 1.05, hurt: 0.8, roar: 1.3, death: 0.85 };
interface Mouth { who: Speaker | null; rank: number; end: number; level: number; max: number; src: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode }
const heavy = (z: Speaker) => z.type === 'boss' || z.type === 'hulk' || z.type === 'armor';
/** Full at arm's length, about a third at 10 m, gone at max. */
const falloff = (d: number, max: number) => (1 - (d / max) ** 4) / (1 + (d / 6.2) ** 1.6);

/** One voice per transient sound source. Creature sounds play rendered buffers, the rest are live placeholders. */
export class AudioSys {
  ctx: AudioContext | null = null;
  volume = 0.7;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private talk!: GainNode;
  private ambient!: GainNode;
  private threat!: GainNode;
  private mix = { music: 0.75, sfx: 1, ambient: 0.8, voices: 0.8, mute: false };
  private yaw = 0;
  private breathT = 0;
  private lastThreat = -1;
  private noiseBuf!: AudioBuffer;
  private bossGain!: GainNode;
  private genGain!: GainNode;
  private hbT = 0;
  private bossOn = false;
  private bossNext = 0;
  private bossStep = 0;
  private lx = 0; private lz = 0;
  private bed!: GainNode;
  private loops = new Map<string, { gain: GainNode; next: number }>(); private at = '';
  readonly voiceCap = 24;
  private transientCount = 0;
  private shotUntil = 0;
  private shotFilter!: BiquadFilterNode;
  private shotBass!: OscillatorNode;
  private shotNoise!: GainNode;
  private shotBody!: GainNode;
  get voiceCount() {
    return this.transientCount + (this.ctx && this.ctx.currentTime < this.shotUntil ? 1 : 0);
  }
  peakVoices = 0;
  private reserve(source: AudioScheduledSourceNode) {
    this.transientCount++;
    this.peakVoices = Math.max(this.voiceCount, this.peakVoices);
    source.onended = () => { this.transientCount--; };
  }

  dispose() {
    if (this.ctx) void this.ctx.close().catch(() => {});
    this.ctx = null;
  }

  setPaused(paused: boolean) {
    const c = this.ctx;
    if (c) void (paused ? c.suspend() : c.resume()).catch(() => {});
  }

  init() {
    if (this.ctx) { this.setPaused(false); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx;
    this.master = c.createGain();
    this.music = c.createGain(); this.sfx = c.createGain(); this.ambient = c.createGain(); this.talk = c.createGain();
    for (const bus of [this.music, this.sfx, this.ambient, this.talk]) bus.connect(this.master);
    this.bed = c.createGain(); this.bed.connect(this.ambient);
    fetchRecordings(c);
    this.creatures = c.createGain(); this.creatures.connect(this.sfx);
    buildBank();
    this.applyMix();
    const comp = c.createDynamicsCompressor();
    this.master.connect(comp); comp.connect(c.destination);
    this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // One reusable placeholder voice. Retrigger its envelopes instead of building a graph per shot.
    const noise = c.createBufferSource();
    noise.buffer = this.noiseBuf; noise.loop = true;
    this.shotFilter = c.createBiquadFilter();
    this.shotBass = c.createOscillator();
    this.shotNoise = c.createGain(); this.shotBody = c.createGain();
    this.shotNoise.gain.value = this.shotBody.gain.value = 0;
    noise.connect(this.shotFilter).connect(this.shotNoise).connect(this.sfx);
    this.shotBass.connect(this.shotBody).connect(this.sfx);
    noise.start(); this.shotBass.start();

    // ambient drone: two detuned low saws through a slowly breathing lowpass, plus wind
    const dg = c.createGain(); dg.gain.value = 0.11;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140; lp.Q.value = 4;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.07;
    const lfoG = c.createGain(); lfoG.gain.value = 60;
    lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
    for (const f of [55, 55.6, 82.1]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); }
    lp.connect(dg); dg.connect(this.bed);
    this.threat = c.createGain(); this.threat.gain.value = 0;
    this.threat.connect(this.music);
    for (const f of [73.4, 74.1, 109.8]) {
      const note = c.createOscillator(); note.type = 'triangle'; note.frequency.value = f;
      note.connect(this.threat); note.start();
    }
    const wind = c.createBufferSource(); wind.buffer = this.noiseBuf; wind.loop = true;
    const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 0.6;
    const wg = c.createGain(); wg.gain.value = 0.018;
    const wl = c.createOscillator(); wl.frequency.value = 0.11; const wlg = c.createGain(); wlg.gain.value = 0.012;
    wl.connect(wlg); wlg.connect(wg.gain); wl.start();
    wind.connect(wf); wf.connect(wg); wg.connect(this.bed); wind.start();

    // generator hum (silent until the power comes on)
    this.genGain = c.createGain(); this.genGain.gain.value = 0;
    const g1 = c.createOscillator(); g1.type = 'square'; g1.frequency.value = 48;
    const g2 = c.createOscillator(); g2.type = 'sawtooth'; g2.frequency.value = 96.5;
    const gf = c.createBiquadFilter(); gf.type = 'lowpass'; gf.frequency.value = 260;
    g1.connect(gf); g2.connect(gf); gf.connect(this.genGain); this.genGain.connect(this.bed);
    g1.start(); g2.start();

    this.bossGain = c.createGain(); this.bossGain.gain.value = 0;
    this.bossGain.connect(this.music);
  }

  setMix(volume: number, music: number, sfx: number, ambient: number, voices: number, mute: boolean) {
    this.volume = volume; this.mix = { music, sfx, ambient, voices, mute };
    this.applyMix();
  }
  private applyMix() {
    if (!this.ctx) return;
    this.master.gain.value = this.mix.mute ? 0 : this.volume;
    this.music.gain.value = this.mix.music; this.ambient.gain.value = this.mix.ambient; this.sfx.gain.value = this.mix.sfx; this.talk.gain.value = this.mix.voices;
  }
  setListener(x: number, z: number, yaw = 0) {
    this.lx = x; this.lz = z; this.yaw = yaw;
    // Voices stay with their owners as they move and as the player turns.
    const c = this.ctx; if (!c || !this.mouths.length || c.currentTime < this.follow) return;
    this.follow = c.currentTime + 0.05;
    for (const m of this.mouths) {
      const w = m.who!, d = Math.hypot(w.x - x, w.z - z);
      m.gain.gain.setTargetAtTime(m.level * falloff(Math.min(d, m.max), m.max), c.currentTime, 0.04);
      m.pan.pan.setTargetAtTime(this.bearing(w.x, w.z, d), c.currentTime, 0.04);
    }
  }

  /** Distance falloff + crude stereo pan are computed by hand (cheap, no PannerNodes). */
  private spatial(x: number, z: number, gain: number, max = 28): GainNode | null {
    const c = this.ctx; if (!c || this.voiceCount >= this.voiceCap) return null;
    const d = Math.hypot(x - this.lx, z - this.lz);
    if (d > max) return null;
    const g = c.createGain();
    g.gain.value = gain * Math.min(1, 2.2 / (1 + d * 0.6)) * (1 - d / max);
    if (c.createStereoPanner) {
      const pan = c.createStereoPanner();
      pan.pan.value = ((x - this.lx) * Math.cos(this.yaw) - (z - this.lz) * Math.sin(this.yaw)) / Math.max(1, d);
      g.connect(pan); pan.connect(this.sfx);
    } else g.connect(this.sfx);
    return g;
  }

  private placeholderBurst(dur: number, freq: number, gain: number, type: BiquadFilterType = 'lowpass', q = 1, dest?: AudioNode, sweepTo?: number, at = 0) {
    const c = this.ctx; if (!c || this.voiceCount >= this.voiceCap) return;
    const t = c.currentTime + at;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(dest ?? this.sfx);
    this.reserve(s);
    s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  private placeholderTone(f0: number, f1: number, dur: number, gain: number, type: OscillatorType = 'sine', dest?: AudioNode, at = 0) {
    const c = this.ctx; if (!c || this.voiceCount >= this.voiceCap) return;
    const t = c.currentTime + at;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(dest ?? this.sfx);
    this.reserve(o);
    o.start(t); o.stop(t + dur + 0.02);
  }

  gunshot() { this.shoot(); this.own('casing', 0.16, 0.42 + Math.random() * 0.1); if (this.at === 'city') this.own('rifle.tail', 0.35, 0.05); }
  /** Shorter and sharper than the pistol: it comes three at a time. */
  rifle() { this.shoot(0.85, 3600, 150, 0.6, 1.1); this.placeholderBurst(0.04, 2600, 0.35, 'highpass', 0.8); this.own('rifle.tail', this.at === 'city' ? 0.5 : 0.25, 0.04, 0.95 + Math.random() * 0.1); this.own('casing', 0.14, 0.38 + Math.random() * 0.2); }
  /** The long rifle: one hard crack, all the weight behind it, and then the street gives it back twice. */
  longShot() {
    this.shoot(1.9, 3400, 84, 1.35, 1.3); this.placeholderBurst(0.05, 3100, 0.6, 'highpass', 0.7); this.placeholderTone(62, 26, 0.5, 0.8); this.placeholderBurst(0.9, 420, 0.4, 'lowpass', 0.8, undefined, 80, 0.04);
    this.own('rifle.tail', 0.75, 0.05, 0.72); this.own('rifle.tail', 0.42, 0.42, 0.6); this.own('rifle.tail', 0.22, 0.95, 0.5);
  }
  /** Its bolt: up, back with the empty case, forward with the next round, and down. */
  longBolt() {
    this.placeholderBurst(0.035, 2100, 0.34, 'bandpass', 3, undefined, 1500, 0.3); this.placeholderBurst(0.13, 900, 0.24, 'bandpass', 1.4, undefined, 2100, 0.42); this.placeholderTone(250, 130, 0.05, 0.16, 'square', undefined, 0.54);
    this.own('casing', 0.24, 0.6); this.placeholderBurst(0.12, 1900, 0.24, 'bandpass', 1.4, undefined, 900, 0.72); this.placeholderBurst(0.05, 2400, 0.44, 'bandpass', 2.5, undefined, 1100, 0.86); this.placeholderTone(310, 150, 0.06, 0.18, 'square', undefined, 0.87);
  }
  /** Wind that comes round the corner of a tall building: it rises, leans on the balcony and lets go. */
  gust(k = 1) {
    const c = this.ctx; if (!c || this.voiceCount >= this.voiceCap - 4) return; const t = c.currentTime, len = 3.4 + 2 * k, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(230, t); f.frequency.linearRampToValueAtTime(420 + 180 * k, t + len * 0.45); f.frequency.linearRampToValueAtTime(210, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2 * k, t + len * 0.45); g.gain.linearRampToValueAtTime(0.0001, t + len); s.connect(f); f.connect(g); g.connect(this.ambient); this.reserve(s); s.start(t, Math.random()); s.stop(t + len + 0.05);
  }
  /** Somebody else's pistol: smaller than the player's, and placed in the room. */
  pop(x: number, z: number) { const g = this.spatial(x, z, 0.8); if (g) { this.placeholderBurst(0.16, 1900, 0.8, 'lowpass', 1, g, 260); this.placeholderTone(170, 60, 0.1, 0.45, 'square', g); } }
  /** Two rubber bands let go. */
  twang(x: number, z: number) { const g = this.spatial(x, z, 0.7); if (g) this.placeholderTone(460, 150, 0.12, 0.4, 'triangle', g); }
  /** Lower, longer and wider than the pistol, with a flat crack on top. */
  blast() {
    this.shoot(1.7, 2700, 105, 1.25, 1.15);
    this.placeholderBurst(0.07, 1500, 0.5, 'highpass', 0.7);
    this.placeholderBurst(0.7, 520, 0.3, 'lowpass', 0.8, undefined, 90, 0.05);
  }
  /** Back, then home: two dry clacks with a scrape between. */
  pump() {
    this.placeholderBurst(0.1, 900, 0.2, 'bandpass', 1.4, undefined, 1900);
    this.placeholderBurst(0.045, 1500, 0.42, 'bandpass', 2.5, undefined, 900, 0.08);
    this.placeholderTone(240, 120, 0.05, 0.16, 'square', undefined, 0.08);
    this.placeholderBurst(0.05, 2300, 0.46, 'bandpass', 2.5, undefined, 1200, 0.26);
    this.placeholderTone(330, 150, 0.06, 0.18, 'square', undefined, 0.26);
  }
  /** A shell slides past the gate and the spring clicks behind it. */
  shellIn() {
    this.placeholderBurst(0.07, 700, 0.2, 'bandpass', 1.5, undefined, 1500);
    this.placeholderBurst(0.03, 2900, 0.3, 'bandpass', 4, undefined, undefined, 0.06);
    this.placeholderTone(480, 300, 0.035, 0.1, 'square', undefined, 0.06);
  }
  /** The hammer falls on nothing. */
  dryFire() { this.placeholderBurst(0.03, 1900, 0.3, 'bandpass', 3); this.placeholderTone(300, 160, 0.04, 0.12, 'square'); }
  /** The reused shot voice. The defaults are the pistol. */
  private shoot(long = 1, bright = 3800, bass = 160, noise = 0.9, body = 0.7) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (t >= this.shotUntil && this.voiceCount >= this.voiceCap) return;
    this.shotUntil = t + 0.4 * long;
    // The crowd dips under the shot and is back before the echo ends.
    this.creatures.gain.cancelScheduledValues(t).setTargetAtTime(0.35, t, 0.004).setTargetAtTime(1, t + 0.09, 0.09);
    this.peakVoices = Math.max(this.peakVoices, this.voiceCount);
    this.shotFilter.frequency.cancelScheduledValues(t).setValueAtTime(bright, t).exponentialRampToValueAtTime(300 / long, t + 0.28 * long);
    this.shotBass.frequency.cancelScheduledValues(t).setValueAtTime(bass, t).exponentialRampToValueAtTime(40 / long, t + 0.18 * long);
    this.shotNoise.gain.cancelScheduledValues(t).setValueAtTime(noise, t).exponentialRampToValueAtTime(0.001, t + 0.38 * long).linearRampToValueAtTime(0, this.shotUntil);
    this.shotBody.gain.cancelScheduledValues(t).setValueAtTime(body, t).exponentialRampToValueAtTime(0.001, t + 0.18 * long).linearRampToValueAtTime(0, t + 0.2 * long);
  }
  click() { this.placeholderBurst(0.04, 2500, 0.25, 'highpass'); }
  swing() { this.placeholderBurst(0.22, 500, 0.25, 'bandpass', 1.2, undefined, 1800); }
  /** A car into somebody: a dull heavy blow, tin giving way, glass, and then the tyres. */
  runOver(x: number, z: number) {
    const g = this.spatial(x, z, 2.2, 60); if (!g) return;
    this.placeholderTone(105, 32, 0.34, 1, 'sine', g); this.placeholderBurst(0.13, 520, 1, 'lowpass', 0.9, g, 160); this.placeholderBurst(0.3, 1500, 0.45, 'bandpass', 1.4, g, 420, 0.03);
    this.placeholderTone(310, 180, 0.22, 0.2, 'triangle', g, 0.02);
    this.placeholderBurst(0.95, 2150, 0.42, 'bandpass', 14, g, 1500, 0.22); this.placeholderBurst(0.95, 1430, 0.34, 'bandpass', 16, g, 1080, 0.25);
    this.play('crumple', x, z, { gain: 1.4, max: 60, clear: true, spare: 0 }); this.play('glass', x, z, { gain: 0.6, max: 60, at: 0.05, clear: true, spare: 0 });
  }
  thud() { this.placeholderTone(110, 45, 0.16, 0.6); this.placeholderBurst(0.09, 700, 0.3); }
  /** Trousers snapping through the air, then the sole: a low thump with a slap on it. */
  kickSwing() { this.placeholderBurst(0.2, 260, 0.3, 'bandpass', 0.9, undefined, 1100, 0.06); }
  kickLand() { this.placeholderTone(95, 38, 0.2, 0.8); this.placeholderBurst(0.07, 1100, 0.4, 'lowpass', 1, undefined, 300); this.placeholderBurst(0.16, 240, 0.4); }
  /** Air past the ears, and both feet setting down. */
  dodge() {
    this.placeholderBurst(0.26, 380, 0.34, 'bandpass', 0.8, undefined, 1500);
    this.placeholderBurst(0.08, 420, 0.2, 'lowpass', 1, undefined, undefined, 0.2); this.placeholderBurst(0.07, 340, 0.16, 'lowpass', 1, undefined, undefined, 0.27);
  }
  /** A lighter, and the rag taking. */
  lightRag() { this.placeholderBurst(0.03, 3600, 0.22, 'bandpass', 3); this.placeholderBurst(0.03, 3200, 0.2, 'bandpass', 3, undefined, undefined, 0.09); this.placeholderBurst(0.4, 500, 0.24, 'lowpass', 0.8, undefined, 1500, 0.13); }
  toss() { this.placeholderBurst(0.24, 600, 0.28, 'bandpass', 1, undefined, 1700); }
  /** Glass in a dozen pieces, then the whole puddle going up at once. */
  smash(x: number, z: number) {
    const g = this.spatial(x, z, 1.2, 40); if (!g) return;
    this.placeholderBurst(0.12, 3400, 0.7, 'highpass', 0.8, g);
    for (let i = 0; i < 5; i++) this.placeholderTone(2300 + i * 640 + Math.random() * 300, 1900 + i * 500, 0.09 + 0.03 * i, 0.12, 'triangle', g, 0.01 + i * 0.028);
    this.placeholderBurst(0.9, 260, 1, 'lowpass', 0.7, g, 1300, 0.05); this.placeholderTone(70, 38, 0.5, 0.5, 'sine', g, 0.05);
  }
  private rumble = 0;
  /** Called again and again while something burns: small dry snaps over a low flutter. */
  crackle(x: number, z: number) {
    const c = this.ctx, g = this.spatial(x, z, 0.75, 24); if (!c || !g) return;
    this.placeholderBurst(0.02 + Math.random() * 0.03, 1400 + Math.random() * 2600, 0.25 + Math.random() * 0.4, 'bandpass', 2.5, g);
    if (c.currentTime < this.rumble) return;
    this.rumble = c.currentTime + 0.28; this.placeholderBurst(0.65, 260 + Math.random() * 160, 0.4, 'lowpass', 0.6, g);
  }
  /** Cloth pulled round, or torn off at the end. */
  cloth(tear = false) { this.placeholderBurst(tear ? 0.24 : 0.2, tear ? 2600 : 1500, tear ? 0.2 : 0.13, 'bandpass', 1.3, undefined, tear ? 1200 : 2300); }
  axeSwing() { this.placeholderBurst(0.12, 300, 0.1, 'bandpass', 1, undefined, 700, 0.06); this.placeholderBurst(0.2, 320, 0.42, 'bandpass', 0.9, undefined, 1500, 0.32); }
  axeHit() { this.placeholderTone(120, 42, 0.2, 0.75); this.placeholderBurst(0.06, 1900, 0.5, 'bandpass', 1.4); this.placeholderBurst(0.14, 620, 0.45, 'lowpass', 1, undefined, 180, 0.02); }
  /** Two dull clicks, close together. */
  snap() { this.placeholderBurst(0.03, 900, 0.32, 'bandpass', 2.2); this.placeholderTone(190, 80, 0.06, 0.25, 'square'); this.placeholderBurst(0.035, 1300, 0.26, 'bandpass', 2.4, undefined, undefined, 0.045); }
  /** A boot on what is under it. */
  step(sprint: boolean, on: 'stone' | 'grass' | 'tile' = 'tile', quiet = false) { this.own('step.' + on, quiet ? 0.12 : sprint ? 0.42 : 0.27, 0, sprint ? 1.06 : 0.97); }
  pickup() { this.placeholderTone(520, 780, 0.09, 0.14, 'triangle'); this.placeholderTone(780, 1040, 0.12, 0.12, 'triangle', undefined, 0.08); }
  hurt() { this.placeholderTone(210, 90, 0.22, 0.35, 'sawtooth'); this.placeholderBurst(0.12, 900, 0.2); }
  door(x: number, z: number) { const g = this.spatial(x, z, 0.5); if (g) { this.placeholderTone(180, 320, 0.28, 0.12, 'sawtooth', g); this.placeholderBurst(0.1, 400, 0.25, 'lowpass', 1, g); } }
  crash(x: number, z: number) { const g = this.spatial(x, z, 1); if (g) { this.placeholderBurst(0.5, 1600, 0.8, 'lowpass', 1, g, 200); this.placeholderTone(140, 50, 0.3, 0.6, 'square', g); } }
  bang(x: number, z: number) { const g = this.spatial(x, z, 0.8); if (g) { this.placeholderTone(95, 50, 0.14, 0.7, 'sine', g); this.placeholderBurst(0.06, 500, 0.3, 'lowpass', 1, g); } }
  powerUp() { this.placeholderTone(40, 220, 1.6, 0.3, 'sawtooth'); this.placeholderBurst(1.2, 200, 0.2, 'lowpass', 1, undefined, 2000); }

  // ---- creatures ------------------------------------------------------------
  /** Is there a wall or closed door between this spot and the player? Set by the game, asked once per sound. */
  occluded: (x: number, z: number) => boolean = () => false;
  private creatures!: GainNode;
  private mouths: Mouth[] = [];
  private quiet = new Map<number, number>(); // when each creature may murmur again
  private lastTake = new Map<string | number, number>();
  private feet = 0;
  private nextGroan = 0;
  private swings = 0;
  private roused = new Set<number>(); // creatures that have already growled at the player
  private follow = 0;
  /** Set by tests and the sound board to see what fires. */
  onSound: ((name: string, distance: number, muffled: boolean, take: number) => void) | null = null;

  /**
   * Play one take of a rendered sound at a spot in the world: source, gain, pan and, behind a wall, a low-pass.
   * `spare` voices are left free for more important sounds.
   */
  play(name: string, x: number, z: number, o: { gain?: number; max?: number; rate?: number; at?: number; spare?: number; who?: number; clear?: boolean; done?: () => void } = {}): Mouth | null {
    const c = this.ctx; if (!c || this.voiceCount >= this.voiceCap - (o.spare ?? 0)) return null;
    const d = Math.hypot(x - this.lx, z - this.lz), max = o.max ?? 28;
    if (d >= max) return null;
    const takes = bank.get(name) ?? hurry(name);
    if (!takes) return null;
    const under = UNDER[name];
    if (under && bank.has(under[0]) && Math.random() < under[2]) this.play(under[0], x, z, { gain: (o.gain ?? 1) * under[1], max, at: o.at, spare: 6, rate: under[3] ?? 1 });
    // Never the take this sound used last, nor the one this creature used last.
    const last = this.lastTake.get(name) ?? -1, own = o.who === undefined ? -1 : this.lastTake.get(o.who) ?? -1;
    let i = Math.floor(Math.random() * takes.length);
    for (let n = 0; n < takes.length && (i === last || (i === own && takes.length > 2)); n++) i = (i + 1) % takes.length;
    this.lastTake.set(name, i);
    if (o.who !== undefined) this.lastTake.set(o.who, i);

    const muffled = !o.clear && d > 0.5 && this.occluded(x, z), t = c.currentTime + (o.at ?? 0);
    const src = c.createBufferSource(), gain = c.createGain(), pan = c.createStereoPanner();
    src.buffer = takes[i]; src.playbackRate.value = (o.rate ?? 1) * (0.96 + Math.random() * 0.08);
    const level = (o.gain ?? 1) * (0.9 + Math.random() * 0.2) * (muffled ? 0.5 : 1);
    gain.gain.value = level * falloff(d, max); pan.pan.value = this.bearing(x, z, d);
    if (muffled || d > 16) {
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5; lp.frequency.value = muffled ? 620 : 2600;
      src.connect(lp).connect(gain);
    } else src.connect(gain);
    gain.connect(pan).connect(this.creatures);
    this.reserve(src);
    if (o.done) src.onended = () => { this.transientCount--; o.done!(); };
    src.start(t);
    this.onSound?.(name, d, muffled, i);
    return { who: null, rank: 0, end: t + takes[i].duration / src.playbackRate.value, level, max, src, gain, pan };
  }
  private bearing(x: number, z: number, d: number) {
    return 0.88 * ((x - this.lx) * Math.cos(this.yaw) - (z - this.lz) * Math.sin(this.yaw)) / Math.max(1, d);
  }
  private hush(m: Mouth) {
    const t = this.ctx!.currentTime;
    m.gain.gain.cancelScheduledValues(t); m.gain.gain.setTargetAtTime(0, t, 0.018);
    m.src.stop(t + 0.12);
    this.mouths.splice(this.mouths.indexOf(m), 1);
  }
  /** One creature, one mouth. A stronger feeling interrupts a weaker one; a crowd shares a few slots, nearest first. */
  speak(z: Speaker, mood: Mood, at = 0): boolean {
    const c = this.ctx; if (!c) return false;
    const now = c.currentTime, rank = RANK[mood], small = rank < 2;
    if (small && (now < this.nextGroan || now < (this.quiet.get(z.id) ?? 0))) return false;
    const big = heavy(z) || (z.type === 'screamer' && mood === 'roar') ? 1.4 : z.type === 'brute' || z.type === 'bilge' ? 1.1 : z.type === 'runner' ? 0.85 : 1, max = (small ? 26 : 32) * Math.max(1, big);
    const near = (s: { x: number; z: number }) => Math.hypot(s.x - this.lx, s.z - this.lz);
    const d = near(z); if (d >= max) return false;
    for (let i = this.mouths.length; i--;) if (this.mouths[i].end <= now) this.mouths.splice(i, 1);
    const mine = this.mouths.find(m => m.who!.id === z.id);
    if (mine && (rank < mine.rank || (rank === mine.rank && mine.end - now > 0.12))) return false;
    // Two voices of a kind, four in all. The farthest of the weakest gives way.
    const others = this.mouths.filter(m => m !== mine), kind = others.filter(m => small ? m.rank < 2 : m.rank === rank);
    const crowd = kind.length >= 2 ? kind : others.length >= 4 ? others : null;
    const least = crowd?.reduce((a, b) => b.rank < a.rank || (b.rank === a.rank && near(b.who!) > near(a.who!)) ? b : a);
    if (least && !(rank > least.rank || (rank === least.rank && d < near(least.who!) * 0.7))) return false;
    // Everyone has their own size of throat.
    const m = this.play(`${z.type}.${mood}`, z.x, z.z, { gain: LOUD[mood] * big, max, at, who: z.id, spare: small ? 9 : rank < 4 ? 4 : 1, rate: 0.93 + ((z.id * 37) % 15) / 100 });
    if (!m) return false;
    if (mine) this.hush(mine);
    if (least) this.hush(least);
    m.who = z; m.rank = rank;
    this.mouths.push(m);
    this.quiet.set(z.id, m.end + 0.25);
    if (small) this.nextGroan = now + 0.35 + Math.random() * 0.4;
    else this.roused.add(z.id);
    return true;
  }
  /** The everyday noises. Returns how long until this creature may try again. */
  murmur(z: Speaker, mood: 'idle' | 'chase' | 'attack'): number {
    // Whatever arrives already hunting still announces itself once.
    const said = this.speak(z, mood === 'chase' && !this.roused.has(z.id) ? 'alert' : mood), angry = mood !== 'idle', r = Math.random();
    if (!said) return 0.4 + r * 0.8;
    if (z.type === 'hulk' && r < 0.6) this.chain(z.x, z.z);
    if (z.type === 'listener') return angry ? 0.5 + r * 0.5 : 0.9 + r * 1.5;
    if (z.type === 'dog') return angry ? 0.9 + r : 4 + r * 4;
    return z.type === 'runner' ? (angry ? 1.2 + r * 0.7 : 3 + r * 3) : angry ? 2.4 + r * 2 : 5 + r * 5;
  }
  /** A foot lands. `drag` is the length in seconds of the Walker's scrape, 0 for a plain step. */
  footfall(z: Speaker, left: boolean, drag = 0) {
    const d = Math.hypot(z.x - this.lx, z.z - this.lz), big = heavy(z) || z.type === 'brute';
    // In a crowd only the closest feet are worth a voice.
    if (this.feet >= (big ? 6 : d < 4 ? 5 : d < 8 ? 3 : 2)) return;
    const name = z.type === 'walker' ? (drag ? 'step.drag' : 'step.walker') : z.type === 'runner' || z.type === 'screamer' ? (left ? 'step.soleA' : 'step.soleB') : z.type === 'dog' ? 'step.claw' : z.type === 'listener' ? 'step.palm' : z.type === 'bilge' || z.type === 'drowned' ? 'step.wet' : `step.${z.type}`;
    const m = this.play(name, z.x, z.z, {
      gain: heavy(z) ? 1 : z.type === 'brute' ? 0.8 : drag ? 0.32 : z.type === 'screamer' ? 0.35 : z.type === 'runner' ? 0.72 : 0.62,
      max: big ? 26 : 15, spare: 11, rate: drag ? Math.min(1.25, Math.max(0.6, 0.56 / drag)) : 1, done: () => { this.feet--; },
    });
    if (m) this.feet++;
  }
  /** Claws through the air. */
  swipe(x: number, z: number, at: number) {
    if (this.swings < 3 && this.play('swish', x, z, { gain: 0.6, max: 12, spare: 6, at, done: () => { this.swings--; } })) this.swings++;
  }
  /** Claws that found the player. */
  clawed(x: number, z: number) { this.play('claw', x, z, { gain: 0.8, spare: 0, clear: true }); }
  /** A bullet or the pipe lands. Head shots crack; the dead rattle and drop. */
  wound(z: Speaker, weapon: 'pipe' | 'knife' | 'pistol' | 'm16' | 'shotgun' | 'axe' | 'grenade' | 'kick' | 'burn' | 'quiet', head: boolean, died: boolean) {
    const quiet = weapon === 'quiet', gun = weapon === 'pistol' || weapon === 'm16' || weapon === 'shotgun' || weapon === 'grenade';
    const boss = heavy(z), late = gun ? 0.03 : 0;
    if (!quiet && weapon !== 'burn') this.play(head ? 'head' : gun || weapon === 'knife' ? 'flesh' : 'pipe', z.x, z.z, { gain: head ? 1.1 : 0.85, max: 60, at: late, clear: true });
    if (!quiet) this.speak(z, died ? 'death' : 'hurt', late + (head ? 0.07 : 0.02));
    // The body meets the floor as the falling pose does.
    if (died) this.play(boss ? 'crumple' : 'fall', z.x, z.z, { gain: boss ? 1.1 : z.type === 'brute' ? 0.95 : 0.7, max: 30, at: 0.5, spare: 5, rate: z.type === 'brute' ? 0.82 : 1 });
  }
  /** Is there a recording of this, and has it arrived? */
  has(name: string) { return bank.has(name); }
  /** Turn the wind, the hum and the room down to this share. What is left is what should be heard. */
  quieten(k: number, seconds: number) { if (this.ctx) this.bed.gain.setTargetAtTime(k, this.ctx.currentTime, seconds / 3); }
  /** Your own heart. */
  pulse(gain: number) { if (!this.ctx) return; this.placeholderTone(58, 36, 0.13, gain); this.placeholderTone(50, 32, 0.12, gain * 0.7, 'sine', undefined, 0.16); }
  /** Your own breath, after something. */
  panting() { for (let i = 0; i < 3; i++) this.play('rec.breath', this.lx, this.lz, { gain: 0.42 - i * 0.09, at: 0.5 + i * 1.25, clear: true, rate: 1.06 }); }
  /** The sound of where you are. One place fades into the next. */
  setPlace(place: string) { this.at = place; }
  /** How much of the nearest fire can be heard, 0 to 1. */
  heat = 0;
  /** The same for the open hydrant, and for the pond in the park. */
  water = 0; pond = 0;
  /** One of the player's own things, at the ear. */
  own(name: string, gain = 0.6, at = 0, rate = 1) { this.play(name, this.lx, this.lz, { gain, at, rate, clear: true, spare: 4 }); }
  /** Old magazine out, new one in, and on the rifle the bolt. */
  magazine(seconds: number, rifle: boolean) { const r = rifle ? 0.86 : 1.1; this.own('mag.out', 0.55, 0.12, r); this.own('mag.in', 0.7, seconds * 0.62, r); this.own('bolt', 0.6, seconds * 0.85, r); }
  boom(x: number, z: number) { this.crash(x, z); this.play('boom', x, z, { gain: 2, max: 80, clear: true }); this.play('glass', x, z, { gain: 0.5, max: 40, at: 0.25, clear: true }); }
  radio() { this.own('radio', 0.5); }
  private playLoops(c: AudioContext) {
    for (const [name, where, level] of LOOPS) {
      const buffer = bank.get(name)?.[0]; if (!buffer) continue;
      let l = this.loops.get(name); const near = where === 'fire' ? this.heat : where === 'water' ? this.water : where === 'pond' ? this.pond : -1, on = near < 0 ? where === this.at : near > 0.01;
      if (!l) { if (!on) continue; const gain = c.createGain(); gain.gain.value = 0; gain.connect(near < 0 ? this.bed : this.ambient); this.loops.set(name, l = { gain, next: 0 }); }
      l.gain.gain.setTargetAtTime(on ? near < 0 ? level : near * level : 0, c.currentTime, near < 0 ? 1.6 : 0.3);
      if (!on || c.currentTime < l.next - 0.5) continue;
      // Each round begins as the last one fades, so there is never a seam.
      const fade = Math.min(2.5, buffer.duration * 0.12), t = Math.max(c.currentTime + 0.02, l.next), src = c.createBufferSource(), g = c.createGain(), end = t + buffer.duration;
      src.buffer = buffer; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + fade); g.gain.setValueAtTime(1, end - fade); g.gain.linearRampToValueAtTime(0, end);
      src.connect(g).connect(l.gain); src.start(t); l.next = end - fade;
    }
  }
  // ---- the living -------------------------------------------------------------
  private lines = new Map<VoiceId, { over: boolean; playing: AudioBufferSourceNode[]; out: GainNode }>();
  /**
   * Somebody says a line, `delay` seconds from now. `at` is where they stand; without it the voice is right here, as a radio is.
   * A person has one mouth: whatever they were still saying stops.
   */
  say(who: VoiceId, at: { x: number; z: number } | null, line: Phrase[], delay = 0) {
    const c = this.ctx; this.hushVoice(who); if (!c || !line.length) return;
    const voice: Voice = VOICES[who], begin = c.currentTime + delay, d = at ? Math.hypot(at.x - this.lx, at.z - this.lz) : 0;
    const out = c.createGain(), said = { over: false, playing: [] as AudioBufferSourceNode[], out }, muffled = !!at && d > 0.5 && this.occluded(at.x, at.z);
    // Nobody loses a line because they stand at the other end of the hall.
    out.gain.value = (voice.radio ? 0.3 : 0.5) * (muffled ? 0.55 : 1) * Math.max(0.3, falloff(Math.min(d, 30), 40));
    const pan = c.createStereoPanner(); pan.pan.value = at ? this.bearing(at.x, at.z, d) * 0.8 : 0;
    const colour = c.createBiquadFilter(); colour.type = voice.radio ? 'bandpass' : 'lowpass'; colour.frequency.value = voice.radio ? 1350 : muffled ? 520 : 3200; colour.Q.value = voice.radio ? 1.1 : 0.4;
    out.connect(colour).connect(pan).connect(this.talk); this.lines.set(who, said);
    rush(...line.map((p): Job => ({ name: `say.${who}`, render: throat(murmur(p, voice), seedOf(p.text)), then: (data) => {
      if (said.over || !this.ctx) return;
      const src = c.createBufferSource(), buffer = c.createBuffer(1, data.length, RATE); buffer.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
      src.buffer = buffer; src.connect(out); this.reserve(src); src.start(Math.max(c.currentTime, begin + p.from)); said.playing.push(src);
      this.onSound?.(`say.${who}`, d, muffled, 0);
    } })));
  }
  /** Break off what somebody is saying, or everybody. */
  hushVoice(who?: VoiceId) {
    for (const [id, l] of this.lines) {
      if (who && id !== who) continue;
      l.over = true; this.lines.delete(id); if (!this.ctx) continue;
      const t = this.ctx.currentTime; l.out.gain.setTargetAtTime(0, t, 0.02); for (const s of l.playing) s.stop(t + 0.15);
    }
  }

  /** Break off whatever this one is saying. */
  cut(z: Speaker) { const m = this.mouths.find(m => m.who!.id === z.id); if (m) this.hush(m); }
  /** One beat of the helicopter's blades. */
  chop(x: number, z: number, gain: number) { const g = this.spatial(x, z, gain * 1.5, 130); if (g) { this.placeholderBurst(0.075, 420, 0.55, 'lowpass', 1.2, g, 130); this.placeholderTone(74, 42, 0.07, 0.5, 'sine', g); } }
  /** Something so big that the whole city hears it: it never drops below a third, and from far off only the low part arrives. */
  private vast(name: string, x: number, z: number, gain: number, at = 0) {
    const c = this.ctx, takes = bank.get(name) ?? hurry(name); if (!c || !takes) return;
    const d = Math.hypot(x - this.lx, z - this.lz), src = c.createBufferSource(), g = c.createGain(), lp = c.createBiquadFilter(), pan = c.createStereoPanner(), i = Math.floor(Math.random() * takes.length);
    src.buffer = takes[i]; src.playbackRate.value = 0.92 + Math.random() * 0.1; g.gain.value = gain * Math.max(0.34, 1 - d / 170); lp.type = 'lowpass'; lp.Q.value = 0.4; lp.frequency.value = Math.max(900, 11000 - d * 85); pan.pan.value = this.bearing(x, z, d) * 0.7;
    src.connect(lp).connect(g).connect(pan).connect(this.sfx); src.start(c.currentTime + at); this.onSound?.(name, d, false, i);
  }
  /** A tower begins to go. */
  collapse(x: number, z: number) { this.vast('tower.break', x, z, 1.15, 0.2); this.placeholderTone(44, 27, 6, 0.4); }
  /** And there it is. */
  lands(x: number, z: number) { this.vast('tower.land', x, z, 1.5); this.placeholderTone(52, 20, 3.4, 0.85); }
  /** The hydrant coughs, and then the pressure is there. */
  gush(x: number, z: number) { this.play('splash', x, z, { gain: 1.3, max: 40, clear: true }); this.play('splash', x, z, { gain: 1.5, max: 40, at: 0.7, rate: 0.8, clear: true }); }
  /** Water on fire. */
  hiss(x: number, z: number) { const g = this.spatial(x, z, 0.8, 50); if (g) this.placeholderBurst(1.4, 5200, 0.35, 'highpass', 0.6, g, 2400); }
  /** Iron on iron, some way off. */
  clink(x: number, z: number, at = 0) { const g = this.spatial(x, z, 0.9, 60); if (g) { this.placeholderTone(690, 640, 0.5, 0.2, 'triangle', g, at); this.placeholderTone(1730, 1690, 0.22, 0.09, 'sine', g, at); this.placeholderBurst(0.02, 2400, 0.2, 'bandpass', 2, g, undefined, at); } }
  /** A dry little wheel, once round. `k` 0..1 is how hard it is being pushed. */
  squeak(x: number, z: number, k: number) { const g = this.spatial(x, z, 0.5 + 0.5 * k, 34); if (!g) return; const f = 1180 + 260 * k + Math.random() * 90; this.placeholderTone(f, f * 1.32, 0.13, 0.2, 'sawtooth', g); this.placeholderTone(f * 1.5, f * 1.12, 0.17, 0.12, 'triangle', g, 0.12); this.placeholderBurst(0.2, 340, 0.3, 'lowpass', 1, g, 160); }
  /** A desk telephone, two rings. */
  ring(x: number, z: number, max = 45) { const g = this.spatial(x, z, 0.8, max); if (!g) return; for (const at of [0, 0.45]) for (let i = 0; i < 9; i++) { this.placeholderTone(1330, 1310, 0.035, 0.2, 'square', g, at + i * 0.04); this.placeholderTone(1660, 1640, 0.03, 0.12, 'triangle', g, at + 0.02 + i * 0.04); } }
  chain(x: number, z: number) { this.play('chain', x, z, { gain: 0.6, max: 26, spare: 6 }); }
  slam(x: number, z: number) { this.play('slam', x, z, { gain: 1.2, max: 40, clear: true }); }
  /** The Super winds up a charge: his keys jump once over the roar. */
  windUp(z: Speaker) {
    this.speak(z, 'roar');
    this.play('keys', z.x, z.z, { gain: 0.85, max: 34, at: 0.06, clear: true });
  }
  /** Off a plate, and away. */
  clang(x: number, z: number, gain = 0.9) { this.play('clang', x, z, { gain, max: 60, clear: true, spare: 3 }); }
  pound(x: number, z: number, gain = 0.95) { this.play('pound', x, z, { gain, max: 28 * Math.max(1, gain), clear: true }); }
  /** Somebody who should be dead breathes in. */
  gasp(x: number, z: number, gain = 1) { this.play('gasp', x, z, { gain, max: 14, spare: 2 }); }

  /** The motor of the bus is the hum of the generator, near by and under load. */
  motor(on: boolean) { const c = this.ctx; if (c) this.genGain.gain.setTargetAtTime(on ? 0.13 : 0.05, c.currentTime, on ? 0.4 : 1.2); }

  setPower(on: boolean) {
    const c = this.ctx; if (!c) return;
    this.genGain.gain.setTargetAtTime(on ? 0.05 : 0, c.currentTime, 0.8);
  }
  setBoss(on: boolean) {
    this.bossOn = on;
    const c = this.ctx; if (!c) return;
    this.bossGain.gain.setTargetAtTime(on ? 0.5 : 0, c.currentTime, on ? 0.6 : 1.5);
    if (on) { this.bossNext = c.currentTime + 0.1; this.bossStep = 0; }
  }

  private loopT = 0;
  /** Per-frame: heartbeat (speeds up below 30 hp), the sound of the place and what plays under the big ones: slow, low, and a little out of tune. */
  update(dt: number, hp: number, alive: boolean, stamina = 100, chasing = 0) {
    const c = this.ctx; if (!c) return;
    const tension = alive ? Math.min(1, chasing * 0.18 + Math.max(0, 35 - hp) / 60) : 0;
    if (tension !== this.lastThreat) {
      this.threat.gain.setTargetAtTime(tension * 0.09, c.currentTime, tension > this.lastThreat ? 0.35 : 1.4);
      this.lastThreat = tension;
    }
    this.breathT -= dt;
    if (this.loopT <= 0) { this.loopT = 0.25; this.playLoops(c); } else this.loopT -= dt;
    if (alive && stamina < 25 && this.breathT <= 0) {
      this.breathT = 0.7 + stamina / 50;
      if (this.play('rec.breath', this.lx, this.lz, { gain: 0.4, clear: true, spare: 4 })) this.breathT += 0.75; else
      this.placeholderBurst(0.52, 900, 0.14, 'bandpass', 1, undefined, 350);
    }
    if (alive && hp < 30) {
      this.hbT -= dt;
      if (this.hbT <= 0) {
        this.hbT = 0.42 + (hp / 30) * 0.55;
        this.placeholderTone(62, 38, 0.13, 0.75);
        this.placeholderTone(55, 34, 0.12, 0.55, 'sine', undefined, 0.14);
      }
    }
    if (this.bossOn) {
      const stepLen = 60 / 66 / 4;
      const seq = [26, 0, 0, 0, 0, 0, 27, 0, 26, 0, 0, 0, 0, 0, 0, 0];
      this.bossNext = Math.max(this.bossNext, c.currentTime);
      while (this.bossNext < c.currentTime + 0.15) {
        const at = this.bossNext - c.currentTime;
        const n = seq[this.bossStep % 16];
        if (n) {
          const f = 440 * Math.pow(2, (n - 69) / 12);
          this.placeholderTone(f, f * 0.97, stepLen * 7, 0.42, 'sawtooth', this.bossGain, Math.max(0, at));
          this.placeholderTone(f * 2.03, f * 1.97, stepLen * 6, 0.16, 'triangle', this.bossGain, Math.max(0, at));
        }
        if (this.bossStep % 8 < 2) this.placeholderTone(this.bossStep % 8 ? 74 : 92, 34, 0.2, this.bossStep % 8 ? 0.55 : 0.85, 'sine', this.bossGain, Math.max(0, at));
        if (this.bossStep % 32 === 0) { this.placeholderTone(587.3, 622.3, stepLen * 30, 0.045, 'sawtooth', this.bossGain, Math.max(0, at)); this.placeholderTone(831, 784, stepLen * 26, 0.03, 'triangle', this.bossGain, Math.max(0, at)); }
        this.bossStep++;
        this.bossNext += stepLen;
      }
    }
  }
}
