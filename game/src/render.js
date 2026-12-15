// Gallery wall, ornate frames, twin panels, magnifier markers, HUD, bottom strip, buttons,
// overlays (title, select, complete, victory, time-out, pause), particles and floating labels.
import {
  W, H, PAL, PANELS, PANEL_W, PANEL_H, FRAME, HUD_H, CLOCK_BAR, PLAQUE_Y, BOTTOM_Y,
  CAMPAIGN, RULES, FONT_DISPLAY, FONT_UI, GAME_NAME, GAME_SUBTITLE, shade,
} from './config.js';
import { paintPanel } from './painters.js';
import { buildTwins } from './scenes.js';
import { makeRng, hashSeed } from './random.js';
import { foundCount, totalDiffs, remaining, displayScore, campaignTotal, grade } from './game.js';

const TAU = Math.PI * 2;
let X = null; // active context
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

// ---------------------------------------------------------------- effects
export function createFx() {
  return { particles: [], labels: [], crosses: [], shake: [0, 0] };
}

/** Turn a game event into visual effects (sparkles, labels, crosses, shake). */
export function fxFromEvent(fx, ev) {
  if (ev.type === 'find') {
    const rng = makeRng(hashSeed(ev.diff, Math.round(ev.x), Math.round(ev.y)));
    for (const p of PANELS) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU + rng.range(-0.2, 0.2);
        const sp = rng.range(70, 190);
        fx.particles.push({
          x: p.x + ev.x, y: p.y + ev.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: 0.9, max: 0.9, size: rng.range(3, 7),
          col: [PAL.brassLight, PAL.coral, PAL.cream, PAL.brass][i % 4],
        });
      }
    }
    const p = PANELS[ev.panel];
    fx.labels.push({ x: p.x + ev.x, y: p.y + ev.y - 30, text: '+' + ev.points, col: PAL.brassLight, life: 1.2, max: 1.2, big: true });
    if (ev.mult > 1) fx.labels.push({ x: p.x + ev.x + 46, y: p.y + ev.y - 12, text: 'x' + ev.mult, col: PAL.coral, life: 1.1, max: 1.1 });
    if (ev.bonus > 0) fx.labels.push({ x: CLOCK_BAR.x + CLOCK_BAR.w - 40, y: CLOCK_BAR.y + 30, text: '+' + Math.round(ev.bonus) + 's', col: PAL.sage, life: 1.2, max: 1.2 });
  } else if (ev.type === 'wrong') {
    const p = PANELS[ev.panel];
    fx.crosses.push({ x: p.x + ev.x, y: p.y + ev.y, life: 0.9, max: 0.9 });
    fx.labels.push({ x: p.x + ev.x, y: p.y + ev.y - 26, text: '-' + ev.penalty + 's', col: '#d9d4c8', life: 1, max: 1 });
    fx.shake[ev.panel] = 0.35;
  } else if (ev.type === 'hint') {
    const rng = makeRng(hashSeed('hint', ev.diff));
    for (const p of PANELS) for (let i = 0; i < 10; i++) {
      const a = rng.range(0, TAU), sp = rng.range(30, 80);
      fx.particles.push({ x: p.x + ev.x, y: p.y + ev.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: 1.2, max: 1.2, size: 3, col: PAL.cream });
    }
  }
}

export function updateFx(fx, dt) {
  for (const q of fx.particles) {
    q.x += q.vx * dt; q.y += q.vy * dt;
    q.vx *= Math.pow(0.04, dt); q.vy = q.vy * Math.pow(0.04, dt) + 60 * dt;
    q.life -= dt;
  }
  for (const l of fx.labels) { l.y -= 38 * dt; l.life -= dt; }
  for (const c of fx.crosses) c.life -= dt;
  fx.particles = fx.particles.filter((q) => q.life > 0);
  fx.labels = fx.labels.filter((l) => l.life > 0);
  fx.crosses = fx.crosses.filter((c) => c.life > 0);
  fx.shake = fx.shake.map((s) => Math.max(0, s - dt));
}

// ---------------------------------------------------------------- small drawing helpers
function txt(s, x, y, font, col, align = 'left', base = 'alphabetic') {
  X.font = font; X.fillStyle = col; X.textAlign = align; X.textBaseline = base; X.fillText(s, x, y);
}
function shadowTxt(s, x, y, font, col, align = 'center', base = 'alphabetic', sh = 'rgba(0,0,0,0.55)') {
  txt(s, x + 2, y + 3, font, sh, align, base);
  txt(s, x, y, font, col, align, base);
}
function rr(x, y, w, h, r, fill, stroke, lw = 2) {
  X.beginPath(); X.roundRect(x, y, w, h, r);
  if (fill) { X.fillStyle = fill; X.fill(); }
  if (stroke) { X.strokeStyle = stroke; X.lineWidth = lw; X.stroke(); }
}
function disc(x, y, r, fill, stroke, lw = 2) {
  X.beginPath(); X.arc(x, y, r, 0, TAU);
  if (fill) { X.fillStyle = fill; X.fill(); }
  if (stroke) { X.strokeStyle = stroke; X.lineWidth = lw; X.stroke(); }
}
function ring(x, y, r, col, lw) { X.beginPath(); X.arc(x, y, r, 0, TAU); X.strokeStyle = col; X.lineWidth = lw; X.stroke(); }

/** The signature brass magnifier: ring, short handle, coral centre dot. */
function magnifier(x, y, r, o = {}) {
  const a = o.alpha ?? 1;
  X.save();
  X.globalAlpha = a;
  if (o.lens !== false) { X.globalAlpha = a * (o.lensAlpha ?? 0.16); disc(x, y, r, PAL.cream); X.globalAlpha = a; }
  if (o.handle !== false) {
    const hx = x + Math.cos(0.8) * r, hy = y + Math.sin(0.8) * r;
    const ex = x + Math.cos(0.8) * (r + r * 0.7 + 6), ey = y + Math.sin(0.8) * (r + r * 0.7 + 6);
    X.lineCap = 'round';
    X.beginPath(); X.moveTo(hx, hy); X.lineTo(ex, ey); X.strokeStyle = '#3a2a10'; X.lineWidth = o.thin ? 6 : 9; X.stroke();
    X.strokeStyle = PAL.brassDark; X.lineWidth = o.thin ? 3.5 : 6; X.stroke();
  }
  const lw = o.thin ? 3 : Math.max(4, r * 0.18);
  ring(x, y, r, '#3a2a10', lw + 3);
  ring(x, y, r, PAL.brass, lw);
  X.beginPath(); X.arc(x, y, r - lw * 0.15, 3.6, 4.9); X.strokeStyle = PAL.brassLight; X.lineWidth = Math.max(1.2, lw * 0.35); X.stroke();
  if (o.dot !== false) disc(x, y, o.dotR ?? Math.max(3, r * 0.16), PAL.coral, '#5a1d0c', 1.5);
  X.restore();
}

function star(x, y, r, filled, stroke = PAL.brassDark) {
  X.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? r * 0.45 : r;
    X.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  X.closePath();
  X.fillStyle = filled ? PAL.brass : 'rgba(20,52,47,0.35)'; X.fill();
  X.strokeStyle = filled ? '#5a3d12' : stroke; X.lineWidth = 2; X.stroke();
  if (filled) { X.beginPath(); X.arc(x - r * 0.15, y - r * 0.15, r * 0.18, 0, TAU); X.fillStyle = PAL.brassLight; X.fill(); }
}

function flame(x, y, s, hot) {
  X.beginPath();
  X.moveTo(x, y - 14 * s);
  X.quadraticCurveTo(x + 11 * s, y - 2 * s, x + 7 * s, y + 7 * s);
  X.quadraticCurveTo(x, y + 12 * s, x - 7 * s, y + 7 * s);
  X.quadraticCurveTo(x - 11 * s, y - 2 * s, x, y - 14 * s);
  X.fillStyle = hot ? PAL.coral : '#6b5a4a'; X.fill(); X.strokeStyle = '#4a1a0c'; X.lineWidth = 1.5; X.stroke();
  X.beginPath(); X.ellipse(x, y + 4 * s, 3.5 * s, 6 * s, 0, 0, TAU); X.fillStyle = hot ? '#f6d77a' : '#9a8a7a'; X.fill();
}

/** A brass plaque button; registers itself in ui.buttons for mouse hit testing. */
function button(ui, id, x, y, w, h, label, o = {}) {
  const hover = ui.hover === id;
  const off = o.disabled;
  X.save();
  rr(x + 2, y + 4, w, h, 7, 'rgba(0,0,0,0.4)');
  const base = o.primary ? PAL.coral : PAL.brass;
  rr(x, y, w, h, 7, off ? '#6f6a5c' : hover ? shade(base, 0.18) : base, '#3a2a10', 2.5);
  rr(x + 4, y + 4, w - 8, h - 8, 4, null, off ? '#8c8676' : o.primary ? '#f2a088' : PAL.brassLight, 1.2);
  for (const sx of [x + 9, x + w - 9]) { disc(sx, y + h / 2, 2.5, o.primary ? '#7a2a12' : PAL.brassDark); }
  const f = o.font || `bold ${h > 44 ? 20 : 15}px ${FONT_UI}`;
  txt(label, x + w / 2, y + h / 2 + 1, f, o.primary ? '#fff6e8' : '#2a1d08', 'center', 'middle');
  X.restore();
  if (!off) ui.buttons.push({ id, x, y, w, h });
}

// ---------------------------------------------------------------- cached layers
const panelCache = new WeakMap();
function panelCanvases(build) {
  let c = panelCache.get(build);
  if (!c) {
    c = [0, 1].map((side) => {
      const cv = document.createElement('canvas');
      cv.width = PANEL_W; cv.height = PANEL_H;
      paintPanel(cv.getContext('2d'), build, side);
      return cv;
    });
    panelCache.set(build, c);
  }
  return c;
}
const thumbCache = new Map();
function thumb(seed, i) {
  const key = seed + ':' + i;
  if (!thumbCache.has(key)) thumbCache.set(key, panelCanvases(buildTwins(i, seed))[0]);
  return thumbCache.get(key);
}

let wallCanvas = null;
function wallLayer() {
  if (wallCanvas) return wallCanvas;
  wallCanvas = document.createElement('canvas');
  wallCanvas.width = W; wallCanvas.height = H;
  const prev = X;
  X = wallCanvas.getContext('2d');
  X.fillStyle = PAL.wall; X.fillRect(0, 0, W, H);
  // damask lattice
  X.strokeStyle = PAL.wallLight; X.lineWidth = 1.5;
  for (let y = 0; y < H; y += 48) for (let x = ((y / 48) % 2) * 24; x < W; x += 48) {
    X.beginPath(); X.moveTo(x, y - 14); X.lineTo(x + 10, y); X.lineTo(x, y + 14); X.lineTo(x - 10, y); X.closePath(); X.stroke();
    disc(x, y, 2.2, PAL.wallLight);
    disc(x + 24, y + 24, 1.4, '#183c36');
  }
  // picture rail
  X.fillStyle = '#0f2925'; X.fillRect(0, 86, W, 3);
  for (const [i, p] of PANELS.entries()) {
    drawFrame(p);
    drawPlaque(p.x + p.w / 2, PLAQUE_Y, i === 0 ? 'ORIGINAL' : 'RESTORED COPY');
    // hanging wires to rail
    X.strokeStyle = '#8a7350'; X.lineWidth = 1.5;
    X.beginPath(); X.moveTo(p.x + 80, p.y - FRAME); X.lineTo(p.x + p.w / 2, 88); X.lineTo(p.x + p.w - 80, p.y - FRAME); X.stroke();
    disc(p.x + p.w / 2, 88, 4, PAL.brass, '#3a2a10', 1.5);
  }
  X = prev;
  return wallCanvas;
}

function drawFrame(p) {
  const f = FRAME, x = p.x - f, y = p.y - f, w = p.w + 2 * f, h = p.h + 2 * f;
  X.fillStyle = 'rgba(0,0,0,0.38)'; X.fillRect(x + 7, y + 9, w, h);
  rr(x, y, w, h, 3, PAL.brass, '#3a2a10', 3);
  rr(x + 4, y + 4, w - 8, h - 8, 2, null, PAL.brassLight, 2);
  rr(x + f - 6, y + f - 6, p.w + 12, p.h + 12, 2, PAL.brassDark, '#3a2a10', 2);
  // bead row
  for (let bx = x + 24; bx < x + w - 20; bx += 14) { disc(bx, y + 11, 2.4, PAL.brassLight, PAL.brassDark, 1); disc(bx, y + h - 11, 2.4, PAL.brassLight, PAL.brassDark, 1); }
  for (let by = y + 24; by < y + h - 20; by += 14) { disc(x + 11, by, 2.4, PAL.brassLight, PAL.brassDark, 1); disc(x + w - 11, by, 2.4, PAL.brassLight, PAL.brassDark, 1); }
  // corner rosettes
  for (const [cx, cy] of [[x + 11, y + 11], [x + w - 11, y + 11], [x + 11, y + h - 11], [x + w - 11, y + h - 11]]) {
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; disc(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7, 4, PAL.brass, '#3a2a10', 1.2); }
    disc(cx, cy, 5, PAL.coral, '#5a1d0c', 1.5);
  }
  // top cartouche
  const mx = x + w / 2;
  X.beginPath(); X.ellipse(mx, y + 6, 34, 13, 0, 0, TAU); X.fillStyle = PAL.brass; X.fill(); X.strokeStyle = '#3a2a10'; X.lineWidth = 2; X.stroke();
  X.beginPath(); X.ellipse(mx, y + 6, 26, 8, 0, 0, TAU); X.strokeStyle = PAL.brassLight; X.lineWidth = 1.2; X.stroke();
  disc(mx, y + 6, 4, PAL.coral, '#5a1d0c', 1.2);
  X.strokeStyle = '#0d1f1c'; X.lineWidth = 2; X.strokeRect(p.x - 1, p.y - 1, p.w + 2, p.h + 2);
}

function drawPlaque(cx, y, label) {
  const w = 230, h = 30, x = cx - w / 2;
  rr(x + 2, y + 4, w, h, 5, 'rgba(0,0,0,0.4)');
  rr(x, y, w, h, 5, PAL.brass, '#3a2a10', 2);
  rr(x + 4, y + 4, w - 8, h - 8, 3, null, PAL.brassLight, 1);
  disc(x + 12, y + h / 2, 3, PAL.brassDark, '#3a2a10', 1);
  disc(x + w - 12, y + h / 2, 3, PAL.brassDark, '#3a2a10', 1);
  X.save(); X.font = `bold 14px ${FONT_DISPLAY}`; X.letterSpacing = '3px';
  txt(label, cx, y + h / 2 + 1, X.font, '#3a2a10', 'center', 'middle'); X.restore();
}

// ---------------------------------------------------------------- panels, markers
function drawPanels(g, fx, now, dim) {
  const cvs = panelCanvases(g.build);
  for (let i = 0; i < 2; i++) {
    const p = PANELS[i];
    const sh = fx.shake[i] > 0 ? Math.sin(now * 70) * 7 * (fx.shake[i] / 0.35) : 0;
    X.save();
    X.beginPath(); X.rect(p.x, p.y, p.w, p.h); X.clip();
    X.drawImage(cvs[i], p.x + sh, p.y);
    if (!dim) drawMarkers(g, p, sh, now);
    if (dim) { X.fillStyle = `rgba(8,22,19,${dim})`; X.fillRect(p.x, p.y, p.w, p.h); }
    X.restore();
  }
}

function drawMarkers(g, p, sh, now) {
  const diffs = g.build.diffs;
  for (let i = 0; i < diffs.length; i++) {
    if (!g.found[i]) continue;
    const d = diffs[i];
    const age = g.time - g.foundAt[i];
    const k = 1 + 0.55 * (1 - ease(age / 0.3));
    const r = clamp(d.r, 18, 40) * k;
    const mx = p.x + d.x + sh, my = p.y + d.y;
    X.globalAlpha = 0.5 * Math.min(1, age / 0.3 + 0.2);
    ring(mx, my, r + 7, PAL.cream, 4);
    X.globalAlpha = 0.35;
    ring(mx, my, r - 6, '#1d1a16', 2);
    X.globalAlpha = 1;
    magnifier(mx, my, r, { lensAlpha: 0.14, dotR: 5.5 });
  }
  if (g.hint && !g.found[g.hint.diff]) {
    const d = diffs[g.hint.diff];
    for (let k = 0; k < 3; k++) {
      const ph = (g.hint.t * 1.3 + k / 3) % 1;
      X.globalAlpha = 1 - ph;
      ring(p.x + d.x + sh, p.y + d.y, d.r * (0.5 + ph * 1.5), '#5a1d0c', 6);
      ring(p.x + d.x + sh, p.y + d.y, d.r * (0.5 + ph * 1.5), k % 2 ? PAL.cream : PAL.coral, 3.5);
    }
    X.globalAlpha = 1;
  }
}

function drawEffects(fx) {
  for (const c of fx.crosses) {
    const a = clamp(c.life / c.max, 0, 1), s = 14 + (1 - a) * 6;
    X.globalAlpha = a;
    X.lineCap = 'round';
    for (const [col, lw] of [['#2a2a2a', 9], ['#b9b6ad', 5]]) {
      X.strokeStyle = col; X.lineWidth = lw;
      X.beginPath(); X.moveTo(c.x - s, c.y - s); X.lineTo(c.x + s, c.y + s); X.moveTo(c.x + s, c.y - s); X.lineTo(c.x - s, c.y + s); X.stroke();
    }
  }
  for (const q of fx.particles) {
    X.globalAlpha = clamp(q.life / q.max, 0, 1);
    const r = q.size;
    X.beginPath();
    X.moveTo(q.x, q.y - r); X.lineTo(q.x + r * 0.3, q.y - r * 0.3); X.lineTo(q.x + r, q.y); X.lineTo(q.x + r * 0.3, q.y + r * 0.3);
    X.lineTo(q.x, q.y + r); X.lineTo(q.x - r * 0.3, q.y + r * 0.3); X.lineTo(q.x - r, q.y); X.lineTo(q.x - r * 0.3, q.y - r * 0.3);
    X.closePath(); X.fillStyle = q.col; X.fill();
  }
  for (const l of fx.labels) {
    X.globalAlpha = clamp(l.life / l.max * 1.6, 0, 1);
    const f = `bold ${l.big ? 30 : 20}px ${FONT_UI}`;
    X.font = f; X.textAlign = 'center'; X.textBaseline = 'middle'; X.lineJoin = 'round';
    X.strokeStyle = '#2a1d08'; X.lineWidth = 5; X.strokeText(l.text, l.x, l.y);
    X.fillStyle = l.col; X.fillText(l.text, l.x, l.y);
  }
  X.globalAlpha = 1;
}

// ---------------------------------------------------------------- HUD
function drawHud(g, ui, now) {
  X.fillStyle = PAL.wallDark; X.fillRect(0, 0, W, HUD_H);
  X.fillStyle = PAL.brass; X.fillRect(0, HUD_H - 3, W, 3);
  X.fillStyle = '#3a2a10'; X.fillRect(0, HUD_H, W, 1);
  // scene name
  txt('SCENE ' + (g.sceneIndex + 1) + ' OF ' + CAMPAIGN.length, 24, 22, `bold 11px ${FONT_UI}`, PAL.brass);
  txt(g.build.name, 24, 48, `italic bold 23px ${FONT_DISPLAY}`, PAL.cream);
  // counter
  const n = foundCount(g), tot = totalDiffs(g), rem = tot - n;
  const parts = [[String(n), PAL.brassLight], [' of ' + tot + ' found', PAL.cream], ['  —  ', PAL.grey], [rem + ' remain', rem ? PAL.coral : PAL.sage]];
  X.font = `bold 25px ${FONT_UI}`;
  const widths = parts.map(([s]) => X.measureText(s).width);
  const tw = widths.reduce((a, b) => a + b, 0);
  const plateW = Math.max(tw, (tot - 1) * 22 + 16) + 44;
  rr(640 - plateW / 2, 4, plateW, HUD_H - 10, 10, '#081a17', PAL.brassDark, 1.5);
  rr(640 - plateW / 2 + 3, 7, plateW - 6, HUD_H - 16, 8, null, 'rgba(201,151,63,0.25)', 1);
  let cx = 640 - tw / 2;
  parts.forEach(([s, col], i) => { txt(s, cx, 30, `bold 25px ${FONT_UI}`, col); cx += widths[i]; });
  // pips
  const gap = 22, px0 = 640 - ((tot - 1) * gap) / 2;
  for (let i = 0; i < tot; i++) {
    const x = px0 + i * gap, y = 45;
    if (i < n) { disc(x, y, 7, PAL.brass, '#3a2a10', 1.5); disc(x, y, 2.8, PAL.coral); }
    else { ring(x, y, 6, '#4f8a7f', 2); disc(x, y, 1.6, '#4f8a7f'); }
  }
  // score
  txt('SCORE', 940, 22, `bold 11px ${FONT_UI}`, PAL.brass);
  txt(displayScore(g).toLocaleString('en-US'), 940, 48, `bold 24px ${FONT_UI}`, PAL.cream);
  // streak
  const hot = g.mult > 1;
  flame(1062, 34, 1.2, hot);
  txt('STREAK', 1078, 22, `bold 11px ${FONT_UI}`, PAL.brass);
  txt('x' + g.mult, 1078, 48, `bold 24px ${FONT_UI}`, hot ? PAL.coral : '#9a9a90');
  // hints
  txt('HINTS', 1160, 22, `bold 11px ${FONT_UI}`, PAL.brass);
  for (let i = 0; i < CAMPAIGN[g.sceneIndex].hints; i++) {
    const on = i < g.hintsLeft;
    magnifier(1166 + i * 30, 40, 8, { thin: true, alpha: on ? 1 : 0.3, dotR: 2.5, lens: on });
  }
  drawClock(g, now);
}

function drawClock(g, now) {
  const b = CLOCK_BAR;
  const frac = clamp(g.timeLeft / g.timeLimit, 0, 1);
  const urgent = g.timeLeft < RULES.urgentSec && g.mode !== 'complete';
  const pulse = urgent ? 0.5 + 0.5 * Math.sin(now * 9) : 0;
  const bx = b.x + 24, bw = b.w - 84;
  // clock icon
  disc(b.x + 8, b.y + b.h / 2, 11, urgent ? PAL.coral : PAL.cream, '#3a2a10', 2);
  X.strokeStyle = '#3a2a10'; X.lineWidth = 2; X.lineCap = 'round';
  X.beginPath(); X.moveTo(b.x + 8, b.y + b.h / 2); X.lineTo(b.x + 8, b.y - 1); X.moveTo(b.x + 8, b.y + b.h / 2); X.lineTo(b.x + 14, b.y + b.h / 2 + 2); X.stroke();
  rr(bx, b.y, bw, b.h, 6, '#0b1d1a', '#3a2a10', 2);
  if (frac > 0) {
    const col = urgent ? PAL.coral : frac < 0.4 ? PAL.brass : PAL.sage;
    rr(bx + 2, b.y + 2, Math.max(8, (bw - 4) * frac), b.h - 4, 4, col);
    X.globalAlpha = 0.35; rr(bx + 4, b.y + 3, Math.max(4, (bw - 8) * frac), 2.5, 1.2, '#ffffff'); X.globalAlpha = 1;
    if (urgent) { X.globalAlpha = 0.25 + pulse * 0.5; rr(bx - 3, b.y - 3, bw + 6, b.h + 6, 8, null, PAL.coral, 3); X.globalAlpha = 1; }
  }
  const s = Math.ceil(g.timeLeft);
  const label = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  const size = urgent ? 17 + pulse * 3 : 17;
  txt(label, b.x + b.w + 4, b.y + b.h / 2 + 1, `bold ${size.toFixed(1)}px ${FONT_UI}`, urgent ? PAL.coral : PAL.cream, 'right', 'middle');
}

function drawBottom(g, ui) {
  const y = BOTTOM_Y;
  X.fillStyle = PAL.wallDark; X.fillRect(0, y, W, H - y);
  X.fillStyle = PAL.brass; X.fillRect(0, y, W, 3);
  X.fillStyle = '#3a2a10'; X.fillRect(0, y + 3, W, 1);
  // campaign dots
  txt('GALLERY PROGRESS', 40, y + 26, `bold 11px ${FONT_UI}`, PAL.brass);
  const dx = 66;
  X.strokeStyle = '#2f5d55'; X.lineWidth = 3; X.beginPath(); X.moveTo(56, y + 52); X.lineTo(56 + dx * 3, y + 52); X.stroke();
  for (let i = 0; i < CAMPAIGN.length; i++) {
    const x = 56 + i * dx, cy = y + 52;
    const done = g.progress.stars[i] > 0, cur = i === g.sceneIndex && g.mode !== 'title' && g.mode !== 'select';
    const locked = i >= g.progress.unlocked;
    disc(x, cy, 11, done ? PAL.brass : locked ? '#1c3b36' : PAL.wall, cur ? PAL.coral : '#3a2a10', cur ? 3 : 2);
    if (done) disc(x, cy, 3.5, PAL.coral);
    txt(String(i + 1), x, cy + 1, `bold 11px ${FONT_UI}`, done ? '#2a1d08' : locked ? '#4f6f68' : PAL.cream, 'center', 'middle');
    for (let s = 0; s < 3; s++) {
      X.fillStyle = s < g.progress.stars[i] ? PAL.brassLight : '#2f5d55';
      X.beginPath(); X.arc(x - 8 + s * 8, cy + 20, 2.4, 0, TAU); X.fill();
    }
  }
  // controls hint
  txt('Click a difference on either painting  ·  Arrows + Enter to mark', 330, y + 38, `14px ${FONT_UI}`, PAL.cream);
  txt('H hint  ·  P pause  ·  R restart  ·  M mute  ·  Esc scenes', 330, y + 60, `14px ${FONT_UI}`, '#9fb8b2');
  // buttons
  const bw = 108, bh = 42, by = y + 26;
  let bx = W - 24 - 4 * bw - 3 * 10;
  const play = g.mode === 'play';
  button(ui, 'hint', bx, by, bw, bh, 'Hint (' + g.hintsLeft + ')', { disabled: !play || g.hintsLeft <= 0 }); bx += bw + 10;
  button(ui, 'pause', bx, by, bw, bh, g.mode === 'paused' ? 'Resume' : 'Pause', { disabled: !(play || g.mode === 'paused') }); bx += bw + 10;
  button(ui, 'restart', bx, by, bw, bh, 'Restart'); bx += bw + 10;
  button(ui, 'mute', bx, by, bw, bh, ui.muted ? 'Unmute' : 'Mute');
}

// ---------------------------------------------------------------- overlays
function dim(a = 0.62) { X.fillStyle = `rgba(6,18,16,${a})`; X.fillRect(0, 0, W, H); }

function card(x, y, w, h) {
  X.fillStyle = 'rgba(0,0,0,0.45)'; X.fillRect(x + 8, y + 10, w, h);
  rr(x, y, w, h, 6, PAL.paper, '#3a2a10', 3);
  rr(x + 8, y + 8, w - 16, h - 16, 4, null, PAL.brass, 2);
  rr(x + 13, y + 13, w - 26, h - 26, 3, null, 'rgba(201,151,63,0.5)', 1);
  for (const [cx, cy] of [[x + 8, y + 8], [x + w - 8, y + 8], [x + 8, y + h - 8], [x + w - 8, y + h - 8]]) disc(cx, cy, 6, PAL.brass, '#3a2a10', 1.5);
}

function titleScreen(g, ui, now) {
  dim(0.58);
  X.fillStyle = 'rgba(6,18,16,0.55)'; X.fillRect(0, 150, W, 500);
  X.fillStyle = PAL.brass; X.fillRect(0, 150, W, 2); X.fillRect(0, 648, W, 2);
  const bob = Math.sin(now * 2) * 3;
  magnifier(640, 212 + bob, 40, { lensAlpha: 0.25, dotR: 8 });
  X.save();
  X.font = `bold 104px ${FONT_DISPLAY}`; X.textAlign = 'center'; X.textBaseline = 'alphabetic';
  X.lineJoin = 'round'; X.strokeStyle = '#3a2a10'; X.lineWidth = 10; X.strokeText(GAME_NAME, 640, 370);
  X.fillStyle = PAL.brass; X.fillText(GAME_NAME, 640, 370);
  X.fillStyle = PAL.cream; X.fillText(GAME_NAME, 640, 366);
  X.restore();
  txt('— ' + GAME_SUBTITLE + ' —', 640, 412, `italic 30px ${FONT_DISPLAY}`, PAL.brassLight, 'center');
  txt('Twin paintings have drifted apart. As the travelling restorer, mark every place', 640, 458, `18px ${FONT_UI}`, PAL.cream, 'center');
  txt('where the copy differs from the original — before the gallery clock runs out.', 640, 482, `18px ${FONT_UI}`, PAL.cream, 'center');
  txt('Mouse: click a difference   ·   Keys: arrows move the lens, Enter marks, H hint, P pause, M mute', 640, 518, `14px ${FONT_UI}`, '#a9c2bc', 'center');
  button(ui, 'start', 640 - 230, 552, 220, 56, 'Begin Restoring', { primary: true });
  button(ui, 'select', 640 + 10, 552, 220, 56, 'Scene Select');
  txt('Four commissions  ·  38 differences  ·  three hints per painting', 640, 634, `italic 15px ${FONT_DISPLAY}`, '#c9b98f', 'center');
}

function selectScreen(g, ui, now) {
  dim(0.72);
  shadowTxt('Choose a Commission', 640, 82, `bold 44px ${FONT_DISPLAY}`, PAL.cream);
  txt('Each restored painting unlocks the next room of the gallery', 640, 112, `italic 17px ${FONT_DISPLAY}`, PAL.brassLight, 'center');
  const cw = 262, ch = 390, gap = 26, x0 = 640 - (4 * cw + 3 * gap) / 2, y0 = 160;
  const next = Math.min(g.progress.unlocked - 1, CAMPAIGN.length - 1);
  for (let i = 0; i < CAMPAIGN.length; i++) {
    const c = CAMPAIGN[i], x = x0 + i * (cw + gap), y = y0;
    const locked = i >= g.progress.unlocked;
    const isNext = i === next && g.progress.stars[i] === 0 && !locked;
    const hover = ui.hover === 'card' + i;
    if (isNext) { X.globalAlpha = 0.5 + 0.3 * Math.sin(now * 4); rr(x - 8, y - 8, cw + 16, ch + 16, 10, null, PAL.coral, 5); X.globalAlpha = 1; }
    card(x, y + (hover && !locked ? -4 : 0), cw, ch);
    const yy = y + (hover && !locked ? -4 : 0);
    // framed thumbnail
    const tw = 220, th = 204, tx = x + (cw - tw) / 2, ty = yy + 24;
    rr(tx - 9, ty - 9, tw + 18, th + 18, 3, PAL.brass, '#3a2a10', 2.5);
    rr(tx - 4, ty - 4, tw + 8, th + 8, 2, PAL.brassDark, null);
    X.drawImage(thumb(g.seed, i), tx, ty, tw, th);
    for (const [cx, cy] of [[tx - 5, ty - 5], [tx + tw + 5, ty - 5], [tx - 5, ty + th + 5], [tx + tw + 5, ty + th + 5]]) disc(cx, cy, 4, PAL.coral, '#5a1d0c', 1);
    if (locked) {
      X.fillStyle = 'rgba(10,24,22,0.72)'; X.fillRect(tx, ty, tw, th);
      const lx = tx + tw / 2, ly = ty + th / 2;
      X.beginPath(); X.arc(lx, ly - 10, 15, Math.PI, 0); X.strokeStyle = PAL.brass; X.lineWidth = 6; X.stroke();
      rr(lx - 22, ly - 10, 44, 34, 5, PAL.brass, '#3a2a10', 2);
      disc(lx, ly + 4, 4, '#3a2a10');
    }
    txt('No. ' + (i + 1), x + cw / 2, ty + th + 36, `bold 12px ${FONT_UI}`, PAL.brassDark, 'center');
    txt(c.name, x + cw / 2, ty + th + 60, `bold 19px ${FONT_DISPLAY}`, '#2a1d08', 'center');
    txt(c.diffs + ' differences  ·  ' + Math.floor(c.time / 60) + ':' + String(c.time % 60).padStart(2, '0') + ' clock', x + cw / 2, ty + th + 82, `13px ${FONT_UI}`, '#5a4a30', 'center');
    for (let s = 0; s < 3; s++) star(x + cw / 2 - 30 + s * 30, ty + th + 110, 11, s < g.progress.stars[i]);
    const best = g.progress.best[i];
    txt(locked ? 'Locked — restore No. ' + i + ' first' : isNext ? 'NEXT COMMISSION' : best ? 'Best ' + best.toLocaleString('en-US') : 'Unrestored', x + cw / 2, ty + th + 142, `bold 12px ${FONT_UI}`, locked ? '#7a6a50' : isNext ? PAL.coral : '#5a4a30', 'center');
    if (!locked) ui.buttons.push({ id: 'card' + i, x, y, w: cw, h: ch });
  }
  button(ui, 'title', 640 - 100, 584, 200, 46, 'Back to Title');
}

function completeScreen(g, ui) {
  dim(0.5);
  const r = g.result, w = 520, h = 440, x = 640 - w / 2, y = 150;
  card(x, y, w, h);
  txt(r.final ? 'The Last Painting is Restored!' : 'Painting Restored!', 640, y + 56, `bold 32px ${FONT_DISPLAY}`, '#2a1d08', 'center');
  txt(g.build.name, 640, y + 84, `italic 17px ${FONT_DISPLAY}`, PAL.brassDark, 'center');
  for (let s = 0; s < 3; s++) star(640 - 60 + s * 60, y + 128, s === 1 ? 26 : 22, s < r.stars);
  let ly = y + 186;
  for (const [label, v] of r.lines) {
    txt(label, x + 56, ly, `16px ${FONT_UI}`, '#3a2d18');
    txt((v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toLocaleString('en-US'), x + w - 56, ly, `bold 16px ${FONT_UI}`, v < 0 ? '#b0401f' : '#2a1d08', 'right');
    X.fillStyle = 'rgba(122,90,40,0.3)'; X.fillRect(x + 56, ly + 8, w - 112, 1);
    ly += 30;
  }
  txt('Scene total', x + 56, ly + 10, `bold 19px ${FONT_DISPLAY}`, '#2a1d08');
  txt(r.total.toLocaleString('en-US'), x + w - 56, ly + 10, `bold 22px ${FONT_UI}`, PAL.coral, 'right');
  const by = y + h - 76;
  button(ui, 'next', x + 30, by, 170, 48, r.final ? 'Unveil Gallery' : 'Next Scene', { primary: true });
  button(ui, 'replay', x + 212, by, 130, 48, 'Replay');
  button(ui, 'scenes', x + 354, by, 136, 48, 'Scene Select');
}

function timeoutScreen(g, ui) {
  dim(0.55);
  const w = 480, h = 300, x = 640 - w / 2, y = 230;
  card(x, y, w, h);
  txt('The Gallery is Closing', 640, y + 64, `bold 32px ${FONT_DISPLAY}`, '#2a1d08', 'center');
  txt('The clock ran out with ' + remaining(g) + ' difference' + (remaining(g) === 1 ? '' : 's') + ' unrestored.', 640, y + 104, `17px ${FONT_UI}`, '#3a2d18', 'center');
  txt('You found ' + foundCount(g) + ' of ' + totalDiffs(g) + '. The curator grants you another try.', 640, y + 132, `italic 16px ${FONT_DISPLAY}`, PAL.brassDark, 'center');
  disc(640, y + 172, 18, PAL.coral, '#5a1d0c', 2);
  X.strokeStyle = '#fff6e8'; X.lineWidth = 3; X.beginPath(); X.moveTo(640, y + 172); X.lineTo(640, y + 160); X.moveTo(640, y + 172); X.lineTo(649, y + 176); X.stroke();
  button(ui, 'retry', x + 60, y + h - 80, 170, 50, 'Retry Scene', { primary: true });
  button(ui, 'scenes', x + 250, y + h - 80, 170, 50, 'Scene Select');
}

function pauseScreen(g, ui) {
  dim(0.55);
  const w = 420, h = 280, x = 640 - w / 2, y = 240;
  card(x, y, w, h);
  txt('Paused', 640, y + 66, `bold 40px ${FONT_DISPLAY}`, '#2a1d08', 'center');
  txt('The clock is stopped. ' + remaining(g) + ' differences remain.', 640, y + 102, `16px ${FONT_UI}`, '#3a2d18', 'center');
  button(ui, 'resume', x + 110, y + 128, 200, 48, 'Resume', { primary: true });
  button(ui, 'restart', x + 40, y + 194, 160, 44, 'Restart');
  button(ui, 'scenes', x + 220, y + 194, 160, 44, 'Scene Select');
}

function victoryScreen(g, ui, now) {
  dim(0.66);
  const w = 640, h = 520, x = 640 - w / 2, y = 130;
  card(x, y, w, h);
  txt('The Twin Gallery is Restored', 640, y + 62, `bold 36px ${FONT_DISPLAY}`, '#2a1d08', 'center');
  txt('Every copy now matches its original. The curator bows.', 640, y + 92, `italic 17px ${FONT_DISPLAY}`, PAL.brassDark, 'center');
  // medallion
  const mx = 640, my = y + 176;
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU + now * 0.2; disc(mx + Math.cos(a) * 58, my + Math.sin(a) * 58, 9, PAL.brass, '#3a2a10', 1.5); }
  disc(mx, my, 56, PAL.brass, '#3a2a10', 3);
  disc(mx, my, 46, PAL.coral, '#5a1d0c', 2);
  txt(grade(g), mx, my + 4, `bold 58px ${FONT_DISPLAY}`, '#fff6e8', 'center', 'middle');
  txt('GRADE', mx, my + 76, `bold 12px ${FONT_UI}`, PAL.brassDark, 'center');
  let ly = y + 290;
  for (let i = 0; i < CAMPAIGN.length; i++) {
    txt(CAMPAIGN[i].name, x + 70, ly, `17px ${FONT_DISPLAY}`, '#2a1d08');
    for (let s = 0; s < 3; s++) star(x + 380 + s * 26, ly - 6, 10, s < g.progress.stars[i]);
    txt(g.progress.best[i].toLocaleString('en-US'), x + w - 70, ly, `bold 16px ${FONT_UI}`, '#2a1d08', 'right');
    ly += 30;
  }
  X.fillStyle = PAL.brass; X.fillRect(x + 70, ly - 14, w - 140, 2);
  txt('Total score', x + 70, ly + 14, `bold 20px ${FONT_DISPLAY}`, '#2a1d08');
  txt(campaignTotal(g).toLocaleString('en-US'), x + w - 70, ly + 14, `bold 24px ${FONT_UI}`, PAL.coral, 'right');
  button(ui, 'again', x + 120, y + h - 74, 190, 50, 'Play Again', { primary: true });
  button(ui, 'scenes', x + 330, y + h - 74, 190, 50, 'Scene Select');
}

// ---------------------------------------------------------------- cursor
function drawCursor(g, ui) {
  const m = ui.mouse;
  const playing = g.mode === 'play';
  if (playing && ui.kbd.active) {
    const p = PANELS[ui.kbd.panel], o = PANELS[1 - ui.kbd.panel];
    X.setLineDash([5, 5]); X.globalAlpha = 0.6; ring(o.x + ui.kbd.x, o.y + ui.kbd.y, 26, PAL.cream, 2); X.setLineDash([]); X.globalAlpha = 1;
    magnifier(p.x + ui.kbd.x, p.y + ui.kbd.y, 26, { lensAlpha: 0.1, thin: true, dotR: 3.5 });
  }
  if (!m.inside) return;
  let over = -1;
  for (let i = 0; i < 2; i++) { const p = PANELS[i]; if (m.x >= p.x && m.x < p.x + p.w && m.y >= p.y && m.y < p.y + p.h) over = i; }
  if (playing && over >= 0 && !ui.kbd.active) {
    const p = PANELS[over], o = PANELS[1 - over];
    X.save(); X.beginPath(); X.rect(o.x, o.y, o.w, o.h); X.clip();
    X.setLineDash([5, 5]); X.globalAlpha = 0.55; ring(o.x + m.x - p.x, o.y + m.y - p.y, 26, PAL.cream, 2); X.setLineDash([]); X.globalAlpha = 1;
    X.restore();
    magnifier(m.x, m.y, 26, { lensAlpha: 0.1, thin: true, dotR: 3.5 });
  } else if (!ui.kbd.active || !playing) {
    magnifier(m.x, m.y, 9, { thin: true, dotR: 2.6, lensAlpha: 0.3 });
  }
}

// ---------------------------------------------------------------- main entry
export function render(ctx, g, fx, ui, now) {
  X = ctx;
  ui.buttons = [];
  ctx.drawImage(wallLayer(), 0, 0);
  X = ctx;
  const m = g.mode;
  const backdrop = m === 'title' || m === 'select' || m === 'victory';
  drawPanels(g, fx, now, backdrop ? 0.0 : 0);
  if (!backdrop) {
    drawEffects(fx);
    drawHud(g, ui, now);
  } else {
    X.fillStyle = PAL.wallDark; X.fillRect(0, 0, W, HUD_H);
    X.fillStyle = PAL.brass; X.fillRect(0, HUD_H - 3, W, 3);
    txt(GAME_NAME.toUpperCase() + '  ·  ' + GAME_SUBTITLE.toUpperCase(), 640, 38, `bold 16px ${FONT_DISPLAY}`, PAL.brassLight, 'center', 'middle');
  }
  drawBottom(g, ui);
  if (m === 'title') titleScreen(g, ui, now);
  else if (m === 'select') selectScreen(g, ui, now);
  else if (m === 'complete') completeScreen(g, ui);
  else if (m === 'timeout') timeoutScreen(g, ui);
  else if (m === 'paused') pauseScreen(g, ui);
  else if (m === 'victory') victoryScreen(g, ui, now);
  drawCursor(g, ui);
}

/** Which registered button contains canvas point (x, y), or null. */
export function buttonAt(ui, x, y) {
  for (let i = ui.buttons.length - 1; i >= 0; i--) {
    const b = ui.buttons[i];
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return b.id;
  }
  return null;
}
