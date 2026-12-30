import * as THREE from 'three';
import { boxGeo, mat } from './materials';
import { CITY, DEPOT, HARBOUR, OFFSET, floorAt, inCondo } from './floors';
import { attach, taper } from './zombies';

/**
 * What a Walker died in. The body underneath is always the same, so its gait, its reach and its hit box never change: only the
 * colours, and a few pieces pinned on top. All of it goes through the crowd's instanced draws, so the whole crowd stays at three draw calls.
 */
export interface Outfit {
  /** One colour, or several that people wear at random. Five, so that they do not keep step with the lists of who died where. */
  shirt: number | readonly number[]; trim: number; pants: number; shoe: number;
  /** Skin instead of cloth below the elbows, or below the hips. */
  bareArms?: true; bareLegs?: true;
  add?: (b: WalkerBody) => void;
}
/** The joints things are pinned to. Offsets in `up` are measured from the hips, in `head` from the middle of the skull; +z is the front. */
export interface WalkerBody { up: THREE.Object3D; head: THREE.Object3D; armR: THREE.Object3D }

const cube = boxGeo(1, 1, 1), FLAT = true;
/** Fix a piece of clothing to a joint: a rounded block, or one with square edges. */
const pin = (to: THREE.Object3D, color: number, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, flat = false) =>
  attach(to, mat(color, 'grunge'), w, h, d, x, y, z, rx, ry, rz, flat ? cube : taper);
/** Something carried: it may sink into the floor when the arm that held it falls. */
const carried = (m: THREE.Mesh) => { m.userData.carried = true; };

/** A cap with a peak, a little out of true. */
const cap = ({ head }: WalkerBody, color: number, peak = color) => { pin(head, color, 0.36, 0.13, 0.37, 0, 0.17, -0.01, -0.06, 0, 0.05); pin(head, peak, 0.26, 0.025, 0.14, 0, 0.125, 0.215, 0.18, 0, 0.05, FLAT); };
const hardHat = ({ head }: WalkerBody, color: number) => { pin(head, color, 0.38, 0.2, 0.42, 0, 0.19, -0.01, Math.PI, 0, -0.07); pin(head, color, 0.4, 0.03, 0.47, 0, 0.1, 0.01, 0, 0, -0.07, FLAT); };
/** A sleeveless vest over the shirt, with two bright bands round it. */
const vest = ({ up }: WalkerBody, color: number, band: number) => { pin(up, color, 0.63, 0.6, 0.4, 0.01, 0.36, 0, 0, 0, -0.12); for (const y of [0.2, 0.38]) pin(up, band, 0.54, 0.05, 0.4, 0.01 + (y - 0.36) * 0.12, y, 0, 0, 0, -0.12, FLAT); };
/** The part of a gown or a robe that hangs below the waist. */
const skirt = ({ up }: WalkerBody, color: number, long: number) => pin(up, color, 0.52, long, 0.44, 0, 0.08 - long / 2, 0, Math.PI);

export const OUTFITS = {
  tenant: { shirt: [0x4a4636, 0x54403c, 0x3f4a50, 0x5b5648, 0x42493a], trim: 0x5d5844, pants: 0x2e2f33, shoe: 0x77603f },
  /** In bed when it began. */
  sleeper: { shirt: 0x4b5a76, trim: 0x7f8894, pants: 0x46546e, shoe: 0x6b3f3a, add: ({ up }) => { for (const x of [-0.17, -0.06, 0.07, 0.18]) pin(up, 0x8089a0, 0.022, 0.5, 0.02, x + 0.01, 0.34, 0.178, 0, 0, -0.17, FLAT); } },
  /** The desk by the street door. */
  guard: { shirt: 0x80827a, trim: 0x8f9188, pants: 0x1f2531, shoe: 0x17150f, add: (b) => {
    const { up } = b; cap(b, 0x1f2838, 0x11141a); pin(up, 0x14161c, 0.07, 0.4, 0.02, -0.02, 0.38, 0.182, 0, 0, -0.12, FLAT); pin(up, 0xa98a3c, 0.07, 0.08, 0.02, 0.16, 0.47, 0.18, 0, 0, -0.17, FLAT);
    pin(up, 0x15130f, 0.5, 0.07, 0.38, 0, 0.09, 0, 0, 0, 0, FLAT); pin(up, 0x1b1c1e, 0.08, 0.2, 0.08, 0.25, 0.02, 0.06, 0, 0, 0, FLAT);
  } },
  /** BGC on a weekday: the pass still round the neck. */
  office: { shirt: [0x5d7489, 0x84827a, 0x6f6a80, 0x5d7489, 0x7a6a62], trim: 0x8794a0, pants: 0x22252b, shoe: 0x171410, add: ({ up }) => {
    pin(up, 0x6d2430, 0.075, 0.42, 0.02, 0.03, 0.36, 0.182, 0, 0, 0.16, FLAT);
    for (const s of [-1, 1]) pin(up, 0x2c5a6e, 0.018, 0.4, 0.015, 0.06 + s * 0.07, 0.42, 0.188, 0, 0, s * -0.22, FLAT); pin(up, 0xb7b29e, 0.11, 0.15, 0.015, 0.05, 0.19, 0.192, 0, 0, 0.1, FLAT);
  } },
  shopper: { shirt: [0x8b4650, 0x4b6a63, 0x8a7044, 0x5a5478, 0x77706a], trim: 0x74383f, pants: 0x2d3c56, shoe: 0x8a887c, bareArms: true, add: ({ up, armR }) => {
    pin(up, 0xa88f86, 0.24, 0.16, 0.02, 0.02, 0.4, 0.182, 0, 0, -0.17, FLAT);
    carried(pin(armR, 0xb0935a, 0.3, 0.32, 0.12, 0.02, -1.02, 0.03, 0, 0, 0.06)); for (const s of [-1, 1]) carried(pin(armR, 0x8a7040, 0.018, 0.16, 0.018, 0.02 + s * 0.07, -0.82, 0.03, 0, 0, 0, FLAT));
  } },
  commuter: { shirt: [0x3c5249, 0x58392f, 0x3a4660, 0x5e5a4c, 0x4d3a50], trim: 0x2f4039, pants: 0x3b372f, shoe: 0x4a4238, add: ({ up }) => {
    pin(up, 0x7a4322, 0.42, 0.52, 0.22, 0.02, 0.37, -0.26, 0, 0, -0.12); pin(up, 0x5c3219, 0.3, 0.2, 0.08, 0.02, 0.24, -0.39, 0, 0, -0.12); for (const s of [-1, 1]) pin(up, 0x5c3219, 0.05, 0.48, 0.02, s * 0.17, 0.42, 0.178, 0, 0, -0.12, FLAT);
  } },
  soldier: { shirt: 0x3e4730, trim: 0x313926, pants: 0x3b422e, shoe: 0x1d1a17, add: ({ up, head }) => {
    pin(head, 0x3a432c, 0.42, 0.24, 0.45, 0, 0.17, -0.015, Math.PI, 0, 0.09); pin(head, 0x2c3322, 0.43, 0.04, 0.46, 0, 0.065, -0.01, 0, 0, 0.09, FLAT); pin(head, 0x26241c, 0.35, 0.025, 0.03, 0, -0.16, 0.06, 0, 0, 0.05, FLAT);
    pin(up, 0x2b3223, 0.64, 0.5, 0.44, 0.01, 0.36, 0, 0, 0, -0.17); for (const x of [-0.17, 0, 0.17]) pin(up, 0x363e2a, 0.14, 0.17, 0.08, x + 0.01, 0.2, 0.225, 0, 0, -0.1, FLAT); pin(up, 0x23281c, 0.12, 0.08, 0.03, 0.15, 0.48, 0.21, 0, 0, -0.17, FLAT);
  } },
  patient: { shirt: 0x6f8680, trim: 0x7f958e, pants: 0x6f8680, shoe: 0x4f6345, bareArms: true, bareLegs: true, add: (b) => {
    const { up, head, armR } = b; skirt(b, 0x6f8680, 0.62); pin(head, 0xa49c88, 0.35, 0.1, 0.35, 0, 0.1, 0, 0, 0, 0.12, FLAT); pin(head, 0x5e1a14, 0.09, 0.085, 0.02, 0.09, 0.115, 0.172, 0, 0, 0.12, FLAT);
    pin(armR, 0x9fb0ae, 0.15, 0.04, 0.16, 0, -0.6, 0.035, 0, 0, 0, FLAT); pin(up, 0x5e1a14, 0.18, 0.2, 0.015, -0.1, 0.3, 0.186, 0, 0, 0.3, FLAT);
  } },
  medic: { shirt: 0x3d7973, trim: 0x346863, pants: 0x3d7973, shoe: 0x8f8c80, bareArms: true, add: ({ up, head }) => {
    pin(head, 0x6f9092, 0.36, 0.15, 0.37, 0, 0.17, -0.01, Math.PI - 0.1); pin(head, 0xb4c0bb, 0.26, 0.14, 0.05, 0.01, -0.095, 0.155, 0, 0, 0.12, FLAT); pin(up, 0xb7b29e, 0.1, 0.07, 0.015, 0.14, 0.46, 0.182, 0, 0, -0.17, FLAT); pin(up, 0x5e1a14, 0.26, 0.24, 0.015, 0, 0.22, 0.184, 0, 0, -0.4, FLAT);
  } },
  /** Down from the room in a hotel robe. */
  guest: { shirt: 0x8a8472, trim: 0x989280, pants: 0x8a8472, shoe: 0x9a9482, bareLegs: true, add: (b) => {
    const { up } = b; skirt(b, 0x8a8472, 0.68); pin(up, 0x6f6957, 0.56, 0.06, 0.42, 0, 0.1, 0, 0, 0, 0, FLAT); for (const s of [-1, 1]) pin(up, 0xa29c8a, 0.07, 0.46, 0.025, s * 0.08 + 0.02, 0.42, 0.18, 0, 0, s * -0.26, FLAT); pin(up, 0x6f6957, 0.045, 0.3, 0.02, 0.07, -0.06, 0.225, 0, 0, 0.1, FLAT);
  } },
  porter: { shirt: 0x5d1f26, trim: 0x8c6f35, pants: 0x1e1c22, shoe: 0x131210, add: ({ up, head }) => {
    pin(head, 0x5d1f26, 0.25, 0.13, 0.25, 0.03, 0.22, 0.01, 0, 0, -0.2); pin(head, 0x8c6f35, 0.235, 0.025, 0.235, 0.022, 0.175, 0.01, 0, 0, -0.2, FLAT);
    for (const x of [-0.09, 0.09]) for (const y of [0.24, 0.36, 0.48]) pin(up, 0xa4853f, 0.035, 0.035, 0.02, x + 0.01 + (y - 0.37) * 0.17, y, 0.18, 0, 0, 0, FLAT);
  } },
  lineman: { shirt: 0x434f59, trim: 0x38434c, pants: 0x2f3438, shoe: 0x3b2f22, add: (b) => { vest(b, 0x9c4a1a, 0x9f9c88); hardHat(b, 0xb58e28); } },
  docker: { shirt: 0x37434c, trim: 0x2d373f, pants: 0x3a3f42, shoe: 0x33291f, add: (b) => { vest(b, 0x857820, 0x9f9c88); hardHat(b, 0x97958a); } },
  fitter: { shirt: 0x2b3b54, trim: 0x223044, pants: 0x2b3b54, shoe: 0x1c1915, bareArms: true, add: (b) => {
    const { up, head } = b; pin(head, 0x6c2f25, 0.37, 0.12, 0.4, 0, 0.165, 0.02, Math.PI + 0.12, 0, 0.05); pin(up, 0x1b2331, 0.3, 0.24, 0.02, 0.02, 0.2, 0.182, 0, 0, -0.17, FLAT); pin(up, 0x8d7c5c, 0.1, 0.24, 0.06, -0.24, -0.06, 0.05, 0, 0, 0.1); pin(up, 0x8a887c, 0.14, 0.06, 0.02, 0.16, 0.48, 0.18, 0, 0, -0.17, FLAT);
  } },
  busman: { shirt: 0x546f6c, trim: 0x465d5a, pants: 0x25282c, shoe: 0x171410, add: (b) => {
    const { up } = b; cap(b, 0x25323a, 0x14181b); pin(up, 0x582a2e, 0.62, 0.46, 0.38, 0.01, 0.34, -0.012, 0, 0, -0.17); pin(up, 0x3a2a1c, 0.05, 0.72, 0.4, 0, 0.34, 0.004, 0, 0, 0.7, FLAT); pin(up, 0x4b3524, 0.2, 0.18, 0.1, -0.24, 0.04, 0.14, 0, 0, 0, FLAT);
  } },
  /** Dressed for the crossing. */
  passenger: { shirt: [0x5b4539, 0x3e4f63, 0x6a6354, 0x46563f, 0x643c44], trim: 0x4a382e, pants: 0x34363a, shoe: 0x2a231c, add: ({ up, armR }) => {
    for (const s of [-1, 1]) pin(up, 0xb04e1b, 0.23, 0.46, 0.13, s * 0.15 + 0.01, 0.34, 0.2, 0, 0, -0.17); pin(up, 0xb04e1b, 0.46, 0.44, 0.1, 0.01, 0.34, -0.2, 0, 0, -0.17); pin(up, 0xb04e1b, 0.44, 0.13, 0.42, 0.07, 0.66, 0, 0, 0, -0.17);
    for (const y of [0.24, 0.4]) pin(up, 0x24221e, 0.56, 0.035, 0.42, 0.01, y, 0.03, 0, 0, -0.17, FLAT);
    carried(pin(armR, 0x553128, 0.13, 0.3, 0.42, 0.02, -1, 0.03, 0, 0, 0, FLAT)); carried(pin(armR, 0x2b1a14, 0.03, 0.05, 0.14, 0.02, -0.83, 0.03, 0, 0, 0, FLAT));
  } },
  fishmonger: { shirt: 0x6c706a, trim: 0x5d615c, pants: 0x2f3a3c, shoe: 0x7d7130, bareArms: true, add: ({ up, head }) => {
    pin(up, 0x2f5a63, 0.46, 0.44, 0.03, 0.02, 0.36, 0.19, 0, 0, -0.12, FLAT); pin(up, 0x2f5a63, 0.52, 0.62, 0.05, 0, -0.16, 0.215, -0.05, 0, 0, FLAT); for (const s of [-1, 1]) pin(up, 0x24464d, 0.035, 0.34, 0.02, s * 0.13, 0.62, 0.15, 0.5, 0, 0, FLAT);
    pin(head, 0x7d5a3a, 0.355, 0.12, 0.36, 0, 0.13, -0.01, -0.12);
  } },
} satisfies Record<string, Outfit>;
export type OutfitId = keyof typeof OUTFITS;

/** Parts of the city, in its own metres: x0, x1, z0, z1, and who was there. The first that fits counts. */
const DISTRICTS: [number, number, number, number, OutfitId[]][] = [
  [98, 135, 32, 62, ['patient', 'medic', 'patient', 'soldier']],
  [147, 181, 30, 68, ['guest', 'porter', 'guest', 'office']],
  [122, 147, 8, 31, ['soldier']],
  [100, 135, -38, -8, ['lineman', 'lineman', 'office']],
  [135, 148, -41, 81, ['soldier', 'office', 'shopper']],
  [48, 88, 34, 60, ['shopper', 'office', 'shopper', 'guard']],
];
const CITY_MIX: OutfitId[] = ['office', 'shopper', 'commuter', 'office', 'guard'], STREET: OutfitId[] = ['tenant', 'commuter', 'shopper', 'sleeper', 'guard', 'office'];
/** Who could have died at this spot. */
export function crowdAt(x: number, z: number): OutfitId[] {
  const f = floorAt(x, z), lx = x - OFFSET[f].x, lz = z - OFFSET[f].z;
  if (f === CITY) return DISTRICTS.find(([x0, x1, z0, z1]) => lx > x0 && lx < x1 && lz > z0 && lz < z1)?.[4] ?? CITY_MIX;
  if (f === DEPOT) return lz > 34 ? ['commuter', 'busman', 'commuter'] : ['busman', 'fitter', 'commuter'];
  if (f === HARBOUR) return lz < 36 ? ['docker', 'passenger', 'docker'] : lx > 32 && lz < 60 ? ['fishmonger', 'docker'] : ['passenger', 'commuter', 'passenger', 'shopper'];
  if (f === 0) return inCondo(x, z) ? ['tenant', 'sleeper', 'guard'] : STREET;
  return ['tenant', 'sleeper'];
}
/** One of them, the same every time for the same body. */
export const outfitAt = (x: number, z: number, id: number): OutfitId => { const list = crowdAt(x, z); return list[id % list.length]; };
