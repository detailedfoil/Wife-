/* Zamboni Run checks: every rink has a perfect route that fits the tank, the fuel rules, and the Finnish for every line on screen.
   Run: node tools/clinic/zamboni_check.cjs */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '../../norppa/js');
const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'zamboni.js'), 'utf8'), ctx);
const Z = ctx.PN.Zamboni;
assert.equal(Z.TIERS.length, 8, 'eight tiers of rinks');
const all = [Z.TUTORIAL].concat(...Z.TIERS.map((t) => t.map((r) => r.split('/'))));
let n = 0;
for (const rows of all) {
  const r = Z.parse(rows);
  assert.ok(r.start >= 0 && Math.floor(r.start / r.w) === r.h - 1, 'the machine is parked on the bottom edge: ' + rows.join('/'));
  const s = Z.solve(r, null);
  assert.ok(s.ok, 'a perfect route exists: ' + rows.join('/'));
  assert.equal(s.path.length, r.rough + 1, 'it goes over every square once');
  assert.equal(new Set(s.path).size, s.path.length);
  const run = Z.run(rows, false);
  s.path.slice(1).forEach((j) => assert.ok(run.drive(j), 'every step is to the next square'));
  assert.equal(run.state, 'done'); assert.equal(run.left(), Z.spare(0, false), 'the perfect route saves all the spare fuel');
  n++;
}
console.log('PASS: ' + n + ' rinks each have a perfect route, and it leaves exactly the spare fuel.');
{ // going back and forth burns fuel until the tank is empty, and only that ends the try
  const rows = Z.TIERS[0][0].split('/'), run = Z.run(rows, false), r = run.r, a = r.start, b = Z.next(r, a)[0];
  let k = 0; while (run.state === 'drive') { assert.ok(run.drive(k++ % 2 ? a : b)); assert.ok(k < 100); }
  assert.equal(run.state, 'empty'); assert.equal(run.left(), 0);
  assert.equal(run.fuel, 0, 'only an empty tank ends a try'); assert.ok(run.rough > 0);
  assert.equal(run.drive(b), false, 'no driving after that');
  const far = Z.run(rows, false); assert.equal(far.drive(far.r.start - 2 * far.r.w), false, 'only to a square next to it');
  assert.equal(Z.run(rows, true).tank - Z.run(rows, false).tank, 3, 'Mum Mode has three more fuel');
}
console.log('PASS: doubling back runs the tank dry, and only an empty tank ends the try; moves are one square at a time.');
{ // every line on screen has its Finnish
  const src = fs.readFileSync(path.join(root, 'zamboni.js'), 'utf8'), data = fs.readFileSync(path.join(root, 'data.js'), 'utf8');
  const keys = new Set();
  for (const m of src.matchAll(/tr\('([^']+)'/g)) keys.add(m[1]);
  for (const m of src.slice(src.indexOf('Object.assign(G.TUTORIALS')).matchAll(/'([^']{12,})'/g)) keys.add(m[1]);
  ['Points', 'Fuel'].forEach((k) => keys.add(k));
  const line = data.split('\n').find((l) => l.includes('zamboni: {'));
  for (const f of ['title', 'text', 'unit']) keys.add(new RegExp(f + ": '([^']+)'").exec(line)[1]);
  const lang = fs.readFileSync(path.join(root, 'lang.js'), 'utf8');
  keys.delete('#zbBoard canvas');
  const missing = [...keys].filter((k) => !lang.includes("'" + k + "':"));
  assert.deepEqual(missing, [], 'Finnish missing');
  console.log('PASS: all ' + keys.size + ' Zamboni Run lines have Finnish.');
}
{ // the run is endless and the spare fuel shrinks to none
  assert.deepEqual(Array.from({ length: 16 }, (_, k) => Z.spare(k, false)), [4, 4, 4, 3, 3, 3, 2, 2, 2, 1, 1, 1, 0, 0, 0, 0]);
  assert.equal(Z.spare(40, false), 0); assert.equal(Z.spare(40, true), 3, 'Mum Mode keeps three spare');
  console.log('PASS: spare fuel shrinks from 4 to none by rink 13.');
}
{ // rinks made fresh in the game: every one has a perfect route that fits its tank, and making one is quick
  let seed = 7; const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let made = 0, slow = 0;
  for (let k = 0; k < Z.SHAPES.length; k++) for (let i = 0; i < 40; i++) {
    const t0 = Date.now(), rows = Z.make(k, rnd); slow = Math.max(slow, Date.now() - t0);
    const [w, h] = Z.SHAPES[k], r = Z.parse(rows);
    assert.ok(r.w === w && r.h === h, 'the right size');
    const s = Z.solve(r, null); assert.ok(s.ok, 'a fresh rink can be won: ' + rows.join('/'));
    for (const late of [k, 30]) {   // as rink k, and as a late rink with no spare fuel at all: the perfect route still just makes it
      const run = Z.run(rows, false, late); s.path.slice(1).forEach((j) => assert.ok(run.drive(j)));
      assert.equal(run.state, 'done'); assert.equal(run.left(), Z.spare(late, false));
    }
    made++;
  }
  assert.ok(slow < 1500, 'making a rink takes ' + slow + ' ms');
  console.log('PASS: ' + made + ' freshly made rinks can all be won inside the tank, even with no spare fuel (slowest took ' + slow + ' ms here).');
}
