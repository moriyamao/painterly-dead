import * as THREE from 'three';
import { mat, uniqueMat, boxGeo, type TexName } from './materials';
import { NavGrid, type Box } from './nav';

export const WALL_H = 3;
export const DOOR_H = 2.2;

export interface Door {
  id: number; name: string;
  x: number; z: number; axis: 'x' | 'z'; width: number;
  open: boolean; locked: boolean; barricaded: boolean; isExit: boolean;
  breakTimer: number; attacked: boolean; openAmt: number;
  pivot: THREE.Group; planks: THREE.Group; box: Box; baseRot: number;
}

export interface EmergencyLight { light: THREE.PointLight; mat: THREE.MeshLambertMaterial; phase: number; base: number }
export interface CeilingLight { light: THREE.PointLight; mat: THREE.MeshLambertMaterial; base: number }

// Limited palette so the paint reads: sickly plaster, rotten teal, dried wood, rust, bone.
const C = {
  plaster: 0x8f9a86, plasterDark: 0x5e6b62, teal: 0x3f6b68, floor: 0x6b5138, floorDark: 0x4a4a4c,
  ceiling: 0x4b4f4a, wood: 0x7a5630, woodDark: 0x4d3620, rust: 0x8a4a2a, metal: 0x596068,
  bone: 0xd9cfb4, cloth: 0x6e2f2c, clothBlue: 0x33485e, door: 0x5b4630, exitDoor: 0x7d2a22,
};

export const SPAWNS = {
  player: { x: 3.5, z: 20, yaw: -Math.PI / 2 },
  walkers: [[7, 29], [14, 26], [17, 31], [24, 29], [5, 12], [13, 14], [21, 11], [34, 20]] as [number, number][],
  runners: [[22, 25], [24, 14], [32, 27]] as [number, number][],
  boss: { x: 32, z: 9 },
  fuel: [[3, 30], [16.8, 10.6], [21, 33]] as [number, number][],
  health: [[19, 33], [8.8, 16.5], [37, 20]] as [number, number][],
  ammo: [[6.5, 31], [6, 10], [25, 16.5], [30.5, 23.5]] as [number, number][],
  board: [[12.5, 31], [28, 25.5], [11.5, 16.5], [22, 19]] as [number, number][],
};

export class Level {
  group = new THREE.Group();
  colliders: Box[] = [];
  doors: Door[] = [];
  emergency: EmergencyLight[] = [];
  ceiling: CeilingLight[] = [];
  moon: THREE.PointLight[] = [];
  nav = new NavGrid();
  generator = { x: 35.6, z: 32.2 };
  genLamp!: THREE.MeshLambertMaterial;
  genBody!: THREE.Group;

  constructor() {
    this.build();
    this.nav.build(this.colliders, this.doors);
  }

  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material, collide = true): THREE.Mesh {
    const mesh = new THREE.Mesh(boxGeo(x1 - x0, y1 - y0, z1 - z0), m);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    this.group.add(mesh);
    if (collide) this.colliders.push({ minX: x0, maxX: x1, minY: y0, maxY: y1, minZ: z0, maxZ: z1 });
    return mesh;
  }
  private solid(x0: number, x1: number, y1: number, z0: number, z1: number) {
    this.colliders.push({ minX: x0, maxX: x1, minY: 0, maxY: y1, minZ: z0, maxZ: z1 });
  }

  private wall(axis: 'x' | 'z', c: number, a0: number, a1: number, gaps: [number, number][], m: THREE.Material) {
    const T = 0.1;
    const seg = (s: number, e: number, y0: number, y1: number) => {
      if (e - s < 0.01) return;
      if (axis === 'x') this.box(s, e, y0, y1, c - T, c + T, m);
      else this.box(c - T, c + T, y0, y1, s, e, m);
    };
    let cur = a0;
    for (const [gc, gw] of [...gaps].sort((p, q) => p[0] - q[0])) {
      seg(cur, gc - gw / 2, 0, WALL_H);
      seg(gc - gw / 2, gc + gw / 2, DOOR_H, WALL_H);
      cur = gc + gw / 2;
    }
    seg(cur, a1, 0, WALL_H);
  }

  private door(name: string, axis: 'x' | 'z', x: number, z: number, width: number, open: boolean, isExit = false) {
    const id = this.doors.length;
    const pivot = new THREE.Group();
    const baseRot = axis === 'x' ? 0 : -Math.PI / 2;
    if (axis === 'x') pivot.position.set(x - width / 2, 0, z); else pivot.position.set(x, 0, z - width / 2);
    const m = mat(isExit ? C.exitDoor : C.door, 'planks');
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
    const d: Door = { id, name, x, z, axis, width, open, locked: isExit, barricaded: false, isExit, breakTimer: 0, attacked: false, openAmt: open ? 1 : 0, pivot, planks, box, baseRot };
    pivot.rotation.y = baseRot + d.openAmt * Math.PI * 0.5;
    this.doors.push(d);
    return d;
  }

  private windowAt(axis: 'x' | 'z', c: number, a: number, inward: number) {
    // Moonlit pane: an emissive panel on the inner wall face plus a cold fill light.
    const pane = mat(0x6f8fc8, 'none', 0x8fb4ff, 0.9);
    const bar = mat(C.woodDark);
    const off = c + inward * 0.11;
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
    const l = new THREE.PointLight(0x7f9fe0, 9, 9, 1.6);
    if (axis === 'x') l.position.set(a, 1.9, c + inward * 1.4); else l.position.set(c + inward * 1.4, 1.9, a);
    this.group.add(l);
    this.moon.push(l);
  }

  private emergencyAt(x: number, z: number) {
    const m = uniqueMat(0x401010, 'none', 0xff2010, 1.5);
    this.box(x - 0.12, x + 0.12, WALL_H - 0.16, WALL_H, z - 0.12, z + 0.12, m, false);
    const light = new THREE.PointLight(0xff2a18, 7, 11, 1.5);
    light.position.set(x, WALL_H - 0.4, z);
    this.group.add(light);
    this.emergency.push({ light, mat: m, phase: x * 1.7 + z, base: 7 });
  }

  private ceilingAt(x: number, z: number, power = 16) {
    const m = uniqueMat(0x50504a, 'none', 0xffe2a8, 0);
    this.box(x - 0.45, x + 0.45, WALL_H - 0.08, WALL_H, z - 0.14, z + 0.14, m, false);
    const light = new THREE.PointLight(0xffd9a0, 0, 12, 1.4);
    light.position.set(x, WALL_H - 0.5, z);
    this.group.add(light);
    this.ceiling.push({ light, mat: m, base: power });
  }

  // ---- props -------------------------------------------------------------
  private bed(x: number, z: number, alongX: boolean, cloth = C.cloth) {
    const L = 2, W = 1;
    const x1 = x + (alongX ? L : W), z1 = z + (alongX ? W : L);
    this.box(x, x1, 0.12, 0.38, z, z1, mat(C.woodDark, 'planks'), false);
    this.box(x + 0.04, x1 - 0.04, 0.38, 0.55, z + 0.04, z1 - 0.04, mat(cloth, 'grunge'), false);
    if (alongX) {
      this.box(x, x + 0.1, 0, 0.95, z, z1, mat(C.woodDark, 'planks'), false);
      this.box(x + 0.15, x + 0.55, 0.55, 0.67, z + 0.15, z1 - 0.15, mat(C.bone, 'grunge'), false);
    } else {
      this.box(x, x1, 0, 0.95, z, z + 0.1, mat(C.woodDark, 'planks'), false);
      this.box(x + 0.15, x1 - 0.15, 0.55, 0.67, z + 0.15, z + 0.55, mat(C.bone, 'grunge'), false);
    }
    this.solid(x, x1, 0.6, z, z1);
  }
  private table(x: number, z: number, w = 1.4, d = 0.8) {
    const m = mat(C.wood, 'planks');
    this.box(x - w / 2, x + w / 2, 0.72, 0.8, z - d / 2, z + d / 2, m, false);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const lx = x + sx * (w / 2 - 0.08), lz = z + sz * (d / 2 - 0.08);
      this.box(lx - 0.04, lx + 0.04, 0, 0.72, lz - 0.04, lz + 0.04, m, false);
    }
    // a little clutter on top
    this.box(x - 0.3, x - 0.1, 0.8, 0.98, z - 0.1, z + 0.1, mat(C.teal), false);
    this.box(x + 0.15, x + 0.5, 0.8, 0.84, z - 0.2, z + 0.15, mat(C.bone), false);
    this.solid(x - w / 2, x + w / 2, 0.8, z - d / 2, z + d / 2);
  }
  private shelf(x: number, z: number, alongX: boolean) {
    const L = 1.6, D = 0.4, H = 2;
    const x1 = x + (alongX ? L : D), z1 = z + (alongX ? D : L);
    const m = mat(C.woodDark, 'planks');
    for (let i = 0; i < 5; i++) {
      const y = i * (H / 4);
      this.box(x, x1, Math.max(0, y - 0.03), y + 0.03, z, z1, m, false);
    }
    if (alongX) { this.box(x, x + 0.05, 0, H, z, z1, m, false); this.box(x1 - 0.05, x1, 0, H, z, z1, m, false); }
    else { this.box(x, x1, 0, H, z, z + 0.05, m, false); this.box(x, x1, 0, H, z1 - 0.05, z1, m, false); }
    const cols = [C.rust, C.teal, C.bone, C.clothBlue, C.cloth];
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) {
      if ((i * 3 + k) % 4 === 3) continue;
      const t = 0.15 + k * 0.5, y = i * (H / 4) + 0.03, h = 0.18 + ((i + k) % 3) * 0.08;
      const cm = mat(cols[(i + k * 2) % cols.length]);
      if (alongX) this.box(x + t, x + t + 0.3, y, y + h, z + 0.08, z1 - 0.08, cm, false);
      else this.box(x + 0.08, x1 - 0.08, y, y + h, z + t, z + t + 0.3, cm, false);
    }
    this.solid(x, x1, H, z, z1);
  }
  private crate(x: number, z: number, s = 0.8, y = 0, color = C.wood) {
    this.box(x - s / 2, x + s / 2, y, y + s, z - s / 2, z + s / 2, mat(color, 'planks'), y === 0);
  }
  private pillar(x: number, z: number) {
    this.box(x - 0.3, x + 0.3, 0, WALL_H, z - 0.3, z + 0.3, mat(C.plasterDark, 'grunge'));
  }

  private build() {
    const wallN = mat(C.plaster, 'grunge'), wallS = mat(C.teal, 'grunge'), wallOuter = mat(C.plasterDark, 'grunge');
    // floors + ceiling
    this.box(0, 40, -0.2, 0, 16, 24, mat(C.floorDark, 'tiles'), false);     // corridor strip
    this.box(0, 40, -0.2, 0, 24, 40, mat(C.floor, 'planks'), false);
    this.box(0, 26, -0.2, 0, 0, 16, mat(C.floor, 'planks'), false);
    this.box(26, 40, -0.2, 0, 0, 16, mat(C.floorDark, 'tiles'), false);     // lobby
    this.box(0, 40, WALL_H, WALL_H + 0.2, 0, 40, mat(C.ceiling, 'grunge'), false);

    // walls along x
    this.wall('x', 22, 2, 38, [[6.5, 1.4], [15.5, 1.4], [24.5, 1.4], [33.5, 1.4]], wallN);
    this.wall('x', 18, 2, 38, [[6, 1.4], [14, 1.4], [22, 1.4], [32, 2.0]], wallS);
    this.wall('x', 34, 2, 38, [], wallOuter);
    this.wall('x', 8, 2, 26, [], wallOuter);
    this.wall('x', 4, 26, 38, [], wallOuter);
    // walls along z
    this.wall('z', 2, 8, 34, [], wallOuter);
    this.wall('z', 38, 4, 34, [], wallOuter);
    this.wall('z', 11, 22, 34, [[28, 1.4]], wallN);
    this.wall('z', 20, 22, 34, [[28, 1.4]], wallN);
    this.wall('z', 29, 22, 34, [], wallN);
    this.wall('z', 10, 8, 18, [[13, 1.4]], wallS);
    this.wall('z', 18, 8, 18, [[13, 1.4]], wallS);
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
    this.door('link12', 'z', 11, 28, 1.4, true);
    this.door('link23', 'z', 20, 28, 1.4, false);
    this.door('link45', 'z', 10, 13, 1.4, true);
    this.door('link56', 'z', 18, 13, 1.4, false);

    // windows + moonlight
    for (const a of [6.5, 15.5, 24.5, 33.5]) this.windowAt('x', 34, a, -1);
    for (const a of [6, 14, 22]) this.windowAt('x', 8, a, 1);
    this.windowAt('z', 38, 14, -1);
    this.windowAt('z', 2, 20, 1);

    // lights
    for (const [x, z] of [[9, 20], [20, 20], [31, 20], [32, 12], [33, 27]]) this.emergencyAt(x, z);
    for (const [x, z] of [[6.5, 28], [15.5, 28], [24.5, 28], [33.5, 28], [6, 13], [14, 13], [22, 13]]) this.ceilingAt(x, z);
    for (const [x, z] of [[8, 20], [20, 20], [32, 20]]) this.ceilingAt(x, z, 12);
    this.ceilingAt(32, 11, 22);

    // room 1 - bedroom
    this.bed(3.2, 32.7, true); this.shelf(2.15, 24, false); this.crate(9.6, 32.6);
    // room 2 - living room
    this.table(15.5, 30); this.shelf(17, 33.45, true); this.crate(12, 23.2); this.bed(13, 32.8, true, C.clothBlue);
    // room 3
    this.bed(26.6, 22.5, true, C.clothBlue); this.table(22.5, 31.5); this.crate(28, 30.5); this.crate(28, 30.5, 0.5, 0.8, C.rust);
    // generator room
    this.buildGenerator(); this.crate(30, 33, 0.9, 0, C.rust); this.shelf(37.45, 23.5, false);
    // room 4 - storage
    this.shelf(2.15, 10.5, false); this.shelf(2.15, 13.5, false); this.crate(8.8, 9.1); this.crate(8.8, 9.1, 0.6, 0.8, C.rust); this.crate(7.8, 9);
    // room 5
    this.table(14, 11.5); this.crate(16.8, 9.2); this.shelf(11, 8.15, true); this.bed(10.3, 14.6, false);
    // room 6
    this.bed(23.6, 8.3, true); this.crate(19, 9); this.crate(19.1, 10.2, 0.7, 0, C.rust); this.table(22.3, 15.2);
    // corridor clutter
    this.crate(12, 18.6, 0.7); this.crate(27, 21.4, 0.7, 0, C.rust); this.crate(17.6, 21.45, 0.6);
    this.box(36.5, 37.8, 0, 0.9, 20.9, 21.8, mat(C.metal, 'grunge'));
    // lobby: stairs up (blocked), pillars, debris
    const stair = mat(C.plasterDark, 'tiles');
    for (let i = 0; i < 8; i++) this.box(36, 37.9, 0, 0.3 * (i + 1), 5.2 + i * 0.75, 5.95 + i * 0.75, stair, false);
    this.solid(36, 37.9, 2.4, 5.2, 11.2);
    this.box(35.9, 36, 0, 1.1, 5.2, 11.2, mat(C.woodDark), false);
    this.crate(36.6, 11.8, 0.9, 0, C.rust); this.crate(37.3, 11.7, 0.7, 0.0);
    this.pillar(29.5, 12.5); this.pillar(33.5, 7.5);
    this.crate(27, 5); this.crate(27.1, 16.9, 0.8, 0, C.rust); this.crate(37.2, 16.8, 0.9);
  }

  private buildGenerator() {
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
  }
}
