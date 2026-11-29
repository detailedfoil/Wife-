// Developer mode Sauna button: the two saunas side by side, then a go of Löyly. Serve the repo root on 8123 first. node tools/clinic/sauna_pick_shots.js [WxH] [en|fi]
const { launch, enter } = require('../shore-layout/harness');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const LANG = process.argv[3] || 'en';
(async () => {
  const save = { dev: true, stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, stats: { food: 90, joy: 80, energy: 95, clean: 10 },
    settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } };
  const { browser, page, errors } = await launch({ width: W, height: H, save });
  await enter(page); await page.waitForTimeout(1500);
  await page.click('.dock [data-act="sauna"]'); await page.waitForTimeout(900);
  await page.screenshot({ path: OUT + 'sauna_pick_' + LANG + '_' + W + 'x' + H + '.png' });
  await page.click('.sauna-pick[data-v="loyly"]'); await page.waitForTimeout(900);
  await page.screenshot({ path: OUT + 'loyly_howto_' + LANG + '_' + W + 'x' + H + '.png' });
  await page.click('#modal .actions .btn >> nth=0'); await page.waitForTimeout(4500);
  await page.screenshot({ path: OUT + 'loyly_play_' + LANG + '_' + W + 'x' + H + '.png' });
  console.log(await page.evaluate(() => ({ active: PN.Games.active, gauge: !document.getElementById('saunaGauge').hidden })));
  console.log(errors.filter((e) => !/TUNNEL|Failed to load/.test(e)));
  await browser.close();
})();
