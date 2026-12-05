// Ice Cream Stack Co-op (developer mode): two seals take turns on one tower.
// 1. Two seals, one phone: turns alternate, both seals' scoops count, a miss ends it with the co-op result card.
// 2. Online, two players on one machine (localhost rooms use a BroadcastChannel; the second player's storage is prefixed so it is
//    another seal), with a pretend network delay and jitter on every message: both towers stay identical, the watcher's scoop
//    hardly jumps when the friend's drop arrives, only the active player can drop, a double tap drops once, and when the friend
//    leaves the game goes on with this seal taking every turn.
// 3. With developer mode off the game is nowhere: not on the Play tab, and an invite is refused.
// Serve the repo root on 8123 first.   PLAYWRIGHT=playwright node tools/clinic/coop_stack_check.js [WxH] [en|fi] [delay ms]
const { launch, enter } = require('../shore-layout/harness');
const fs = require('fs');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const LANG = process.argv[3] || 'en';
const DELAY = +(process.argv[4] || 120);
const URL = process.env.NORPPA_URL || 'http://127.0.0.1:8123/norppa/index.html';
fs.mkdirSync(OUT, { recursive: true });
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const SAVE = (name, dev, coat) => ({ name, dev, stage: 2, ageMs: 7 * 864e5, xp: 5000, maxLevel: 16, lookChosen: 1, tut: 9, coins: 5000, stats: { food: 90, joy: 80, energy: 100, clean: 95 },
  appearance: coat ? { coat } : undefined, wearing: name === 'Tuuli' ? { head: 'pipo_red' } : {},
  owned: { game_swim: true, game_stack: true, game_puff: true, game_piano: true, game_toss: true, game_coffee: true, game_curl: true, game_sled: true, game_bj: true, game_shuffle: true, game_type: true, pipo_red: true },
  settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } });
let bad = 0;
const check = (name, ok, info) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const L = (en, fi) => (LANG === 'fi' ? fi : en);
const clickWhen = async (page, label, ms = 8000) => { await page.waitForTimeout(1100); const t0 = Date.now(); while (Date.now() - t0 < ms) { await page.waitForTimeout(300); const gone = await page.evaluate((l) => { const b = [...document.querySelectorAll('#modalCard button')].find((x) => x.textContent.trim().startsWith(l)); if (!b || document.getElementById('modal').hidden) return false; b.click(); return true; }, label); if (gone) { await page.waitForTimeout(500); return true; } } return false; };
const until = async (page, fn, ms, arg) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn, arg).catch(() => false)) return true; await page.waitForTimeout(60); } return false; };
const info = (p) => p.evaluate(() => PN.Games.ext.stackco.coInfo());
const tap = (p) => p.evaluate(() => PN.Games.pointer('down', 200, 400));
/* Wait until this page's scoop is sliding near `aim` (an offset from the tower centre), then tap. */
const dropNear = (p, aim, twice) => p.evaluate(([aim, twice]) => new Promise((res) => {
  const t0 = performance.now();
  const step = () => {
    const x = PN.Games.ext.stackco.peek();
    if (x != null && Math.abs(x - aim) < 0.08) { PN.Games.pointer('down', 200, 400); if (twice) PN.Games.pointer('down', 200, 400); res(true); return; }
    if (performance.now() - t0 > 9000) { res(false); return; }
    requestAnimationFrame(step);
  };
  step();
}), [aim, !!twice]);
/* A screenshot of a tab that is not in front can be an old picture, so bring it to front first. */
const shot = async (p, name) => { await p.bringToFront(); await p.waitForTimeout(350); await p.screenshot({ path: OUT + name + '_' + LANG + '_' + W + 'x' + H + '.png' }); };
const closeModals = async (p) => { for (let i = 0; i < 6; i++) { await p.evaluate(() => { const bs = document.querySelectorAll('#modalCard button'); if (bs.length && !document.getElementById('modal').hidden) bs[bs.length - 1].click(); }); await p.waitForTimeout(450); } };

(async () => {
  const init = () => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); } catch (e) {} };
  // two players in one browser: keep the tab that is not in front running at full speed, as two real phones would
  const args = ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
  const { browser, context, page: a, errors } = await launch({ width: W, height: H, save: SAVE('Pip', true), init, args });
  const b = await context.newPage();
  b.on('pageerror', (e) => errors.push('B pageerror: ' + e.message));
  await b.addInitScript(() => { const P = 'B:', g = Storage.prototype.getItem, s = Storage.prototype.setItem, r = Storage.prototype.removeItem; Storage.prototype.getItem = function (k) { return g.call(this, P + k); }; Storage.prototype.setItem = function (k, v) { return s.call(this, P + k, v); }; Storage.prototype.removeItem = function (k) { return r.call(this, P + k); }; });
  await b.addInitScript(([save, d]) => { try { localStorage.setItem('pikkunorppa.fbask', d); localStorage.setItem('pikkunorppa.tut.stackco', '1'); const now = Date.now(); localStorage.setItem('pikkunorppa.save.v1', JSON.stringify(Object.assign({ createdAt: now - 20 * 864e5, lastSeen: now, coins: 5000, handAsked: 1 }, save))); } catch (e) {} }, [SAVE('Tuuli', true, 'brown'), today()]);
  // a pretend network: every room message arrives late, by DELAY ms give or take a third
  for (const p of [a, b]) await p.addInitScript(() => { window.PN = window.PN || {}; });
  for (const p of [a, b]) await p.addInitScript((delay) => {
    const post = BroadcastChannel.prototype.postMessage;
    const close = BroadcastChannel.prototype.close;
    BroadcastChannel.prototype.postMessage = function (m) { const self = this; setTimeout(() => { try { post.call(self, m); } catch (e) {} }, delay * (0.67 + Math.random() * 0.66)); };
    BroadcastChannel.prototype.close = function () { const self = this; setTimeout(() => close.call(self), delay * 2); };   // what was sent before closing still arrives
  }, DELAY);
  await b.setViewportSize({ width: W, height: H });
  await b.goto(URL + '?pr=0.4'); await b.waitForSelector('#titleGo:not([hidden])', { timeout: 30000 }); await enter(b);
  await a.reload(); await a.waitForSelector('#titleGo:not([hidden])', { timeout: 30000 }); await enter(a); await a.waitForTimeout(500);

  /* ---------- 1. Two seals, one phone ---------- */
  await a.evaluate(() => { PN.Game.openSheet ? PN.Game.openSheet('play') : PN.UI.openSheet('play'); });
  await a.waitForTimeout(900);
  const row = await a.evaluate(() => ({ shelf: [...document.querySelectorAll('#sheetBody .shelf')].map((x) => x.textContent).join('|'), row: !!document.querySelector('#sheetBody [data-id="stackco"]') }));
  check('Play tab (developer mode): a Play together group with the co-op game', row.row && /Play together|Pelaa yhdessä/.test(row.shelf), JSON.stringify(row));
  await shot(a, 'coop_play_tab');
  await a.evaluate(() => { PN.UI.closeSheet(); PN.Game.startGame('stackco'); });
  await a.waitForTimeout(700);
  await shot(a, 'coop_pick');
  await clickWhen(a, L('Two seals, one phone', 'Kaksi norppaa'));
  check('one phone: the game starts', await until(a, () => PN.Games.active === 'stackco', 6000));
  await until(a, () => PN.Games.ext.stackco.peek() != null, 6000);
  // the first-time tutorial: the first scoop waits over the tower for a tap
  await until(a, () => !!document.querySelector('.g-tut:not([hidden])'), 6000);
  await a.waitForTimeout(400);
  await shot(a, 'coop_tutorial');
  await a.mouse.click(W / 2, H / 2);
  const seq = [];
  for (let i = 0; i < 6; i++) {
    await until(a, () => PN.Games.ext.stackco.peek() != null, 6000);
    const before = await info(a); seq.push(before.active);
    if (i === 3) await shot(a, 'coop_onephone_turn');
    await dropNear(a, i % 2 ? 0.0 : 0.25);
    await a.waitForTimeout(450);
  }
  const mid = await info(a);
  // the tutorial's tap dropped the first scoop (the first seal's), so the loop starts on the second seal's turn
  check('one phone: turns alternate between the seals', seq.join('') === '101010', seq.join(''));
  check('one phone: both seals\' scoops count', mid.pl[0].placed === 4 && mid.pl[1].placed === 3, JSON.stringify(mid.pl));
  await a.waitForTimeout(600);
  // miss on purpose: tap at the far end of the slide
  await until(a, () => PN.Games.ext.stackco.peek() != null, 6000);
  await dropNear(a, 2.8);
  const over = await until(a, () => !document.getElementById('modal').hidden && !!document.querySelector('#modalCard .co-result'), 12000);
  check('one phone: a miss ends it, and the result card shows both seals', over);
  await a.waitForTimeout(600);
  await shot(a, 'coop_onephone_result');
  await closeModals(a);

  /* ---------- 2. Online ---------- */
  await a.evaluate(() => { PN.UI.closeSheet(); PN.Online.open(); }); await a.waitForTimeout(900); await clickWhen(a, L('Make a room', 'Tee huone'));
  const code = await a.evaluate(() => PN.Online.room);
  await b.evaluate((c) => PN.Online.join(c), code);
  const met = await until(a, () => !!PN.Online.friend, 9000) && await until(b, () => !!PN.Online.friend, 9000);
  check('online: two seals meet in room ' + code, met);
  await a.waitForTimeout(4500);   // a ping or two, for the round trip time
  await a.evaluate(() => { PN.UI.closeSheet(); PN.Game.startGame('stackco'); });
  const asked = await until(b, () => !document.getElementById('modal').hidden && /with you|kanssasi/.test(document.getElementById('modalCard').textContent), 9000);
  check('online: the co-op invite arrives (no competition modes)', asked);
  await shot(b, 'coop_invite');
  await clickWhen(b, L('Join', 'Liity'));
  if (process.env.DEBUG) { await a.evaluate(() => { PN.Games.coLog = 1; }); await b.evaluate(() => { PN.Games.coLog = 1; }); }
  const playing = await until(a, () => PN.Games.active === 'stackco', 15000) && await until(b, () => PN.Games.active === 'stackco', 15000);
  check('online: both are playing', playing);
  console.log('     round trip measured by the room: ' + Math.round(await a.evaluate(() => (PN.Games.net && PN.Games.net.rtt()) || 0)) + ' ms (pretend delay ' + DELAY + ' ms each way)');
  await until(a, () => PN.Games.ext.stackco.peek() != null, 9000);
  const pip = await a.evaluate(() => ({ pip: !!document.getElementById('vsPip'), pill: !!(document.getElementById('gVs') && !document.getElementById('gVs').hidden) }));
  check('online: no corner picture or score pill in a co-op game', !pip.pip && !pip.pill, JSON.stringify(pip));
  // the guest cannot drop on the host's turn
  await until(b, () => PN.Games.ext.stackco.coInfo().mode === 'slide', 9000);
  const gi = await info(b);
  await tap(b); await b.waitForTimeout(250);
  const gi2 = await info(b);
  check('online: the guest\'s tap on the host\'s turn does nothing', gi.active === 0 && gi2.layers === gi.layers && gi2.turn === gi.turn, JSON.stringify([gi.active, gi.layers, gi2.layers]));
  const jumps = [], same = [];
  for (let i = 0; i < 8; i++) {
    const host = i % 2 === 0, p = host ? a : b, other = host ? b : a;
    await until(p, () => PN.Games.ext.stackco.peek() != null && PN.Games.ext.stackco.coInfo().active === PN.Games.ext.stackco.coInfo().me, 9000);
    if (i === 2) await Promise.all([a.screenshot({ path: OUT + 'coop_online_host_' + LANG + '_' + W + 'x' + H + '.png' }), b.screenshot({ path: OUT + 'coop_online_guest_' + LANG + '_' + W + 'x' + H + '.png' })]);
    await dropNear(p, [0.3, -0.2, 0.0, 0.15, 0.0, -0.25, 0.1, 0.0][i], i === 4);   // drop 5 is a double tap
    await until(other, (n) => { const c = PN.Games.ext.stackco.coInfo(); return c && c.layers >= n; }, 4000, i + 1); await other.waitForTimeout(250);
    const [ia, ib] = [await info(a), await info(b)];
    same.push(JSON.stringify(ia.top) === JSON.stringify(ib.top) && ia.points === ib.points && ia.layers === ib.layers);
    if (ia.layers !== i + 1 || ib.layers !== i + 1) same.push(false);
    jumps.push(+(host ? ib.jump : ia.jump || 0).toFixed(3)); if (process.env.DEBUG) console.log('   ', i, JSON.stringify(host ? ib.dbg : ia.dbg));
  }
  check('online: both towers are identical after every drop, a double tap drops once', same.every(Boolean), same.map((x) => (x ? 1 : 0)).join(''));
  const worst = Math.max(...jumps);
  if (process.env.DEBUG) { const la = (await info(a)).log, lb = (await info(b)).log; console.log('A', JSON.stringify(la)); console.log('B', JSON.stringify(lb)); }
  console.log('     drops that arrived before the watcher\'s scoop started: ' + (await info(a)).early + ' / ' + (await info(b)).early);
  check('online: the watcher\'s scoop hardly jumps when the drop arrives (worst ' + worst + ' of a 6-wide slide)', worst < 0.6, jumps.join(','));
  // the guest leaves: the host carries on alone
  await b.evaluate(() => PN.Online.leave());
  const alone = await until(a, () => { const c = PN.Games.ext.stackco.coInfo(); return c && c.solo; }, 9000);
  check('online: when the friend leaves, the game goes on solo', alone);
  const t1 = await info(a);
  await until(a, () => PN.Games.ext.stackco.peek() != null, 9000); await dropNear(a, 0.0); await a.waitForTimeout(500);
  await until(a, () => PN.Games.ext.stackco.peek() != null, 9000); await dropNear(a, 0.0); await a.waitForTimeout(500);
  const t2 = await info(a);
  check('online: alone, this seal takes every turn', t2.layers === t1.layers + 2, t1.layers + ' -> ' + t2.layers);
  await shot(a, 'coop_online_solo');
  await until(a, () => PN.Games.ext.stackco.peek() != null, 9000); await dropNear(a, -2.8);
  const res = await until(a, () => !document.getElementById('modal').hidden && !!document.querySelector('#modalCard .co-result'), 14000);
  check('online: the result card shows both seals', res);
  await a.waitForTimeout(500);
  await shot(a, 'coop_online_result');
  await closeModals(a); await closeModals(b);
  await a.evaluate(() => PN.Online.leave && PN.Online.leave());

  /* ---------- 3. developer mode off ---------- */
  await b.evaluate(() => { const st = PN.Game.state; st.dev = false; PN.UI.openSheet ? PN.UI.openSheet('play') : null; });
  await b.waitForTimeout(800);
  const hidden = await b.evaluate(() => ({ row: !!document.querySelector('#sheetBody [data-id="stackco"]'), owned: PN.Sim.gameOwned(PN.Game.state, 'stackco'), start: PN.Game.raceStart('stackco', { seed: 1, coop: true, me: 1 }) }));
  check('developer mode off: no co-op row, not owned, cannot be started from an invite', !hidden.row && !hidden.owned && !hidden.start, JSON.stringify(hidden));
  const errs = errors.filter((e) => !/TUNNEL|Failed to load resource|open-meteo|supabase/i.test(e));
  check('no page errors', errs.length === 0, errs.join(' | ').slice(0, 400));
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
