// Blackjack five-hand table on many screens, both playing hands, Mum Mode, EN and FI, with a normal save (not developer mode).
// Checks the deal button, the text and the cards all sit inside the screen and do not overlap. Serve the repo on 8123 first.
//   PLAYWRIGHT=playwright node tools/clinic/bj5_layout.js [name filter]      Screenshots go to $OUT (default /tmp/shots/bj5l). Exit 1 on any failure.
const { launch, enter } = require('../shore-layout/harness');
const OUT = (process.env.OUT || '/tmp/shots/bj5l') + '/';
require('fs').mkdirSync(OUT, { recursive: true });
const FILTER = process.argv[2] || '';
const CASES = [
  ['p390x844-right-en', 390, 844, 'right', 'en', false], ['p390x844-left-fi', 390, 844, 'left', 'fi', false], ['p320x568-right-fi', 320, 568, 'right', 'fi', false],
  ['p360x640-left-en', 360, 640, 'left', 'en', false], ['p375x667-right-en-mum', 375, 667, 'right', 'en', true],
  ['l844x390-right-en', 844, 390, 'right', 'en', false], ['l844x390-left-en', 844, 390, 'left', 'en', false], ['l667x375-left-fi', 667, 375, 'left', 'fi', false], ['l568x320-right-en', 568, 320, 'right', 'en', false],
];
(async () => {
  let bad = 0;
  for (const [name, W, H, hand, lang, mum] of CASES) {
    if (FILTER && name.indexOf(FILTER) < 0) continue;
    const save = { stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, coins: 1000, owned: { game_bj: true }, handAsked: 1, stats: { food: 90, joy: 80, energy: 95, clean: 95 },
      counters: { best_bj: 40 }, settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang, hand, mumMode: mum } };
    const { browser, page, errors } = await launch({ width: W, height: H, save, init: () => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); localStorage.setItem('pikkunorppa.tut.bj', '1'); localStorage.setItem('pikkunorppa.tut.bj.mum', '1'); } catch (e) {} } });
    await enter(page);
    await page.evaluate(() => PN.Games.start('bj')); await page.waitForTimeout(2500);
    const tut = await page.evaluate(() => !!document.querySelector('.g-tut:not([hidden])'));   // an old player (who knew the old table) is shown the new tutorial
    const issues = [];
    if (!tut) issues.push('no first-time tutorial for the five-hand table');
    const box = (s) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right) }; }, s);
    await page.screenshot({ path: OUT + name + '_1_tutorial.png' });
    await page.click('[data-bj="bet"]', { timeout: 4000 }).catch(() => issues.push('could not tap Deal'));
    for (let i = 0; i < 40; i++) { const ok = await page.evaluate(() => !!document.querySelector('[data-bj="hit"]:not([disabled])')); if (ok) break; await page.waitForTimeout(250); }
    await page.waitForTimeout(500);
    const tut2 = await page.evaluate(() => !!document.querySelector('.g-tut:not([hidden])'));
    if (tut2) { await page.click('[data-bj="stand"]', { timeout: 3000 }).catch(() => {}); }
    for (let i = 0; i < 40; i++) { const ok = await page.evaluate(() => !!document.querySelector('[data-bj="bet"]:not([disabled])')); if (ok) break; if (await page.evaluate(() => !!document.querySelector('[data-bj="stand"]:not([disabled])'))) await page.click('[data-bj="stand"]', { timeout: 2000 }).catch(() => {}); await page.waitForTimeout(300); }
    await page.waitForTimeout(600);
    const panel = await box('.bj-panel'), btn = await box('.bj-btns button'), cards = await box('.bj-top'), take = await box('.bj-bank'), msg = await box('.bj-msg');
    if (!panel) issues.push('no panel'); else {
      if (panel.b > H + 1) issues.push('panel below the screen (' + (panel.b - H) + 'px)');
      if (panel.l < -1 || panel.r > W + 1) issues.push('panel sideways off the screen');
      if (btn && (btn.b > H || btn.t < 0)) issues.push('deal button off the screen');
      if (cards && panel.l < cards.r && cards.l < panel.r && cards.b > panel.t + 2) issues.push('cards overlap the panel (' + (cards.b - panel.t) + 'px)');
      if (msg && take && msg.t < take.b - 2) issues.push('message overlaps the take home line');
    }
    await page.screenshot({ path: OUT + name + '_2_after_hand.png' });
    const errs = errors.filter((e) => !/TUNNEL/.test(e)); if (errs.length) issues.push('page errors: ' + errs.join(' | '));
    if (issues.length) bad++;
    console.log((issues.length ? 'FAIL ' : 'ok   ') + name + (issues.length ? ' :: ' + issues.join('; ') : ' panel ' + panel.t + '-' + panel.b + ' of ' + H));
    await browser.close();
  }
  console.log(bad + ' cases failed');
  process.exit(bad ? 1 : 0);
})();
