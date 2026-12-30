/** Where things happen in the two places of Acts 4 and 5, in each place's own coordinates. The builders draw round these and the story uses them. */
export type Spot = [number, number];

/** The transit depot: one tall hall, z 4..20, and four rooms south of it that open only onto the hall. */
export const DEPOT_AT = {
  /** The minibus that brought everybody, nose to the east. Its door is on the south side. */
  bus: { x0: 12.4, x1: 18.6, z0: 9.9, z1: 12.1 }, arrive: [17.6, 14.2] as Spot, board: [17.65, 12.9] as Spot,
  trio: { nurse: [15.4, 14.4], student: [19.4, 14.6], groundskeeper: [16.4, 15.8] } as Record<string, Spot>,
  driver: [20.4, 12.4] as Spot, mechanic: [14.2, 27] as Spot, conductor: [18.8, 25.2] as Spot, cleaner: [16.5, 30.4] as Spot,
  /** Bench top in the workshop, locker room bench, canteen counter, gate panel on the south wall of the control room. */
  fuse: [5, 32.9] as Spot, axe: [26, 33] as Spot, bottles: [20.8, 32] as Spot, bandages: [23.2, 28] as Spot, panel: [34, 33.2] as Spot,
  /** Roller gates in the end walls: they come in by the west one and drive out by the east one. */
  west: { x: 2, z0: 8, z1: 14 }, east: { x: 38, z0: 8, z1: 14 }, breach: [4, 11] as Spot,
  /** Doors in the wall z 20, 1.6 wide. Rooms: x 2..11, 11..22, 22..30 and 30..38, all z 20..34. */
  doors: { workshop: 6.5, canteen: 16.5, lockers: 26, control: 34 },
  /** The way out to the bus yard, beside the pump, and the side door of the control room, to the offices. */
  yard: [21.6, 4] as Spot, link: [38, 22] as Spot,
};

/**
 * Everything one can stand on in the depot, as [x0, z0, x1, z1]: the hall with its rooms, then north of it the yard, the fuel store and the
 * service run, and round the south the staff link, the corridor, lost property, payroll, the route office, the public entry, the ticket hall and dispatch.
 */
export const DEPOT_ROOMS = {
  hall: [2, 4, 38, 34], yard: [-7.5, -28, 37, 4], fuel: [-7.5, -39.5, 37, -28], run: [37, -39.5, 43.5, 4],
  link: [38, 20, 43.5, 34], corridor: [2, 34, 43.5, 40], lost: [2, 40, 14, 52], pay: [14, 40, 26, 52], route: [26, 40, 37, 52], entry: [37, 40, 43.5, 52], tickets: [14, 52, 43.5, 74.5], dispatch: [2, 52, 14, 74.5],
} as const;
/** The harbour: container yard z -10..36, a customs shed in it, and a jetty over the water to the north. */
export const HARBOUR_AT = {
  bus: { x0: 18.9, x1: 25.1, z0: 32.9, z1: 35.1 }, arrive: [22, 31] as Spot,
  trio: { nurse: [19.8, 30.4], student: [24.2, 30.6], groundskeeper: [20.6, 32], driver: [25, 31.6], cleaner: [23.2, 32], conductor: [27, 30.6] } as Record<string, Spot>,
  /** Customs shed x 4..18, z -6..6, one room. Its only door is in the south wall. */
  shed: { x0: 4, x1: 18, z0: -6, z1: 6, door: 11 }, flare: [6.2, -5] as Spot,
  /** The jetty is a deck x 18..28, z -34..-10. Water everywhere else north of z -10 and east of x 40. */
  jetty: { x0: 18, x1: 28, z0: -34, z1: -10 }, beacon: [23, -21] as Spot, board: [23, -32.6] as Spot,
  /** Where the last thing comes from: the open quay at the foot of the jetty. */
  hulk: [23, -1] as Spot,
};

/**
 * Part of Bonifacio Global City, laid out on its own grid: 26th, 28th and 30th Street run along x, 5th, 7th, 9th and 11th Avenue along z.
 * The helicopter sets down in the park at the east end. Marrow Court is past the west end of 28th Street.
 */
export const CITY_AT = {
  avenues: { fifth: [40, 50], seventh: [88, 98], ninth: [136, 146], eleventh: [180, 190] } as Record<string, Spot>,
  streets: { s26: [-38, -28], s28: [16, 26], s30: [68, 78] } as Record<string, Spot>,
  /** The middle of the landing circle, and where the boots touch the grass. */
  landing: [163, -6] as Spot, arrive: [160.4, 1.6] as Spot,
  /** The army checkpoint across 28th Street, and how near sets off the tower behind it. */
  checkpoint: [133, 21] as Spot, wall: 128,
  /** Where to stand at the padlocked gate across 9th Avenue. */
  north: [139.6, 14.6] as Spot,
  /** The gate card, on the crate beside Dr. Lim's bed in the function room of the hotel. The breaker, in the yard on 26th Street. */
  card: [174.1, 64.9] as Spot, /** In front of the staff stairs, at the end of the corridor beside the lifts. */ stairs: [169.8, 54.35] as Spot, breaker: [108, -13.6] as Spot,
  /** The field clinic x 100..134, z 34..60, in from 9th Avenue and out by a roller gate onto 7th. */
  clinic: { x0: 100, x1: 134, z0: 34, z1: 60 }, gate: [100, 47] as Spot, panel: [101.2, 42.6] as Spot,
  /** The fire engine on 7th Avenue carries the hydrant key. */
  valve: [93.2, -13] as Spot,
  /** High Street x 50..88, z 38..56. A fuel truck burns across it at `blaze`, with a hydrant in front. */
  hydrant: [64, 40.2] as Spot, blaze: { x0: 53, x1: 58, z0: 38, z1: 56 },
  /** The west end of 28th Street, at the back fence of Marrow Court. */
  court: [-0.7, 21] as Spot,
};
