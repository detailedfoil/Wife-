// Features that left developer mode on 6 Dec 2026, seen by an ordinary player (dev off): leaderboards row, unlock card with preview and refund note,
// the two-sauna picker, buying over a preview, sleep and sky and birth control in Settings. Serve the repo on 8123 first.
//   PLAYWRIGHT=playwright node tools/clinic/ungate_shots.js [WxH] [en|fi]     Screenshots go to $OUT (default /tmp/shots/ungate).
const { launch, enter } = require('../shore-layout/harness');
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number), LANG = process.argv[3] || 'en';
const OUT = (process.env.OUT || '/tmp/shots/ungate') + '/' + W + 'x' + H + '_' + LANG + '_';
require('fs').mkdirSync(require('path').dirname(OUT), { recursive: true });
(async () => {
  const save = { stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, coins: 3000, handAsked: 1, counters: { best_stack: 22, best_swim: 14 },
    stats: { food: 90, joy: 80, energy: 95, clean: 70 }, owned: { sauna: true, game_swim: true, game_stack: true, lantern: true },
    settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG, medicine: false } };
  const { browser, page, errors } = await launch({ width: W, height: H, save, init: () => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); } catch (e) {} } });
  const out = [];
  const shot = (n) => page.screenshot({ path: OUT + n + '.png' });
  const closeAll = async () => { for (let i = 0; i < 4; i++) { await page.evaluate(() => { const m = document.getElementById('modal'); if (!m.hidden) { const b = document.querySelectorAll('#modalCard button'); if (b.length) b[b.length - 1].click(); } try { PN.UI.closeSheet(); } catch (e) {} }); await page.waitForTimeout(300); } };
  await enter(page);
  // 1. Play tab: Leaderboards row, no daily goals card, a locked game to open
  await page.evaluate(() => PN.UI.openSheet('play')); await page.waitForTimeout(500);
  out.push(['leaderboards row on the Play tab', await page.evaluate(() => !!document.querySelector('[data-do="boards"]'))]);
  out.push(['no daily goals card for an ordinary player', await page.evaluate(() => !document.querySelector('.daily-card'))]);
  await shot('1_play');
  // 2. unlock card: preview clip and the refund note
  const locked = await page.evaluate(() => { const b = document.querySelector('[data-do="unlock"]'); return b ? b.dataset.id : null; });
  await page.evaluate((id) => { PN.Game.unlockGame(id); }, locked); await page.waitForTimeout(900);
  out.push(['unlock card has the preview clip', await page.evaluate(() => !!document.querySelector('#modalCard video.game-peek'))]);
  out.push(['unlock card has the lock-again note', await page.evaluate(() => /lock it again|lukita/i.test(document.getElementById('modalCard').textContent))]);
  await shot('2_unlock_card'); await closeAll();
  // 3. sauna picker (Loyly)
  await page.evaluate(() => { PN.Game.sauna(); }); await page.waitForTimeout(900);
  out.push(['two-sauna picker comes up', await page.evaluate(() => /L[oö]yly/i.test(document.getElementById('modalCard').textContent))]);
  await shot('3_sauna_picker'); await closeAll();
  // 4. settings: birth control, bedtime, sky
  await page.evaluate(() => PN.UI.openSheet('settings')); await page.waitForTimeout(500);
  const has = (re) => page.evaluate((s) => new RegExp(s, 'i').test(document.getElementById('sheetBody').textContent), re);
  out.push(['birth control toggle', await has('birth control|ehkäisy')]);
  out.push(['bedtime and wake-up', await has('Bedtime|Nukkumaan')]);
  out.push(['Where I am sky choice', await has('Where I am|Missä olen')]);
  await page.evaluate(() => { const e = [...document.querySelectorAll('#sheetBody .row')].find((r) => /Bedtime|Nukkumaan/i.test(r.textContent)); if (e) e.scrollIntoView({ block: 'center' }); }); await page.waitForTimeout(300); await shot('4_settings_sleep');
  await page.evaluate(() => { const e = [...document.querySelectorAll('#sheetBody .row')].find((r) => /Seal birth control|Norppien ehkäisy/i.test(r.textContent)); if (e) e.scrollIntoView({ block: 'center' }); }); await page.waitForTimeout(300); await shot('5_settings_birth');
  await page.evaluate(() => { const e = [...document.querySelectorAll('#sheetBody .row')].find((r) => /Where I am|Missä olen/i.test(r.textContent)); if (e) e.scrollIntoView({ block: 'center' }); }); await page.waitForTimeout(300); await shot('6_settings_sky');
  await closeAll();
  // 5. buying over a preview
  await page.evaluate(() => PN.UI.openSheet('shop')); await page.waitForTimeout(500);
  await page.evaluate(() => { const f = document.querySelector('[data-do="shopfront"]:not(.locked)'); if (f) f.click(); }); await page.waitForTimeout(500);
  const bought = await page.evaluate(() => { const b = document.querySelector('[data-do="buy"]:not(.off)'); if (b) { b.click(); return true; } return false; }); await page.waitForTimeout(700);
  out.push(['shop item opens', bought]);
  await shot('7_shop');
  // 6. leaderboard opens
  await closeAll(); await page.evaluate(() => { PN.Board.open('stack'); }); await page.waitForTimeout(1500);
  out.push(['leaderboard opens for a game', await page.evaluate(() => /Ice Cream Stack|Jäätelö/i.test(document.body.textContent) && !!document.querySelector('.lb-box, .lb-row'))]);
  await shot('8_board');
  const errs = errors.filter((e) => !/TUNNEL/.test(e));
  let bad = 0; out.forEach(([n, ok]) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n); });
  console.log(errs.length ? 'page errors: ' + errs.join(' | ') : 'no page errors');
  await browser.close(); process.exit(bad || errs.length ? 1 : 0);
})();
