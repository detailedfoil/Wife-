/* Sort the Catch checks (a Claude game, developer mode): the rules, bots at four skill levels, the pay, and the Finnish for every line.
   Run: node tools/clinic/sort_check.cjs   (add --bots to print what each bot scores and earns) */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '../../norppa/js');
const ctx = {}; ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data.js', 'claude-kit.js', 'sort.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
const PN = ctx.PN, S = PN.Sort, rndOf = PN.claudeRnd;
const settle = (r) => { for (let i = 0; i < 200 && (!r.item || r.mode !== 'play'); i++) r.step(0.01); };

{ // right crates score and build the multiplier; a wrong crate or a slow fish costs two seconds and the streak; boots go down; gold goes anywhere
  const r = S.run({ rnd: rndOf(5) });
  let pts = 0;
  for (let i = 0; i < 7; i++) { settle(r); const h = r.home(); assert.ok(r.sort(h === 'any' ? 'left' : h), 'sorting to its home is right'); }
  assert.equal(r.streak, 7); assert.ok(r.score >= 9, 'the multiplier kicks in after five');
  settle(r); const t = r.left, home = r.home(), wrong = ['left', 'up', 'right', 'down'].find((d) => d !== home && !(home === 'any' && d !== 'down'));
  assert.equal(r.sort(wrong), false); assert.equal(r.streak, 0); assert.ok(Math.abs(t - r.left - S.T.penalty) < 0.02, 'a wrong crate costs two seconds');
  settle(r); const t2 = r.left; for (let i = 0; i < 400 && r.mistakes < 2; i++) r.step(0.01);
  assert.equal(r.mistakes, 2, 'a fish that runs out of time is a mistake'); assert.ok(t2 - r.left > S.T.penalty);
  assert.equal(S.run({ rnd: rndOf(1) }).sort('down'), false, 'the first fish is never a boot');
  assert.equal(S.mult(4), 1); assert.equal(S.mult(5), 2); assert.equal(S.mult(10), 3); assert.equal(S.mult(30), 4);
  const g = S.run({ rnd: rndOf(9) }); g.item = { gold: true, fuse: 1, life: 1 }; assert.equal(g.sort('right'), true); assert.equal(g.score, 3, 'gold is worth three');
  const b = S.run({ rnd: rndOf(9) }); b.item = { boot: true, fuse: 1, life: 1 }; assert.equal(b.sort('up'), false); b.pause = 0; b.item = { boot: true, fuse: 1, life: 1 }; assert.equal(b.sort('down'), true);
  console.log('PASS: Sort the Catch crates, multiplier, mistakes, boots and gold.');
}
{ // every eight sorts the crates change; later a new kind takes a crate; the three crates always hold three different kinds
  const r = S.run({ rnd: rndOf(21) }); let swaps = 0, newKind = 0;
  for (let i = 0; i < 48; i++) {
    settle(r); const h = r.home(), before = Object.assign({}, r.crates);
    r.sort(h === 'any' ? 'up' : h);
    while (r.events.length) { const e = r.events.shift(); if (e.kind === 'swap') { swaps++; if (Object.values(e.after).some((k) => !Object.values(before).includes(k))) newKind++; } }
    assert.equal(new Set(Object.values(r.crates)).size, 3);
  }
  assert.equal(swaps, 6, 'a swap every eight'); assert.ok(newKind >= 1, 'a new kind takes over a crate later on');
  assert.ok(S.fuse(40, false) < S.fuse(0, false) * 0.5, 'the fuse gets short'); assert.ok(S.fuse(40, true) > S.fuse(40, false), 'Mum Mode is kinder');
  let r2 = S.run({ rnd: rndOf(2) }); while (r2.mode !== 'over') r2.step(0.05); assert.equal(r2.left, 0); assert.equal(r2.sort('left'), null, 'nothing after the time is up');
  console.log('PASS: crates swap every eight sorts, new kinds arrive, the fuse shrinks, the clock ends it.');
}

/* Bots: see the fish, decide, swipe. Each takes a human time to react (longer just after the crates move) and sometimes picks wrong. */
function bot(rt, err, seed) {
  const rnd = rndOf(seed), r = S.run({ rnd: rndOf(seed * 13 + 7) }), dt = 1 / 60;
  let seen = null, at = 0, after = 0;
  while (r.mode !== 'over') {
    r.step(dt);
    while (r.events.length) { const e = r.events.shift(); if (e.kind === 'swap') after = 2; }
    if (r.mode === 'play' && r.item && r.item !== seen) { seen = r.item; at = rt * (0.7 + rnd() * 0.6) + (after > 0 ? 0.35 : 0); }
    if (seen && r.item === seen) {
      at -= dt;
      if (at <= 0) {
        const home = r.home(), bad = rnd() < err * (after > 0 ? 3 : 1);
        const dirs = ['left', 'up', 'right', 'down'], right = home === 'any' ? 'up' : home;
        r.sort(bad ? dirs.filter((d) => d !== right && !(home === 'any' && d !== 'down'))[Math.floor(rnd() * 2)] : right);
        if (after > 0) after--;
      }
    }
  }
  return { score: r.score, sorted: r.sorted, mistakes: r.mistakes };
}
{
  const gm = PN.GAMES.sort, visit = (S.T.time + 2.25 + 1.4) / 60;
  const pay = (s) => Math.min(150, Math.round(gm.pay[0] * Math.pow(s, gm.pay[1])));
  const levels = [['new', 1.15, 0.1, 16], ['casual', 0.85, 0.06, 24], ['good', 0.62, 0.035, 31], ['expert', 0.46, 0.015, 37]];
  const rows = levels.map(([name, rt, err, aim]) => {
    let s = 0, c = 0, n = 0, m = 0; const N = 200;
    for (let i = 0; i < N; i++) { const b = bot(rt, err, 500 + i); s += b.score; c += pay(b.score); n += b.sorted; m += b.mistakes; }
    return { name, score: s / N, perMin: c / N / visit, aim, sorted: n / N, mistakes: m / N };
  });
  if (process.argv.includes('--bots')) rows.forEach((r) => console.log(r.name.padEnd(7), 'score', r.score.toFixed(1), 'sorted', r.sorted.toFixed(1), 'mistakes', r.mistakes.toFixed(1), 'coins/min', r.perMin.toFixed(1), '(aim ' + r.aim + ')'));
  rows.forEach((r, i) => i && assert.ok(r.score > rows[i - 1].score, 'better players score more'));
  const avg = (rows[1].perMin + rows[2].perMin) / 2;
  assert.ok(avg > 25 && avg < 35, 'casual and good players earn about 30 coins a minute (got ' + avg.toFixed(1) + ')');
  assert.ok(rows[3].perMin < 50, 'experts do not run away with it');
  console.log('PASS: Sort the Catch bots earn ' + rows.map((r) => r.name + ' ' + r.perMin.toFixed(0)).join(', ') + ' coins a minute.');
}
{ // every line on screen has its Finnish
  const src = fs.readFileSync(path.join(root, 'sort.js'), 'utf8'), lang = fs.readFileSync(path.join(root, 'lang.js'), 'utf8');
  const keys = new Set();
  for (const m of src.matchAll(/tr\((?:[^']*\? )?'([^']+)'(?: : '([^']+)')?/g)) { keys.add(m[1]); if (m[2]) keys.add(m[2]); }
  for (const m of src.slice(src.indexOf('Object.assign(G.TUTORIALS')).matchAll(/'([^']{12,})'/g)) keys.add(m[1]);
  ['title', 'text', 'unit'].forEach((f) => keys.add(PN.GAMES.sort[f]));
  const missing = [...keys].filter((k) => !lang.includes("'" + k + "':"));
  assert.deepEqual(missing, [], 'Finnish missing');
  console.log('PASS: all ' + keys.size + ' Sort the Catch lines have Finnish.');
}
