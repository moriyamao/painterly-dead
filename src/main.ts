import { HORROR } from './zombies';
import type { Fright } from './dread';
import { upgrades } from './progression';
import { settings, mapCode, bindSettings, applySettings } from './settings';
import { pollPad } from './pad';
import * as THREE from 'three';
import { Game } from './game';
import type { WeaponId } from './player';
import type { ZType } from './zombies';
import { loadSave, storeSave, clearSave, type Save } from './story';
import { keepPart, partSave, PARTS, reached } from './replay';
import { Painter, PRESETS, PRESET_ORDER, MIN_STROKES, OUT_W, OUT_H, adaptStep, strokeTotal, recommendPreset, type PresetName } from './painter';
import { UI } from './ui';

const params = new URLSearchParams(location.search);
const testMode = params.has('test');      // tests drive the simulation with __game.advance()
const reviewMode = params.has('review');  // screenshot helper: no UI, no simulation

const canvas = document.getElementById('c') as HTMLCanvasElement;
if (!canvas.getContext('webgl2', { antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' })) {
  document.getElementById('storyText')!.textContent = 'This game needs WebGL 2. Enable graphics acceleration and reload.';
  (document.getElementById('startBtn') as HTMLButtonElement).disabled = true;
  throw new Error('WebGL 2 unavailable');
}
// Base resolution. Painter applies the tier and adaptive pixel ratio.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(OUT_W, OUT_H, false);
// one static shadow map for the moon: drawn on the first frame, never again
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

const scenes = !testMode || params.has('scenes');
/** Most tests begin at Marrow Court, as the story once did. */
const campaign = !testMode || params.has('city');
let game = new Game(settings.waveMode, settings.difficulty);
game.cinema.enabled = scenes; game.campaign = campaign;
const painter = new Painter(renderer);
const ui = new UI();
const $ = (id: string) => document.getElementById(id)!;

// ---- paint quality preset ---------------------------------------------------------
function storedPreset(): PresetName | null {
  try { const v = localStorage.getItem('pd.preset'); return v && Object.hasOwn(PRESETS, v) ? (v as PresetName) : null; } catch { return null; }
}
function gpuName(): string {
  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'unknown';
}
const gpu = gpuName();
// First load: Medium, or Low on software rasterisers. The F3 benchmark refines this.
const firstLoad: PresetName = /swiftshader|llvmpipe|software/i.test(gpu) ? 'low' : 'medium';
const qp = params.get('preset');

// ---- window.__perf -------------------------------------------------------------------
const perf = {
  fps: 0, strokeCount: 0, preset: 'medium' as PresetName, quality: 1, gBuffer: [480, 270] as [number, number], gpu,
  benchmark: null as null | { running: boolean; results: Partial<Record<PresetName, number>>; recommended: PresetName | null },
  // pure helpers, exposed so tests can check the adaptation logic without trusting headless fps
  adaptStep, strokeTotal, recommendPreset, presets: PRESETS, minStrokes: MIN_STROKES,
  setPreset: (p: PresetName) => setPreset(p),
  setAdaptive: (on: boolean) => { painter.adaptive = on; },
  feedFps: (f: number) => { painter.adapt(f); syncPerf(); return { q: painter.q, gLevel: painter.gLevel, strokeCount: painter.strokeCount, gBuffer: painter.gBufferSize }; },
  runBenchmark: (secondsPerPreset = 5) => runBenchmark(secondsPerPreset),
  frameDiff: () => frameDiff(),
  /** Are the textures of the Painted look still being painted? */
  get painting() { return painter.painting; },
  /** What one frame costs: draw calls, triangles, and milliseconds on the graphics chip. */
  info: () => ({ ...painter.timings, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }), get scene() { return game.scene; },
  /** How much more light the scope lets in just now. */
  gain: () => game.cover.gain,
  draw: () => { const p = game.player; game.syncBodies(); painter.render(game.scene, p.camera, performance.now() / 1000, p.dead ? 1 : p.damageFlash, game.cover.gain); ui.update(game, painter, perf.fps); },
};
function syncPerf() { perf.strokeCount = painter.strokeCount; perf.preset = painter.preset; perf.quality = painter.q; perf.gBuffer = painter.gBufferSize; }
function setPreset(p: PresetName) {
  painter.setPreset(p);
  ($('setPreset') as HTMLSelectElement).value = p;
  syncPerf();
}
(window as any).__perf = perf;
setPreset(qp && Object.hasOwn(PRESETS, qp) ? (qp as PresetName) : testMode ? 'low' : storedPreset() ?? firstLoad);
if (testMode || reviewMode) painter.adaptive = false;

// ---- debug API ------------------------------------------------------------------------
(window as any).__game = {
  getState: () => game.getState(), objectiveText: () => game.objectiveText(),
  teleportPlayer: (x: number, y: number, z: number) => game.teleportPlayer(x, y, z),
  spawnZombie: (type: ZType, x: number, z: number) => {
    const zb = game.spawnZombie(type, x, z);
    zb.yaw = Math.atan2(game.player.x - x, game.player.z - z); // spawned facing the player
    return zb.id;
  },
  setGodMode: (on: boolean) => game.setGodMode(on),
  giveItem: (name: string) => game.giveItem(name),
  /** Something that was said or done before. */
  recall: (...flags: string[]) => { for (const f of flags) game.said.add(f); },
  /** What is left of whoever is the boss just now, as a part of the whole. */
  weaken: (k: number) => { const z = game.boss; if (z) z.hp = Math.min(z.hp, z.maxHp * k); },
  /** Is there room to stand here? */
  open: (x: number, z: number) => !game.level.nav.isBlocked(x, z),
  tend: (a: string, b: string) => game.tendTo(game.people.find((k) => k.id === a), game.people.find((k) => k.id === b)),
  completeObjectiveStep: () => game.completeObjectiveStep(),
  killAllZombies: () => game.killAllZombies(),
  /** Is the ferry's rope round its post? */
  tied: () => game.chores.tied,
  // extras used by the scripted tests
  scene: (name: string) => game.cinema.play(name),
  /** Who is in the scene that is on, and how far each is from the bodywork of the car in it. */
  cast: () => {
    const car = game.scene.getObjectByName('cut-car');
    return game.cinema.stage.actors.map((a) => {
      const q = car?.worldToLocal(new THREE.Vector3(a.x, 0, a.z));
      return { id: 'type' in a.who ? undefined : a.who.id, type: 'type' in a.who ? a.who.type : 'person', act: a.act, rise: a.rise, car: q ? Math.hypot(Math.max(0, Math.abs(q.x) - 2.1), Math.max(0, Math.abs(q.z) - 0.9)) : null };
    });
  },
  /** How somebody is held just now: a person by name, a zombie by number. */
  acting: (who: string | number) => typeof who === 'number' ? game.zombies.find((z) => z.id === who)?.stance : game.people.find((k) => k.id === who)?.acting,
  skipScene: () => game.cinema.skip(),
  /** On the balcony: raise or lower the scope as the button does, and end it as if Dizon had got there. */
  aim: (down: boolean) => game.cover.aim(down), coverEnd: () => { game.cover.complete(); },
  /** Get on the bus and really ride it. `rideBreak` gets the better of the thing on the roof once, as one good hit would. */
  ride: () => game.ride.start(),
  rideBreak: () => game.ride.beat(),
  start: () => game.start(),
  /** From the helicopter, without the opening. */
  city: () => game.city.begin(),
  /** Put the camera somewhere for one picture. */
  eye: (x: number, y: number, z: number, tx: number, ty: number, tz: number) => { const c = game.player.camera; c.position.set(x, y, z); c.rotation.set(0, 0, 0); c.lookAt(tx, ty, tz); game.player.lowerHands(); },
  collapse: (name: string) => game.city.bringDown(name),
  advance: (s: number) => game.advance(s),
  lookAt: (x: number, z: number, y?: number) => game.lookAt(x, z, y),
  attack: () => game.attack(),
  switchWeapon: (w: WeaponId) => game.switchWeapon(w),
  cycleWeapon: () => game.cycleWeapon(),
  reload: () => game.reload(),
  kick: () => game.moves.kick(),
  dodge: () => game.moves.dodge(),
  throwBottle: () => game.moves.throwBottle(),
  grenade: () => game.moves.grenade(),
  craftKit: () => game.moves.craftKit(),
  useKit: () => game.moves.useKit(),
  ring: () => game.moves.ring(),
  bandage: () => game.moves.bandage(),
  interact: () => game.tap(),
  /** Hear the person out, then give reply `i`. */
  choose: (i: number) => { while (game.talk && !game.talk.asking) game.interactPress(); game.interactRelease(); return game.choose(i); },
  holdInteract: (s: number) => game.holdInteract(s),
  botWalkTo: (x: number, z: number) => game.botWalkTo(x, z),
  botBusy: () => !!game.player.auto,
  /** What stands in the way just now: hit boxes, and doors that are locked. */
  walls: () => ({ boxes: game.level.colliders, doors: game.level.doors.filter((d) => d.locked).map((d) => d.box) }),
  barricadeDoor: (name: string) => { const d = game.level.doors.find((k) => k.name === name); return d ? game.barricade(d) : false; },
  setDoor: (name: string, open: boolean) => { const d = game.level.doors.find((k) => k.name === name); return d ? game.setDoor(d, open) : false; },
  damagePlayer: (n: number) => game.damagePlayer(n),
  /** Look over the shoulder, or ahead again. */
  lookBehind: (on: boolean) => { game.player.wantBack = on; },
  /** Turn the night's own events on, and have one now. */
  haunted: (on: boolean) => { HORROR.dread = on ? 1 : 0; },
  fright: (kind?: Fright) => game.dread.fright(kind),
  dread: () => { const d = game.dread; return { last: d.last, count: { ...d.count }, light: d.light, back: game.player.back }; },
};

// ---- UI wiring -------------------------------------------------------------------------
let benchRunning = false;
let benchFrames = 0;
game.onPhase = (p) => {
  if (p !== 'playing') {
    dragging = false;
    game.player.keys = {}; game.wantFire = false; game.interactRelease();
    game.player.stick.x = game.player.stick.y = 0; game.player.wantBack = false;
  }
  if (p === 'dead') keepClock(game);
  if (p === 'won' && !game.waveMode) clearSave();
  ui.showPhase(p, game); if (p === 'title') showParts();
  if (p !== 'playing' && document.pointerLockElement === canvas) document.exitPointerLock();
};
const keep = (s: Save, first?: boolean) => { storeSave(s); if (first) keepPart(s); };
game.onCheckpoint = keep;
/** Replies are clicked with a free pointer, so the mouse is let go for the length of a talk. */
function talkOpened(open: boolean) {
  resetStick(); lookId = -1; dragging = false;
  if (!open) { if (hadPointer) lock(); return; }
  hadPointer = document.pointerLockElement === canvas;
  if (hadPointer) { hadLock = false; document.exitPointerLock(); }
}
let hadPointer = false;
game.onTalk = talkOpened;
ui.showPhase(game.phase, game);
if (reviewMode) { for (const id of ['title', 'hud', 'fps']) $(id).classList.add('hidden'); }

function lock() {
  if (testMode || lost || game.talk) return;
  try { const r: any = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch { /* headless */ }
}
// Drop Three.js disposal listeners while their original GL context still owns the resources.
function releaseScene(scene: THREE.Scene) {
  const resources = new Set<{ dispose(): void }>();
  scene.traverse(o => {
    if (o instanceof THREE.DirectionalLight) resources.add(o.shadow);
    if (o instanceof THREE.InstancedMesh) resources.add(o);
    if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line) {
      resources.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        resources.add(m);
        if (m.map) resources.add(m.map);
        if (m.emissiveMap) resources.add(m.emissiveMap);
      }
    }
  });
  for (const resource of resources) resource.dispose();
}
/** The same start without the opening. */
function restart() { if (campaign) { if (game.waveMode) game.player.equip(); else game.city.begin(); } }
/** Time after a checkpoint still counts when the player dies, quits or goes back to it. */
function keepClock(g: Game) {
  if (!g.checkpoint) return;
  g.checkpoint.time = g.time;
  if (g.checkpoint.step !== 'drop') storeSave(g.checkpoint);   // still at the landing: keep the older save
}
function resetRun(play: boolean, save: Save | null = null) {
  const old = game;
  if (old.phase === 'paused') keepClock(old);
  const onPhase = old.onPhase;
  old.audio.dispose();
  old.batch.dispose();
  releaseScene(old.scene);
  game = save ? new Game(false, save.mode) : new Game(settings.waveMode, settings.difficulty);
  game.onPhase = onPhase; game.cinema.enabled = scenes; game.campaign = campaign;
  game.onCheckpoint = keep;
  game.onTalk = talkOpened;
  applySettings(game, painter);
  if (play) { game.start(); if (save) game.restore(save); lock(); }
  else game.setPhase('title');
}
function startRun() {
  if (game.waveMode !== settings.waveMode || game.mode !== settings.difficulty) resetRun(true);
  else { game.start(); lock(); }
  begin();
}
/** Everybody is the soldier now. The story begins in the helicopter; ten waves begin at Marrow Court with the same gear. */
function begin() {
  if (campaign) { if (game.waveMode) game.player.equip(); else game.city.begin(); }
  game.cinema.play('opening');
}
$('startBtn').addEventListener('click', startRun);
// ---- Ines's night at the hospital: a small game of its own that borrows the painter while it runs.
let guest: import('./ines/chapter').Chapter | null = null, opening = false;
async function openInes(fresh: boolean, at?: string) {
  if (opening) return; opening = true;
  try {
    const m = await import('./ines/chapter'); closeInes(); if (fresh) try { localStorage.removeItem('pd.ines'); } catch { /* storage refused */ }
    for (const id of ['title', 'hud', 'lockHint']) $(id).classList.add('hidden'); accumulator = 0;
    guest = new m.Chapter(canvas, $('frame'), painter, leaveInes, testMode); if (testMode) (window as any).__ines = guest;
    guest.begin(at ? m.sample(at) : m.loadInes());
  } catch (e) { console.error(e); leaveInes(); } finally { opening = false; }
}
function closeInes() { if (!guest) return; guest.dispose(); releaseScene(guest.scene); guest = null; }
function leaveInes() { closeInes(); ui.showPhase(game.phase, game); showInes(); }
/** Going on is only offered when there is something to go on with. */
function showInes() { let kept = false; try { kept = !!localStorage.getItem('pd.ines'); } catch { /* storage refused */ } $('inesOn').classList.toggle('hidden', !kept); }
$('inesBtn').onclick = () => void openInes(true); $('inesOn').onclick = () => void openInes(false); showInes();
if (params.has('ines')) void openInes(!params.get('ines'), params.get('ines') || undefined);
$('resumeBtn').addEventListener('click', () => { game.resume(); lock(); });
$('talk').addEventListener('click', (e) => {
  const reply = (e.target as HTMLElement).closest('button');
  if (reply) game.choose(Number(reply.value));
  else if (!game.talk?.asking) { game.interactPress(); game.interactRelease(); }
});
$('bag').addEventListener('click', (e) => { if (!game.bag) return; if ((e.target as HTMLElement).closest('.mix')) game.moves.craftKit(); else game.toggleBag(); });
$('cineSkip').addEventListener('click', () => game.cinema.skip());
$('quitBtn').onclick = () => resetRun(false);
for (const id of ['restartBtn', 'retryBtn']) $(id).onclick = () => { resetRun(true); restart(); };
$('againBtn').onclick = () => { resetRun(true); begin(); };
$('continueBtn').onclick = () => resetRun(true, loadSave());
/** Any part of the story that has been reached can be begun again from the title. */
function showParts() {
  const list = $('part') as HTMLSelectElement, parts = reached(); $('parts').classList.toggle('hidden', !parts.length);
  list.replaceChildren(...parts.map((id) => new Option(PARTS[id], id))); list.selectedIndex = parts.length - 1;
}
$('partBtn').onclick = () => { const s = partSave(($('part') as HTMLSelectElement).value, settings.difficulty); if (s) { resetRun(true, s); game.messageT = 0; } };
showParts();
for (const id of ['pauseCheckpoint', 'deathCheckpoint']) $(id).onclick = () => resetRun(true, game.checkpoint);

const pick = document.createElement('dialog');
pick.innerHTML = '<h2>Choose an upgrade</h2>';
document.body.append(pick);
pick.oncancel = e => e.preventDefault();
for (let i = 0; i < 3; i++) {
  const b = document.createElement('button');
  b.onclick = () => { game.chooseUpgrade(i); pick.close(); game.resume(); lock(); };
  pick.append(b);
}
function showPick() {
  game.pause();
  for (let i = 0; i < 3; i++) pick.children[i+1].textContent = upgrades[game.choices[i]].label;
  pick.showModal();
}
canvas.addEventListener('click', () => { if (game.phase === 'playing' && document.pointerLockElement !== canvas) lock(); });
let hadLock = false;
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) hadLock = true;
  else if (hadLock) { hadLock = false; if (!benchRunning) game.pause(); }
});
// Mouse look works with the pointer captured; if capture is unavailable (embedded previews), dragging on the game looks around instead.
document.addEventListener('mousemove', (e) => {
  if (game.phase !== 'playing') return;
  if (document.pointerLockElement === canvas || (dragging && e.buttons !== 0)) game.player.look(e.movementX, e.movementY);
});
let dragging = false;
canvas.addEventListener('mousedown', (e) => {
  if (game.phase !== 'playing') return;
  dragging = true;
  if (e.button === 0) game.wantFire = true; else if (e.button === 2) game.cover.aim(true);
});
addEventListener('mouseup', (e) => { dragging = false; if (e.button === 2) game.cover.aim(false); });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  const code = mapCode(e.code);
  if (code === 'Backquote') { e.preventDefault(); if (!e.repeat) { overlay.classList.toggle('hidden'); stats(); } return; }
  if (lost) return;
  if (game.phase !== 'playing' && e.target instanceof HTMLElement && e.target.matches('button, select, input') && (code === 'Space' || code === 'Enter')) return;
  if (code === 'F2') { e.preventDefault(); painter.plain = !painter.plain; ($('setPlain') as HTMLInputElement).checked = painter.plain; return; }
  if (code === 'F3') { e.preventDefault(); void runBenchmark(5); return; }
  if (game.phase === 'playing' && (code === 'Tab' || code === 'Space' || code.startsWith('Arrow'))) e.preventDefault();
  if (e.repeat) return;
  if (code === 'KeyP' || code === 'Escape') { if (game.phase === 'playing') game.pause(); else if (game.phase === 'paused') { game.resume(); lock(); } return; }
  if (game.phase !== 'playing') {
    if (code === 'Enter' && game.phase === 'title') startRun();
    else if (code === 'Enter' && (game.phase === 'dead' || game.phase === 'won')) { const from = game.phase === 'dead' ? game.checkpoint : null; resetRun(true, from); if (!from) restart(); }
    return;
  }
  if (game.cinema.on) { if (code === 'Space' || code === 'Enter' || code === 'KeyE') game.cinema.skip(); return; }
  if (code === 'KeyI') { game.toggleBag(); return; }
  if (game.bag) { if (code === 'KeyE') game.interactPress(); else if (code === 'KeyB') game.moves.craftKit(); return; }
  if (game.talk) {
    e.preventDefault();
    if (/^(Digit|Numpad)[1-4]$/.test(e.code)) game.choose(Number(e.code.slice(-1)) - 1);
    else if (code === 'ArrowUp' || code === 'KeyW') game.talk.move(-1);
    else if (code === 'ArrowDown' || code === 'KeyS') game.talk.move(1);
    else if (code === 'KeyE') game.interactPress();
    else if (code === 'Enter' || code === 'Space') { game.interactPress(); game.interactRelease(); }
    return;
  }
  game.player.keys[code] = true;
  if (code === 'KeyE') game.interactPress();
  else if (code === 'Space') game.wantFire = true;
  else if (code === 'KeyR') game.reload();
  else if (code === 'Digit1') game.switchWeapon(game.player.soldier ? 'knife' : 'pipe');
  else if (code === 'Digit2') game.switchWeapon('pistol');
  else if (code === 'Digit3') game.switchWeapon('shotgun');
  else if (code === 'Digit4') game.switchWeapon('axe');
  else if (code === 'Digit5') game.switchWeapon('m16');
  else if (code === 'KeyT') game.moves.grenade();
  else if (code === 'KeyJ') game.moves.useKit();
  else if (code === 'KeyB') game.moves.craftKit();
  else if (code === 'KeyN') game.moves.ring();
  else if (code === 'KeyV') game.moves.kick();
  else if (code === 'KeyQ') game.moves.dodge();
  else if (code === 'KeyG') game.moves.throwBottle();
  else if (code === 'KeyH') game.moves.bandage();
  else if (code === 'KeyF') game.player.flashlightOn = !game.player.flashlightOn;
});
addEventListener('keyup', (e) => {
  const code = mapCode(e.code);
  game.player.keys[code] = false;
  if (code === 'KeyE') game.interactRelease();
});
addEventListener('blur', () => game.pause());
document.addEventListener('visibilitychange', () => { if (document.hidden) game.pause(); });

bindSettings(() => game, painter, setPreset, syncPerf);

// ---- touch controls: left thumb moves, right thumb looks, buttons for the rest ------------
const touchEl = $('touch'), stickBase = $('stickBase'), stickKnob = $('stickKnob');
function enableTouch() {
  if (document.body.classList.contains('touch')) return;
  document.body.classList.add('touch');
  ui.showPhase(game.phase, game);
}
if (!testMode && matchMedia('(pointer: coarse)').matches) enableTouch();
addEventListener('touchstart', () => { if (!testMode) enableTouch(); }, { passive: true });
let stickId = -1, sx = 0, sy = 0, lookId = -1, lx = 0, ly = 0;
function resetStick() { stickId = -1; game.player.stick.x = 0; game.player.stick.y = 0; stickBase.classList.add('hidden'); }
touchEl.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if ((e.target as HTMLElement).classList.contains('tb')) return;
  const r = touchEl.getBoundingClientRect();
  if ((e.clientX - r.left) / r.width < 0.45 && stickId < 0 && !game.cover.on) {
    stickId = e.pointerId; sx = e.clientX; sy = e.clientY;
    stickBase.style.left = e.clientX - r.left + 'px'; stickBase.style.top = e.clientY - r.top + 'px';
    stickKnob.style.transform = '';
    stickBase.classList.remove('hidden');
  } else if (lookId < 0) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; }
});
touchEl.addEventListener('pointermove', (e) => {
  if (e.pointerId === stickId) {
    const R = stickBase.offsetWidth / 2 || 60;
    let dx = (e.clientX - sx) / R, dy = (e.clientY - sy) / R;
    const m = Math.hypot(dx, dy);
    if (m > 1) { dx /= m; dy /= m; }
    game.player.stick.x = dx; game.player.stick.y = -dy;
    stickKnob.style.transform = `translate(${dx * R}px, ${dy * R}px)`;
  } else if (e.pointerId === lookId && game.phase === 'playing') {
    game.player.look((e.clientX - lx) * 2.2, (e.clientY - ly) * 2.2);
    lx = e.clientX; ly = e.clientY;
  }
});
const endTouch = (e: PointerEvent) => { if (e.pointerId === stickId) resetStick(); if (e.pointerId === lookId) lookId = -1; };
touchEl.addEventListener('pointerup', endTouch);
touchEl.addEventListener('pointercancel', endTouch);
const tbtn = (id: string, down: () => void, up?: () => void) => {
  const b = $(id);
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (game.phase === 'playing') down(); });
  if (up) { b.addEventListener('pointerup', () => up()); b.addEventListener('pointercancel', () => up()); }
};
tbtn('tFire', () => { game.wantFire = true; });
tbtn('tUse', () => game.interactPress(), () => game.interactRelease());
tbtn('tReload', () => { game.reload(); });
tbtn('tSwap', () => game.cycleWeapon());
tbtn('tKick', () => { game.moves.kick(); });
tbtn('tDodge', () => { game.moves.dodge(); });
tbtn('tBottle', () => { game.moves.throwBottle(); });
tbtn('tBandage', () => { game.moves.bandage(); });
tbtn('tGrenade', () => { game.moves.grenade(); });
tbtn('tKit', () => { game.moves.useKit(); });
tbtn('tRing', () => { game.moves.ring(); });
tbtn('tLight', () => { game.player.flashlightOn = !game.player.flashlightOn; $('tLight').classList.toggle('on', game.player.flashlightOn); });
tbtn('tBehind', () => { game.player.wantBack = true; }, () => { game.player.wantBack = false; });
tbtn('tBag', () => { resetStick(); lookId = -1; game.toggleBag(); });
tbtn('tPause', () => { resetStick(); lookId = -1; game.pause(); });

// ---- F3 benchmark ------------------------------------------------------------------------
const nextFrame = () => new Promise<number>((r) => requestAnimationFrame(r));
async function runBenchmark(secondsPerPreset: number) {
  if (benchRunning) return perf.benchmark;
  benchRunning = true;
  const wasAdaptive = painter.adaptive, wasPlain = painter.plain;
  painter.adaptive = false; painter.plain = false;
  const results: Partial<Record<PresetName, number>> = {};
  perf.benchmark = { running: true, results, recommended: null };
  for (const p of PRESET_ORDER) {
    setPreset(p);
    ui.bench(`Benchmark: ${PRESETS[p].label} (${Math.round(painter.strokeCount / 1000)}k strokes)...`);
    const warm = performance.now() + Math.min(500, secondsPerPreset * 100);
    while (performance.now() < warm) await nextFrame();
    const t0 = performance.now();
    benchFrames = 0;
    let t = t0;
    while (t - t0 < secondsPerPreset * 1000) t = await nextFrame();
    results[p] = Math.round((benchFrames / ((t - t0) / 1000)) * 10) / 10;
    console.log(`[benchmark] ${p}: ${results[p]} fps (${painter.strokeCount} strokes, G-buffer ${painter.gBufferSize.join('x')})`);
  }
  const rec = recommendPreset(results);
  perf.benchmark = { running: false, results, recommended: rec };
  console.log(`[benchmark] recommended preset: ${rec}`, JSON.stringify(results));
  setPreset(rec);
  try { localStorage.setItem('pd.preset', rec); } catch { /* ignore */ }
  painter.adaptive = wasAdaptive; painter.plain = wasPlain;
  ui.bench(`Benchmark done. Recommended: ${PRESETS[rec].label}  (` + PRESET_ORDER.map((p) => `${PRESETS[p].label} ${results[p]}`).join(', ') + ' fps)');
  setTimeout(() => ui.bench(''), 6000);
  benchRunning = false;
  return perf.benchmark;
}

// ---- flicker probe (used by the self-review + tests) ---------------------------------------
function grab(time: number, into: Uint8Array) {
  game.syncBodies(); painter.render(game.scene, game.player.camera, time, 0);
  const gl = renderer.getContext();
  gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, into);
}
function meanDiff(a: Uint8Array, b: Uint8Array) {
  let s = 0;
  for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
  return s / ((a.length / 4) * 3);
}
/** Mean per-channel difference (0-255) between frames: within one boil step, and across a boil step. */
function frameDiff() {
  const bytes = canvas.width * canvas.height * 4;
  const px = [new Uint8Array(bytes), new Uint8Array(bytes)];
  grab(10.0, px[0]); grab(10.0 + 1 / 120, px[1]);
  const sameStep = meanDiff(px[0], px[1]);
  grab(10.0 + 1 / 12, px[1]);
  const boilStep = meanDiff(px[0], px[1]);
  let mean = 0;
  for (let i = 0; i < px[0].length; i += 4) mean += px[0][i] + px[0][i + 1] + px[0][i + 2];
  return { sameStep, boilStep, meanLevel: mean / ((px[0].length / 4) * 3) };
}

// ---- main loop ---------------------------------------------------------------------------------
let accumulator = 0, lost = false;
const overlay = $('fps');
overlay.classList.add('hidden');
function stats() {
  if (overlay.classList.contains('hidden')) return;
  const heap = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
  let count = 0;
  for (const z of game.zombies) if (z.state !== 'dead') count++;
  const info = renderer.info;
  overlay.textContent = [
    fps.toFixed(1)+' fps   '+(1000/fps).toFixed(2)+' ms   '+painter.preset+' '+Math.round(painter.scale*100)+'%',
    info.render.calls+' calls   '+info.render.triangles+' triangles',
    info.memory.textures+' textures   '+count+' enemies',
    'JS heap '+(heap ? (heap.usedJSHeapSize/1048576).toFixed(1)+' MiB' : 'unavailable')
  ].join('\n');
}
canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault(); lost = true; game.pause(); releaseScene(game.scene); ui.bench('Graphics interrupted. Waiting for recovery…');
});
canvas.addEventListener('webglcontextrestored', () => {
  lost = false; renderer.shadowMap.needsUpdate = true; setPreset(painter.preset); ui.bench('');
});
let last = performance.now(), fpsT = last, fpsN = 0, fps = 60;
const titleYaw = game.player.yaw;
let lastDraw = 0;
let hintOn = false;
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  fpsN++; benchFrames++;
  if (now - fpsT >= 1000) {
    fps = (fpsN * 1000) / (now - fpsT);
    fpsN = 0; fpsT = now;
    perf.fps = fps; stats();
    if (!benchRunning && !document.hidden && (guest || game.phase === 'playing' || game.phase === 'title')) painter.adapt(fps);
    syncPerf();
  }
  if (lost) return;
  if (guest) {
    if (guest.leaving) { void openInes(false); return; }
    if (testMode) return;
    accumulator += dt; while (accumulator >= 1 / 60) { guest.update(1 / 60); accumulator -= 1 / 60; if (!guest) return; }
    if (!guest.leaving) guest.draw(now); return;
  }
  const player = game.player;
  player.invertY = settings.invertY;
  player.bobEnabled = settings.bob && !settings.reducedMotion;
  player.kickEnabled = settings.fov && !settings.reducedMotion;
  player.tiltEnabled = !settings.reducedMotion;
  player.shakeScale = settings.reducedMotion ? 0 : settings.feedback * (settings.reducedShake ? 0.2 : 1);
  if (!testMode && !reviewMode) {
    pollPad(game, dt);
    accumulator += dt;
    while (accumulator >= 1 / 60) {
      game.update(1 / 60);
      accumulator -= 1 / 60;
    }
  }
  if (game.upgradePending && !pick.open) showPick();

  const p = game.player;
  if (game.phase === 'title' && !reviewMode && !testMode) game.vfx.update(dt, game.player.x, game.player.z, false);
  if (game.phase === 'title' && !reviewMode && !settings.reducedMotion) { p.yaw = titleYaw + Math.sin(now * 0.0002) * 0.22; p.pitch = 0.2 + Math.sin(now * 0.00013) * 0.05; p.syncCamera(0); }
  // software GL in headless tests is slow: after the first frame, tests draw on demand with __perf.draw()
  if (testMode) { if (lastDraw) return; lastDraw = now; }
  const dmg = p.dead ? 1 : Math.max(p.damageFlash, p.health < 30 ? (1 - p.health / 30) * 0.35 : 0);
  game.syncBodies(); painter.render(game.scene, p.camera, now / 1000, dmg * settings.feedback, game.cover.gain);
  if (!reviewMode) ui.update(game, painter, fps);
  const needHint = game.phase === 'playing' && document.pointerLockElement !== canvas && !testMode && !game.talk && !document.body.classList.contains('touch');
  if (needHint !== hintOn) { hintOn = needHint; $('lockHint').classList.toggle('hidden', !needHint); }
}
requestAnimationFrame(frame);

// One short title-screen sample. A manual choice or starting play cancels it.
if (!testMode && !reviewMode && !qp && !storedPreset()) {
  let warm = 8, samples = 0, start = 0;
  function detect(now: number) {
    if (game.phase !== 'title' || benchRunning || storedPreset()) return;
    if (warm-- > 0 || document.hidden) start = now;
    else if (++samples >= 45 || now - start >= 1250) {
      const rate = samples * 1000 / (now - start);
      const tier = rate >= 70 ? 'high' : rate >= 55 ? 'medium' : 'low';
      setPreset(tier);
      try { localStorage.setItem('pd.preset', tier); } catch { /* private browsing */ }
      return;
    }
    requestAnimationFrame(detect);
  }
  requestAnimationFrame(detect);
}

if (reviewMode) {
  (window as any).__review = (x: number, z: number, yaw: number, pitch: number, lit: boolean) => {
    const p = game.player;
    p.x = x; p.z = z; p.yaw = yaw; p.pitch = pitch; p.syncCamera(0);
    for (const c of game.level.ceiling) { c.light.intensity = lit ? c.base : 0; c.mat.emissiveIntensity = lit ? 1.6 : 0; }
  };
  (window as any).__reviewDiff = frameDiff;
}
