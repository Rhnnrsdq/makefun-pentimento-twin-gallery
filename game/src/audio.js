// Tiny WebAudio synth: created on the first user gesture, no audio files.
let ctx = null;
let master = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}

export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.02);
}
export const toggleMute = () => (setMuted(!muted), muted);

function tone(freq, start, dur, { type = 'sine', vol = 0.3, slide = 0, attack = 0.01 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

const semis = (base, n) => base * Math.pow(2, n / 12);

export const sfx = {
  /** Rising two-note chime; pitch climbs with the streak. */
  find(streak = 1) {
    const base = semis(523.25, Math.min(10, (streak - 1) * 2));
    tone(base, 0, 0.18, { type: 'triangle', vol: 0.32 });
    tone(semis(base, 7), 0.09, 0.32, { type: 'triangle', vol: 0.3 });
    tone(semis(base, 19), 0.09, 0.25, { type: 'sine', vol: 0.08 });
  },
  wrong() {
    tone(140, 0, 0.22, { type: 'sawtooth', vol: 0.18, slide: -70 });
    tone(90, 0, 0.26, { type: 'sine', vol: 0.35, slide: -40 });
  },
  hint() {
    for (let i = 0; i < 6; i++) tone(semis(880, [0, 4, 7, 12, 16, 19][i]), i * 0.05, 0.3, { type: 'sine', vol: 0.1 });
  },
  tick(sec) {
    tone(sec <= 3 ? 1320 : 990, 0, 0.05, { type: 'square', vol: 0.06 });
  },
  fanfare() {
    [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => tone(semis(392, n), i * 0.09, 0.4, { type: 'triangle', vol: 0.22 }));
    tone(semis(392, 24), 0.7, 0.9, { type: 'sine', vol: 0.2 });
  },
  timeout() {
    [0, -3, -7].forEach((n, i) => tone(semis(330, n), i * 0.18, 0.4, { type: 'triangle', vol: 0.2 }));
  },
  click() {
    tone(660, 0, 0.05, { type: 'square', vol: 0.05 });
  },
};
