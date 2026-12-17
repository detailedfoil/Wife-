/* Pikku Norppa: Floe Hop, a Claude game (developer mode, 17 Dec 2026).
   The seal hops from ice floe to ice floe. Press and hold anywhere: a dotted arc shows where the seal will land, and its end sweeps
   out and back while the finger stays down. Let go to jump. Land on the next floe for a point; land in its middle for a Perfect,
   which is worth more the more Perfects come in a row. Miss and the seal splashes in and has to swim back, which costs time.
   As the run goes on the floes get smaller, the sweep gets quicker, and floes start to drift, so the moment to let go is when the
   sweeping ring and the drifting floe meet. Some floes carry a fish off to one side: landing on it is worth two extra points but
   is not a Perfect, so it breaks the streak. 45 seconds; the score is the points.
   The rules come first, with no drawing, so tools/clinic/hop_check.cjs can play them in node; the screen is the second half. */
(function (PN) {
  'use strict';

  /* ================= the rules ================= */
  const T = {
    time: 45,          // seconds in a run
    minD: 0.7,         // shortest jump (floe widths are about 1-2)
    maxD: 4.9,         // longest jump
    sweep0: 1.15,      // seconds for the ring to sweep from shortest to longest at the start...
    sweep1: 0.68,      // ...and once the run is hard (after `hard` hops)
    hard: 30,
    fly: 0.5,          // seconds in the air
    swim: 1.6,         // seconds lost swimming back after a splash
    mum: { width: 1.35, sweep: 1.4, drift: 0.55 },   // Mum Mode: bigger floes, slower sweep, gentler drift
  };
  /* Floe number n (1 = the first one to jump to). x is where it would sit if it did not drift. */
  function floe(n, fromX, rnd, mum) {
    const k = Math.min(1, n / T.hard);
    const w = (1.9 - 0.95 * k) * (mum ? T.mum.width : 1);
    const x = fromX + 1.7 + rnd() * (1.1 + 1.1 * k);
    const drifts = n >= 4 && rnd() < 0.35 + 0.5 * k;
    const drift = drifts ? Math.min(0.8, 0.25 + 0.025 * n) * (mum ? T.mum.drift : 1) : 0;
    const f = { n, base: x, x, w, drift, speed: 0.9 + rnd() * 0.8, phase: rnd() * Math.PI * 2, fish: null, frozen: false };
    if (n >= 3 && rnd() < 0.3) f.fish = (rnd() < 0.5 ? -1 : 1) * w * (0.32 + rnd() * 0.08);
    return f;
  }
  /* How long one sweep of the ring takes after so many hops. */
  const sweep = (hops, mum) => (T.sweep0 - (T.sweep0 - T.sweep1) * Math.min(1, hops / T.hard)) * (mum ? T.mum.sweep : 1);
  /* How a landing at dx from the middle of a floe of width w counts: 'perfect', 'fish', 'land' or 'miss'. */
  function judge(dx, f) {
    if (f.fish != null && Math.abs(dx - f.fish) <= 0.24) return 'fish';
    if (Math.abs(dx) > f.w / 2) return 'miss';
    if (Math.abs(dx) <= Math.max(0.13, f.w * 0.14)) return 'perfect';
    return 'land';
  }
  /* One run. opts: { rnd, mum }. The screen calls press(), release() and step(dt); events come back in run.events. */
  function run(opts) {
    opts = opts || {};
    const rnd = opts.rnd || Math.random, mum = !!opts.mum;
    const first = { n: 0, base: 0, x: 0, w: 2.2 * (mum ? T.mum.width : 1), drift: 0, speed: 0, phase: 0, fish: null, frozen: true };
    const r = {
      T, t: 0, left: T.time, score: 0, streak: 0, hops: 0, perfects: 0, fishes: 0, misses: 0,
      mode: 'stand', charge: 0, cdir: 1, sx: 0, cur: first, next: null, fly: null, swimT: 0, events: [],
      press() { if (r.mode !== 'stand') return false; r.mode = 'charge'; r.charge = 0; r.cdir = 1; return true; },
      release() {
        if (r.mode !== 'charge') return false;
        const to = r.sx + r.dist();
        r.next.frozen = true;   // the floe stops drifting once the seal is in the air, so the ring at the moment of letting go is the truth
        r.fly = { from: r.sx, to, t: 0 };
        r.mode = 'fly'; return true;
      },
      dist: () => T.minD + r.charge * (T.maxD - T.minD),
      landing: () => r.sx + r.dist(),
      step(dt) {
        r.t += dt;
        const n = r.next;
        if (!n.frozen && n.drift) n.x = n.base + n.drift * Math.sin(n.speed * r.t + n.phase);
        if (r.mode !== 'over') r.left = Math.max(0, r.left - dt);
        if (r.mode === 'charge') {
          r.charge += r.cdir * dt / sweep(r.hops, mum);
          if (r.charge >= 1) { r.charge = 2 - r.charge; r.cdir = -1; }
          if (r.charge <= 0) { r.charge = -r.charge; r.cdir = 1; }
        } else if (r.mode === 'fly') {
          r.fly.t += dt;
          if (r.fly.t >= T.fly) land();
        } else if (r.mode === 'swim') {
          r.swimT -= dt;
          if (r.swimT <= 0) r.mode = 'stand';
        }
        if (r.left <= 0 && (r.mode === 'stand' || r.mode === 'charge' || r.mode === 'swim')) { r.mode = 'over'; r.events.push({ kind: 'over' }); }
      },
    };
    function land() {
      const f = r.next, dx = r.fly.to - f.x, how = judge(dx, f);
      if (how === 'miss') {
        r.misses++; r.streak = 0; r.mode = 'swim'; r.swimT = T.swim;
        r.events.push({ kind: 'miss', x: r.fly.to, short: dx < 0 });
        r.fly = null;
        return;
      }
      let pts = 1;
      if (how === 'perfect') { r.streak++; r.perfects++; pts = 1 + Math.min(3, r.streak); }
      else if (how === 'fish') { r.streak = 0; r.fishes++; pts = 3; f.fish = null; }
      else r.streak = 0;
      r.score += pts; r.hops++;
      r.sx = r.fly.to; r.fly = null;
      r.cur = f; r.next = floe(r.hops + 1, f.x, rnd, mum);
      r.mode = 'stand';
      r.events.push({ kind: how, pts, x: r.sx, streak: r.streak, drifting: !!r.next.drift, fish: r.next.fish != null });
    }
    r.next = floe(1, 0, rnd, mum);
    return r;
  }
  PN.Hop = { T, floe, sweep, judge, run };

  /* ================= the screen ================= */
  if (typeof document === 'undefined' || !PN.Games || !PN.Games.kit || !PN.ClaudeKit) return;
  const G = PN.Games, K = G.kit, A = PN.Audio, tr = PN.L, CK = PN.ClaudeKit;
  let view = null, bd = null, fx = null, r = null, camX = 0, lay = null, held = false, clock = 0, splashAt = null;

  /* World to screen: u pixels per unit; the water line sits at wy. The camera keeps the seal's floe about a fifth in from the left. */
  function layout() {
    const w = bd.w, h = bd.h, top = bd.top;
    const u = Math.min(w / 6.4, (h - top) / 4.6);
    const wy = top + (h - top) * (w > h ? 0.62 : 0.58);
    lay = { u, wy, left: w * 0.2, w, h, top };
  }
  const sx = (x) => lay.left + (x - camX) * lay.u;

  function drawFloe(cx, f, bob) {
    const u = lay.u, x = sx(f.x), y = lay.wy + bob, hw = f.w / 2 * u, th = 0.2 * u;
    cx.fillStyle = 'rgba(20,60,100,.25)';
    cx.beginPath(); cx.ellipse(x, y + th * 0.9, hw * 1.02, th * 0.6, 0, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = '#d6ecf7'; cx.strokeStyle = '#7fb0cf'; cx.lineWidth = 2;
    cx.beginPath(); cx.roundRect(x - hw, y - th * 0.4, hw * 2, th, th * 0.45); cx.fill(); cx.stroke();
    cx.fillStyle = '#ffffff';
    cx.beginPath(); cx.roundRect(x - hw, y - th * 0.55, hw * 2, th * 0.5, th * 0.3); cx.fill();
    // the middle, where a landing is a Perfect
    const pw = Math.max(0.13, f.w * 0.14) * u;
    cx.fillStyle = 'rgba(255,196,64,.55)'; cx.fillRect(x - pw, y - th * 0.55, pw * 2, th * 0.22);
    if (f.drift && !f.frozen) {   // little ripples either side so a drifting floe reads as moving
      cx.strokeStyle = 'rgba(255,255,255,.7)'; cx.lineWidth = 2;
      [-1, 1].forEach((s) => { cx.beginPath(); cx.arc(x + s * (hw + 6), y + 2, 6, s > 0 ? -0.9 : Math.PI - 0.9, s > 0 ? 0.9 : Math.PI + 0.9); cx.stroke(); });
    }
    if (f.fish != null) CK.fish(cx, x + f.fish * u, y - th * 0.55 - 0.16 * u, 0.55 * u, '#f29a38', f.fish < 0 ? 1 : -1);
  }
  function draw(dt) {
    bd.fit(); if (!lay || lay.w !== bd.w || lay.h !== bd.h || lay.top !== bd.top) layout();
    const cx = bd.cx, u = lay.u, wy = lay.wy;
    clock += dt;
    // the camera follows the seal
    const want = r.mode === 'fly' ? r.fly.from + (r.fly.to - r.fly.from) * Math.min(1, r.fly.t / r.T.fly) : r.sx;
    camX += (want - camX) * Math.min(1, dt * 4);
    // water
    const gr = cx.createLinearGradient(0, wy, 0, lay.h);
    gr.addColorStop(0, '#3d8fc4'); gr.addColorStop(1, '#1d4f7e');
    cx.fillStyle = gr; cx.fillRect(0, wy, lay.w, lay.h - wy);
    cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const y = wy + 14 + i * (lay.h - wy) / 5, off = ((camX * u * (0.4 + i * 0.15)) % 80 + 80) % 80;
      cx.beginPath();
      for (let x = -off; x < lay.w + 80; x += 80) { cx.moveTo(x, y); cx.quadraticCurveTo(x + 20, y - 5, x + 40, y); }
      cx.stroke();
    }
    const bob = (f) => Math.sin(clock * 1.6 + f.n) * 2;
    drawFloe(cx, r.cur, bob(r.cur)); drawFloe(cx, r.next, bob(r.next));
    // the seal
    const sr = 0.46 * u;
    let x = r.sx, y = wy - 0.12 * u, squash = 1, tilt = 0, under = false;
    if (r.mode === 'charge') squash = 1 + 0.18 * r.charge;
    else if (r.mode === 'fly') {
      const k = Math.min(1, r.fly.t / r.T.fly), d = r.fly.to - r.fly.from;
      x = r.fly.from + d * k; y -= Math.sin(k * Math.PI) * (0.5 + d * 0.32) * u; squash = 0.88; tilt = (k - 0.5) * 0.7;
    } else if (r.mode === 'swim') {
      const k = 1 - r.swimT / r.T.swim;   // swims back from where it fell in to where it jumped from
      x = splashAt + (r.sx - splashAt) * k; y = wy + 0.18 * u; under = true;
    } else if (r.mode === 'stand') y += bob(r.cur);
    if (under) {
      cx.save(); cx.beginPath(); cx.rect(0, 0, lay.w, wy + 4); cx.clip();
      CK.seal(cx, sx(x), y, sr, { dir: x > r.sx ? -1 : 1 }); cx.restore();
      cx.strokeStyle = 'rgba(255,255,255,.8)'; cx.lineWidth = 2;
      cx.beginPath(); cx.ellipse(sx(x), wy + 3, sr * 1.1, 5, 0, 0, Math.PI * 2); cx.stroke();
    } else CK.seal(cx, sx(x), y, sr, { squash, tilt });
    // the aim: a dotted arc to where the seal would land, and a ring there
    if (r.mode === 'charge') {
      const to = r.landing(), d = to - r.sx, x0 = sx(r.sx), y0 = wy - 0.5 * u;
      cx.setLineDash([4, 7]); cx.lineWidth = 3; cx.strokeStyle = 'rgba(255,255,255,.95)';
      cx.beginPath();
      for (let i = 0; i <= 24; i++) { const k = i / 24; const px = x0 + d * k * u, py = y0 - Math.sin(k * Math.PI) * (0.5 + d * 0.32) * u + k * 0.38 * u; if (i) cx.lineTo(px, py); else cx.moveTo(px, py); }
      cx.stroke(); cx.setLineDash([]);
      const hit = PN.Hop.judge(to - r.next.x, r.next);
      cx.lineWidth = 4; cx.strokeStyle = hit === 'miss' ? '#ff7a6b' : hit === 'land' ? '#ffffff' : '#ffd34f';
      cx.beginPath(); cx.ellipse(sx(to), wy - 0.1 * u, 0.22 * u, 0.09 * u, 0, 0, Math.PI * 2); cx.stroke();
      // the power gauge, on the side away from the playing hand
      const gh = Math.min(170, (lay.h - lay.top) * 0.4), gw = 16, gx = PN.lefty() ? lay.w - 30 - gw : 30, gy = lay.top + 24;
      cx.fillStyle = 'rgba(23,46,66,.6)'; cx.beginPath(); cx.roundRect(gx - 3, gy - 3, gw + 6, gh + 6, 10); cx.fill();
      cx.fillStyle = '#ffd34f'; cx.beginPath(); cx.roundRect(gx, gy + gh * (1 - r.charge), gw, gh * r.charge, 7); cx.fill();
    }
    fx.draw(cx, dt);
  }
  function handle(e) {
    const p = { x: sx(e.x || r.sx), y: lay.wy - 1.2 * lay.u };
    if (e.kind === 'miss') {
      splashAt = e.x; A.play('splash'); fx.ring(sx(e.x), lay.wy, '#ffffff', 0.6 * lay.u); fx.text(tr('Splash!'), sx(e.x), lay.wy - 0.9 * lay.u, '#bfe6ff');
      if (!K.beat('miss')) K.big(tr(e.short ? 'Too short!' : 'Too far!'), 0.7);
      return;
    }
    if (e.kind === 'over') { K.over(tr('Time is up!')); return; }
    K.score(r.score);
    if (e.kind === 'perfect') { A.play(e.streak > 1 ? 'sparkle' : 'match'); fx.text(e.streak > 1 ? tr('Perfect x{0}! +{1}', e.streak, e.pts) : tr('Perfect! +{0}', e.pts), p.x, p.y, '#ffd34f'); K.beat('perfect'); }
    else if (e.kind === 'fish') { A.play('coin'); fx.text(tr('Fish! +{0}', e.pts), p.x, p.y, '#ffb35c'); }
    else { A.play('thud'); fx.text('+1', p.x, p.y); }
    if (e.fish) K.beat('fish'); else if (e.drifting) K.beat('drift');
  }

  const game = {
    label: 'Points', label2: 'Time', hint: '',
    view: () => view,
    peek: () => r && { mode: r.mode, score: r.score, hops: r.hops, perfects: r.perfects, misses: r.misses, left: r.left, sx: r.sx, charge: r.charge, landing: r.mode === 'charge' ? r.landing() : null, next: { x: r.next.x, w: r.next.w, drift: r.next.drift, fish: r.next.fish } },
    press() { if (r && r.press()) { held = true; A.play('tick'); } },
    release() { held = false; if (r && r.release()) A.play('whoosh'); },
    start() {
      if (!view) { view = CK.view('#8fc6ea', '#e8f4fb'); bd = CK.board('hop'); fx = CK.fx(); }
      r = run({ mum: G.mumMode }); camX = 0; lay = null; held = false; clock = 0; fx.clear();
      bd.show(true); K.score(0, true); K.time(r.T.time); K.hint('');
    },
    stop() { bd.show(false); r = null; held = false; },
    go() {},
    pointer(type) { if (type === 'down') game.press(); else if (type === 'up') game.release(); },
    key() {},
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
  /* Space or the up arrow on a computer: hold, then let go. */
  window.addEventListener('keydown', (e) => { if (G.active === 'hop' && !e.repeat && (e.key === ' ' || e.key === 'ArrowUp')) { e.preventDefault(); game.press(); } });
  window.addEventListener('keyup', (e) => { if (G.active === 'hop' && (e.key === ' ' || e.key === 'ArrowUp')) game.release(); });
  G.ext.hop = game;
  Object.assign(G.TUTORIALS, {
    hop: {
      start: { do: 'tap', demo: 'tap', at: 'top', lines: ['Press and hold anywhere. The dotted line shows where {seal} will land.', 'Let go when the ring is on the next ice floe.'] },
      perfect: { at: 'top', lines: ['Perfect! Landing on the yellow middle scores extra, and Perfects in a row score even more.'] },
      miss: { do: 'tap', at: 'top', lines: ['Splash! Swimming back costs time, so a safe landing beats a wild one.', 'Tap anywhere to go on.'] },
      drift: { at: 'top', lines: ['This floe drifts. Let go when the ring and the floe meet.'] },
      fish: { at: 'top', lines: ['A fish! Land on it for 3 points, but it is not a Perfect, so your streak starts again.'] },
    },
  });
})(typeof window !== 'undefined' ? (window.PN = window.PN || {}) : (globalThis.PN = globalThis.PN || {}));
