import * as THREE from 'three';
import { Level } from './level';
import { Player } from './player';
import { collideCircle } from './physics';
import { Painter } from './painter';

// Milestone 1 bootstrap: level blockout + first-person controller, plain render.
const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(1280, 720, false);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05060a);
scene.fog = new THREE.FogExp2(0x070a10, 0.035);
scene.add(new THREE.HemisphereLight(0x33405a, 0x14100c, 0.9));
const level = new Level();
const player = new Player();
scene.add(level.group, player.camera);
document.getElementById('title')!.classList.add('hidden');
canvas.addEventListener('click', () => canvas.requestPointerLock());
document.addEventListener('mousemove', (e) => { if (document.pointerLockElement === canvas) player.look(e.movementX, e.movementY); });
addEventListener('keydown', (e) => { player.keys[e.code] = true; });
addEventListener('keyup', (e) => { player.keys[e.code] = false; });
const painter = new Painter(renderer);
const qp = new URLSearchParams(location.search).get('preset'); if (qp) painter.setPreset(qp as any);
(window as any).__m1 = { player, level, painter };
(window as any).__review = (x: number, z: number, yaw: number, pitch: number, lit: boolean) => { player.x = x; player.z = z; player.yaw = yaw; player.pitch = pitch; for (const c of level.ceiling) { c.light.intensity = lit ? c.base : 0; c.mat.emissiveIntensity = lit ? 1.5 : 0; } };
let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  player.update(dt, (x, z, r, out) => collideCircle(x, z, r, level.colliders, level.doors, out));
  painter.render(scene, player.camera, now / 1000, 0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
