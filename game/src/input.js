// Input: keyboard state, edge-triggered presses and the shot charge.
// One place reads the DOM events, every other module asks this one.

const held = new Set();
const pressed = new Set();

const MAP = {
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  Space: 'shoot', KeyC: 'switch', KeyP: 'pause', KeyM: 'mute', KeyR: 'restart', KeyX: 'tackle', Escape: 'pause', KeyF: 'pass', KeyT: 'subs',
  Digit1: 't1', Digit2: 't2', Digit3: 't3',
};

addEventListener('keydown', (e) => {
  const a = MAP[e.code];
  if (!a) return;
  e.preventDefault();
  if (!held.has(a)) pressed.add(a);
  held.add(a);
});
addEventListener('keyup', (e) => {
  const a = MAP[e.code];
  if (!a) return;
  held.delete(a);
});
addEventListener('blur', () => held.clear());

export const input = {
  down: (a) => held.has(a),
  // true once per physical press
  hit: (a) => {
    if (pressed.has(a)) { pressed.delete(a); return true; }
    return false;
  },
  // the tactic keys are read by name, so 1/2/3 stay one line in main
  pressedKey: (a) => input.hit('t' + a),
  clear: () => { held.clear(); pressed.clear(); },
  axis() {
    const x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
    const z = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0);
    return { x, z };
  },
};
