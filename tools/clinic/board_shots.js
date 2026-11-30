// Screenshots of the leaderboards (developer mode). Uses the pretend board that board.js runs on localhost.
// Serve the repo root first:  python3 -m http.server 8123 --bind 127.0.0.1
// then:  node tools/clinic/board_shots.js [WxH] [en|fi]
const { launch, enter } = require('../shore-layout/harness');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const LANG = process.argv[3] || 'en';
const tag = '_' + LANG + '_' + W + 'x' + H;
const wait = (p, ms) => p.waitForTimeout(ms);
const close = (p) => p.evaluate(() => { const b = [...document.querySelectorAll('#modalCard .actions .btn')].pop(); if (b) b.click(); });
(async () => {
  const save = { name: 'Pulla', dev: true, lookChosen: 1, pupPointsSeen: 1, settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG }, counters: { bestBall: 0 } };
  const { browser, page, errors } = await launch({ width: W, height: H, save, init: () => { localStorage.setItem('pikkunorppa.friends', JSON.stringify([{ oid: 'x1', name: 'Lumi' }])); } });
  page.on('crash', () => console.log('PAGE CRASHED'));
  page.on('close', () => console.log('PAGE CLOSED', errors.join(' | ')));
  await enter(page);
  const SKIP = process.env.SKIP === '1';
  await wait(page, 800);
  // 1. the Play page in developer mode, with the Leaderboards row
  await page.evaluate(() => PN.UI.openSheet('play'));
  await wait(page, 900);
  await page.screenshot({ path: OUT + 'board_play_row' + tag + '.png' });
  await page.evaluate(() => PN.UI.closeSheet());
  await wait(page, 500);
  // 2. a normal player's first score in Nose Ball: the result card, then the board slides the row up from the bottom
  const first = async (score, name) => {
    // (as a player who is not the owner: the score is put straight in, since developer mode only sends from the owner's phone)
    await page.evaluate((score) => { PN.Board.mockPublic(true); const st = PN.Game.state; st.dev = false; st.lb = st.lb || {}; st.lb.ball = score; PN.Board.open('ball', { slide: true }); }, score);
    await wait(page, 900);
    await page.screenshot({ path: OUT + name + '_a' + tag + '.png' });
    await wait(page, 900);
    await page.screenshot({ path: OUT + name + '_b' + tag + '.png' });
    await wait(page, 2600);
    await page.screenshot({ path: OUT + name + '_c' + tag + '.png' });
    await page.evaluate(() => { PN.Game.state.dev = true; PN.Board.mockPublic(false); });
    await close(page); await wait(page, 600);
  };
  if (!SKIP) { await first(40, 'board_first'); await first(130, 'board_pb'); }
  // 3. Friends tab
  await page.evaluate(() => { PN.Board.open('ball'); });
  await wait(page, 900);
  await page.evaluate(() => document.querySelector('[data-t="friends"]').click());
  await wait(page, 500);
  await page.screenshot({ path: OUT + 'board_friends' + tag + '.png' });
  await close(page); await wait(page, 600);
  // 4. the owner: "This is me", then a new best through the real end of a game (result card, then the board on its own)
  await page.evaluate(() => PN.Board.claim('pass', true));
  await page.evaluate(() => { const st = PN.Game.state; const r = PN.Sim.gameReward(st, 'ball', 158, {}, null, 30, Date.now()); PN.Game.endGame('ball', 158, r); });
  await page.waitForSelector('#modal:not([hidden])'); await wait(page, 900);
  await page.screenshot({ path: OUT + 'board_result' + tag + '.png' });
  await page.evaluate(() => { const b = [...document.querySelectorAll('#modalCard .actions .btn')].pop(); b.click(); });
  await wait(page, 2200);
  await page.screenshot({ path: OUT + 'board_dev_mid' + tag + '.png' });
  await wait(page, 3000);
  await page.screenshot({ path: OUT + 'board_dev_end' + tag + '.png' });
  // 5. tap a row: the owner's Remove button
  await page.evaluate(() => document.querySelectorAll('.lb-row:not(.me)')[2].click());
  await wait(page, 300);
  await page.screenshot({ path: OUT + 'board_remove' + tag + '.png' });
  await close(page); await wait(page, 600);
  // 6. Settings row
  await page.evaluate(() => PN.UI.openSheet('settings'));
  await wait(page, 700);
  await page.evaluate(() => { const r = document.querySelector('[data-do="devboardme"]'); if (r) r.scrollIntoView({ block: 'center' }); });
  await wait(page, 400);
  await page.screenshot({ path: OUT + 'board_settings' + tag + '.png' });
  console.log(errors.length ? errors.join('\n') : 'no errors');
  await browser.close();
})();
