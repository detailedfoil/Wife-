// Developer mode Settings row with every game's preview clip. Serve the repo root on 8123 first. node tools/clinic/devpeek_shots.js [WxH] [en|fi]
const { launch, enter } = require('../shore-layout/harness');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const LANG = process.argv[3] || 'en';
(async () => {
  const save = { dev: true, stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, stats: { food: 90, joy: 80, energy: 95, clean: 95 }, settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } };
  const { browser, page, errors } = await launch({ width: W, height: H, save });
  await enter(page); await page.waitForTimeout(800);
  await page.evaluate(() => PN.UI.openSheet('settings')); await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('[data-do="devpeek"]').closest('.row').scrollIntoView({ block: 'center' })); await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + 'devpeek_row_' + LANG + '.png' });
  await page.click('[data-do="devpeek"][data-id="sled"]'); await page.waitForTimeout(2500);
  console.log(await page.evaluate(() => { const v = document.querySelector('.game-peek'); return v ? { playing: !v.paused, t: +v.currentTime.toFixed(2) } : 'none'; }));
  await page.screenshot({ path: OUT + 'devpeek_sled_' + LANG + '.png' });
  console.log(errors.filter((e) => !/TUNNEL|Failed to load/.test(e)));
  await browser.close();
})();
