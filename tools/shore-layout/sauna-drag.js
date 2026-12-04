// Run against a local checkout: serve the repo root on port 8123, then
// run node tools/shore-layout/sauna-drag.js (see harness.js for browser options).
const assert = require('node:assert/strict');
const { launch, enter, speed } = require('./harness');

async function check(width, height, mobile, lefty) {
  const { browser, context, page, errors } = await launch({
    width, height, mobile,
    save: { dev: false, statsSeen: 1, lookChosen: true, stats: { food: 90, joy: 80, energy: 95, clean: 15 } },
    init: () => {
      localStorage.setItem('pikkunorppa.tut.sauna', '1');
      const now = new Date();
      localStorage.setItem('pikkunorppa.fbask', `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`);
    },
  });
  try {
    page.setDefaultTimeout(12000);
    await speed(page);
    await enter(page);
    assert.equal(await page.evaluate(() => PN.Game.ready), true, 'the shore must be ready');
    // left-handed mode is a developer-mode setting; the class is what the games read, so set it straight on
    if (lefty) await page.evaluate(() => document.documentElement.classList.add('lefty'));
    await page.evaluate(() => PN.Game.sauna());
    await page.waitForFunction(() => PN.Games.active === 'sauna' && PN.Games.live().phase === 'play');
    const read = () => page.evaluate(() => PN.Games.ext.sauna.dbg());
    const initial = await read();
    assert.equal(initial.mode, 'in');
    const overlay = await page.evaluate(() => {
      const rect = (s) => document.querySelector(s).getBoundingClientRect().toJSON();
      return { bar: rect('.sx-bar'), score: rect('.g-top'), gold: rect('.sx-target'), width: innerWidth, height: innerHeight,
        stoneGaugeHidden: document.getElementById('saunaGauge').hidden };
    });
    assert(overlay.stoneGaugeHidden, 'the stone-splash gauge must stay hidden');
    if (lefty) assert(overlay.bar.right <= width && overlay.bar.left > width * 3 / 4, 'left-handed: the pull-out timing bar belongs on the right');
    else assert(overlay.bar.left >= 0 && overlay.bar.right < width / 4, 'the pull-out timing bar belongs on the left');
    assert(overlay.bar.top >= overlay.score.bottom && overlay.bar.bottom <= height - 65, 'the bar must clear the HUD and hints');
    assert(overlay.gold.height > 0 && overlay.gold.top > overlay.bar.top && overlay.gold.bottom < overlay.bar.bottom, 'the gold target must remain visible');
    if (lefty) assert(initial.scene.left > 0 && initial.scene.right < overlay.gold.left, 'the gauge must not cover the cabin or ice hole');
    else assert(initial.scene.left > overlay.gold.right && initial.scene.right < width, 'the gauge must not cover the cabin or ice hole');
    assert(initial.scene.top >= 0 && initial.scene.bottom < height - 70, 'the scene must stay visible and the ice reachable');
    assert(initial.door.y < initial.tub.y, 'the downward path from the door must be preserved');
    const cdp = mobile && await context.newCDPSession(page);
    const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: p ? [{ x: p.x, y: p.y }] : [],
    });
    const grab = async (p) => {
      if (mobile) return touch('touchStart', p);
      await page.mouse.move(p.x, p.y);
      await page.mouse.down();
    };
    const move = (p) => mobile ? touch('touchMove', p) : page.mouse.move(p.x, p.y);
    const release = () => mobile ? touch('touchEnd') : page.mouse.up();
    const waitMode = (mode) => page.waitForFunction((mode) => PN.Games.ext.sauna.dbg().mode === mode, mode, { timeout: 5000 });
    const readTarget = () => page.waitForFunction(() => {
      const s = PN.Games.ext.sauna.dbg();
      return s.mode === 'in' && s.bar >= s.target - s.tol * 0.8;
    }, { }, { timeout: 20000 });
    await grab(initial.head);
    await readTarget();
    // Pull straight down on the door side of the ice hole, then let go on the icy rim.
    await move({ x: initial.out.x, y: initial.tub.y });
    await waitMode('out');
    const judged = await read();
    assert.equal(judged.score, 1, 'pulling near the gold mark must score the round');
    assert.equal((await read()).bar, judged.bar, 'the heat gauge must freeze outside');
    await page.waitForFunction(() => PN.Games.ext.sauna.dbg().com.x > 0.85);
    await release();
    await waitMode('dunked');
    assert.equal((await read()).round, 1, 'the door-side release must count exactly one dunk');
    assert.match(await page.locator('#gHint').innerText(), /back up/i, 'the dunk must show the return hint');
    const { head, bench } = await read();
    await grab(head);
    await move(bench);
    await waitMode('in');
    await release();
    assert.equal((await read()).round, 1, 'putting her back must not increment the round');
    assert.deepEqual(errors.filter((e) => e.startsWith('pageerror:')), []);
    console.log(`${width}x${height} ${mobile ? 'touch' : 'mouse'}${lefty ? ' left-handed' : ''}: sauna exit, one dunk, and return passed`);
  } finally {
    await browser.close();
  }
}

(async () => {
  await check(320, 568, true);
  await check(390, 844, true);
  await check(1280, 720, false);
  await check(390, 844, true, true);
  await check(1280, 720, false, true);
})().catch((e) => { console.error(e); process.exitCode = 1; });
