/* Floe Hop checks (a Claude game, developer mode): the rules, bots at four skill levels, the pay, and the Finnish for every line.
   Run: node tools/clinic/hop_check.cjs   (add --bots to print what each bot scores and earns) */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '../../norppa/js');
const ctx = {}; ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data.js', 'claude-kit.js', 'hop.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
const PN = ctx.PN, H = PN.Hop, rndOf = PN.claudeRnd;

{ // a landing in the middle is a Perfect, Perfects in a row are worth more, a fish is 3 and breaks the streak, the edge is a plain landing
  const f = { w: 1.6, fish: 0.55 };
  assert.equal(H.judge(0, f), 'perfect'); assert.equal(H.judge(0.5, f), 'fish'); assert.equal(H.judge(-0.6, f), 'land'); assert.equal(H.judge(0.81, f), 'miss'); assert.equal(H.judge(-0.81, f), 'miss');
  const r = H.run({ rnd: rndOf(7) });
  const hopTo = (x) => { r.press(); let k = 0; while (Math.abs(r.landing() - x) > 0.02 && k++ < 2000) { r.step(0.001); } r.release(); for (let i = 0; i < 60; i++) r.step(0.01); };
  hopTo(r.next.x); assert.equal(r.score, 2); assert.equal(r.streak, 1);
  hopTo(r.next.x); assert.equal(r.score, 5, 'second Perfect in a row is worth 3');
  hopTo(r.next.x + r.next.w * 0.4); assert.equal(r.streak, 0); assert.equal(r.score, 6, 'an edge landing is a point');
  const before = r.score, at = r.sx, left = r.left;
  hopTo(r.next.x + r.next.w); assert.equal(r.mode, 'swim'); assert.equal(r.score, before); assert.equal(r.sx, at, 'back on the same floe after a splash');
  for (let i = 0; i < 200; i++) r.step(0.01);
  assert.equal(r.mode, 'stand'); assert.ok(left - r.left > H.T.swim, 'a splash costs the swim back');
  while (r.mode !== 'over') r.step(0.05);
  assert.equal(r.left, 0); assert.equal(r.press(), false, 'no hopping after the time is up');
  console.log('PASS: Floe Hop landings, Perfect streaks, edges, splashes and the clock.');
}
{ // the ring sweeps out and back; floes shrink and some drift later on; the first floes stay still so the tutorial is calm
  const r = H.run({ rnd: rndOf(3) }); r.press(); let max = 0, back = false;
  for (let i = 0; i < 300; i++) { r.step(0.01); max = Math.max(max, r.charge); if (max > 0.99 && r.charge < 0.5) back = true; }
  assert.ok(max > 0.99 && back, 'the ring comes back after reaching the far end');
  const rnd = rndOf(11); let x = 0, drift = 0, w1 = 0, w30 = 0;
  for (let n = 1; n <= 40; n++) { const f = H.floe(n, x, rnd, false); x = f.base; if (n < 4) assert.equal(f.drift, 0); if (n >= 20 && f.drift) drift++; if (n === 1) w1 = f.w; if (n === 30) w30 = f.w; assert.ok(f.base - 0 > 0); }
  assert.ok(drift >= 6, 'later floes drift'); assert.ok(w30 < w1 * 0.6, 'floes shrink');
  assert.ok(H.floe(1, 0, rndOf(1), true).w > H.floe(1, 0, rndOf(1), false).w, 'Mum Mode floes are bigger');
  console.log('PASS: the sweep bounces, floes shrink and start to drift, Mum Mode is kinder.');
}

/* Bots: each waits a moment on a floe, holds, and aims to let go when the ring crosses the middle of the next floe, but lets go
   early or late by a human amount (err, seconds). Looking ahead is fair: the ring and the floe both move in a way a player can see. */
function bot(err, think, seed) {
  const rnd = rndOf(seed), r = H.run({ rnd: rndOf(seed * 31 + 1) }), dt = 1 / 60;
  const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return (u - 3) / Math.sqrt(0.5); };
  let wait = think * (0.6 + rnd() * 0.8), plan = null;
  while (r.mode !== 'over') {
    if (r.mode === 'stand') { wait -= dt; if (wait <= 0) { r.press(); plan = null; } }
    else if (r.mode === 'charge') {
      if (plan == null) {   // find when the ring will cross the middle of the floe
        const n = r.next, P = H.sweep(r.hops, false); let c = r.charge, d = r.cdir, t = 0, prev = null;
        for (let i = 0; i < 400; i++) {
          const land = r.sx + H.T.minD + c * (H.T.maxD - H.T.minD), fx = n.drift ? n.base + n.drift * Math.sin(n.speed * (r.t + t) + n.phase) : n.x, s = Math.sign(land - fx);
          if (prev != null && s !== prev && t > 0.15) break;
          prev = s; t += 1 / 240; c += d * (1 / 240) / P; if (c >= 1) { c = 2 - c; d = -1; } if (c <= 0) { c = -c; d = 1; }
        }
        plan = r.t + Math.max(0.02, t + gauss() * err);
      }
      if (r.t >= plan) { r.release(); wait = think * (0.6 + rnd() * 0.8); }
    }
    r.step(dt);
  }
  return { score: r.score, hops: r.hops, perfects: r.perfects, misses: r.misses };
}
{
  const gm = PN.GAMES.hop, visit = (H.T.time + 2.25 + 1.4) / 60;   // the 3-2-1, the run, the ending
  const pay = (s) => Math.min(150, Math.round(gm.pay[0] * Math.pow(s, gm.pay[1])));
  const levels = [['new', 0.11, 0.9, 16], ['casual', 0.075, 0.55, 24], ['good', 0.05, 0.35, 31], ['expert', 0.032, 0.22, 37]];
  const rows = levels.map(([name, err, think, aim]) => {
    let s = 0, c = 0, p = 0, m = 0, h = 0; const N = 200;
    for (let i = 0; i < N; i++) { const b = bot(err, think, 1000 + i); s += b.score; c += pay(b.score); p += b.perfects; m += b.misses; h += b.hops; }
    return { name, score: s / N, perMin: c / N / visit, aim, hops: h / N, perfects: p / N, misses: m / N };
  });
  if (process.argv.includes('--bots')) rows.forEach((r) => console.log(r.name.padEnd(7), 'score', r.score.toFixed(1), 'hops', r.hops.toFixed(1), 'perfects', r.perfects.toFixed(1), 'misses', r.misses.toFixed(1), 'coins/min', r.perMin.toFixed(1), '(aim ' + r.aim + ')'));
  rows.forEach((r, i) => i && assert.ok(r.score > rows[i - 1].score, 'better players score more'));
  const avg = (rows[1].perMin + rows[2].perMin) / 2;
  assert.ok(avg > 25 && avg < 35, 'casual and good players earn about 30 coins a minute (got ' + avg.toFixed(1) + ')');
  assert.ok(rows[3].perMin < 50, 'experts do not run away with it');
  console.log('PASS: Floe Hop bots earn ' + rows.map((r) => r.name + ' ' + r.perMin.toFixed(0)).join(', ') + ' coins a minute.');
}
{ // every line on screen has its Finnish
  const src = fs.readFileSync(path.join(root, 'hop.js'), 'utf8'), lang = fs.readFileSync(path.join(root, 'lang.js'), 'utf8');
  const keys = new Set(['Claude games', 'New games made by Claude. Pick one to play.', '{0} games']);
  for (const m of src.matchAll(/tr\((?:e\.\w+ \? )?'([^']+)'(?: : '([^']+)')?/g)) { keys.add(m[1]); if (m[2]) keys.add(m[2]); }
  for (const m of src.slice(src.indexOf('Object.assign(G.TUTORIALS')).matchAll(/'([^']{12,})'/g)) keys.add(m[1]);
  ['title', 'text', 'unit'].forEach((f) => keys.add(PN.GAMES.hop[f]));
  const missing = [...keys].filter((k) => !lang.includes("'" + k + "':"));
  assert.deepEqual(missing, [], 'Finnish missing');
  console.log('PASS: all ' + keys.size + ' Floe Hop lines have Finnish.');
}
