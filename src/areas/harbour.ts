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
import { buildFerry, buildJetty, buildQuay, buildWater } from './harbour-quay';

/** Height of the bench top under the flares, at HARBOUR_AT.flare. */
export const HARBOUR_FLARE_Y = FLARE_Y;

/** Who is already here when the bus arrives. Nobody within 10 m of it. */
export const HARBOUR_ZOMBIES: [ZType, number, number][] = [
  ['walker', 9, 21], ['walker', 6, 17.6], ['walker', 20.5, 20], ['walker', 26.4, 17.8], ['walker', 13.6, 17.8], ['walker', 37, 19], ['walker', 9, 12.4], ['walker', 27.4, 9],
  ['walker', 9.6, -2.8], ['walker', 13, 1.8], ['runner', 2.2, 7.4], ['runner', 36.9, 11.6], ['runner', 21, 9.4], ['brute', 32.2, -7.4],
];
/** Kind, x, z and height. */
export const HARBOUR_PICKUPS: [type: 'ammo' | 'health' | 'shells' | 'board', x: number, z: number, y: number][] = [
  ['ammo', 23.5, 22.2, 0.5], ['ammo', 36.4, 25.6, 0.5], ['ammo', 2.6, 9.3, 0.5], ['ammo', 25.4, -17.4, 0.5],
  ['health', 30.5, 12, 0.5], ['health', 16, 2, 0.5], ['shells', 6.2, -2.4, 0.5], ['board', 36.8, 8.8, 0.45],
];
/** Later arrivals: none of these can be seen from the jetty. */
export const HARBOUR_WAVES: [number, number][] = [[2.6, 0], [9, 9.2], [9, 17.8], [14, 27.2], [31.6, 17.8], [36.8, 26.4]];

/** The harbour: road end, container yard, customs shed, quay and jetty. Outdoors, before dawn, in the rain. */
export function buildHarbour(L: Level) {
  const warm: [number, number, number][] = [], red: [number, number, number][] = [], lit: number[][] = [], alarm: number[][] = [];
  // The quay is one slab standing in the water; land runs on behind the fences.
  L.box(0, 40, -2.2, 0, -10, 36, mat(0x4a4e50, 'grunge'), false);
  L.box(-60, 0, -2.2, -0.02, -10, 90, mat(0x3a3e40, 'grunge'), false); L.box(0, 70, -2.2, -0.02, 36, 90, mat(0x3a3e40, 'grunge'), false);
  buildWater(L); buildTown(L);
  buildRoadEnd(L); buildYard(L, warm, red, lit, alarm);
  const { bus } = HARBOUR_AT; minibus(L, (bus.x0 + bus.x1) / 2, (bus.z0 + bus.z1) / 2);
  buildShed(L, warm, lit);
  buildQuay(L, warm, red, lit, alarm); buildJetty(L, warm, red, lit, alarm); buildFerry(L);
  glow(L.group, lamp(0xfff0c8, 0xffe2a8, 1.7), lit); glow(L.group, lamp(0x8a2018, 0xff2a18, 1.6), alarm);
  L.lamps[HARBOUR] = { warm, red };
  // The sky belongs to the streets' group, which is not drawn here: the same dome again, round the eye.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(280, 24, 12), L.sky);
  sky.frustumCulled = false; sky.renderOrder = 1;
  sky.onBeforeRender = (_r, _s, camera) => { sky.position.set(camera.position.x - L.storeys[HARBOUR].position.x, camera.position.y, camera.position.z); sky.scale.setScalar((camera as THREE.PerspectiveCamera).far * 0.98 / 280); sky.updateMatrixWorld(); };
  L.group.add(sky);
}
