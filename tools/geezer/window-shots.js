// Screenshots of the big lounge window (British DLC) in several weathers and times of day.
// Serve the repo root first:  python3 -m http.server 8123 --bind 127.0.0.1
// then:  node tools/geezer/window-shots.js [WxH] [en|fi]      (OUT=/some/dir to choose where the pictures go)
const { launch, enter } = require('../shore-layout/harness');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const LANG = process.argv[3] || 'en';
const tag = (W > H ? 'land_' : 'port_') + LANG;
const STATES = (process.env.STATES || 'live,day,dusk,night,rain,drizzle_night,snow,fog,storm').split(',');
const FORCE = {
  live: null,
  day: { hour: 13, wx: { cloud: 0.35, wind: 0.3, temp: 9 } },
  dusk: { hour: 16.1, wx: { cloud: 0.3, wind: 0.2, temp: 7 } },
  night: { hour: 22, wx: { cloud: 0.15, wind: 0.2, temp: 3 } },
  rain: { hour: 11, wx: { cloud: 1, precip: 0.8, wind: 0.6, temp: 8 } },
  drizzle_night: { hour: 20, wx: { cloud: 0.95, precip: 0.2, wind: 0.3, temp: 6 } },
  snow: { hour: 10, wx: { cloud: 1, precip: 0.6, wind: 0.2, temp: -1, frozen: true } },
  fog: { hour: 8.5, wx: { cloud: 0.9, fog: true, wind: 0.05, temp: 2 } },
  storm: { hour: 15, wx: { cloud: 1, precip: 0.9, wind: 0.9, temp: 12, storm: true } },
};
const wait = (p, ms) => p.waitForTimeout(ms);
(async () => {
  const save = { stage: 2, ageMs: 30 * 864e5, xp: 5000, maxLevel: 18, lookChosen: 1, dev: true, coins: 1234,
    settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } };
  const { browser, page, errors } = await launch({ width: W, height: H, save, dpr: Number(process.env.DPR || 1), query: '?pr=1' });
  await page.evaluate(() => localStorage.setItem('pikkunorppa.theme', 'geezer'));
  await page.reload(); await page.waitForSelector('#titleGo:not([hidden])', { timeout: 30000 });
  await enter(page);
  await page.evaluate(() => { PN.Game.state.dev = true; });
  await wait(page, 2500);
  for (const s of STATES) {
    await page.evaluate((f) => PN.DaveWindow.set(f), FORCE[s]);
    await wait(page, 1200);
    if (s === 'storm') await page.waitForFunction(() => true);
    await page.screenshot({ path: OUT + 'window_' + s + '_' + tag + '.png' });
    if (s === 'live') console.log('live:', JSON.stringify(await page.evaluate(() => PN.DaveWindow.state)), await page.evaluate(() => PN.DaveWindow.line()));
  }
  console.log(errors.length ? 'ERRORS: ' + errors.join('\n') : 'no page errors');
  await browser.close();
})();
