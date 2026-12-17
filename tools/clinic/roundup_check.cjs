/* Pup Roundup checks (a Claude game, developer mode): the rules, sheepdog bots at four skill levels, the pay, and the Finnish.
   Run: node tools/clinic/roundup_check.cjs   (add --bots to print what each bot scores and earns) */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '../../norppa/js');
const ctx = {}; ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data.js', 'claude-kit.js', 'roundup.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
const PN = ctx.PN, R = PN.Roundup, rndOf = PN.claudeRnd;

{ // a pup that reaches the den counts once; the whole litter home gives the bonus and a bigger litter; walls and the seal's size hold
  const r = R.run({ rnd: rndOf(4), height: 15 });
  assert.equal(r.wave, 1); assert.equal(r.pups.length, 3); assert.equal(r.holes.length, 0, 'no ice holes in the first litter');
  r.pups.forEach((p, i) => { p.x = -0.3 + i * 0.3; p.y = R.T.den.depth + 0.15; p.vx = 0; p.vy = -3; });
  for (let i = 0; i < 60; i++) r.step(1 / 60);
  assert.equal(r.score, 3 + R.T.bonus, 'three pups and the litter bonus'); assert.equal(r.wave, 2); assert.equal(r.pups.length, 4);
  assert.ok(r.holes.length >= 1, 'ice holes from the second litter');
  // a pup pushed up at the wall beside the doorway bounces off it, it does not get in; nor does one up against the snow bank
  const p = r.pups[0]; r.pups = [p]; p.x = -(R.T.den.half + r.door) / 2; p.y = R.T.den.depth + 0.6; p.vx = 0; p.vy = -4; r.holes = []; r.seal.x = 4; r.seal.y = 14;
  for (let i = 0; i < 20; i++) r.step(1 / 60);
  assert.ok(!p.home && p.y > R.T.den.depth, 'the wall beside the doorway holds');
  p.x = -3.5; p.y = R.T.den.depth + 0.5; p.vy = -4; for (let i = 0; i < 20; i++) r.step(1 / 60);
  assert.ok(p.y > R.T.den.depth, 'the snow bank holds');
  // the seal cannot squeeze into the den
  r.aim(0, 0.5); for (let i = 0; i < 120; i++) r.step(1 / 60);
  assert.ok(r.seal.y > R.T.den.depth, 'the seal stays out of the den');
  // a pup sliding into an ice hole pops up somewhere else
  const q = Object.assign({}, p, { id: 9 }); r.pups = [q]; r.holes = [{ x: 3, y: 8 }]; q.x = 2.2; q.y = 8; q.vx = 4; q.vy = 0; r.aim(null); r.seal.x = -4; r.seal.y = 14;
  for (let i = 0; i < 30 && !q.under; i++) r.step(1 / 60);
  assert.ok(q.under > 0, 'into the hole'); for (let i = 0; i < 90; i++) r.step(1 / 60);
  assert.ok(!q.under && Math.hypot(q.x - 3, q.y - 8) > 0.6, 'and up somewhere else'); assert.equal(r.dunks, 1);
  while (r.mode !== 'over') r.step(0.05);
  assert.equal(r.left, 0);
  console.log('PASS: Pup Roundup den, litter bonus, walls, the seal stays out, ice holes and the clock.');
}
{ // pups run from the seal and keep sliding
  const r = R.run({ rnd: rndOf(8), height: 15 }); const p = r.pups[0];
  r.pups = [p]; p.x = 0; p.y = 8; p.vx = p.vy = 0; r.seal.x = 0; r.seal.y = 9.5; r.aim(null);
  for (let i = 0; i < 30; i++) r.step(1 / 60);
  assert.ok(p.y < 7.6 && p.vy < -1, 'a pup runs from the seal');
  r.seal.x = 4; r.seal.y = 14; const y0 = p.y; for (let i = 0; i < 20; i++) r.step(1 / 60);
  assert.ok(p.y < y0 - 0.2, 'and keeps sliding when it is left alone');
  assert.ok(R.run({ rnd: rndOf(1), mum: true }).door > R.run({ rnd: rndOf(1) }).door, 'Mum Mode has a wider doorway');
  console.log('PASS: pups shy away from the seal and slide on the ice.');
}

/* Sheepdog bots. If the pups are spread out, go behind the one furthest from the bunch (on the side away from the bunch) and push
   it in; once they are bunched, get behind the bunch (on the far side from the doorway) and drive it in. If the seal is on the wrong
   side of its target, it goes round. Skill: how often the bot looks again (lag), how far off its aim is (noise), how close it dares
   to go (push). */
function bot(lag, noise, push, seed, H) {
  const rnd = rndOf(seed), r = R.run({ rnd: rndOf(seed * 17 + 3), height: H || 15 }), dt = 1 / 60, hw = R.T.width / 2;
  const clampX = (x) => Math.max(-hw + 0.45, Math.min(hw - 0.45, x)), clampY = (y) => Math.max(R.T.den.depth + 0.5, Math.min(r.H - 0.45, y));
  let next = 0;
  while (r.mode !== 'over') {
    if ((next -= dt) <= 0) {
      next = lag * (0.7 + rnd() * 0.6);
      const out = r.pups.filter((p) => !p.home && !p.under);
      if (out.length) {
        const ex = 0, ey = R.T.den.depth;
        let cx = 0, cy = 0; out.forEach((p) => { cx += p.x; cy += p.y; }); cx /= out.length; cy /= out.length;
        const far = out.reduce((a, p) => (Math.hypot(p.x - cx, p.y - cy) > Math.hypot(a.x - cx, a.y - cy) ? p : a), out[0]);
        const fetch = Math.hypot(far.x - cx, far.y - cy) > 1.3 + 0.2 * out.length;
        const g = fetch ? far : { x: cx, y: cy }, to = fetch ? { x: cx, y: cy } : { x: ex, y: ey };
        let bx = g.x - to.x, by = g.y - to.y; const dl = Math.hypot(bx, by) || 1; bx /= dl; by /= dl;
        let ax = g.x + bx * push, ay = g.y + by * push;
        const sx = r.seal.x - g.x, sy = r.seal.y - g.y;
        if (sx * bx + sy * by < 0.3 && Math.hypot(sx, sy) < 3.5) { const side = (sx * by - sy * bx) > 0 ? 1 : -1; ax = g.x - by * side * 2.6 + bx * 0.8; ay = g.y + bx * side * 2.6 + by * 0.8; }   // wrong side: go round
        r.aim(clampX(ax + (rnd() - 0.5) * 2 * noise), clampY(ay + (rnd() - 0.5) * 2 * noise));
      }
    }
    r.step(dt);
  }
  return { score: r.score, home: r.homeAll, waves: r.waves, dunks: r.dunks };
}
{
  const gm = PN.GAMES.roundup, visit = (R.T.time + 2.25 + 1.4) / 60;
  const pay = (s) => Math.min(150, Math.round(gm.pay[0] * Math.pow(s, gm.pay[1])));
  const levels = [['new', 0.7, 1.1, 1.9, 16], ['casual', 0.45, 0.7, 1.7, 24], ['good', 0.3, 0.4, 1.55, 31], ['expert', 0.18, 0.2, 1.45, 37]];
  const rows = levels.map(([name, lag, noise, push, aim]) => {
    let s = 0, c = 0, h = 0, w = 0, d = 0; const N = 120;
    for (let i = 0; i < N; i++) { const b = bot(lag, noise, push, 300 + i, 13 + (i % 3) * 2); s += b.score; c += pay(b.score); h += b.home; w += b.waves; d += b.dunks; }
    return { name, score: s / N, perMin: c / N / visit, aim, home: h / N, waves: w / N, dunks: d / N };
  });
  if (process.argv.includes('--bots')) rows.forEach((r) => console.log(r.name.padEnd(7), 'score', r.score.toFixed(1), 'pups home', r.home.toFixed(1), 'litters', r.waves.toFixed(1), 'dunks', r.dunks.toFixed(1), 'coins/min', r.perMin.toFixed(1), '(aim ' + r.aim + ')'));
  rows.forEach((r, i) => i && assert.ok(r.score > rows[i - 1].score, 'better players score more'));
  const avg = (rows[1].perMin + rows[2].perMin) / 2;
  assert.ok(avg > 25 && avg < 35, 'casual and good players earn about 30 coins a minute (got ' + avg.toFixed(1) + ')');
  assert.ok(rows[3].perMin < 50, 'experts do not run away with it');
  console.log('PASS: Pup Roundup bots earn ' + rows.map((r) => r.name + ' ' + r.perMin.toFixed(0)).join(', ') + ' coins a minute.');
}
{ // every line on screen has its Finnish
  const src = fs.readFileSync(path.join(root, 'roundup.js'), 'utf8'), lang = fs.readFileSync(path.join(root, 'lang.js'), 'utf8');
  const keys = new Set();
  for (const m of src.matchAll(/tr\('([^']+)'/g)) keys.add(m[1]);
  for (const m of src.slice(src.indexOf('Object.assign(G.TUTORIALS')).matchAll(/'([^']{12,})'/g)) keys.add(m[1]);
  ['title', 'text', 'unit'].forEach((f) => keys.add(PN.GAMES.roundup[f]));
  const missing = [...keys].filter((k) => !lang.includes("'" + k + "':"));
  assert.deepEqual(missing, [], 'Finnish missing');
  console.log('PASS: all ' + keys.size + ' Pup Roundup lines have Finnish.');
}
