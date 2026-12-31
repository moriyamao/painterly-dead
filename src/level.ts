import { tiles } from './tiles';
import * as THREE from 'three';
import { mat, uniqueMat, boxGeo, stationPaint, signMaterial, skyMaterial, halls } from './materials';
import { NavGrid, type Box } from './nav';
import { C } from './palette';
import { Kit } from './interiors/kit';
import { furnishRoom1 } from './interiors/room1';
import { furnishRoom2 } from './interiors/room2';
import { furnishRoom3, furnishRoom5, furnishRoom6 } from './interiors/bedrooms';
import { furnishRoom4 } from './interiors/storage';
import { furnishGeneratorRoom, furnishCorridor, furnishLobby } from './interiors/common';
import { furnishKiosk, furnishShed } from './interiors/outside';
import { NOTES } from './story';
import { dressStreets } from './interiors/streets';
import { bus } from './interiors/bus';
import { buildStairs } from './interiors/stairs';
import { PLANS } from './condo/plan';
import { furnishFloor2 } from './condo/floor2';
import { furnishFloor3 } from './condo/floor3';
import { furnishFloor4 } from './condo/floor4';
import { CITY, CORE, DEPOT, HARBOUR, OFFSET, RIDE, SEAM, TOP, floorAt, inCondo, inYard, roofed } from './floors';
import { buildRide, type RideParts } from './ride-bus';
import { buildDepot } from './areas/depot';
import { buildHarbour } from './areas/harbour';
import { buildCity } from './areas/city';
import type { CityParts } from './areas/city-parts';
import { inGroup, local } from './areas/harbour-parts';
import { cyl, Shade, band, building, cap, carBody, coach, grown, rect, streetLamp, streetTree, walls, waterTower, type Kind } from './areas/build';

export const WALL_H = 3;
export const DOOR_H = 2.2;

export interface Door {
  id: number; name: string;
  x: number; z: number; axis: 'x' | 'z'; width: number;
  open: boolean; locked: boolean; barricaded: boolean; isExit: boolean;
  breakTimer: number; attacked: boolean; openAmt: number;
  /** Story locks only: the player has tried it, and the chain shown while it is locked. */
  tried: boolean; chain?: THREE.Group;
  pivot: THREE.Group; planks: THREE.Group; box: Box; baseRot: number;
}

export interface EmergencyLight { light: THREE.PointLight; mat: THREE.MeshLambertMaterial; phase: number; base: number }
export interface CeilingLight { light: THREE.PointLight; mat: THREE.MeshLambertMaterial; base: number }

// The condo ground floor sits at x 2..38, z 4..34. The open world around it spans -40..80.
export const SPAWNS = {
  player: { x: -10, z: 20, yaw: -Math.PI / 2 },   // on the street, facing the condo entrance
  walkers: [[7, 29], [17, 31], [24, 29], [13, 14], [21, 11], [12, -14], [60, 22], [-12, 64], [8.3, 15.2], [-26, 25]] as [number, number][],
  runners: [[32, 27], [-12, -24], [66, 6]] as [number, number][],
  boss: { x: 32, z: 9 },
  fuel: [[21, 33], [-35.5, 20], [68, 32]] as [number, number][],          // condo unit, gas station kiosk, park shed
  key: [6.17, 13.3] as [number, number], cutters: [11, 10.35] as [number, number],   // laundry table, beside the bicycle in room 5
  health: [[19, 33], [8.8, 16.5], [20, -20], [66.9, 32.9]] as [number, number][],
  ammo: [[6.5, 31], [25, 16.5], [-27, 17.5], [52, 10], [-36.45, 21.2]] as [number, number][],
  board: [[12.5, 31], [28, 25.5], [-4.5, 14], [6, -4]] as [number, number][],
  // The ground floor and the block, then the three floors above.
  bottle: [[-29, 22], [65.5, 44], [28, 30], [107, 16], [111.5, 67]] as [number, number][],
  bandage: [[16.5, 31], [-13.5, 30], [47, 27], [97, 30], [98.5, 68.5], [103.5, -26]] as [number, number][],
};
export interface FireLight { light: THREE.PointLight; mat: THREE.MeshLambertMaterial; phase: number }

export class Level {
  group = new THREE.Group();
  colliders: Box[] = [];
  doors: Door[] = [];
  emergency: EmergencyLight[] = [];
  /** Moving parts of the depot and the harbour: the roller gates, the ferry, and the beacon's lit lamp. Set by the builders. */
  gates: { west: THREE.Group; east: THREE.Group } | null = null; ferry: THREE.Group | null = null; beacon: THREE.Group | null = null;
  /** What moves in the city: towers that come down, the clinic gate, the burning street, and the helicopter. */
  city!: CityParts;
  /** Lamps and cabin of the minibus outside the transit office. */
  busLights: THREE.Group | null = null;
  sky!: THREE.MeshLambertMaterial;
  /** The street's own sky; the city has another, and only one is drawn. */
  dome!: THREE.Mesh; cityDome!: THREE.Mesh;
  /** The way from 28th Street into the park. */
  gate!: { open: THREE.Group; shut: THREE.Group };
  /** What stands too high to throw a moon shadow: it would put out the moon. */
  private towers = new Kit(this, false);
  ceiling: CeilingLight[] = [];
  moon: THREE.PointLight[] = [];
  fires: FireLight[] = [];
  nav = new NavGrid();
  kit = new Kit(this);
  /** Soft dark at the foot of things. One mesh a place. */
  shade = new Shade();
  /** The street and ground floor, then one group per upper storey. Only the player's storey is drawn. */
  storeys: THREE.Group[] = [];
  /** Every light in the condo. The rig moves to the storey the player is on, so upper floors cost no extra lights. */
  rig = new THREE.Group(); fireLights = new THREE.Group();
  readonly stairWall = mat(C.plasterDark, 'grunge');
  /** Everything that moves in the bus on the way to the harbour. */
  ride!: RideParts;
  generator = { x: 35.6, z: 32.2 };
  genLamp!: THREE.MeshLambertMaterial;
  genBody!: THREE.Group;

  constructor() {
    const world = this.group;
    this.storeys.push(this.group = new THREE.Group());
    this.build();
    this.kit.finish(); this.shade.finish(this.group);
    this.batchProps();
    for (let f = 1; f <= TOP; f++) this.buildStorey(f);
    this.buildArea(DEPOT, buildDepot); this.buildArea(HARBOUR, buildHarbour); this.buildArea(CITY, buildCity);
    this.buildArea(RIDE, buildRide);
    for (const f of [0, HARBOUR, CITY]) tiles(this.storeys[f]);
    // Doors, lamps and other small parts of the street and the condo are left out while the player is still in the city.
    for (const g of this.storeys[0].children) if (g !== this.gate.open && g !== this.gate.shut) for (const o of g.children) o.traverse((q) => q.layers.set(1));
    this.homes = this.rig.children.map((l) => l.position.clone());
    this.group = world;
    world.add(...this.storeys, this.rig, this.fireLights);
    this.show(0);
    this.nav.build(this.colliders, this.doors);
  }

  /** Draw one storey and light it. */
  show(floor: number) {
    // The street and the city are one place in two patches of the map: 28th Street ends at the park gate. Seen from either, the other is drawn beside it.
    const pair = floor === 0 || floor === CITY; halls.value = floor === HARBOUR ? 1 : 0;
    this.storeys.forEach((g, i) => { g.visible = i === floor || (pair && (i === 0 || i === CITY)); });
    this.storeys[0].position.x = floor === CITY ? SEAM : 0; this.storeys[CITY].position.x = floor === 0 ? OFFSET[CITY].x - SEAM : OFFSET[CITY].x;
    this.fireLights.position.x = this.storeys[0].position.x; this.dome.visible = floor === 0; this.cityDome.visible = floor === CITY;
    this.rig.position.set(OFFSET[floor].x, 0, OFFSET[floor].z);
    // The same lamps serve every place: away from the condo they hang where that place wants them, and the rest are put out of reach.
    const lamps = this.lamps[floor], homes = this.homes; if (this.hung) { this.hung = ''; for (const c of this.ceiling) if (c.light.intensity) c.light.intensity = c.base; }
    this.rig.children.forEach((l, i) => { if (lamps) l.position.set(0, -900, 0); else if (homes[i]) l.position.copy(homes[i]); });
    if (!lamps) return;
    lamps.warm.slice(0, this.ceiling.length).forEach(([x, y, z], i) => this.ceiling[i].light.position.set(x, y, z));
    lamps.red.slice(0, this.emergency.length).forEach(([x, y, z], i) => this.emergency[i].light.position.set(x, y, z));
  }
  /** What a boot comes down on. */
  under(x: number, z: number): 'stone' | 'grass' | 'tile' {
    const f = floorAt(x, z), lx = x - OFFSET[f].x, lz = z - OFFSET[f].z, r = Math.hypot(lx - 163, lz + 6);
    if (f === CITY && this.city.roofs.some(([a, b, c, d]) => lx > a && lx < b && lz > c && lz < d)) return 'tile';
    if (f === CITY) return lx > 147 && lx < 179 && lz > -27 && lz < 12.8 && !(r > 11.8 && r < 14.4) && !(lx > 175 && lz > 2.4) && !(lx > 159.8 && lx < 167.2 && lz > 3.4) ? 'grass' : 'stone';
    if (f !== 0) return f === HARBOUR && !roofed(x, z) || inYard(x, z) ? 'stone' : 'tile';
    if (inCondo(x, z)) return 'tile';
    return (x > -21 && x < -3) || (z > 41 && z < 58) || (x > -3 && x < 30 && z > -24 && z < 3.5) || (x < -21 && z > 11 && z < 32) || (x < 2 && z > 16 && z < 24) || (x > 42 && z > 19 && z < 21) || (x > 59 && x < 61) ? 'stone' : 'grass';
  }
  /** Where the condo's lamps go while the player is somewhere else, in that place's coordinates. At most 11 warm ones and 5 red ones. */
  lamps: Record<number, { warm: [number, number, number][]; red: [number, number, number][] }> = {};
  private homes: THREE.Vector3[] = [];
  /** Where some of the depot's lamps go while the player is in one of its wings, by their number. */
  wingLamps: Record<'yard' | 'offices', { warm: Record<number, [number, number, number]>; red: Record<number, [number, number, number]> }> | null = null;
  private hung = '';
  /** Lamps that moved come up from nothing. */
  private hang(where: '' | 'yard' | 'offices') {
    if (where === this.hung || !this.wingLamps) return; this.hung = where;
    const at = where ? this.wingLamps[where] : null, home = this.lamps[DEPOT];
    this.ceiling.forEach((c, i) => { const [x, y, z] = at?.warm[i] ?? home.warm[i] ?? [0, -900, 0], p = c.light.position; if (p.x === x && p.z === z) return; p.set(x, y, z); c.light.intensity *= 0.02; });
    this.emergency.forEach((c, i) => c.light.position.set(...(at?.red[i] ?? home.red[i] ?? [0, -900, 0] as [number, number, number])));
  }
  /** The depot's yard and its offices, drawn only while there is a way to see them, and the roof of one bus out there that something steps on. */
  wings: { yard: THREE.Group; offices: THREE.Group } | null = null; busRoof: THREE.Object3D | null = null;
  /** Which wings can be seen from (x, z), standing in the depot. A scene may look anywhere, so it gets both. */
  showWings(x: number, z: number, dt: number, all = false) {
    const w = this.wings; if (!w) return;
    const lx = x - OFFSET[DEPOT].x, open = (name: string) => (this.doors.find((d) => d.name === name)?.openAmt ?? 0) > 0.01;
    const north = z < 4.1 && !(lx > 38 && z > 3.9), south = z > 33.9 || (lx > 37.9 && z > 19.9);
    // Whoever opens the side door of the control room sees the offices lit before stepping in.
    this.hang(all ? '' : south || (lx > 30 && z > 20 && open('depot-link')) ? 'offices' : north ? 'yard' : '');
    for (const c of this.ceiling) if (c.light.intensity > 0 && c.light.intensity < c.base) c.light.intensity = Math.min(c.base, c.light.intensity + c.base * dt * 1.6);
    w.yard.visible = all || north || (!south && open('depot-yard')); w.offices.visible = all || south || (!north && open('depot-link'));
  }

  /** A place away from the condo, built in its own coordinates and then moved to its patch of the map, as the storeys are. */
  private buildArea(f: number, build: (L: Level) => void) {
    const ground = this.colliders, firstDoor = this.doors.length;
    this.storeys.push(this.group = new THREE.Group());
    this.group.position.set(OFFSET[f].x, 0, OFFSET[f].z);
    this.colliders = []; this.kit = new Kit(this);
    build(this);
    this.papers(f);
    this.settle(f, ground, firstDoor);
  }

  /** An upper storey is built in the ground floor's coordinates, then its hit boxes and doors move to its own patch of the map. */
  private buildStorey(f: number) {
    const plan = PLANS.find((p) => p.level === f + 1)!, o = OFFSET[f], ground = this.colliders, firstDoor = this.doors.length;
    this.storeys.push(this.group = new THREE.Group());
    this.group.position.set(o.x, 0, o.z);
    this.colliders = []; this.kit = new Kit(this);
    const inner = mat(C.plaster, 'grunge'), outer = mat(C.plasterDark, 'grunge'), tint = mat([C.teal, 0x8a7f6a, 0x5d6660][f - 1], 'grunge');
    const slab = (y0: number, y1: number, m: THREE.Material, hall: THREE.Material) => {
      this.box(1.9, 38.1, y0, y1, 18, 22, hall, false); this.box(1.9, 38.1, y0, y1, 22, 34.1, m, false); this.box(1.9, 26, y0, y1, 7.9, 18, m, false);
      this.box(26, CORE.x0 - 0.2, y0, y1, 3.9, 18, hall, false); this.box(CORE.x0 - 0.2, 38.1, y0, y1, CORE.foot, 18, hall, false);
    };
    slab(-0.2, 0, mat(C.floor, 'planks'), mat(C.floorDark, 'tiles'));
    for (const r of plan.rooms) if (r.floor === 'tiles') this.box(r.rect[0], r.rect[2], -0.02, 0.003, r.rect[1], r.rect[3], mat(C.floor, 'tiles'), false); slab(WALL_H, WALL_H + 0.2, mat(C.ceiling, 'grunge'), mat(C.ceiling, 'grunge'));
    if (f === TOP) this.box(CORE.x0 - 0.2, 38.1, WALL_H, WALL_H + 0.2, 3.9, CORE.foot, mat(C.ceiling, 'grunge'), false);
    for (const w of plan.walls) {
      if (w.at === 34.2 || w.at === 11.2) continue;            // the stair core builds its own
      const rim = w.at === 34 || w.at === 2 || w.at === 38 || w.at === 4 || w.at === 8;
      this.wall(w.axis, w.at, w.from, w.to, w.gaps.map((g) => [g.center, g.width]), rim ? outer : w.at < 22 && w.axis === 'x' ? tint : inner);
    }
    for (const d of plan.doors) { const k = this.door(d.id, d.axis, d.x, d.z, d.width, d.state === 'open'); k.locked = d.state === 'locked'; }
    for (const w of plan.windows) {
      if (w.wall === 'west') this.pane('z', 2, w.at, 1); else this.pane('x', w.wall === 'north' ? 34 : 8, w.at, w.wall === 'north' ? -1 : 1);
    }
    for (const l of this.emergency) { const { x, z } = l.light.position; this.box(x - 0.12, x + 0.12, WALL_H - 0.16, WALL_H, z - 0.12, z + 0.12, l.mat, false); }
    for (const l of this.ceiling) { const { x, z } = l.light.position; this.box(x - 0.45, x + 0.45, WALL_H - 0.08, WALL_H, z - 0.14, z + 0.14, l.mat, false); }
    // The plan is the hit box; the furnishing modules only draw.
    for (const p of plan.furniture) if (p.solid) this.solid(p.rect[0], p.rect[2], p.height, p.rect[1], p.rect[3]);
    [furnishFloor2, furnishFloor3, furnishFloor4][f - 1](this, plan);
    buildStairs(this, f);
    this.papers(f);
    this.settle(f, ground, firstDoor);
  }
  private settle(f: number, ground: Box[], firstDoor: number) {
    const o = OFFSET[f];
    this.kit.finish(); this.shade.finish(this.group); this.batchProps();
    for (const b of this.colliders) ground.push({ minX: b.minX + o.x, maxX: b.maxX + o.x, minY: b.minY, maxY: b.maxY, minZ: b.minZ + o.z, maxZ: b.maxZ + o.z });
    this.colliders = ground;
    for (const d of this.doors.slice(firstDoor)) { d.x += o.x; d.z += o.z; d.box = { ...d.box, minX: d.box.minX + o.x, maxX: d.box.maxX + o.x, minZ: d.box.minZ + o.z, maxZ: d.box.maxZ + o.z }; }
  }

  // Batch only immutable boxes. Textured boxes must retain their world-scaled UVs.
  private batchProps() {
    const batches = new Map<THREE.MeshLambertMaterial, THREE.Mesh<THREE.BoxGeometry>[]>();
    for (const obj of this.group.children) {
      if (!(obj instanceof THREE.Mesh && obj.geometry instanceof THREE.BoxGeometry && !obj.matrixAutoUpdate)) continue;
      if (!batches.has(obj.material)) batches.set(obj.material, []);
      batches.get(obj.material)!.push(obj);
    }
    const transform = new THREE.Matrix4();
    const unit = boxGeo(1, 1, 1);
    for (const [material, boxes] of batches) {
      if (boxes.length < 2) continue;
      const batch = new THREE.InstancedMesh(unit, material, boxes.length);
      batch.castShadow = batch.receiveShadow = true;
      for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i];
        const { width, height, depth } = box.geometry.parameters;
        transform.makeScale(width, height, depth).setPosition(box.position);
        batch.setMatrixAt(i, transform);
        this.group.remove(box);
      }
      this.group.add(batch);
    }
  }

  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material, collide = true): THREE.Mesh {
    const mesh = new THREE.Mesh(boxGeo(x1 - x0, y1 - y0, z1 - z0), m);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.castShadow = true; mesh.receiveShadow = true;   // static moon shadow map, rendered once
    this.group.add(mesh);
    if (collide) this.colliders.push({ minX: x0, maxX: x1, minY: y0, maxY: y1, minZ: z0, maxZ: z1 });
    return mesh;
  }
  solid(x0: number, x1: number, y1: number, z0: number, z1: number) {
    this.colliders.push({ minX: x0, maxX: x1, minY: 0, maxY: y1, minZ: z0, maxZ: z1 });
  }

  wall(axis: 'x' | 'z', c: number, a0: number, a1: number, gaps: [number, number][], m: THREE.Material, high = WALL_H) {
    const T = 0.1;
    const seg = (s: number, e: number, y0: number, y1: number) => {
      if (e - s < 0.01) return;
      if (axis === 'x') this.box(s, e, y0, y1, c - T, c + T, m);
      else this.box(c - T, c + T, y0, y1, s, e, m);
    };
    let cur = a0;
    for (const [gc, gw] of [...gaps].sort((p, q) => p[0] - q[0])) {
      seg(cur, gc - gw / 2, 0, high);
      seg(gc - gw / 2, gc + gw / 2, DOOR_H, high);
      cur = gc + gw / 2;
    }
    seg(cur, a1, 0, high);
  }

  door(name: string, axis: 'x' | 'z', x: number, z: number, width: number, open: boolean, isExit = false, lock?: 'glass' | 'chain' | 'pile') {
    const id = this.doors.length;
    const pivot = new THREE.Group();
    const baseRot = axis === 'x' ? 0 : -Math.PI / 2;
    if (axis === 'x') pivot.position.set(x - width / 2, 0, z); else pivot.position.set(x, 0, z - width / 2);
    const m = lock === 'glass' ? mat(0x3c6764, 'grunge') : lock ? mat(0x34493a, 'planks') : mat(isExit ? C.exitDoor : C.door, 'planks');
    const panel = new THREE.Mesh(boxGeo(width - 0.04, DOOR_H - 0.04, 0.08), m);
    panel.position.set(width / 2, DOOR_H / 2, 0);
    pivot.add(panel);
    const knob = new THREE.Mesh(boxGeo(0.08, 0.08, 0.2), mat(C.bone));
    knob.position.set(width - 0.15, 1.05, 0);
    pivot.add(knob);
    if (isExit) {
      const sign = new THREE.Mesh(boxGeo(0.7, 0.22, 0.3), mat(0x1f3a22, 'none', 0x2bd24a, 0.6));
      sign.position.set(width / 2, DOOR_H + 0.35, 0);
      pivot.add(sign);
    }
    let chain: THREE.Group | undefined;
    if (lock === 'glass') {
      // Shop door: dark glass above a kick panel, with the keeper's card in it.
      const add = (w: number, h: number, d: number, u: number, y: number, mm: THREE.Material) => { const o = new THREE.Mesh(boxGeo(w, h, d), mm); o.position.set(u, y, 0); pivot.add(o); };
      add(width - 0.34, 1.2, 0.1, width / 2, 1.42, mat(0x1f2a3a)); add(width - 0.04, 0.07, 0.13, width / 2, 0.78, mat(0x59605e, 'grunge'));
      add(0.42, 0.28, 0.12, width / 2, 1.5, mat(0xe2dac2, 'none', 0xe2dac2, 0.3)); add(0.3, 0.05, 0.125, width / 2, 1.55, mat(0x673a32)); add(0.24, 0.04, 0.125, width / 2, 1.45, mat(0x35363a));
    } else if (lock === 'pile') {
      // The foot of the stairs, stuffed with furniture from the flats: a mattress, a table on end, two chairs.
      pivot.visible = false;
      chain = new THREE.Group(); chain.position.set(x, 0, z);
      const add = (w: number, h: number, d: number, u: number, y: number, v: number, mm: THREE.Material, rx = 0, rz = 0) => { const o = new THREE.Mesh(boxGeo(w, h, d), mm); o.position.set(u, y, v); o.rotation.set(rx, 0, rz); chain!.add(o); };
      const oak = mat(C.wood, 'planks'), dark = mat(C.woodDark, 'planks'), tick = mat(0x8d8670, 'grunge');
      add(1.5, 1.05, 0.08, 0, 0.55, -0.1, oak, -0.06); for (const s of [-0.62, 0.62]) add(0.08, 0.08, 0.5, s, 0.95, -0.32, dark);
      add(1.52, 1.5, 0.22, 0.02, 1.42, -0.42, tick, -0.16, 0.05);
      for (const s of [-1, 1]) { add(0.42, 0.05, 0.42, s * 0.4, 0.45, 0.24, dark, 0, s * 0.08); add(0.42, 0.5, 0.05, s * 0.4, 0.72, 0.04, dark, -0.1, s * 0.08); for (const a of [-0.17, 0.17]) for (const b of [0.07, 0.41]) add(0.05, 0.45, 0.05, s * 0.4 + a, 0.22, b, dark); }
      this.group.add(chain);
    } else if (lock) {
      // Two battens on the boards, and a chain across the outside with a padlock and a tag.
      for (const y of [0.35, 1.8]) { const b = new THREE.Mesh(boxGeo(width - 0.1, 0.14, 0.12), mat(0x26352c, 'planks')); b.position.set(width / 2, y, 0); pivot.add(b); }
      chain = new THREE.Group(); chain.position.set(x, 0, z); chain.rotation.y = baseRot;
      const link = mat(0x4c5557), pin = mat(0x353c3f), part = (w: number, h: number, u: number, y: number, r: number, mm: THREE.Material, d = 0.3) => { const o = new THREE.Mesh(boxGeo(w, h, d), mm); o.position.set(u, y, 0); o.rotation.z = r; chain!.add(o); };
      for (const s of [-1, 1]) for (let i = 0; i < 13; i++) part(0.145, i % 2 ? 0.035 : 0.085, (i - 6) * 0.115, 1.12 + s * (i - 6) * 0.046, s * 0.38, i % 2 ? pin : link, i % 2 ? 0.24 : 0.27);
      part(0.17, 0.17, 0, 1.02, 0, mat(0x8a6c34), 0.36); part(0.1, 0.1, 0, 1.15, 0, link, 0.33);
      part(0.13, 0.22, 0.2, 0.9, 0.12, mat(0xb8a67c), 0.32);
      this.group.add(chain);
    }
    this.group.add(pivot);
    const planks = new THREE.Group();
    planks.position.set(x, 0, z);
    planks.rotation.y = baseRot;
    const pm = mat(C.wood, 'planks');
    [[0.6, 0.12], [1.15, -0.1], [1.7, 0.07]].forEach(([y, rot]) => {
      const p = new THREE.Mesh(boxGeo(width + 0.5, 0.16, 0.3), pm);
      p.position.y = y; p.rotation.z = rot;
      planks.add(p);
    });
    planks.visible = false;
    this.group.add(planks);
    const hw = width / 2;
    const box: Box = axis === 'x'
      ? { minX: x - hw, maxX: x + hw, minY: 0, maxY: DOOR_H, minZ: z - 0.1, maxZ: z + 0.1 }
      : { minX: x - 0.1, maxX: x + 0.1, minY: 0, maxY: DOOR_H, minZ: z - hw, maxZ: z + hw };
    const d: Door = { id, name, x, z, axis, width, open, locked: isExit || !!lock, tried: false, chain, barricaded: false, isExit, breakTimer: 0, attacked: false, openAmt: open ? 1 : 0, pivot, planks, box, baseRot };
    pivot.rotation.y = baseRot + d.openAmt * Math.PI * 0.5;
    this.doors.push(d);
    return d;
  }

  private windowAt(axis: 'x' | 'z', c: number, a: number, inward: number) {
    this.pane(axis, c, a, inward);
    const l = new THREE.PointLight(0x7f9fe0, 9, 9, 1.6);
    if (axis === 'x') l.position.set(a, 1.9, c + inward * 1.4); else l.position.set(c + inward * 1.4, 1.9, a);
    this.rig.add(l);
    this.moon.push(l);
  }

  private pane(axis: 'x' | 'z', c: number, a: number, inward: number) {
    // Moonlit pane: an emissive panel on the inner wall face plus a cold fill light.
    const pane = mat(0x6f8fc8, 'none', 0x8fb4ff, 0.9);
    const bar = mat(C.woodDark);
    const off = c + inward * 0.11, out = c - inward * 0.11;
    if (axis === 'x') { this.box(a - 0.8, a + 0.8, 1.0, 2.3, out - 0.02, out + 0.02, pane, false); this.box(a - 0.9, a + 0.9, 0.88, 1.0, out - 0.1, out + 0.1, bar, false); }
    else { this.box(out - 0.02, out + 0.02, 1.0, 2.3, a - 0.8, a + 0.8, pane, false); this.box(out - 0.1, out + 0.1, 0.88, 1.0, a - 0.9, a + 0.9, bar, false); }
    if (axis === 'x') {
      this.box(a - 0.8, a + 0.8, 1.0, 2.3, off - 0.02, off + 0.02, pane, false);
      this.box(a - 0.04, a + 0.04, 1.0, 2.3, off - 0.05, off + 0.05, bar, false);
      this.box(a - 0.85, a + 0.85, 1.6, 1.68, off - 0.05, off + 0.05, bar, false);
      this.box(a - 0.9, a + 0.9, 0.9, 1.0, off - 0.12, off + 0.12, bar, false);
    } else {
      this.box(off - 0.02, off + 0.02, 1.0, 2.3, a - 0.8, a + 0.8, pane, false);
      this.box(off - 0.05, off + 0.05, 1.0, 2.3, a - 0.04, a + 0.04, bar, false);
      this.box(off - 0.05, off + 0.05, 1.6, 1.68, a - 0.85, a + 0.85, bar, false);
      this.box(off - 0.12, off + 0.12, 0.9, 1.0, a - 0.9, a + 0.9, bar, false);
    }
  }

  private emergencyAt(x: number, z: number) {
    const m = uniqueMat(0x401010, 'none', 0xff2010, 1.5);
    this.box(x - 0.12, x + 0.12, WALL_H - 0.16, WALL_H, z - 0.12, z + 0.12, m, false);
    const light = new THREE.PointLight(0xff2a18, 7, 11, 1.5);
    light.position.set(x, WALL_H - 0.4, z);
    this.rig.add(light);
    this.emergency.push({ light, mat: m, phase: x * 1.7 + z, base: 7 });
  }

  private ceilingAt(x: number, z: number, power = 16) {
    const m = uniqueMat(0x50504a, 'none', 0xffe2a8, 0);
    this.box(x - 0.45, x + 0.45, WALL_H - 0.08, WALL_H, z - 0.14, z + 0.14, m, false);
    const light = new THREE.PointLight(0xffd9a0, 0, 12, 1.4);
    light.position.set(x, WALL_H - 0.5, z);
    this.rig.add(light);
    this.ceiling.push({ light, mat: m, base: power });
  }

  // ---- props -------------------------------------------------------------

  private build() {
    const wallN = mat(C.plaster, 'grunge'), wallS = mat(C.teal, 'grunge'), wallOuter = mat(C.plasterDark, 'grunge');
    // floors + ceiling
    this.box(1.9, 38.1, -0.2, 0, 18, 22, mat(C.floorDark, 'tiles'), false);     // corridor, wall line to wall line
    this.box(1.9, 38.1, -0.2, 0, 22, 34.1, mat(C.floor, 'planks'), false);
    this.box(1.9, 26, -0.2, 0, 7.9, 18, mat(C.floor, 'planks'), false);
    this.box(26, 38.1, -0.2, 0, 3.9, 18, mat(C.floorDark, 'tiles'), false);     // stairwell lobby
    this.box(1.9, 38.1, WALL_H, WALL_H + 0.2, CORE.foot, 34.1, mat(C.ceiling, 'grunge'), false);          // open over the stair core
    this.box(1.9, CORE.x0 - 0.2, WALL_H, WALL_H + 0.2, 7.9, CORE.foot, mat(C.ceiling, 'grunge'), false);
    this.box(26, CORE.x0 - 0.2, WALL_H, WALL_H + 0.2, 3.9, 7.9, mat(C.ceiling, 'grunge'), false);
    // the condo tower above the ground floor: nine more storeys of bays and balconies
    const tower = uniqueMat(0xc4bda8, 'limestone'); tower.emissiveIntensity = 0.24;   // nearly every window is dark
    this.towerFaces(tower);
    this.box(1.4, 38.6, 30, 30.6, 7.4, 34.6, mat(C.plasterDark, 'grunge'), false);   // roof follows the L-shaped plan
    this.box(25.5, 38.6, 30, 30.6, 3.4, 7.4, mat(C.plasterDark, 'grunge'), false);
    this.box(16, 22, 30.6, 33, 18, 24, mat(C.metal, 'grunge'), false);            // roof plant
    for (let f = 1; f < 9; f++) this.box(1.5, 1.9, f * 3 + 0.1, f * 3 + 0.25, 7.9, 34.1, mat(C.plasterDark), false);   // balcony slabs, street side
    // entrance canopy + sign over the front door
    this.box(-1.2, 2, 2.75, 2.95, 17.2, 22.8, mat(C.exitDoor, 'grunge'), false);
    this.box(-1.1, -0.9, 0, 2.75, 17.3, 17.5, mat(C.metal)); this.box(-1.1, -0.9, 0, 2.75, 22.5, 22.7, mat(C.metal));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.75), signMaterial('MARROW COURT CONDOMINIUMS', 0.8));
    sign.position.set(1.69, 4.68, 20); sign.rotation.y = -Math.PI / 2;               // centred between two balcony slabs
    this.box(1.7, 1.9, 3.78, 5.58, 12.97, 27.03, mat(C.metal, 'grunge'), false);
    this.group.add(sign);

    // walls along x
    this.wall('x', 22, 2, 38, [[6.5, 1.4], [15.5, 1.4], [24.5, 1.4], [33.5, 1.4]], wallN);
    this.wall('x', 18, 2, 38, [[6, 1.4], [14, 1.4], [22, 1.4], [32, 2.0]], wallS);
    this.wall('x', 34, 2, 38, [], wallOuter);
    this.wall('x', 8, 2, 26, [], wallOuter);
    this.wall('x', 4, 26, 38, [], wallOuter);
    // walls along z
    this.wall('z', 2, 8, 34, [[20, 2.0]], wallOuter);     // front entrance onto the street
    this.wall('z', 38, 4, 34, [], wallOuter);
    this.wall('z', 11, 22, 34, [], wallN);
    this.wall('z', 20, 22, 34, [], wallN);
    this.wall('z', 29, 22, 34, [], wallN);
    this.wall('z', 10, 8, 18, [], wallS);
    this.wall('z', 18, 8, 18, [], wallS);
    this.wall('z', 26, 4, 18, [], wallS);

    // doors (ids are stable: tests refer to them by name)
    this.door('room1', 'x', 6.5, 22, 1.4, false);
    this.door('room2', 'x', 15.5, 22, 1.4, true);
    this.door('room3', 'x', 24.5, 22, 1.4, false);
    this.door('generator', 'x', 33.5, 22, 1.4, false);
    this.door('room4', 'x', 6, 18, 1.4, false);
    this.door('room5', 'x', 14, 18, 1.4, true);
    this.door('room6', 'x', 22, 18, 1.4, false);
    this.door('exit', 'x', 32, 18, 2.0, false, true);
    this.door('front', 'z', 2, 20, 2.0, false);

    // windows + moonlight
    for (const a of [6.5, 15.5, 24.5, 33.5]) this.windowAt('x', 34, a, -1);
    for (const a of [6, 14, 22]) this.windowAt('x', 8, a, 1);
    this.windowAt('z', 38, 14, -1);
    this.windowAt('z', 2, 12, 1); this.windowAt('z', 2, 28, 1);

    // lights
    for (const [x, z] of [[9, 20], [20, 20], [31, 20], [32, 12], [33, 27]]) this.emergencyAt(x, z);
    for (const [x, z] of [[6.5, 28], [15.5, 28], [24.5, 28], [33.5, 28], [6, 13], [14, 13], [22, 13]]) this.ceilingAt(x, z);
    for (const [x, z] of [[8, 20], [20, 20], [32, 20]]) this.ceilingAt(x, z, 12);
    this.ceilingAt(32, 11, 22);

    // One module per area. The order keeps the collider list stable.
    furnishRoom1(this);
    furnishRoom2(this);
    furnishRoom3(this);
    furnishGeneratorRoom(this);
    furnishRoom4(this);
    furnishRoom5(this);
    furnishRoom6(this);
    furnishCorridor(this);
    furnishLobby(this);
    buildStairs(this, 0);
    this.buildOutside();
    this.door('kiosk', 'z', -33, 20, 1.6, false, false, 'glass');
    this.door('shed', 'z', 66, 32, 1.4, false, false, 'chain');
    this.door('stairs', 'x', (CORE.x0 + CORE.mid - 0.1) / 2, CORE.z1, CORE.mid - 0.1 - CORE.x0, false, false, 'pile');
    this.papers(0);
  }

  /** The notes of one storey, drawn in plan coordinates. */
  private papers(f: number) {
    const paper = mat(0xe2dac2, 'none', 0xe2dac2, 0.35), board = mat(0x3a2c20), red = mat(0x8a2a22), o = OFFSET[f];
    for (const it of NOTES) {
      if (floorAt(it.x, it.z) !== f) continue;
      const n = { ...it, x: it.x - o.x, z: it.z - o.z };
      if (n.wall) this.box(n.x - 0.008, n.x + 0.008, n.y - 0.17, n.y + 0.17, n.z - 0.12, n.z + 0.12, paper, false);
      if (n.wall) { this.box(n.x - 0.004, n.x + 0.004, n.y - 0.23, n.y + 0.23, n.z - 0.18, n.z + 0.18, board, false); this.box(n.x - 0.011, n.x + 0.011, n.y + 0.09, n.y + 0.13, n.z - 0.09, n.z + 0.09, red, false); }
      else this.box(n.x - 0.12, n.x + 0.12, n.y, n.y + 0.012, n.z - 0.16, n.z + 0.16, paper, false);
    }
  }

  // ---- open world ----------------------------------------------------------
  car(x: number, z: number, alongX: boolean, color: number, kind: 'sedan' | 'wagon' | 'pickup' | 'taxi' | 'wreck' = 'sedan', flip = false, open = false) {
    const lx = alongX ? 4.2 : 1.8, lz = alongX ? 1.8 : 4.2, x0 = x - lx / 2, x1 = x + lx / 2, z0 = z - lz / 2, z1 = z + lz / 2, seed = Math.floor(Math.abs(x * 3 + z));
    // Nose to +x, or to +z; `flip` is the other way. A taxi left in a hurry has its door and boot open, some of them.
    carBody(this.kit, x, z, (alongX ? 0 : -Math.PI / 2) + (flip ? Math.PI : 0), color, kind === 'wreck' ? 'taxi' : kind, kind === 'wreck' || (kind === 'taxi' && open) ? 'open' : 'shut', seed);
    this.shade.under(x, z, lx, lz, 0.6, 0.28);
    this.solid(x0, x1, 1.55, z0, z1);
  }
  tree(x: number, z: number, h = 3.2) {
    this.solid(x - 0.22, x + 0.22, h, z - 0.22, z + 0.22);
    streetTree(this.kit, x, z, h); this.shade.under(x, z, 1, 1, 1.5, 0.45);
  }
  private shell(x0: number, x1: number, z0: number, z1: number, h: number, color: number) {
    // The shop fronts are relief on the lowest storey, so that keeps its flat wall. What stands on it is as tall as the rest of the city.
    const g = 5.4; this.box(x0, x1, 0, Math.min(h, g), z0, z1, mat(color, 'ashlar')); this.shade.round(rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0), 1.8, 0.42);
    const k = this.towers, o = rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0);
    if (h <= g + 2) { cap(k, o, Math.min(h, g) + 0.02, 0x8d8878); band(k, o, Math.min(h, g) - 0.2, 1, 0.2, color, 'ashlar', 0.4); waterTower(k, x0 + 5, Math.min(h, g), z0 + 4, 1.7, 1); k.box(x1 - 4, Math.min(h, g), z1 - 4, 2.2, 1.4, 2, 0x8b9190, 'grunge'); return; }
    cap(k, o, g + 0.02, 0x8d8878); band(k, o, g - 0.3, 0.9, 0.25, color);
    const put = (a: number, b: number, top: number, kind: Kind, seed: number, water = 0) => { building(k, { x0: a, x1: b, z0, z1, h: top, kind, seed, base: g, near: true, shape: kind === 'office' ? 'cut' : undefined, water }); };
    if (x0 === -2) { put(-2, 17, 74, 'deco', 21); put(19, 30, 38, 'flats', 7, 1); }
    else if (x0 === 36) { put(36, 55, 66, 'office', 14); put(57, 76, 34, 'flats', 9, 2); }
    else if (x0 === 40) { put(40, 57, 62, 'deco', 32); put(59, 76, 31, 'block', 5, 1); }
    else if (x0 === 0) { put(0, 13, 17, 'block', 3, 1); put(14, 30, 24, 'flats', 12, 1); }
    else if (z0 < 0) put(x0, x1, 78, 'office', 16);
    else put(x0, x1, 46, 'flats', 11, 1);
  }
  lamp(x: number, z: number, armX: number, armZ = 0) {
    this.solid(x - 0.08, x + 0.08, 5, z - 0.08, z + 0.08); streetLamp(this.kit, x, z, armX, armZ, 5.2); this.shade.under(x, z, 0.4, 0.4, 0.4, 0.45);
  }
  private fire(x: number, z: number) {
    // An oil drum: two rolled hoops, a rim, and the fire inside it.
    this.solid(x - 0.3, x + 0.3, 0.9, z - 0.3, z + 0.3); this.shade.under(x, z, 0.7, 0.7, 0.35, 0.5);
    cyl(this.kit, x, 0, z, 0.29, 0.29, 0.88, C.rust, 'grunge', 14); for (const y of [0.02, 0.28, 0.57, 0.84]) cyl(this.kit, x, y, z, 0.31, 0.31, 0.045, 0x4a2c1e, 'grunge', 14);
    const m = uniqueMat(0x401800, 'none', 0xff7a20, 2.2);
    const coals = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 14), m); coals.position.set(x, 0.885, z); this.group.add(coals);
    const light = new THREE.PointLight(0xff8a30, 14, 14, 1.5);
    light.position.set(x, 1.5, z);
    this.fireLights.add(light);   // never hidden: a changing light count would recompile every shader
    this.fires.push({ light, mat: m, phase: x + z * 0.7 });
  }
  /** Park bench along x. `face` is the z direction a sitter looks. */
  bench(x: number, z: number, face: 1 | -1) {
    const slat = mat(C.woodDark, 'planks'), iron = mat(0x2c3033, 'planks');
    const part = (x0: number, x1: number, y0: number, y1: number, a: number, b: number, m: THREE.Material) =>
      this.box(x + x0, x + x1, y0, y1, Math.min(z + a * face, z + b * face), Math.max(z + a * face, z + b * face), m, false);
    for (const d of [-0.19, 0, 0.19]) part(-0.9, 0.9, 0.42, 0.47, d - 0.075, d + 0.075, slat);       // seat slats
    for (const y of [0.56, 0.76]) part(-0.9, 0.9, y, y + 0.15, -0.27, -0.21, slat);                  // back
    for (const s of [-0.72, 0.72]) {
      part(s - 0.04, s + 0.04, -0.04, 0.42, 0.14, 0.22, iron); part(s - 0.04, s + 0.04, -0.04, 0.93, -0.21, -0.14, iron);
      part(s - 0.04, s + 0.04, 0.36, 0.42, -0.2, 0.22, iron);
    }
    this.solid(x - 0.9, x + 0.9, 0.93, z - 0.27, z + 0.27);
  }
  /** Upper storeys as wall faces: one window bay per tile, 3 m storeys, bays centred on the ground-floor windows. */
  private towerFaces(m: THREE.Material) {
    const y0 = WALL_H + 0.2, y1 = 30, v0 = (y0 - 3.15) / 3, v1 = (y1 - 3.15) / 3;
    const pos: number[] = [], nor: number[] = [], uv: number[] = [];
    // axis along the wall, plane, outward side, then runs of [from, to, bays]
    const face = (axis: 'x' | 'z', c: number, out: 1 | -1, runs: [number, number, number][]) => {
      for (const [from, to, n] of runs) {
        const [a, b] = (axis === 'x') === (out > 0) ? [from, to] : [to, from];
        for (const [p, y, u, v] of [[a, y0, 0, v0], [b, y0, n, v0], [b, y1, n, v1], [a, y0, 0, v0], [b, y1, n, v1], [a, y1, 0, v1]]) {
          pos.push(axis === 'x' ? p : c, y, axis === 'x' ? c : p); nor.push(axis === 'x' ? 0 : out, 0, axis === 'x' ? out : 0); uv.push(u / 8, v / 8);
        }
      }
    };
    face('z', 1.9, -1, [[7.9, 34.1, 10]]);
    face('x', 34.1, 1, [[1.9, 38.1, 12]]);
    face('x', 7.9, -1, [[1.9, 26, 9]]);
    face('z', 26, -1, [[3.9, 7.9, 2]]);
    face('x', 3.9, -1, [[26, 38.1, 4]]);
    face('z', 38.1, 1, [[3.9, 24, 7], [24, 34.1, 4]]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  private buildOutside() {
    const grass = uniqueMat(0x3f5c36, 'grass'), asphalt = mat(0x3a3c41, 'grunge'), worn = mat(0x8a8775, 'grunge'), walk = mat(0x7b7c72, 'tiles'), line = mat(0xcfc9a8);
    grass.defines = { BANK: 1 };
    this.box(-40, 80, -0.6, -0.04, -40, 80, grass, false);
    // main street (runs north-south past the entrance) and a cross street to the north
    this.box(-18, -6, -0.6, -0.02, -40, 80, asphalt, false);
    this.box(-40, -18, -0.6, -0.02, 44, 54, asphalt, false); this.box(-6, 80, -0.6, -0.02, 44, 54, asphalt, false);
    // Lane dashes stop short of the junction and the crossings.
    for (let z = -38; z < 78; z += 6) if (z < 38 || z > 54) this.box(-12.1, -11.9, -0.02, -0.005, z, z + 3, line, false);
    for (let x = -34; x < 78; x += 6) if (x < -24 || (x > 0 && x !== 56)) this.box(x, x + 3, -0.02, -0.005, 48.9, 49.1, line, false);
    // Zebra crossings join the pavements on all four corners, and the park path to the transit office.
    for (let i = 0; i < 12; i++) for (const z of [41.4, 54.4]) this.box(-17.75 + i, -17.25 + i, -0.02, -0.005, z, z + 2.2, worn, false);
    for (let i = 0; i < 10; i++) for (const x of [-20.6, -5.6, 58.9]) this.box(x, x + 2.2, -0.02, -0.005, 44.25 + i, 44.75 + i, worn, false);
    this.box(-17.8, -12.2, -0.02, -0.005, 40.2, 40.5, line, false);
    // sidewalks, dropped where cars cross into the lot and the station, and the forecourt up to the front door
    for (const [a, b] of [[-40, -13.5], [-7.5, 44], [54, 80]]) this.box(-6, -3, -0.6, 0, a, b, walk, false);
    for (const [a, b] of [[-40, 12], [16, 24], [28, 44], [54, 80]]) this.box(-21, -18, -0.6, 0, a, b, walk, false);
    this.box(-6, -3, -0.6, -0.02, -13.5, -7.5, asphalt, false);
    for (const z of [12, 24]) this.box(-21, -18, -0.6, -0.02, z, z + 4, asphalt, false);
    this.box(-3, 1.9, -0.6, 0, 16.5, 23.5, walk, false);
    this.box(-3, 80, -0.6, 0, 41, 44, walk, false); this.box(-40, -21, -0.6, 0, 42, 44, walk, false);
    // pavement in front of the closed shops
    this.box(-40, -21, -0.6, 0, 54, 58, walk, false); this.box(-3, 80, -0.6, 0, 54, 58, walk, false);
    this.box(-38, -21, -0.6, 0, 29, 32, walk, false); this.box(-22, -21, -0.6, 0, -36, -6, walk, false);
    this.box(6, 18, -0.6, -0.02, -29, -24, asphalt, false); this.box(54, 66, -0.6, 0, -14, -8, walk, false);
    // parking for residents, south of the tower
    this.box(-3, 30, -0.6, -0.02, -24, 3.5, asphalt, false);
    for (let x = 0; x <= 27; x += 3) { this.box(x - 0.06, x + 0.06, -0.02, -0.005, -23, -18, line, false); this.box(x - 0.06, x + 0.06, -0.02, -0.005, -3, 2, line, false); }
    this.car(1.5, -20.5, false, 0x6b2a26); this.car(7.5, -20.3, false, 0x3b4a5c, 'wagon'); this.car(16.5, -20.6, false, 0x7a7a70);
    this.car(4.5, -0.6, false, 0x2f4a3a); this.car(13.5, -0.4, false, 0xd9981c, 'taxi'); this.car(22.5, -0.8, false, 0x3b3f4a);
    this.car(11, -11, true, 0x54585e, 'pickup');                    // abandoned mid-lane
    this.box(27.4, 29.8, 0, 1.3, 1.8, 3.2, mat(0x2f4a3a, 'grunge'));   // dumpster
    // wrecks on the street
    this.car(-9, 6, false, 0xd9981c, 'wreck', true); this.car(-15, 31, false, 0xd9981c, 'taxi'); this.car(-10.5, 58, true, 0x6a6a60); this.car(-15, -18, false, 0x8a8478, 'wagon');
    this.car(30, 46.5, true, 0xd9981c, 'wreck', true); this.car(50, 51.5, true, 0x6b2a26);
    // Lamps every 16 m along each kerb, staggered, either side of the front door; none in a driveway or the junction.
    for (const z of [-36, -20, -4, 12, 28, 60, 76]) this.lamp(-5.5, z, -1.6);
    for (const z of [-28, -12, 4, 36, 68]) this.lamp(-18.5, z, 1.6);
    for (const x of [14, 40, 66]) this.lamp(x, 43.5, 0, 1.6);
    this.fire(-4.4, 25.5); this.fire(14, -9);

    // gas station across the street: canopy, pumps, kiosk (a fuel can is inside)
    this.box(-33, -21, -0.6, -0.02, 11, 29, asphalt, false);
    this.box(-32, -24, 4.2, 4.6, 13, 27, mat(0x8a2a22, 'grunge'), false);
    for (const [x, z] of [[-31.5, 13.5], [-24.5, 13.5], [-31.5, 26.5], [-24.5, 26.5]]) this.box(x - 0.2, x + 0.2, 0, 4.2, z - 0.2, z + 0.2, mat(C.bone, 'grunge'));
    for (const z of [17.5, 22.5]) { this.box(-28.4, -27.6, 0, 1.7, z - 0.5, z + 0.5, mat(0xa83226, 'grunge')); this.box(-28.45, -27.55, 1.1, 1.45, z - 0.3, z + 0.3, mat(0x1f2a3a), false); }
    const kiosk = mat(0x8f958c, 'grunge');
    this.wall('z', -38, 16, 24, [], kiosk);
    this.wall('x', 16, -38, -33, [], kiosk); this.wall('x', 24, -38, -33, [], kiosk);
    this.wall('z', -33, 16, 24, [[20, 1.6]], kiosk);
    this.box(-38.3, -32.7, WALL_H, WALL_H + 0.25, 15.7, 24.3, mat(C.plasterDark, 'grunge'), false);
    furnishKiosk(this);
    const gs = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.9), signMaterial('GAS  &  GO', 0.35));
    gs.position.set(-23.85, 4.4, 20); gs.rotation.y = Math.PI / 2;
    this.box(-24, -23.86, 3.92, 4.88, 16.44, 23.56, mat(C.metal, 'grunge'), false);
    const queue = stationPaint('queue'), ledger = stationPaint('ledger');
    queue.rotation.x = -Math.PI / 2;
    queue.position.set(-25.5, -0.014, 20);      // one file from the drive to the gap between the pumps
    ledger.rotation.y = Math.PI / 2;
    ledger.position.set(-37.204, 0.56, 20); ledger.scale.setScalar(0.6);   // one counter panel, z 19.43..20.57
    this.group.add(gs, queue, ledger);

    // park east of the tower: paths, trees, a pond and a tool shed (a fuel can is inside)
    this.box(42, 79, -0.6, 0, 19, 21, walk, false);
    this.box(59, 61, -0.6, 0, -8, 19, walk, false); this.box(59, 61, -0.6, 0, 21, 41, walk, false);
    this.box(42, 44, -0.6, 0, 21, 41, walk, false); this.box(61, 65.9, -0.6, 0, 31.25, 32.75, walk, false);   // west loop, shed path
    const water = uniqueMat(0x23405a, 'none', 0x16304a, 0.5);
    water.defines = { POND: 1 };
    this.box(48, 56, -0.6, -0.01, 26, 34, water, false);
    for (const x of [49, 55]) {
      this.box(x-.12, x+.12, -.04, .74, 34.06, 34.3, mat(C.metal), false);
      this.box(x-.14, x+.14, .74, .98, 34.04, 34.32, mat(0x93bacc, 'none', 0x83caff, 2), false);
      this.solid(x - .14, x + .14, .98, 34.04, 34.32);
    }
    for (const [x, z] of [[46, 2], [53, -4], [66, -2], [74, 10], [70, 18], [47, 14], [45, 36], [56, 38], [74, 38], [65, 24], [52, 22]]) this.tree(x, z, 2.8 + ((x * 7 + z * 3) % 5) * 0.25);
    this.bench(56.5, 18.65, 1); this.bench(63.5, 21.35, -1); this.bench(52, 24.6, 1);
    const shed = mat(0xffffff, 'peeling');
    this.wall('z', 70, 30, 34, [], shed); this.wall('x', 30, 66, 70, [], shed); this.wall('x', 34, 66, 70, [], shed);
    this.wall('z', 66, 30, 34, [[32, 1.4]], shed);
    this.box(65.7, 70.3, WALL_H, WALL_H + 0.2, 29.7, 34.3, mat(C.woodDark), false);
    for (const side of [-1, 1]) {
      const roof = new THREE.Mesh(boxGeo(2.85, 0.14, 4.9), mat(0xffffff, 'shingles'));
      roof.position.set(68 + side * 1.23, 3.88, 32);
      roof.rotation.z = -side * 0.52;
      roof.castShadow = roof.receiveShadow = true;
      this.group.add(roof);
    }
    furnishShed(this);
    // trees along the street and behind the tower
    for (const [x, z] of [[-5.2, 6], [-5.2, 34], [-18.7, 10], [-18.7, 30], [11, 37.4], [20, 37.4], [29, 37.4], [41, 30], [41, 10], [34, -6]]) this.tree(x, z, 3.4);

    // the rest of the block: neighbouring buildings (solid shells) and the perimeter fence
    this.shell(-2, 30, 58, 76, 18, 0x7a6a5a); this.shell(36, 76, 58, 76, 12, 0x5e6b72);
    this.shell(-38, -22, 58, 76, 15, 0x6b5a4a); this.shell(-38, -22, -36, -6, 15, 0x5a626b);
    this.shell(-38, -22, 32, 42, 7, 0x77705e); this.shell(0, 30, -38, -29, 9, 0x6a5a52); this.shell(40, 76, -38, -14, 21, 0x70766e);
    // The edge: old walls between the blocks, and buses, burnt out, where a road goes on. East, 28th Street comes in through the gate.
    const edge = (x0: number, x1: number, z0: number, z1: number, drawn = true) => { this.solid(x0, x1, 2.6, z0, z1); if (!drawn) return; const o = rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0); walls(this.kit, o, 0, o, 2.45, 0x8a8478, 'ashlar'); band(this.kit, o, 2.35, 0.25, 0.1, 0x9a9486); cap(this.kit, grown(o, 0.1), 2.6, 0x8a8478, 'grunge'); this.shade.round(o, 1, 0.45, 1.2); };
    edge(-39.4, -39, -39.4, 43.5); edge(-39.4, -39, 43.5, 54.5, false); edge(-39.4, -39, 54.5, 79.4);
    edge(79, 79.4, -39.4, 18.8); edge(79, 79.4, 18.8, 23.2, false); edge(79, 79.4, 23.2, 43.5); edge(79, 79.4, 43.5, 54.5, false); edge(79, 79.4, 54.5, 79.4);
    for (const z of [-39.4, 79]) { edge(-39.4, -18.4, z, z + 0.4); edge(-18.4, -5.6, z, z + 0.4, false); edge(-5.6, 79.4, z, z + 0.4); }
    coach(this.kit, -12, -40.8, 0.04, 0x6b2a26, 9.9, true); coach(this.kit, -12, 80.8, -0.05, 0x3f4a55, 9.9); coach(this.kit, -40.8, 49, Math.PI / 2, 0x6b5a2a); coach(this.kit, 80.7, 49, Math.PI / 2 + 0.03, 0x5b5148, 9.9, true);
    // The park gate, open and shut.
    const leafs = (turn: number) => inGroup(this, 79.2, 21, (k) => { for (const s of [-1, 1]) { const q = local(k, 0, s * 2.15, s * (Math.PI / 2 + turn)); for (let i = 0; i <= 9; i++) { q.box(0.05 + i * 0.225, 0.1, 0, 0.05, 2.5 + 0.25 * Math.sin(i / 9 * Math.PI), 0.05, 0x24282a); } for (const y of [0.2, 1.2, 2.3]) q.box(1.07, y, 0, 2.1, 0.07, 0.07, 0x24282a); } }, false);
    this.gate = { open: leafs(1.45), shut: leafs(0) }; this.gate.shut.visible = false;

    dressStreets(this);
    bus(this);

    this.towers.finish();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(280, 48, 24), this.sky = skyMaterial());
    // Follow the eye, keeping the dome behind the fog and inside the tier's far plane.
    sky.frustumCulled = false;
    sky.onBeforeRender = (_renderer, _scene, camera) => {
      sky.position.copy(camera.position);
      sky.scale.setScalar((camera as THREE.PerspectiveCamera).far * 0.98 / 280);
      sky.updateMatrixWorld();
    };
    this.group.add(sky); this.dome = sky;
  }

  buildGenerator() {
    const g = this.generator;
    const body = mat(0x4f6a3c, 'grunge'), dark = mat(C.metal, 'grunge');
    this.box(g.x - 0.9, g.x + 0.9, 0.15, 1.1, g.z - 0.5, g.z + 0.5, body, false);
    this.box(g.x - 1.0, g.x + 1.0, 0, 0.15, g.z - 0.6, g.z + 0.6, dark, false);
    this.box(g.x - 0.6, g.x + 0.2, 1.1, 1.45, g.z - 0.3, g.z + 0.3, mat(C.rust, 'grunge'), false);
    this.box(g.x + 0.5, g.x + 0.66, 1.1, 2.2, g.z - 0.08, g.z + 0.08, dark, false);
    this.box(g.x - 0.92, g.x - 0.9, 0.5, 0.95, g.z - 0.3, g.z + 0.3, dark, false);
    this.genLamp = uniqueMat(0x301010, 'none', 0xff2010, 1.2);
    this.box(g.x - 0.3, g.x - 0.1, 0.7, 0.9, g.z - 0.56, g.z - 0.5, this.genLamp, false);
    this.solid(g.x - 1.0, g.x + 1.0, 1.2, g.z - 0.6, g.z + 0.6);
    this.genBody = this.group;
  }

  setDoorVisual(d: Door) {
    d.pivot.rotation.y = d.baseRot + d.openAmt * Math.PI * 0.5;
    d.planks.visible = d.barricaded;
    if (d.chain) d.chain.visible = d.locked;
  }
}
