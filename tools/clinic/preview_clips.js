// Serve the repo root on 8123, then run: node tools/clinic/preview_clips.js [id ...]
// Needs Chromium, Playwright (including its ffmpeg) and system ffmpeg.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const { enter } = require('../shore-layout/harness');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const URL = process.env.NORPPA_URL || 'http://127.0.0.1:8123/norppa/index.html?pr=0.4';
const OUT = path.resolve(__dirname, '../../norppa/art/previews');
const W = 390, H = 844;
const GOALS = { swim: 3, stack: 5, puff: 3, toss: 3, piano: 10, coffee: 2, curl: 5, type: 3, sled: 45, bj: 5 };
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(GOALS);

function playPreview(id) {
  const G = PN.Games, game = G.ext[id], hud = document.getElementById('gScore');
  let lastAction = 0, lastSlide = 0, lastY = null, playingAt = null, scoredAt = null;
  const input = (kind, x = 195, y = 450) => G.pointer(kind, x, y);
  const tap = (x, y) => input('down', x, y);
  const drag = (dx, dy) => { input('down'); input('move', 195 + dx, 450 + dy); input('up', 195 + dx, 450 + dy); };
  G.start(id);

  window.previewStep = (goal) => {
    const live = G.live();
    if (!live || live.phase === 'over') return { playingAt, scoredAt, failed: !scoredAt };
    if (live.phase !== 'play') return { playingAt, scoredAt };
    const now = Date.now(), snap = live.snap, score = id === 'puff' ? game.peek().flags : id === 'swim' ? +hud.textContent : live.score;
    if (!playingAt) playingAt = now;
    if (score >= goal && !scoredAt) scoredAt = now;

    switch (id) {
      case 'swim': {
        const gap = snap.o.find(([x]) => x > snap.s - 0.12 && x < snap.s + 0.55);
        const target = gap ? (gap[1] + gap[2]) / 2 : 0.51;
        // A flap gains height before falling again. Aim slightly below the centre of the gap.
        if (!snap.d && snap.y < target - 0.06 && (lastY === null || snap.y <= lastY) && now - lastAction > 180) {
          tap();
          lastAction = now;
        }
        lastY = snap.y;
        break;
      }
      case 'stack': {
        const offset = game.peek();
        if (offset != null && Math.abs(offset) < 0.15) tap();
        break;
      }
      case 'puff': {
        const p = game.peek();
        if (now - lastAction < 350) break;
        if (p.mode === 'ready') game.tap(40);
        else if (p.flags < goal) {
          const safe = p.num.findIndex((_, i) => !p.open[i] && !p.mines[i]);
          const fish = p.mines.findIndex((mine, i) => mine && !p.mark[i]);
          if (p.flags === 0 && safe >= 0 && now - playingAt < 1300) game.tap(safe);
          else if (fish >= 0) game.hold(fish);
        }
        lastAction = now;
        break;
      }
      case 'toss':
        if (snap.m === 0 && now - lastAction > 600) {
          // Lean against the wind. The ball keeps its forward reach at every angle.
          const yaw = Math.atan(-snap.w * 0.089);
          const angle = yaw + Math.sign(yaw) * 0.07;
          drag(Math.sin(angle) * 160, -Math.cos(angle) * 160);
          lastAction = now;
        }
        break;
      case 'piano': {
        const p = game.peek();
        const offset = snap.t[p.next ? 1 : 0][1];
        if (p.mode === 'ready' || (p.mode === 'play' && offset <= 0.15 && now - lastAction > 110)) {
          game.tap(p.lane);
          lastAction = now;
        }
        break;
      }
      case 'coffee': {
        const p = game.peek();
        if (p.mode === 'read' && now - lastAction > 650) {
          tap(p.slip.x, p.slip.y);
          lastAction = now;
        } else if (p.mode === 'choose') {
          const wanted = p.step === 'extras' ? p.order.extras : [p.order.picks[p.step]];
          const option = p.opts.find((o) => !o.on && wanted.includes(o.id));
          if (option) tap(option.x, option.y);
        }
        break;
      }
      case 'curl':
        if (snap.m === 0 && snap.n !== lastSlide && !scoredAt) {
          const dx = snap.g[0] - snap.p[0], dz = snap.p[1] - snap.g[1];
          const speed = Math.sqrt(2 * 2.4 * Math.hypot(dx, dz)) + 0.05;
          drag(-Math.atan2(dx, dz) * innerWidth, (speed - 3) / 7 * 0.3 * innerHeight);
          lastSlide = snap.n;
        }
        break;
      case 'type': {
        const p = game.peek();
        if (p.mode === 'ready') game.begin();
        if (p.mode === 'type' && now - lastAction > 105) {
          game.type(p.word[p.typed]);
          lastAction = now;
        }
        break;
      }
      case 'sled': {
        const upcoming = snap.it.filter(([kind, , z]) => kind < 2 && z > -12 && z < 0.5);
        const lanes = [-0.85, -0.45, 0, 0.45, 0.85];
        const danger = (lane) => upcoming.reduce((n, [, x, z]) => n + (Math.abs(lane - x) < 0.40 ? 13 + z : 0), 0);
        const lane = lanes.reduce((a, b) => danger(b) + Math.abs(b - snap.x) < danger(a) + Math.abs(a - snap.x) ? b : a);
        tap((1 + lane / 1.15) * innerWidth / 2);
        break;
      }
      case 'bj':
        if (!lastAction) {
          // A repeatable featured hand: the player draws an ace and a king.
          window.previewDeck = [0, 12, 8, 9];
          try { document.querySelector('[data-bj="bet"]').click(); }
          finally { window.previewDeck = null; }
          lastAction = now;
        }
        break;
    }
    return { playingAt, scoredAt, score };
  };
}

async function record(browser, id) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'norppa-clip-'));
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true,
    serviceWorkers: 'block', recordVideo: { dir, size: { width: W, height: H } } });
  try {
    const t0 = Date.now();
    const page = await ctx.newPage();
    await page.addInitScript((game) => {
      const now = Date.now(), owned = { lantern: true, sauna: true, ['game_' + game]: true };
      localStorage.setItem('pikkunorppa.tut.' + game, '1');
      localStorage.setItem('pikkunorppa.save.v1', JSON.stringify({ name: 'Pip', dev: true, createdAt: now - 20 * 864e5, lastSeen: now, stage: 1, ageMs: 3 * 864e5, xp: 300, maxLevel: 16, lookChosen: 1, statsSeen: 1,
        stats: { food: 95, joy: 90, energy: 100, clean: 95 }, coins: 5000, tut: 9, owned, settings: { sound: false, music: false, instrument: 'original', sky: 'day', haptics: false, lang: 'en' } }));
      const random = Math.random;
      Math.random = () => {
        const deck = window.previewDeck;
        if (!deck?.length) return random();
        const choices = 48 + deck.length;
        return (deck.shift() + 0.15) / choices;
      };
    }, id);
    await page.goto(URL);
    await page.waitForSelector('#titleGo:not([hidden])', { timeout: 30000 });
    await enter(page);
    await page.addStyleTag({ content: '#toasts, #floats, #modal { display: none !important; }' });
    await page.evaluate(playPreview, id);
    let result;
    const deadline = Date.now() + 25000;
    while (Date.now() < deadline) {
      result = await page.evaluate((goal) => window.previewStep(goal), GOALS[id]);
      if (result.failed || result.scoredAt && Date.now() >= result.scoredAt + 1000) break;
      await page.waitForTimeout(35);
    }
    if (!result.scoredAt) throw new Error('Did not reach the preview goal: ' + JSON.stringify(result));
    const video = await page.video().path();
    await ctx.close();
    const from = (result.playingAt - t0) / 1000;
    const length = Math.max(3, (result.scoredAt - result.playingAt) / 1000 + 0.85);
    const out = path.join(OUT, id + '.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-i', video, '-t', String(length), '-vf', 'scale=240:-2,fps=24', '-c:v', 'libx264', '-profile:v', 'baseline', '-pix_fmt', 'yuv420p', '-crf', '30', '-an', '-movflags', '+faststart', out]);
    console.log(id, 'goal', GOALS[id], 'duration', length.toFixed(1) + 's');
  } finally {
    await ctx.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    for (const id of ids) {
      try {
        if (!(id in GOALS)) throw new Error('Unknown preview game');
        await record(browser, id);
      } catch (e) {
        console.error(id + ': ' + e.message);
        process.exitCode = 1;
      }
    }
  } finally {
    await browser.close();
  }
})();
