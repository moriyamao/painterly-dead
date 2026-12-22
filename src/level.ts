import * as THREE from 'three';
import { mat, uniqueMat, boxGeo, signMaterial, skyMaterial } from './materials';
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

// The condo ground floor sits at x 2..38, z 4..34. The open world around it spans -40..80.
export const SPAWNS = {
  player: { x: -10, z: 20, yaw: -Math.PI / 2 },   // on the street, facing the condo entrance
  walkers: [[7, 29], [17, 31], [24, 29], [13, 14], [21, 11], [12, -14], [60, 22], [-12, 64]] as [number, number][],
  runners: [[32, 27], [-12, -24], [66, 6]] as [number, number][],
  boss: { x: 32, z: 9 },
  fuel: [[21, 33], [-35.5, 20], [68, 32]] as [number, number][],          // condo unit, gas station kiosk, park shed
  health: [[19, 33], [8.8, 16.5], [20, -20]] as [number, number][],
  ammo: [[6.5, 31], [25, 16.5], [-27, 17.5], [52, 10]] as [number, number][],
  board: [[12.5, 31], [28, 25.5], [-4.5, 14], [6, -4]] as [number, number][],
};
export interface FireLight { light: THREE.PointLight; mat: THREE.MeshLambertMaterial; phase: number }

export class Level {
  group = new THREE.Group();
  colliders: Box[] = [];
  doors: Door[] = [];
  emergency: EmergencyLight[] = [];
  ceiling: CeilingLight[] = [];
  moon: THREE.PointLight[] = [];
  fires: FireLight[] = [];
  nav = new NavGrid();
  generator = { x: 35.6, z: 32.2 };
  genLamp!: THREE.MeshLambertMaterial;
  genBody!: THREE.Group;

  constructor() {
    this.build();
    this.batchProps();
    this.nav.build(this.colliders, this.doors);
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

  private livingRoom() {
    // Preserve the table, shelving, crate and bed hit boxes in original order.
    this.solid(14.8, 16.2, 0.8, 29.6, 30.4);
    this.solid(17, 18.6, 2, 33.45, 33.45 + 0.4);
    this.solid(11.6, 12.4, 0.8, 23.2 - 0.4, 23.2 + 0.4);
    this.solid(13, 15, 0.6, 32.8, 33.8);

    const oak = mat(C.woodDark, 'planks'), velvet = uniqueMat(0x37716c, 'grunge');
    velvet.defines = { FABRIC: 1 };
    const linen = mat(0xfff5de, 'boucle'), hide = uniqueMat(0xb96236, 'grunge');
    hide.defines = { FABRIC: 1 };
    const trim = mat(C.bone), steel = mat(C.metal), green = mat(0x2f5a34, 'grass');
    const power = this.ceiling.find(c => c.light.position.x === 15.5 && c.light.position.z === 28)!.mat;
    const block = (x: number, y: number, z: number, w: number, h: number, d: number, m: THREE.Material) =>
      this.box(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, m, false);

    // Fluted walnut backing, inset shelves and ceramic vessels.
    for (let i = 0; i < 18; i++) block(11.24 + i * 0.18, 0, 33.855, 0.11, 2.9, 0.07, oak);
    for (const x of [17.04, 18.56]) block(x, 0, 33.65, 0.08, 2.8, 0.4, oak);
    for (const y of [0, 0.55, 1.1, 1.65, 2.2, 2.74]) block(y === 0 || y > 2.7 ? 17.8 : 18.1, y, 33.65, y === 0 || y > 2.7 ? 1.6 : 1, 0.06, 0.4, oak);
    const pots = new THREE.InstancedMesh(new THREE.LatheGeometry([
      new THREE.Vector2(0.09, 0), new THREE.Vector2(0.15, 0.14), new THREE.Vector2(0.06, 0.28), new THREE.Vector2(0.07, 0.36),
    ], 10), mat(0xffffff), 8);
    for (let i = 0; i < 8; i++) {
      const x = 17.87 + i % 2 * 0.42, y = 0.61 + Math.floor(i / 2) * 0.55;
      pots.setMatrixAt(i, new THREE.Matrix4().makeScale(1, 0.75 + i % 3 * 0.22, 1).setPosition(x, y, 33.65));
      pots.setColorAt(i, new THREE.Color([C.bone, C.teal, C.rust][i % 3]));
    }
    this.group.add(pots);

    // Layered textiles. Plane UVs span the complete hand-drawn rug once.
    block(15.1, 0.003, 30.3, 4.8, 0.012, 4.5, linen);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4, 3.45), mat(0xffffff, 'kilim'));
    rug.rotation.x = -Math.PI / 2; rug.position.set(15.5, 0.02, 30);
    this.group.add(rug);
    block(15.5, 0.66, 30, 1.4, 0.14, 0.8, mat(0xffffff, 'stone'));
    for (const x of [15, 16]) {
      block(x, 0.02, 30, 0.12, 0.64, 0.62, steel);
      block(x - 0.035, 0.02, 29.68, 0.035, 0.64, 0.025, trim); // painted chrome glint
    }

    // Low sectional with a return on the left; creases are displaced once at build time.
    block(14, 0, 33.3, 2, 0.25, 1, oak);
    block(14, 0.25, 33.69, 2, 0.7, 0.22, velvet);
    block(13.1, 0.25, 33.3, 0.2, 0.61, 1, velvet);
    const seat = new THREE.BoxGeometry(0.58, 0.24, 0.76, 12, 2, 10);
    const pos = seat.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < 0.1) continue;
      const x = pos.getX(i), z = pos.getZ(i);
      const fold = x - z * 0.24;
      pos.setY(i, 0.17 - 0.4 * x * x - 0.28 * z * z - 0.062 * Math.exp(-300 * fold * fold));
    }
    seat.computeVertexNormals();
    const cushions = new THREE.InstancedMesh(seat, velvet, 3);
    for (let i = 0; i < 3; i++) cushions.setMatrixAt(i, new THREE.Matrix4().makeTranslation(13.5 + 0.6 * i, 0.37, 33.19));
    this.group.add(cushions);
    block(13.45, 0.5, 33.43, 0.42, 0.44, 0.2, linen);
    block(14.58, 0.5, 33.43, 0.55, 0.36, 0.2, hide);
    block(14, 0.9, 33.58, 1.96, 0.045, 0.04, mat(C.teal)); // woven highlight

    // Leather lounge chair in the former crate footprint, facing into the room.
    for (const x of [11.7, 12.3]) {
      for (const z of [22.92, 23.48]) block(x, 0, z, 0.07, 0.45, 0.07, oak);
      block(x, 0.5, 23.2, 0.09, 0.07, 0.72, oak);
    }
    block(12, 0.3, 23.22, 0.8, 0.16, 0.76, hide);
    block(12, 0.45, 22.89, 0.74, 0.44, 0.17, hide);
    block(12, 0.84, 22.98, 0.66, 0.04, 0.02, mat(C.wood, 'planks'));

    // Moonlight shows between opaque folds, preserving MRT depth without blending.
    block(15.5, 2.52, 33.69, 2.5, 0.045, 0.05, steel);
    for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
      block(15.5 + side * (0.64 + i * 0.13), 0.12, 33.7 - i % 2 * 0.07, 0.1, 2.4, 0.06, linen);
    }
    // A slender indoor tree in the open bay of the shelving.
    block(17.34, 0.06, 33.65, 0.36, 0.44, 0.36, hide);
    block(17.34, 0.5, 33.65, 0.09, 1.52, 0.09, oak);
    for (let i = 0; i < 7; i++) block(17.34 + 0.1 * Math.cos(i * 2.5), 1.1 + i * 0.17,
      33.65 + 0.04 * Math.sin(i * 2.5), 0.33, 0.3, 0.31, green);

    // Share the powered fixture's material, including its startup flicker.
    for (const x of [11.22, 19.78]) block(x, 2.89, 28, 0.07, 0.055, 11.62, power);
    for (const z of [22.23, 33.77]) block(15.5, 2.89, z, 8.48, 0.055, 0.07, power);
    for (const [x, y, z] of [[13.3, 2.08, 33.2], [13.72, 2.3, 33], [14.1, 2.15, 33.3]]) {
      block(x, y + 0.22, z, 0.025, 2.78 - y, 0.025, steel);
      block(x, y, z, 0.26, 0.23, 0.26, power);
      block(x, y + 0.23, z, 0.28, 0.065, 0.28, oak);
    }
  }


  private build() {
    const wallN = mat(C.plaster, 'grunge'), wallS = mat(C.teal, 'grunge'), wallOuter = mat(C.plasterDark, 'grunge');
    // floors + ceiling
    this.box(1.9, 38.1, -0.2, 0, 16, 24, mat(C.floorDark, 'tiles'), false);     // corridor strip
    this.box(1.9, 38.1, -0.2, 0, 24, 34.1, mat(C.floor, 'planks'), false);
    this.box(1.9, 26, -0.2, 0, 7.9, 16, mat(C.floor, 'planks'), false);
    this.box(26, 38.1, -0.2, 0, 3.9, 16, mat(C.floorDark, 'tiles'), false);     // stairwell lobby
    this.box(1.9, 38.1, WALL_H, WALL_H + 0.2, 7.9, 34.1, mat(C.ceiling, 'grunge'), false);
    this.box(26, 38.1, WALL_H, WALL_H + 0.2, 3.9, 7.9, mat(C.ceiling, 'grunge'), false);
    // the condo tower above the ground floor: nine more storeys of bays and balconies
    const tower = mat(0x8f958c, 'facade');
    this.box(1.9, 38.1, WALL_H + 0.2, 30, 7.9, 34.1, tower, false);
    this.box(26, 38.1, WALL_H + 0.2, 30, 3.9, 7.9, tower, false);
    this.box(1.4, 38.6, 30, 30.6, 3.4, 34.6, mat(C.plasterDark, 'grunge'), false);
    this.box(16, 22, 30.6, 33, 18, 24, mat(C.metal, 'grunge'), false);            // roof plant
    for (let f = 1; f < 9; f++) this.box(1.5, 1.9, f * 3 + 0.1, f * 3 + 0.25, 8, 34, mat(C.plasterDark), false);   // balcony slabs, street side
    // entrance canopy + sign over the front door
    this.box(-1.2, 2, 2.75, 2.95, 17.2, 22.8, mat(C.exitDoor, 'grunge'), false);
    this.box(-1.1, -0.9, 0, 2.75, 17.3, 17.5, mat(C.metal)); this.box(-1.1, -0.9, 0, 2.75, 22.5, 22.7, mat(C.metal));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.75), signMaterial('MARROW COURT CONDOMINIUMS', 0.8));
    sign.position.set(1.8, 4.3, 20); sign.rotation.y = -Math.PI / 2;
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

    // room 1 - bedroom
    this.bed(3.2, 32.7, true); this.shelf(2.15, 24, false); this.crate(9.6, 32.6);
    // room 2 - living room
    this.livingRoom();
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
    this.buildOutside();
  }

  // ---- open world ----------------------------------------------------------
  private car(x: number, z: number, alongX: boolean, color: number, kind: 'sedan' | 'wagon' | 'pickup' | 'taxi' | 'wreck' = 'sedan') {
    const L = 4.2, W = 1.8;
    const lx = alongX ? L : W, lz = alongX ? W : L;
    const x0 = x - lx / 2, x1 = x + lx / 2, z0 = z - lz / 2, z1 = z + lz / 2;
    const paint = mat(color, 'grunge'), glass = mat(0x1f2a3a), iron = mat(C.metal);
    const cab = kind === 'taxi' || kind === 'wreck';
    const rear = kind === 'wagon' ? -1.88 : kind === 'pickup' ? -0.22 : -1.15;
    const part = (a: number, b: number, c: number, d: number, bottom: number, top: number, m: THREE.Material) =>
      alongX ? this.box(x + a, x + b, bottom, top, z + c, z + d, m, false)
        : this.box(x + c, x + d, bottom, top, z + a, z + b, m, false);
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
        if (alongX) hood.rotation.z = 0.78; else hood.rotation.x = -0.78;
      }
    }
    const wheel = mat(0x15161a);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const wx = x + sx * (lx / 2 - (alongX ? 0.8 : 0.1)), wz = z + sz * (lz / 2 - (alongX ? 0.1 : 0.8));
      this.box(wx - (alongX ? 0.35 : 0.14), wx + (alongX ? 0.35 : 0.14), 0, 0.7, wz - (alongX ? 0.14 : 0.35), wz + (alongX ? 0.14 : 0.35), wheel, false);
    }
    this.solid(x0, x1, 1.55, z0, z1);
  }
  private tree(x: number, z: number, h = 3.2) {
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
  private lamp(x: number, z: number, armX: number) {
    this.box(x - 0.08, x + 0.08, 0, 5, z - 0.08, z + 0.08, mat(C.metal));
    if (armX) this.box(Math.min(x, x + armX), Math.max(x, x + armX), 4.9, 5.0, z - 0.06, z + 0.06, mat(C.metal), false);
    this.box(x + armX - 0.25, x + armX + 0.25, 4.75, 4.9, z - 0.15, z + 0.15, mat(0x50504a), false);
  }
  private fire(x: number, z: number) {
    this.box(x - 0.3, x + 0.3, 0, 0.9, z - 0.3, z + 0.3, mat(C.rust, 'grunge'));
    const m = uniqueMat(0x401800, 'none', 0xff7a20, 2.2);
    this.box(x - 0.22, x + 0.22, 0.9, 1.15, z - 0.22, z + 0.22, m, false);
    const light = new THREE.PointLight(0xff8a30, 14, 14, 1.5);
    light.position.set(x, 1.5, z);
    this.group.add(light);
    this.fires.push({ light, mat: m, phase: x + z * 0.7 });
  }
  private bench(x: number, z: number) {
    this.box(x - 0.9, x + 0.9, 0.4, 0.5, z - 0.25, z + 0.25, mat(C.wood, 'planks'), false);
    this.box(x - 0.9, x + 0.9, 0.5, 0.95, z + 0.2, z + 0.28, mat(C.wood, 'planks'), false);
    this.solid(x - 0.9, x + 0.9, 0.9, z - 0.25, z + 0.28);
  }

  private buildOutside() {
    const grass = uniqueMat(0x3f5c36, 'grass'), asphalt = mat(0x3a3c41, 'grunge'), walk = mat(0x7b7c72, 'tiles'), line = mat(0xcfc9a8);
    const fence = mat(0x2c3033, 'planks');
    grass.defines = { BANK: 1 };
    this.box(-40, 80, -0.6, -0.04, -40, 80, grass, false);
    // main street (runs north-south past the entrance) and a cross street to the north
    this.box(-18, -6, -0.6, -0.02, -40, 80, asphalt, false);
    this.box(-40, 80, -0.6, -0.021, 44, 54, asphalt, false);
    for (let z = -38; z < 78; z += 6) if (z < 42 || z > 54) this.box(-12.1, -11.9, -0.02, -0.005, z, z + 3, line, false);
    for (let x = -4; x < 78; x += 6) this.box(x, x + 3, -0.02, -0.005, 48.9, 49.1, line, false);
    // sidewalks and the forecourt up to the front door
    this.box(-6, -3, -0.6, 0, -40, 44, walk, false);
    this.box(-21, -18, -0.6, 0, -40, 44, walk, false);
    this.box(-3, 1.9, -0.6, 0, 16.5, 23.5, walk, false);
    this.box(-3, 80, -0.6, 0, 41, 44, walk, false);
    // parking for residents, south of the tower
    this.box(-3, 30, -0.6, -0.02, -24, 3.5, asphalt, false);
    for (let x = 0; x <= 27; x += 3) { this.box(x - 0.06, x + 0.06, -0.02, -0.005, -23, -18, line, false); this.box(x - 0.06, x + 0.06, -0.02, -0.005, -3, 2, line, false); }
    this.car(1.5, -20.5, false, 0x6b2a26); this.car(7.5, -20.3, false, 0x3b4a5c, 'wagon'); this.car(16.5, -20.6, false, 0x7a7a70);
    this.car(4.5, -0.6, false, 0x2f4a3a); this.car(13.5, -0.4, false, 0xffc12b, 'taxi'); this.car(22.5, -0.8, false, 0x3b3f4a);
    this.car(11, -11, true, 0x54585e, 'pickup');                    // abandoned mid-lane
    this.box(27, 29.4, 0, 1.3, 1.2, 2.6, mat(0x2f4a3a, 'grunge'));   // dumpster
    // wrecks on the street
    this.car(-9, 6, false, 0xffc12b, 'wreck'); this.car(-14.5, 31, false, 0xffc12b, 'taxi'); this.car(-10.5, 58, true, 0x6a6a60); this.car(-15, -18, false, 0x8a8478, 'wagon');
    this.car(30, 47, true, 0xffc12b, 'wreck'); this.car(58, 51, true, 0x6b2a26);
    for (const z of [-30, -6, 34, 70]) { this.lamp(-5.2, z, -1.6); this.lamp(-18.8, z + 12, 1.6); }
    for (const x of [14, 40, 66]) this.lamp(x, 43.2, 0);
    this.fire(-4.4, 25.5); this.fire(14, -9);

    // gas station across the street: canopy, pumps, kiosk (a fuel can is inside)
    this.box(-33, -23, -0.6, -0.02, 11, 29, asphalt, false);
    this.box(-32, -24, 4.2, 4.6, 13, 27, mat(0x8a2a22, 'grunge'), false);
    for (const [x, z] of [[-31.5, 13.5], [-24.5, 13.5], [-31.5, 26.5], [-24.5, 26.5]]) this.box(x - 0.2, x + 0.2, 0, 4.2, z - 0.2, z + 0.2, mat(C.bone, 'grunge'));
    for (const z of [17.5, 22.5]) { this.box(-28.4, -27.6, 0, 1.7, z - 0.5, z + 0.5, mat(0xa83226, 'grunge')); this.box(-28.45, -27.55, 1.1, 1.45, z - 0.3, z + 0.3, mat(0x1f2a3a), false); }
    const kiosk = mat(0x8f958c, 'grunge');
    this.wall('z', -38, 16, 24, [], kiosk);
    this.wall('x', 16, -38, -33, [], kiosk); this.wall('x', 24, -38, -33, [], kiosk);
    this.wall('z', -33, 16, 24, [[20, 1.6]], kiosk);
    this.box(-38.3, -32.7, WALL_H, WALL_H + 0.25, 15.7, 24.3, mat(C.plasterDark, 'grunge'), false);
    this.box(-38, -33, -0.03, 0, 16, 24, mat(C.floorDark, 'tiles'), false);
    this.box(-37.8, -37.2, 0, 1.0, 17, 23, mat(C.wood, 'planks'));     // counter
    const gs = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.9), signMaterial('GAS  &  GO', 0.35));
    gs.position.set(-23.95, 4.4, 20); gs.rotation.y = Math.PI / 2;
    this.group.add(gs);

    // park east of the tower: paths, trees, a pond and a tool shed (a fuel can is inside)
    this.box(42, 78, -0.6, 0, 19, 21, walk, false);
    this.box(59, 61, -0.6, 0, -8, 41, walk, false);
    const water = uniqueMat(0x23405a, 'none', 0x16304a, 0.5);
    water.defines = { POND: 1 };
    this.box(48, 56, -0.6, -0.01, 26, 34, water, false);
    for (const x of [49, 55]) {
      this.box(x-.12, x+.12, -.04, .74, 34.06, 34.3, mat(C.metal), false);
      this.box(x-.14, x+.14, .74, .98, 34.04, 34.32, mat(0x93bacc, 'none', 0x83caff, 2), false);
    }
    for (const [x, z] of [[46, 2], [53, -4], [66, -2], [74, 10], [70, 18], [47, 14], [45, 36], [56, 38], [74, 38], [65, 24], [52, 22]]) this.tree(x, z, 2.8 + ((x * 7 + z * 3) % 5) * 0.25);
    this.bench(57.5, 17.5); this.bench(63, 23.5); this.bench(50, 24.5);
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
    this.box(69.3, 69.8, 0, 1.2, 30.4, 31.6, mat(C.metal, 'grunge'));
    // trees along the street and behind the tower
    for (const [x, z] of [[-4.5, 9], [-4.5, 33], [-19.5, 2], [-19.5, 38], [8, 38], [22, 38], [34, 38], [41, 30], [41, 10], [34, -6]]) this.tree(x, z, 3.4);

    // the rest of the block: neighbouring buildings (solid shells) and the perimeter fence
    this.shell(-2, 30, 58, 76, 18, 0x7a6a5a); this.shell(36, 76, 58, 76, 12, 0x5e6b72);
    this.shell(-38, -22, 58, 76, 15, 0x6b5a4a); this.shell(-38, -22, -36, -6, 15, 0x5a626b);
    this.shell(-38, -22, 32, 42, 7, 0x77705e); this.shell(0, 30, -38, -29, 9, 0x6a5a52); this.shell(40, 76, -38, -14, 21, 0x70766e);
    this.box(-39.4, -39, 0, 2.6, -39.4, 79.4, fence); this.box(79, 79.4, 0, 2.6, -39.4, 79.4, fence);
    this.box(-39.4, 79.4, 0, 2.6, -39.4, -39, fence); this.box(-39.4, 79.4, 0, 2.6, 79, 79.4, fence);

    // Distant infill beyond the perimeter fence cannot interfere with navigation.
    for (const [x, h] of [[-32, 22], [-14, 31], [4, 23], [22, 27], [40, 34], [58, 22], [76, 29]]) {
      this.box(x - 8, x + 8, 0, h, 81, 96, mat(0x5e6b72, 'facade'), false);
      this.box(x - 8, x + 8, 0, 46 - h, -58, -42, mat(0x5a626b, 'facade'), false);
    }
    const sky = new THREE.Mesh(new THREE.SphereGeometry(280, 24, 12), skyMaterial());
    // Follow the eye, keeping the dome behind the fog and inside the tier's far plane.
    sky.frustumCulled = false;
    sky.onBeforeRender = (_renderer, _scene, camera) => {
      sky.position.copy(camera.position);
      sky.scale.setScalar((camera as THREE.PerspectiveCamera).far * 0.98 / 280);
      sky.updateMatrixWorld();
    };
    this.group.add(sky);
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
