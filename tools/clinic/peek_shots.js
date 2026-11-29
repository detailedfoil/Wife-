// Developer mode try-before-you-buy card for decor and a hat. Serve the repo root on 8123 first. node tools/clinic/peek_shots.js [WxH] [en|fi]
const { launch, enter } = require('../shore-layout/harness');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const LANG = process.argv[3] || 'en';
(async () => {
  const save = { dev: true, stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, stats: { food: 90, joy: 80, energy: 95, clean: 95 },
    settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } };
  const { browser, page, errors } = await launch({ width: W, height: H, save });
  await enter(page); await page.waitForTimeout(1000);
  for (const id of ['lumilyhty', 'pipo_red']) {
    await page.evaluate(() => PN.UI.openSheet('shop')); await page.waitForTimeout(500);
    await page.evaluate((id) => PN.Game.buy(id), id); await page.waitForTimeout(1200);
    await page.screenshot({ path: OUT + 'peek_' + id + '_' + LANG + '_' + W + 'x' + H + '.png' });
    const before = await page.evaluate((id) => ({ owned: !!PN.Game.state.owned[id] }), id);
    await page.click('.buy-peek button[data-v="' + (id === 'lumilyhty' ? 1 : 0) + '"]'); await page.waitForTimeout(600);
    const after = await page.evaluate((id) => ({ owned: !!PN.Game.state.owned[id], wearing: PN.Game.state.wearing.head, sheet: PN.UI.sheetName }), id);
    console.log(id, JSON.stringify(before), '->', JSON.stringify(after));
    await page.evaluate(() => PN.UI.closeSheet()); await page.waitForTimeout(400);
  }
  console.log(errors.filter((e) => !/TUNNEL/.test(e)));
  await browser.close();
})();
