// Play tab on your own (co-op games in the one list) and in a lobby (Co-op and Competitive groups), developer mode. Serve the repo on 8123 first.
//   PLAYWRIGHT=playwright node tools/clinic/lobby_groups_shots.js [WxH] [en|fi]     Screenshots go to $OUT (default /tmp/shots/lobby).
const { launch, enter } = require('../shore-layout/harness');
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number), LANG = process.argv[3] || 'en';
const OUT = (process.env.OUT || '/tmp/shots/lobby') + '/' + W + 'x' + H + '_' + LANG + '_';
require('fs').mkdirSync(require('path').dirname(OUT), { recursive: true });
(async () => {
  const save = { stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, coins: 3000, handAsked: 1, dev: true,
    settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } };
  const { browser, page, errors } = await launch({ width: W, height: H, save, init: () => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); } catch (e) {} } });
  await enter(page);
  const shelves = () => page.evaluate(() => [...document.querySelectorAll('#sheetBody .shelf')].map((x) => x.textContent.trim()).join(' | '));
  const ids = () => page.evaluate(() => [...document.querySelectorAll('#sheetBody [data-do="game"],#sheetBody [data-do="unlock"]')].map((x) => x.dataset.id).join(','));
  const out = [];
  await page.evaluate(() => PN.UI.openSheet('play')); await page.waitForTimeout(600);
  const alone = await shelves(), aloneIds = await ids();
  out.push(['alone: no Play together group, canoe and stackco in the list', !/Play together|Pelaa yhdessä/.test(alone) && /canoe/.test(aloneIds) && /stackco/.test(aloneIds)]);
  await page.evaluate(() => { const e = document.querySelector('#sheetBody [data-id="canoe"]'); if (e) e.scrollIntoView({ block: 'center' }); }); await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '1_alone.png' });
  await page.evaluate(() => { PN.UI.closeSheet(); Object.defineProperty(PN.Online, 'friend', { get: () => ({ name: 'Mika' }), configurable: true }); PN.UI.openSheet('play'); }); await page.waitForTimeout(600);
  const lob = await shelves(), lobIds = await ids();
  console.log('shelves in lobby:', lob); console.log('games in lobby:', lobIds);
  out.push(['lobby: Co-op and Competitive groups', /(Co-op|Yhteispelit).*(Competitive|Kilpailu)/.test(lob)]);
  out.push(['lobby: not raceable games are left out (puff, coffee)', !/puff|coffee|bj/.test(lobIds)]);
  await page.evaluate(() => { const e = [...document.querySelectorAll('#sheetBody .shelf')].find((x) => /Co-op|Yhteispelit/.test(x.textContent)); if (e) e.scrollIntoView({ block: 'start' }); }); await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '2_lobby.png' });
  const errs = errors.filter((e) => !/TUNNEL/.test(e));
  let bad = 0; out.forEach(([n, ok]) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n); });
  console.log(errs.length ? 'page errors: ' + errs.join(' | ') : 'no page errors');
  await browser.close(); process.exit(bad || errs.length ? 1 : 0);
})();
