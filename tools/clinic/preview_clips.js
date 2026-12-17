// Records the short preview clips shown when a locked game is tapped (developer mode try-before-you-buy).
// Serve the repo root on 8123 first, then: node tools/clinic/preview_clips.js [id ...]   (ffmpeg needed; writes norppa/art/previews/<id>.mp4)
// Seal Canoe and Zamboni Run play until their first points (up to WAIT seconds) and the clip ends just after them.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const { enter } = require('../shore-layout/harness');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const URL = process.env.NORPPA_URL || 'http://127.0.0.1:8123/norppa/index.html?pr=0.4';
const OUT = path.resolve(__dirname, '../../norppa/art/previews');
const W = 390, H = 844, LEN = +(process.env.LEN || 5), LEAD = 2.8;   // seconds of clip, and seconds of 3-2-1 to skip
const ALL = ['swim', 'stack', 'puff', 'toss', 'piano', 'coffee', 'curl', 'type', 'sled', 'bj', 'canoe', 'zamboni'];
const PN_DEV = ['zamboni'];
const LEADS = { zamboni: 1 }, LENS = { canoe: 6, zamboni: 7 };   // games without the 3-2-1, and ones that need longer to score
const WAIT = { canoe: 25, zamboni: 25 };   // slow scorers: play up to this many seconds and cut the clip so it ends just after the first points
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ALL;

/* A bot plays each clip, so the seal in it really scores (or, for the games without a score, does the right things). Each bot runs until `until`. */
const SCORED = ['swim', 'stack', 'toss', 'curl', 'piano', 'sled', 'type', 'coffee', 'puff', 'canoe', 'zamboni'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const inPage = (page, fn, arg, until) => page.evaluate(({ src, arg, until }) => new Promise((done) => {   // run a bot inside the page, once per frame
  const step = eval(src)(arg);
  const tick = () => { if (Date.now() >= until) return done(); try { step(); } catch (e) { window.__err = String(e); } requestAnimationFrame(tick); };
  tick();
}), { src: '(' + fn.toString() + ')', arg, until });
const BOTS = {
  zamboni: (page, until) => inPage(page, () => { const b = window.__zb || (window.__zb = { path: null, i: 0, next: 0 }); return () => {   // drive a perfect route over each rink, a square at a time
    const g = PN.Games.ext.zamboni, p = g.peek();
    if (p.mode !== 'drive' || !p.rows) { b.path = null; return; }
    if (!b.path) { const s = PN.Zamboni.solve(PN.Zamboni.parse(p.rows), null); b.path = s.ok ? s.path : null; b.i = 1; }
    const now = performance.now(); if (!b.path || now < b.next || b.i >= b.path.length) return; b.next = now + 230;
    if (p.at === b.path[b.i - 1]) g.drive(b.path[b.i++]);
  }; }, null, until),
  canoe: (page, until) => inPage(page, () => { let next = 0; return () => {   // steer along the safe line, or over a fish just ahead of it
    const g = PN.Games.ext.canoe, s = g.peek(); if (!s || s.over) return;
    const now = performance.now(); if (now < next) return; next = now + 520;
    const v = Math.hypot(s.vx, s.vy), ahead = s.y + 5 + v * 0.6;
    let tx = s.river.safe(ahead), ty = ahead;
    for (let i = Math.floor(s.y / s.river.SEG); i <= Math.floor((s.y + 22) / s.river.SEG) + 1; i++) {
      const f = s.river.seg(i).fish.find((q) => !q.got && q.y > s.y + 4 && q.y < s.y + 22 && Math.abs(q.x - s.river.safe(q.y)) < 1.2);
      if (f) { tx = f.x; ty = f.y; break; }
    }
    const want = Math.atan2(tx - s.x, ty - s.y), err = Math.atan2(Math.sin(want - s.h), Math.cos(want - s.h)) - s.w * 0.35;
    if (err > 0.1) g.key('a'); else if (err < -0.1) g.key('d'); else { g.key('a'); g.key('d'); }
  }; }, null, until),
  swim: (page, until) => inPage(page, () => { let last = 0, py = null, pt = 0; return () => {   // fly through the middle of the next gap
    const s = PN.Games.live().snap; if (!s || s.d) return;
    const o = s.o.find((q) => q[0] > s.s - 0.06);
    const want = o ? (o[1] + o[2]) / 2 - 0.03 : 0.5, now = performance.now();
    if (s.y < want && now - last > 230) { PN.Games.ext.swim.pointer('down'); last = now; }
  }; }, null, until),
  stack: (page, until) => inPage(page, () => () => { const p = PN.Games.ext.stack.peek(); if (p != null && Math.abs(p) < 0.07) PN.Games.ext.stack.pointer('down'); }, null, until),
  piano: (page, until) => inPage(page, () => () => {   // the next tile's key, as soon as it is in reach
    const g = PN.Games.ext.piano, p = g.peek(), s = PN.Games.live().snap;
    if (!p || p.lane < 0 || !s) return;
    const t = s.t[p.next > 0 ? 1 : 0];
    if (p.mode === 'ready' || (p.mode === 'play' && t && t[1] <= 0.7)) g.key(String(p.lane + 1));
  }, null, until),
  sled: (page, until) => inPage(page, () => () => {   // steer to the clear lane with the most fish
    const g = PN.Games.ext.sled, s = PN.Games.live().snap; if (!s || s.d) return;
    let best = 0, bestScore = -1e9;
    for (let c = -0.9; c <= 0.9; c += 0.1) {
      let sc = -Math.abs(c - s.x) * 2;
      s.it.forEach((q) => { const dz = -q[2]; if (dz < -1.5 || dz > 12) return; const d = Math.abs(q[1] - c), w = 1 - dz / 12;
        if (q[0] === 0 || q[0] === 1) { if (d < 0.34) sc -= 60 * w; } else if (q[0] === 2) { if (d < 0.2) sc += 8 * w; } });
      if (sc > bestScore) { bestScore = sc; best = c; }
    }
    g.pointer('move', (best / 1.15 + 1) / 2 * window.innerWidth);
  }, null, until),
  async toss(page, until) {
    while (Date.now() < until) {
      const info = await page.evaluate(() => { const s = PN.Games.live().snap; return s && s.m === 0 ? { w: s.w, k: s.k } : null; });
      if (!info) { await sleep(150); continue; }
      const GRAV = 12, ELEV = 50 * Math.PI / 180, SY = 0.8, SZ = 3.2, ZB = 0.4, RANGE = 5.253, RIM_Y = 0.62, WINDK = 0.855;   // the game's own numbers
      const v = Math.sqrt(GRAV * RANGE / Math.sin(2 * ELEV)), ch = Math.cos(ELEV) * v, h = 1 / 180;
      let bestYaw = 0, bestD = Infinity;
      for (let yaw = -1.25; yaw <= 1.25; yaw += 0.004) {
        let x = 0, y = SY, z = SZ + ZB, vx = Math.tan(yaw) * ch, vy = Math.sin(ELEV) * v, prev = SY;
        for (let i = 0; i < 1500; i++) {
          vx += info.w * WINDK * h; vy -= GRAV * h; x += vx * h; y += vy * h; z -= ch * h;
          if (prev >= RIM_Y && y < RIM_Y) { const d = Math.hypot(x - info.k[0], z - info.k[1]); if (d < bestD) { bestD = d; bestYaw = yaw; } break; }
          prev = y;
        }
      }
      const ang = Math.abs(bestYaw) < 0.02 ? 0 : bestYaw + Math.sign(bestYaw) * 0.07, L = 230;
      const x0 = W / 2 - Math.sin(ang) * L / 2, y0 = H * 0.78;
      await page.mouse.move(x0, y0); await page.mouse.down();
      await page.mouse.move(x0 + Math.sin(ang) * L, y0 - Math.cos(ang) * L, { steps: 8 }); await page.mouse.up();
      await sleep(1500);
    }
  },
  async curl(page, until) {
    while (Date.now() < until) {
      const s = await page.evaluate(() => { const q = PN.Games.live().snap; return q && q.m === 0 ? q : null; });
      if (!s) { await sleep(150); continue; }
      const dx = s.g[0] - s.p[0], dz = s.p[1] - s.g[1], d = Math.hypot(dx, dz), v = Math.sqrt(2 * 2.4 * d), pw = Math.min(1, Math.max(0.1, (v - 3) / 7));
      const yaw = Math.atan2(dx, dz) * 2;   // the aim is half the drag's angle (spread 0.5)
      const x0 = W / 2, y0 = H * 0.3;
      await page.mouse.move(x0, y0); await page.mouse.down();
      await page.mouse.move(x0 - yaw / 2 * 0.5 * W * 2 * 0.5, y0 + pw * 0.3 * H, { steps: 8 }); await page.mouse.up();
      await sleep(2200);
    }
  },
  async puff(page, until) {
    let first = true;
    while (Date.now() < until) {
      const pick = await page.evaluate((first) => {
        const p = PN.Games.ext.puff.peek(), cells = [...document.querySelectorAll('.pf-c')];
        let i;
        if (first || !p.mines) i = Math.floor(cells.length / 2) - 1;
        else { const ok = cells.map((c, n) => n).filter((n) => !p.mines[n] && !p.open[n] && !p.mark[n]); i = ok.length ? ok[Math.floor(Math.random() * ok.length)] : -1; }
        if (i < 0) return null; const r = cells[i].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }, first);
      first = false;
      if (pick) await page.mouse.click(pick.x, pick.y);
      await sleep(450);
    }
  },
  async type(page, until) {
    while (Date.now() < until) {
      const w = await page.evaluate(() => { const p = PN.Games.ext.type.peek(); if (p.mode === 'ready') return 'tap'; if (p.mode !== 'type') return null; const i = document.getElementById('tyIn'); if (i && document.activeElement !== i) i.focus(); return { word: p.word, typed: p.typed }; });
      if (w === 'tap') await page.mouse.click(W / 2, H * 0.5);
      else if (w) await page.keyboard.type(w.word[w.typed] === ' ' ? w.word[w.typed + 1] || ' ' : w.word[w.typed]);
      await sleep(w ? 220 : 100);
    }
  },
  async coffee(page, until) {
    while (Date.now() < until) {
      const p = await page.evaluate(() => { const c = PN.Games.ext.coffee.peek(); return { mode: c.mode, step: c.step, slip: c.slip, opts: c.opts, order: c.order }; });
      if (p.mode === 'read' && p.slip) await page.mouse.click(p.slip.x, p.slip.y);
      else if (p.mode === 'choose' && p.step) {
        const want = p.step === 'extras' ? p.order.extras.find((id) => p.opts.some((o) => o.id === id && !o.on)) : p.order.picks[p.step];
        const o = p.opts.find((q) => q.id === want);
        if (o) await page.mouse.click(o.x, o.y);
      } else if (p.mode === 'name') {
        await page.fill('#coffeeNameIn', p.order.name); await page.click('#coffeeNameOk');
      }
      await sleep(250);
    }
  },
  async bj(page, until) {
    while (Date.now() < until) {
      const p = await page.evaluate(() => PN.Games.ext.bj.peek());
      const click = async (a) => { const r = await page.evaluate((a) => { const b = document.querySelector('[data-bj="' + a + '"]'); if (!b || b.disabled) return null; const q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }, a); if (r) await page.mouse.click(r.x, r.y); };
      if (p.mode === 'bet') await click('bet'); else if (p.mode === 'play') await click(p.you < 15 ? 'hit' : 'stand');
      await sleep(700);
    }
  },
};
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const id of ids) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-'));
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true, serviceWorkers: 'block', recordVideo: { dir, size: { width: W, height: H } } });
    const t0 = Date.now();
    const page = await ctx.newPage();
    await page.addInitScript(({ games, dev }) => {
      const now = Date.now(), owned = { lantern: true, sauna: true };
      games.forEach((g) => { owned['game_' + g] = true; localStorage.setItem('pikkunorppa.tut.' + g, '1'); });
      localStorage.setItem('pikkunorppa.save.v1', JSON.stringify({ name: 'Pip', createdAt: now - 20 * 864e5, lastSeen: now, dev, stage: 1, ageMs: 3 * 864e5, xp: 300, maxLevel: 16, lookChosen: 1, pupMet: null,
        stats: { food: 95, joy: 90, energy: 100, clean: 95 }, coins: 5000, tut: 9, owned, settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: 'en' } }));
    }, { games: ALL, dev: !!(PN_DEV.includes(id)) });   // dev-only games need developer mode on
    await page.goto(URL);
    await page.waitForSelector('#titleGo:not([hidden])', { timeout: 30000 });
    await enter(page); await page.waitForTimeout(1000);
    await page.addStyleTag({ content: '#toasts, #floats, #modal { display: none !important; }' });
    await page.evaluate((id) => PN.Games.start(id), id);
    await page.evaluate(() => { window.__best = 0; window.__first = 0; setInterval(() => { const l = PN.Games.live(); if (l && l.score > window.__best) { window.__best = l.score; if (!window.__first) window.__first = Date.now(); } }, 100); });
    const start = (Date.now() - t0) / 1000;
    const lead = LEADS[id] != null ? LEADS[id] : LEAD, len = LENS[id] || LEN;
    const goAt = Date.now();
    let until = goAt + (lead + len + 0.5) * 1000, got = 0, cut = start + lead;
    if (WAIT[id]) {   // keep playing in short bursts until the first points, then two more seconds
      const last = goAt + (lead + WAIT[id]) * 1000;
      for (;;) {
        const first = await page.evaluate(() => window.__first);
        if (first) { until = Math.max(first + 2000, goAt + (lead + len) * 1000); try { await BOTS[id](page, until); } catch (e) {} cut = start + (until - goAt) / 1000 - len; break; }
        if (Date.now() > last) break;
        try { await BOTS[id](page, Date.now() + 1000); } catch (e) { console.log(id, 'bot error', e.message); }
      }
    } else {
      try { await BOTS[id](page, until); } catch (e) { console.log(id, 'bot error', e.message); }
    }
    got = await page.evaluate(() => window.__best);
    console.log(id, 'score at the end:', got, await page.evaluate(() => window.__err || ''));
    if (SCORED.includes(id) && !(got >= 1)) console.log('  WARNING: ' + id + ' scored nothing in its clip');
    const vid = await page.video().path();
    await ctx.close();
    const out = path.join(OUT, id + '.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(cut), '-i', vid, '-t', String(len), '-vf', 'scale=240:-2,fps=24', '-c:v', 'libx264', '-profile:v', 'baseline', '-pix_fmt', 'yuv420p', '-crf', '30', '-an', '-movflags', '+faststart', out]);
    console.log(id, Math.round(fs.statSync(out).size / 1024) + ' KB');
    fs.rmSync(dir, { recursive: true, force: true });
  }
  await browser.close();
})();
