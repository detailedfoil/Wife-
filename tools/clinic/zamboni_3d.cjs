// Serve the project on 8123, then use the same CHROME and PLAYWRIGHT as zamboni_shots.js.
const { launch, enter, speed, snap } = require('../shore-layout/harness');
const assert = require('node:assert/strict');

(async () => {
  const { browser, page, errors } = await launch({
    width: 390, height: 844, query: '?pr=1', save: { dev: true, lookChosen: 1, stage: 2, xp: 5000, maxLevel: 16 },
    init: () => {
      const d = new Date();
      localStorage.setItem('pikkunorppa.fbask', d.getFullYear() + '-' + (d.getMonth()+1) + '-' + d.getDate());
    }
  });
  try {
    await enter(page);
    if (process.env.OUT) require('node:fs').mkdirSync(process.env.OUT,{recursive:true});
    await speed(page, 10);
    const peek = () => page.evaluate(() => PN.Games.ext.zamboni.peek());
    const at = i => page.evaluate(i => PN.Games.ext.zamboni.screenOf(i), i);
    const ready = () => page.waitForFunction(() => PN.Games.live()?.phase === 'play');
    const state = mode => page.waitForFunction(mode => PN.Games.ext.zamboni.peek().mode === mode, mode);
    const move = async i => { const p = await at(i); await page.touchscreen.tap(p.x, p.y); };
    const path = () => page.evaluate(() => {
      const z = PN.Zamboni;
      return z.solve(z.parse(PN.Games.ext.zamboni.peek().rows),null).path;
    });
    const shot = async name => {
      if (process.env.OUT) await snap(page, process.env.OUT + '/' + name + '.png', {wait: 300, every: 10});
    };
    await page.evaluate(() => {
      PN.UI.closeSheet(); PN.Games.tutorial.mark('zamboni'); PN.Game.startGame('zamboni');
      window.startPhase = PN.Games.live().phase;
      // Skip by tapping the ice. The tap must not drive or cost fuel.
      document.querySelector('.zb canvas').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
    });
    await ready();
    const start = await peek();
    assert.equal(await page.evaluate(() => window.startPhase),'count');
    assert.equal(start.route.length,1);
    const route = await path();
    await move(route[1]);
    assert.equal((await peek()).fuel,start.fuel-1);
    const p = await at(route[1]);
    await page.mouse.move(p.x,p.y); await page.mouse.down();
    for (const i of route.slice(2,6)) {
      const q = await at(i); await page.mouse.move(q.x,q.y);
    }
    await page.mouse.up();
    assert.deepEqual((await peek()).route,route.slice(0,6));
    const fit = async (width,height) => {
      await page.setViewportSize({width,height});
      await page.waitForFunction(w => PN.Games.ext.zamboni.peek().lay.w===w,width);
      const diff = await page.evaluate(() => {
        const game=PN.Games.ext.zamboni, p=game.peek(), l=p.lay, cam=game.view().camera;
        cam.updateMatrixWorld(true);
        const gaps=[];
        for(let j=0;j<l.cols*l.nrows;j++) {
          const x=j%p.rows[0].length+.5,z=Math.floor(j/p.rows[0].length)+.5;
          const pt=new THREE.Vector3(l.side?z:x,0,l.side?x:z).project(cam), hit=game.screenOf(j);
          gaps.push(Math.abs((pt.x+1)*l.w/2-hit.x), Math.abs((1-pt.y)*l.h/2-hit.y));
        }
        for(const el of document.querySelectorAll('.zb-bar,.g-top .g-pill,#gQuit')) {
          const b=el.getBoundingClientRect();
          if(b.left<-.1 || b.right>l.w+.1 || el.scrollWidth>el.clientWidth+1) throw Error('HUD overflow: '+el.className);
        }
        return Math.max(...gaps);
      });
      assert.ok(diff<.1, 'Projection drifted by '+diff+'px');
    };
    await fit(844,390);
    await move(route[6]); assert.equal((await peek()).at,route[6]);
    const a=await at(route[6]), b=await at(route[7]);
    await page.keyboard.press(a.x===b.x?(a.y<b.y?'ArrowDown':'ArrowUp'):(a.x<b.x?'ArrowRight':'ArrowLeft'));
    assert.equal((await peek()).at,route[7]);
    await shot('landscape');
    await page.locator('.zb-retry').click(); assert.equal((await peek()).cans,2); await state('drive');
    assert.deepEqual((await peek()).rows,start.rows);
    console.log('PASS: skip, touch, drag, rotation, keyboard and retry');
    await fit(390,844);
    for(let n=1;n<=12;n++){
      const old=await peek();
      await page.evaluate(steps=>steps.slice(1).forEach(j=>PN.Games.ext.zamboni.drive(j)),await path());
      assert.equal((await peek()).score,old.score+1+old.fuel-old.rough);
      await state('drive');
      assert.equal((await peek()).tier,n+1);
    }
    const large=await peek();
    assert.equal(large.fuel,large.rough);
    await page.evaluate(steps=>steps.slice(1,28).forEach(j=>PN.Games.ext.zamboni.drive(j)),await path());
    await page.waitForTimeout(700);
    await shot('rink13');
    for(const [w,h] of [[320,568],[360,740],[768,1024],[1366,768],[667,320],[390,844]]) await fit(w,h);
    console.log('PASS: first 13 rinks, score and projection at phone, tablet and desktop sizes');
    const empty=async()=>page.evaluate(()=>{
      const e=PN.Games.ext.zamboni,p=e.peek(),j=PN.Zamboni.next(PN.Zamboni.parse(p.rows),p.at)[0];
      for(let k=0;k<p.fuel;k++) e.drive(k%2?p.at:j);
    });
    await empty(); await state('drive'); assert.equal((await peek()).cans,1);
    assert.deepEqual((await peek()).rows,large.rows);
    await empty(); await state('replay');
    await page.waitForFunction(()=>PN.Games.ext.zamboni.peek().route.length>12);
    assert.equal((await peek()).score,large.score);
    await shot('replay');
    await page.mouse.click(8,188);
    await state('idle');
    assert.ok(await page.evaluate(()=>!document.querySelector('.zb-on,.zb-gauge') && !PN.World.override));
    assert.deepEqual(errors.filter(e=>!/Failed to load resource|supabase|TUNNEL/i.test(e)),[]);
    console.log('PASS: last-can solution, skip and shared scene/HUD cleanup');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
