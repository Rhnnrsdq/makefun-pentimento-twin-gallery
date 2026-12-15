// Per-kind item painters and scene backgrounds. Flat-shaded shapes with darker outlines;
// the only gradients are the sky washes inside panels. Item space: origin at the item anchor.
import { PANEL_W, PANEL_H, shade } from './config.js';
import { KINDS } from './scenes.js';

let C = null; // active 2D context while painting
const TAU = Math.PI * 2;
const OUT = 0.5; // outline darkness

function path(pts) {
  C.beginPath();
  C.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) C.lineTo(pts[i], pts[i + 1]);
  C.closePath();
}
function fs(fill, lw = 2, stroke) {
  C.fillStyle = fill;
  C.fill();
  if (lw > 0) {
    C.lineWidth = lw;
    C.strokeStyle = stroke || shade(fill, -OUT);
    C.stroke();
  }
}
const poly = (pts, fill, lw, stroke) => { path(pts); fs(fill, lw, stroke); };
function rect(x, y, w, h, fill, lw, stroke) { C.beginPath(); C.rect(x, y, w, h); fs(fill, lw, stroke); }
function rrect(x, y, w, h, r, fill, lw, stroke) { C.beginPath(); C.roundRect(x, y, w, h, r); fs(fill, lw, stroke); }
function circ(x, y, r, fill, lw, stroke) { C.beginPath(); C.arc(x, y, r, 0, TAU); fs(fill, lw, stroke); }
function ell(x, y, rx, ry, fill, lw, stroke, rot = 0) { C.beginPath(); C.ellipse(x, y, rx, ry, rot, 0, TAU); fs(fill, lw, stroke); }
function line(x1, y1, x2, y2, col, lw = 2) {
  C.beginPath(); C.moveTo(x1, y1); C.lineTo(x2, y2);
  C.strokeStyle = col; C.lineWidth = lw; C.lineCap = 'round'; C.stroke();
}
/** Union of circles with a single clean outline (clouds, foliage). */
function blob(circles, fill, lw = 2.5) {
  C.strokeStyle = shade(fill, -0.35);
  C.lineWidth = lw * 2;
  for (const [x, y, r] of circles) { C.beginPath(); C.arc(x, y, r, 0, TAU); C.stroke(); }
  C.fillStyle = fill;
  for (const [x, y, r] of circles) { C.beginPath(); C.arc(x, y, r, 0, TAU); C.fill(); }
}
function glow(x, y, r, col, a = 0.25) {
  C.globalAlpha = a; circ(x, y, r, col, 0); C.globalAlpha = a * 0.6; circ(x, y, r * 0.6, col, 0); C.globalAlpha = 1;
}
function leaf(x, y, len, w, rot, fill) { ell(x, y, len, w, fill, 1.5, undefined, rot); line(x - Math.cos(rot) * len * 0.8, y - Math.sin(rot) * len * 0.8, x + Math.cos(rot) * len * 0.8, y + Math.sin(rot) * len * 0.8, shade(fill, -0.3), 1); }
function star4(x, y, r, col) {
  path([x, y - r, x + r * 0.28, y - r * 0.28, x + r, y, x + r * 0.28, y + r * 0.28, x, y + r, x - r * 0.28, y + r * 0.28, x - r, y, x - r * 0.28, y - r * 0.28]);
  fs(col, 0);
}

const WOOD = '#8a5a3b';
const IRON = '#2a3133';
const LEAF = '#5f9a5c';

// ---------------------------------------------------------------- item painters
const P = {
  sun(it) {
    C.fillStyle = shade(it.color, 0.3);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      path([Math.cos(a - 0.12) * 32, Math.sin(a - 0.12) * 32, Math.cos(a) * 46, Math.sin(a) * 46, Math.cos(a + 0.12) * 32, Math.sin(a + 0.12) * 32]);
      fs(shade(it.color, 0.25), 1.5);
    }
    circ(0, 0, 29, it.color, 2.5);
    C.beginPath(); C.arc(0, 0, 21, 3.6, 4.6); C.strokeStyle = shade(it.color, 0.55); C.lineWidth = 3; C.stroke();
  },
  cloud(it) {
    blob([[-30, 6, 18], [-8, -6, 24], [18, -2, 20], [36, 8, 14], [4, 10, 18]], it.color);
    C.beginPath(); C.moveTo(-40, 20); C.lineTo(46, 20); C.strokeStyle = shade(it.color, -0.12); C.lineWidth = 2; C.stroke();
  },
  lighthouse(it) {
    C.save();
    poly([-22, 90, 22, 90, 15, -70, -15, -70], '#f3e9d2', 2.5);
    path([-22, 90, 22, 90, 15, -70, -15, -70]); C.clip();
    const bands = it.stripe ? [[-66, -38], [-6, 22], [54, 90]] : [[-38, -10], [22, 50]];
    for (const [a, b] of bands) rect(-30, a, 60, b - a, it.color, 0);
    C.restore();
    poly([-22, 90, 22, 90, 15, -70, -15, -70], 'rgba(0,0,0,0)', 2.5, '#4a3a2e');
    rrect(-6, 64, 12, 26, [6, 6, 0, 0], '#4a3a2e', 1.5);
    rrect(-4, -2, 8, 12, 3, '#2f4a5c', 1.5);
    rrect(-4, -50, 8, 12, 3, '#2f4a5c', 1.5);
    rect(-24, -80, 48, 9, '#3b3330', 2);
    for (let x = -20; x <= 20; x += 8) line(x, -80, x, -88, '#3b3330', 1.5);
    line(-24, -88, 24, -88, '#3b3330', 2);
    C.globalAlpha = 0.28;
    poly([-6, -100, -150, -130, -150, -70], '#fff3c4', 0);
    C.globalAlpha = 1;
    rect(-12, -106, 24, 26, '#f6d77a', 2, '#3b3330');
    line(0, -106, 0, -80, '#3b3330', 1.5);
    poly([-16, -106, 16, -106, 0, -124], shade(it.color, -0.15), 2);
    circ(0, -126, 3, '#3b3330', 0);
  },
  house(it) {
    const roofs = ['#7a3b2e', '#3d5a6c', '#5c4a3a'];
    const roof = roofs[it.variant % 3];
    rect(10, -46, 9, 20, '#8a6a58', 1.5);
    rect(8, -48, 13, 4, '#5c4a3a', 1.5);
    rect(-24, -20, 48, 44, it.color, 2);
    poly([-30, -18, 0, -46, 30, -18], roof, 2);
    for (let y = -36; y < -18; y += 6) line(-26 + (y + 46) * 0.2, y, 26 - (y + 46) * 0.2, y, shade(roof, -0.25), 1);
    rect(-16, 4, 10, 20, shade(it.color, -0.45), 1.5);
    circ(-8, 14, 1.2, '#e7c27a', 0);
    const win = (x, y) => {
      rect(x, y, 13, 12, '#f6e3a8', 1.5, shade(it.color, -0.55));
      line(x + 6.5, y, x + 6.5, y + 12, shade(it.color, -0.55), 1.2);
      line(x, y + 6, x + 13, y + 6, shade(it.color, -0.55), 1.2);
      rect(x - 1, y + 12, 15, 2.5, '#f3e9d2', 1);
    };
    win(4, -10);
    if (it.stripe) win(-17, -14); else circ(-10, -8, 4, '#f6e3a8', 1.5, shade(it.color, -0.55));
  },
  boat(it) {
    const sails = ['#f3e9d2', '#e8d9b5', '#f6c9a0'];
    const sail = sails[it.variant % 3];
    line(0, 2, 0, -84, '#4a3a2e', 3);
    poly([0, -84, 0, -74, 16, -79], '#e4572e', 1.2);
    C.save();
    path([3, -76, 3, -8, 42, -10]);
    fs(sail, 2);
    C.clip();
    if (it.stripe) { rect(0, -40, 50, 9, '#e4572e', 0); rect(0, -24, 50, 5, '#5b84ae', 0); }
    else rect(0, -36, 50, 6, '#5b84ae', 0);
    C.restore();
    poly([3, -76, 3, -8, 42, -10], 'rgba(0,0,0,0)', 2, shade(sail, -0.5));
    poly([-3, -66, -3, -8, -30, -8], shade(sail, -0.06), 2);
    poly([-46, 0, 46, 0, 36, 18, -38, 18], it.color, 2.5);
    line(-44, 4, 44, 4, '#f3e9d2', 2.5);
    for (const x of [-22, -8, 6]) circ(x, 10, 2, shade(it.color, -0.5), 0);
    C.globalAlpha = 0.45;
    for (let i = 0; i < 3; i++) line(-34 + i * 6, 24 + i * 5, 30 - i * 8, 24 + i * 5, '#f3e9d2', 1.5);
    C.globalAlpha = 1;
  },
  gulls(it) {
    for (let i = 0; i < it.count; i++) {
      const [x, y] = KINDS.gulls.unit(i);
      C.beginPath();
      C.moveTo(x - 11, y + 2);
      C.quadraticCurveTo(x - 5, y - 7, x, y);
      C.quadraticCurveTo(x + 5, y - 7, x + 11, y + 2);
      C.strokeStyle = '#3b4148'; C.lineWidth = 3; C.lineCap = 'round'; C.stroke();
      C.strokeStyle = '#f7f2e6'; C.lineWidth = 1.2; C.stroke();
    }
  },
  crates(it) {
    for (let i = 0; i < it.count; i++) {
      const x = i * 28;
      rect(x - 13, -26, 26, 26, it.color, 2);
      rect(x - 13, -26, 26, 4, shade(it.color, 0.15), 1);
      line(x - 10, -3, x + 10, -21, shade(it.color, -0.35), 2);
      line(x - 13, -13, x + 13, -13, shade(it.color, -0.35), 1);
      circ(x - 9, -18, 1, shade(it.color, -0.6), 0);
    }
  },
  lamppost(it) {
    ell(0, 40, 12, 4, IRON, 0);
    rect(-6, 28, 12, 12, IRON, 1.5, '#111');
    rect(-2.5, -36, 5, 66, IRON, 1.2, '#111');
    line(0, -36, 10, -40, IRON, 2);
    glow(0, -52, 30, it.color, 0.22);
    poly([-9, -40, 9, -40, 12, -62, -12, -62], it.color, 2, IRON);
    line(0, -40, 0, -62, IRON, 1.2);
    poly([-15, -62, 15, -62, 0, -74], IRON, 1.5, '#111');
    circ(0, -76, 2.5, IRON, 0);
  },
  buoy(it) {
    ell(0, 4, 18, 5, '#4b74a0', 1.5, '#2f4a6c');
    C.save();
    path([-12, 4, 12, 4, 6, -22, -6, -22]); fs(it.color, 2); C.clip();
    const band = it.color === '#f3e9d2' ? '#e4572e' : '#f3e9d2';
    rect(-14, -12, 28, 5, band, 0);
    if (it.stripe) rect(-14, -3, 28, 4, band, 0);
    C.restore();
    line(0, -22, 0, -32, '#3b3330', 2);
    circ(0, -34, 3, '#e8b04a', 1.2);
  },
  barrel(it) {
    rrect(-14, -34, 28, 34, 7, it.color, 2);
    for (const x of [-7, 0, 7]) line(x, -32, x, -2, shade(it.color, -0.3), 1);
    const hoops = it.stripe ? [-28, -17, -6] : [-27, -7];
    for (const y of hoops) line(-14, y, 14, y, '#4a4a4a', 2.5);
    ell(0, -34, 12, 3, shade(it.color, 0.2), 1.5);
  },
  rope(it) {
    for (let i = 0; i < 4; i++) ell(0, -6 + i * 0.5, 22 - i * 5, 8 - i * 1.6, i % 2 ? shade(it.color, 0.15) : it.color, 2);
    line(18, -4, 30, 2, shade(it.color, -0.35), 3);
  },
  roundwindow(it) {
    circ(0, 0, 84, it.color, 3);
    for (let a = 0; a < 16; a++) circ(Math.cos((a / 16) * TAU) * 77, Math.sin((a / 16) * TAU) * 77, 2, shade(it.color, 0.25), 0);
    C.save();
    C.beginPath(); C.arc(0, 0, 70, 0, TAU); C.clip();
    const g = C.createLinearGradient(0, -70, 0, 70);
    g.addColorStop(0, '#8fb3cf'); g.addColorStop(1, '#f6d2a8');
    C.fillStyle = g; C.fillRect(-72, -72, 144, 144);
    circ(30, 30, 16, '#f7d58a', 0);
    C.fillStyle = '#5d6f80';
    path([-72, 72, -72, 30, -50, 30, -50, 14, -36, 14, -36, 30, -10, 30, -4, 20, 10, 40, 40, 40, 40, 24, 56, 24, 56, 44, 72, 44, 72, 72]); C.fill();
    for (const [x, y] of [[-44, 22], [-30, 36], [46, 34]]) rect(x, y, 4, 5, '#f6d77a', 0);
    C.restore();
    circ(0, 0, 70, 'rgba(0,0,0,0)', 3, shade(it.color, -0.5));
    const bar = shade(it.color, -0.2);
    rect(-3, -70, 6, 140, bar, 1.5);
    rect(-70, -3, 140, 6, bar, 1.5);
    if (it.stripe) { C.beginPath(); C.arc(0, 0, 38, 0, TAU); C.strokeStyle = bar; C.lineWidth = 5; C.stroke(); }
    circ(0, 0, 7, it.color, 2);
  },
  picture(it) {
    rect(-28, -22, 56, 44, it.color, 2.5);
    rect(-21, -15, 42, 30, '#f3e9d2', 1.5);
    C.save(); C.beginPath(); C.rect(-21, -15, 42, 30); C.clip();
    rect(-21, -15, 42, 30, it.stripe ? '#3d4f7a' : '#a9c6dc', 0);
    if (it.stripe) { circ(10, -6, 5, '#f3e3a6', 0); } else circ(10, -6, 5, '#f2b04a', 0);
    poly([-21, 15, -8, -2, 4, 10, 12, 2, 21, 15], it.variant ? '#7fae7a' : '#5f8a6a', 1.2);
    C.restore();
    for (const [x, y] of [[-28, -22], [28, -22], [-28, 22], [28, 22]]) circ(x, y, 3, shade(it.color, 0.3), 1);
  },
  gear(it) {
    C.beginPath();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      const r = i % 2 ? 18 : 23;
      C.lineTo(Math.cos(a - 0.08) * r, Math.sin(a - 0.08) * r);
      C.lineTo(Math.cos(a + 0.08) * r, Math.sin(a + 0.08) * r);
    }
    C.closePath(); fs(it.color, 2);
    circ(0, 0, 11, shade(it.color, 0.2), 1.5);
    circ(0, 0, 4, '#3b3330', 0);
  },
  jar(it) {
    C.save();
    rrect(-11, -30, 22, 30, 6, '#dbe7e2', 2, '#5d6f6a');
    C.beginPath(); C.roundRect(-11, -30, 22, 30, 6); C.clip();
    rect(-12, -18, 24, 20, it.color, 0);
    for (const [x, y] of [[-5, -12], [4, -8], [-2, -4]]) circ(x, y, 2, shade(it.color, 0.3), 0);
    C.restore();
    rrect(-11, -30, 22, 30, 6, 'rgba(0,0,0,0)', 2, '#5d6f6a');
    rect(-7, -16, 14, 8, '#f3e9d2', 1);
    rrect(-9, -36, 18, 7, 2, '#a8743d', 1.5);
    line(-7, -26, -7, -20, '#ffffff', 2);
  },
  books(it) {
    for (let i = 0; i < it.count; i++) {
      const h = 24 + ((i * 7) % 4) * 3;
      const col = shade(it.color, ((i * 3) % 5 - 2) * 0.14);
      const x = i * 11;
      rect(x, -h, 10, h, col, 1.5);
      line(x + 1.5, -h + 4, x + 8.5, -h + 4, '#e7c27a', 1.5);
      if (it.stripe) line(x + 1.5, -7, x + 8.5, -7, '#e7c27a', 1.5);
      else circ(x + 5, -h / 2, 1.5, '#e7c27a', 0);
    }
  },
  globe(it) {
    ell(0, -2, 12, 3, '#7d5a22', 1.5);
    line(0, -2, 0, -8, '#7d5a22', 3);
    C.beginPath(); C.arc(0, -27, 23, 2.1, 5.5); C.strokeStyle = '#c9973f'; C.lineWidth = 3; C.stroke();
    circ(0, -27, 18, it.color, 2);
    C.save(); C.beginPath(); C.arc(0, -27, 18, 0, TAU); C.clip();
    blob([[-6, -34, 7], [-10, -26, 6], [6, -20, 5]], '#7fae7a', 0.8);
    blob([[10, -36, 4]], '#7fae7a', 0.8);
    C.restore();
    line(-6, -44, 6, -10, '#7d5a22', 1.5);
  },
  candle(it) {
    ell(0, 0, 12, 4, '#c9973f', 1.5);
    rrect(-5, -24, 10, 24, 2, it.color, 1.5);
    line(-2, -20, -2, -6, shade(it.color, 0.4), 1.5);
    glow(0, -30, 16, '#ffd98a', 0.25);
    C.beginPath(); C.moveTo(0, -38); C.quadraticCurveTo(5, -30, 0, -25); C.quadraticCurveTo(-5, -30, 0, -38); fs('#f2b04a', 1.2, '#c0632a');
    line(0, -24, 0, -27, '#3b3330', 1.2);
  },
  hourglass(it) {
    rect(-12, -34, 24, 5, it.color, 1.5);
    rect(-12, -3, 24, 5, it.color, 1.5);
    line(-9, -29, -9, -3, it.color, 2); line(9, -29, 9, -3, it.color, 2);
    poly([-7, -29, 7, -29, 1, -16, 7, -3, -7, -3, -1, -16], '#e6f0ee', 1.2, '#5d6f6a');
    const sand = '#e8b04a';
    if (it.stripe) { poly([-5, -27, 5, -27, 0, -18], sand, 0); poly([-3, -3, 3, -3, 0, -6], sand, 0); }
    else { poly([-2, -21, 2, -21, 0, -18], sand, 0); poly([-6, -3, 6, -3, 0, -11], sand, 0); }
    line(0, -16, 0, -8, sand, 1);
  },
  keys(it) {
    const n = it.count;
    rrect(-6, -6, n * 16 + 8, 10, 2, WOOD, 1.5);
    for (let i = 0; i < n; i++) {
      const x = i * 16 + 6;
      line(x, 0, x, 6, '#3b3330', 2);
      C.beginPath(); C.arc(x, 11, 5, 0, TAU); C.strokeStyle = shade(it.color, -0.3); C.lineWidth = 3; C.stroke();
      C.strokeStyle = it.color; C.lineWidth = 1.5; C.stroke();
      line(x, 16, x, 32, it.color, 3);
      line(x, 27, x + 4, 27, it.color, 2.5);
      line(x, 31, x + 5, 31, it.color, 2.5);
    }
  },
  clock(it) {
    const w = it.color;
    rect(-28, 80, 56, 30, shade(w, -0.1), 2);
    rect(-20, -40, 40, 120, w, 2);
    rrect(-12, -28, 24, 94, 10, '#2a1f1a', 1.5);
    line(0, -28, 0, 40, '#c9973f', 2);
    circ(0, 44, 9, '#c9973f', 2);
    circ(-2, 42, 3, '#e7c27a', 0);
    C.beginPath(); C.moveTo(-30, -40); C.lineTo(-30, -100); C.arc(0, -100, 30, Math.PI, 0); C.lineTo(30, -40); C.closePath(); fs(w, 2);
    circ(0, -75, 23, '#f3e9d2', 2, '#5c4a3a');
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      line(Math.cos(a) * 18, -75 + Math.sin(a) * 18, Math.cos(a) * 21, -75 + Math.sin(a) * 21, '#3b3330', i % 3 ? 1 : 2);
    }
    const [hr, mn] = it.stripe ? [2.75, 9] : [10.15, 2];
    const ha = (hr / 12) * TAU - Math.PI / 2, ma = (mn / 12) * TAU - Math.PI / 2;
    line(0, -75, Math.cos(ha) * 11, -75 + Math.sin(ha) * 11, '#2a1f1a', 2.5);
    line(0, -75, Math.cos(ma) * 17, -75 + Math.sin(ma) * 17, '#2a1f1a', 1.6);
    circ(0, -75, 2.4, '#c9973f', 0);
    circ(0, -128, 4, '#c9973f', 1.5);
    for (const x of [-24, 24]) rect(x - 3, -44, 6, 6, '#c9973f', 1);
  },
  lamp(it) {
    ell(0, 62, 16, 5, IRON, 1.5, '#111');
    line(0, 60, 0, -36, IRON, 3);
    C.beginPath(); C.moveTo(0, -36); C.quadraticCurveTo(2, -54, 14, -52); C.strokeStyle = IRON; C.lineWidth = 3; C.stroke();
    glow(14, -30, 34, '#ffd98a', 0.2);
    poly([4, -40, 28, -40, 22, -60, 8, -60], it.color, 2);
    line(6, -46, 26, -46, shade(it.color, -0.25), 1.2);
    circ(16, -38, 3, '#fff3c4', 1);
  },
  trunk(it) {
    rrect(-55, -20, 110, 50, 4, it.color, 2.5);
    C.beginPath(); C.moveTo(-55, -18); C.quadraticCurveTo(0, -44, 55, -18); C.closePath(); fs(shade(it.color, 0.12), 2.5);
    line(-55, -18, 55, -18, shade(it.color, -0.5), 2);
    const straps = it.stripe ? [-36, 0, 36] : [-30, 30];
    for (const x of straps) { rect(x - 5, -30, 10, 60, '#7a4a2e', 1.5); circ(x, 10, 2, '#c9973f', 0); }
    rrect(-7, -16, 14, 14, 2, '#c9973f', 1.5);
    circ(0, -10, 2, '#3b3330', 0);
    for (const [x, y] of [[-55, 30], [55, 30], [-55, -18], [55, -18]]) circ(x, y, 4, '#c9973f', 1.2);
  },
  rug(it) {
    ell(0, 0, 76, 24, it.color, 2.5);
    ell(0, 0, 60, 17, '#f3e9d2', 1.5);
    ell(0, 0, 50, 13, shade(it.color, 0.2), 1.5);
    if (it.stripe) for (let i = -2; i <= 2; i++) poly([i * 18, -6, i * 18 + 5, 0, i * 18, 6, i * 18 - 5, 0], '#c9973f', 1);
    else for (let i = -2; i <= 2; i++) circ(i * 18, 0, 3, '#c9973f', 1);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; line(Math.cos(a) * 76, Math.sin(a) * 24, Math.cos(a) * 82, Math.sin(a) * 27, shade(it.color, -0.3), 1.2); }
  },
  cat(it) {
    const c = it.color;
    C.beginPath(); C.moveTo(26, 6); C.quadraticCurveTo(40, 12, 22, 18); C.quadraticCurveTo(0, 22, -18, 14);
    C.strokeStyle = shade(c, -0.45); C.lineWidth = 9; C.lineCap = 'round'; C.stroke();
    C.strokeStyle = c; C.lineWidth = 6; C.stroke();
    ell(4, 0, 30, 17, c, 2);
    if (it.stripe) for (const x of [-4, 6, 16]) line(x, -15, x + 4, -6, shade(c, -0.35), 2.5);
    poly([-34, -14, -30, -27, -24, -16], c, 2);
    poly([-18, -16, -14, -28, -10, -15], c, 2);
    circ(-22, -6, 13, c, 2);
    poly([-31, -16, -29, -23, -26, -17], '#e7a0a0', 0);
    for (const x of [-27, -17]) { C.beginPath(); C.arc(x, -6, 3, 0.2, Math.PI - 0.2); C.strokeStyle = '#2a1f1a'; C.lineWidth = 1.4; C.stroke(); }
    circ(-22, -1, 1.5, '#c0605a', 0);
    C.fillStyle = shade(c, -0.5); C.font = 'italic bold 11px Georgia, serif'; C.fillText('z', -40, -26); C.font = 'italic bold 8px Georgia, serif'; C.fillText('z', -46, -34);
  },
  fern(it) {
    line(0, -8, -18, -200, '#3b3330', 1.2); line(0, -8, 18, -200, '#3b3330', 1.2);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.15 + (i / 6) * 0.7);
      const len = 26 + (i % 2) * 10;
      const ex = Math.cos(a) * len * 1.3, ey = Math.sin(a) * len + 8;
      C.beginPath(); C.moveTo(0, 0); C.quadraticCurveTo(ex * 0.6, -6, ex, ey);
      C.strokeStyle = shade(LEAF, -0.3); C.lineWidth = 4; C.stroke();
      C.strokeStyle = LEAF; C.lineWidth = 2.5; C.stroke();
      for (let k = 1; k < 4; k++) leaf(ex * k / 4 + 2, ey * k / 4 + (k > 1 ? 2 : -2), 5, 2.4, a, i % 2 ? LEAF : '#7fae7a');
    }
    C.beginPath(); C.arc(0, -4, 18, 0, Math.PI); C.closePath(); fs(it.color, 2);
    line(-17, 2, 17, 2, shade(it.color, -0.3), 1.2);
    line(-14, 8, 14, 8, shade(it.color, -0.3), 1.2);
  },
  butterfly(it) {
    const c = it.color;
    ell(-11, -6, 12, 8, c, 1.8, undefined, -0.6);
    ell(11, -6, 12, 8, c, 1.8, undefined, 0.6);
    ell(-8, 7, 7, 5, shade(c, 0.15), 1.5, undefined, 0.5);
    ell(8, 7, 7, 5, shade(c, 0.15), 1.5, undefined, -0.5);
    circ(-12, -8, 3, '#f3e9d2', 0); circ(12, -8, 3, '#f3e9d2', 0);
    if (it.stripe) { circ(-7, 7, 2, '#2a1f1a', 0); circ(7, 7, 2, '#2a1f1a', 0); }
    ell(0, 0, 2.5, 11, '#2a1f1a', 0);
    line(0, -10, -5, -18, '#2a1f1a', 1.2); line(0, -10, 5, -18, '#2a1f1a', 1.2);
  },
  birdhouse(it) {
    rect(-3, 0, 6, 100, WOOD, 1.5);
    rect(-14, -32, 28, 32, it.color, 2);
    poly([-19, -30, 0, -48, 19, -30], '#b5523b', 2);
    circ(0, -18, 5, '#2a1f1a', 0);
    if (it.stripe) circ(0, -27, 2.5, '#2a1f1a', 0);
    line(0, -9, 0, -5, WOOD, 2); line(-5, -6, 5, -6, WOOD, 2);
  },
  bench(it) {
    const c = it.color;
    for (const x of [-38, 38]) { line(x, -10, x, 28, IRON, 3); line(x - 4, 28, x + 4, 28, IRON, 3); }
    line(-38, -14, -36, -38, IRON, 3);
    line(38, -14, 36, -38, IRON, 3);
    const slats = it.stripe ? [-36, -29, -22] : [-34, -24];
    for (const y of slats) rrect(-44, y, 88, 5, 2, c, 1.5);
    rrect(-46, -10, 92, 7, 2, shade(c, 0.1), 1.5);
    C.beginPath(); C.arc(-38, -14, 6, Math.PI * 0.5, Math.PI * 1.5); C.strokeStyle = IRON; C.lineWidth = 2; C.stroke();
  },
  flowers(it) {
    ell((it.count - 1) * 9, 2, it.count * 10 + 8, 7, '#6b4a35', 2);
    for (let i = 0; i < it.count; i++) {
      const x = i * 18;
      line(x, 0, x, -18, '#4f7a4c', 2);
      leaf(x + 5, -8, 5, 2.4, -0.6, LEAF);
      const c = i % 2 ? shade(it.color, 0.15) : it.color;
      for (let p = 0; p < 5; p++) { const a = (p / 5) * TAU; circ(x + Math.cos(a) * 5, -24 + Math.sin(a) * 5, 4, c, 1.2); }
      circ(x, -24, 3, '#f2b04a', 1);
    }
  },
  fountain(it) {
    const s = it.color;
    ell(0, 0, 72, 18, shade(s, -0.1), 2.5);
    ell(0, -4, 62, 13, '#7aa6c8', 2, shade(s, -0.4));
    for (let i = -2; i <= 2; i++) C.globalAlpha = 0.6, line(i * 20 - 6, -4 + (i % 2) * 3, i * 20 + 6, -4 + (i % 2) * 3, '#cfe3f0', 1.5);
    C.globalAlpha = 1;
    rect(-72, -2, 144, 10, s, 0);
    C.beginPath(); C.moveTo(-72, 0); C.lineTo(-72, 10); C.ellipse(0, 10, 72, 16, 0, Math.PI, 0, true); C.lineTo(72, 0); fs(s, 2.5);
    for (let x = -60; x <= 60; x += 20) line(x, 6, x, 20 - Math.abs(x) / 10, shade(s, -0.2), 1);
    poly([-8, -2, 8, -2, 5, -50, -5, -50], s, 2);
    C.beginPath(); C.ellipse(0, -52, 30, 8, 0, 0, Math.PI); C.closePath(); fs(s, 2);
    ell(0, -54, 30, 6, '#7aa6c8', 2, shade(s, -0.4));
    poly([-4, -56, 4, -56, 2, -74, -2, -74], s, 1.5);
    circ(0, -77, 5, s, 1.5);
    const jets = it.stripe ? [-1, -0.45, 0.45, 1] : [-1, 1];
    for (const j of jets) {
      C.beginPath(); C.moveTo(0, -80); C.quadraticCurveTo(j * 24, -104, j * 30, -54);
      C.strokeStyle = '#9cc4e0'; C.lineWidth = 3; C.stroke();
      C.strokeStyle = '#e6f2fa'; C.lineWidth = 1; C.stroke();
    }
    for (const j of [-1, 1]) { C.beginPath(); C.moveTo(j * 28, -50); C.quadraticCurveTo(j * 44, -40, j * 50, -6); C.strokeStyle = '#9cc4e0'; C.lineWidth = 2.5; C.stroke(); }
  },
  pot(it) {
    const v = it.variant % 3;
    if (v === 0) {
      for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.1 + (i / 6) * 0.8); leaf(Math.cos(a) * 20, -26 + Math.sin(a) * 18, 15, 5, a, i % 2 ? LEAF : '#7fae7a'); }
    } else if (v === 1) {
      rrect(-7, -62, 14, 40, 7, '#6a9a5a', 2);
      rrect(-20, -48, 9, 20, 5, '#6a9a5a', 2); line(-11, -32, -7, -32, '#6a9a5a', 5);
      rrect(11, -54, 9, 18, 5, '#6a9a5a', 2); line(7, -40, 11, -40, '#6a9a5a', 5);
      for (const [x, y] of [[-3, -54], [3, -44], [-3, -34], [-16, -42], [15, -48]]) line(x - 2, y, x + 2, y, '#f3e9d2', 1);
      circ(0, -64, 4, '#e4572e', 1.2);
    } else {
      line(0, -24, -6, -58, '#4f7a4c', 2.5); line(0, -24, 10, -48, '#4f7a4c', 2.5);
      leaf(-8, -34, 9, 4, -2.2, LEAF); leaf(8, -32, 9, 4, -0.9, LEAF);
      for (const [x, y, c] of [[-6, -60, '#e4572e'], [10, -50, '#f2b04a']]) {
        for (let p = 0; p < 6; p++) { const a = (p / 6) * TAU; circ(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 4.5, c, 1.2); }
        circ(x, y, 3.5, '#f3e9d2', 1);
      }
    }
    poly([-16, 0, 16, 0, 20, -24, -20, -24], it.color, 2);
    rect(-22, -28, 44, 7, shade(it.color, 0.12), 2);
    if (it.stripe) { line(-18, -12, 18, -12, '#f3e9d2', 2); line(-17, -7, 17, -7, '#f3e9d2', 2); }
    else for (const x of [-8, 0, 8]) circ(x, -11, 1.8, shade(it.color, 0.4), 0);
  },
  can(it) {
    const c = it.color;
    C.beginPath(); C.moveTo(14, -20); C.lineTo(36, -38); C.strokeStyle = shade(c, -0.45); C.lineWidth = 7; C.stroke();
    C.strokeStyle = c; C.lineWidth = 4; C.stroke();
    ell(37, -39, 4, 6, c, 1.5, undefined, -0.8);
    C.beginPath(); C.arc(-18, -16, 10, Math.PI * 0.5, Math.PI * 1.5); C.strokeStyle = shade(c, -0.45); C.lineWidth = 5; C.stroke(); C.strokeStyle = c; C.lineWidth = 2.5; C.stroke();
    rrect(-18, -26, 34, 26, 4, c, 2);
    C.beginPath(); C.arc(0, -26, 14, Math.PI, 0); C.strokeStyle = shade(c, -0.45); C.lineWidth = 4; C.stroke();
    line(-14, -18, 12, -18, shade(c, 0.3), 2);
  },
  snail(it) {
    C.beginPath(); C.moveTo(-18, 0); C.lineTo(14, 0); C.quadraticCurveTo(22, -2, 20, -10); C.lineTo(10, -8); C.closePath(); fs('#c8bba0', 1.5);
    line(16, -8, 18, -18, '#8a7a60', 1.5); line(19, -8, 24, -16, '#8a7a60', 1.5);
    circ(18, -19, 1.6, '#3b3330', 0); circ(24, -17, 1.6, '#3b3330', 0);
    circ(-2, -10, 11, it.color, 2);
    C.beginPath(); for (let a = 0; a < 12; a += 0.2) { const r = 9 - a * 0.7; C.lineTo(-2 + Math.cos(a) * r, -10 + Math.sin(a) * r); }
    C.strokeStyle = shade(it.color, -0.45); C.lineWidth = 1.4; C.stroke();
  },
  moon(it) {
    glow(0, 0, 48, it.color, 0.12);
    const R = 28, d = R * 0.45, rr = Math.hypot(d, R);
    C.beginPath();
    C.arc(0, 0, R, Math.PI * 0.5, Math.PI * 1.5);
    C.arc(d, 0, rr, Math.atan2(-R, -d), Math.atan2(R, -d), true);
    C.closePath(); fs(it.color, 2);
    circ(-18, -8, 2.4, shade(it.color, -0.15), 0);
    circ(-20, 8, 3, shade(it.color, -0.15), 0);
  },
  lights(it) {
    C.beginPath(); C.moveTo(-14, -6);
    for (let i = 0; i < it.count; i++) { const x = i * 32; C.quadraticCurveTo(x - 16, 10, x, 0); }
    C.quadraticCurveTo((it.count - 1) * 32 + 12, 8, (it.count - 1) * 32 + 22, -6);
    C.strokeStyle = '#151c26'; C.lineWidth = 1.6; C.stroke();
    const cols = [it.color, '#e4572e', '#7fae7a', '#8fb3e0'];
    for (let i = 0; i < it.count; i++) {
      const x = i * 32, c = cols[i % 4];
      glow(x, 9, 13, c, 0.22);
      rect(x - 2.5, 0, 5, 4, '#3b3330', 0);
      ell(x, 9, 4.5, 6, c, 1.2);
      circ(x - 1.5, 7, 1.3, '#ffffff', 0);
    }
  },
  lanterns(it) {
    const n = it.count;
    C.beginPath(); C.moveTo(-14, -6); C.lineTo((n - 1) * 30 + 14, -6); C.strokeStyle = '#151c26'; C.lineWidth = 1.5; C.stroke();
    for (let i = 0; i < n; i++) {
      const [x, y] = KINDS.lanterns.unit(i);
      line(x, -6, x, y - 12, '#151c26', 1.2);
      glow(x, y, 22, '#ffb36b', 0.18);
      const c = i % 2 ? shade(it.color, 0.12) : it.color;
      ell(x, y, 10, 12, c, 2);
      for (const dx of [-5, 0, 5]) { C.beginPath(); C.ellipse(x, y, Math.abs(dx) + 0.5, 12, 0, 0, TAU); C.strokeStyle = shade(c, -0.3); C.lineWidth = 0.9; C.stroke(); }
      rect(x - 5, y - 14, 10, 3, '#2a1f1a', 0); rect(x - 5, y + 11, 10, 3, '#2a1f1a', 0);
      line(x, y + 14, x, y + 20, '#e7c27a', 1.5);
    }
  },
  stall(it) {
    const c = it.color;
    for (const x of [-72, 72]) rect(x - 3, -100, 6, 170, '#4a3426', 1.5);
    rect(-76, 0, 152, 64, WOOD, 2.5);
    for (let x = -60; x < 76; x += 19) line(x, 4, x, 62, shade(WOOD, -0.3), 1.2);
    rect(-80, -6, 160, 9, shade(WOOD, 0.15), 2);
    C.globalAlpha = 0.35; rect(-74, -70, 148, 64, '#ffd98a', 0); C.globalAlpha = 1;
    for (let i = 0; i < 8; i++) {
      const on = (i + (it.stripe ? 1 : 0)) % 2 === 0;
      const x = -82 + i * 20.5;
      poly([x + 3, -112, x + 23.5, -112, x + 20.5, -84, x, -84], on ? c : '#f3e9d2', 1.5, shade(c, -0.5));
      C.beginPath(); C.arc(x + 10.25, -84, 10.25, 0, Math.PI); C.closePath(); fs(on ? c : '#f3e9d2', 1.5, shade(c, -0.5));
    }
    line(-80, -112, 80, -112, shade(c, -0.5), 2.5);
  },
  sign(it) {
    const words = ['FRUIT', 'PLUMS', 'PEARS', 'TEA', 'SPICE'];
    line(-20, -12, -16, -30, '#2a1f1a', 1.2); line(20, -12, 16, -30, '#2a1f1a', 1.2);
    rrect(-34, -13, 68, 26, 4, it.color, 2.5);
    rrect(-30, -9, 60, 18, 3, 'rgba(0,0,0,0)', 1.2, '#e7c27a');
    C.fillStyle = '#f3e9d2'; C.font = 'bold 13px Georgia, serif'; C.textAlign = 'center'; C.textBaseline = 'middle';
    C.fillText(words[it.variant % words.length], 0, 1);
    C.textAlign = 'left'; C.textBaseline = 'alphabetic';
    if (it.stripe) for (const x of [-26, 26]) star4(x, 0, 4, '#e7c27a');
  },
  bicycle(it) {
    const c = it.color;
    for (const x of [-26, 26]) {
      C.beginPath(); C.arc(x, 0, 18, 0, TAU); C.strokeStyle = '#1d1a16'; C.lineWidth = 4; C.stroke();
      C.strokeStyle = '#4a4a4a'; C.lineWidth = 1.5; C.stroke();
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI; line(x + Math.cos(a) * 16, Math.sin(a) * 16, x - Math.cos(a) * 16, -Math.sin(a) * 16, '#9a9a9a', 0.7); }
      circ(x, 0, 2, '#3b3330', 0);
    }
    C.lineJoin = 'round';
    path([-26, 0, -4, 0, 16, -24, -10, -24]); C.strokeStyle = shade(c, -0.45); C.lineWidth = 6; C.stroke(); C.strokeStyle = c; C.lineWidth = 3.5; C.stroke();
    path([-4, 0, -12, -30, -10, -24]); C.strokeStyle = c; C.lineWidth = 3.5; C.stroke();
    line(16, -24, 26, 0, c, 3.5); line(16, -24, 13, -34, c, 3.5);
    line(9, -36, 19, -34, '#1d1a16', 3);
    ell(-13, -33, 8, 3, '#2a1f1a', 0);
    rrect(20, -40, 18, 12, 2, '#c9a56a', 1.5);
    circ(25, -42, 3, '#e4572e', 1); circ(31, -43, 3, '#f2b04a', 1);
  },
};

/** Paint one item (unless hidden) with its transform. */
export function paintItem(ctx, it) {
  if (it.hidden) return;
  const fn = P[it.kind];
  if (!fn) return;
  C = ctx;
  ctx.save();
  ctx.translate(it.x, it.y);
  ctx.scale(it.flip ? -it.s : it.s, it.s);
  ctx.lineJoin = 'round';
  fn(it);
  ctx.restore();
}

// ---------------------------------------------------------------- backgrounds
function sky(top, bottom, y0, y1) {
  const g = C.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  C.fillStyle = g; C.fillRect(0, y0, PANEL_W, y1 - y0);
}
const scat = (b, t) => b.scatter.filter((s) => s.t === t);

const BG = {
  harbour(b) {
    sky('#8fb0cf', '#f6c9a0', 0, 300);
    C.globalAlpha = 0.35; rect(0, 250, PANEL_W, 50, '#f7d7b0', 0); C.globalAlpha = 1;
    poly([0, 300, 0, 236, 40, 226, 90, 232, 140, 222, 200, 240, 250, 262, 260, 300], '#7fae7a', 2);
    poly([0, 300, 0, 270, 60, 262, 130, 270, 200, 276, 240, 300], '#6a9a66', 0);
    rect(0, 292, PANEL_W, 228, '#5b84ae', 0);
    rect(0, 292, PANEL_W, 6, '#7fa3c8', 0);
    for (const s of scat(b, 'wave')) {
      C.globalAlpha = 0.5 + s.v * 0.4;
      C.beginPath(); C.moveTo(s.x - s.w, s.y); C.quadraticCurveTo(s.x, s.y - 4, s.x + s.w, s.y);
      C.strokeStyle = s.v > 0.6 ? '#9dbbd8' : '#4a6f98'; C.lineWidth = 1.6; C.stroke();
    }
    C.globalAlpha = 0.8;
    for (const s of scat(b, 'glint')) line(s.x - s.w / 2, s.y, s.x + s.w / 2, s.y, '#f8dfb0', 1.5);
    C.globalAlpha = 1;
    poly([420, 300, 440, 270, 478, 262, 520, 266, 560, 278, 560, 312, 520, 322, 470, 318, 430, 312], '#7d7770', 2);
    poly([450, 300, 480, 286, 530, 292, 520, 312, 470, 310], '#948d84', 0);
    rect(0, 478, PANEL_W, 42, '#a39883', 2, '#5e564a');
    rect(0, 476, PANEL_W, 6, '#c2b79e', 1.5, '#5e564a');
    for (const s of scat(b, 'stone')) rrect(s.x - s.w / 2, s.y - 5, s.w, 10, 3, s.v > 0.5 ? '#b2a68e' : '#958a76', 1, '#6e6556');
    for (const x of [60, 300, 500]) { rect(x - 4, 466, 8, 12, '#3b3330', 1.5, '#1d1a16'); ell(x, 466, 6, 2.5, '#4a403a', 0); }
  },
  attic(b) {
    rect(0, 0, PANEL_W, 410, '#d9c7a0', 0);
    C.globalAlpha = 0.18;
    for (let x = 0; x < PANEL_W; x += 28) line(x, 0, x, 410, '#8a6a48', 1);
    C.globalAlpha = 1;
    for (const s of scat(b, 'crack')) { C.globalAlpha = 0.35; line(s.x, s.y, s.x + s.w * 0.6, s.y + s.w * 0.5, '#8a6a48', 1); line(s.x + s.w * 0.6, s.y + s.w * 0.5, s.x + s.w * 0.4, s.y + s.w, '#8a6a48', 1); C.globalAlpha = 1; }
    poly([0, 0, 120, 0, 0, 70], '#5a3d2b', 2);
    poly([560, 0, 440, 0, 560, 70], '#5a3d2b', 2);
    rect(0, 0, PANEL_W, 16, '#6b4a35', 2);
    C.globalAlpha = 0.55;
    for (let k = 0; k < 6; k++) { const a = (k / 5) * Math.PI * 0.5; line(4, 18, 4 + Math.cos(a) * 64, 18 + Math.sin(a) * 52, '#f7f2e6', 0.8); }
    for (const r of [18, 32, 46, 58]) {
      C.beginPath();
      for (let k = 0; k <= 5; k++) { const a = (k / 5) * Math.PI * 0.5; const rr = r * (k % 2 ? 0.92 : 1); C.lineTo(4 + Math.cos(a) * rr * 1.1, 18 + Math.sin(a) * rr * 0.9); }
      C.strokeStyle = '#f7f2e6'; C.lineWidth = 0.8; C.stroke();
    }
    C.globalAlpha = 1;
    line(36, 18, 36, 46, '#3b3330', 0.8); circ(36, 49, 3.2, '#2a1f1a', 0);
    for (const s of [-1, 1]) for (const dy of [-1, 1, 3]) line(36, 49, 36 + s * 5, 49 + dy, '#2a1f1a', 0.8);
    C.globalAlpha = 0.16; poly([214, 150, 346, 150, 470, 520, 90, 520], '#fff3c4', 0); C.globalAlpha = 1;
    for (const [y, x0, x1] of [[215, 18, 196], [300, 14, 200], [262, 356, 444]]) {
      rect(x0, y, x1 - x0, 8, '#7a4a2e', 2);
      for (const x of [x0 + 12, x1 - 12]) poly([x - 3, y + 8, x + 3, y + 8, x + 3, y + 22, x - 3, y + 12], '#5a3d2b', 1.2);
    }
    rect(196, 232, 168, 8, '#7a4a2e', 2);
    rect(0, 404, PANEL_W, 116, '#8a5a3b', 0);
    for (let y = 404; y < 520; y += 23) line(0, y, PANEL_W, y, '#6b4530', 2);
    for (let r = 0; r < 5; r++) for (let x = (r * 67) % 140; x < PANEL_W; x += 140) line(x, 404 + r * 23, x, 427 + r * 23, '#6b4530', 1.5);
    rect(0, 400, PANEL_W, 8, '#6b4530', 2, '#4a2f20');
    for (const s of scat(b, 'knot')) ell(s.x, s.y, s.w, s.w * 0.45, '#74492f', 1, '#5a3624');
    C.globalAlpha = 0.6;
    for (const s of scat(b, 'mote')) circ(s.x, s.y, s.w * 0.6, '#fff6d8', 0);
    C.globalAlpha = 1;
  },
  glasshouse(b) {
    sky('#b9d7e6', '#e7efe0', 0, 400);
    C.globalAlpha = 0.5;
    poly([0, 400, 0, 330, 80, 300, 170, 322, 280, 296, 390, 318, 480, 292, 560, 314, 560, 400], '#a8c8a0', 0);
    C.globalAlpha = 1;
    for (const s of scat(b, 'glint')) { C.globalAlpha = 0.45; line(s.x, s.y, s.x + s.w * 0.5, s.y - s.w, '#ffffff', 2); C.globalAlpha = 1; }
    const iron = '#2f4a44';
    C.strokeStyle = iron; C.lineWidth = 5;
    for (let i = 0; i < 4; i++) {
      const x0 = i * 140;
      C.beginPath(); C.moveTo(x0 + 4, 400); C.lineTo(x0 + 4, 120); C.arc(x0 + 70, 120, 66, Math.PI, 0); C.lineTo(x0 + 136, 400); C.stroke();
      C.lineWidth = 2;
      for (const dx of [35, 70, 105]) { const top = 120 - Math.sqrt(Math.max(0, 66 * 66 - (dx - 70) ** 2)); line(x0 + dx, top, x0 + dx, 400, iron, 2); }
      for (const y of [200, 290]) line(x0 + 4, y, x0 + 136, y, iron, 2);
      C.lineWidth = 5;
    }
    rect(0, 0, PANEL_W, 8, iron, 0);
    rect(0, 392, PANEL_W, 128, '#6b5040', 0);
    poly([200, 400, 360, 400, 420, 520, 140, 520], '#b8ab92', 2, '#6e6556');
    for (const s of scat(b, 'cobble')) {
      const t = (s.y - 400) / 120, left = 200 - 60 * t, right = 360 + 60 * t;
      const x = left + ((s.x - 170) / 220) * (right - left);
      ell(x, s.y, s.w, s.w * 0.45, s.v > 0.5 ? '#cbbfa6' : '#a99d85', 1, '#7d7262');
    }
    rect(0, 392, PANEL_W, 10, '#9a5a3c', 2, '#5e3524');
    for (let x = 0; x < PANEL_W; x += 24) line(x, 392, x, 402, '#5e3524', 1);
    for (const s of scat(b, 'leaf')) if (s.x < 170 || s.x > 400) leaf(s.x, s.y, s.w, s.w * 0.45, s.v * 6, s.v > 0.5 ? '#7fae7a' : '#9bb36a');
  },
  market(b) {
    sky('#141f36', '#34507a', 0, 410);
    for (const s of scat(b, 'star')) { C.globalAlpha = 0.5 + s.v * 0.5; if (s.w > 2.2) star4(s.x, s.y, s.w * 2, '#fff3c4'); else circ(s.x, s.y, s.w * 0.6, '#fff3c4', 0); }
    C.globalAlpha = 1;
    const roofs = [[0, 150, 90], [80, 128, 70], [150, 160, 80], [230, 118, 110], [340, 140, 70], [410, 112, 80], [490, 150, 70]];
    for (const [x, y, w] of roofs) { rect(x, y, w, 300, '#1f2c44', 2, '#121a2a'); poly([x - 4, y, x + w / 2, y - 22, x + w + 4, y], '#26354f', 2, '#121a2a'); }
    for (const s of scat(b, 'window')) rect(s.x, s.y, s.w, s.w * 1.3, s.v > 0.45 ? '#f6c96a' : '#2c3a55', 1, '#121a2a');
    const flags = ['#e4572e', '#f3e9d2', '#7fae7a', '#e8b04a', '#5b84ae'];
    C.beginPath(); C.moveTo(0, 96); C.quadraticCurveTo(280, 150, 560, 92); C.strokeStyle = '#0d1424'; C.lineWidth = 1.5; C.stroke();
    for (let i = 0; i < 22; i++) {
      const t = (i + 0.5) / 22, x = t * 560;
      const y = (1 - t) * (1 - t) * 96 + 2 * (1 - t) * t * 150 + t * t * 92;
      poly([x - 8, y, x + 8, y, x, y + 15], flags[i % 5], 1.2, '#0d1424');
    }
    rect(0, 400, PANEL_W, 120, '#3b3f4a', 0);
    for (const s of scat(b, 'cobble')) rrect(s.x - s.w / 2, s.y - s.w * 0.28, s.w, s.w * 0.56, 4, s.v > 0.5 ? '#555a66' : '#4a4e5a', 1, '#2b2e36');
    C.globalAlpha = 0.18; ell(280, 430, 260, 30, '#ffd98a', 0); C.globalAlpha = 1;
    rect(0, 398, PANEL_W, 6, '#5a5f6c', 1.5, '#2b2e36');
  },
};

/** Paint a full panel (background + items) of a twin build into ctx at the panel origin. */
export function paintPanel(ctx, build, side) {
  C = ctx;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, PANEL_W, PANEL_H); ctx.clip();
  ctx.lineJoin = 'round';
  BG[build.id](build);
  const items = side === 0 ? build.left : build.right;
  for (const it of items) paintItem(ctx, it);
  ctx.restore();
}

export { star4 as _star4 };
