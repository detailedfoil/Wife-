// Fish Net Frenzy solo partner: plays many rounds against simulated players and reports how it does.
// node tools/clinic/fishnet_partner_sim.cjs [rounds=500] [--quiet]
// Players: 'reader' knows exactly what the partner has decided (so every crash is the partner's own slip),
// 'sharp' and 'casual' only see where the partner's seal is and which way it is moving, with a person's delay and wobble.
const PN = require('../../norppa/js/fishnet.js'); const F = PN.FishNetSim;
const fs = require('fs'), path = require('path');
const main = require.main === module;
let N = +process.argv[2] || 500, quiet = !main || process.argv.includes('--quiet');
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
const gauss=(r)=>Math.sqrt(-2*Math.log(r()+1e-9))*Math.cos(6.283*r());
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let rocks = [];
// each round gets its own river (as in the game); fixed = true plays every round on the same river, to see how the partner's choices vary
const riverFor = (seed, fixed) => { F.layout(fixed ? 20261207 : (Math.imul(seed, 2654435761) + 12345) >>> 0); rocks = F.eventList.map((e, i) => ({ i, show: e[0], at: e[0] + e[3], x: e[2], half: e[4] })); };
const pay = JSON.parse(fs.readFileSync(path.join(__dirname, '../../norppa/js/data.js'), 'utf8').match(/fishnet: \{[^}]*pay: (\[[^\]]*\])/)[1]);
const PLAYERS = {
  reader: { react: 0, err: 0, margin: .012, commit: .62 },
  sharp:  { react: .2, err: .012, margin: .02, commit: .7 },
  casual: { react: .32, err: .025, margin: .03, commit: .6 },
};
// one round: the player holds the left end, the partner the right
function play(seed, kind, fixed){
  riverFor(seed, fixed);
  const P = PLAYERS[kind], r = rng(seed * 7919 + 13), bot = F.partner(seed), g = F.round(), dt = 1/60;
  const hist = [], seenPlans = new Map(); let crashRock = null;
  while (true) {
    hist.push({ t: g.t, x: g.endpoints[1] });
    // what the player saw `react` seconds ago
    const seen = hist.find(h => h.t >= g.t - P.react) || hist[0], before = hist.find(h => h.t >= seen.t - .12) || hist[0];
    const v = (seen.x - before.x) / Math.max(.05, seen.t - before.t);
    let lo = F.BANK, hi = 1; const l = g.endpoints[0];
    for (const k of rocks) {   // the next rock first; a later one only moves the player as far as the earlier ones allow
      if (k.show > g.t - P.react || k.at < g.t) continue;
      const tl = k.at - g.t, edgeL = k.x - k.half - F.SEAL_HALF, edgeR = k.x + k.half + F.SEAL_HALF;
      let across;
      const plan = kind === 'reader' && bot.plans.get(k.i), key = k.i, held = seenPlans.get(key);
      const headed = seen.x + v * Math.min(.15, tl), pulledIn = headed < edgeL + .02, stayedOut = headed > edgeR + .02 && v > -.3;   // where the partner looks to be going
      if (plan && typeof plan === 'object') across = plan.choice !== 'in';
      else if (edgeR < l - .02) across = true;                                     // already on my right: keep clear of it
      else if (edgeR - F.SEAL_HALF + F.ROOM > 1 - F.BANK) across = false;          // not enough room for the partner past it: it has to pull in
      else if (held !== undefined) {
        across = held;
        if (P.rethink && tl > .3) { if (held && pulledIn) across = false; else if (!held && stayedOut && tl < P.commit - .15) across = true; seenPlans.set(key, across); }
      }
      else if (tl <= P.commit) { across = !pulledIn; seenPlans.set(key, across); }  // make up my mind from what the partner is doing
      else continue;
      const goal = across ? edgeR + P.margin + gauss(r) * P.err : Math.min(l, edgeL - F.SEAL_GAP - P.margin);
      const need = Math.abs(goal - l) / F.SWIM_SPEED + .25 + (kind === 'reader' ? .05 : 0);
      if (tl > Math.max(need, P.commit)) continue;                                              // not yet
      if (across) { if (goal <= hi) lo = Math.max(lo, goal); }
      else if (goal >= lo) hi = Math.min(hi, goal);
    }
    const want = lo > F.BANK ? lo : Math.min(hi, F.BANK + .01 + P.err);
    F.swim(g, 0, clamp(want, F.BANK, 1 - F.BANK), dt);
    F.swim(g, 1, bot.target(g), dt);
    hist[hist.length-1].l = g.endpoints[0];
    if (F.tick(g, dt)) break;
  }
  let blame = '';
  if (g.crash) {
    const k = rocks.find(q => Math.abs(q.at - g.t) < 1e-6) || rocks.filter(q => q.at <= g.t + 1e-6).pop();
    const p = bot.plans.get(k.i), [l, rr] = g.endpoints;
    const choice = p && typeof p === 'object' ? p.choice : 'unseen';
    const aiOK = choice === 'in' ? rr + F.SEAL_HALF <= k.x - k.half : choice === 'out' || choice === 'clear' ? rr - F.SEAL_HALF >= k.x + k.half || (l - F.SEAL_HALF >= k.x + k.half) : false;
    const pushed = bot.log.some(e => e.i === k.i && e.pushed);   // the player crowded it out of its gap
    blame = aiOK || pushed ? 'player' : 'partner';
    crashRock = { x: +k.x.toFixed(2), t: +g.t.toFixed(1), choice };
    if (process.env.TRACE && (process.env.WHO||'partner') === blame && kind === process.env.TRACE) console.log(seed, JSON.stringify(crashRock), 'h', k.half.toFixed(3), 'plan', JSON.stringify(p), 'mood', JSON.stringify(bot.mood), '\n  ', hist.filter(h => h.t > g.t - 1).filter((h, i) => i % 6 == 0).map(h => h.t.toFixed(2) + ':' + h.l.toFixed(2) + '-' + h.x.toFixed(2)).join(' '));
  }
  const farRight = hist.filter(h => h.x > .9).length / hist.length, avgX = hist.reduce((q, h) => q + h.x, 0) / hist.length, width = hist.reduce((q, h) => q + h.x - h.l, 0) / hist.length;
  const squeezed = !!g.crash && g.endpoints[0] > .7;   // both seals crammed into the right-hand side when it ended
  return { farRight, avgX, width, squeezed, fish: g.fish, t: g.t, crash: !!g.crash, blame, crashRock, log: bot.log, mood: bot.mood };
}
const stat = a => { const m = a.reduce((s, x) => s + x, 0) / a.length; const sd = Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length); return { m, sd, min: Math.min(...a), max: Math.max(...a) }; };
function simulate(rounds) {
N = rounds || N;
const out = {};
for (const kind of Object.keys(PLAYERS)) {
  const runs = []; for (let s = 1; s <= N; s++) runs.push(play(s, kind));
  const fish = stat(runs.map(x => x.fish)), secs = stat(runs.map(x => x.t));
  const crashes = runs.filter(x => x.crash), byPartner = crashes.filter(x => x.blame === 'partner').length;
  const coins = runs.reduce((s, x) => s + pay[0] * Math.pow(x.fish, pay[1]), 0), mins = runs.reduce((s, x) => s + x.t, 0) / 60;
  const full = runs.filter(x => !x.crash);
  out[kind] = { runs, fish, secs, crashRate: crashes.length / N, partnerCrash: byPartner / N, playerCrash: (crashes.length - byPartner) / N, coinsPerMin: coins / mins,
    fullFish: full.length ? stat(full.map(x => x.fish)).m : 0 };
  if (!quiet) console.log(`${kind.padEnd(7)} fish ${fish.m.toFixed(1)} ± ${fish.sd.toFixed(1)} (min ${fish.min}, max ${fish.max}), survives ${secs.m.toFixed(1)} s ± ${secs.sd.toFixed(1)}, ` +
    `partner at ${stat(runs.map(x => x.avgX)).m.toFixed(2)} on average (net ${stat(runs.map(x => x.width)).m.toFixed(2)} wide), past 0.9 ${(100 * stat(runs.map(x => x.farRight)).m).toFixed(0)}% of the time, squeezed-right crashes ${(100 * runs.filter(x => x.squeezed).length / N).toFixed(0)}%, ` +
    `crash ${(100 * crashes.length / N).toFixed(0)}% (partner's slip ${(100 * byPartner / N).toFixed(0)}%, player ${(100 * (crashes.length - byPartner) / N).toFixed(0)}%), full rounds catch ${out[kind].fullFish.toFixed(1)}, ${(coins / mins).toFixed(1)} coins/min`);
}
// how predictable is it? For each rock that is under the net when the partner first sees it, how often does it pick each side across different rounds
{
  const runs = []; for (let sd = 1; sd <= N; sd++) runs.push(play(sd, 'sharp', true));   // the same river every round
  const per = new Map();
  for (const x of runs) for (const e of x.log) if (e.first === 'in' || e.first === 'out') { const q = per.get(e.i) || { in: 0, out: 0, x: e.x }; q[e.first]++; per.set(e.i, q); }
  let H = 0, n = 0, split = 0; const buckets = {};
  for (const q of per.values()) { const tot = q.in + q.out; if (tot < 20) continue; const p = q.out / tot; const h = p > 0 && p < 1 ? -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p)) : 0; H += h; n++; if (p > .15 && p < .85) split++;
    const b = (Math.floor(q.x * 5) / 5).toFixed(1); (buckets[b] = buckets[b] || []).push(p); }
  const flips = runs.reduce((s, x) => s + x.log.filter(e => e.flip).length, 0), decisions = runs.reduce((s, x) => s + x.log.filter(e => e.first === 'in' || e.first === 'out').length, 0);
  // does it go for the side with more fish? (fish it saw on each side when it decided; a change of mind starts on the other side on purpose)
  let more = 0, went = 0, tie = 0, tieOut = 0;
  for (const x of runs) for (const e of x.log) if ((e.first === 'in' || e.first === 'out') && e.fIn !== undefined) {
    const flipped = x.log.some(q => q.i === e.i && q.flip); const final = flipped ? (e.first === 'in' ? 'out' : 'in') : e.first;
    if (Math.abs(e.fIn - e.fOut) >= 2) { more++; if ((e.fOut > e.fIn) === (final === 'out')) went++; } else if (e.fIn === e.fOut) { tie++; if (final === 'out') tieOut++; } }
  out.predict = { entropy: H / n, split: split / n, rocks: n, flipRate: flips / decisions, moreFish: went / Math.max(1, more), tieOut: tieOut / Math.max(1, tie) };
  if (!quiet) {
    console.log(`choices: ${n} rocks seen often enough; average uncertainty ${(H / n).toFixed(2)} bits (0 = always the same side, 1 = coin toss); ${(100 * split / n).toFixed(0)}% of rocks go either way at least 15% of the time; changes its mind on ${(100 * flips / decisions).toFixed(1)}% of rocks`);
    console.log(`when one side of a rock has 2 or more extra fish it goes to that side ${(100 * out.predict.moreFish).toFixed(0)}% of the time (${more} cases); with equal fish it stays out ${(100 * out.predict.tieOut).toFixed(0)}%`);
    console.log('share of times it stays out past the rock, by where the rock is: ' + Object.keys(buckets).sort().map(b => `x ${b}-${(+b + .2).toFixed(1)}: ${(100 * stat(buckets[b]).m).toFixed(0)}%`).join(', '));
  }
}
return out;
}
const out = main ? simulate() : null;
module.exports = { simulate, play, PLAYERS };

if (main && process.argv.includes('--crashes')) for (const kind of Object.keys(PLAYERS)) { const c = out[kind].runs.filter(x => x.crash).slice(0, 12); console.log(kind, c.map(x => x.blame + ' ' + JSON.stringify(x.crashRock)).join('\n  ')); }
if (main && process.env.LOG) { const [kind, seed, i] = process.env.LOG.split(','); const x = play(+seed, kind); console.log(x.log.filter(e => e.i == +i || e.i == +i - 1 || e.i == +i + 1)); }
if (main && process.argv.includes('--where')) for (const kind of Object.keys(PLAYERS)) { const h = {}; out[kind].runs.filter(x => x.crash).forEach(x => { const k = x.crashRock.t + ' x' + x.crashRock.x + ' ' + x.blame; h[k] = (h[k] || 0) + 1; }); console.log(kind, Object.entries(h).sort((a, b) => b[1] - a[1]).slice(0, 8).map(e => e[0] + ': ' + e[1]).join(' | ')); }
