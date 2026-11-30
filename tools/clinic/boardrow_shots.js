// The Leaderboards button on the Play menu: right under the online button, developer mode only. Serve the repo root on 8123 first.
// PLAYWRIGHT=playwright node tools/clinic/boardrow_shots.js [WxH] [en|fi]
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
    await page.evaluate(() => PN.UI.openSheet('play')); await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const on = document.querySelector('[data-do="online"]'), bd = document.querySelector('[data-do="boards"]');
      const rect = (e) => e && { top: Math.round(e.getBoundingClientRect().top), bottom: Math.round(e.getBoundingClientRect().bottom) };
      return { online: rect(on), board: rect(bd), next: bd ? bd.previousElementSibling === on : null, title: bd ? bd.querySelector('b').textContent : null };
    });
    const ok = dev ? r.next === true && r.board.top >= r.online.bottom && r.board.top - r.online.bottom < 24 : r.board === null;
    if (!ok) bad++;
    console.log((ok ? 'ok   ' : 'FAIL ') + W + 'x' + H + ' ' + LANG + (dev ? ' dev ' : ' normal ') + JSON.stringify(r));
    await page.screenshot({ path: OUT + 'boardrow_' + (dev ? 'dev' : 'normal') + '_' + LANG + '_' + W + 'x' + H + '.png' });
    if (dev) { await page.click('[data-do="boards"]'); await page.waitForTimeout(900); await page.screenshot({ path: OUT + 'boardrow_opened_' + LANG + '_' + W + 'x' + H + '.png' }); }
    await browser.close();
  }
  process.exit(bad ? 1 : 0);
})();
