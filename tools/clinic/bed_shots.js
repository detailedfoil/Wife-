// Screenshot of the Bedtime row in Settings (developer mode). Serve the repo root on 8123 first, then: node tools/clinic/bed_shots.js [WxH] [en|fi]
const { launch, enter } = require('../shore-layout/harness');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const LANG = process.argv[3] || 'en';
(async () => {
  const save = { dev: true, stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, stats: { food: 90, joy: 80, energy: 95, clean: 95 },
    settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG, bed: 23, wake: 8.5 } };
  const { browser, page, errors } = await launch({ width: W, height: H, save });
  await enter(page);
  await page.waitForTimeout(1000);
  await page.evaluate(() => PN.UI.openSheet('settings'));
  await page.waitForTimeout(800);
  await page.evaluate(() => document.querySelector('.time-picks').closest('.row').scrollIntoView({ block: 'center' }));
  await page.selectOption('select[data-set="wake"]', '9');
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('.time-picks').closest('.row').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(400);
  console.log('wake now', await page.evaluate(() => PN.Game.state.settings.wake));
  await page.screenshot({ path: OUT + 'bedtime_' + LANG + '_' + W + 'x' + H + '.png' });
  console.log(errors.length ? errors : 'no errors');
  await browser.close();
})();
