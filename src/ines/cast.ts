import { Person, cube, type Bones, type PersonId } from '../people';
import { attach } from '../zombies';
import { mat } from '../materials';

export type CastId = 'ruel' | 'cora' | 'dely' | 'lito' | 'tess';
export const NAME: Record<CastId | 'ines' | 'driver', string> = { ruel: 'Ruel', cora: 'Cora', dely: 'Dely', lito: 'Lito', tess: 'Tess', ines: 'Ines', driver: 'Driver, on the radio' };
const G = 'grunge' as const;

/** Square shoulders, cropped grey hair, a navy shirt and the strap of a radio across it. */
function ruel(b: Bones) {
  const navy = mat(0x2f3f5c, G), up = b.upper, hair = mat(0x7f7d76); b.frame(0x9a6a4a, 0x2f3f5c, 0x26334a, 0x33353b, 0x1d1c1b, 0.42, 1.04);
  b.torso = attach(up, navy, 0.4, 0.62, 0.25, 0, 0.3, 0); attach(up, mat(0x33353b, G), 0.34, 0.24, 0.24, 0, -0.02, 0);
  attach(up, mat(0xd9ceb0), 0.07, 0.68, 0.262, 0, 0.32, 0.002, 0, 0, 0.62, cube); attach(up, mat(0x1b1b1c), 0.09, 0.15, 0.06, -0.15, 0.46, 0.13, 0, 0, 0, cube); attach(up, mat(0x14130f), 0.36, 0.06, 0.26, 0, 0.06, 0, 0, 0, 0, cube);
  attach(up, mat(0xc2a45a), 0.05, 0.06, 0.015, 0.1, 0.44, 0.128, 0, 0, 0, cube); attach(b.head, hair, 0.24, 0.1, 0.26, 0, 0.235, -0.01); attach(b.head, hair, 0.232, 0.14, 0.1, 0, 0.14, -0.09); attach(b.head, hair, 0.09, 0.02, 0.03, 0, 0.055, 0.13, 0, 0, 0, cube);
}
/** A black bob and a broad yellow rain cape, a folded shopping bag under one arm. */
function cora(b: Bones) {
  const y = mat(0xc9a02e, G), up = b.upper, hair = mat(0x17141a); b.frame(0xb88260, 0xc9a02e, 0xb08a26, 0x4a3a44, 0x5a3a2a, 0.36, 0.86, 0xb88260);
  b.torso = attach(up, mat(0x6a3f4a, G), 0.32, 0.58, 0.21, 0, 0.3, 0); attach(up, mat(0x4a3a44, G), 0.32, 0.26, 0.23, 0, 0, 0);
  attach(up, y, 0.52, 0.2, 0.36, 0, 0.5, 0); attach(up, y, 0.56, 0.5, 0.34, 0, 0.24, -0.02); attach(up, y, 0.18, 0.1, 0.2, 0, 0.62, -0.03); for (const s of [-1, 1]) attach(up, mat(0xa8821f, G), 0.03, 0.5, 0.02, s * 0.07, 0.28, 0.16, 0, 0, s * 0.05, cube);
  attach(b.head, hair, 0.27, 0.14, 0.28, 0, 0.22, -0.01); attach(b.head, hair, 0.27, 0.26, 0.15, 0, 0.09, -0.08); for (const s of [-1, 1]) attach(b.head, hair, 0.06, 0.26, 0.16, s * 0.12, 0.08, 0.02); attach(b.head, hair, 0.2, 0.06, 0.05, 0, 0.215, 0.115);
  attach(b.foreL, mat(0xc7bda0), 0.12, 0.07, 0.13, 0, -0.22, 0, 0, 0, 0, cube); attach(b.thing, mat(0x7f3a34, G), 0.05, 0.26, 0.22, 0.03, -0.12, 0.02, 0, 0, 0, cube); b.foreR.add(b.thing);
}
/** Curls held back by a white band, a coral blouse and one oversized earphone. */
function dely(b: Bones) {
  const coral = mat(0xc4604a, G), up = b.upper, hair = mat(0x2a1a14); b.frame(0x8a5a40, 0xc4604a, 0xa84f3c, 0x2f3a44, 0x26201e, 0.35, 0.88, 0x8a5a40);
  b.torso = attach(up, coral, 0.33, 0.58, 0.22, 0, 0.3, 0); attach(up, mat(0x2f3a44, G), 0.33, 0.28, 0.24, 0, 0, 0); attach(up, mat(0xe6dcc6), 0.13, 0.06, 0.1, 0, 0.57, 0.06); attach(up, mat(0xe6dfcf), 0.07, 0.09, 0.012, 0.09, 0.38, 0.118, 0, 0, 0, cube);
  for (const [x, y, z] of [[0, 0.28, -0.03], [-0.1, 0.24, -0.05], [0.1, 0.24, -0.05], [-0.13, 0.12, -0.06], [0.13, 0.12, -0.06], [0, 0.18, -0.13], [0, 0.05, -0.12], [-0.07, 0.29, 0.03], [0.07, 0.29, 0.03]]) attach(b.head, hair, 0.14, 0.13, 0.14, x, y, z);
  attach(b.head, mat(0xe8e2d0), 0.262, 0.035, 0.262, 0, 0.235, 0.012, -0.15, 0, 0, cube); attach(b.head, mat(0x1c1d20), 0.05, 0.12, 0.12, 0.145, 0.1, 0.01); attach(b.head, mat(0x1c1d20), 0.014, 0.014, 0.12, 0.13, 0.04, 0.1, 0.2, -0.5, 0, cube);
}
/** A shaved head, a wide blue apron over a white shirt, one trouser leg rolled up. */
function lito(b: Bones) {
  const white = mat(0xb9b5a6, G), blue = mat(0x35628a, G), up = b.upper; b.frame(0x7a4c34, 0xb9b5a6, 0xa8a494, 0x3d3a34, 0x2a2420, 0.39, 0.96, 0x7a4c34);
  b.torso = attach(up, white, 0.36, 0.6, 0.23, 0, 0.3, 0); attach(up, mat(0x3d3a34, G), 0.33, 0.26, 0.23, 0, 0, 0); attach(up, blue, 0.32, 0.4, 0.03, 0, 0.3, 0.115, 0, 0, 0, cube); attach(up, blue, 0.42, 0.52, 0.05, 0, -0.08, 0.115, -0.05); for (const s of [-1, 1]) attach(up, blue, 0.05, 0.25, 0.24, s * 0.12, 0.5, 0, 0, 0, 0, cube); attach(up, mat(0x274a68, G), 0.2, 0.12, 0.02, 0, 0.08, 0.135, 0, 0, 0, cube);
  attach(b.head, mat(0x6e452f), 0.228, 0.06, 0.25, 0, 0.245, 0); attach(b.kneeR, mat(0x7a4c34), 0.125, 0.3, 0.135, 0, -0.27, 0); attach(b.kneeR, mat(0x565148, G), 0.16, 0.07, 0.175, 0, -0.1, 0);
}
/** Tall, with a silver bun, a violet house dress and a white apron tied over one shoulder. */
function tess(b: Bones) {
  const violet = mat(0x6d4f86, G), apron = mat(0xbdb7a4, G), hair = mat(0xb4b2ac), up = b.upper; b.frame(0xa87552, 0x6d4f86, 0x5e4474, 0xa87552, 0x4a3a34, 0.36, 0.9, 0xa87552);
  b.torso = attach(up, violet, 0.34, 0.6, 0.23, 0, 0.3, 0); attach(up, violet, 0.36, 0.3, 0.27, 0, -0.02, 0); attach(up, violet, 0.42, 0.42, 0.33, 0, -0.28, 0); attach(up, apron, 0.3, 0.6, 0.03, 0.02, 0.0, 0.14, -0.06); attach(up, apron, 0.2, 0.32, 0.03, 0.05, 0.38, 0.118, 0, 0, -0.2, cube); attach(up, apron, 0.06, 0.24, 0.25, 0.12, 0.5, 0, 0, 0, 0, cube);
  attach(b.head, hair, 0.25, 0.14, 0.27, 0, 0.225, -0.01); attach(b.head, hair, 0.24, 0.18, 0.12, 0, 0.13, -0.085); attach(b.head, hair, 0.16, 0.16, 0.16, 0, 0.36, -0.04); attach(b.head, mat(0x7a3a34), 0.02, 0.02, 0.26, 0.02, 0.35, -0.04, 0, 0.7, 0, cube);
  attach(b.kneeR, mat(0xc9c2ac), 0.13, 0.12, 0.15, 0, -0.38, 0.01);
}
const LOOK: Record<CastId, [PersonId, (b: Bones) => void, number]> = { ruel: ['driver', ruel, 1.02], cora: ['driver', cora, 0.95], dely: ['driver', dely, 0.97], lito: ['driver', lito, 1.03], tess: ['driver', tess, 1.05] };

export function make(id: CastId): Person {
  const [bones, look, tall] = LOOK[id], p = new Person(bones, 0, 0, 0, look); p.root.scale.setScalar(tall); p.free = true; p.voice = id; return p;
}
/** Somebody who came in off the street: brown jacket, close-cut hair. And the one in the linen room, in a green work shirt with grey curls. */
export function stranger(which: 'jacket' | 'green' | 'gown'): Person {
  return new Person('driver', 0, 0, 0, (b) => {
    const [top, legs, hair, skin] = { jacket: [0x5a4030, 0x2c3038, 0x1a1512, 0x96684a], green: [0x4b5f3c, 0x4a4436, 0x8a8880, 0x8a6248], gown: [0x8fa3a0, 0x8a6248, 0x2a2220, 0xa2745a] }[which], cloth = mat(top, G);
    b.frame(skin, top, top, legs, 0x26201c, 0.38, 0.95, which === 'jacket' ? top : skin); b.torso = attach(b.upper, cloth, 0.37, 0.62, 0.24, 0, 0.3, 0); attach(b.upper, which === 'gown' ? cloth : mat(legs, G), which === 'gown' ? 0.4 : 0.34, which === 'gown' ? 0.6 : 0.26, 0.25, 0, which === 'gown' ? -0.16 : 0, 0);
    attach(b.head, mat(hair), 0.24, 0.12, 0.26, 0, 0.23, -0.01); attach(b.head, mat(hair), 0.23, 0.16, 0.1, 0, 0.13, -0.09); if (which === 'green') for (const s of [-1, 1]) attach(b.head, mat(hair), 0.1, 0.12, 0.16, s * 0.1, 0.18, -0.02);
    if (which === 'jacket') attach(b.upper, mat(0x2b2f33, G), 0.12, 0.5, 0.02, 0, 0.32, 0.12, 0, 0, 0, cube);
  });
}
