import * as THREE from 'three';
import { mat } from '../materials';
import type { Level } from '../level';
import type { ZType } from '../zombies';
import { HARBOUR } from '../floors';
import { HARBOUR_AT } from './spots';
import { glow, lamp } from './harbour-parts';
import { minibus } from '../interiors/bus';
import { buildRoadEnd, buildTown, buildYard } from './harbour-yard';
import { buildShed, FLARE_Y } from './harbour-shed';
import { buildDock } from './harbour-dock';
import { buildHalls } from './harbour-halls';
import { buildFerry, buildJetty, buildQuay, buildWater } from './harbour-quay';

/** Height of the bench top under the flares, at HARBOUR_AT.flare. */
export const HARBOUR_FLARE_Y = FLARE_Y;

/** Who is already here when the bus arrives. Nobody within 10 m of it. */
export const HARBOUR_ZOMBIES: [ZType, number, number][] = [
  ['walker', 55.4, 10], ['walker', 41, 54], ['walker', 13.6, 13], ['walker', 38, 74], ['walker', 26, 44], ['walker', 27.4, 9],
  ['walker', 9.6, -2.8], ['walker', 13, 1.8], ['runner', 2.2, 7.4], ['runner', 55, 31], ['runner', 21, 9.4], ['brute', 32.2, -7.4], ['bilge', 16, -8], ['bilge', 27, -6], ['dog', 33, 6], ['dog', 34.4, 6.6], ['listener', 14.6, -3.4],
];
/** Still in line at the third ticket window, first come first: x, z. All of them face the counter. */
export const HARBOUR_QUEUE: [number, number][] = [[4.6, 50.05], [5.8, 50.2], [7, 49.95], [8.3, 50.15]];
HARBOUR_ZOMBIES.push(...HARBOUR_QUEUE.map(([x, z]): [ZType, number, number] => ['walker', x, z]));
/** Kind, x, z and height. */
export const HARBOUR_PICKUPS: [type: 'ammo' | 'health' | 'shells' | 'board', x: number, z: number, y: number][] = [
  ['ammo', 23.5, 22.2, 0.5], ['ammo', 53, 76, 0.5], ['ammo', 2.6, 9.3, 0.5], ['ammo', 25.4, -17.4, 0.5],
  ['health', 23, 76, 0.5], ['health', 16, 2, 0.5], ['shells', 6.2, -2.4, 0.5], ['board', 36.8, 8.8, 0.45],
];
/** Later arrivals: none of these can be seen from the jetty. */
/** Where they come up out of the water onto the jetty: x, z and the way they face, inland of the edge. */
export const HARBOUR_CLIMBS: [number, number, number][] = [[18.9, -11.4, Math.PI / 2], [27.1, -19, -Math.PI / 2], [18.9, -29.6, Math.PI / 2], [27.1, -11.6, -Math.PI / 2], [18.9, -22.6, Math.PI / 2], [23, -32.4, 0], [27.1, -22.8, -Math.PI / 2]];
export const HARBOUR_WAVES: [number, number][] = [[2.6, 0], [9, 9.2], [9, 17.8], [14, 27.2], [31.6, 17.8], [36.8, 26.4]];

/** The harbour: road end, container yard, customs shed, quay and jetty, a dry dock and a fish pier east of them, and four halls to the south. Before dawn, in the rain. */
export function buildHarbour(L: Level) {
  const warm: [number, number, number][] = [], red: [number, number, number][] = [], lit: number[][] = [], alarm: number[][] = [];
  // The quay is one slab standing in the water; land runs on behind the fences.
  L.box(0, 40, -2.2, 0, -10, 36, mat(0x4a4e50, 'grunge'), false);
  L.box(-60, 0, -2.2, -0.02, -10, 90, mat(0x3a3e40, 'grunge'), false); L.box(0, 70, -2.2, -0.02, 36, 110, mat(0x3a3e40, 'grunge'), false);
  buildWater(L); buildTown(L);
  buildRoadEnd(L); buildYard(L, warm, red, lit, alarm);
  const { bus } = HARBOUR_AT; minibus(L, (bus.x0 + bus.x1) / 2, (bus.z0 + bus.z1) / 2);
  buildShed(L, warm, lit);
  buildQuay(L, warm, red, lit, alarm); buildJetty(L, warm, red, lit, alarm); buildFerry(L);
  buildDock(L, alarm); buildHalls(L);
  glow(L.group, lamp(0xfff0c8, 0xffe2a8, 1.7), lit); glow(L.group, lamp(0x8a2018, 0xff2a18, 1.6), alarm);
  L.lamps[HARBOUR] = { warm, red };
  // The sky belongs to the streets' group, which is not drawn here: the same dome again, round the eye.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(280, 24, 12), L.sky);
  sky.frustumCulled = false; sky.renderOrder = 1;
  sky.onBeforeRender = (_r, _s, camera) => { sky.position.set(camera.position.x - L.storeys[HARBOUR].position.x, camera.position.y, camera.position.z); sky.scale.setScalar((camera as THREE.PerspectiveCamera).far * 0.98 / 280); sky.updateMatrixWorld(); };
  L.group.add(sky);
}
