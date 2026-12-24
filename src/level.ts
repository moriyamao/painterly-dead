import * as THREE from 'three';
import { mat, uniqueMat, boxGeo, stationPaint, signMaterial, skyMaterial } from './materials';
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
import { CITY, CORE, DEPOT, HARBOUR, OFFSET, TOP, floorAt } from './floors';
import { buildDepot } from './areas/depot';
import { buildHarbour } from './areas/harbour';
import { buildCity } from './areas/city';
import type { CityParts } from './areas/city-parts';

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
  bottle: [[-29, 22], [65.5, 44], [28, 30], [107, 12.5], [111.5, 67]] as [number, number][],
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
  ceiling: CeilingLight[] = [];
  moon: THREE.PointLight[] = [];
  fires: FireLight[] = [];
  nav = new NavGrid();
  kit = new Kit(this);
  /** The street and ground floor, then one group per upper storey. Only the player's storey is drawn. */
  storeys: THREE.Group[] = [];
  /** Every light in the condo. The rig moves to the storey the player is on, so upper floors cost no extra lights. */
  rig = new THREE.Group(); fireLights = new THREE.Group();
  readonly stairWall = mat(C.plasterDark, 'grunge');
  generator = { x: 35.6, z: 32.2 };
  genLamp!: THREE.MeshLambertMaterial;
  genBody!: THREE.Group;

  constructor() {
    const world = this.group;
    this.storeys.push(this.group = new THREE.Group());
    this.build();
    this.kit.finish();
    this.batchProps();
    for (let f = 1; f <= TOP; f++) this.buildStorey(f);
    this.buildArea(DEPOT, buildDepot); this.buildArea(HARBOUR, buildHarbour); this.buildArea(CITY, buildCity);
    this.homes = this.rig.children.map((l) => l.position.clone());
    this.group = world;
    world.add(...this.storeys, this.rig, this.fireLights);
    this.show(0);
    this.nav.build(this.colliders, this.doors);
  }

  /** Draw one storey and light it. */
  show(floor: number) {
    this.storeys.forEach((g, i) => { g.visible = i === floor; });
    this.rig.position.set(OFFSET[floor].x, 0, OFFSET[floor].z);
    // The same lamps serve every place: away from the condo they hang where that place wants them, and the rest are put out of reach.
    const lamps = this.lamps[floor], homes = this.homes;
    this.rig.children.forEach((l, i) => { if (lamps) l.position.set(0, -900, 0); else if (homes[i]) l.position.copy(homes[i]); });
    if (!lamps) return;
    lamps.warm.slice(0, this.ceiling.length).forEach(([x, y, z], i) => this.ceiling[i].light.position.set(x, y, z));
    lamps.red.slice(0, this.emergency.length).forEach(([x, y, z], i) => this.emergency[i].light.position.set(x, y, z));
  }
  /** Where the condo's lamps go while the player is somewhere else, in that place's coordinates. At most 11 warm ones and 5 red ones. */
  lamps: Record<number, { warm: [number, number, number][]; red: [number, number, number][] }> = {};
  private homes: THREE.Vector3[] = [];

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
    this.kit.finish(); this.batchProps();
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
    const tower = mat(0x8f958c, 'facade');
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
  car(x: number, z: number, alongX: boolean, color: number, kind: 'sedan' | 'wagon' | 'pickup' | 'taxi' | 'wreck' = 'sedan', flip = false) {
    const L = 4.2, W = 1.8;
    const lx = alongX ? L : W, lz = alongX ? W : L;
    const x0 = x - lx / 2, x1 = x + lx / 2, z0 = z - lz / 2, z1 = z + lz / 2;
    const paint = mat(color, 'grunge'), glass = mat(0x1f2a3a), iron = mat(C.metal);
    const cab = kind === 'taxi' || kind === 'wreck';
    const rear = kind === 'wagon' ? -1.88 : kind === 'pickup' ? -0.22 : -1.15;
    const part = (a: number, b: number, c: number, d: number, bottom: number, top: number, m: THREE.Material) => {
      if (flip) [a, b, c, d] = [-b, -a, -d, -c];   // headed towards -x or -z: a half turn about the centre
      return alongX ? this.box(x + a, x + b, bottom, top, z + c, z + d, m, false)
        : this.box(x + c, x + d, bottom, top, z + a, z + b, m, false);
    };
    part(-2.1, 2.1, -0.9, 0.9, 0.3, 0.83, paint);
    part(-2.1, kind === 'wreck' ? 1.17 : 2.1, -0.9, 0.9, 0.83, 1, paint);
    part(rear, 1.03, -0.77, cab ? 0.36 : 0.77, 1, 1.46, glass);
    part(rear, 1.03, -0.8, 0.8, 1.46, 1.55, paint);
    part(-0.09, 0.05, -0.8, 0.8, 1, 1.46, paint);
    part(2.05, 2.11, -0.85, 0.85, 0.34, 0.46, iron);
    for (const side of [-0.63, 0.63]) {
      part(2.07, 2.11, side - 0.19, side + 0.19, 0.55, 0.78, mat(C.bone));
      part(-2.11, -2.07, side - 0.19, side + 0.19, 0.61, 0.83, mat(C.rust));
    }
    if (kind === 'pickup') {
      part(-2.04, -0.25, -0.74, 0.74, 1, 1.02, glass);
      for (const side of [-0.83, 0.83]) part(-2.07, -0.25, side - 0.07, side + 0.07, 1, 1.21, paint);
    }
    if (cab) {
      part(-0.3, 0.25, -0.39, 0.39, 1.55, 1.76, mat(C.bone, 'none', 0xd09028, 0.37));
      for (let i = -5; i < 5; i++) {
        const y = i % 2 ? 0.67 : 0.78;
        part(i * 0.21, i * 0.21 + 0.21, -0.91, 0.91, y, y + 0.11, glass);
      }
      // Tilt a passenger door out of the recessed cabin within the existing clearance.
      const door = part(0.08, 1, 0.62, 0.67, 0.54, 1.4, paint);
      door.matrixAutoUpdate = true;
      door.rotation.y = alongX ? 0.54 : -0.54;
      if (kind === 'wreck') {
        part(1.17, 1.93, -0.66, 0.66, 0.83, 0.91, glass);
        const hood = part(1.17, 2, -0.81, 0.81, 1.1, 1.18, paint);
        hood.matrixAutoUpdate = true;
        const lift = flip ? -0.78 : 0.78;
        if (alongX) hood.rotation.z = lift; else hood.rotation.x = -lift;
      }
    }
    const wheel = mat(0x15161a);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const wx = x + sx * (lx / 2 - (alongX ? 0.8 : 0.1)), wz = z + sz * (lz / 2 - (alongX ? 0.1 : 0.8));
      this.box(wx - (alongX ? 0.35 : 0.14), wx + (alongX ? 0.35 : 0.14), 0, 0.7, wz - (alongX ? 0.14 : 0.35), wz + (alongX ? 0.14 : 0.35), wheel, false);
    }
    this.solid(x0, x1, 1.55, z0, z1);
  }
  tree(x: number, z: number, h = 3.2) {
    this.box(x - 0.22, x + 0.22, 0, h, z - 0.22, z + 0.22, mat(0x3a2a1c, 'planks'));
    const leaf = mat(0x79a86a, 'canopy'), deep = mat(0x547c56, 'canopy');
    const lean = Math.sin(x + z) * 0.63;
    this.box(x - 1.28, x + 1.28, h - 0.32, h + 1.63, z - 1.19, z + 1.21, deep, false);
    this.box(x + lean - 1.01, x + lean + 0.89, h + 0.79, h + 2.54, z - 0.95, z + 1.01, leaf, false);
    for (const side of [-1, 1]) {
      const cx = x + side * 1.18, cz = z + side * lean;
      this.box(cx - 0.73, cx + 0.73, h + side * lean, h + 1.29 + side * lean, cz - 0.77, cz + 0.81, leaf, false);
      this.box(x + side * lean - 0.72, x + side * lean + 0.72, h, h + 1.26, z + side * 1.21 - 0.59, z + side * 1.21 + 0.59, deep, false);
    }
  }
  private shell(x0: number, x1: number, z0: number, z1: number, h: number, color: number) {
    const face = x0 >= 36 || (x0 === -38 && z0 < 0) ? mat(0xc2d5e2, 'curtainWall') : mat(color, 'facade');
    this.box(x0, x1, 0, h, z0, z1, face);
    this.box(x0 - 0.3, x1 + 0.3, h, h + 0.4, z0 - 0.3, z1 + 0.3, mat(C.plasterDark, 'grunge'), false);
    // All upper floors sit on the original solid footprint.
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    const trim = mat(C.plasterDark, 'grunge');
    if (h >= 12) {
      const rise = h === 18 ? 10 : h * 0.42;
      this.box(x0 + 2, x1 - 2, h + 0.4, h + rise, z0 + 2, z1 - 2, face, false);
      this.box(x0 + 1.8, x1 - 1.8, h + rise, h + rise + 0.45, z0 + 1.8, z1 - 1.8, trim, false);
      h += rise + 0.45;
    }
    if (x0 === -2) {
      const brass = mat(0xc8a364, 'none', 0x764420, 0.42);
      // Fluted crown and tapering setbacks on the north block.
      for (const w of [6, 4, 2, 1]) {
        this.box(x - w, x + w, h, h + 3, z - w, z + w, face, false);
        for (const dx of [-w, 0, w]) {
          this.box(x + dx - 0.21, x + dx + 0.21, h, h + 3.4, z - w - 0.18, z - w + 0.18, brass, false);
        }
        h += 3;
      }
      this.box(x - 0.26, x + 0.26, h, h + 6, z - 0.26, z + 0.26, brass, false);
    } else if (h < 10 || z0 === 58) {
      const iron = mat(C.metal);
      const cx = x - 2, cz = z0 + 3.2, base = h + 2.4;
      for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
        this.box(cx + dx - 0.1, cx + dx + 0.1, h, base, cz + dz - 0.1, cz + dz + 0.1, iron, false);
      }
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.8, 3.1, 12), mat(C.rust, 'planks'));
      const lid = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.4, 12), iron);
      tank.position.set(cx, base + 1.55, cz);
      lid.position.set(cx, base + 3.8, cz);
      this.group.add(tank, lid);
    }
  }
  lamp(x: number, z: number, armX: number, armZ = 0) {
    this.box(x - 0.08, x + 0.08, 0, 5, z - 0.08, z + 0.08, mat(C.metal));
    if (armX) this.box(Math.min(x, x + armX), Math.max(x, x + armX), 4.9, 5.0, z - 0.06, z + 0.06, mat(C.metal), false);
    if (armZ) this.box(x - 0.06, x + 0.06, 4.9, 5.0, Math.min(z, z + armZ), Math.max(z, z + armZ), mat(C.metal), false);
    const w = armZ ? 0.15 : 0.25, d = armZ ? 0.25 : 0.15;
    this.box(x + armX - w, x + armX + w, 4.75, 4.9, z + armZ - d, z + armZ + d, mat(0x50504a), false);
  }
  private fire(x: number, z: number) {
    this.box(x - 0.3, x + 0.3, 0, 0.9, z - 0.3, z + 0.3, mat(C.rust, 'grunge'));
    const m = uniqueMat(0x401800, 'none', 0xff7a20, 2.2);
    this.box(x - 0.22, x + 0.22, 0.9, 1.15, z - 0.22, z + 0.22, m, false);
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
          pos.push(axis === 'x' ? p : c, y, axis === 'x' ? c : p); nor.push(axis === 'x' ? 0 : out, 0, axis === 'x' ? out : 0); uv.push(u, v);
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
    const fence = mat(0x2c3033, 'planks');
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
    this.car(4.5, -0.6, false, 0x2f4a3a); this.car(13.5, -0.4, false, 0xffc12b, 'taxi'); this.car(22.5, -0.8, false, 0x3b3f4a);
    this.car(11, -11, true, 0x54585e, 'pickup');                    // abandoned mid-lane
    this.box(27.4, 29.8, 0, 1.3, 1.8, 3.2, mat(0x2f4a3a, 'grunge'));   // dumpster
    // wrecks on the street
    this.car(-9, 6, false, 0xffc12b, 'wreck', true); this.car(-15, 31, false, 0xffc12b, 'taxi'); this.car(-10.5, 58, true, 0x6a6a60); this.car(-15, -18, false, 0x8a8478, 'wagon');
    this.car(30, 46.5, true, 0xffc12b, 'wreck', true); this.car(50, 51.5, true, 0x6b2a26);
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
    this.box(-39.4, -39, 0, 2.6, -39.4, 79.4, fence); this.box(79, 79.4, 0, 2.6, -39.4, 79.4, fence);
    this.box(-39.4, 79.4, 0, 2.6, -39.4, -39, fence); this.box(-39.4, 79.4, 0, 2.6, 79, 79.4, fence);

    dressStreets(this);
    bus(this);

    // Distant infill beyond the perimeter fence cannot interfere with navigation.
    for (const [x, h] of [[-32, 22], [-14, 31], [4, 23], [22, 27], [40, 34], [58, 22], [76, 29]]) {
      this.box(x - 8, x + 8, 0, h, 81, 96, mat(0x5e6b72, 'facade'), false);
      this.box(x - 8, x + 8, 0, 46 - h, -58, -42, mat(0x5a626b, 'facade'), false);
    }
    const sky = new THREE.Mesh(new THREE.SphereGeometry(280, 24, 12), this.sky = skyMaterial());
    // Follow the eye, keeping the dome behind the fog and inside the tier's far plane.
    sky.frustumCulled = false;
    sky.onBeforeRender = (_renderer, _scene, camera) => {
      sky.position.copy(camera.position);
      sky.scale.setScalar((camera as THREE.PerspectiveCamera).far * 0.98 / 280);
      sky.updateMatrixWorld();
    };
    this.group.add(sky);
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
