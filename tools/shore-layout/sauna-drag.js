// Run against a local checkout: serve the repo root on port 8123, then
// run node tools/shore-layout/sauna-drag.js (see harness.js for browser options).
const assert = require('node:assert/strict');
const { launch, enter, speed } = require('./harness');

async function check(width, height, mobile) {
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
    await page.evaluate(() => PN.Game.sauna());
    await page.waitForFunction(() => PN.Games.active === 'sauna' && PN.Games.live().phase === 'play');
    const read = () => page.evaluate(() => PN.Games.ext.sauna.dbg());
    const initial = await read();
    assert.equal(initial.mode, 'in');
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
    await grab(initial.head);
    // Pull straight down on the door side of the ice hole, then let go on the icy rim.
    await move({ x: initial.out.x, y: initial.tub.y });
    await waitMode('out');
    await page.waitForFunction(() => PN.Games.ext.sauna.dbg().com.x > 0.85);
    await release();
    await waitMode('dunked');
    assert.equal((await read()).round, 1, 'the door-side release must count exactly one dunk');
    const { head, bench } = await read();
    await grab(head);
    await move(bench);
    await waitMode('in');
    await release();
    assert.equal((await read()).round, 1, 'putting her back must not increment the round');
    assert.deepEqual(errors.filter((e) => e.startsWith('pageerror:')), []);
    console.log(`${width}x${height} ${mobile ? 'touch' : 'mouse'}: sauna exit, one dunk, and return passed`);
  } finally {
    await browser.close();
  }
}

(async () => {
  await check(390, 844, true);
  await check(1280, 720, false);
})().catch((e) => { console.error(e); process.exitCode = 1; });
