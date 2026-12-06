// Daily goals + super salmiakki (developer mode): screenshots of the intro card, the Play tab card, a claimed day, the pantry and the working note.
// Serve the repo on 8123 first.   PLAYWRIGHT=playwright node tools/clinic/daily_shots.js [WxH] [en|fi]
const { launch, enter } = require('../shore-layout/harness');
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number), LANG = process.argv[3] || 'en';
const OUT = (process.env.OUT || '/tmp/shots/daily') + '/' + W + 'x' + H + '_' + LANG + '_';
require('fs').mkdirSync(require('path').dirname(OUT), { recursive: true });
(async () => {
  const save = { dev: true, stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, stats: { food: 60, joy: 55, energy: 80, clean: 70 }, unlocked: ['type'],
    hist: { stack: [8, 12, 14, 15, 16], catch: [30, 35, 40] }, counters: { bestStack: 17, bestCatch: 44, games: 30, feeds: 5, pets: 9 }, pantry: { salmiakki: 2 },
    settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } };
  const { browser, page, errors } = await launch({ width: W, height: H, save, init: () => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); } catch (e) {} } });
  const shot = (n) => page.screenshot({ path: OUT + n + '.png' });
  await page.click('#titleGo');
  for (let i = 0; i < 30; i++) { if (await page.evaluate(() => !document.getElementById('modal').hidden && /daily goals|päivän tavoit/i.test(document.getElementById('modalCard').textContent))) break; await page.evaluate(() => { const m = document.getElementById('modal'); const b = document.querySelector('#modalCard button'); if (!m.hidden && b && !/daily goals|päivän tavoit/i.test(document.getElementById('modalCard').textContent)) b.click(); }); await page.waitForTimeout(500); }
  await page.waitForTimeout(500); await shot('1_intro');
  await page.mouse.click(W / 2, H / 2); await page.waitForTimeout(600);
  for (let i = 0; i < 10; i++) { if (await page.evaluate(() => PN.Game.ready === true && document.getElementById('modal').hidden)) break; await page.evaluate(() => { const b = document.querySelector('#modalCard button'); if (b) b.click(); }); await page.waitForTimeout(500); }
  await page.waitForTimeout(500);
  await page.evaluate(() => PN.UI.openSheet('play')); await page.waitForTimeout(500); await shot('2_play');
  await page.evaluate(() => { const st = PN.Game.state, d = st.daily; d.goals.forEach((g, i) => { if (i < 2) { if (g.t === 'score') g.p = g.n; else if (g.t === 'plays') st.counters.games += g.n; else if (g.t === 'feed') st.counters.feeds += g.n; else st.counters.pets += g.n; } }); PN.UI.renderSheet(); });
  await page.waitForTimeout(300); await page.evaluate(() => document.querySelector('[data-do="dailyclaim"]:not([disabled])').click()); await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('[data-do="dailyclaim"]:not([disabled])').click()); await page.waitForTimeout(400); await shot('3_two_claimed');
  await page.evaluate(() => { const st = PN.Game.state, g = st.daily.goals[2]; if (g.t === 'score') g.p = g.n; else if (g.t === 'plays') st.counters.games += g.n; else if (g.t === 'feed') st.counters.feeds += g.n; else st.counters.pets += g.n; PN.UI.renderSheet(); });
  await page.waitForTimeout(300); await page.evaluate(() => document.querySelector('[data-do="dailyclaim"]:not([disabled])').click()); await page.waitForTimeout(600); await shot('4_all_claimed');
  const have = await page.evaluate(() => PN.Game.state.pantry.salmiakki); console.log('salmiakki in pantry after claiming:', have);
  await page.evaluate(() => PN.UI.openSheet('feed')); await page.waitForTimeout(700); await shot('5_pantry');
  await page.evaluate(() => { PN.Game.feed('salmiakki'); }); await page.waitForTimeout(1500);
  const st = await page.evaluate(() => ({ s: PN.Game.state.stats, until: PN.Game.state.salmiUntil - Date.now(), left: PN.Game.state.pantry.salmiakki }));
  console.log('after eating:', JSON.stringify(st));
  await page.evaluate(() => PN.UI.openSheet('play')); await page.waitForTimeout(500); await shot('6_working');
  console.log(errors.length ? 'page errors: ' + errors.join(' | ') : 'no page errors');
  await browser.close();
})();
