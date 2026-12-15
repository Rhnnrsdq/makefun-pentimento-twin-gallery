// Pentimento — palette, layout constants, campaign table and small colour helpers.
// Pure data: no DOM access, safe to import from Node.

export const GAME_NAME = 'Pentimento';
export const GAME_SUBTITLE = 'The Twin Gallery';

export const W = 1280;
export const H = 800;

export const PAL = {
  wall: '#14342f',
  wallDark: '#0d241f',
  wallLight: '#1c443d',
  cream: '#f3e9d2',
  paper: '#efe2c4',
  brass: '#c9973f',
  brassLight: '#e7c27a',
  brassDark: '#7d5a22',
  coral: '#e4572e',
  sage: '#7fae7a',
  blue: '#5b84ae',
  ink: '#1d1a16',
  grey: '#8b8a84',
};

export const FONT_DISPLAY = 'Georgia, "Times New Roman", serif';
export const FONT_UI = '"Helvetica Neue", Helvetica, Arial, sans-serif';

// Panel-local scene space is PANEL_W x PANEL_H; both panels use the same coordinates.
export const PANEL_W = 560;
export const PANEL_H = 520;
export const PANELS = [
  { x: 50, y: 112, w: PANEL_W, h: PANEL_H },
  { x: 670, y: 112, w: PANEL_W, h: PANEL_H },
];
export const FRAME = 22;
export const HUD_H = 62;
export const CLOCK_BAR = { x: 40, y: 70, w: 1200, h: 12 };
export const PLAQUE_Y = 662;
export const BOTTOM_Y = 706;

// Campaign: difficulty rises with more differences, subtler mutations and less time per difference.
export const CAMPAIGN = [
  { id: 'harbour', name: 'Harbour at Dawn', diffs: 5, time: 150, hints: 3, subtle: 0, accent: PAL.blue },
  { id: 'attic', name: "The Clockmaker's Attic", diffs: 8, time: 150, hints: 3, subtle: 1, accent: PAL.brass },
  { id: 'glasshouse', name: 'The Glasshouse', diffs: 10, time: 140, hints: 3, subtle: 2, accent: PAL.sage },
  { id: 'market', name: 'Night Market', diffs: 12, time: 125, hints: 3, subtle: 3, accent: PAL.coral },
];

export const RULES = {
  findBase: 150,          // points per find before the multiplier
  maxMult: 5,
  wrongPenaltySec: 5,
  hintCost: 100,
  hintDuration: 2,
  fastFindSec: 8,         // finding within this many seconds of the last find earns bonus time
  fastFindBonusSec: 3,
  hitTolerance: 6,
  urgentSec: 15,
  tickSec: 10,
  timeBonusPerSec: 10,
  noHintBonus: 300,
  mistakePenalty: 50,
};

// Colours a recolour mutation may choose from (bold mutations).
export const RECOLORS = ['#e4572e', '#5b84ae', '#7fae7a', '#c9973f', '#8a5a8c', '#e8b04a', '#2f5d50', '#b5523b', '#f3e9d2', '#3d4f7a'];

// ---- colour helpers (pure) ----
const cache = new Map();
export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgbToHex(r, g, b) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + c(r) + c(g) + c(b);
}
/** Lighten (amt > 0, toward white) or darken (amt < 0, toward black) a hex colour. */
export function shade(hex, amt) {
  const key = hex + amt;
  let v = cache.get(key);
  if (v) return v;
  const [r, g, b] = hexToRgb(hex);
  const t = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  v = rgbToHex(r + (t - r) * p, g + (t - g) * p, b + (t - b) * p);
  cache.set(key, v);
  return v;
}
export function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
export function colorDistance(a, b) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
}
