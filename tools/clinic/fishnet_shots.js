// Fish Net Frenzy (developer mode): solo run screenshots. Serve the repo on 8123 first.
//   PLAYWRIGHT=playwright node tools/clinic/fishnet_shots.js [WxH] [en|fi] [secs...]     Screenshots go to $OUT (default /tmp/shots/ff).
const { launch, enter } = require('../shore-layout/harness');
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number), LANG = process.argv[3] || 'en';
const secs = process.argv.slice(4).map(Number); if (!secs.length) secs.push(1, 6, 14);
const OUT = (process.env.OUT || '/tmp/shots/ff') + '/' + W + 'x' + H + '_' + LANG + '_';
require('fs').mkdirSync(require('path').dirname(OUT), { recursive: true });
(async () => {
  const save = { stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, coins: 3000, handAsked: 1, dev: true, tut: 99,
    settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } };
  const { browser, page, errors } = await launch({ width: W, height: H, save, query: '?pr=' + (process.env.PR || '1'), init: () => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); } catch (e) {} } });
  await enter(page);
  await page.evaluate(() => { PN.UI.closeSheet && PN.UI.closeSheet(); PN.Game.startGame('fishnet'); });
  await page.waitForTimeout(800); await page.click('#modalCard button:has-text("Solo"), #modalCard button:has-text("Harjoit")');
  // a perfect-play bot: drag the first seal so the net catches the next shoal or goes through the next gap (the partner seal follows on its own in solo practice)
  const hw = Math.max(6.35, 4.65 * W / H), px = (x) => W / 2 + (x - 0.5) * 12 / hw * (W / 2), py = Math.round(H * 0.6);
  const aim = () => page.evaluate(() => {
    const F = PN.FishNetSim, pk = PN.Games.ext.fishnet.peek(); if (!pk) return null;
    const ev = F.eventList.map((e, i) => ({ at: e[0], dur: e[3], type: e[1], x: e[2], gaps: e[5] })).filter((e) => e.at + e.dur > pk.t).sort((a, b) => a.at + a.dur - (b.at + b.dur))[0];
    if (!ev) return { x: 0.5, pk };
    if (ev.type === 'fish') return { x: ev.x - 0.13, pk };
    const gp = ev.gaps.slice().sort((a, b) => b[1] - a[1])[0]; return { x: gp[0] - 0.039, pk };
  });
  let last = 0, down = false;
  const shots = secs.slice();
  const t0 = Date.now();
  while (shots.length) {
    const a = await aim(); if (a && a.pk.going && !a.pk.didEnd) {
      if (!down) { await page.mouse.move(px(a.pk.ends[0]), py); await page.mouse.down(); down = true; }
      await page.mouse.move(px(a.x), py);
    }
    if (a && a.pk.crash && !global.said) { global.said = 1; console.log('crash', JSON.stringify(a)); }
    const el = (Date.now() - t0) / 1000;
    if (el >= shots[0]) { await page.screenshot({ path: OUT + 's' + shots[0] + '.png' }); shots.shift(); }
    await page.waitForTimeout(60);
    if (a && a.pk.didEnd) { while (shots.length) { await page.screenshot({ path: OUT + 's' + shots.shift() + '.png' }); } }
  }
  const errs = errors.filter((e) => !/TUNNEL/.test(e));
  console.log(errs.length ? 'page errors: ' + errs.join(' | ') : 'no page errors');
  await browser.close();
})();
