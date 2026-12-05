/* Seal Canoe handling check: runs the canoe rules (PN.CanoeSim in norppa/js/canoe.js) in node, no browser.
   node tools/clinic/canoe_sim_check.cjs */
'use strict';
const path = require('path');
const Sim = require(path.join(__dirname, '../../norppa/js/canoe.js')).CanoeSim;
const C = Sim.C;
let fails = 0;
const ok = (cond, what, extra) => { console.log((cond ? 'ok   ' : 'FAIL ') + what + (extra ? '  (' + extra + ')' : '')); if (!cond) fails++; };
const f2 = (n) => n.toFixed(2);

/* run for secs, calling plan(t) each step; plan returns a list of pads to stroke now */
function run(s, secs, plan) {
  const n = Math.round(secs / C.STEP);
  for (let i = 0; i < n; i++) { (plan ? plan(s.t, i) : []).forEach((p) => Sim.stroke(s, p)); Sim.step(s); }
  return s;
}
const every = (period, pads, offset = 0) => { let next = offset; return (t) => { if (t + 1e-9 >= next) { next += period; return pads; } return []; }; };
const fresh = (seed = 7) => Sim.make(seed);
const speed = (s) => Math.hypot(s.vx, s.vy);

// 1. both paddles in sync go straight and fast
{
  const s = run(fresh(), 20, every(0.55, [0, 1]));
  ok(Math.abs(s.h) < 0.05, 'synced strokes keep the canoe straight', 'heading ' + f2(s.h));
  ok(s.pairs >= 35 && s.pairs * 2 === s.count, 'every stroke pair counts as in sync', s.pairs + ' pairs of ' + s.count + ' strokes');
  ok(speed(s) > 4.5 && speed(s) < 7.5, 'synced cruising speed is brisk but sane', f2(speed(s)) + ' m/s');
  ok(s.best >= 35, 'the sync streak grows', 'best ' + s.best);
}
// 2. one paddle turns the other way, and stroke sides are mirrored
{
  const l = run(fresh(), 1.6, every(0.55, [0]));
  const r = run(fresh(), 1.6, every(0.55, [1]));
  ok(l.h > 0.3, 'left paddle turns the canoe right', 'heading ' + f2(l.h));
  ok(r.h < -0.3, 'right paddle turns the canoe left', 'heading ' + f2(r.h));
  ok(Math.abs(l.h + r.h) < 0.02, 'left and right turns mirror each other');
}
// 3. momentum: stop paddling and it keeps gliding, slowing gently
{
  const s = run(fresh(), 10, every(0.55, [0, 1]));
  const cur = s.river.cur(s.y), v0 = speed(s) - cur;
  run(s, 1);
  const v1 = speed(s) - s.river.cur(s.y);
  run(s, 6);
  const v7 = speed(s) - s.river.cur(s.y);
  ok(v1 > v0 * 0.55 && v1 < v0 * 0.95, 'one second after the last stroke it is still gliding', f2(v0) + ' -> ' + f2(v1) + ' m/s through the water');
  ok(v7 < 0.6, 'after a while it settles to the current', f2(v7) + ' m/s through the water');
}
// 4. rotational inertia: a single stroke keeps turning the canoe after the push ends, then stops
{
  const s = fresh(); Sim.stroke(s, 0); run(s, C.POWER);
  const hEnd = s.h, wEnd = s.w;
  run(s, 1.5);
  ok(wEnd > 0.2 && s.h > hEnd * 1.4, 'the turn carries on after the stroke', f2(hEnd) + ' -> ' + f2(s.h) + ' rad');
  ok(Math.abs(s.w) < 0.05, 'and then it settles', 'spin ' + f2(s.w));
  ok(s.h > 0.15 && s.h < 0.45, 'one stroke turns about 10 to 25 degrees', (s.h * 180 / Math.PI).toFixed(0) + ' degrees');
}
// 5. no paddling: the current drifts the canoe downstream
{
  const s = run(fresh(), 12);
  ok(s.y - s.startY > 3 && s.vy > s.river.cur(s.y) * 0.85, 'with no paddling the current carries the canoe', f2(s.y - s.startY) + ' m in 12 s');
}
// 6. spamming one paddle: at most one stroke per cooldown, and weak ones
{
  const s = fresh(); let taken = 0;
  for (let i = 0; i < 120; i++) { if (Sim.stroke(s, 0)) taken++; Sim.step(s); }
  ok(taken <= Math.ceil(2 / C.COOL) + 1, 'a paddle cannot stroke faster than its cooldown', taken + ' strokes in 2 s');
  const spam = run(fresh(), 12, (t, i) => (i % 2 ? [1] : [0]));
  const steady = run(fresh(), 12, every(0.55, [0, 1]));
  ok(speed(spam) < speed(steady), 'mashing is slower than a steady synced rhythm', f2(speed(spam)) + ' vs ' + f2(speed(steady)) + ' m/s');
}
// 7. the sync window
{
  const a = fresh(); Sim.stroke(a, 0); run(a, 0.1); const ra = Sim.stroke(a, 1);
  const b = fresh(); Sim.stroke(b, 0); run(b, 0.2); const rb = Sim.stroke(b, 1);
  ok(ra && ra.sync, 'strokes 0.1 s apart are in sync');
  ok(rb && !rb.sync, 'strokes 0.2 s apart are not');
  const w = Sim.make(7, { win: 0.25 }); Sim.stroke(w, 0); run(w, 0.2); const rw = Sim.stroke(w, 1);
  ok(rw && rw.sync, 'a wider window (online) accepts 0.2 s', '');
  run(a, 2);
  ok(Math.abs(a.h) < 0.03, 'a synced pair leaves the heading straight', 'heading ' + f2(a.h));
}
// 8. sync is worth it: in sync beats taking turns
{
  const sync = run(fresh(), 15, every(0.55, [0, 1]));
  const alt = run(fresh(), 15, (() => { const L = every(0.55, [0]), R = every(0.55, [1], 0.275); return (t) => L(t).concat(R(t)); })());
  ok(speed(sync) > speed(alt) * 1.25, 'paddling in sync is clearly faster than taking turns', f2(speed(sync)) + ' vs ' + f2(speed(alt)) + ' m/s');
  ok(alt.pairs === 0 && Math.abs(alt.h) < 0.25, 'taking turns stays roughly straight', 'heading ' + f2(alt.h));
}
// 9. the banks hold the canoe in: paddle hard on one side for a long time
{
  const s = fresh(3); let out = 0, bumps = 0;
  const plan = every(0.4, [1]);
  for (let i = 0; i < 60 * 40; i++) {
    plan(s.t).forEach((p) => Sim.stroke(s, p));
    if (i % 120 === 0) Sim.stroke(s, 0);
    Sim.step(s);
    s.events.forEach((e) => { if (e.type === 'bank') bumps++; }); s.events.length = 0;
    if (Math.abs(s.x - s.river.cx(s.y)) > s.river.hw(s.y)) out++;
  }
  ok(out === 0, 'the canoe never leaves the river', out + ' steps outside');
  ok(bumps > 0, 'bumping a bank is reported', bumps + ' bumps');
  ok(Math.abs(s.h - Math.atan2(...s.river.dir(s.y))) < 1.9, 'it never ends up paddling back upstream', 'heading ' + f2(s.h));
}
// 10. the river is always navigable and the same for the same seed
{
  let narrow = 99, steep = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const R = Sim.River(seed * 2654435761 >>> 0);
    for (let y = 0; y < 1500; y += 0.5) {
      narrow = Math.min(narrow, R.hw(y));
      steep = Math.max(steep, Math.abs(R.cx(y + 0.5) - R.cx(y)) / 0.5);
    }
  }
  ok(narrow > 3.6, 'the river is never too narrow', 'narrowest half width ' + f2(narrow) + ' m');
  ok(steep < 0.75, 'the river never bends too sharply', 'steepest slope ' + f2(steep));
  const a = Sim.River(99), b = Sim.River(99);
  let same = true; for (let y = 0; y < 900; y += 7) if (a.cx(y) !== b.cx(y) || a.hw(y) !== b.hw(y)) same = false;
  ok(same, 'the same seed gives the same river');
  const bands = [0, 120, 300, 600, 800].map((y) => a.band(y)).join(',');
  ok(bands === '0,1,2,3,4', 'the bands come in order: lake, narrow, obstacles, rapids, winding', bands);
  ok(a.cur(600) > a.cur(50) * 3, 'the rapids run much faster than the lake', f2(a.cur(50)) + ' -> ' + f2(a.cur(600)) + ' m/s');
}
// 11. a stroke pressed a moment ago (an online stroke arriving late) still gives its whole push
{
  const now = fresh(); Sim.stroke(now, 0); run(now, 1);
  const late = fresh(); run(late, 0.1); Sim.stroke(late, 0, late.t - 0.1); run(late, 0.9);
  ok(Math.abs(speed(now) - speed(late)) < 0.05, 'a late stroke catches up', f2(speed(now)) + ' vs ' + f2(speed(late)));
}
console.log(fails ? fails + ' check(s) failed' : 'all canoe checks passed');
process.exit(fails ? 1 : 0);
