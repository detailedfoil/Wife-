// Seal Canoe online (developer mode): two seals on one machine (localhost rooms use a BroadcastChannel; the second player's storage is
// prefixed so it is another seal), with a pretend network delay and jitter on every message. Checks: one paddle per phone, the guest's
// own strokes move the canoe at once, strokes in sync count despite the delay, both phones show the same canoe, lives and the end
// match, the same final score on both, and when the friend leaves the other phone takes both paddles.
// Serve the repo root on 8123 first.   PLAYWRIGHT=playwright node tools/clinic/canoe_online_check.js [WxH] [en|fi] [delay ms]
const { launch, enter } = require('../shore-layout/harness');
const fs = require('fs');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const LANG = process.argv[3] || 'en';
const DELAY = +(process.argv[4] || 120);
const URL = process.env.NORPPA_URL || 'http://127.0.0.1:8123/norppa/index.html';
fs.mkdirSync(OUT, { recursive: true });
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const SAVE = (name, coat) => ({ name, dev: true, stage: 2, ageMs: 7 * 864e5, xp: 5000, maxLevel: 16, lookChosen: 1, tut: 9, coins: 5000, stats: { food: 90, joy: 80, energy: 100, clean: 95 },
  appearance: coat ? { coat } : undefined, wearing: name === 'Tuuli' ? { head: 'pipo_red' } : {}, owned: { game_swim: true, pipo_red: true },
  settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } });
let bad = 0;
const check = (name, ok, info) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const L = (en, fi) => (LANG === 'fi' ? fi : en);
const until = async (page, fn, ms, arg) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn, arg).catch(() => false)) return true; await page.waitForTimeout(60); } return false; };
const clickWhen = async (page, label, ms = 8000) => { await page.waitForTimeout(1100); const t0 = Date.now(); while (Date.now() - t0 < ms) { await page.waitForTimeout(300); const done = await page.evaluate((l) => { const b = [...document.querySelectorAll('#modalCard button')].find((x) => x.textContent.trim().startsWith(l)); if (!b || document.getElementById('modal').hidden) return false; b.click(); return true; }, label); if (done) { await page.waitForTimeout(500); return true; } } return false; };
const shot = async (p, name) => { await p.bringToFront(); await p.waitForTimeout(350); await p.screenshot({ path: OUT + name + '_' + LANG + '_' + W + 'x' + H + '.png' }); };
const closeModals = async (p) => { for (let i = 0; i < 6; i++) { await p.evaluate(() => { const bs = document.querySelectorAll('#modalCard button'); if (bs.length && !document.getElementById('modal').hidden) bs[bs.length - 1].click(); }); await p.waitForTimeout(450); } };
const sim = (p) => p.evaluate(() => { const s = PN.Games.ext.canoe.peek(); return s && { x: s.x, y: s.y, h: s.h, dist: s.dist, pairs: s.pairs, count: s.count, lives: s.lives, over: s.over, fish: s.fish, t: s.t, last: s.last.slice() }; });
/* each page presses its own key every period from a shared wall-clock start, for secs (offset: this page presses that much later) */
const paddleAt = (p, start, secs, period, offset, key) => p.evaluate(([start, secs, period, offset, key]) => new Promise((res) => {
  let n = 0;
  const iv = setInterval(() => {                     // timers keep running in a tab that is not in front, unlike frames
    const now = Date.now();
    if (now >= start + offset + n * period) { window.dispatchEvent(new KeyboardEvent('keydown', { key })); n = Math.floor((now - start - offset) / period) + 1; }
    if (now >= start + secs * 1000) { clearInterval(iv); res(n); }
  }, 5);
}), [start, secs, period, offset, key]);

(async () => {
  const init = () => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); } catch (e) {} };
  const args = ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
  const { browser, context, page: a, errors } = await launch({ width: W, height: H, save: SAVE('Pip'), init, args });
  const b = await context.newPage();
  b.on('pageerror', (e) => errors.push('B pageerror: ' + e.message));
  await b.addInitScript(() => { const P = 'B:', g = Storage.prototype.getItem, s = Storage.prototype.setItem, r = Storage.prototype.removeItem; Storage.prototype.getItem = function (k) { return g.call(this, P + k); }; Storage.prototype.setItem = function (k, v) { return s.call(this, P + k, v); }; Storage.prototype.removeItem = function (k) { return r.call(this, P + k); }; });
  await b.addInitScript(([save, d]) => { try { localStorage.setItem('pikkunorppa.fbask', d); const now = Date.now(); localStorage.setItem('pikkunorppa.save.v1', JSON.stringify(Object.assign({ createdAt: now - 20 * 864e5, lastSeen: now, coins: 5000, handAsked: 1 }, save))); } catch (e) {} }, [SAVE('Tuuli', 'brown'), today()]);
  for (const p of [a, b]) await p.addInitScript((delay) => {
    const post = BroadcastChannel.prototype.postMessage, close = BroadcastChannel.prototype.close;
    BroadcastChannel.prototype.postMessage = function (m) { const self = this; setTimeout(() => { try { post.call(self, m); } catch (e) {} }, delay * (0.67 + Math.random() * 0.66)); };
    BroadcastChannel.prototype.close = function () { const self = this; setTimeout(() => close.call(self), delay * 2); };
  }, DELAY);
  await b.setViewportSize({ width: W, height: H });
  await b.goto(URL + '?pr=0.4'); await b.waitForSelector('#titleGo:not([hidden])', { timeout: 30000 }); await enter(b);
  await a.reload(); await a.waitForSelector('#titleGo:not([hidden])', { timeout: 30000 }); await enter(a); await a.waitForTimeout(500);

  await a.evaluate(() => { PN.UI.closeSheet(); PN.Online.open(); }); await a.waitForTimeout(900); await clickWhen(a, L('Make a room', 'Tee huone'));
  const code = await a.evaluate(() => PN.Online.room);
  await b.evaluate((c) => PN.Online.join(c), code);
  check('two seals meet in room ' + code, await until(a, () => !!PN.Online.friend, 9000) && await until(b, () => !!PN.Online.friend, 9000));
  await a.waitForTimeout(4500);
  const startGame = async () => {
    await a.evaluate(() => { PN.UI.closeSheet(); PN.Game.startGame('canoe'); });
    const asked = await until(b, () => !document.getElementById('modal').hidden && /canoe|kanootin/.test(document.getElementById('modalCard').textContent), 9000);
    return asked;
  };
  check('the host taps Seal Canoe: a co-op invite arrives', await startGame());
  await shot(b, 'canoe_online_invite');
  await clickWhen(b, L('Join', 'Liity'));
  check('both are paddling', await until(a, () => PN.Games.active === 'canoe' && PN.Games.ext.canoe.peek(), 15000) && await until(b, () => PN.Games.active === 'canoe' && PN.Games.ext.canoe.peek(), 15000));
  console.log('     round trip measured by the room: ' + Math.round(await a.evaluate(() => (PN.Games.net && PN.Games.net.rtt()) || 0)) + ' ms (pretend delay ' + DELAY + ' ms each way)');
  const roles = [await a.evaluate(() => PN.Games.ext.canoe.netInfo()), await b.evaluate(() => PN.Games.ext.canoe.netInfo())];
  check('the host holds the left paddle, the guest the right', roles[0].host && roles[0].pad === 0 && !roles[1].host && roles[1].pad === 1, JSON.stringify(roles));
  const pads = await b.evaluate(() => ({ big: document.querySelectorAll('.cn-pad.big').length, all: document.querySelectorAll('.cn-pad').length, mate: !!document.querySelector('.cn-mate') }));
  check('each phone shows one big paddle button and the friend\'s name', pads.big === 1 && pads.all === 1 && pads.mate, JSON.stringify(pads));
  await until(a, () => PN.Games.ext.canoe.peek().t > 1.5, 8000);
  // the guest taps anywhere: only the right paddle, and its own canoe reacts at once
  const g0 = await sim(b), h0 = await sim(a);
  const instant = await b.evaluate(() => { const s = PN.Games.ext.canoe.peek(), c = s.count; PN.Games.pointer('down', 20, 500); return s.count === c + 1 && s.last[1] === s.t && s.last[0] < 0; });
  check('the guest\'s tap (on the left side even) strokes the right paddle, at once on the guest\'s phone', instant);
  check('the host gets the guest\'s stroke', await until(a, (c) => PN.Games.ext.canoe.peek().count === c + 1 && PN.Games.ext.canoe.peek().last[1] > 0, 3000, h0.count));
  // both paddle in sync, each pressing on their own phone at the same moments, with the network delay in between
  await a.waitForTimeout(800);
  if (process.env.DEBUG) await a.evaluate(() => { PN.Games.cnLog = []; });
  const p0 = await sim(a), start = Date.now() + 600;
  await Promise.all([paddleAt(a, start, 9, 550, 0, ' '), paddleAt(b, start, 9, 550, 40, ' ')]);
  const p1 = await sim(a);
  if (process.env.DEBUG) { console.log('A', JSON.stringify(await a.evaluate(() => PN.Games.cnLog))); console.log('fps', await a.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 > 1000) r(n); else requestAnimationFrame(f); }; f(); })), await b.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 > 1000) r(n); else requestAnimationFrame(f); }; f(); }))); }
  const syncPct = Math.round(200 * (p1.pairs - p0.pairs) / (p1.count - p0.count));
  check('strokes made together count as in sync on the host despite the delay', syncPct >= 85, syncPct + '% of ' + (p1.count - p0.count) + ' strokes');
  await Promise.all([shot(a, 'canoe_online_host'), b.screenshot({ path: OUT + 'canoe_online_guest_' + LANG + '_' + W + 'x' + H + '.png' })]);
  const gaps = [];
  for (let i = 0; i < 6; i++) { const [x, y] = [await sim(a), await sim(b)]; gaps.push(Math.hypot(x.x - y.x, x.y - y.y) - Math.hypot(x.vx || 0, 0)); await a.waitForTimeout(250); }
  const dist = Math.max(...(await Promise.all([0, 1, 2, 3, 4].map(async () => { const [x, y] = await Promise.all([sim(a), sim(b)]); return Math.abs(x.x - y.x) + Math.abs((x.y - x.t * 0) - y.y) * 0; }))));
  const both = await Promise.all([sim(a), sim(b)]);
  const sep = Math.hypot(both[0].x - both[1].x, both[0].y - both[1].y), speedNow = 12;
  check('both phones show the canoe in about the same place (within what one network trip covers)', sep < 0.25 * speedNow + 0.8, sep.toFixed(2) + ' m apart');
  const jump = (await b.evaluate(() => PN.Games.ext.canoe.netInfo())).jump;
  console.log('     largest correction on the guest so far: ' + jump.toFixed(2) + ' m');
  // into the obstacles (a test shortcut on the host) and paddle blind until all three lives are gone
  await a.evaluate(() => { const s = PN.Games.ext.canoe.peek(), y = 340; s.y = s.prev.y = y; s.x = s.prev.x = s.river.safe(y); s.h = s.prev.h = 0; s.vx = 0; s.vy = 5; });
  const s2 = Date.now() + 300;
  let over = false;
  for (let i = 0; i < 30 && !over; i++) {
    await Promise.all([paddleAt(a, s2 + i * 1500, 1.5 * (i + 1) + 0.3, 550, 0, ' '), paddleAt(b, s2 + i * 1500, 1.5 * (i + 1) + 0.3, 550, 30, ' ')]).catch(() => {});
    over = await a.evaluate(() => !PN.Games.active || PN.Games.ext.canoe.peek().over);
  }
  check('three hits end the run on the host', over);
  check('and on the guest too', await until(b, () => !PN.Games.active || PN.Games.ext.canoe.peek().over, 4000));
  const cards = await Promise.all([a, b].map((p) => until(p, () => !!document.querySelector('#modalCard .cn-result'), 20000)));
  check('both get the canoe result card', cards.every(Boolean), cards.every(Boolean) ? '' : JSON.stringify(await Promise.all([a, b].map((p) => p.evaluate(async () => ({ active: PN.Games.active, tut: !!document.querySelector('.g-tut:not([hidden])') && document.querySelector('.g-tut:not([hidden])').innerText.slice(0, 50), modal: !document.getElementById('modal').hidden && document.querySelector('#modalCard').innerText.slice(0, 80), frames: await new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 600) requestAnimationFrame(f); else r(n); }; requestAnimationFrame(f); setTimeout(() => r(n), 1500); }), hidden: document.hidden, s: PN.Games.ext.canoe.peek() && { over: PN.Games.ext.canoe.peek().over, lives: PN.Games.ext.canoe.peek().lives } }))))));
  await a.waitForTimeout(800);
  const scores = await Promise.all([a, b].map((p) => p.evaluate(() => (document.querySelector('#modalCard .bigscore') || {}).textContent)));
  check('the same final score on both phones', scores[0] && scores[0] === scores[1], scores.join(' vs '));
  await Promise.all([shot(a, 'canoe_online_result'), b.screenshot({ path: OUT + 'canoe_online_result_guest_' + LANG + '_' + W + 'x' + H + '.png' })]);
  await closeModals(a); await closeModals(b);
  await a.waitForTimeout(1500);
  // a second trip: the guest leaves part way, the host takes both paddles
  check('a second trip starts', await startGame());
  await clickWhen(b, L('Join', 'Liity'));
  await until(a, () => PN.Games.active === 'canoe' && PN.Games.ext.canoe.peek() && PN.Games.ext.canoe.peek().t > 1, 15000);
  await b.evaluate(() => PN.Online.leave());
  check('when the friend leaves, the host goes on alone', await until(a, () => PN.Games.ext.canoe.netInfo().solo, 9000));
  const solo = await a.evaluate(() => new Promise((res) => { const s = PN.Games.ext.canoe.peek(), c = s.count; window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' })); setTimeout(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' })); res({ n: s.count - c, l: s.last[0] > 0 && s.last[1] > 0, pads: document.querySelectorAll('.cn-pad').length }); }, 30); }));
  check('alone, both paddles answer this phone', solo.l && solo.pads === 2, JSON.stringify(solo));
  await shot(a, 'canoe_online_solo');
  await a.evaluate(() => document.getElementById('gQuit').click());
  await a.waitForTimeout(1500); await closeModals(a);
  const errs = errors.filter((e) => !/TUNNEL|Failed to load resource|open-meteo|supabase/i.test(e));
  check('no page errors', errs.length === 0, errs.join(' | ').slice(0, 400));
  await browser.close();
  console.log(bad ? bad + ' check(s) failed' : 'all canoe online checks passed');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
