import type { Throat } from './audio';

/**
 * How the living sound under their subtitles: a murmur through a wall, with the length, the stresses and the tune of the words
 * but none of the words themselves. Each line is rendered from its own letters, so the same line always sounds the same.
 */
export interface Voice {
  /** Hz, at rest. */
  pitch: number;
  /** Size of the mouth: above 1 is a smaller head. */
  size: number;
  /** How far the voice moves up and down, as a share of its pitch. */
  lilt: number;
  /** Gravel, and air in it. */
  rough: number; breath: number;
  /** Hz above which nothing comes through. */
  dark: number;
  /** Heard over a radio, not in the room. */
  radio?: true;
}
export const VOICES = {
  // Marrow Court and the depot
  nurse: { pitch: 196, size: 1.1, lilt: 0.1, rough: 0.012, breath: 0.1, dark: 1500 },          // level, quick, tired
  student: { pitch: 146, size: 1.02, lilt: 0.22, rough: 0.012, breath: 0.1, dark: 1700 },      // all over the place
  groundskeeper: { pitch: 88, size: 0.86, lilt: 0.12, rough: 0.026, breath: 0.16, dark: 1050 },
  driver: { pitch: 176, size: 1.05, lilt: 0.17, rough: 0.022, breath: 0.08, dark: 1650 },
  mechanic: { pitch: 104, size: 0.92, lilt: 0.06, rough: 0.03, breath: 0.24, dark: 1150 },     // flat, short of air
  conductor: { pitch: 132, size: 0.98, lilt: 0.2, rough: 0.014, breath: 0.1, dark: 1550 },
  cleaner: { pitch: 214, size: 1.14, lilt: 0.16, rough: 0.018, breath: 0.14, dark: 1500 },
  // The team that went in before Reyes: Dizon in the same room, and all four of them over the radio or on a recording
  corporal: { pitch: 138, size: 0.99, lilt: 0.13, rough: 0.022, breath: 0.2, dark: 1450 },      // hurt, and trying not to show it
  dizon: { pitch: 138, size: 0.99, lilt: 0.13, rough: 0.022, breath: 0.2, dark: 2400, radio: true },
  cruz: { pitch: 152, size: 1.03, lilt: 0.16, rough: 0.014, breath: 0.14, dark: 2400, radio: true },
  manalo: { pitch: 118, size: 0.95, lilt: 0.1, rough: 0.018, breath: 0.12, dark: 2400, radio: true },
  bautista: { pitch: 82, size: 0.84, lilt: 0.09, rough: 0.03, breath: 0.2, dark: 2400, radio: true },
  // The hospital
  ruel: { pitch: 98, size: 0.88, lilt: 0.08, rough: 0.026, breath: 0.12, dark: 1150 },
  cora: { pitch: 188, size: 1.08, lilt: 0.12, rough: 0.024, breath: 0.16, dark: 1450 },
  dely: { pitch: 208, size: 1.12, lilt: 0.2, rough: 0.012, breath: 0.1, dark: 1700 },
  lito: { pitch: 118, size: 0.94, lilt: 0.11, rough: 0.018, breath: 0.1, dark: 1300 },
  tess: { pitch: 168, size: 1.06, lilt: 0.14, rough: 0.034, breath: 0.2, dark: 1300 },
  // Never seen, or gone too soon to be known
  man: { pitch: 122, size: 0.95, lilt: 0.18, rough: 0.02, breath: 0.12, dark: 1400 },
  woman: { pitch: 204, size: 1.1, lilt: 0.18, rough: 0.016, breath: 0.12, dark: 1600 },
  base: { pitch: 112, size: 0.94, lilt: 0.08, rough: 0.014, breath: 0.06, dark: 2400, radio: true },
  pilot: { pitch: 128, size: 0.98, lilt: 0.12, rough: 0.02, breath: 0.08, dark: 2400, radio: true },
  caller: { pitch: 176, size: 1.05, lilt: 0.17, rough: 0.022, breath: 0.08, dark: 2400, radio: true },
} satisfies Record<string, Voice>;
export type VoiceId = keyof typeof VOICES;
/** Speakers in a subtitle who are not standing there. */
export const OFFSTAGE: Record<string, VoiceId> = { Base: 'base', Pilot: 'pilot', Radio: 'caller', Man: 'man', Woman: 'woman', Dizon: 'dizon', Cruz: 'cruz', Manalo: 'manalo', Bautista: 'bautista' };

/** One breath of a line: its words, when it starts after the line does, and how long it lasts. */
export interface Phrase { text: string; from: number; secs: number }
/** Cut a line where a speaker would breathe. The mouth is moved by the same list. */
export function phrases(line: string): Phrase[] {
  const out: Phrase[] = []; let at = 0.08;
  for (const [text] of line.matchAll(/[^.,!?]+[.,!?]*/g)) {
    const n = text.replace(/[^a-z]/gi, '').length; if (!n) continue;
    const secs = Math.min(1.5, 0.14 + n * 0.05);
    out.push({ text, from: at, secs }); at += secs + 0.16;
  }
  return out;
}

/** First three formants of the vowels, Hz, for a grown man's mouth. */
const MOUTH: Record<string, number[]> = { a: [730, 1250, 2450], e: [560, 1750, 2500], i: [370, 2050, 2800], o: [500, 880, 2350], u: [380, 950, 2250], y: [400, 1950, 2700], m: [300, 1000, 2200] };
const HISS = /[sfhtkxcz]/i, HUM = /[mnlrwv]/i;
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export const seedOf = (text: string) => hash(text) % 100000;

/** One moment of the throat. A phrase is a row of these, evenly spaced. */
interface Moment { amp: number; vowel: number[]; breath: number; voiced: number; stress: number }
/** What the throat has to do to murmur this phrase in this voice. */
export function murmur({ text, secs }: Phrase, v: Voice): Throat {
  const row: Moment[] = [], words = text.replace(/\d/g, 'do').match(/[a-z']+/gi) ?? ['m'];   // a figure is a syllable too
  words.forEach((word, w) => {
    const beats = word.match(/[^aeiouy]*[aeiouy]+|[^aeiouy]+$/gi) ?? [word];
    // Long words carry the stress on an early beat; short ones hardly any.
    const lift = word.length > 3 ? 0.5 + (hash(word) % 100) / 200 : (hash(word) % 100) / 400;
    beats.forEach((beat, b) => {
      const open = beat.match(/[aeiouy]/i)?.[0].toLowerCase(), start = beat[0];
      if (!open) { row.push({ amp: 0.25, vowel: MOUTH.m, breath: HISS.test(start) ? 1 : 0.3, voiced: HUM.test(start) ? 1 : 0.3, stress: 0 }); return; }
      const vowel = MOUTH[open], stress = b === Math.min(1, beats.length - 1) || beats.length === 1 ? lift : lift * 0.35, soft = HUM.test(start);
      if (start.toLowerCase() !== open) row.push({ amp: soft ? 0.55 : 0.12, vowel: soft ? MOUTH.m : vowel, breath: HISS.test(start) ? 1.3 : 0.2, voiced: soft ? 1 : HISS.test(start) ? 0.15 : 0.6, stress: stress * 0.5 });
      row.push({ amp: 0.8 + 0.2 * stress, vowel, breath: 0.5, voiced: 1, stress }, { amp: 0.72 + 0.2 * stress, vowel, breath: 0.5, voiced: 1, stress: stress * 0.8 });
    });
    if (w < words.length - 1) row.push({ amp: 0.3, vowel: row[row.length - 1].vowel, breath: 0.4, voiced: 0.8, stress: 0 });
  });
  const end = text.trim().at(-1), asks = end === '?', shouts = end === '!', n = row.length - 1 || 1;
  const pitch = row.map((m, i) => {
    const u = i / n, last = Math.max(0, (u - 0.7) / 0.3);
    // Down a little all the way, up at a question, down at a full stop, and held up where there is more to come.
    const tune = 0.7 - u * 1.1 + m.stress * 2 + last * (asks ? 3.4 : end === ',' ? 0.9 : -1.2);
    return v.pitch * (1 + v.lilt * tune + (shouts ? 0.2 : 0));
  });
  return {
    dur: secs, pitch, amp: [0, ...row.map((m) => m.amp), 0], vowels: [row[0].vowel, ...row.map((m) => m.vowel), row[n]?.vowel ?? row[0].vowel].map((f) => f.map((hz) => hz * v.size)),
    breath: [v.breath, ...row.map((m) => m.breath * v.breath), v.breath * 1.5], voiced: [1, ...row.map((m) => m.voiced), 0.6],
    rough: v.rough, fry: asks || shouts ? [0, 0] : [0, 0, 0.05, 0.3], wet: [0], drive: shouts ? 2.4 : 1.5, body: 0.5, dark: v.dark * (shouts ? 1.25 : 1), tail: 0.12,
  };
}
