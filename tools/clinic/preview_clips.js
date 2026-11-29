// Records the short preview clips shown when a locked game is tapped (developer mode try-before-you-buy).
// Serve the repo root on 8123 first, then: node tools/clinic/preview_clips.js [id ...]   (ffmpeg needed; writes norppa/art/previews/<id>.mp4)
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const { enter } = require('../shore-layout/harness');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const URL = process.env.NORPPA_URL || 'http://127.0.0.1:8123/norppa/index.html?pr=0.4';
const OUT = path.resolve(__dirname, '../../norppa/art/previews');
const W = 390, H = 844, LEN = 5, LEAD = 2.8;   // seconds of clip, and seconds of 3-2-1 to skip
const QUIET = ['piano', 'coffee', 'sled'];
const ALL = ['swim', 'stack', 'puff', 'toss', 'piano', 'coffee', 'curl', 'type', 'sled', 'bj'];
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const id of ids) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-'));
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true, serviceWorkers: 'block', recordVideo: { dir, size: { width: W, height: H } } });
    const t0 = Date.now();
    const page = await ctx.newPage();
    await page.addInitScript((games) => {
      const now = Date.now(), owned = { lantern: true, sauna: true };
      games.forEach((g) => { owned['game_' + g] = true; localStorage.setItem('pikkunorppa.tut.' + g, '1'); });
      localStorage.setItem('pikkunorppa.save.v1', JSON.stringify({ name: 'Pip', createdAt: now - 20 * 864e5, lastSeen: now, stage: 1, ageMs: 3 * 864e5, xp: 300, maxLevel: 16, lookChosen: 1, pupMet: null,
        stats: { food: 95, joy: 90, energy: 100, clean: 95 }, coins: 5000, tut: 9, owned, settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: 'en' } }));
    }, ALL);
    await page.goto(URL);
    await page.waitForSelector('#titleGo:not([hidden])', { timeout: 30000 });
    await enter(page); await page.waitForTimeout(1000);
    await page.addStyleTag({ content: '#toasts, #floats, #modal { display: none !important; }' });
    await page.evaluate((id) => PN.Games.start(id), id);
    const start = (Date.now() - t0) / 1000;
    const end = Date.now() + (LEAD + LEN + 0.5) * 1000;
    let i = 0;
    while (Date.now() < end) {   // someone having a go: taps and short swipes around the middle of the screen
      const x = W * (0.25 + 0.5 * Math.random()), y = H * (0.35 + 0.35 * Math.random());
      if (QUIET.includes(id)) { /* these end at the first wrong tap: let them run on their own */ }
      else if (id === 'type') { await page.keyboard.type('abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]); }
      else if (i % 3 === 2) { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + (Math.random() - 0.5) * 160, y - 60, { steps: 6 }); await page.mouse.up(); }
      else { await page.mouse.click(x, y); }
      i++; await page.waitForTimeout(id === 'type' ? 180 : 260);
    }
    const vid = await page.video().path();
    await ctx.close();
    const out = path.join(OUT, id + '.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(start + LEAD), '-i', vid, '-t', String(LEN), '-vf', 'scale=240:-2,fps=24', '-c:v', 'libx264', '-profile:v', 'baseline', '-pix_fmt', 'yuv420p', '-crf', '30', '-an', '-movflags', '+faststart', out]);
    console.log(id, Math.round(fs.statSync(out).size / 1024) + ' KB');
    fs.rmSync(dir, { recursive: true, force: true });
  }
  await browser.close();
})();
