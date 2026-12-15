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
  assert.equal(run.state, 'done'); assert.equal(run.left(), Z.spare(r.rough, false), 'the perfect route saves all the spare fuel');
  assert.ok(Z.spare(r.rough, false) <= 5 && Z.spare(r.rough, false) >= 2, 'only a little spare fuel');
  n++;
}
console.log('PASS: ' + n + ' rinks each have a perfect route, and it leaves exactly the spare fuel.');
{ // going back and forth burns fuel until the tank cannot finish, and that ends the try straight away
  const rows = Z.TIERS[0][0].split('/'), run = Z.run(rows, false), r = run.r, a = r.start, b = Z.next(r, a)[0];
  let k = 0; while (run.state === 'drive') { assert.ok(run.drive(k++ % 2 ? a : b)); assert.ok(k < 100); }
  assert.equal(run.state, 'empty'); assert.equal(run.left(), 0);
  assert.ok(run.fuel < run.rough, 'it stops as soon as the fuel left cannot clean what is left');
  assert.equal(run.drive(b), false, 'no driving after that');
  const far = Z.run(rows, false); assert.equal(far.drive(far.r.start - 2 * far.r.w), false, 'only to a square next to it');
  assert.equal(Z.run(rows, true).tank - Z.run(rows, false).tank, 3, 'Mum Mode has three more fuel');
}
console.log('PASS: doubling back runs the tank dry and ends the try; moves are one square at a time.');
{ // every line on screen has its Finnish
  const src = fs.readFileSync(path.join(root, 'zamboni.js'), 'utf8'), data = fs.readFileSync(path.join(root, 'data.js'), 'utf8');
  const keys = new Set();
  for (const m of src.matchAll(/tr\('([^']+)'/g)) keys.add(m[1]);
  for (const m of src.slice(src.indexOf('Object.assign(G.TUTORIALS')).matchAll(/'([^']{12,})'/g)) keys.add(m[1]);
  ['Fuel saved', 'Fuel'].forEach((k) => keys.add(k));
  const line = data.split('\n').find((l) => l.includes('zamboni: {'));
  for (const f of ['title', 'text', 'unit']) keys.add(new RegExp(f + ": '([^']+)'").exec(line)[1]);
  const lang = fs.readFileSync(path.join(root, 'lang.js'), 'utf8');
  keys.delete('#zbBoard canvas');
  const missing = [...keys].filter((k) => !lang.includes("'" + k + "':"));
  assert.deepEqual(missing, [], 'Finnish missing');
  console.log('PASS: all ' + keys.size + ' Zamboni Run lines have Finnish.');
}
