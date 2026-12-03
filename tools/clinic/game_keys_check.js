// Play menu and game-input regression. Serve the repo root on 8123 and run:
// NORPPA_URL=http://127.0.0.1:8123/ PLAYWRIGHT=playwright CHROME=/path/to/chrome node tools/clinic/game_keys_check.js
const assert = require('node:assert/strict');
const { launch, enter, speed } = require('../shore-layout/harness');

(async () => {
  const { browser, page, errors } = await launch({
    width: 1000, height: 720, mobile: false,
    save: {
      lookChosen: 1, statsSeen: 1, pupPointsSeen: 1,
      settings: { sound: false, music: false, sky: 'day', haptics: false, lang: 'en', stats: false },
      gift: { last: new Date().toLocaleDateString('en-CA') },
    },
    init: () => {
      const today = new Date();
      localStorage.setItem('pikkunorppa.fbask', [today.getFullYear(), today.getMonth() + 1, today.getDate()].join('-'));
      const request = window.fetch.bind(window);
      window.fetch = (input, options) => {
        const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, location.href);
        return url.origin === location.origin ? request(input, options) : Promise.reject(new Error('Offline test'));
      };
      navigator.sendBeacon = () => false;
    },
  });
  try {
    await enter(page);
    await speed(page, 40);
    // The normal render and input hooks stay in place, but advance the game in
    // fixed steps so a slow WebGL runner doesn't make physics assertions flaky.
    await page.evaluate(() => { window.testGameTick = PN.Games.update; PN.Games.update = () => {}; });
    const tick = (frames) => page.evaluate((n) => { while (n--) testGameTick(1 / 60); }, frames);
    const snap = () => page.evaluate(() => PN.Games.live()?.snap);
    const tutorial = page.locator('.g-tut:not([hidden])');
    async function play(id) {
      await page.locator('#dock [data-act="play"]').click();
      await page.locator('[data-do="game"][data-id="' + id + '"]').click();
      await tick(137);
      await tutorial.waitFor({ state: 'visible' });
      assert.equal(await page.evaluate(() => PN.Games.active), id);
    }

    await play('ball');
    await page.keyboard.press('x');
    assert(await tutorial.isVisible(), 'unrelated key does not dismiss the Nose Ball tutorial');
    let start = (await snap()).x;
    await page.keyboard.down('ArrowLeft');
    await page.keyboard.down('a');
    await tick(10);
    let left = (await snap()).x;
    assert(left < start, 'arrow key and A steer left');
    await page.keyboard.up('ArrowLeft');
    await tick(8);
    assert((await snap()).x < left - 0.08, 'releasing one binding leaves the other held');
    await page.keyboard.up('a');
    await page.keyboard.down('D');
    left = (await snap()).x;
    await tick(15);
    assert((await snap()).x > left + 0.08, 'uppercase D steers right');
    await page.keyboard.up('D');
    await page.locator('#gQuit').click();

    // The first Play came from the actual menu and used the real game HUD.
    // The second is also opened from the menu, so Space must work after focus changes.
    await play('swim');
    assert.match(await tutorial.innerText(), /Space/);
    await page.keyboard.press('x');
    assert(await tutorial.isVisible(), 'unrelated key does not dismiss the Swimmy Seal tutorial');
    await page.keyboard.press('Space');
    assert(!(await tutorial.isVisible()), 'Space accepts the tutorial');
    await tick(66);
    const before = (await snap()).y;
    await page.keyboard.press('Space');
    await tick(11);
    assert((await snap()).y > before, 'Space produces an upward stroke while falling');
    await tick(150);
    await tutorial.waitFor({ state: 'visible' });
    assert.match(await tutorial.innerText(), /next go/);
    await page.keyboard.press('Space');
    assert.equal(await page.locator('#gTime').innerText(), '2/3', 'Space starts the next go');

    // The Play sheet remains mounted for its closing animation and can cover
    // the middle of the canvas when fixed-step physics runs faster than wall time.
    await page.locator('#sheet').waitFor({ state: 'hidden' });
    await tick(66);
    const beforeTap = await snap();
    assert.equal(beforeTap.d, 0, 'retry is still active before the pointer tap');
    assert.equal(await page.evaluate(() => document.elementFromPoint(100, 360)?.id), 'gl');
    await page.mouse.click(100, 360);
    await tick(11);
    const afterTap = await snap();
    assert(afterTap.y > beforeTap.y, 'pointer tap still swims up: ' + beforeTap.y + ' -> ' + afterTap.y);
    assert.deepEqual(errors.filter((e) => e.startsWith('pageerror:')), []);
    console.log('OK: Nose Ball movement and overlapping bindings, Swimmy Seal Space stroke/retry, pointer tap, and tutorial gates.');
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
