// Seeded randomness. Every random choice in the game flows through makeRng so a given
// ?seed= always produces the same twin paintings and the same staged screenshots.

/** mulberry32: small, fast, good-enough 32-bit PRNG. Returns floats in [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a over any parts, so (seed, 'attic', 3) gives an independent stream per purpose. */
export function hashSeed(...parts) {
  let h = 2166136261 >>> 0;
  for (const p of parts) {
    const s = String(p);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    h ^= 0x2f;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeRng(seed) {
  const next = mulberry32(seed);
  const rng = {
    next,
    range: (a, b) => a + (b - a) * next(),
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    sign: () => (next() < 0.5 ? -1 : 1),
    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    /** entries: [[value, weight], ...] */
    weighted(entries) {
      let total = 0;
      for (const [, w] of entries) total += w;
      let r = next() * total;
      for (const [v, w] of entries) {
        r -= w;
        if (r < 0) return v;
      }
      return entries[entries.length - 1][0];
    },
  };
  return rng;
}

/** Read a URL query parameter from a search string (no DOM needed). */
export function queryParam(search, key) {
  const m = new RegExp('[?&]' + key + '=([^&#]*)').exec(search || '');
  return m ? decodeURIComponent(m[1]) : null;
}

/** ?seed=N from a search string, or the fallback when absent or malformed. */
export function seedFromSearch(search, fallback) {
  const v = queryParam(search, 'seed');
  if (v !== null && /^-?\d+$/.test(v)) return Number(v) >>> 0;
  if (v) return hashSeed(v);
  return fallback >>> 0;
}
