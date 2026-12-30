import { Person, cube, type Bones } from './people';
import { attach } from './zombies';
import { mat } from './materials';
import { CUFF, GLOVE, SLEEVE } from './soldier';

/** The four who went in on Wednesday wear what the player wears: olive over dark gloves, a vest with pouches, laced boots. */
const G = 'grunge' as const, CLOTH = 0x59603f, VEST = 0x3a3e2c, STRAP = 0x26281e, BOOT = 0x24211b;
export interface Trooper { skin: number; hair: number; helmet: boolean }

/** Dresses anybody of that team. What is their own, such as a bandage, goes on afterwards. */
export function trooper(b: Bones, look: Trooper) {
  const up = b.upper, h = b.head, cloth = mat(CLOTH, G), vest = mat(VEST, G), strap = mat(STRAP), pouch = mat(0x474b35, G);
  b.frame(look.skin, SLEEVE + 0x0a0a06, CUFF, 0x4e5439, BOOT, 0.41, 1.03, SLEEVE + 0x0a0a06, GLOVE);
  b.torso = attach(up, cloth, 0.38, 0.62, 0.24, 0, 0.3, 0); attach(up, mat(0x4e5439, G), 0.34, 0.26, 0.24, 0, -0.01, 0);
  // The vest: a plate before and behind, straps over the shoulders, three pouches, a radio on the left.
  attach(up, vest, 0.37, 0.4, 0.31, 0, 0.32, 0.005); for (const s of [-1, 1]) attach(up, strap, 0.07, 0.24, 0.29, s * 0.12, 0.5, 0, 0, 0, 0, cube);
  for (const x of [-0.115, 0, 0.115]) { attach(up, pouch, 0.095, 0.15, 0.06, x, 0.17, 0.175, 0, 0, 0, cube); attach(up, strap, 0.1, 0.04, 0.066, x, 0.235, 0.175, 0, 0, 0, cube); }
  attach(up, mat(0x1b1c1a), 0.06, 0.12, 0.05, 0.12, 0.43, 0.165, 0, 0, 0, cube); attach(up, mat(0x1b1c1a), 0.012, 0.16, 0.012, 0.14, 0.55, 0.165, 0, 0, 0, cube);
  attach(up, strap, 0.37, 0.055, 0.27, 0, 0.045, 0, 0, 0, 0, cube); attach(up, pouch, 0.07, 0.14, 0.13, -0.2, -0.01, 0, 0, 0, 0, cube);
  // Knee pads.
  for (const k of [b.kneeL, b.kneeR]) attach(k, vest, 0.15, 0.15, 0.08, 0, -0.01, 0.075);
  const hair = mat(look.hair);
  attach(h, hair, 0.236, 0.1, 0.258, 0, 0.23, -0.008); attach(h, hair, 0.23, 0.15, 0.1, 0, 0.13, -0.088);
  if (!look.helmet) return;
  const shell = mat(0x4b5238, G);
  attach(h, shell, 0.3, 0.19, 0.33, 0, 0.225, -0.005); attach(h, shell, 0.31, 0.05, 0.35, 0, 0.15, 0, 0.04); for (const s of [-1, 1]) { attach(h, shell, 0.04, 0.13, 0.17, s * 0.135, 0.1, -0.02); attach(h, strap, 0.012, 0.17, 0.02, s * 0.117, 0.03, 0.045, 0.25, 0, 0, cube); }
  attach(h, strap, 0.13, 0.014, 0.03, 0, -0.055, 0.075, 0, 0, 0, cube);
}

/** Corporal Dizon: no helmet any more, short black hair, and a field dressing round the right thigh that has bled through. */
export function dizon(): Person {
  const p = new Person('corporal', 0, 0, 0, (b) => {
    trooper(b, { skin: 0xa4714e, hair: 0x15110f, helmet: false });
    const gauze = mat(0xc9c1aa, G), blood = mat(0x6a1a12);
    attach(b.legR, gauze, 0.215, 0.2, 0.235, 0, -0.2, 0, 0, 0, 0, cube); attach(b.legR, gauze, 0.222, 0.05, 0.242, 0, -0.14, 0, 0, 0, 0.09, cube); attach(b.legR, blood, 0.1, 0.12, 0.012, -0.03, -0.2, 0.122, 0, 0, 0, cube); attach(b.legR, blood, 0.012, 0.1, 0.12, -0.112, -0.21, 0.01, 0, 0, 0, cube);
    // A strip of the same tied round the head.
    attach(b.head, gauze, 0.245, 0.04, 0.268, 0, 0.175, -0.002, 0.05, 0, 0.05, cube); attach(b.head, blood, 0.05, 0.035, 0.01, 0.07, 0.178, 0.133, 0, 0, 0, cube);
  });
  p.free = true; return p;
}
