// Claude games (developer mode) screenshots: the Play row, the pick-a-game pop-up, and a hands-on run of a game with its tutorial.
// Serve the repo on 8123 first (python3 -m http.server 8123 --bind 127.0.0.1), then
//   PLAYWRIGHT=playwright CHROME=/opt/pw-browsers/chromium node tools/clinic/claude_shots.js [WxH] [en|fi] [hop|sort|roundup] [tut|play] [left]
// Screenshots go to $OUT (default /tmp/shots/claude).
const { launch, enter } = require('../shore-layout/harness');
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number), LANG = process.argv[3] || 'en', GAME = process.argv[4] || 'hop', MODE = process.argv[5] || 'tut', LEFT = process.argv[6] === 'left';
const OUT = (process.env.OUT || '/tmp/shots/claude') + '/' + GAME + '_' + W + 'x' + H + '_' + LANG + '_' + MODE + (LEFT ? '_left' : '') + '_';
require('fs').mkdirSync(require('path').dirname(OUT), { recursive: true });
(async () => {
  const save = { stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, coins: 3000, handAsked: 1, dev: true, tut: 99,
    settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG, hand: LEFT ? 'left' : 'right' } };
  const { browser, page, errors } = await launch({ width: W, height: H, save, query: '?pr=1', init: () => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); } catch (e) {} } });
  await enter(page);
  await page.evaluate((a) => { const k = 'pikkunorppa.tut.' + a.game; if (a.mode === 'play') localStorage.setItem(k, '1'); else localStorage.removeItem(k); }, { mode: MODE, game: GAME });
  const shot = async (name) => { await page.waitForTimeout(250); await page.screenshot({ path: OUT + name + '.png' }); console.log('shot', name); };
  const pk = () => page.evaluate((id) => PN.Games.ext[id].peek(), GAME);
  const card = () => page.evaluate(() => { const c = document.querySelector('.g-tut'); return c && !c.hidden ? c.textContent : ''; });
  if (MODE === 'tut') {
    await page.evaluate(() => PN.UI.openSheet('play')); await page.waitForTimeout(700);
    await page.evaluate(() => { const r = document.querySelector('[data-do="claudegames"]'); if (r) r.scrollIntoView({ block: 'center' }); });
    await shot('1_play_row');
    await page.click('[data-do="claudegames"]'); await page.waitForTimeout(900); await shot('2_picker');
    await page.click('.cg-pick[data-v="' + GAME + '"]');
  } else await page.evaluate((id) => { PN.UI.closeSheet && PN.UI.closeSheet(); PN.Game.startGame(id); }, GAME);
  await page.waitForTimeout(3200);
  const cx = W * 0.6, cy = H * 0.5;
  if (GAME === 'hop') {
    if (MODE === 'tut') await shot('3_start_card');
    /* Hold until the ring is over the middle of the next floe (aim: 0 = middle; a number = that far from it), then let go. */
    async function hop(aim, snap) {
      await page.mouse.move(cx, cy); await page.mouse.down();
      for (let i = 0; i < 400; i++) {
        const s = await pk();
        if (s.mode === 'charge' && s.landing != null && Math.abs(s.landing - (s.next.x + aim)) < 0.09) break;
        if (snap && i === 6) await shot(snap);
        await page.waitForTimeout(8);
      }
      await page.mouse.up(); await page.waitForTimeout(900);
      const c = await card(); if (c) { console.log('card:', c.slice(0, 90)); await shot('card_' + c.slice(0, 12).replace(/\W+/g, '_')); await page.mouse.click(10, H / 2); await page.waitForTimeout(300); }
    }
    await hop(0, '4_aiming');
    await hop(0); await hop(0.2); await hop(3);   // a splash
    await page.waitForTimeout(1800);
    for (let k = 0; k < 6; k++) await hop(k === 3 ? 0.3 : 0, k === 4 ? '5_later' : null);
    console.log(JSON.stringify(await pk()));
  }
  if (GAME === 'sort') {
    if (MODE === 'tut') await shot('3_start_card');
    /* Swipe the fish in hand: to its crate, or (wrong) the opposite way. */
    async function swipe(wrong, snap) {
      let s = null;
      for (let i = 0; i < 80; i++) { s = await pk(); if (s && s.item && s.mode === 'play') break; await page.waitForTimeout(25); }
      if (!s || !s.item) return;
      let d = s.home === 'any' ? 'up' : s.home; if (wrong) d = d === 'left' ? 'right' : 'left';
      const v = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[d], m = s.lay.mid;
      await page.mouse.move(m.x, m.y); await page.mouse.down();
      for (let k = 1; k <= 4; k++) { await page.mouse.move(m.x + v[0] * 14 * k, m.y + v[1] * 14 * k); if (snap && k === 2) await shot(snap); }
      await page.mouse.up(); await page.waitForTimeout(260);
      const c = await card(); if (c) { console.log('card:', c.slice(0, 90)); await shot('card_' + c.slice(0, 12).replace(/\W+/g, '_')); await page.mouse.click(10, H / 2); await page.waitForTimeout(300); }
    }
    await swipe(false, '4_swiping');
    for (let k = 0; k < 6; k++) await swipe(false);
    await page.waitForTimeout(120); await shot('5_swap');
    for (let k = 0; k < 3; k++) await swipe(false);
    await swipe(true); await page.waitForTimeout(60); await shot('6_mistake');
    for (let k = 0; k < 16; k++) await swipe(false, k === 12 ? '7_later' : null);
    console.log(JSON.stringify(Object.assign(await pk(), { lay: undefined })));
  }
  if (GAME === 'roundup') {
    if (MODE === 'tut') await shot('3_start_card');
    /* A simple sheepdog with the finger: get behind the bunch (far side from the doorway) and push; fetch strays first. */
    const at = (x, y) => page.evaluate((a) => PN.Games.ext.roundup.screenOf(a[0], a[1]), [x, y]);
    let s0 = await pk(); let p0 = await at(s0.seal.x, s0.seal.y); await page.mouse.move(p0.x, p0.y); await page.mouse.down();
    for (let k = 0; k < 140; k++) {
      const s = await pk(); if (!s || s.mode === 'over') break;
      const out = s.pups.filter((p) => !p.home && !p.under);
      if (out.length) {
        let cx = 0, cy = 0; out.forEach((p) => { cx += p.x; cy += p.y; }); cx /= out.length; cy /= out.length;
        const far = out.reduce((a, p) => (Math.hypot(p.x - cx, p.y - cy) > Math.hypot(a.x - cx, a.y - cy) ? p : a), out[0]);
        const fetch = Math.hypot(far.x - cx, far.y - cy) > 1.3 + 0.2 * out.length, g = fetch ? far : { x: cx, y: cy }, to = fetch ? { x: cx, y: cy } : { x: 0, y: 1.9 };
        let bx = g.x - to.x, by = g.y - to.y; const dl = Math.hypot(bx, by) || 1; bx /= dl; by /= dl;
        let ax = g.x + bx * 1.6, ay = g.y + by * 1.6; const sx = s.seal.x - g.x, sy = s.seal.y - g.y;
        if (sx * bx + sy * by < 0.3 && Math.hypot(sx, sy) < 3.5) { const side = (sx * by - sy * bx) > 0 ? 1 : -1; ax = g.x - by * side * 2.6 + bx * 0.8; ay = g.y + bx * side * 2.6 + by * 0.8; }
        const p = await at(Math.max(-4.5, Math.min(4.5, ax)), Math.max(2.4, Math.min(s.H - 0.45, ay))); await page.mouse.move(p.x, p.y, { steps: 2 });
      }
      if (k === 25) await shot('4_herding');
      if (k === 90) await shot('5_later');
      const c = await card(); if (c && k > 3) { console.log('card:', c.slice(0, 90)); }
      await page.waitForTimeout(60);
    }
    await page.mouse.up();
    console.log(JSON.stringify({ score: (await pk() || {}).score }));
  }
  console.log('score', await page.evaluate(() => document.getElementById('gScore').textContent));
  const errs = errors.filter((e) => !/TUNNEL|supabase|Failed to load resource|open-meteo/i.test(e));
  console.log(errs.length ? 'page errors: ' + errs.join(' | ') : 'no page errors');
  await browser.close();
})();
