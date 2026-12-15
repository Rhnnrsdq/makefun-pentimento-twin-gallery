// Keyboard + mouse input and the keyboard magnifier cursor. Translates raw events into
// game actions via the `act` callback so main.js stays the single place that mutates state.
import { W, H, PANEL_W, PANEL_H } from './config.js';
import { buttonAt } from './render.js';
import { locate } from './game.js';

export function createUi() {
  return {
    mouse: { x: W * 0.75, y: H * 0.45, inside: false },
    kbd: { panel: 1, x: PANEL_W / 2, y: PANEL_H / 2, active: false },
    hover: null,
    muted: false,
    buttons: [],
  };
}

/**
 * Wire input on `canvas`. `act(action, payload)` receives:
 * 'button' {id} · 'mark' {panel, x, y} · 'key' {name}.
 * `onGesture()` fires on the first user gesture (to unlock audio).
 */
export function attachInput(canvas, ui, act, onGesture) {
  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  let gestured = false;
  const gesture = () => { if (!gestured) { gestured = true; onGesture(); } else onGesture(); };

  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    ui.mouse.x = p.x; ui.mouse.y = p.y; ui.mouse.inside = true;
    ui.kbd.active = false;
    ui.hover = buttonAt(ui, p.x, p.y);
  });
  canvas.addEventListener('mouseleave', () => { ui.mouse.inside = false; ui.hover = null; });
  canvas.addEventListener('mousedown', (e) => {
    e.preventDefault();
    gesture();
    const p = toCanvas(e);
    ui.mouse.x = p.x; ui.mouse.y = p.y; ui.mouse.inside = true;
    ui.kbd.active = false;
    const id = buttonAt(ui, p.x, p.y);
    if (id) { act('button', { id }); return; }
    const at = locate(p.x, p.y);
    if (at) act('mark', at);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    gesture();
    const k = e.key;
    const step = e.shiftKey ? 40 : 14;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[k]) {
      e.preventDefault();
      const c = ui.kbd;
      if (!c.active) { c.active = true; ui.mouse.inside = false; }
      c.x += moves[k][0]; c.y += moves[k][1];
      // walking off the inner edge hops to the other panel
      if (c.x < 0) { if (c.panel === 1) { c.panel = 0; c.x += PANEL_W; } else c.x = 0; }
      if (c.x > PANEL_W) { if (c.panel === 0) { c.panel = 1; c.x -= PANEL_W; } else c.x = PANEL_W; }
      c.y = Math.max(0, Math.min(PANEL_H, c.y));
      return;
    }
    if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      act('key', { name: 'mark' });
      return;
    }
    const map = { h: 'hint', p: 'pause', m: 'mute', r: 'restart', Escape: 'escape', Tab: 'panel' };
    const name = map[k.length === 1 ? k.toLowerCase() : k];
    if (name) { e.preventDefault(); act('key', { name }); }
  });
}
