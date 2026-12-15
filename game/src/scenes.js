// The four hand-built scenes as item data, the mutation generator that builds the twin
// panels plus their difference list for a seed, and hit testing. Pure: no DOM.
import { CAMPAIGN, PANEL_W, PANEL_H, RECOLORS, shade, colorDistance, hexToRgb } from './config.js';
import { makeRng, hashSeed } from './random.js';

const BASKET_SPOTS = [[-12, -4], [-4, -4], [4, -4], [12, -4], [-8, -11], [0, -11], [8, -11], [-4, -18], [4, -18], [0, -25]];

// Per-kind metadata. hit = [dx, dy, r] in unscaled item space; muts = allowed mutations;
// count kinds lay out repeated units with unit(i) and may gain or lose one.
export const KINDS = {
  sun: { hit: [0, 0, 34], muts: ['recolor', 'resize', 'move'] },
  cloud: { hit: [0, 0, 36], muts: ['remove', 'resize', 'move'] },
  lighthouse: { hit: [0, -50, 40], muts: ['recolor', 'stripe'] },
  house: { hit: [0, -10, 30], muts: ['recolor', 'flip', 'stripe', 'resize', 'remove'] },
  boat: { hit: [0, -32, 38], muts: ['recolor', 'flip', 'stripe', 'move', 'remove', 'resize'] },
  gulls: { muts: ['count', 'move', 'remove'], unit: (i) => [i * 26, [0, -8, 4, -4, 2, -6][i % 6]], unitR: 13, max: 6 },
  crates: { muts: ['count', 'recolor', 'remove'], unit: (i) => [i * 28, -13], unitR: 15, max: 4 },
  lamppost: { hit: [0, -50, 22], muts: ['recolor', 'remove', 'resize', 'move'] },
  buoy: { hit: [0, -8, 18], muts: ['recolor', 'remove', 'move', 'stripe'] },
  barrel: { hit: [0, -17, 18], muts: ['recolor', 'remove', 'resize', 'stripe'] },
  rope: { hit: [0, -6, 20], muts: ['recolor', 'remove', 'resize'] },
  roundwindow: { hit: [0, 0, 44], muts: ['recolor', 'stripe'] },
  picture: { hit: [0, 0, 28], muts: ['recolor', 'stripe', 'remove'] },
  gear: { hit: [0, 0, 22], muts: ['resize', 'remove', 'recolor'] },
  jar: { hit: [0, -15, 16], muts: ['recolor', 'remove', 'resize'] },
  books: { muts: ['count', 'recolor', 'stripe'], unit: (i) => [i * 11 + 5, -15], unitR: 11, max: 9 },
  globe: { hit: [0, -26, 20], muts: ['recolor', 'flip', 'remove', 'resize'] },
  candle: { hit: [0, -16, 16], muts: ['remove', 'resize', 'recolor'] },
  hourglass: { hit: [0, -16, 16], muts: ['stripe', 'recolor', 'remove'] },
  keys: { muts: ['count', 'recolor'], unit: (i) => [i * 16 + 6, 18], unitR: 10, max: 6 },
  clock: { hit: [0, -75, 30], muts: ['recolor', 'stripe'] },
  lamp: { hit: [10, -50, 26], muts: ['recolor', 'flip', 'remove'] },
  trunk: { hit: [0, 0, 38], muts: ['recolor', 'stripe', 'resize'] },
  rug: { hit: [0, 0, 40], muts: ['recolor', 'stripe'] },
  cat: { hit: [-4, -4, 28], muts: ['recolor', 'flip', 'remove', 'resize', 'stripe'] },
  fern: { hit: [0, 4, 26], muts: ['recolor', 'remove', 'resize', 'move'] },
  butterfly: { hit: [0, 0, 18], muts: ['recolor', 'remove', 'move', 'resize', 'stripe'] },
  birdhouse: { hit: [0, -20, 22], muts: ['recolor', 'stripe', 'remove'] },
  bench: { hit: [0, -12, 38], muts: ['recolor', 'stripe', 'flip'] },
  flowers: { muts: ['count', 'recolor'], unit: (i) => [i * 18, -24], unitR: 11, max: 7 },
  fountain: { hit: [0, -30, 40], muts: ['recolor', 'stripe', 'resize'] },
  pot: { hit: [0, -22, 26], muts: ['recolor', 'remove', 'resize', 'stripe', 'flip'] },
  can: { hit: [2, -12, 22], muts: ['recolor', 'flip', 'remove', 'move', 'resize'] },
  snail: { hit: [0, -6, 16], muts: ['recolor', 'flip', 'remove', 'move'] },
  moon: { hit: [0, 0, 30], muts: ['flip', 'resize', 'move', 'recolor'] },
  lights: { muts: ['count'], unit: (i) => [i * 32, 8], unitR: 12, max: 9 },
  lanterns: { muts: ['count', 'recolor'], unit: (i) => [i * 30, 12 + (i % 2) * 8], unitR: 13, max: 6 },
  stall: { hit: [0, -92, 34], muts: ['recolor', 'stripe'] },
  sign: { hit: [0, 0, 24], muts: ['recolor', 'stripe'] },
  basket: { muts: ['count', 'recolor', 'remove'], unit: (i) => BASKET_SPOTS[i], unitR: 7, max: 10, hit: [0, -6, 20] },
  bicycle: { hit: [0, -10, 40], muts: ['recolor', 'flip', 'move'] },
};

const I = (kind, x, y, o = {}) => ({ kind, x, y, ...o });

// Scene definitions: items in painting order, extras (only ever added to the right panel),
// and seeded background scatter specs.
export const SCENES = {
  harbour: {
    items: [
      I('cloud', 110, 72, { color: '#fbe1cf' }),
      I('cloud', 300, 52, { s: 0.8, color: '#fde9da' }),
      I('cloud', 470, 118, { s: 0.7, color: '#f8d6c4' }),
      I('sun', 340, 178, { color: '#f2b04a' }),
      I('gulls', 170, 120, { count: 3 }),
      I('gulls', 380, 62, { count: 2, s: 0.8 }),
      I('lighthouse', 488, 190, { color: '#e4572e' }),
      I('house', 36, 262, { s: 0.9, color: '#f3e9d2', variant: 0 }),
      I('house', 92, 256, { color: '#5b84ae', variant: 1 }),
      I('house', 150, 266, { s: 0.85, color: '#e4572e', variant: 2 }),
      I('house', 202, 274, { s: 0.72, color: '#7fae7a', variant: 0, flip: true }),
      I('buoy', 330, 330, { color: '#e4572e' }),
      I('boat', 250, 368, { color: '#b5523b', variant: 0 }),
      I('boat', 412, 402, { s: 0.8, color: '#5b84ae', variant: 1, flip: true }),
      I('boat', 108, 424, { s: 0.9, color: '#2f5d50', variant: 2, stripe: 1 }),
      I('buoy', 524, 412, { s: 0.8, color: '#f3e9d2' }),
      I('crates', 40, 500, { count: 2, color: '#a8743d' }),
      I('barrel', 140, 502, { color: '#8a5a3b' }),
      I('lamppost', 225, 480, { color: '#f6d77a' }),
      I('rope', 292, 504, { color: '#c9a56a' }),
      I('crates', 345, 500, { count: 3, color: '#8f6a3e' }),
      I('lamppost', 455, 480, { color: '#f6d77a' }),
      I('barrel', 522, 503, { color: '#7a4a2e', stripe: 1 }),
    ],
    extras: [
      I('gulls', 110, 200, { count: 1 }),
      I('buoy', 186, 342, { s: 0.8, color: '#e4572e' }),
      I('cloud', 205, 30, { s: 0.55, color: '#fde9da', z: 0.5 }),
      I('boat', 330, 450, { s: 0.55, color: '#e4572e', variant: 1 }),
      I('barrel', 184, 503, { s: 0.85, color: '#8a5a3b' }),
    ],
    scatter: [
      { t: 'wave', n: 70, x: [0, 560], y: [300, 468], w: [6, 20] },
      { t: 'glint', n: 24, x: [250, 430], y: [296, 360], w: [4, 12] },
      { t: 'stone', n: 46, x: [0, 560], y: [482, 518], w: [14, 26] },
    ],
  },
  attic: {
    items: [
      I('roundwindow', 280, 150, { color: '#8a5a3b' }),
      I('picture', 90, 108, { s: 0.8, color: '#c9973f', variant: 0 }),
      I('picture', 425, 92, { color: '#7a4a2e', variant: 1 }),
      I('gear', 470, 165, { s: 0.8, color: '#c9973f' }),
      I('gear', 512, 128, { s: 0.5, color: '#b08a4a' }),
      I('jar', 38, 215, { color: '#7fae7a' }),
      I('jar', 64, 215, { s: 0.8, color: '#e4572e' }),
      I('books', 82, 215, { count: 6, color: '#5b84ae' }),
      I('jar', 172, 215, { s: 0.9, color: '#e8b04a' }),
      I('books', 26, 300, { count: 5, color: '#b5523b' }),
      I('globe', 122, 300, { s: 0.8, color: '#5b84ae' }),
      I('candle', 172, 300, { color: '#f3e9d2' }),
      I('hourglass', 232, 238, { color: '#7a4a2e' }),
      I('jar', 330, 238, { s: 0.7, color: '#5b84ae' }),
      I('books', 366, 262, { count: 3, color: '#7fae7a' }),
      I('jar', 424, 262, { s: 0.8, color: '#8a5a8c' }),
      I('keys', 368, 300, { count: 4, color: '#c9973f' }),
      I('clock', 494, 312, { color: '#7a4a2e' }),
      I('lamp', 46, 398, { color: '#e8b04a' }),
      I('trunk', 162, 452, { color: '#5b84ae' }),
      I('candle', 128, 422, { s: 0.8, color: '#e4572e' }),
      I('rug', 330, 480, { color: '#b5523b' }),
      I('cat', 330, 468, { color: '#e8a04a' }),
      I('jar', 450, 490, { s: 1.2, color: '#7fae7a' }),
    ],
    extras: [
      I('gear', 160, 78, { s: 0.6, color: '#c9973f' }),
      I('candle', 282, 238, { s: 0.8, color: '#f3e9d2' }),
      I('globe', 205, 422, { s: 0.6, color: '#7fae7a' }),
      I('books', 228, 505, { count: 2, color: '#e4572e', z: 21.5 }),
    ],
    scatter: [
      { t: 'knot', n: 20, x: [0, 560], y: [412, 518], w: [3, 7] },
      { t: 'mote', n: 30, x: [180, 420], y: [80, 460], w: [1, 3] },
      { t: 'crack', n: 8, x: [10, 550], y: [40, 380], w: [8, 20] },
    ],
  },
  glasshouse: {
    items: [
      I('sun', 472, 58, { s: 0.6, color: '#f6d77a' }),
      I('fern', 90, 96, { color: '#b5523b' }),
      I('fern', 280, 72, { s: 0.9, color: '#c9973f' }),
      I('fern', 468, 124, { color: '#b5523b' }),
      I('butterfly', 190, 200, { color: '#e4572e' }),
      I('butterfly', 392, 178, { s: 0.8, color: '#5b84ae' }),
      I('birdhouse', 512, 300, { color: '#5b84ae' }),
      I('bench', 95, 372, { color: '#8a5a3b' }),
      I('flowers', 362, 356, { count: 5, color: '#e4572e' }),
      I('fountain', 270, 398, { color: '#d8cfb8' }),
      I('pot', 40, 470, { color: '#b5523b', variant: 0 }),
      I('pot', 112, 455, { color: '#c9973f', variant: 2 }),
      I('pot', 176, 502, { s: 0.75, color: '#5b84ae', variant: 1 }),
      I('pot', 432, 458, { color: '#b5523b', variant: 1 }),
      I('pot', 506, 482, { color: '#7fae7a', variant: 2 }),
      I('can', 372, 498, { color: '#5b84ae' }),
      I('snail', 244, 508, { color: '#c9973f' }),
    ],
    extras: [
      I('butterfly', 108, 255, { s: 0.7, color: '#e8b04a' }),
      I('snail', 458, 404, { s: 0.8, color: '#b5523b' }),
      I('pot', 236, 462, { s: 0.7, color: '#e4572e', variant: 2 }),
      I('flowers', 25, 360, { count: 2, color: '#8a5a8c', z: 6.5 }),
    ],
    scatter: [
      { t: 'cobble', n: 60, x: [170, 390], y: [410, 518], w: [8, 15] },
      { t: 'leaf', n: 34, x: [0, 560], y: [404, 518], w: [4, 8] },
      { t: 'glint', n: 16, x: [20, 540], y: [20, 320], w: [10, 26] },
    ],
  },
  market: {
    items: [
      I('moon', 470, 70, { color: '#f3e3a6' }),
      I('lights', 20, 30, { count: 8, color: '#ffd98a' }),
      I('lights', 300, 56, { count: 7, color: '#ffd98a' }),
      I('lanterns', 200, 124, { count: 4, color: '#e4572e' }),
      I('stall', 110, 330, { color: '#e4572e' }),
      I('stall', 290, 320, { color: '#5b84ae', stripe: 1 }),
      I('stall', 460, 335, { color: '#7fae7a' }),
      I('sign', 110, 202, { color: '#2f5d50', variant: 0 }),
      I('sign', 290, 192, { color: '#8a5a8c', variant: 1 }),
      I('sign', 460, 207, { color: '#3d4f7a', variant: 2 }),
      I('basket', 80, 328, { count: 6, color: '#e8b04a' }),
      I('basket', 140, 328, { count: 5, color: '#e4572e' }),
      I('basket', 264, 318, { count: 7, color: '#8a5a8c' }),
      I('jar', 318, 318, { color: '#c9973f' }),
      I('basket', 438, 333, { count: 4, color: '#7fae7a' }),
      I('basket', 492, 333, { count: 6, color: '#e8b04a' }),
      I('barrel', 40, 492, { color: '#7a4a2e' }),
      I('basket', 150, 492, { count: 5, s: 1.1, color: '#e4572e' }),
      I('lamppost', 212, 420, { s: 1.1, color: '#ffd98a' }),
      I('bicycle', 300, 464, { color: '#5b84ae' }),
      I('crates', 392, 494, { count: 2, color: '#8f6a3e' }),
      I('cat', 505, 490, { s: 0.8, color: '#3a3a40' }),
    ],
    extras: [
      I('basket', 462, 494, { count: 4, s: 0.9, color: '#7fae7a' }),
      I('crates', 86, 500, { count: 1, color: '#a8743d' }),
      I('jar', 110, 328, { s: 0.75, color: '#7fae7a' }),
      I('lanterns', 40, 150, { count: 2, color: '#5b84ae' }),
    ],
    scatter: [
      { t: 'star', n: 80, x: [0, 560], y: [0, 170], w: [1, 2.6] },
      { t: 'window', n: 26, x: [10, 550], y: [120, 190], w: [6, 9] },
      { t: 'cobble', n: 90, x: [0, 560], y: [406, 518], w: [10, 18] },
    ],
  },
};

// Weights of each mutation type by campaign subtlety (0 = bold, 3 = subtle).
const MUT_WEIGHTS = [
  { remove: 4, add: 3, recolor: 4, resize: 2, flip: 2, count: 2, stripe: 1, move: 1 },
  { remove: 3, add: 2, recolor: 3, resize: 2, flip: 2, count: 3, stripe: 2, move: 2 },
  { remove: 2, add: 2, recolor: 3, resize: 2, flip: 2, count: 3, stripe: 3, move: 2 },
  { remove: 1, add: 1, recolor: 3, resize: 2, flip: 2, count: 3, stripe: 3, move: 3 },
];

export const DIFF_LABELS = {
  recolor: 'recoloured', remove: 'missing', add: 'extra', resize: 'resized',
  flip: 'mirrored', move: 'moved', count: 'count changed', stripe: 'pattern changed',
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function normalise(t, id, z) {
  return { id, z, s: 1, flip: false, stripe: 0, variant: 0, count: 1, color: '#c9973f', hidden: false, ...t };
}

/** Hit circle of a whole item in panel space. */
export function itemHit(it) {
  const k = KINDS[it.kind];
  const f = it.flip ? -1 : 1;
  let dx, dy, r;
  if (k.unit && !(k.hit && it.kind === 'basket')) {
    let sx = 0, sy = 0;
    for (let i = 0; i < it.count; i++) { const u = k.unit(i); sx += u[0]; sy += u[1]; }
    dx = sx / it.count; dy = sy / it.count;
    const a = k.unit(0), b = k.unit(it.count - 1);
    r = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + k.unitR;
  } else {
    [dx, dy, r] = k.hit;
  }
  return { x: it.x + dx * it.s * f, y: it.y + dy * it.s, r: clamp(r * it.s, 16, 46) };
}

/** Hit circle of one repeated unit (count kinds). */
export function unitHit(it, i) {
  const k = KINDS[it.kind];
  const u = k.unit(i);
  const f = it.flip ? -1 : 1;
  return { x: it.x + u[0] * it.s * f, y: it.y + u[1] * it.s, r: Math.max(16, k.unitR * it.s + 5) };
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function inPanel(h) {
  return h.x - h.r * 0.3 > 4 && h.x + h.r * 0.3 < PANEL_W - 4 && h.y > 6 && h.y < PANEL_H - 4;
}

/** Propose a mutation of `l` (left item) of `type`; returns { item, hit } or null if unsuitable. */
function proposeMutation(l, type, subtle, rng) {
  const k = KINDS[l.kind];
  if (!k.muts.includes(type)) return null;
  const m = { ...l };
  const bold = subtle < 2;
  const base = itemHit(l);
  switch (type) {
    case 'recolor': {
      if (!bold && rng.chance(0.55)) {
        m.color = shade(l.color, luminance(l.color) > 0.6 ? -0.32 : 0.34);
      } else {
        const opts = RECOLORS.filter((c) => colorDistance(c, l.color) > 130);
        m.color = rng.pick(opts);
      }
      return { item: m, hit: base };
    }
    case 'remove':
      m.hidden = true;
      return { item: m, hit: base };
    case 'resize': {
      const f = bold ? rng.pick([1.38, 0.7]) : rng.pick([1.24, 0.8]);
      m.s = l.s * f;
      const h = itemHit(m);
      const big = h.r > base.r ? h : base;
      if (!inPanel(h)) return null;
      return { item: m, hit: { x: (h.x + base.x) / 2, y: (h.y + base.y) / 2, r: clamp(big.r + 4, 16, 48) } };
    }
    case 'flip': {
      m.flip = !l.flip;
      const h = itemHit(m);
      return { item: m, hit: { x: (h.x + base.x) / 2, y: base.y, r: clamp(base.r + Math.abs(h.x - base.x) / 2, 16, 48) } };
    }
    case 'move': {
      const d = (bold ? 26 : 16) * rng.sign();
      m.x = l.x + d;
      const h = itemHit(m);
      if (!inPanel(h)) { m.x = l.x - d; }
      const h2 = itemHit(m);
      if (!inPanel(h2)) return null;
      return { item: m, hit: { x: (h2.x + base.x) / 2, y: base.y, r: clamp(base.r + Math.abs(d) / 2, 16, 50) } };
    }
    case 'count': {
      const grow = l.count < 3 || (l.count < k.max && rng.chance(0.5));
      if (grow && l.count >= k.max) return null;
      m.count = l.count + (grow ? 1 : -1);
      const bigger = grow ? m : l;
      const h = unitHit(bigger, bigger.count - 1);
      if (!inPanel(h)) return null;
      return { item: m, hit: h };
    }
    case 'stripe':
      m.stripe = l.stripe ? 0 : 1;
      return { item: m, hit: base };
    default:
      return null;
  }
}

/**
 * Build the twin paintings for campaign scene `sceneIndex` and `seed`:
 * { sceneIndex, id, name, seed, left, right, diffs, scatter }.
 * Only the right panel is ever mutated; diffs hold panel-space hit circles.
 */
export function buildTwins(sceneIndex, seed) {
  const camp = CAMPAIGN[sceneIndex];
  const def = SCENES[camp.id];
  const rng = makeRng(hashSeed(seed, camp.id, 'diffs'));
  const left = def.items.map((t, i) => normalise(t, camp.id + '-' + i, i));
  const right = left.map((it) => ({ ...it }));
  const extras = rng.shuffle(def.extras.map((t, i) => normalise(t, camp.id + '-x' + i, t.z ?? 100 + i)));
  const weights = MUT_WEIGHTS[camp.subtle];
  const types = Object.keys(weights);
  const used = new Set();
  const diffs = [];
  const gaps = [8, 0, -14, -1e6];
  let g = 0;
  const fits = (h) => diffs.every((d) => Math.hypot(d.x - h.x, d.y - h.y) >= d.r + h.r + gaps[g]);
  const order = rng.shuffle(left.map((_, i) => i));
  let exhausted = new Set();

  while (diffs.length < camp.diffs && g < gaps.length) {
    const open = types.filter((t) => !exhausted.has(t));
    if (!open.length) { g++; exhausted = new Set(); continue; }
    const type = rng.weighted(open.map((t) => [t, weights[t]]));
    let placed = false;
    if (type === 'add') {
      for (const ex of extras) {
        if (used.has(ex.id)) continue;
        const h = itemHit(ex);
        if (!fits(h)) continue;
        used.add(ex.id);
        right.push({ ...ex });
        diffs.push({ id: diffs.length, type, itemId: ex.id, kind: ex.kind, x: h.x, y: h.y, r: h.r });
        placed = true;
        break;
      }
    } else {
      for (const idx of order) {
        const l = left[idx];
        if (used.has(l.id)) continue;
        const p = proposeMutation(l, type, camp.subtle, rng);
        if (!p || !fits(p.hit)) continue;
        used.add(l.id);
        right[idx] = p.item;
        diffs.push({ id: diffs.length, type, itemId: l.id, kind: l.kind, x: p.hit.x, y: p.hit.y, r: p.hit.r });
        placed = true;
        break;
      }
    }
    if (!placed) exhausted.add(type);
  }
  right.sort((a, b) => a.z - b.z);

  const srng = makeRng(hashSeed(seed, camp.id, 'scatter'));
  const scatter = [];
  for (const sp of def.scatter) {
    for (let i = 0; i < sp.n; i++) {
      scatter.push({ t: sp.t, x: srng.range(sp.x[0], sp.x[1]), y: srng.range(sp.y[0], sp.y[1]), w: srng.range(sp.w[0], sp.w[1]), v: srng.next() });
    }
  }
  return { sceneIndex, id: camp.id, name: camp.name, seed, left, right, diffs, scatter };
}

/** Index of the difference nearest to panel point (x, y) within its radius + tol, or -1. */
export function hitTest(diffs, x, y, tol = 0) {
  let best = -1, bestD = Infinity;
  for (let i = 0; i < diffs.length; i++) {
    const d = diffs[i];
    const dist = Math.hypot(d.x - x, d.y - y);
    if (dist <= d.r + tol && dist < bestD) { best = i; bestD = dist; }
  }
  return best;
}
