// Typing Seal with a pretend phone keyboard on many screens: is the word card (and the box) always inside the part of the screen the keyboard leaves free?
// Two kinds of keyboard: "android" (the page itself gets shorter) and "ios" (the page keeps its size, only the visual viewport shrinks and may scroll).
// Serve the repo on 8123 first.   PLAYWRIGHT=playwright node tools/clinic/kb_check.js [dev 0|1] [en|fi] [only-name-filter]
// Screenshots go to $OUT (default /tmp/shots/kb). Exit code 1 when any case hides the card or the box.
const fs = require('fs');
const { launch, enter } = require('../shore-layout/harness');
const OUT = (process.env.OUT || '/tmp/shots/kb') + '/';
fs.mkdirSync(OUT, { recursive: true });
const DEV = process.argv[2] === '1', LANG = process.argv[3] || 'en', FILTER = process.argv[4] || '';
const EXTRA = Number(process.env.EXTRA || 0);   // taller keyboards: toolbars, emoji strips, number rows (px added to every keyboard)
// name, width, height of the page with no keyboard, height of the keyboard (with its word-suggestion strip)
const PHONES = [
  ['small-android-320x568', 320, 568, 270, 'android'],
  ['galaxy-360x640', 360, 640, 290, 'android'],
  ['iphone-se-375x667', 375, 667, 300, 'ios'],
  ['iphone-mini-375x812', 375, 812, 335, 'ios'],
  ['iphone-15-393x852', 393, 852, 336, 'ios'],
  ['iphone-promax-430x932', 430, 932, 345, 'ios'],
  ['pixel-412x780', 412, 780, 300, 'android'],
  ['tall-android-360x800', 360, 800, 300, 'android'],
  ['fold-narrow-280x653', 280, 653, 280, 'android'],
  ['tablet-768x1024', 768, 1024, 380, 'ios'],
  ['land-iphone-se-667x375', 667, 375, 200, 'ios'],
  ['land-iphone-15-852x393', 852, 393, 210, 'ios'],
  ['land-android-740x360', 740, 360, 190, 'android'],
  ['land-small-568x320', 568, 320, 170, 'android'],
];
(async () => {
  const rows = [];
  for (const [name, W, H, KB0, kind] of PHONES) {
    const KB = KB0 + EXTRA;
    if (FILTER && name.indexOf(FILTER) < 0) continue;
    const save = { dev: DEV, stage: 2, xp: 5000, maxLevel: 16, lookChosen: 1, stats: { food: 90, joy: 80, energy: 95, clean: 95 }, unlocked: ['type'],
      settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: LANG } };
    const { browser, page } = await launch({ width: W, height: H, save, init: () => { try { const d = new Date(); localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); } catch (e) {} } });   // no daily feedback pop-up
    await enter(page);
    await page.waitForTimeout(500);
    await page.evaluate(() => PN.Games.start('type'));
    await page.waitForTimeout(2200);
    // The keyboard comes up as the game starts (the box is focused on the first tap).
    if (kind === 'android') {
      await page.setViewportSize({ width: W, height: H - KB });
    } else {
      await page.evaluate(([h, kb]) => {
        const vv = window.visualViewport;
        const fake = { height: h - kb, offsetTop: 0 };
        window.__vvFake = fake;
        Object.defineProperty(window, 'visualViewport', { configurable: true, value: {
          get height() { return fake.height; }, get offsetTop() { return fake.offsetTop; }, get width() { return window.innerWidth; }, get offsetLeft() { return 0; }, get scale() { return 1; },
          addEventListener: (t, f) => { (window.__vvL = window.__vvL || []).push(f); }, removeEventListener() {},
        } });
        // The game registered its listener on the real viewport already; call its handler through a window resize.
        window.dispatchEvent(new Event('resize'));
      }, [H, KB]);
    }
    await page.waitForTimeout(400);
    const vt = H - KB;
    // Tap past the tutorial card (a tap anywhere), then tap the box to start: the first word then shows and the timer runs.
    for (let i = 0; i < 6; i++) {
      const st = await page.evaluate(() => ({ modal: !document.getElementById('modal').hidden, tut: !!document.querySelector('.tut-card, .tutorial, #tutCard') && !document.querySelector('.tut-card, .tutorial, #tutCard').hidden, mode: PN.Games.active && PN.Games.active.peek && PN.Games.active.peek().mode }));
      if (st.mode === 'type' || st.mode === 'show' || st.mode === 'gap') break;
      await page.mouse.click(W / 2, Math.min(vt * 0.6, vt - 20));
      await page.waitForTimeout(700);
      const bx = await page.evaluate(() => { const b = document.getElementById('tyBox').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
      await page.mouse.click(bx[0], Math.min(bx[1], vt - 4));
      await page.waitForTimeout(700);
    }
    for (let i = 0; i < 40; i++) { const p = await page.evaluate(() => PN.Games.active && PN.Games.active.peek && PN.Games.active.peek()); if (p && (p.mode === 'type' || p.mode === 'show')) break; await page.waitForTimeout(100); }
    if (kind === 'ios') {
      await page.evaluate(() => window.dispatchEvent(new Event('resize')));
      await page.waitForTimeout(100);
      // iOS pans the visual viewport the least it takes to show the focused box (plus a little), then the game hears about it.
      await page.evaluate(() => {
        const f = window.__vvFake, b = document.getElementById('tyBox').getBoundingClientRect();
        f.offsetTop = Math.max(0, Math.round(b.bottom + 8 - f.height));
        window.dispatchEvent(new Event('resize'));
      });
      await page.waitForTimeout(100);
      await page.evaluate(() => {
        const f = window.__vvFake, b = document.getElementById('tyBox').getBoundingClientRect();
        f.offsetTop = Math.max(0, Math.round(b.bottom + 8 - f.height));
      });
    }
    await page.waitForTimeout(100);
    const m = await page.evaluate(([kb, kind, H]) => {
      const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right) }; };
      const vv = window.__vvFake;
      const visTop = kind === 'ios' ? vv.offsetTop : 0, visBottom = kind === 'ios' ? vv.offsetTop + vv.height : window.innerHeight;
      // draw the keyboard so the screenshot shows what is covered
      const k = document.createElement('div');
      k.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:' + kb + 'px;background:#c9ccd1cc;z-index:99999;pointer-events:none;display:grid;place-items:center;font:700 22px sans-serif;color:#555;border-top:2px solid #888';
      k.textContent = 'KEYBOARD';
      if (kind === 'android') { k.style.bottom = '-' + kb + 'px'; }   // sits below the shrunken page: the screenshot clip below shows it
      document.body.appendChild(k);
      return { visTop, visBottom, inner: window.innerHeight, card: r('#tyCard'), box: r('#tyBox'), board: r('#tyBoard'), top: r('.g-top'), word: r('#tyWord'), info: r('#tyInfo') || r('.ty-info') };
    }, [KB, kind, H]);
    const margin = 12;   // the word-suggestion strip and a little air
    const issues = [];
    if (m.card.bottom > m.visBottom) issues.push('card under keyboard (' + (m.card.bottom - m.visBottom) + 'px)');
    if (m.box.bottom > m.visBottom) issues.push('box under keyboard (' + (m.box.bottom - m.visBottom) + 'px)');
    if (m.card.top < m.top.bottom - 2 + m.visTop && !(m.card.left > m.top.right || m.card.right < m.top.left)) issues.push('card under the top bar (' + (m.top.bottom + m.visTop - m.card.top) + 'px)');
    if (m.card.top < m.visTop) issues.push('card scrolled off the top (' + (m.visTop - m.card.top) + 'px)');
    if (m.card.top < m.visTop + 0 && m.card.bottom < m.visTop + 20) issues.push('word fully out of sight');
    const tight = m.box.bottom > m.visBottom - margin ? ' (touching the keyboard)' : '';
    rows.push({ name, kind, issues });
    console.log((issues.length ? 'FAIL ' : 'ok   ') + name + ' ' + kind + ' kb ' + KB + ' free ' + m.visBottom + ' card ' + m.card.top + '-' + m.card.bottom + ' box ' + m.box.top + '-' + m.box.bottom + tight + (issues.length ? ' :: ' + issues.join('; ') : ''));
    await page.screenshot({ path: OUT + (DEV ? 'dev' : 'normal') + '_' + LANG + '_' + name + '.png', fullPage: false });
    await browser.close();
  }
  const bad = rows.filter((r) => r.issues.length);
  console.log(bad.length + ' of ' + rows.length + ' cases hide something');
  process.exit(bad.length ? 1 : 0);
})();
