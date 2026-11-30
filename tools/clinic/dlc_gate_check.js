// The British DLC must need developer mode. Serve the repo root on 8123 first.   PLAYWRIGHT=playwright node tools/clinic/dlc_gate_check.js [WxH] [en|fi]
// 1 normal player with a leftover Dave switch: seal, no DLC file requested, no DLC row in Settings, switch cleared
// 2 developer mode on, Dave switched on: Dave loads with his files
// 3 developer mode turned off while playing Dave: back to the seal, seal dev off, Dave's save kept
const { launch, enter } = require('../shore-layout/harness');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const LANG = process.argv[3] || 'en';
const base = (dev) => ({ dev, stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, coins: 777, name: 'Pip', stats: { food: 90, joy: 80, energy: 95, clean: 95 }, settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } });
let bad = 0;
const check = (name, ok, info) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const dlcReq = (reqs) => reqs.filter((u) => /\/js\/(dlc-|geezer)|css\/geezer|art\/geezer/.test(u));
(async () => {
  // 1. normal player, leftover switch
  {
    const reqs = [];
    const { browser, page, errors } = await launch({ width: W, height: H, save: base(false), init: () => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); localStorage.setItem('pikkunorppa.theme', 'geezer'); } catch (e) {} } });
    page.on('request', (r) => reqs.push(r.url()));
    await page.reload(); await page.waitForSelector('#titleGo:not([hidden])', { timeout: 30000 });
    await enter(page); await page.waitForTimeout(800);
    const r = await page.evaluate(() => ({ geezer: PN.Theme.geezer, key: localStorage.getItem('pikkunorppa.theme'), name: PN.Game.state.name, row: !!document.querySelector('[data-do="geezer"]') }));
    await page.evaluate(() => PN.UI.openSheet('settings')); await page.waitForTimeout(600);
    const row = await page.evaluate(() => !!document.querySelector('[data-do="geezer"]'));
    check('normal player: seal, switch cleared, no DLC row', !r.geezer && r.key === null && r.name === 'Pip' && !row, JSON.stringify({ ...r, row }));
    check('normal player: no DLC file is requested', dlcReq(reqs).length === 0, dlcReq(reqs).join(' '));
    await page.screenshot({ path: OUT + 'dlc_normal_settings_' + LANG + '_' + W + 'x' + H + '.png' });
    await page.evaluate(() => PN.UI.closeSheet()); await page.waitForTimeout(300);
    await page.screenshot({ path: OUT + 'dlc_normal_home_' + LANG + '_' + W + 'x' + H + '.png' });
    const bad1 = errors.filter((e) => !/TUNNEL|Failed to load resource/.test(e));
    check('normal player: no page errors', bad1.length === 0, bad1.join(' | '));
    await browser.close();
  }
  // 2 + 3. developer mode on, Dave, then developer mode off in Dave
  {
    const reqs = [];
    const { browser, page, errors } = await launch({ width: W, height: H, save: base(true), init: () => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); localStorage.setItem('pikkunorppa.theme', 'geezer'); } catch (e) {} } });
    page.on('request', (r) => reqs.push(r.url()));
    await page.reload(); await page.waitForSelector('#titleGo:not([hidden])', { timeout: 30000 });
    await enter(page); await page.waitForTimeout(3500);
    const r = await page.evaluate(() => ({ geezer: PN.Theme.geezer, name: PN.Game.state.name, files: !!PN.DaveActor }));
    check('developer mode on: Dave loads with his files', r.geezer && r.name === 'Dave' && dlcReq(reqs).length > 5, JSON.stringify(r) + ' files ' + dlcReq(reqs).length);
    await page.screenshot({ path: OUT + 'dlc_dev_dave_' + LANG + '_' + W + 'x' + H + '.png' });
    await page.evaluate(() => PN.UI.openSheet('settings')); await page.waitForTimeout(600);
    await page.evaluate(() => document.querySelector('[data-do="devtoggle"]').click()); await page.waitForTimeout(600);
    await page.screenshot({ path: OUT + 'dlc_dev_off_in_dave_card_' + LANG + '_' + W + 'x' + H + '.png' });
    await page.evaluate(() => { const bs = document.querySelectorAll('#modalCard button'); bs[0].click(); });
    await page.waitForFunction(() => PN.Game && PN.Game.ready === true && !PN.Theme.geezer && PN.Game.state.name !== 'Dave', null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const a = await page.evaluate(() => { const seal = JSON.parse(localStorage.getItem('pikkunorppa.save.v1')), dave = JSON.parse(localStorage.getItem('pikkunorppa.save.v1.geezer') || 'null'); return { geezer: PN.Theme.geezer, key: localStorage.getItem('pikkunorppa.theme'), name: PN.Game.state.name, sealDev: seal.dev, sealCoins: seal.coins, daveKept: !!dave, dev: PN.Game.state.dev }; });
    check('developer mode off in Dave: back to the seal, dev off, both saves kept', !a.geezer && a.key === null && a.name === 'Pip' && a.sealDev === false && a.sealCoins === 777 && a.daveKept && !a.dev, JSON.stringify(a));
    await page.screenshot({ path: OUT + 'dlc_after_dev_off_' + LANG + '_' + W + 'x' + H + '.png' });
    const bad2 = errors.filter((e) => !/TUNNEL|Failed to load resource/.test(e));
    check('Dave and back: no page errors', bad2.length === 0, bad2.join(' | '));
    await browser.close();
  }
  console.log(bad + ' checks failed');
  process.exit(bad ? 1 : 0);
})();
