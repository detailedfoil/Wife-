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
const fresh = (seed = 7) => { const s = Sim.make(seed); for (let i = 0; i < 40; i++) s.river.seg(i).obs.length = 0; return s; };   // handling checks on open water: the lake has obstacles now (owner 17 Dec), so clear them
const speed = (s) => Math.hypot(s.vx, s.vy);

// 1. both paddles in sync go straight and fast
{
  const s = run(fresh(), 20, every(0.55, [0, 1]));
  ok(Math.abs(s.h) < 0.05, 'synced strokes keep the canoe straight', 'heading ' + f2(s.h));
  ok(s.pairs >= 35 && s.pairs * 2 === s.count, 'every stroke pair counts as in sync', s.pairs + ' pairs of ' + s.count + ' strokes');
  ok(speed(s) > 9 && speed(s) < 14, 'synced cruising speed is brisk but sane', f2(speed(s)) + ' m/s');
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
  ok(v7 < 1.0, 'after a while it settles to the current', f2(v7) + ' m/s through the water');
}
// 4. rotational inertia: a single stroke keeps turning the canoe after the push ends, then stops
{
  const s = fresh(); Sim.stroke(s, 0); run(s, C.POWER);
  const hEnd = s.h, wEnd = s.w;
  run(s, 1.5);
  ok(wEnd > 0.2 && s.h > hEnd * 1.4, 'the turn carries on after the stroke', f2(hEnd) + ' -> ' + f2(s.h) + ' rad');
  ok(Math.abs(s.w) < 0.05, 'and then it settles', 'spin ' + f2(s.w));
  ok(s.h > 0.35 && s.h < 0.7, 'one stroke turns about 20 to 40 degrees', (s.h * 180 / Math.PI).toFixed(0) + ' degrees');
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
  ok(alt.pairs === 0 && Math.abs(alt.h) < 0.4, 'taking turns stays roughly straight', 'heading ' + f2(alt.h));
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
  // (the keel swings the push round as the canoe turns, so a stroke that lands late moves it a touch differently)
  const now = fresh(); Sim.stroke(now, 0); run(now, 1);
  const late = fresh(); run(late, 0.1); Sim.stroke(late, 0, late.t - 0.1); run(late, 0.9);
  ok(Math.abs(speed(now) - speed(late)) < 0.12, 'a late stroke catches up', f2(speed(now)) + ' vs ' + f2(speed(late)));
}
// 12. stage 4: obstacles never block the safe line, and the safe line stays in the river
{
  let blocked = 0, outside = 0, steep = 0, total = 0;
  const perBand = [0, 0, 0, 0, 0];
  for (let k = 1; k <= 30; k++) {
    const R = Sim.River(k * 40503 >>> 0);
    for (let i = 0; i < 125; i++) {
      const sg = R.seg(i);
      sg.obs.forEach((o) => { total++; perBand[R.band(i * R.SEG + 6)]++; o.circles.forEach(([x, y, r]) => { if (Math.abs(x - R.safe(y)) < r + 1.15) blocked++; }); });
    }
    for (let y = 0; y < 1500; y += 0.5) {
      if (Math.abs(R.safe(y) - R.cx(y)) > R.hw(y) - 0.9) outside++;
      steep = Math.max(steep, Math.abs(R.safe(y + 0.5) - R.safe(y)) / 0.5);
    }
  }
  ok(total > 1500 && blocked === 0, 'no obstacle ever sits on the safe line', total + ' obstacles, ' + blocked + ' in the way');
  ok(outside === 0, 'the safe line always stays well inside the river', outside + ' places outside');
  ok(steep < 0.8, 'the safe line never swerves faster than a canoe can follow', 'steepest ' + f2(steep));
  ok(perBand[0] < perBand[2] / 4, 'the lake is nearly clear, the obstacle stretch is busy', perBand.join(' / ') + ' by band');
}
/* a pretend player who steers along the safe line: one stroke on a side to turn, both together when lined up */
function pilot(s, secs, slack = 0) {
  let next = 0;
  run(s, secs, (t) => {
    if (t < next) return [];
    next = t + 0.55 + slack;
    const ahead = s.y + 5 + Math.hypot(s.vx, s.vy) * 0.6, tx = s.river.safe(ahead);
    const want = Math.atan2(tx - s.x, ahead - s.y), err = Math.atan2(Math.sin(want - s.h), Math.cos(want - s.h)) - s.w * 0.35;
    return err > 0.1 ? [0] : err < -0.1 ? [1] : [0, 1];
  });
  return s;
}
// 13. a careful player gets far; the river is playable all the way into the winding stretch
{
  const lost = [], far = [], fish = [];
  for (let k = 1; k <= 12; k++) { const s = pilot(Sim.make(k * 7777 >>> 0, { lives: 3 }), 200); lost.push(3 - s.lives); far.push(Math.round(s.dist)); fish.push(s.fish); }
  const deep = far.filter((d) => d > 750).length;
  ok(deep >= 9, 'a steady pilot (given spare lives) reaches the winding stretch on most rivers', far.join(' '));
  ok(fish.every((n) => n >= 8), 'and catches fish on the way', fish.join(' '));
  console.log('     lives lost by the pilot: ' + lost.join(' '));
  // the real game has one life: the same pilot still gets well into the obstacles before its one crash
  const one = []; for (let k = 1; k <= 12; k++) one.push(Math.round(pilot(Sim.make(k * 7777 >>> 0, { lives: 3 }), 200).dist));
  ok(one.every((d) => d > 300), 'with its 3 lives the steady pilot still gets past the start of the obstacles every time', one.join(' '));
}
// 14. hitting things: a life each, a safe moment after, and the end
{
  const s = Sim.make(4242, { lives: 3 }); const hits = []; let overAt = null;
  for (let i = 0; i < 60 * 240 && !s.over; i++) {
    if (i % 33 === 0) { Sim.stroke(s, 0); Sim.stroke(s, 1); }
    Sim.step(s);
    s.events.forEach((e) => { if (e.type === 'hit') hits.push(s.t); if (e.type === 'over') overAt = s.t; }); s.events.length = 0;
  }
  ok(hits.length === 3 && s.lives === 0 && s.over && overAt, '(with 3 lives) paddling straight ahead blind loses all 3 and ends the run', hits.map(f2).join(', ') + ' s');
  ok(hits.every((t, i) => !i || t - hits[i - 1] >= Sim.IMM - 0.01), 'after a hit the canoe is safe for ' + Sim.IMM + ' s');
  ok(Sim.stroke(s, 0) === null, 'no paddling after the run is over');
  // the thing it crashed into sinks: a canoe parked on it is not pushed or hurt again
  {
    const c = Sim.make(99, { lives: 3 }); c.y = c.prev.y = 300; c.x = c.prev.x = c.river.safe(300); c.h = c.prev.h = 0; c.vx = 0; c.vy = 3;
    const sg = c.river.seg(Math.floor(302 / c.river.SEG)), rock = { kind: 'rock', id: 77777, x: c.x, y: 302, r: 0.7, circles: [[c.x, 302, 0.7]] };
    sg.obs.push(rock); let hitIds = [];
    for (let i = 0; i < 60 * 6; i++) { if (i % 20 === 0) { Sim.stroke(c, 0); Sim.stroke(c, 1); } Sim.step(c); c.events.forEach((e) => { if (e.type === 'hit') hitIds.push(e.id); }); c.events.length = 0; }
    ok(rock.sunk && hitIds.length === 1 && hitIds[0] === 77777 && c.lives === 2 && c.y > 306, 'a rock the canoe crashes into sinks, so the canoe paddles on over it', 'hits ' + hitIds.join(',') + ', at ' + c.y.toFixed(1) + ' m');
  }
  const fishBefore = Sim.make(4242);
  ok(fishBefore.lives === 3 && fishBefore.fish === 0, 'a new run has 3 lives and no fish');
  const b = Sim.make(4242); let crashes = 0;
  for (let i = 0; i < 60 * 240 && !b.over; i++) { if (i % 33 === 0) { Sim.stroke(b, 0); Sim.stroke(b, 1); } Sim.step(b); b.events.forEach((e) => { if (e.type === 'hit') crashes++; }); b.events.length = 0; }
  ok(b.over && crashes === 3, 'paddling straight ahead blind: the third crash ends the trip', Math.round(b.dist) + ' m');
}
// 15. pay: simulated players of different skill earn about 30 coins a minute (data.js pay, before the shared game boost)
{
  const GAMES = {}; global.window = undefined;
  const src = require('fs').readFileSync(path.join(__dirname, '../../norppa/js/data.js'), 'utf8');
  const pay = JSON.parse(src.match(/canoe: \{[^}]*pay: (\[[^\]]*\])/)[1]);
  function rnd(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function player(seed, skill) {
    const s = Sim.make(seed), r = rnd(seed * 7 + 1); let next = 0.5, syncPts = 0, pend = [];
    while (!s.over && s.t < 300) {
      if (s.t >= next) {
        next = s.t + 0.55 + (r() - 0.5) * 0.3 * (1.5 - skill);
        const ahead = s.y + 4 + 6 * skill + Math.hypot(s.vx, s.vy) * 0.5 * skill, tx = s.river.safe(ahead) + (r() - 0.5) * 2 * (1.2 - skill);
        const err = Math.atan2(Math.sin(Math.atan2(tx - s.x, ahead - s.y) - s.h), Math.cos(Math.atan2(tx - s.x, ahead - s.y) - s.h)) - s.w * 0.35 * skill, th = 0.12 + (1 - skill) * 0.15;
        if (err > th) pend.push([s.t + 0.15 * (1 - skill) * r(), 0]); else if (err < -th) pend.push([s.t + 0.15 * (1 - skill) * r(), 1]);
        else { const off = (r() - 0.5) * 0.25 * (1.3 - skill); pend.push([s.t + Math.max(0, off), 0], [s.t + Math.max(0, -off), 1]); }
      }
      pend = pend.filter(([t, p]) => { if (s.t >= t) { Sim.stroke(s, p); return false; } return true; });
      Sim.step(s);
      s.events.forEach((e) => { if (e.type === 'sync') syncPts += Math.round(2 * (1 + Math.min(4, Math.floor(s.streak / 4)) * 0.5)); }); s.events.length = 0;
    }
    const score = s.fish * 10;
    
    return Math.min(150, pay[0] * Math.pow(score, pay[1])) / (s.t / 60);
  }

  const rates = [0.3, 0.5, 0.7].map((skill) => { let sum = 0; for (let k = 1; k <= 10; k++) sum += player(k * 9973, skill); return sum / 10; });
  ok(rates.every((x) => x > 22 && x < 40), 'simulated players earn about 30 coins a minute', rates.map((x) => x.toFixed(1)).join(' / ') + ' coins a minute (skill 0.3 / 0.5 / 0.7)');
}
console.log(fails ? fails + ' check(s) failed' : 'all canoe checks passed');
process.exit(fails ? 1 : 0);
