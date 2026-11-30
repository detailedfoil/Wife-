// Typing Seal with a keyboard that keeps its own text (HeliBoard on Android 15 does): after a typo the game empties the box, but the keyboard still holds
// the old letters and sends them again with the next one. The game must ignore that old text. Serve the repo on 8123 first.
//   PLAYWRIGHT=playwright node tools/clinic/ime_check.js [keeps|honest] [en|fi]
// "keeps"  = the keyboard's own buffer survives the game clearing the box (the bug report); "honest" = the keyboard follows the box (ordinary phones).
// Cases: typo then retype; typing during the 3, 2, 1; backspacing through old text; a word that starts like the last one. Exit 1 on any failure.
const { launch, enter } = require('../shore-layout/harness');
const KEEPS = (process.argv[2] || 'keeps') === 'keeps', LANG = process.argv[3] || 'en';
const OUT = (process.env.OUT || '/tmp/shots/ime') + '/';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const save = { stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, stats: { food: 90, joy: 80, energy: 95, clean: 95 }, unlocked: ['type'],
    settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } };
  const { browser, page, errors } = await launch({ width: 390, height: 700, save, init: () => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); } catch (e) {} } });
  await enter(page);
  await page.evaluate(([keeps]) => {
    // A pretend keyboard. buf is what the keyboard thinks the text is. Letters go into buf and then into the box, as composing text.
    const inEl = () => document.getElementById('tyIn');
    window.__kb = { buf: '', keeps };
    const fire = (type, data) => inEl().dispatchEvent(new InputEvent('input', { bubbles: true, inputType: type, data }));
    window.__key = (ch) => { const k = window.__kb; if (!k.keeps) k.buf = inEl().value; k.buf += ch; inEl().value = k.buf; fire('insertCompositionText', k.buf); };
    window.__back = () => { const k = window.__kb; if (!k.keeps) k.buf = inEl().value; k.buf = k.buf.slice(0, -1); inEl().value = k.buf; fire('deleteContentBackward', null); };
    window.__peek = () => { const a = PN.Games.active && PN.Games.ext && PN.Games.ext[PN.Games.active]; return a && a.peek ? a.peek() : { mode: 'none', lives: -1, n: -1, word: '' }; };
    window.__sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    window.__waitMode = async (m, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (window.__peek().mode === m) return true; await window.__sleep(60); } return false; };
    window.__typeWord = async (w) => { for (const ch of w) { if (ch === ' ') continue; window.__key(ch); await window.__sleep(70); } };
  }, [KEEPS]);
  const results = [];
  const check = (name, ok, info) => { results.push(ok); console.log((ok ? 'ok   ' : 'FAIL ') + (KEEPS ? 'keeps ' : 'honest ') + name + (info ? '  ' + info : '')); };
  const start = async () => {
    await page.evaluate(() => { window.__kb.buf = ''; });
    await page.evaluate(() => PN.Games.start('type'));
    await page.waitForTimeout(1800);
    for (let i = 0; i < 6; i++) {
      const m = await page.evaluate(() => window.__peek().mode);
      if (m === 'show' || m === 'type') break;
      await page.mouse.click(195, 350); await page.waitForTimeout(500);
      const b = await page.evaluate(() => { const r = document.getElementById('tyBox').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      await page.mouse.click(b[0], b[1]); await page.waitForTimeout(500);
    }
    await page.evaluate(() => window.__waitMode('type', 8000));
  };
  const stop = async () => {   // quit the game and click away any card, so the next case starts clean
    for (let i = 0; i < 8; i++) {
      const st = await page.evaluate(() => ({ modal: !document.getElementById('modal').hidden, active: PN.Games.active }));
      if (!st.modal && !st.active) break;
      await page.evaluate(() => {
        if (!document.getElementById('modal').hidden) { const bs = document.querySelectorAll('#modalCard button'); (bs[bs.length - 1]).click(); return; }
        const q = document.getElementById('gQuit'); if (q) q.click();
      });
      await page.waitForTimeout(500);
    }
  };

  // 1. a typo, then the word again from the start
  await start();
  let p = await page.evaluate(() => window.__peek());
  const w1 = p.word.replace(/ /g, '');
  const wrongCh = 'abcdefghijklmnopqrstuvwxyz'.split('').find((c) => c !== w1[0] && c !== w1[1]);
  await page.evaluate(([a, b]) => { window.__key(a); return window.__sleep(80); }, [w1[0]]);
  await page.evaluate(([c]) => { window.__key(c); return window.__sleep(120); }, [wrongCh]);
  p = await page.evaluate(() => window.__peek());
  check('a typo costs one heart and restarts', p.lives === 2 && p.mode === 'show', 'lives ' + p.lives + ' mode ' + p.mode);
  await page.mouse.click(195, 300); await page.waitForTimeout(300);   // the first typo brings a hands-on card: a tap goes on
  const back = await page.evaluate(() => window.__waitMode('type', 8000));
  await page.evaluate((w) => window.__typeWord(w), w1);
  await page.waitForTimeout(250);
  p = await page.evaluate(() => window.__peek());
  check('after the restart the same word is accepted (no second typo)', back && p.lives === 2 && p.n >= 1, 'back ' + back + ' mode ' + p.mode + ' typed ' + p.typed + '/' + p.word + ' lives ' + p.lives + ' words ' + p.n + ' box "' + (await page.evaluate(() => document.getElementById('tyIn').value)) + '"');
  await page.screenshot({ path: OUT + 'ime_' + (KEEPS ? 'keeps' : 'honest') + '_after_typo.png' });
  await stop();

  // 2. keys pressed during the 3, 2, 1 are thrown away, and must not come back
  await start();
  p = await page.evaluate(() => window.__peek());
  const w2 = p.word.replace(/ /g, '');
  const wc2 = 'abcdefghijklmnopqrstuvwxyz'.split('').find((c) => c !== w2[0]);
  await page.evaluate(([c]) => { window.__key(c); return window.__sleep(80); }, [wc2]);   // typo, back to the countdown
  await page.evaluate(() => window.__sleep(300));
  await page.mouse.click(195, 300);
  await page.evaluate(() => window.__typeWord('qzx'));   // typing while the 3, 2, 1 runs
  await page.evaluate(() => window.__waitMode('type', 8000));
  const lives2 = (await page.evaluate(() => window.__peek())).lives;
  await page.evaluate((w) => window.__typeWord(w), w2);
  await page.waitForTimeout(250);
  p = await page.evaluate(() => window.__peek());
  check('letters tapped during the countdown do not count against the next try', p.lives === lives2 && p.n >= 1, 'lives ' + lives2 + ' -> ' + p.lives + ' words ' + p.n);
  await stop();

  // 3. backspace through the old text (what the player did by hand) still works
  await start();
  p = await page.evaluate(() => window.__peek());
  const w3 = p.word.replace(/ /g, '');
  const wc3 = 'abcdefghijklmnopqrstuvwxyz'.split('').find((c) => c !== w3[0]);
  await page.evaluate(([c]) => { window.__key(c); return window.__sleep(80); }, [wc3]);
  await page.evaluate(() => window.__waitMode('type', 8000));
  await page.evaluate(async () => { for (let i = 0; i < 4; i++) { window.__back(); await window.__sleep(60); } });
  await page.evaluate((w) => window.__typeWord(w), w3);
  await page.waitForTimeout(250);
  p = await page.evaluate(() => window.__peek());
  check('backspacing first, then typing the word, works', p.lives === 2 && p.n >= 1, 'lives ' + p.lives + ' words ' + p.n);
  await stop();

  // 4. two words in a row, with the keyboard holding the first word: the second must still be taken from its own first letter
  await start();
  p = await page.evaluate(() => window.__peek());
  await page.evaluate((w) => window.__typeWord(w), p.word.replace(/ /g, ''));
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__waitMode('type', 8000));
  p = await page.evaluate(() => window.__peek());
  const w4 = p.word.replace(/ /g, '');
  const before = p.n;
  await page.evaluate((w) => window.__typeWord(w), w4);
  await page.waitForTimeout(300);
  p = await page.evaluate(() => window.__peek());
  check('a second word right after the first is taken', p.lives === 3 && p.n >= before + 1, 'lives ' + p.lives + ' words ' + before + ' -> ' + p.n);

  console.log(errors.length ? 'page errors: ' + errors.join(' | ') : 'no page errors');
  await browser.close();
  const bad = results.filter((r) => !r).length;
  console.log(bad + ' of ' + results.length + ' checks failed');
  process.exit(bad ? 1 : 0);
})();
