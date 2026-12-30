import { binding as key } from '../settings';

/** A phone or a tablet: thumbs instead of keys. */
export const thumbs = () => document.body.classList.contains('touch');
const BUTTON: Record<string, string> = { KeyE: 'Use', KeyC: 'Crouch', KeyF: 'Light', KeyI: 'Pockets', KeyM: 'Map', KeyR: 'Reload', KeyG: 'Bottle', KeyH: 'Bandage', KeyQ: 'Turn', ShiftLeft: 'Push the stick to its edge' };
/** What to press for something, by the name it has on this machine. */
export const binding = (code: string) => (thumbs() && BUTTON[code]) || key(code);
/** Lines written for a keyboard and a mouse, put for thumbs. */
export const forThumbs = (t: string) => !thumbs() ? t : t.replace('Walk with WASD. Look round with the mouse.', 'Your left thumb walks, and your right thumb looks round.').replace('<b>M</b> for the map', '<b>Map</b> for the map').replace('(<b>M</b>)', '(<b>Map</b>)').replace('Hold the right mouse button to aim.', 'Press <b>Aim</b>, then <b>Fire</b>.');
