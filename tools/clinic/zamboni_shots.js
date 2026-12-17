// Zamboni Run (developer mode) screenshots and a hands-on run through the first-time tutorial. Serve the repo on 8123 first.
//   PLAYWRIGHT=playwright node tools/clinic/zamboni_shots.js [WxH] [en|fi] [tut|play]     Screenshots go to $OUT (default /tmp/shots/zb).
const { launch, enter, speed } = require('../shore-layout/harness');
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number), LANG = process.argv[3] || 'en', MODE = process.argv[4] || 'tut';
const OUT = (process.env.OUT || '/tmp/shots/zb') + '/' + W + 'x' + H + '_' + LANG + '_' + MODE + '_';
require('fs').mkdirSync(require('path').dirname(OUT), { recursive: true });
(async () => {
  const save = { stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, coins: 3000, handAsked: 1, dev: true, tut: 99,
    settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } };
  const { browser, page, errors } = await launch({ width: W, height: H, save, query: '?pr=1', init: (mode) => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); if (mode === 'play') localStorage.setItem('pikkunorppa.tut.zamboni', '1'); } catch (e) {} }, });
  await enter(page);
  await speed(page, 5);
  if (MODE === 'play') await page.evaluate(() => localStorage.setItem('pikkunorppa.tut.zamboni', '1'));
  const shot = async (name) => { await page.waitForTimeout(350); await page.screenshot({ path: OUT + name + '.png' }); console.log('shot', name); };
  const pk = () => page.evaluate(() => PN.Games.ext.zamboni.peek());
  const at = (i) => page.evaluate((i) => PN.Games.ext.zamboni.screenOf(i), i);
  const route = () => page.evaluate(() => { const Z = PN.Zamboni, p = PN.Games.ext.zamboni.peek(); return Z.solve(Z.parse(p.rows), null).path; });
  const paused = () => page.evaluate(() => !document.querySelector('.g-tut') || document.querySelector('.g-tut').hidden ? false : true);
  /* Drag along part of a route with the finger (touch-like mouse drag). Taps anywhere to clear a card that comes up. */
  async function drive(path, from, to) {
    let p = await at(path[from]); await page.mouse.move(p.x, p.y); await page.mouse.down();
    for (let k = from + 1; k <= to; k++) {
      if (await paused()) { await page.mouse.up(); await shot('card_' + k); await page.mouse.click(5, H / 2); await page.waitForTimeout(200); p = await at(path[k - 1]); await page.mouse.move(p.x, p.y); await page.mouse.down(); }
      p = await at(path[k]); await page.mouse.move(p.x, p.y, { steps: 3 }); await page.waitForTimeout(40);
    }
    await page.mouse.up();
  }
  await page.evaluate(() => { PN.UI.closeSheet && PN.UI.closeSheet(); PN.Game.startGame('zamboni'); });
  await page.waitForFunction(() => PN.Games.live()?.phase === 'play');
  if (MODE === 'tut') {
    await shot('1_start_card');
    let path = await route();
    await drive(path, 0, 4); await shot('2_driving');
    await drive(path, 4, path.length - 1); await page.waitForTimeout(1500); await shot('3_clean_card');
    await page.mouse.click(5, H / 2); await page.waitForTimeout(600); await shot('4_rink1');
    // waste fuel going back and forth to see the out-of-fuel card
    const s = await pk(); const a = s.at; path = await route();
    for (let k = 0; k < 60 && (await pk()).mode === 'drive'; k++) { const p = await at(k % 2 ? a : path[1]); await page.mouse.click(p.x, p.y); await page.waitForTimeout(60); }
    await page.waitForTimeout(1300); await shot('5_out_of_fuel');
    await page.mouse.click(5, H / 2); await page.waitForTimeout(1200); await shot('6_same_rink_back');
    // burn the last two jerry cans the same way: the last one brings the replay of a route that works
    for (let c = 0; c < 2; c++) {
      await page.evaluate(() => { const e = PN.Games.ext.zamboni, p = e.peek(), Z = PN.Zamboni, r = Z.parse(p.rows), a = p.at, b = Z.next(r, a)[0]; for (let k = 0; k < 200 && e.peek().mode === 'drive'; k++) e.drive(k % 2 ? a : b); });
      await page.waitForTimeout(1300);
    }
    await page.screenshot({ path: OUT + '7_replay_mid.png' }); console.log('shot 7_replay_mid', (await pk()).mode);
    await page.waitForTimeout(1600); await page.screenshot({ path: OUT + '8_replay_end.png' }); console.log('shot 8_replay_end', (await pk()).mode);
  } else {
    // clean a few rinks perfectly, then show one half way
    // the run is endless: clean RINKS rinks perfectly (straight through the game, quicker than dragging), then drive half of the next one by finger
    const n = +(process.env.RINKS || 13);
    for (let r = 0; r < n; r++) { await page.evaluate(() => { const Z = PN.Zamboni, e = PN.Games.ext.zamboni; Z.solve(Z.parse(e.peek().rows), null).path.slice(1).forEach((j) => e.drive(j)); }); await page.waitForFunction(() => PN.Games.ext.zamboni.peek().mode === 'drive'); }
    const path = await route(); await drive(path, 0, Math.floor(path.length / 2)); await shot('rink' + (n + 1) + '_half');
    console.log(JSON.stringify(await pk(), (k, v) => (k === 'route' || k === 'lay' ? undefined : v)));
  }
  console.log('score', await page.evaluate(() => document.getElementById('gScore').textContent));
  const errs = errors.filter((e) => !/TUNNEL|supabase|Failed to load resource/i.test(e));
  console.log(errs.length ? 'page errors: ' + errs.join(' | ') : 'no page errors');
  await browser.close();
})();
