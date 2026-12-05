// The Seal birth control toggle in Settings (developer mode only). Serve the repo root on 8123 first.   PLAYWRIGHT=playwright node tools/clinic/birthcontrol_shots.js [WxH] [en|fi]
const { launch, enter } = require('../shore-layout/harness');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const LANG = process.argv[3] || 'en';
(async () => {
  let bad = 0;
  for (const dev of [true, false]) {
    const save = { dev, stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, stats: { food: 90, joy: 80, energy: 95, clean: 95 }, settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } };
    const { browser, page } = await launch({ width: W, height: H, save, init: () => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); } catch (e) {} } });
    await enter(page); await page.waitForTimeout(800);
    await page.evaluate(() => PN.UI.openSheet('settings')); await page.waitForTimeout(600);
    const sel = '[data-do="toggle"][data-id="noPups"]';
    const has = await page.evaluate((s) => !!document.querySelector(s), sel);
    const ok = has === dev; if (!ok) bad++;
    console.log((ok ? 'ok   ' : 'FAIL ') + W + 'x' + H + ' ' + LANG + (dev ? ' dev: toggle shown' : ' normal: toggle hidden') + ' ' + has);
    if (dev && has) {
      await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), sel); await page.waitForTimeout(300);
      await page.screenshot({ path: OUT + 'birthcontrol_off_' + LANG + '_' + W + 'x' + H + '.png' });
      await page.click(sel); await page.waitForTimeout(500);
      const on = await page.evaluate(() => PN.Game.state.settings.noPups === true && PN.Sim.noPups(PN.Game.state));
      if (!on) bad++;
      console.log((on ? 'ok   ' : 'FAIL ') + 'tap switches it on and blocks pups');
      await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), sel); await page.waitForTimeout(300);
      await page.screenshot({ path: OUT + 'birthcontrol_on_' + LANG + '_' + W + 'x' + H + '.png' });
    }
    await browser.close();
  }
  process.exit(bad ? 1 : 0);
})();
