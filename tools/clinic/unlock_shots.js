// Developer mode unlock popup with the game's preview clip, then the refund chips. Serve the repo root on 8123 first. node tools/clinic/unlock_shots.js [WxH] [en|fi]
const { launch, enter } = require('../shore-layout/harness');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const LANG = process.argv[3] || 'en';
(async () => {
  const save = { dev: true, stage: 1, xp: 300, maxLevel: 16, lookChosen: 1, coins: 5000, stats: { food: 90, joy: 80, energy: 95, clean: 95 },
    owned: { lantern: true, sauna: true }, settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } };
  const { browser, page, errors } = await launch({ width: W, height: H, save });
  await enter(page); await page.waitForTimeout(800);
  await page.evaluate(() => PN.UI.openSheet('play')); await page.waitForTimeout(500);
  await page.click('[data-do="unlock"][data-id="stack"]'); await page.waitForTimeout(2600);
  console.log(await page.evaluate(() => { const v = document.querySelector('.game-peek'); return v ? { playing: !v.paused, t: +v.currentTime.toFixed(2), ready: v.readyState } : 'no video'; }));
  await page.screenshot({ path: OUT + 'unlock_peek_' + LANG + '_' + W + 'x' + H + '.png' });
  await page.click('#modal .actions .btn >> nth=0'); await page.waitForTimeout(1200);
  await page.evaluate(() => { const c = document.querySelector('[data-do="relock"]'); if (c) c.scrollIntoView({ block: 'center' }); }); await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + 'relock_chip_' + LANG + '_' + W + 'x' + H + '.png' });
  await page.click('[data-do="relock"][data-id="stack"]'); await page.waitForTimeout(700);
  await page.click('#modal .actions .btn >> nth=0'); await page.waitForTimeout(800);
  console.log(await page.evaluate(() => ({ owned: !!PN.Game.state.owned.game_stack, back: PN.Game.state.unlocks.stack })));
  console.log(errors.filter((e) => !/TUNNEL|Failed to load/.test(e)));
  await browser.close();
})();
