// Developer mode "Where I am" sky: once with the phone's location (stubbed to London), once typing a town (geocoding stubbed to Leeds).
// Serve the repo root on 8123 first. node tools/clinic/sky_shots.js [WxH] [en|fi]
const { launch, enter } = require('../shore-layout/harness');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const LANG = process.argv[3] || 'en';
(async () => {
  for (const how of ['gps', 'town']) {
    const init = how === 'gps'
      ? () => { navigator.geolocation.getCurrentPosition = (ok) => setTimeout(() => ok({ coords: { latitude: 51.5072, longitude: -0.1276 } }), 100); }
      : () => { navigator.geolocation.getCurrentPosition = (ok, bad) => setTimeout(() => bad({ code: 1 }), 100);
          const f = window.fetch; window.fetch = (u, o) => (String(u).indexOf('geocoding-api') >= 0 ? Promise.resolve(new Response(JSON.stringify({ results: [{ name: 'Leeds', latitude: 53.7997, longitude: -1.5492 }] }))) : f(u, o)); };
    const save = { dev: true, stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, stats: { food: 90, joy: 80, energy: 95, clean: 95 },
      settings: { sound: false, music: false, instrument: 'original', sky: 'live', haptics: false, lang: LANG } };
    const { browser, page, errors } = await launch({ width: W, height: H, save, init });
    await enter(page); await page.waitForTimeout(800);
    await page.evaluate(() => PN.UI.openSheet('settings')); await page.waitForTimeout(500);
    await page.click('button[data-do="sky"][data-id="local"]');
    await page.waitForTimeout(600);
    await page.locator('#modalCard .actions button').nth(how === 'gps' ? 0 : 1).click();
    if (how === 'town') { await page.waitForSelector('#townIn'); await page.fill('#townIn', 'Leeds'); await page.waitForTimeout(300); await page.screenshot({ path: OUT + 'sky_town_ask_' + LANG + '.png' }); await page.locator('#modalCard .actions button').first().click(); await page.waitForSelector('#modalCard.places'); await page.waitForTimeout(600); await page.locator('#modalCard.places button').first().click(); }
    await page.waitForTimeout(1200);
    await page.evaluate(() => { const b = document.querySelector('button[data-do="sky"][data-id="local"]'); if (b) b.closest('.row').scrollIntoView({ block: 'center' }); });
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({ sky: PN.Game.state.settings.sky, place: PN.Game.state.settings.place, lat: PN.Astro.LAT, wx: PN.Astro.WX_PLACE }));
    console.log(how, JSON.stringify(r));
    await page.screenshot({ path: OUT + 'sky_' + how + '_settings_' + LANG + '.png' });
    await page.evaluate(() => PN.UI.closeSheet()); await page.waitForTimeout(1500);
    await page.screenshot({ path: OUT + 'sky_' + how + '_shore_' + LANG + '.png' });
    console.log(errors.filter((e) => !/TUNNEL|Failed to load/.test(e)));
    await browser.close();
  }
})();
