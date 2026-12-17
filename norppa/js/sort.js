/* Pikku Norppa: Sort the Catch, a Claude game (developer mode, 17 Dec 2026).
   The catch comes in one thing at a time. Three crates stand round it (left, top, right), each with a picture of the fish that goes
   in it. Swipe each fish towards its crate. An old boot goes back in the lake: swipe it down. A golden fish can go in any crate and
   is worth three. Every fish has a short fuse (the ring round it): let it run out, or pick the wrong crate, and the streak breaks
   and two seconds come off the clock. Every right sort in a row builds the multiplier (x2 after 5, x3 after 10, x4 after 15).
   The twist: every eight sorts the crates swap places, and later a new kind of fish takes over a crate, so the hand can never run
   on autopilot. 45 seconds; the score is the points.
   The rules come first, with no drawing, so tools/clinic/sort_check.cjs can play them in node; the screen is the second half. */
(function (PN) {
  'use strict';

  /* ================= the rules ================= */
  const T = {
    time: 45,
    penalty: 2,          // seconds off the clock for a wrong crate or a fish that got away
    fuse0: 3.0,          // seconds to sort the first fish...
    fuse1: 1.25,         // ...shrinking to this
    fuseStep: 0.05,      // seconds less for every sort
    every: 8,            // sorts between crate swaps
    swapPause: 0.8,      // seconds the crates take to swap (nothing ticks meanwhile)
    gap: 0.12,           // seconds before the next fish slides in
    boot: 0.13, gold: 0.06,
    mum: { fuse: 1.6, penalty: 1 },
  };
  const KINDS = ['perch', 'salmon', 'herring', 'pike'];
  const DIRS = ['left', 'up', 'right'];
  const mult = (streak) => 1 + Math.min(3, Math.floor(streak / 5));
  const fuse = (n, mum) => Math.max(T.fuse1, T.fuse0 - n * T.fuseStep) * (mum ? T.mum.fuse : 1);

  /* One run. opts: { rnd, mum }. The screen calls sort(dir) and step(dt); events come back in run.events. */
  function run(opts) {
    opts = opts || {};
    const rnd = opts.rnd || Math.random, mum = !!opts.mum;
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const order = KINDS.slice(0, 3).sort(() => rnd() - 0.5);
    const r = {
      T, left: T.time, score: 0, streak: 0, sorted: 0, mistakes: 0, golds: 0, swaps: 0,
      crates: { left: order[0], up: order[1], right: order[2] },
      item: null, mode: 'play', pause: 0, events: [],
      mult: () => mult(r.streak),
      /* Where the item in hand belongs: a direction, 'any' (gold) or 'down' (a boot). */
      home(it) { it = it || r.item; if (!it) return null; if (it.boot) return 'down'; if (it.gold) return 'any'; return DIRS.find((d) => r.crates[d] === it.kind); },
      sort(dir) {
        if (r.mode !== 'play' || !r.item || r.pause > 0) return null;
        const it = r.item, home = r.home(it), ok = home === dir || (home === 'any' && dir !== 'down');
        r.item = null; r.pause = T.gap;
        if (!ok) { miss('wrong', dir, it); return false; }
        r.streak++; r.sorted++;
        const pts = (it.gold ? 3 : 1) * mult(r.streak - 1);
        if (it.gold) r.golds++;
        r.score += pts;
        r.events.push({ kind: 'ok', dir, pts, mult: mult(r.streak), streak: r.streak, item: it });
        if (r.sorted % T.every === 0) swap();
        return true;
      },
      step(dt) {
        if (r.mode === 'over') return;
        if (r.mode === 'swap') { r.pause -= dt; if (r.pause <= 0) { r.mode = 'play'; r.pause = 0; next(); } return; }
        r.left = Math.max(0, r.left - dt);
        if (r.left <= 0) { r.mode = 'over'; r.item = null; r.events.push({ kind: 'over' }); return; }
        if (r.pause > 0) { r.pause -= dt; if (r.pause <= 0) next(); return; }
        if (r.item) { r.item.fuse -= dt; if (r.item.fuse <= 0) { const it = r.item; r.item = null; r.pause = T.gap; miss('slow', null, it); } }
      },
    };
    function miss(why, dir, it) {
      r.mistakes++; r.streak = 0;
      r.left = Math.max(0, r.left - (mum ? T.mum.penalty : T.penalty));
      r.events.push({ kind: 'miss', why, dir, item: it, home: r.home(it) });
    }
    /* Every eight sorts: two crates trade places; the third swap, and half the swaps after it, bring in the kind that is not in a crate instead. */
    function swap() {
      r.swaps++;
      const before = Object.assign({}, r.crates);
      if (r.swaps === 3 || (r.swaps > 3 && rnd() < 0.5)) {
        const out = KINDS.find((k) => !DIRS.some((d) => r.crates[d] === k)), d = pick(DIRS);
        r.crates[d] = out;
      } else {
        const a = pick(DIRS), b = pick(DIRS.filter((d) => d !== a)), t = r.crates[a];
        r.crates[a] = r.crates[b]; r.crates[b] = t;
      }
      r.mode = 'swap'; r.pause = T.swapPause;
      r.events.push({ kind: 'swap', before, after: Object.assign({}, r.crates), n: r.swaps });
    }
    function next() {
      const n = r.sorted + r.mistakes;
      const it = { fuse: fuse(r.sorted, mum), life: 0 };
      const x = rnd();
      if (r.sorted >= 3 && x < T.boot) it.boot = true;
      else if (r.sorted >= 6 && x < T.boot + T.gold) it.gold = true;
      else it.kind = r.crates[pick(DIRS)];
      it.life = it.fuse; it.n = n;
      r.item = it;
      r.events.push({ kind: 'new', item: it });
    }
    next();
    return r;
  }
  PN.Sort = { T, KINDS, DIRS, mult, fuse, run };

  /* ================= the screen ================= */
  if (typeof document === 'undefined' || !PN.Games || !PN.Games.kit || !PN.ClaudeKit) return;
  const G = PN.Games, K = G.kit, A = PN.Audio, tr = PN.L, CK = PN.ClaudeKit;
  let view = null, bd = null, fx = null, r = null, lay = null, down = null, fly = null, swapAnim = null, clock = 0, shake = 0, show = null;
  const LOOK = {
    perch: { color: '#8cc152', stripes: true, name: 'Perch' },
    salmon: { color: '#f2907e', name: 'Salmon' },
    herring: { color: '#a9c4e4', name: 'Herring' },
    pike: { color: '#d8c25a', spots: true, long: true, name: 'Pike' },
  };

  function layout() {
    const w = bd.w, h = bd.h, top = bd.top, land = w > h;
    const s = Math.min(w, h - top) ;
    const cw = Math.min(150, land ? s * 0.36 : w * 0.28), ch = cw * 0.72;
    const midY = top + (h - top) * (land ? 0.52 : 0.47);
    lay = {
      w, h, top, cw, ch, land,
      mid: { x: w / 2, y: midY },
      left: { x: land ? w / 2 - Math.min(w * 0.32, 330) : cw / 2 + 14, y: midY },
      right: { x: land ? w / 2 + Math.min(w * 0.32, 330) : w - cw / 2 - 14, y: midY },
      up: { x: w / 2, y: top + ch / 2 + 18 },
      down: { x: w / 2, y: h - Math.min(70, (h - top) * 0.12) },
      fishLen: Math.min(110, land ? s * 0.28 : w * 0.22),
    };
  }
  function crate(cx, d, kind, k) {
    const p = lay[d], cw = lay.cw, ch = lay.ch;
    cx.save(); cx.translate(p.x, p.y);
    if (k) cx.scale(1 + 0.06 * Math.sin(k * Math.PI), 1 + 0.06 * Math.sin(k * Math.PI));
    cx.fillStyle = '#b07a45'; cx.strokeStyle = '#6b4523'; cx.lineWidth = 3;
    cx.beginPath(); cx.roundRect(-cw / 2, -ch / 2, cw, ch, 10); cx.fill(); cx.stroke();
    cx.strokeStyle = 'rgba(107,69,35,.55)'; cx.lineWidth = 2;
    for (let i = 1; i < 3; i++) { const y = -ch / 2 + ch * i / 3; cx.beginPath(); cx.moveTo(-cw / 2 + 4, y); cx.lineTo(cw / 2 - 4, y); cx.stroke(); }
    cx.fillStyle = 'rgba(255,248,232,.92)'; cx.beginPath(); cx.roundRect(-cw * 0.4, -ch * 0.34, cw * 0.8, ch * 0.68, 8); cx.fill();
    const L = LOOK[kind];
    CK.fish(cx, 0, 0, cw * (L.long ? 0.62 : 0.5), L.color, 1, { stripes: L.stripes, spots: L.spots, fat: L.long ? 0.13 : 0.2 });
    cx.restore();
  }
  function item(cx, it, x, y, s, rot) {
    cx.save(); cx.translate(x, y); cx.rotate(rot || 0); cx.scale(s, s);
    const len = lay.fishLen;
    if (it.boot) {
      cx.fillStyle = '#6d5a4a'; cx.strokeStyle = '#2f241b'; cx.lineWidth = 3;
      cx.beginPath(); cx.moveTo(-len * 0.18, -len * 0.38); cx.lineTo(len * 0.08, -len * 0.38); cx.lineTo(len * 0.08, -len * 0.02); cx.lineTo(len * 0.38, len * 0.06); cx.quadraticCurveTo(len * 0.44, len * 0.22, len * 0.3, len * 0.24); cx.lineTo(-len * 0.2, len * 0.24); cx.closePath(); cx.fill(); cx.stroke();
      cx.fillStyle = 'rgba(60,140,90,.8)'; cx.beginPath(); cx.ellipse(-len * 0.05, -len * 0.38, len * 0.16, len * 0.05, 0.2, 0, Math.PI * 2); cx.fill();
    } else if (it.gold) {
      cx.shadowColor = '#ffe27a'; cx.shadowBlur = 18;
      CK.fish(cx, 0, 0, len, '#ffcf3a', 1, { fat: 0.22 });
    } else { const L = LOOK[it.kind]; CK.fish(cx, 0, 0, len * (L.long ? 1.25 : 1), L.color, 1, { stripes: L.stripes, spots: L.spots, fat: L.long ? 0.13 : 0.2 }); }
    cx.restore();
  }
  function draw(dt) {
    bd.fit(); if (!lay || lay.w !== bd.w || lay.h !== bd.h || lay.top !== bd.top) layout();
    const cx = bd.cx; clock += dt;
    // the jetty boards
    cx.fillStyle = 'rgba(176,132,86,.35)';
    for (let y = lay.top + 10; y < lay.down.y - 30; y += 34) cx.fillRect(0, y, lay.w, 28);
    // the lake at the bottom, for boots
    const wy = lay.down.y - 30;
    cx.fillStyle = '#3d8fc4'; cx.fillRect(0, wy, lay.w, lay.h - wy);
    cx.strokeStyle = 'rgba(255,255,255,.4)'; cx.lineWidth = 2;
    for (let x = -((clock * 30) % 60); x < lay.w; x += 60) { cx.beginPath(); cx.moveTo(x, wy + 18); cx.quadraticCurveTo(x + 15, wy + 12, x + 30, wy + 18); cx.stroke(); }
    // crates (during a swap they slide from where they were to where they go)
    const k = swapAnim ? Math.min(1, swapAnim.t / r.T.swapPause) : 1;
    if (swapAnim) swapAnim.t += dt;
    PN.Sort.DIRS.forEach((d) => {
      if (swapAnim && swapAnim.before[d] !== swapAnim.after[d]) {
        const from = PN.Sort.DIRS.find((e) => swapAnim.before[e] === swapAnim.after[d]);
        if (from) {   // slides over from its old place
          const a = lay[from], b = lay[d], e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          const save = lay[d]; lay[d] = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e - Math.sin(e * Math.PI) * 40 };
          crate(cx, d, swapAnim.after[d]); lay[d] = save; return;
        }
        // a new kind: the crate flips over
        cx.save(); const p = lay[d]; cx.translate(p.x, p.y); cx.scale(Math.abs(Math.cos(k * Math.PI)) || 0.02, 1); cx.translate(-p.x, -p.y);
        crate(cx, d, k < 0.5 ? swapAnim.before[d] : swapAnim.after[d]); cx.restore(); return;
      }
      crate(cx, d, r.crates[d]);
    });
    if (show && show.t > 0) {   // after a mistake: where it should have gone
      show.t -= dt; const p = lay[show.dir];
      cx.save(); cx.globalAlpha = Math.min(1, show.t * 2); cx.strokeStyle = '#ffe27a'; cx.lineWidth = 6;
      if (show.dir === 'down') { cx.beginPath(); cx.roundRect(8, wy + 4, lay.w - 16, lay.h - wy - 12, 12); cx.stroke(); }
      else { cx.beginPath(); cx.roundRect(p.x - lay.cw / 2 - 6, p.y - lay.ch / 2 - 6, lay.cw + 12, lay.ch + 12, 14); cx.stroke(); }
      cx.restore();
    }
    // where a boot goes
    cx.save(); cx.globalAlpha = 0.85; cx.fillStyle = '#fff'; cx.font = '600 15px DynaPuff, sans-serif'; cx.textAlign = 'center';
    cx.fillText('\u2193 ' + tr('Boots back in the lake'), lay.down.x, lay.h - Math.max(10, (lay.h - wy) * 0.25)); cx.restore();
    // the multiplier
    if (r && r.mult() > 1) {
      cx.save(); cx.font = '600 22px DynaPuff, sans-serif'; cx.textAlign = 'center'; cx.lineWidth = 5; cx.strokeStyle = 'rgba(13,24,60,.5)'; cx.fillStyle = '#ffd34f';
      const y = lay.mid.y + lay.fishLen * 0.62 + 24; cx.strokeText('x' + r.mult(), lay.mid.x, y); cx.fillText('x' + r.mult(), lay.mid.x, y); cx.restore();
    }
    // the fish in hand, with its fuse ring
    if (r && r.item) {
      const it = r.item, p = lay.mid, f = Math.max(0, it.fuse / it.life);
      let x = p.x, y = p.y;
      if (down && down.drag) { x += down.dx * 0.5; y += down.dy * 0.5; }
      if (shake > 0) { x += Math.sin(clock * 60) * 6 * shake; shake -= dt * 2; }
      const appear = Math.min(1, (it.life - it.fuse) / 0.12 + 0.3);
      const R = lay.fishLen * 0.62;
      cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 7; cx.beginPath(); cx.arc(p.x, p.y, R, 0, Math.PI * 2); cx.stroke();
      cx.strokeStyle = f > 0.35 ? '#5fd08a' : f > 0.15 ? '#f0a43c' : '#e2503a';
      cx.beginPath(); cx.arc(p.x, p.y, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); cx.stroke();
      item(cx, it, x, y, appear, Math.sin(clock * 6) * 0.06);
    }
    // a sorted fish flying to its crate
    if (fly) {
      fly.t += dt; const k2 = Math.min(1, fly.t / 0.2), a = lay.mid, b = lay[fly.dir];
      item(cx, fly.it, a.x + (b.x - a.x) * k2, a.y + (b.y - a.y) * k2, 1 - 0.5 * k2);
      if (k2 >= 1) fly = null;
    }
    fx.draw(cx, dt);
  }
  function handle(e) {
    if (e.kind === 'ok') {
      fly = { it: e.item, dir: e.dir, t: 0 };
      K.score(r.score);
      A.play(e.item.gold ? 'coin' : e.dir === 'down' ? 'splash' : 'pop');
      const p = lay[e.dir]; fx.text('+' + e.pts, p.x, p.y - lay.ch * 0.6, e.item.gold ? '#ffd34f' : '#fff');
      if (e.streak === 5 || e.streak === 10 || e.streak === 15) { A.play('sparkle'); K.big('x' + e.mult, 0.6); K.beat('streak'); }
      return;
    }
    if (e.kind === 'miss') {
      A.play('nope'); shake = 1;
      fx.text(e.why === 'slow' ? tr('Too slow! -{0}s', G.mumMode ? r.T.mum.penalty : r.T.penalty) : tr('Wrong crate! -{0}s', G.mumMode ? r.T.mum.penalty : r.T.penalty), lay.mid.x, lay.mid.y - lay.fishLen * 0.8, '#ff9a8a');
      if (e.home && e.home !== 'any') show = { dir: e.home, t: 0.9 };   // light up where it should have gone
      K.beat('miss');
      return;
    }
    if (e.kind === 'swap') { swapAnim = { before: e.before, after: e.after, t: 0 }; A.play('whoosh'); K.big(tr(e.n >= 3 && PN.Sort.DIRS.some((d) => !Object.values(e.before).includes(e.after[d])) ? 'New fish!' : 'Crates swapped!'), 0.8); K.beat('swap'); return; }
    if (e.kind === 'new') {
      swapAnim = null;
      if (e.item.boot) K.beat('boot'); else if (e.item.gold) K.beat('gold');
      return;
    }
    if (e.kind === 'over') K.over(tr('Time is up!'));
  }
  function dirOf(dx, dy) {
    if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
    return dy < 0 ? 'up' : 'down';
  }
  /* A tap on a crate (or on the lake) also sorts, for anyone who would rather tap. */
  function tapAt(x, y) {
    for (const d of ['left', 'up', 'right']) { const p = lay[d]; if (Math.abs(x - p.x) < lay.cw / 2 && Math.abs(y - p.y) < lay.ch / 2) return d; }
    if (y > lay.down.y - 30) return 'down';
    return null;
  }
  function doSort(d) {
    if (!r || !d) return;
    r.sort(d);
    while (r.events.length) handle(r.events.shift());
  }

  const game = {
    label: 'Points', label2: 'Time', hint: '',
    view: () => view,
    peek: () => r && { mode: r.mode, score: r.score, streak: r.streak, mult: r.mult(), sorted: r.sorted, mistakes: r.mistakes, left: r.left, crates: Object.assign({}, r.crates), item: r.item && Object.assign({}, r.item), home: r.home(), lay },
    sort: doSort,
    start() {
      if (!view) { view = CK.view('#a9d3ee', '#f3ead9'); bd = CK.board('sort'); fx = CK.fx(); }
      r = run({ mum: G.mumMode }); lay = null; down = null; fly = null; swapAnim = null; shake = 0; clock = 0; show = null; fx.clear();
      r.events.length = 0;
      bd.show(true); K.score(0, true); K.time(r.T.time); K.hint('');
    },
    stop() { bd.show(false); r = null; down = null; },
    go() {},
    tutSpot(key) { if (key !== 'start' || !r || !lay) return null; const d = r.home(); const p = lay[d === 'any' ? 'up' : d]; return p ? { spot: { x: p.x, y: p.y } } : null; },
    pointer(type, x, y) {
      if (!r || !lay) return;
      if (type === 'down') { down = { x, y, dx: 0, dy: 0, drag: false }; return; }
      if (!down) return;
      down.dx = x - down.x; down.dy = y - down.y;
      const d = Math.hypot(down.dx, down.dy);
      if (type === 'move') { if (d > 8) down.drag = true; if (d > 34) { const dir = dirOf(down.dx, down.dy); down = null; doSort(dir); } return; }
      if (type === 'up') { const was = down; down = null; if (d > 22) doSort(dirOf(was.dx, was.dy)); else doSort(tapAt(x, y)); }
    },
    key(k) { const d = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down' }[k.length === 1 ? k.toLowerCase() : k]; if (d) doSort(d); },
    update(dt, playing) {
      if (!r) return;
      if (playing) {
        r.step(dt);
        while (r.events.length) handle(r.events.shift());
        K.time(Math.ceil(r.left));
      }
      draw(playing ? dt : 0);
    },
  };
  G.ext.sort = game;
  Object.assign(G.TUTORIALS, {
    sort: {
      start: { do: 'tap', demo: 'swipe', at: 'bottom', lines: ['Swipe the fish towards the crate with the same fish on it.', 'Be quick: the ring round it is its time.'] },
      miss: { do: 'tap', at: 'bottom', lines: ['Wrong crate, or too slow! That costs two seconds and your multiplier.', 'Tap anywhere to go on.'] },
      boot: { at: 'bottom', lines: ['An old boot! Swipe it down, back in the lake.'] },
      swap: { at: 'bottom', lines: ['The crates have moved! Every few fish they swap, so watch the pictures, not the places.'] },
      gold: { at: 'bottom', lines: ['A golden fish! It goes in any crate and is worth three.'] },
      streak: { at: 'bottom', lines: ['Five in a row: every fish now counts double. Ten in a row is x3, fifteen is x4.'] },
    },
  });
})(typeof window !== 'undefined' ? (window.PN = window.PN || {}) : (globalThis.PN = globalThis.PN || {}));
