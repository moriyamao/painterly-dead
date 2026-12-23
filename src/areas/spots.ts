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
};

/** The harbour: container yard z -10..36, a customs shed in it, and a jetty over the water to the north. */
export const HARBOUR_AT = {
  bus: { x0: 18.9, x1: 25.1, z0: 32.9, z1: 35.1 }, arrive: [22, 31] as Spot,
  trio: { nurse: [19.8, 30.4], student: [24.2, 30.6], groundskeeper: [20.6, 32], driver: [25, 31.6], cleaner: [23.2, 32] } as Record<string, Spot>,
  /** Customs shed x 4..18, z -6..6, one room. Its only door is in the south wall. */
  shed: { x0: 4, x1: 18, z0: -6, z1: 6, door: 11 }, flare: [6.2, -5] as Spot,
  /** The jetty is a deck x 18..28, z -34..-10. Water everywhere else north of z -10 and east of x 40. */
  jetty: { x0: 18, x1: 28, z0: -34, z1: -10 }, beacon: [23, -21] as Spot, board: [23, -32.6] as Spot,
  /** Where the last thing comes from: the open quay at the foot of the jetty. */
  hulk: [23, -1] as Spot,
};
