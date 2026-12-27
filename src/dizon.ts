import { Person, type Bones } from './people';
import { attach } from './zombies';
import { mat } from './materials';

/** The uniform all four of them wore. */
export function trooper(b: Bones, look: { skin: number; hair: number; helmet: boolean }) {
  const G = 'grunge' as const, olive = mat(0x4b5238, G), up = b.upper; b.frame(look.skin, 0x4b5238, 0x3d4430, 0x474c36, 0x1d1c1a, 0.4, 1.02);
  b.torso = attach(up, olive, 0.38, 0.62, 0.24, 0, 0.3, 0); attach(up, mat(0x3a4030, G), 0.4, 0.4, 0.29, 0, 0.34, 0); attach(b.head, mat(look.hair), 0.235, 0.1, 0.255, 0, 0.23, -0.01);
}
export function dizon(): Person { const p = new Person('corporal', 0, 0, 0, (b) => trooper(b, { skin: 0x8a5c42, hair: 0x1a1412, helmet: false })); p.free = true; return p; }
