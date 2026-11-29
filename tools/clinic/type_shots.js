// The Typing Seal board with a phone keyboard open (a short visible height), in developer mode. Serve the repo root on 8123 first.
// node tools/clinic/type_shots.js [WxH] [en|fi] [dev 0|1]
const { launch, enter } = require('../shore-layout/harness');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
const [W, H] = (process.argv[2] || '390x560').split('x').map(Number);
const LANG = process.argv[3] || 'en', DEV = process.argv[4] !== '0';
(async () => {
  const save = { dev: DEV, stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, stats: { food: 90, joy: 80, energy: 95, clean: 95 }, unlocked: ['type'],
    settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } };
  const { browser, page } = await launch({ width: W, height: H, save });
  await enter(page);
  await page.waitForTimeout(800);
  await page.evaluate(() => PN.Games.start('type'));
  await page.waitForTimeout(2500);
  await page.mouse.click(W / 2, H * 0.6);   // tap past the tutorial or start
  await page.waitForTimeout(600);
  await page.mouse.click(W / 2, H * 0.6);
  await page.waitForTimeout(2200);
  const r = await page.evaluate(() => { const b = document.getElementById('tyBoard').getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), peek: null }; });
  console.log(W + 'x' + H, DEV ? 'dev' : 'normal', JSON.stringify(r));
  await page.screenshot({ path: OUT + 'typing_' + (DEV ? 'dev' : 'old') + '_' + LANG + '_' + W + 'x' + H + '.png' });
  await browser.close();
})();
