// Developer mode: feeding coffee to a sleeping seal. Serve the repo root on 8123 first.   PLAYWRIGHT=playwright node tools/clinic/sleepfeed_shots.js [WxH] [en|fi]
const { launch, enter } = require('../shore-layout/harness');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const LANG = process.argv[3] || 'en';
(async () => {
  let bad = 0;
  for (const dev of [true, false]) {
    const save = { dev, stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, pantry: { kahvi: 2, muikku: 3 }, stats: { food: 40, joy: 50, energy: 80, clean: 95 }, settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } };
    const { browser, page } = await launch({ width: W, height: H, save, init: () => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); } catch (e) {} } });
    await enter(page); await page.waitForTimeout(800);
    await page.evaluate(() => { const g = PN.Game, s = g.state; s.asleep = true; s.sleepKind = 'nap'; s.wakeAt = 100; s.stats.energy = 80; s.pantry.kahvi = 2; s.pantry.muikku = 3; });
    await page.waitForTimeout(800);
    await page.evaluate(() => PN.UI.openSheet('feed')); await page.waitForTimeout(600);
    await page.screenshot({ path: OUT + 'sleepfeed_sheet_' + (dev ? 'dev' : 'normal') + '_' + LANG + '_' + W + 'x' + H + '.png' });
    const r = await page.evaluate(async () => { const s = PN.Game.state, before = s.pantry.kahvi; PN.Game.feed('kahvi'); await new Promise((r) => setTimeout(r, 1200)); return { asleep: s.asleep, coffeeLeft: s.pantry.kahvi, ate: before - s.pantry.kahvi, food: Math.round(s.stats.food) }; });
    const ok = dev ? r.ate === 1 && r.food === 100 : r.ate === 0 && r.food === 40;
    if (!ok) bad++;
    console.log((ok ? 'ok   ' : 'FAIL ') + (dev ? 'dev' : 'normal') + ' ' + W + 'x' + H + ' ' + LANG + ' ' + JSON.stringify(r));
    await page.waitForTimeout(500);
    await page.screenshot({ path: OUT + 'sleepfeed_after_' + (dev ? 'dev' : 'normal') + '_' + LANG + '_' + W + 'x' + H + '.png' });
    await browser.close();
  }
  process.exit(bad ? 1 : 0);
})();
