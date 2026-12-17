/* Checks that play stats record a developer's plays of unreleased games as 'dev-<id>' (with 'full' when "Keep all stats full" is on),
   still record released games, and never record unreleased games outside Developer Mode, Mum Mode or the DLC. Run: node tools/clinic/track_dev_check.cjs */
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../../norppa/js/track.js'), 'utf8');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };

function load(st, geezer) {
  const sent = [], ls = {};
  const PN = { lang: 'en', GAMES: { ball: { pay: [1, 1] }, zamboni: { dev: true, pay: [5.5, 1] } }, Theme: { geezer: !!geezer }, Sim: { level: () => ({ level: 3 }) } };
  const win = { PN, addEventListener() {} };
  const ctx = {
    window: win, PN, location: { hostname: 'detailedfoil.github.io', href: 'https://detailedfoil.github.io/Wife-/norppa/', origin: 'https://detailedfoil.github.io' },
    localStorage: { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); } },
    sessionStorage: { getItem: () => null, removeItem() {} }, document: { referrer: '', visibilityState: 'hidden', addEventListener() {} },
    navigator: {}, URL, JSON, Math, Date, Object, Array, String, Promise, isFinite, crypto: { randomUUID: () => 'id-' + Math.random() },
    fetch: (u, o) => { if (/events/.test(u)) JSON.parse(o.body).forEach((r) => sent.push(r)); return new Promise(() => {}); },
  };
  vm.runInNewContext(src.replace('})(window.PN = window.PN || {});', '})(PN);'), ctx);
  PN.Track.start(() => st);
  return { T: PN.Track, rows: () => JSON.parse(ls['pikkunorppa.q'] || '[]').filter((r) => /^game_/.test(r.event)) };
}
const base = (dev, full) => ({ dev, coins: 0, settings: { stats: true, statsFull: full }, stats: {} });
const R = { coins: 120, joy: 5, tired: 20, taste: 0, happy: 8, muck: 0 };

let t = load(base(true, true));
t.T.game('zamboni', false, 240, 22, R, 60, null, false);
let r = t.rows();
ok(r.length === 1 && r[0].game === 'dev-zamboni', 'dev mode: Zamboni recorded as dev-zamboni');
ok(r[0] && r[0].coins === 120 && r[0].duration_sec === 240 && r[0].score === 22, 'coins, seconds and score kept');
ok(r[0] && r[0].info === 'full', 'Keep all stats full marked in info');
t.T.game('ball', false, 40, 10, R, 60, null, false);
ok(t.rows()[1] && t.rows()[1].game === 'ball' && !t.rows()[1].info, 'released game still recorded normally in dev mode');

t = load(base(true, false));
t.T.game('zamboni', false, 240, 22, R, 60, null, false);
ok(t.rows()[0] && t.rows()[0].game === 'dev-zamboni' && !t.rows()[0].info, 'dev mode without full stats: no flag');
t.T.game('zamboni', false, 240, 22, R, 60, null, true);
ok(t.rows().length === 1, 'Mum Mode never recorded');

t = load(base(false, false));
t.T.game('zamboni', false, 240, 22, R, 60, null, false);
ok(t.rows().length === 0, 'unreleased game not recorded outside dev mode');

t = load(base(true, true), true);
t.T.game('zamboni', false, 240, 22, R, 60, null, false);
ok(t.rows().length === 0, 'nothing from the DLC');

const rep = require('../../stats/report.js');
const txt = rep.summary({ generated: 'x', per_game: [{ game: 'ball', plays: 50, players: 12, coins_per_min: 30 }, { game: 'dev-zamboni', plays: 3, players: 1, coins_per_min: 41 }] });
ok(rep.name('dev-zamboni') === 'Zamboni Run (dev test)', 'stats name');
ok(/DEVELOPER TEST PLAYS[^]*Zamboni Run \(dev test\)/.test(txt) && txt.indexOf('Zamboni') > txt.indexOf('DEVELOPER'), 'report lists dev plays apart');
// run on its own it exits with the result; required from test.cjs it must not end the run, or every check after it is skipped
if (require.main === module) process.exit(fails ? 1 : 0); else if (fails) throw new Error(fails + ' dev play-stats checks failed');
