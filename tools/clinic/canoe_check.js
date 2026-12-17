// Seal Canoe (developer mode) in the real game: the Play tab, the pick card, the hands-on tutorial, paddling with real taps and
// keys, steering, the result card, and that the game is nowhere with developer mode off. Saves screenshots as it goes.
// Serve the repo root on 8123 first.   PLAYWRIGHT=playwright node tools/clinic/canoe_check.js [WxH] [en|fi]
const { launch, enter } = require('../shore-layout/harness');
const fs = require('fs');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const LANG = process.argv[3] || 'en';
fs.mkdirSync(OUT, { recursive: true });
const SAVE = (dev) => ({ name: 'Pip', dev, dailyAsked: 1, gift: { last: new Date().toISOString().slice(0, 10), streak: 1 }, stage: 2, ageMs: 7 * 864e5, xp: 5000, maxLevel: 16, lookChosen: 1, tut: 9, coins: 5000, stats: { food: 90, joy: 80, energy: 100, clean: 95 },
  wearing: { head: 'pipo_red' }, owned: { game_swim: true, game_stack: true, game_canoe: true, pipo_red: true },
  settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } });
let bad = 0;
const check = (name, ok, info) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const L = (en, fi) => (LANG === 'fi' ? fi : en);
const until = async (page, fn, ms, arg) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn, arg).catch(() => false)) return true; await page.waitForTimeout(60); } return false; };
const clickWhen = async (page, label, ms = 8000) => { await page.waitForTimeout(1100); const t0 = Date.now(); while (Date.now() - t0 < ms) { await page.waitForTimeout(300); const done = await page.evaluate((l) => { const b = [...document.querySelectorAll('#modalCard button')].find((x) => x.textContent.trim().startsWith(l)); if (!b || document.getElementById('modal').hidden) return false; b.click(); return true; }, label); if (done) { await page.waitForTimeout(500); return true; } } return false; };
const shot = async (p, name) => { await p.waitForTimeout(250); await p.screenshot({ path: OUT + name + '_' + LANG + '_' + W + 'x' + H + '.png' }); };
const sim = (p) => p.evaluate(() => { const s = PN.Games.ext.canoe.peek(); return s && { x: s.x, y: s.y, h: s.h, w: s.w, dist: s.dist, pairs: s.pairs, count: s.count, streak: s.streak, best: s.best, v: Math.hypot(s.vx, s.vy), t: s.t }; });
/* paddle with keys for secs: both together every period (pads [0,1]), or one side */
const paddle = (p, secs, pads, period = 550) => p.evaluate(([secs, pads, period]) => new Promise((res) => {
  const keys = { 0: 'a', 1: 'd' }, t0 = performance.now(); let next = t0;
  const tick = () => {
    const now = performance.now();
    if (now >= next) { pads.forEach((pd) => window.dispatchEvent(new KeyboardEvent('keydown', { key: keys[pd] }))); next += period; }
    if (now - t0 >= secs * 1000) { res(true); return; }
    requestAnimationFrame(tick);
  };
  tick();
}), [secs, pads, period]);

(async () => {
  const init = () => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); } catch (e) {} };
  const { browser, page: a, errors } = await launch({ width: W, height: H, save: SAVE(true), init });
  await enter(a); await a.waitForTimeout(600);

  await a.evaluate(() => { PN.Game.openSheet ? PN.Game.openSheet('play') : PN.UI.openSheet('play'); });
  await a.waitForTimeout(900);
  const row = await a.evaluate(() => !!document.querySelector('#sheetBody [data-id="canoe"]'));
  check('Play tab (developer mode): Seal Canoe in the Play list', row);
  await a.evaluate(() => { const r = document.querySelector('#sheetBody [data-id="canoe"]'); if (r) r.scrollIntoView({ block: 'center' }); });
  await shot(a, 'canoe_play_tab');
  for (let i = 0; i < 12; i++) {   // clear any one-time welcome cards first
    await a.waitForTimeout(900);
    const open = await a.evaluate(() => { const m = document.getElementById('modal'); if (m.hidden) return false; const b = document.querySelector('#modalCard button'); if (b) b.click(); return true; });
    if (!open && i > 6) break;
  }
  for (let i = 0; i < 12; i++) {   // a gift or news card can pop up first: thank it and ask again
    await a.evaluate(() => { PN.UI.closeSheet(); PN.Game.startGame('canoe'); });
    await a.waitForTimeout(1200);
    if (await a.evaluate(() => PN.Games.active === 'canoe' || document.getElementById('modal').hidden)) break;
    await clickWhen(a, '', 4000); await a.waitForTimeout(900);
  }
  const acts = await a.evaluate(() => [...document.querySelectorAll('#modalCard button')].map((b) => b.textContent.trim()));
  check('outside a room no pick card: the canoe starts at once', !acts.length || !await a.evaluate(() => !document.getElementById('modal').hidden && /Seal Canoe|Melo/.test(document.getElementById('modalCard').textContent)), acts.join(' | '));
  await shot(a, 'canoe_pick');
  check('the game starts', await until(a, () => PN.Games.active === 'canoe', 6000));
  await a.waitForTimeout(600); await shot(a, 'canoe_lake');   // the lake with its obstacles, before the test clears them
  // the handling checks below paddle blind, so clear the first 300 m of obstacles (the river shape stays)
  await a.evaluate(() => { const s = PN.Games.ext.canoe.peek(); for (let i = 0; i < 25; i++) s.river.seg(i).obs.length = 0; });
  await a.waitForTimeout(500);
  await shot(a, 'canoe_start');
  // the hands-on tutorial: tap the left side, then the right side
  check('tutorial: first a card asking for the left paddle', await until(a, () => !!document.querySelector('.g-tut:not([hidden])'), 6000));
  await a.waitForTimeout(400);
  await shot(a, 'canoe_tutorial');
  const s0 = await sim(a);
  await a.mouse.click(W * 0.75, H * 0.6);           // the wrong side does nothing
  await a.waitForTimeout(300);
  check('tapping the right side does not pass the left-paddle step', (await sim(a)).count === s0.count);
  await a.mouse.click(W * 0.25, H * 0.6);
  await a.waitForTimeout(250);
  check('tapping the left side paddles left', (await sim(a)).count === s0.count + 1);
  check('then a card asks for the right paddle', await until(a, () => PN.Games.ext.canoe.peek().t > 0.5 && !!document.querySelector('.g-tut:not([hidden])'), 4000));
  const hL = (await sim(a)).h;
  check('the left stroke turned the canoe right', hL > 0.05, 'heading ' + hL.toFixed(2));
  await a.waitForTimeout(400);
  await shot(a, 'canoe_tutorial_right');
  await a.mouse.click(W * 0.75, H * 0.6);
  await a.waitForTimeout(1200);
  // paddle in sync with the keys
  const before = await sim(a);
  await paddle(a, 3, [0, 1]);
  await shot(a, 'canoe_paddling');
  await paddle(a, 5, [0, 1]);
  const after = await sim(a);
  check('keys A and D together paddle in sync', after.pairs - before.pairs >= 10, (after.pairs - before.pairs) + ' pairs');
  check('the canoe moves downstream at a good speed', after.dist - before.dist > 50 && after.v > 7, Math.round(after.dist - before.dist) + ' m, ' + after.v.toFixed(1) + ' m/s');
  check('no sync streak label (owner 17 Dec)', await a.evaluate(() => document.querySelector('.cn-streak.on') === null));
  const hud = await a.evaluate(() => ({ score: +document.getElementById('gScore').textContent, m: +document.getElementById('gTime').textContent }));
  check('score counts fish only, metres on screen', hud.score === (await a.evaluate(() => PN.Games.ext.canoe.peek().fish)) * 10 && hud.m > 20, JSON.stringify(hud));
  // steering: the right paddle alone turns left
  const h0 = (await sim(a)).h;
  await paddle(a, 1.2, [1]);
  await a.waitForTimeout(500);
  const h1 = (await sim(a)).h;
  check('the right paddle alone turns the canoe left', h1 < h0 - 0.2, h0.toFixed(2) + ' -> ' + h1.toFixed(2));
  await shot(a, 'canoe_turn');
  // leave it alone: the river carries it
  const d0 = await sim(a);
  await a.waitForTimeout(3000);
  const d1 = await sim(a);
  check('with no paddling the canoe keeps drifting downstream', d1.y > d0.y + 1, (d1.y - d0.y).toFixed(1) + ' m in 3 s');
  check('3 hearts on screen (owner 17 Dec)', await a.evaluate(() => document.querySelectorAll('.cn-lives i.on').length === 3 && PN.Games.ext.canoe.peek().lives === 3));
  // the water in the boat by lives left (owner 17 Dec: one hit half full, two almost full)
  await a.evaluate(() => PN.Games.ext.canoe.camTest({ D: 4.2, elev: 0.75 }));
  for (const [L, n] of [[3, '0_dry'], [2, '1_half'], [1, '2_almost']]) { await a.evaluate((L) => { PN.Games.ext.canoe.peek().lives = L; }, L); await paddle(a, 2.2, [0, 1]); await shot(a, 'canoe_water_' + n); }
  await a.evaluate(() => { PN.Games.ext.canoe.peek().lives = 3; PN.Games.ext.canoe.camTest(null); });
  // jump ahead to the stretch with logs, rocks and ice (a test shortcut), then paddle blind until the first crash
  await a.evaluate(() => { const s = PN.Games.ext.canoe.peek(), y = 330; s.y = s.prev.y = y; s.x = s.prev.x = s.river.safe(y); s.h = s.prev.h = 0; s.vx = 0; s.vy = 4; });
  await a.waitForTimeout(1500);
  const things = await a.evaluate(() => { const s = PN.Games.ext.canoe.peek(); let o = 0, f = 0; for (let i = 27; i < 36; i++) { const g = s.river.seg(i); o += g.obs.length; f += g.fish.length; } return { o, f }; });
  check('logs, rocks and ice ahead in the obstacle stretch', things.o >= 6, JSON.stringify(things));
  await shot(a, 'canoe_obstacles');
  let lostShot = false, shots2 = false;
  for (let i = 0; i < 90; i++) {
    await paddle(a, 1, [0, 1]);
    const st = await a.evaluate(() => { const s = PN.Games.ext.canoe.peek(); return { lives: s.lives, over: s.over, imm: s.imm }; });
    if (!lostShot && st.lives < 3) { lostShot = true; await a.waitForTimeout(900); await shot(a, 'canoe_hit'); }
    if (st.lives === 1 && !shots2) { shots2 = true; await a.waitForTimeout(900); await shot(a, 'canoe_hit2'); }
    if (st.over) { await a.evaluate(() => PN.Games.ext.canoe.camTest({ D: 4.2, elev: 0.75 })); await a.waitForTimeout(700); await shot(a, 'canoe_water_3_sinks'); }
    if (st.over) break;
  }
  const end = await sim(a);
  check('crashing into obstacles 3 times ends the trip', await a.evaluate(() => PN.Games.ext.canoe.peek().over), 'at ' + Math.round(end.dist) + ' m');
  check('the result card shows the canoe lines', await until(a, () => !!document.querySelector('#modalCard .cn-result'), 8000));
  await a.waitForTimeout(700);
  const res = await a.evaluate(() => document.querySelector('#modalCard').innerText);
  check('the result lists distance and fish, nothing about sync', /Distance|Matka/.test(res) && !/sync|tahdissa/i.test(res), res.replace(/\s+/g, ' ').slice(0, 160));
  await shot(a, 'canoe_result');
  for (let i = 0; i < 5; i++) { await a.evaluate(() => { const bs = document.querySelectorAll('#modalCard button'); if (bs.length && !document.getElementById('modal').hidden) bs[bs.length - 1].click(); }); await a.waitForTimeout(450); }

  // developer mode off: nowhere to be seen
  await a.evaluate(() => { PN.Game.state.dev = false; });
  await a.evaluate(() => { PN.Game.openSheet ? PN.Game.openSheet('play') : PN.UI.openSheet('play'); });
  await a.waitForTimeout(800);
  check('developer mode off: no canoe on the Play tab', !(await a.evaluate(() => !!document.querySelector('#sheetBody [data-id="canoe"]'))));
  for (let i = 0; i < 12; i++) {   // clear any one-time welcome cards first
    await a.waitForTimeout(900);
    const open = await a.evaluate(() => { const m = document.getElementById('modal'); if (m.hidden) return false; const b = document.querySelector('#modalCard button'); if (b) b.click(); return true; });
    if (!open && i > 6) break;
  }
  await a.evaluate(() => { PN.UI.closeSheet(); PN.Game.startGame('canoe'); });
  await a.waitForTimeout(900);
  check('developer mode off: it cannot be started', await a.evaluate(() => !PN.Games.active && document.getElementById('modal').hidden));
  const errs = errors.filter((e) => !/Failed to load resource/.test(e));   // the sandbox has no outside network (weather, rooms)
  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await browser.close();
  console.log(bad ? bad + ' check(s) failed' : 'all canoe game checks passed');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
