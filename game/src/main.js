// Boot, main loop and wiring between input, game state, effects, audio and rendering.
import { W, H, CAMPAIGN } from './config.js';
import { seedFromSearch, queryParam } from './random.js';
import {
  createGame, startScene, markAt, useHint, tick, togglePause, restartScene,
  nextScene, toSelect, toTitle, locate, isUnlocked,
} from './game.js';
import { render, createFx, fxFromEvent, updateFx } from './render.js';
import { createUi, attachInput } from './input.js';
import { initAudio, sfx, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');

const search = location.search;
const seed = seedFromSearch(search, Date.now() % 1000000007);
const g = createGame(seed);
const fx = createFx();
const ui = createUi();
if (queryParam(search, 'unlock') === 'all') g.progress.unlocked = CAMPAIGN.length;

let now = 0;
let frozen = null;
const shot = queryParam(search, 'shot');
if (shot) {
  frozen = stageShot(shot, g, fx, ui);
  window.__shotReady = frozen !== null;
}

const inScene = () => ['play', 'paused', 'complete', 'timeout'].includes(g.mode);
const firstOpenScene = () => {
  const i = g.progress.stars.findIndex((s) => s === 0);
  return i < 0 ? 0 : Math.min(i, g.progress.unlocked - 1);
};

function handleButton(id) {
  sfx.click();
  if (id.startsWith('card')) {
    const i = Number(id.slice(4));
    if (isUnlocked(g, i)) startScene(g, i);
    return;
  }
  switch (id) {
    case 'start': startScene(g, firstOpenScene()); break;
    case 'select': case 'scenes': toSelect(g); break;
    case 'title': toTitle(g); break;
    case 'hint': useHint(g); break;
    case 'pause': case 'resume': togglePause(g); break;
    case 'restart': case 'replay': case 'retry': if (inScene()) restartScene(g); break;
    case 'mute': ui.muted = toggleMute(); break;
    case 'next': nextScene(g); break;
    case 'again': startScene(g, 0); break;
    default: break;
  }
}

function markHere(panel, x, y) {
  if (g.mode === 'play') markAt(g, panel, x, y);
}

function handleKey(name) {
  switch (name) {
    case 'mark':
      if (g.mode === 'title') { sfx.click(); startScene(g, firstOpenScene()); }
      else if (g.mode === 'complete') { sfx.click(); nextScene(g); }
      else if (g.mode === 'timeout') { sfx.click(); restartScene(g); }
      else if (g.mode === 'paused') togglePause(g);
      else if (g.mode === 'play') {
        if (ui.kbd.active) markHere(ui.kbd.panel, ui.kbd.x, ui.kbd.y);
        else {
          const at = locate(ui.mouse.x, ui.mouse.y);
          if (at) markHere(at.panel, at.x, at.y);
          else ui.kbd.active = true;
        }
      }
      break;
    case 'hint': useHint(g); break;
    case 'pause': togglePause(g); break;
    case 'mute': ui.muted = toggleMute(); break;
    case 'restart': if (inScene()) restartScene(g); break;
    case 'panel': ui.kbd.panel = 1 - ui.kbd.panel; ui.kbd.active = true; break;
    case 'escape':
      if (g.mode === 'select') toTitle(g);
      else if (g.mode !== 'title') toSelect(g);
      break;
    default: break;
  }
}

attachInput(
  canvas,
  ui,
  (action, p) => {
    if (frozen !== null) { frozen = null; } // any input wakes a staged screenshot into live play
    if (action === 'button') handleButton(p.id);
    else if (action === 'mark') markHere(p.panel, p.x, p.y);
    else if (action === 'key') handleKey(p.name);
  },
  initAudio,
);

function consumeEvents() {
  for (const ev of g.events) {
    fxFromEvent(fx, ev);
    if (ev.type === 'find') sfx.find(ev.streak);
    else if (ev.type === 'wrong') sfx.wrong();
    else if (ev.type === 'hint') sfx.hint();
    else if (ev.type === 'tick') sfx.tick(ev.sec);
    else if (ev.type === 'complete' || ev.type === 'victory') sfx.fanfare();
    else if (ev.type === 'timeout') sfx.timeout();
  }
  g.events.length = 0;
}

let last = performance.now();
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  if (frozen === null) {
    now += dt;
    tick(g, dt);
    consumeEvents();
    updateFx(fx, dt);
    render(ctx, g, fx, ui, now);
  } else {
    render(ctx, g, fx, ui, frozen);
  }
  requestAnimationFrame(frame);
}
render(ctx, g, fx, ui, frozen ?? 0);
requestAnimationFrame(frame);
