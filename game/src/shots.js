// Screenshot staging (?shot=cover|title|select|market). Every state is reached by driving
// the real game: scenes are played through markAt/useHint/tick exactly as a player would,
// then animation is frozen at a fixed clock value so the frame is deterministic.
import { PANELS } from './config.js';
import { startScene, markAt, useHint, tick, toSelect } from './game.js';
import { fxFromEvent, updateFx } from './render.js';

export const SHOT_MODES = ['cover', 'title', 'select', 'market'];

function drain(g, fx) {
  for (const ev of g.events) fxFromEvent(fx, ev);
  g.events.length = 0;
}

/** Play scene `idx` to completion: `gap` seconds between finds, optionally spending hints. */
function playThrough(g, fx, idx, gap, hints = 0) {
  startScene(g, idx);
  g.build.diffs.forEach((d, i) => {
    tick(g, gap);
    if (i < hints) useHint(g);
    markAt(g, i % 2, d.x, d.y);
  });
  drain(g, fx);
  updateFx(fx, 5);
}

/** A resting spot for the magnifier cursor on `panel`, clear of every difference. */
function restingSpot(g, panel, prefer) {
  const cands = [prefer, [420, 250], [140, 200], [300, 120], [460, 420], [90, 380]];
  for (const [x, y] of cands) {
    if (g.build.diffs.every((d) => Math.hypot(d.x - x, d.y - y) > d.r + 30)) return { x: PANELS[panel].x + x, y: PANELS[panel].y + y };
  }
  return { x: PANELS[panel].x + prefer[0], y: PANELS[panel].y + prefer[1] };
}

/** Stage a named shot; returns the frozen animation clock, or null for an unknown name. */
export function stageShot(name, g, fx, ui) {
  if (name === 'title') {
    ui.mouse = { x: 760, y: 590, inside: false };
    return 1.1;
  }
  if (name === 'select') {
    playThrough(g, fx, 0, 4);          // quick and clean: three stars
    playThrough(g, fx, 1, 5, 2);       // two hints used: two stars
    toSelect(g);
    ui.mouse = { x: 760, y: 600, inside: false };
    return 0.35;
  }
  if (name === 'cover') {
    startScene(g, 1);
    const diffs = g.build.diffs;
    for (let i = 0; i < 4; i++) {
      tick(g, 9.5);
      if (i === 3) { drain(g, fx); updateFx(fx, 5); }
      markAt(g, i % 2, diffs[i].x, diffs[i].y);
    }
    tick(g, 0.14);                      // let the marker finish stamping
    drain(g, fx);
    updateFx(fx, 0.14);                // sparkle burst mid-flight
    ui.mouse = { ...restingSpot(g, 1, [300, 330]), inside: true };
    ui.kbd.active = false;
    return 2.2;
  }
  if (name === 'market') {
    playThrough(g, fx, 0, 4);
    playThrough(g, fx, 1, 5, 1);
    playThrough(g, fx, 2, 6);
    startScene(g, 3);
    const diffs = g.build.diffs;
    for (let i = 0; i < 7; i++) {
      tick(g, 9);
      markAt(g, i % 2, diffs[i].x, diffs[i].y);
    }
    drain(g, fx);
    updateFx(fx, 5);
    tick(g, g.timeLeft - 13.7);
    useHint(g);
    tick(g, 1.1);                      // hint pulse mid-expansion, clock at 12.6s
    drain(g, fx);
    updateFx(fx, 0.5);
    ui.mouse = { ...restingSpot(g, 0, [140, 440]), inside: true };
    ui.kbd.active = false;
    return 0.1745 + 2.0944 * 3;        // clock pulse at its peak
  }
  return null;
}
