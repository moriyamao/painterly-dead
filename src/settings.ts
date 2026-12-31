import type { Game } from './game';
import type { Painter, PresetName } from './painter';

const actions: Record<string, string> = {
  KeyW: 'Forward', KeyS: 'Back', KeyA: 'Left', KeyD: 'Right', ShiftLeft: 'Sprint', KeyC: 'Crouch',
  Space: 'Attack', KeyE: 'Use', KeyR: 'Reload', Digit1: 'Knife', Digit2: 'Pistol', KeyF: 'Light', Digit3: 'Shotgun',
  KeyV: 'Kick', KeyQ: 'Dodge', KeyG: 'Fire bottle', KeyH: 'Bandage', Digit4: 'Axe', KeyI: 'Inventory', KeyX: 'Look behind',
  Digit5: 'M16', KeyT: 'Grenade', KeyJ: 'Medkit', KeyB: 'Mix medkit', KeyN: 'Ring the bell',
};
const codes = Object.keys(actions);
const validCode = /^(Key[A-OQ-Z]|Digit[0-9]|ShiftLeft|Space|ControlLeft|ControlRight)$/;
const defaults = {
  sens: 100, vol: 70, music: 75, sfx: 100, ambient: 80, voices: 80, density: 100, scale: 100, feedback: 1,
  boil: true, painted: false, mute: false, invertY: false, bob: true, fov: true, highContrast: false,
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, reducedShake: false,
  waveMode: false, difficulty: 'normal' as 'easy' | 'normal' | 'hard' | 'nightmare', keys: codes.slice(),
};
const ranges = {
  sens: [20, 250], vol: [0, 100], music: [0, 100], sfx: [0, 100], ambient: [0, 100], voices: [0, 100],
  density: [25, 100], scale: [60, 100], feedback: [0, 1],
};
const storageKey = 'pd.settings';
function load(): typeof defaults {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return defaults;
    // Migrate the original three-field save.
    const s = Object.keys(raw).length === 3 && 'sens' in raw && 'vol' in raw && 'boil' in raw ? { ...defaults, ...raw } : raw;
    s.voices ??= defaults.voices;   // saved before anybody could be heard
    s.painted ??= defaults.painted;
    // Keys saved before there was a shotgun, or a kick and the rest: each new action gets its own key, or the first one that is free.
    if (Array.isArray(s.keys) && s.keys.length >= 12 && s.keys.length < codes.length) {
      s.keys = s.keys.slice();
      for (const code of codes.slice(s.keys.length)) s.keys.push([code, ...(code.startsWith('Digit') ? '34567890' : 'VQGHXZTBNYUMJKLIO').split('').map(n => (code.startsWith('Digit') ? 'Digit' : 'Key') + n)].find(k => !s.keys.includes(k)));
    }
    for (const [key, def] of Object.entries(defaults)) {
      if (typeof s[key] !== typeof def) return defaults;
    }
    for (const [key, [min, max]] of Object.entries(ranges)) {
      if (!Number.isFinite(s[key]) || s[key] < min || s[key] > max) return defaults;
    }
    if (!['easy','normal','hard','nightmare'].includes(s.difficulty) || !Array.isArray(s.keys) || s.keys.length !== codes.length ||
        new Set(s.keys).size !== codes.length || !s.keys.every((k: unknown) => typeof k === 'string' && validCode.test(k))) return defaults;
    return s;
  } catch { return defaults; }
}
export const settings = load();
function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(settings)); } catch { /* storage disabled */ }
}
export function mapCode(code: string) {
  const i = settings.keys.indexOf(code);
  return i >= 0 ? codes[i] : codes.includes(code) ? '' : code;
}
const keyName = (k: string) => k.replace(/^(Key|Digit)/, '').replace('ShiftLeft', 'Shift');
export const binding = (code: string) => keyName(settings.keys[codes.indexOf(code)] ?? code);

let lastScale = -1;
export function applySettings(g: Game, painter: Painter) {
  const s = settings;
  g.player.sensitivity = s.sens / 100;
  g.audio.setMix(s.vol / 100, s.music / 100, s.sfx / 100, s.ambient / 100, s.voices / 100, s.mute);
  painter.boil = s.boil && !s.reducedMotion;
  painter.highContrast = s.highContrast;
  painter.painted = s.painted;
  if (lastScale !== s.scale) { painter.setScale(s.scale / 100); lastScale = s.scale; }
  painter.setDensity(s.density / 100);
}

const $ = (id: string) => document.getElementById(id)!;
export function bindSettings(game: () => Game, painter: Painter, setPreset: (p: PresetName) => void, syncPerf: () => void) {
  const panel = $('options') as HTMLDialogElement, credits = $('credits') as HTMLDialogElement;
  for (const id of ['titleSettings', 'pauseSettings']) $(id).onclick = () => panel.showModal();
  $('showCredits').onclick = () => credits.showModal();
  const preset = $('setPreset') as HTMLSelectElement;
  preset.onchange = () => {
    setPreset(preset.value as PresetName);
    try { localStorage.setItem('pd.preset', preset.value); } catch { /* storage disabled */ }
  };
  const mode = $('mode') as HTMLSelectElement, difficulty = $('difficulty') as HTMLSelectElement;
  const story = $('storyText').textContent;
  const showMode = () => {
    $('storyText').textContent = settings.waveMode
      ? 'Survive ten waves at Marrow Court. Spend credits at the supply point and choose an upgrade every third wave.'
      : story;
    $('modeNote').textContent = settings.difficulty !== 'nightmare' ? '' : `You find half as much ammo and they hit much harder.${settings.waveMode ? '' : ' The game only saves a few times in each act.'}`;
  };
  mode.value = settings.waveMode ? 'waves' : 'story';
  difficulty.value = settings.difficulty;
  mode.onchange = () => { settings.waveMode = mode.value === 'waves'; showMode(); save(); };
  difficulty.onchange = () => { settings.difficulty = difficulty.value as typeof settings.difficulty; showMode(); save(); };
  showMode();

  const labels = {
    scale: 'Resolution limit', music: 'Music', sfx: 'Effects', ambient: 'Ambience', voices: 'Voices', mute: 'Mute',
    invertY: 'Invert Y', bob: 'Head bob', fov: 'Sprint FOV', feedback: 'Hit feedback',
    reducedMotion: 'Reduced motion', reducedShake: 'Reduced shake', highContrast: 'High contrast outlines',
  };
  for (const [key, name] of Object.entries(labels)) {
    const id = key[0].toUpperCase() + key.slice(1);
    const range = ranges[key as keyof typeof ranges];
    const control = range ? `type="range" min="${range[0]}" max="${range[1]}" step="${key === 'feedback' ? 0.1 : 1}"` : 'type="checkbox"';
    $('settings').insertAdjacentHTML('beforeend', `<label for="set${id}">${name}</label><input id="set${id}" ${control}><span id="val${id}"></span>`);
  }
  for (const key of ['sens','vol','density','boil','painted', ...Object.keys(labels)] as (keyof typeof settings)[]) {
    const id = key[0].toUpperCase() + key.slice(1);
    const el = $('set' + id) as HTMLInputElement;
    const show = () => {
      if (el.type === 'checkbox') el.checked = Boolean(settings[key]);
      else {
        el.value = String(settings[key]);
        $('val' + id).textContent = key === 'sens' ? (settings.sens / 100).toFixed(2) :
          key === 'feedback' ? Math.round(settings.feedback * 100) + '%' : el.value + '%';
      }
    };
    show();
    el.oninput = () => {
      Object.assign(settings, { [key]: el.type === 'checkbox' ? el.checked : el.valueAsNumber });
      show(); applySettings(game(), painter); syncPerf(); save();
    };
  }
  const plain = $('setPlain') as HTMLInputElement;
  plain.onchange = () => { painter.plain = plain.checked; };
  applySettings(game(), painter);
  syncPerf();

  let editing = -1;
  const buttons = codes.map((code, i) => {
    const button = document.createElement('button');
    button.onclick = () => { editing = i; refresh(); };
    $('bindings').append(button);
    return button;
  });
  const refresh = () => {
    buttons.forEach((b,i) => b.textContent = actions[codes[i]] + ' · ' + (i === editing ? 'Press key…' : binding(codes[i])));
    document.querySelectorAll<HTMLElement>('.keys.deskOnly.controls').forEach(line => {
      line.textContent = codes.slice(0,4).map(binding).join('') + ' move · Mouse look · ' + binding('ShiftLeft') +
        ' sprint · ' + binding('KeyC') + ' crouch · hold ' + binding('KeyX') + ' look behind · Click / ' + binding('Space') + ' attack · ' + binding('KeyR') + ' reload · ' +
        binding('Digit1') + '/' + binding('Digit2') + '/' + binding('Digit3') + '/' + binding('Digit4') + ' weapons · ' + binding('KeyV') + ' kick · ' + binding('KeyQ') + ' dodge · ' +
        binding('KeyG') + ' fire bottle · ' + binding('KeyH') + ' bandage · ' + binding('KeyE') + ' use (hold to barricade) · ' + binding('KeyF') + ' light · ' + binding('KeyI') + ' inventory · Esc pause';
    });
    $('lockHint').textContent = 'Click to capture the mouse, or drag to look. ' + binding('Space') + ' attacks.';
  };
  $('resetKeys').onclick = () => { settings.keys = codes.slice(); editing = -1; refresh(); save(); };
  panel.onclose = () => { editing = -1; refresh(); };
  refresh();
  window.addEventListener('keydown', e => {
    if (!panel.open && !credits.open) return;
    e.stopImmediatePropagation();
    if (editing < 0) return;
    e.preventDefault();
    if (e.code !== 'Escape') {
      if (!validCode.test(e.code)) { buttons[editing].textContent = 'Reserved · try another'; return; }
      const other = settings.keys.indexOf(e.code);
      if (other >= 0) settings.keys[other] = settings.keys[editing];
      settings.keys[editing] = e.code;
      save();
    }
    editing = -1; refresh();
  }, true);
}
