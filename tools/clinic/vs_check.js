// Online play-against, two players on one machine (localhost rooms use a BroadcastChannel; the second player's storage is prefixed so it is a different seal).
// 1. the player who finished first still sees the other player's screen while waiting for them
// 2. Seat Shuffle shows no picture of the other player at all
// Serve the repo root on 8123 first.   PLAYWRIGHT=playwright node tools/clinic/vs_check.js [WxH] [en|fi]
const { launch, enter } = require('../shore-layout/harness');
const OUT = (process.env.OUT || '/tmp/shots') + '/';
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const LANG = process.argv[3] || 'en';
const URL = process.env.NORPPA_URL || 'http://127.0.0.1:8123/norppa/index.html';
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const SAVE = (name) => ({ name, stage: 2, ageMs: 7 * 864e5, xp: 5000, maxLevel: 16, lookChosen: 1, tut: 9, coins: 5000, stats: { food: 90, joy: 80, energy: 95, clean: 95 },
  owned: { game_swim: true, game_stack: true, game_puff: true, game_piano: true, game_toss: true, game_coffee: true, game_curl: true, game_sled: true, game_bj: true, game_shuffle: true, game_type: true },
  settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } });
let bad = 0;
const check = (name, ok, info) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const L = (en, fi) => (LANG === 'fi' ? fi : en);
const click = (page, label) => page.evaluate((l) => { const b = [...document.querySelectorAll('#modalCard button')].find((x) => x.textContent.trim().startsWith(l)); if (b) b.click(); return !!b; }, label);
const clickWhen = async (page, label, ms = 8000) => { await page.waitForTimeout(1100); const t0 = Date.now(); while (Date.now() - t0 < ms) { await page.waitForTimeout(350); const gone = await page.evaluate((l) => { const b = [...document.querySelectorAll('#modalCard button')].find((x) => x.textContent.trim().startsWith(l)); if (!b || document.getElementById('modal').hidden) return false; b.click(); return true; }, label); if (gone) { await page.waitForTimeout(500); return true; } } return false; };
const until = async (page, fn, ms, arg) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn, arg).catch(() => false)) return true; await page.waitForTimeout(150); } return false; };
async function race(a, b, game, ctxLabel) {
  await a.evaluate(() => { PN.UI.closeSheet(); PN.Online.open(); }); await a.waitForTimeout(900); await clickWhen(a, L('Make a room', 'Tee huone'));
  const code = await a.evaluate(() => PN.Online.room);
  await b.evaluate((c) => PN.Online.join(c), code);
  const met = await until(a, () => !!PN.Online.friend, 8000) && await until(b, () => !!PN.Online.friend, 8000);
  check(ctxLabel + ': two seals meet in room ' + code, met);
  await a.evaluate((g) => { PN.UI.closeSheet(); PN.Online.autoRace(g); }, game); await clickWhen(a, L('Friendly competition', 'Ystävällinen kisa'));
  if (process.env.DEBUG) console.log('  A after pick:', await a.evaluate(() => JSON.stringify({ modal: !document.getElementById('modal').hidden, t: document.getElementById('modalCard').textContent.slice(0, 70), friend: !!PN.Online.friend, racing: PN.Online.racing(), ready: PN.Game.raceReady(), busy: PN.Game.busy, gready: PN.Game.ready, act: PN.Games.active, asleep: PN.Game.state.asleep, toast: [...document.querySelectorAll('#toasts .toast')].map((x) => x.textContent).join('|') })));
  const asked = await until(b, () => !document.getElementById('modal').hidden && /wants to play|haluaa pelata/.test(document.getElementById('modalCard').textContent), 8000);
  check(ctxLabel + ': the invite arrives', asked);
  await clickWhen(b, L('Join', 'Liity'));
  return code;
}
(async () => {
  const init = () => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); } catch (e) {} };
  const { browser, context, page: a, errors } = await launch({ width: W, height: H, save: SAVE('Pip'), init });
  // player B: same browser, but every storage key gets a prefix, so it is another seal
  const b = await context.newPage();
  await b.addInitScript(() => { const P = 'B:', g = Storage.prototype.getItem, s = Storage.prototype.setItem, r = Storage.prototype.removeItem; Storage.prototype.getItem = function (k) { return g.call(this, P + k); }; Storage.prototype.setItem = function (k, v) { return s.call(this, P + k, v); }; Storage.prototype.removeItem = function (k) { return r.call(this, P + k); }; });
  await b.addInitScript(([save, d]) => { try { localStorage.setItem('pikkunorppa.fbask', d); const now = Date.now(); localStorage.setItem('pikkunorppa.save.v1', JSON.stringify(Object.assign({ createdAt: now - 20 * 864e5, lastSeen: now, coins: 5000 }, save))); } catch (e) {} }, [SAVE('Tuuli'), today()]);
  await b.setViewportSize({ width: W, height: H });
  await b.goto(URL + '?pr=0.4'); await b.waitForSelector('#titleGo:not([hidden])', { timeout: 30000 }); await enter(b);
  await enter(a); await a.waitForTimeout(500);

  // 1. watching after I finish: a game with a live picture
  await race(a, b, 'catch', 'Fish Rain');
  const playing = await until(a, () => !!PN.Games.active, 15000) && await until(b, () => !!PN.Games.active, 15000);
  check('Fish Rain: both are playing', playing);
  await a.waitForTimeout(5000);   // B's frames start arriving
  await a.evaluate(() => { const q = document.getElementById('gQuit'); if (q) q.click(); });   // A stops early
  await a.waitForTimeout(2500);
  const wait = await a.evaluate(() => { const w = document.getElementById('vsWatch'), cv = w && w.querySelector('canvas'); return { modal: !document.getElementById('modal').hidden, text: document.getElementById('modalCard').textContent.slice(0, 60), watch: !!w, cw: cv ? cv.getBoundingClientRect().width : 0, ch: cv ? cv.getBoundingClientRect().height : 0, ink: cv ? (() => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4 * 37) if (d[i] > 0) n++; return n; })() : 0 }; });
  check('after I stopped, the waiting card shows their screen', wait.modal && wait.watch && wait.cw > 100 && wait.ch > 100 && wait.ink > 50, JSON.stringify(wait));
  await a.screenshot({ path: OUT + 'vs_watch_' + LANG + '_' + W + 'x' + H + '.png' });
  await b.screenshot({ path: OUT + 'vs_other_playing_' + LANG + '_' + W + 'x' + H + '.png' });
  // finish: B quits too, both get a result
  await b.evaluate(() => { const q = document.getElementById('gQuit'); if (q) q.click(); });
  await a.waitForTimeout(3500); await a.screenshot({ path: OUT + 'vs_result_' + LANG + '_' + W + 'x' + H + '.png' });
  for (const p of [a, b]) for (let i = 0; i < 6; i++) { await p.evaluate(() => { const bs = document.querySelectorAll('#modalCard button'); if (bs.length && !document.getElementById('modal').hidden) bs[bs.length - 1].click(); }); await p.waitForTimeout(500); }
  await a.evaluate(() => PN.Online.leave && PN.Online.leave()); await b.evaluate(() => PN.Online.leave && PN.Online.leave()); await a.waitForTimeout(800);

  // 2. Seat Shuffle: no picture of the other player
  await race(a, b, 'shuffle', 'Seat Shuffle');
  await until(a, () => !!PN.Games.active, 15000); await a.waitForTimeout(4500);
  const sh = await a.evaluate(() => ({ pip: !!document.getElementById('vsPip'), active: PN.Games.active, score: !!document.getElementById('gVs') }));
  check('Seat Shuffle: no picture of the other player (the score pill stays)', sh.active === 'shuffle' && !sh.pip && sh.score, JSON.stringify(sh));
  await a.screenshot({ path: OUT + 'vs_shuffle_' + LANG + '_' + W + 'x' + H + '.png' });
  const bad2 = errors.filter((e) => !/TUNNEL|Failed to load resource|open-meteo|supabase/i.test(e));
  check('no page errors', bad2.length === 0, bad2.join(' | ').slice(0, 300));
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
