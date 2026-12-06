// Blackjack five-hand table (developer mode): plays whole visits with a bot (stand on 16 or more, else hit), reports how long a hand takes, what a visit pays,
// and rigs one visit so that all five hands are won (the jackpot). Serve the repo on 8123 first.
//   PLAYWRIGHT=playwright node tools/clinic/bj5_check.js [visits] [en|fi]       Screenshots go to $OUT (default /tmp/shots/bj5).
const { launch, enter } = require('../shore-layout/harness');
const VISITS = Number(process.argv[2] || 3), LANG = process.argv[3] || 'en';
const OUT = (process.env.OUT || '/tmp/shots/bj5') + '/' + LANG + '_';
require('fs').mkdirSync(require('path').dirname(OUT), { recursive: true });
(async () => {
  const save = { dev: true, dailyAsked: 1, stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, coins: 1000, owned: { game_bj: true }, stats: { food: 90, joy: 80, energy: 95, clean: 95 },
    settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } };
  const { browser, page, errors } = await launch({ width: 390, height: 844, save, init: () => {
    try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); } catch (e) {}
    const r = Math.random.bind(Math); window.__zero = false; Math.random = () => (window.__zero ? 0 : r());   // __zero rigs every shuffle: the player gets an Ace and a King, the dealer 20
  } });
  await enter(page);
  const peek = () => page.evaluate(() => PN.Games.ext.bj.peek());
  const sleep = (ms) => page.waitForTimeout(ms);
  const shot = (n) => page.screenshot({ path: OUT + n + '.png' });
  const visit = async (tag, shots) => {
    const coins0 = await page.evaluate(() => PN.Game.state.coins);
    await page.evaluate(() => PN.Games.start('bj')); await sleep(2500);
    const t0 = Date.now(); let hands = 0, tH = Date.now(), times = [], lastDone = 0, shotMid = false, shotSettled = false;
    if (shots) await shot('1_start');   // the first visit shows the hands-on tutorial card
    for (let i = 0; i < 600; i++) {
      const p = await peek();
      const st = await page.evaluate(() => ({ modal: !document.getElementById('modal').hidden, over: !!document.querySelector('.g-big, #gBig')?.textContent, tut: !!document.querySelector('.g-tut:not([hidden])') }));
      if (st.modal) break;
      if (p.handsDone > lastDone) { times.push((Date.now() - tH) / 1000); tH = Date.now(); lastDone = p.handsDone; if (shots && !shotSettled && p.handsDone === 1) { await shot('3_hand_settled'); shotSettled = true; } }
      if (p.mode === 'done' && shots === 'jackpot') { await sleep(200); await shot('5_jackpot'); }
      const act = await page.evaluate((limitTotal) => {
        const ok = (a) => !!document.querySelector('[data-bj="' + a + '"]:not([disabled])'); const pk = PN.Games.ext.bj.peek();
        if (ok('bet')) return 'bet';
        if (ok('hit') && ok('stand')) return pk.you >= limitTotal ? 'stand' : 'hit';
        return '';
      }, 16);
      if (act) await page.click('[data-bj="' + act + '"]', { timeout: 3000 }).catch(() => {});   // a real tap, so the first-time tutorial's step lets it through
      const clicked = act;
      if (shots && clicked === 'hit' && !shotMid) { await shot('2_mid_hand'); shotMid = true; }
      await sleep(clicked ? 250 : 200);
      if (p.mode === 'done') { await sleep(2500); break; }
    }
    const end = await peek();
    for (let i = 0; i < 12; i++) { const m = await page.evaluate(() => !document.getElementById('modal').hidden); if (m) break; await sleep(500); }
    if (shots) await shot(shots === 'jackpot' ? '6_result' : '4_result');
    await page.evaluate(() => { const m = document.getElementById('modal'); const bs = document.querySelectorAll('#modalCard button'); if (!m.hidden && bs.length) bs[bs.length - 1].click(); });
    await sleep(1200);
    const coins1 = await page.evaluate(() => PN.Game.state.coins);
    const secs = (Date.now() - t0) / 1000;
    console.log(tag, 'wins', end.wins, 'ties', end.ties, 'hands', end.handsDone, 'take-home tokens', end.take, '| coins', coins1 - coins0, '| table time', secs.toFixed(0) + ' s', '| per hand', times.map((t) => t.toFixed(1)).join(', '));
    return { secs, coins: coins1 - coins0, take: end.take, wins: end.wins, perHand: times };
  };
  const rs = [];
  for (let v = 0; v < VISITS; v++) rs.push(await visit('visit ' + (v + 1), v === 0 ? 'normal' : ''));
  await page.evaluate(() => { window.__zero = true; });
  const j = await visit('rigged', 'jackpot');
  await page.evaluate(() => { window.__zero = false; });
  const avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  console.log('average table time', avg(rs.map((r) => r.secs)).toFixed(0) + ' s, average per hand', avg([].concat(...rs.map((r) => r.perHand))).toFixed(1) + ' s, average coins', avg(rs.map((r) => r.coins)).toFixed(1));
  console.log(errors.filter((e) => !/TUNNEL/.test(e)).length ? 'page errors: ' + errors.filter((e) => !/TUNNEL/.test(e)).join(' | ') : 'no page errors');
  await browser.close();
  process.exit(j.wins === 5 && j.take >= 230 ? 0 : 1);
})();
