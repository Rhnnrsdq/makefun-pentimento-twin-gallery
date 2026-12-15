// Campaign state, timer, marking, scoring, streaks, hints, stars and win/lose transitions.
// Pure logic: no DOM. Effects are reported through g.events for render/audio to consume.
import { CAMPAIGN, RULES, PANELS } from './config.js';
import { buildTwins, hitTest } from './scenes.js';
import { makeRng, hashSeed } from './random.js';

export function createGame(seed) {
  return {
    seed: seed >>> 0,
    mode: 'title', // title | select | play | paused | complete | timeout | victory
    sceneIndex: 0,
    build: buildTwins(0, seed),
    found: [],
    foundAt: [],
    time: 0,
    timeLimit: CAMPAIGN[0].time,
    timeLeft: CAMPAIGN[0].time,
    sceneScore: 0,
    findPoints: 0,
    banked: 0,
    streak: 0,
    bestStreak: 0,
    mult: 1,
    mistakes: 0,
    hintsLeft: CAMPAIGN[0].hints,
    hintsUsed: 0,
    hint: null,
    lastFindTime: 0,
    bonusSeconds: 0,
    lastWholeSec: CAMPAIGN[0].time,
    progress: { unlocked: 1, stars: [0, 0, 0, 0], best: [0, 0, 0, 0] },
    result: null,
    events: [],
    rng: makeRng(hashSeed(seed, 'play')),
  };
}

export function startScene(g, idx) {
  const camp = CAMPAIGN[idx];
  g.sceneIndex = idx;
  g.build = buildTwins(idx, g.seed);
  g.found = g.build.diffs.map(() => false);
  g.foundAt = g.build.diffs.map(() => -1);
  g.time = 0;
  g.timeLimit = camp.time;
  g.timeLeft = camp.time;
  g.lastWholeSec = camp.time;
  g.sceneScore = 0;
  g.findPoints = 0;
  g.streak = 0;
  g.bestStreak = 0;
  g.mult = 1;
  g.mistakes = 0;
  g.hintsLeft = camp.hints;
  g.hintsUsed = 0;
  g.hint = null;
  g.lastFindTime = 0;
  g.bonusSeconds = 0;
  g.result = null;
  g.banked = g.progress.best.reduce((a, b, i) => a + (i === idx ? 0 : b), 0);
  g.rng = makeRng(hashSeed(g.seed, 'play', idx));
  g.mode = 'play';
  g.events.push({ type: 'start', scene: idx });
}

export const foundCount = (g) => g.found.filter(Boolean).length;
export const totalDiffs = (g) => g.build.diffs.length;
export const remaining = (g) => totalDiffs(g) - foundCount(g);
export const displayScore = (g) => g.banked + g.sceneScore;
export const campaignTotal = (g) => g.progress.best.reduce((a, b) => a + b, 0);
export const isUnlocked = (g, i) => i < g.progress.unlocked;

/** Map a canvas point to { panel, x, y } in panel space, or null when off both panels. */
export function locate(px, py) {
  for (let p = 0; p < PANELS.length; p++) {
    const r = PANELS[p];
    if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return { panel: p, x: px - r.x, y: py - r.y };
  }
  return null;
}

/** Mark at panel-space (x, y) on `panel`. Returns { kind: 'find'|'wrong'|'already', ... } or null. */
export function markAt(g, panel, x, y) {
  if (g.mode !== 'play') return null;
  const diffs = g.build.diffs;
  const idx = hitTest(diffs, x, y, RULES.hitTolerance);
  if (idx >= 0 && g.found[idx]) return { kind: 'already', diff: idx };
  if (idx >= 0) {
    const d = diffs[idx];
    g.found[idx] = true;
    g.foundAt[idx] = g.time;
    g.streak++;
    g.bestStreak = Math.max(g.bestStreak, g.streak);
    g.mult = Math.min(RULES.maxMult, 1 + Math.floor(g.streak / 2));
    const points = RULES.findBase * g.mult;
    g.findPoints += points;
    g.sceneScore += points;
    let bonus = 0;
    if (g.time - g.lastFindTime <= RULES.fastFindSec) {
      bonus = Math.min(RULES.fastFindBonusSec, g.timeLimit - g.timeLeft);
      g.timeLeft += bonus;
      g.bonusSeconds += bonus;
    }
    g.lastFindTime = g.time;
    if (g.hint && g.hint.diff === idx) g.hint = null;
    const ev = { type: 'find', diff: idx, panel, x: d.x, y: d.y, points, mult: g.mult, streak: g.streak, bonus };
    g.events.push(ev);
    if (foundCount(g) === diffs.length) completeScene(g);
    return { kind: 'find', ...ev };
  }
  g.mistakes++;
  g.streak = 0;
  g.mult = 1;
  g.timeLeft = Math.max(0, g.timeLeft - RULES.wrongPenaltySec);
  const ev = { type: 'wrong', panel, x, y, penalty: RULES.wrongPenaltySec };
  g.events.push(ev);
  if (g.timeLeft <= 0) timeOut(g);
  return { kind: 'wrong', ...ev };
}

/** Pulse one unfound difference for a couple of seconds; costs score. */
export function useHint(g) {
  if (g.mode !== 'play' || g.hintsLeft <= 0) return null;
  const open = g.found.map((f, i) => (f ? -1 : i)).filter((i) => i >= 0);
  if (!open.length) return null;
  const diff = g.rng.pick(open);
  g.hintsLeft--;
  g.hintsUsed++;
  g.sceneScore = Math.max(0, g.sceneScore - RULES.hintCost);
  g.hint = { diff, t: 0, dur: RULES.hintDuration };
  g.events.push({ type: 'hint', diff, x: g.build.diffs[diff].x, y: g.build.diffs[diff].y });
  return g.hint;
}

export function tick(g, dt) {
  if (g.mode !== 'play') return;
  g.time += dt;
  g.timeLeft = Math.max(0, g.timeLeft - dt);
  if (g.hint) {
    g.hint.t += dt;
    if (g.hint.t >= g.hint.dur || g.found[g.hint.diff]) g.hint = null;
  }
  const whole = Math.ceil(g.timeLeft);
  if (whole < g.lastWholeSec) {
    g.lastWholeSec = whole;
    if (whole <= RULES.tickSec && whole > 0) g.events.push({ type: 'tick', sec: whole });
  }
  if (g.timeLeft <= 0) timeOut(g);
}

function timeOut(g) {
  g.timeLeft = 0;
  g.hint = null;
  g.mode = 'timeout';
  g.events.push({ type: 'timeout' });
}

export function starsFor(timeLeft, timeLimit, mistakes, hintsUsed) {
  let s = 1;
  if (timeLeft / timeLimit >= 0.3) s++;
  if (mistakes <= 2 && hintsUsed <= 1) s++;
  return s;
}

function completeScene(g) {
  const idx = g.sceneIndex;
  const timeBonus = Math.floor(g.timeLeft) * RULES.timeBonusPerSec;
  const noHint = g.hintsUsed === 0 ? RULES.noHintBonus : 0;
  const mistakeCost = g.mistakes * RULES.mistakePenalty;
  const hintCost = g.hintsUsed * RULES.hintCost;
  const total = Math.max(0, g.findPoints + timeBonus + noHint - mistakeCost - hintCost);
  const stars = starsFor(g.timeLeft, g.timeLimit, g.mistakes, g.hintsUsed);
  g.sceneScore = total;
  g.progress.best[idx] = Math.max(g.progress.best[idx], total);
  g.progress.stars[idx] = Math.max(g.progress.stars[idx], stars);
  g.progress.unlocked = Math.max(g.progress.unlocked, Math.min(CAMPAIGN.length, idx + 2));
  g.hint = null;
  g.result = {
    stars,
    total,
    final: idx === CAMPAIGN.length - 1,
    lines: [
      ['Differences restored', g.findPoints],
      ['Clock bonus (' + Math.floor(g.timeLeft) + 's)', timeBonus],
      ['No-hint bonus', noHint],
      ['Mistakes (' + g.mistakes + ')', -mistakeCost],
      ['Hints used (' + g.hintsUsed + ')', -hintCost],
    ],
  };
  g.mode = 'complete';
  g.events.push({ type: 'complete', stars, total });
}

export function nextScene(g) {
  if (g.result && g.result.final) {
    g.mode = 'victory';
    g.events.push({ type: 'victory' });
  } else {
    startScene(g, Math.min(CAMPAIGN.length - 1, g.sceneIndex + 1));
  }
}

export function togglePause(g) {
  if (g.mode === 'play') g.mode = 'paused';
  else if (g.mode === 'paused') g.mode = 'play';
  return g.mode;
}

export const restartScene = (g) => startScene(g, g.sceneIndex);

export function toSelect(g) {
  g.mode = 'select';
  g.hint = null;
}

export function toTitle(g) {
  g.mode = 'title';
  g.hint = null;
}

export function grade(g) {
  const s = g.progress.stars.reduce((a, b) => a + b, 0);
  return s >= 11 ? 'S' : s >= 9 ? 'A' : s >= 6 ? 'B' : 'C';
}
