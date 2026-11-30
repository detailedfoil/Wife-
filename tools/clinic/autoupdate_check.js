// Checks that a game left open picks up a new version: waits while a mini-game is on, then shows the card and reloads with the save kept.
// Serve the repo root on 8123 first. node tools/clinic/autoupdate_check.js
const { launch, enter } = require('../shore-layout/harness');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
(async () => {
  const save = { stage: 1, xp: 300, maxLevel: 16, lookChosen: 1, coins: 4321, stats: { food: 90, joy: 80, energy: 95, clean: 95 }, settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: 'en' } };
  const { browser, page, errors } = await launch({ width: 390, height: 844, save, query: '?pr=0.4&autoupd=1' });
  await enter(page); await page.waitForTimeout(800);
  await page.evaluate(() => PN.Game.autoUpdate.look()); await page.waitForTimeout(500);
  console.log('base', await page.evaluate(() => PN.Game.autoUpdate.state.base));
  let newer = true;
  await page.route('**/sw.js*', async (r) => { const res = await r.fetch(); const t = await res.text(); r.fulfill({ response: res, body: newer ? t.replace(/const CACHE = '[^']*'/, "const CACHE = 'pikku-norppa-v999-test'") : t }); });
  await page.evaluate(() => PN.Games.start('catch')); await page.waitForTimeout(1000);
  let reloaded = false, shot = false; page.on('framenavigated', () => { reloaded = true; });
  await page.evaluate(() => PN.Game.autoUpdate.look()); await page.waitForTimeout(3000);
  console.log('during a game: due', await page.evaluate(() => PN.Game.autoUpdate.state.due), 'reloaded', reloaded);
  await page.evaluate(() => document.getElementById('gQuit').click()); await page.waitForTimeout(1500);
  for (let k = 0; k < 4; k++) { await page.evaluate(() => { const b = document.querySelector('#modal:not([hidden]) .actions .btn'); if (b) b.click(); }); await page.waitForTimeout(500); }
  await page.evaluate(() => { const b = document.querySelector('#modal:not([hidden]) .actions .btn'); if (b) b.click(); });
  for (let i = 0; i < 100 && !reloaded; i++) { await page.waitForTimeout(250); if (await page.evaluate(() => /Updating/.test(document.getElementById('toasts').textContent)).catch(() => false) && !shot) { shot = true; await page.screenshot({ path: OUT + 'autoupdate_card_en.png' }).catch(() => {}); } }
  console.log('after the game: reloaded', reloaded);
  newer = false;
  await page.waitForSelector('#titleGo:not([hidden])', { timeout: 30000 });
  console.log('coins after reload', await page.evaluate(() => JSON.parse(localStorage.getItem('pikkunorppa.save.v1')).coins));
  console.log(errors.filter((e) => !/TUNNEL|Failed to load/.test(e)));
  await browser.close();
})();
