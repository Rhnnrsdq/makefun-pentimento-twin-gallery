// Node check for Pentimento's pure modules (random, scenes, game). Run: node tools/check-spot.mjs
import { CAMPAIGN, PANELS, RULES } from '../game/src/config.js';
import { makeRng, hashSeed, seedFromSearch } from '../game/src/random.js';
import { buildTwins, hitTest, KINDS } from '../game/src/scenes.js';
import {
  createGame, startScene, markAt, useHint, tick, locate, foundCount, starsFor,
} from '../game/src/game.js';

let checks = 0;
let failures = 0;
function ok(cond, msg) {
  checks++;
  if (!cond) {
    failures++;
    if (failures <= 25) console.error('FAIL: ' + msg);
  }
}

// Determinism of the RNG and seeds.
{
  const a = makeRng(42), b = makeRng(42);
  let same = true;
  for (let i = 0; i < 100; i++) if (a.next() !== b.next()) same = false;
  ok(same, 'rng is deterministic');
  ok(seedFromSearch('?shot=cover&seed=7', 1) === 7, 'seed parsed from URL');
  ok(hashSeed(1, 'a') !== hashSeed(1, 'b'), 'hashSeed separates streams');
}

const typeCounts = {};
let diffTotal = 0;
for (let seed = 1; seed <= 30; seed++) {
  for (let s = 0; s < CAMPAIGN.length; s++) {
    const camp = CAMPAIGN[s];
    const b1 = buildTwins(s, seed), b2 = buildTwins(s, seed);
    const tag = `seed ${seed} scene ${camp.id}`;
    ok(JSON.stringify(b1) === JSON.stringify(b2), `${tag}: build deterministic`);
    ok(b1.diffs.length === camp.diffs, `${tag}: ${b1.diffs.length} diffs, campaign says ${camp.diffs}`);
    ok(b1.left.every((it) => KINDS[it.kind]), `${tag}: all kinds known`);
    ok(b1.left.every((it) => !it.hidden), `${tag}: left panel untouched`);
    diffTotal += b1.diffs.length;
    for (const d of b1.diffs) typeCounts[d.type] = (typeCounts[d.type] || 0) + 1;

    // Every difference hit-tests at its own centre, on both panels (via screen coordinates).
    for (let i = 0; i < b1.diffs.length; i++) {
      const d = b1.diffs[i];
      ok(hitTest(b1.diffs, d.x, d.y, 0) === i, `${tag}: diff ${i} (${d.type} ${d.kind}) hit at own centre`);
      for (let p = 0; p < 2; p++) {
        const at = locate(PANELS[p].x + d.x, PANELS[p].y + d.y);
        ok(at && at.panel === p && hitTest(b1.diffs, at.x, at.y, 0) === i, `${tag}: diff ${i} hit on panel ${p}`);
      }
    }

    // Marking all differences completes the scene; hints never point at found ones.
    const g = createGame(seed);
    startScene(g, s);
    const order = makeRng(seed * 31 + s).shuffle(g.build.diffs.map((_, i) => i));
    let hintsOk = true;
    for (let k = 0; k < order.length; k++) {
      tick(g, 3.5);
      if (k % 3 === 1 && g.hintsLeft > 0) {
        const h = useHint(g);
        if (h && g.found[h.diff]) hintsOk = false;
      }
      const d = g.build.diffs[order[k]];
      const r = markAt(g, k % 2, d.x, d.y);
      ok(r && r.kind === 'find', `${tag}: mark ${k} finds`);
      ok(g.mult >= 1 && g.mult <= RULES.maxMult, `${tag}: multiplier in range`);
    }
    ok(hintsOk, `${tag}: hints point at unfound differences`);
    ok(foundCount(g) === camp.diffs && g.mode === 'complete', `${tag}: marking all completes (mode ${g.mode})`);
    ok(g.result && g.result.stars >= 1 && g.result.stars <= 3, `${tag}: stars in range`);
    ok(g.result && g.result.total >= 0 && Number.isFinite(g.result.total), `${tag}: score in range`);
    ok(g.progress.unlocked >= Math.min(CAMPAIGN.length, s + 2), `${tag}: next scene unlocked`);

    // A wrong mark costs time and breaks the streak.
    const w = createGame(seed);
    startScene(w, s);
    const d0 = w.build.diffs[0];
    markAt(w, 0, d0.x, d0.y);
    markAt(w, 1, w.build.diffs[1].x, w.build.diffs[1].y);
    ok(w.streak === 2, `${tag}: streak builds`);
    let miss = null;
    for (let y = 8; y < 512 && !miss; y += 9) {
      for (let x = 8; x < 552; x += 9) {
        if (hitTest(w.build.diffs, x, y, RULES.hitTolerance) < 0) { miss = [x, y]; break; }
      }
    }
    const before = w.timeLeft;
    const r = markAt(w, 1, miss[0], miss[1]);
    ok(r && r.kind === 'wrong', `${tag}: off-difference mark is wrong`);
    ok(Math.abs(before - w.timeLeft - RULES.wrongPenaltySec) < 1e-9, `${tag}: wrong mark costs ${RULES.wrongPenaltySec}s`);
    ok(w.streak === 0 && w.mult === 1, `${tag}: wrong mark breaks streak`);
    ok(markAt(w, 0, d0.x, d0.y).kind === 'already', `${tag}: re-marking a found difference is harmless`);

    // Hints exhaust and only ever target unfound differences.
    let allHintsOk = true;
    while (w.hintsLeft > 0) {
      const h = useHint(w);
      if (!h || w.found[h.diff]) allHintsOk = false;
    }
    ok(allHintsOk && useHint(w) === null, `${tag}: hints limited and valid`);

    // Running out of time ends the scene.
    tick(w, 1000);
    ok(w.mode === 'timeout' && w.timeLeft === 0, `${tag}: clock runs out to timeout`);
  }
}

for (let t = 0; t <= 200; t += 7) for (let m = 0; m < 6; m++) for (let h = 0; h < 4; h++) {
  const st = starsFor(t, 150, m, h);
  ok(st >= 1 && st <= 3, 'starsFor range');
}

const types = Object.entries(typeCounts).map(([k, v]) => `${k}:${v}`).join(' ');
console.log(`check-spot: ${checks - failures}/${checks} checks passed, ${failures} failed; 30 seeds x ${CAMPAIGN.length} scenes, ${diffTotal} differences (${types})`);
process.exit(failures ? 1 : 0);
