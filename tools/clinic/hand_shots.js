// Every game mid-play, for checking where the bars sit against the touch area (left/right-handed mode).
// Serve the repo root on 8123 first.  node tools/clinic/hand_shots.js [WxH] [en|fi] [right|left] [game ids, comma separated]
const { launch, enter } = require('../shore-layout/harness');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const LANG = process.argv[3] || 'en';
const HAND = process.argv[4] || 'right';
const ALL = ['ball', 'shuffle', 'catch', 'swim', 'stack', 'puff', 'toss', 'piano', 'coffee', 'curl', 'type', 'sled', 'bj', 'sauna', 'loyly'];
const IDS = process.argv[5] ? process.argv[5].split(',') : ALL;
(async () => {
  const save = { dev: true, handAsked: 1, stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, statsSeen: 1, pupPointsSeen: 1, stats: { food: 90, joy: 80, energy: 95, clean: 10 },
    gift: { last: new Date().toLocaleDateString('en-CA') },
    settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG, stats: false, hand: HAND } };
  const { browser, page, errors } = await launch({ width: W, height: H, save, init: () => {
    for (const id of ['ball', 'shuffle', 'catch', 'swim', 'stack', 'puff', 'toss', 'piano', 'coffee', 'curl', 'type', 'sled', 'bj', 'sauna', 'loyly']) localStorage.setItem('pikkunorppa.tut.' + id, '1');
    const t = new Date(); localStorage.setItem('pikkunorppa.fbask', [t.getFullYear(), t.getMonth() + 1, t.getDate()].join('-'));
    const f = window.fetch.bind(window);
    window.fetch = (i, o) => { const u = new URL(typeof i === 'string' || i instanceof URL ? i : i.url, location.href); return u.origin === location.origin ? f(i, o) : Promise.reject(new Error('offline')); };
    navigator.sendBeacon = () => false;
  } });
  await enter(page); await page.waitForTimeout(1200);
  for (const id of IDS) {
    try {
      if (id === 'sauna' || id === 'loyly') {
        await page.click('.dock [data-act="sauna"]'); await page.waitForTimeout(700);
        await page.click('.sauna-pick[data-v="' + id + '"]'); await page.waitForTimeout(700);
        if (await page.locator('#modal:not([hidden]) .actions .btn').count()) await page.click('#modal .actions .btn >> nth=0');
      } else {
        await page.click('.dock [data-act="play"]'); await page.waitForTimeout(500);
        await page.click('[data-do="game"][data-id="' + id + '"]');
      }
      await page.waitForTimeout(id === 'coffee' ? 6000 : 5000);
      if (id === 'bj') { await page.click('[data-bj="bet"]').catch(() => {}); await page.waitForTimeout(1500); }
      if (id === 'piano') { const r = await page.evaluate(() => { const c = document.getElementById('pianoCanvas').getBoundingClientRect(); return [c.left + c.width / 2, c.top + c.height * 0.75]; }); await page.mouse.click(r[0], r[1]); await page.waitForTimeout(600); }
      await page.screenshot({ path: OUT + 'hand_' + id + '_' + HAND + '_' + LANG + '_' + W + 'x' + H + '.png' });
      await page.evaluate(() => { const q = document.getElementById('gQuit'); if (q && !document.getElementById('gamehud').hidden) q.click(); });
      await page.waitForTimeout(800);
      for (let i = 0; i < 6; i++) {
        const open = await page.evaluate(() => !document.getElementById('modal').hidden);
        if (!open) break;
        await page.evaluate(() => { const b = document.querySelector('#modalCard .actions .btn:last-child') || document.querySelector('#modalCard button'); if (b) b.click(); });
        await page.waitForTimeout(600);
      }
      await page.evaluate(() => { if (PN.Games.active) PN.Games.end && PN.Games.end(true); });
      await page.waitForTimeout(400);
      console.log('ok', id, await page.evaluate(() => PN.Games.active || ''));
    } catch (e) { console.log('fail', id, e.message.split('\n')[0]); }
  }
  console.log(errors.filter((e) => !/TUNNEL|Failed to load|offline/.test(e)));
  await browser.close();
})();
