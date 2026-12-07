// Play tab: three square tiles (Play with a friend, Leaderboards, Daily goals), the goals pop-up, no explainer text. Serve the repo on 8123 first.
//   PLAYWRIGHT=playwright node tools/clinic/play_tiles_shots.js [WxH] [en|fi] [dev 0|1]     Screenshots go to $OUT (default /tmp/shots/tiles).
const { launch, enter } = require('../shore-layout/harness');
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number), LANG = process.argv[3] || 'en', DEV = process.argv[4] !== '0';
const OUT = (process.env.OUT || '/tmp/shots/tiles') + '/' + W + 'x' + H + '_' + LANG + (DEV ? '_dev_' : '_plain_');
require('fs').mkdirSync(require('path').dirname(OUT), { recursive: true });
(async () => {
  const save = { stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, coins: 3000, handAsked: 1, dev: DEV, dailyAsked: 1,
    settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } };
  const { browser, page, errors } = await launch({ width: W, height: H, save, init: () => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); } catch (e) {} } });
  await enter(page);
  const out = [];
  await page.evaluate(() => PN.UI.openSheet('play')); await page.waitForTimeout(600);
  const tiles = await page.evaluate(() => [...document.querySelectorAll('#sheetBody .tile')].map((t) => { const r = t.getBoundingClientRect(); return { n: t.querySelector('b').textContent, w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top) }; }));
  console.log(JSON.stringify(tiles));
  out.push([DEV ? 'three tiles in one row' : 'two tiles in one row (no daily goals outside dev)', tiles.length === (DEV ? 3 : 2) && new Set(tiles.map((t) => t.top)).size === 1]);
  out.push(['tiles are square (portrait)', W > H || tiles.every((t) => Math.abs(t.w - t.h) <= 2)]);
  out.push(['no daily card inline, no explainer text', await page.evaluate(() => !document.querySelector('#sheetBody .daily-card') && !/arrow up|heart by a game|nuoli ylös|sydän pelin/.test(document.getElementById('sheetBody').textContent))]);
  await page.screenshot({ path: OUT + '1_play.png' });
  if (DEV) {
    await page.click('#sheetBody .daily-tile'); await page.waitForTimeout(600);
    out.push(['goals pop-up opens with 3 goals', await page.evaluate(() => document.querySelectorAll('#modalCard .daily-goal').length === 3)]);
    await page.screenshot({ path: OUT + '2_popup.png' });
    await page.mouse.click(Math.round(W / 2), 6); await page.waitForTimeout(700);
    out.push(['tap outside closes it', await page.evaluate(() => document.getElementById('modal').hidden)]);
    await page.click('#sheetBody .daily-tile'); await page.waitForTimeout(500);
    await page.click('#modalCard .daily-card'); await page.waitForTimeout(400);
    out.push(['tap inside the goals does not close it', await page.evaluate(() => !document.getElementById('modal').hidden)]);
    await page.click('#modalCard .actions .btn'); await page.waitForTimeout(600);
  }
  const errs = errors.filter((e) => !/TUNNEL/.test(e));
  let bad = 0; out.forEach(([n, ok]) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n); });
  console.log(errs.length ? 'page errors: ' + errs.join(' | ') : 'no page errors');
  await browser.close(); process.exit(bad || errs.length ? 1 : 0);
})();
