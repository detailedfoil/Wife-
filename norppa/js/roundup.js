/* Pikku Norppa: Pup Roundup, a Claude game (developer mode, 17 Dec 2026).
   Seen from above: an ice field, a snow den at the top with a narrow doorway, and pups sliding about. Put a finger down and the
   seal follows it. The pups shy away from the seal, so the seal never carries them: it herds them, the way a sheepdog does.
   Pups slide on the ice (they keep going after they are pushed), drift back together when left alone, and wander off when they
   get bored. Push them through the doorway into the den: a point a pup, and two more for every full litter brought home, then a
   bigger litter comes out. From the second litter on there are ice holes: a pup that slides into one pops up somewhere else.
   60 seconds; the score is the points.
   The rules come first, with no drawing, so tools/clinic/roundup_check.cjs can play them in node; the screen is the second half. */
(function (PN) {
  'use strict';

  /* ================= the rules ================= */
  const T = {
    time: 60,
    width: 10,           // the field is 10 wide; its height follows the screen (see run's opts.height)
    pupR: 0.3, mumR: 0.42,
    mumSpeed: 7,         // how fast the seal follows the finger
    scare: 3.0,          // pups this close to the seal run from it...
    flee: 16,            // ...this hard
    friction: 1.8,       // the ice is slippery: speed falls off slowly
    maxSpeed: 3.6,
    wander: 0.8, flock: 1.6, huddle: 9, apart: 7,   // tuned 17 Dec with the sheepdog bots: weaker and the pups scatter for good, stronger and they herd themselves
    den: { half: 1.5, depth: 1.9, door: 0.8 },   // den walls at x = +/-half, from the top down to depth; the doorway is door either side of the middle
    holeR: 0.55,
    bonus: 2,            // points for every full litter home
    mum: { door: 1.15, pupSpeed: 0.8 },
  };
  /* The walls the pups (and the seal) bump into: the den's two sides and the two stubs either side of the doorway. Line segments. */
  function walls(door) {
    const d = T.den, h = d.half;
    return [[-h, 0, -h, d.depth], [h, 0, h, d.depth], [-h, d.depth, -door, d.depth], [door, d.depth, h, d.depth]];
  }
  /* Push a round thing of radius rad out of a wall segment, and bounce its speed off it. */
  function bump(o, rad, s, bounce) {
    const [ax, ay, bx, by] = s, dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((o.x - ax) * dx + (o.y - ay) * dy) / L));
    const px = ax + dx * t, py = ay + dy * t, ex = o.x - px, ey = o.y - py, d = Math.hypot(ex, ey);
    if (d >= rad || d === 0) return false;
    const nx = ex / d, ny = ey / d;
    o.x = px + nx * rad; o.y = py + ny * rad;
    if (o.vx != null) { const vn = o.vx * nx + o.vy * ny; if (vn < 0) { o.vx -= (1 + bounce) * vn * nx; o.vy -= (1 + bounce) * vn * ny; } }
    return true;
  }

  /* One run. opts: { rnd, mum, height } (height of the field in the same units as its width of 10). */
  function run(opts) {
    opts = opts || {};
    const rnd = opts.rnd || Math.random, mum = !!opts.mum, H = Math.max(7, Math.min(16, opts.height || 15));
    const door = mum ? T.mum.door : T.den.door, wl = walls(door), hw = T.width / 2;
    const r = {
      T, H, door, walls: wl, left: T.time, score: 0, wave: 0, home: 0, homeAll: 0, waves: 0, dunks: 0,
      seal: { x: 0, y: H * 0.72, vx: 0, vy: 0, tx: null, ty: null }, pups: [], holes: [], mode: 'play', events: [], t: 0,
      /* Where the finger is (null when it is lifted: the seal stops). */
      aim(x, y) { if (x == null) { r.seal.tx = null; return; } r.seal.tx = x; r.seal.ty = y; },
      inDen: (p) => Math.abs(p.x) < T.den.half - T.pupR * 0.5 && p.y < T.den.depth - T.pupR,
      step(dt) {
        if (r.mode === 'over') return;
        r.t += dt; r.left = Math.max(0, r.left - dt);
        if (r.left <= 0) { r.mode = 'over'; r.events.push({ kind: 'over' }); return; }
        moveSeal(dt);
        const out = r.pups.filter((p) => !p.home && !p.under);
        let cx = 0, cy = 0; out.forEach((p) => { cx += p.x; cy += p.y; }); if (out.length) { cx /= out.length; cy /= out.length; }
        for (const p of r.pups) {
          if (p.home) { p.vx *= 0.8; p.vy *= 0.8; p.x += p.vx * dt; p.y += p.vy * dt; keepIn(p, true); continue; }
          if (p.under) { p.under -= dt; if (p.under <= 0) { p.under = 0; surface(p); } continue; }
          let ax = 0, ay = 0;
          const dx = p.x - r.seal.x, dy = p.y - r.seal.y, d = Math.hypot(dx, dy);
          if (d < T.scare && d > 0.01) {
            const k = T.flee * (1 - d / T.scare); let fx = dx / d * k, fy = dy / d * k;
            // a pup never runs into a wall: it slides along it instead, and one backed into a corner darts out past the seal (towards the middle)
            const near = 1.2, ins = [];
            if (p.x < -hw + near) ins.push([1, 0]); if (p.x > hw - near) ins.push([-1, 0]);
            if (p.y > H - near) ins.push([0, -1]); if (p.y < T.den.depth + near && Math.abs(p.x) > T.den.half) ins.push([0, 1]);
            if (ins.length) {
              for (const [nx, ny] of ins) { const into = fx * nx + fy * ny; if (into < 0) { fx -= into * nx; fy -= into * ny; } }
              const left = Math.hypot(fx, fy);
              if (left < 0.35 * k) { let px = -dy / d, py = dx / d; if (px * -p.x + py * (H / 2 - p.y) < 0) { px = -px; py = -py; } fx = px * k; fy = py * k; }
              else { fx *= k / left; fy *= k / left; }
            }
            ax += fx; ay += fy; p.calm = 0;
          }
          else p.calm += dt;
          // wander: a slow-turning heading; a bored pup (left alone a while) wanders harder
          p.head += (rnd() - 0.5) * 3 * dt;
          const bored = p.calm > 2.5 ? 2.2 : 1;
          ax += Math.cos(p.head) * T.wander * bored; ay += Math.sin(p.head) * T.wander * bored;
          // pups don't like being pinned against the snow banks: near an edge they are pushed back out, so they slide along it, not into it
          const edge = 1.1, push = 9;
          if (p.x < -hw + edge) ax += push * (1 - (p.x + hw) / edge); if (p.x > hw - edge) ax -= push * (1 - (hw - p.x) / edge);
          if (p.y > H - edge) ay -= push * (1 - (H - p.y) / edge); if (p.y < T.den.depth + edge && Math.abs(p.x) > T.den.half) ay += push * (1 - (p.y - T.den.depth) / edge);
          // pups stick together, and much more so when the seal is close (like sheep, they bunch up when chased)
          let lx = 0, ly = 0, ln = 0;
          for (const q of out) if (q !== p && Math.hypot(q.x - p.x, q.y - p.y) < 3.5) { lx += q.x; ly += q.y; ln++; }
          if (ln) {
            lx = lx / ln - p.x; ly = ly / ln - p.y; const ll = Math.hypot(lx, ly);
            if (ll > 0.6) { const k = p.calm === 0 ? T.huddle : T.flock; ax += lx / ll * k; ay += ly / ll * k; }
          } else if (out.length > 1 && p.calm > 0.6) { ax += (cx - p.x) * T.flock * 0.12; ay += (cy - p.y) * T.flock * 0.12; }
          for (const q of r.pups) {
            if (q === p || q.home || q.under) continue;
            const ex = p.x - q.x, ey = p.y - q.y, e = Math.hypot(ex, ey);
            if (e < 0.85 && e > 0.001) { ax += ex / e * T.apart * (1 - e / 0.85); ay += ey / e * T.apart * (1 - e / 0.85); }
          }
          const sp = mum ? T.mum.pupSpeed : 1;
          p.vx += ax * dt * sp; p.vy += ay * dt * sp;
          const f = Math.exp(-T.friction * dt); p.vx *= f; p.vy *= f;
          const v = Math.hypot(p.vx, p.vy), cap = T.maxSpeed * sp; if (v > cap) { p.vx *= cap / v; p.vy *= cap / v; }
          p.x += p.vx * dt; p.y += p.vy * dt;
          keepIn(p, false);
          if (r.inDen(p)) { p.home = true; r.home++; r.homeAll++; r.score += 1; r.events.push({ kind: 'home', x: p.x, y: p.y }); }
          else for (const h of r.holes) if (Math.hypot(p.x - h.x, p.y - h.y) < T.holeR) { p.under = 1.1; p.vx = p.vy = 0; r.dunks++; r.events.push({ kind: 'dunk', x: h.x, y: h.y }); break; }
        }
        if (r.pups.length && r.pups.every((p) => p.home)) {
          r.score += T.bonus; r.waves++;
          r.events.push({ kind: 'litter', n: r.pups.length, bonus: T.bonus });
          wave();
        }
      },
    };
    function moveSeal(dt) {
      const s = r.seal;
      if (s.tx == null) { s.vx *= Math.exp(-8 * dt); s.vy *= Math.exp(-8 * dt); }
      else {
        const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy), v = Math.min(T.mumSpeed, d * 9);
        s.vx = d > 0.01 ? dx / d * v : 0; s.vy = d > 0.01 ? dy / d * v : 0;
      }
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.x = Math.max(-hw + T.mumR, Math.min(hw - T.mumR, s.x)); s.y = Math.max(T.den.depth + T.mumR, Math.min(H - T.mumR, s.y));   // the ice starts level with the doorway
      for (const w of wl) bump(s, T.mumR, w, 0);
    }
    function keepIn(p, home) {
      const R = T.pupR;
      if (p.x < -hw + R) { p.x = -hw + R; p.vx = Math.abs(p.vx) * 0.5; } if (p.x > hw - R) { p.x = hw - R; p.vx = -Math.abs(p.vx) * 0.5; }
      if (p.y < R) { p.y = R; p.vy = Math.abs(p.vy) * 0.5; } if (p.y > H - R) { p.y = H - R; p.vy = -Math.abs(p.vy) * 0.5; }
      // either side of the den is a snow bank, so the top edge of the ice is level with the den's doorway
      if (!home && Math.abs(p.x) > T.den.half && p.y < T.den.depth + R) { p.y = T.den.depth + R; p.vy = Math.abs(p.vy) * 0.5; }
      for (const w of wl) bump(p, R, w, 0.5);
      if (home) { p.y = Math.min(p.y, T.den.depth - R); }
    }
    /* A pup that slid into an ice hole comes up somewhere else in the lower half, away from the seal. */
    function surface(p) {
      for (let k = 0; k < 30; k++) {
        p.x = (rnd() * 2 - 1) * (hw - 1); p.y = H * (0.5 + rnd() * 0.42);
        if (Math.hypot(p.x - r.seal.x, p.y - r.seal.y) > T.scare && !r.holes.some((h) => Math.hypot(p.x - h.x, p.y - h.y) < T.holeR + 0.6)) break;
      }
      p.vx = p.vy = 0; p.calm = 0;
      r.events.push({ kind: 'up', x: p.x, y: p.y });
    }
    /* A new litter: one more pup than last time, spread over the lower two thirds; ice holes from the second litter on. */
    function wave() {
      r.wave++; r.home = 0;
      const n = 2 + r.wave;
      r.pups = [];
      for (let i = 0; i < n; i++) {
        let p;
        for (let k = 0; k < 40; k++) {
          p = { x: (rnd() * 2 - 1) * (hw - 0.8), y: Math.max(T.den.depth + 2, H * (0.38 + rnd() * 0.5)), vx: 0, vy: 0, head: rnd() * Math.PI * 2, calm: 0, home: false, under: 0, id: i };
          if (Math.hypot(p.x - r.seal.x, p.y - r.seal.y) > T.scare + 0.3 && r.pups.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > 0.9)) break;
        }
        r.pups.push(p);
      }
      r.holes = [];
      const holes = r.wave < 2 ? 0 : Math.min(3, r.wave - 1);
      for (let i = 0; i < holes; i++) {
        let h;
        for (let k = 0; k < 40; k++) {
          h = { x: (rnd() * 2 - 1) * (hw - 1.2), y: T.den.depth + 1.6 + rnd() * (H - T.den.depth - 3) };
          if (r.pups.every((p) => Math.hypot(p.x - h.x, p.y - h.y) > 1.2) && r.holes.every((q) => Math.hypot(q.x - h.x, q.y - h.y) > 2.4) && Math.abs(h.x) > 0.9) break;
        }
        r.holes.push(h);
      }
      r.events.push({ kind: 'wave', n, wave: r.wave, holes: holes });
    }
    wave();
    r.events.length = 0;
    return r;
  }
  PN.Roundup = { T, walls, bump, run };

  /* ================= the screen ================= */
  if (typeof document === 'undefined' || !PN.Games || !PN.Games.kit || !PN.ClaudeKit) return;
  const G = PN.Games, K = G.kit, A = PN.Audio, tr = PN.L, CK = PN.ClaudeKit;
  let view = null, bd = null, fx = null, r = null, lay = null, clock = 0, finger = null, splashes = [];

  /* The field fills the space under the top bar, ten units wide; its height in units follows the screen. */
  function layout() {
    const w = bd.w, h = bd.h, top = bd.top + 6, pad = 10;
    const aw = w - pad * 2, ah = h - top - pad;
    let u = aw / T.width, H = ah / u;
    if (H < 7) { H = 7; u = ah / H; }
    if (H > 16) H = 16;
    const fw = T.width * u, fh = H * u;
    lay = { w, h, u, H, ox: (w - fw) / 2, oy: top + (ah - fh) / 2, fw, fh };
  }
  const SX = (x) => lay.ox + (x + T.width / 2) * lay.u, SY = (y) => lay.oy + y * lay.u;
  const FX = (px) => (px - lay.ox) / lay.u - T.width / 2, FY = (py) => (py - lay.oy) / lay.u;

  /* A seal seen from above, facing along (vx, vy). */
  function topSeal(cx, x, y, rad, ang, pup, k) {
    cx.save(); cx.translate(x, y); cx.rotate(ang);
    const body = pup ? '#f3f6f9' : '#8f9aa6', edge = '#2b3a55';
    cx.fillStyle = 'rgba(20,40,70,.18)'; cx.beginPath(); cx.ellipse(2, 3, rad * 1.25, rad * 0.85, 0, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = pup ? '#d5dde5' : '#6b7682'; cx.strokeStyle = edge; cx.lineWidth = Math.max(1.4, rad * 0.1);
    const wig = Math.sin(k) * 0.35;
    cx.beginPath(); cx.ellipse(-rad * 1.15, -rad * 0.2, rad * 0.35, rad * 0.15, -0.5 + wig, 0, Math.PI * 2); cx.fill(); cx.stroke();
    cx.beginPath(); cx.ellipse(-rad * 1.15, rad * 0.2, rad * 0.35, rad * 0.15, 0.5 + wig, 0, Math.PI * 2); cx.fill(); cx.stroke();
    cx.beginPath(); cx.ellipse(rad * 0.15, -rad * 0.7, rad * 0.3, rad * 0.12, -0.9 - wig, 0, Math.PI * 2); cx.fill(); cx.stroke();
    cx.beginPath(); cx.ellipse(rad * 0.15, rad * 0.7, rad * 0.3, rad * 0.12, 0.9 + wig, 0, Math.PI * 2); cx.fill(); cx.stroke();
    cx.fillStyle = body;
    cx.beginPath(); cx.ellipse(-rad * 0.2, 0, rad * 1.0, rad * 0.62, 0, 0, Math.PI * 2); cx.fill(); cx.stroke();
    cx.beginPath(); cx.arc(rad * 0.75, 0, rad * 0.48, 0, Math.PI * 2); cx.fill(); cx.stroke();
    cx.fillStyle = '#17203a';
    cx.beginPath(); cx.arc(rad * 0.92, -rad * 0.2, rad * 0.1, 0, Math.PI * 2); cx.arc(rad * 0.92, rad * 0.2, rad * 0.1, 0, Math.PI * 2); cx.fill();
    cx.beginPath(); cx.arc(rad * 1.18, 0, rad * 0.08, 0, Math.PI * 2); cx.fill();
    cx.restore();
  }
  function draw(dt) {
    bd.fit(); if (!lay || lay.w !== bd.w || lay.h !== bd.h) { layout(); }
    const cx = bd.cx, u = lay.u; clock += dt;
    // the ice
    cx.fillStyle = '#e4f2fa'; cx.strokeStyle = '#ffffff'; cx.lineWidth = 6;
    cx.beginPath(); cx.roundRect(lay.ox, lay.oy, lay.fw, lay.fh, 18); cx.fill(); cx.stroke();
    cx.strokeStyle = 'rgba(150,190,220,.35)'; cx.lineWidth = 1.5;
    for (let i = 1; i < 6; i++) { cx.beginPath(); cx.moveTo(lay.ox + lay.fw * i / 6 - 20, lay.oy + 20 + i * 37 % lay.fh); cx.lineTo(lay.ox + lay.fw * i / 6 + 25, lay.oy + 50 + i * 37 % lay.fh); cx.stroke(); }
    // ice holes
    for (const h of r.holes) {
      cx.fillStyle = '#2f78ad'; cx.strokeStyle = '#ffffff'; cx.lineWidth = 3;
      cx.beginPath(); cx.ellipse(SX(h.x), SY(h.y), T.holeR * u, T.holeR * u * 0.9, 0, 0, Math.PI * 2); cx.fill(); cx.stroke();
      cx.strokeStyle = 'rgba(255,255,255,.4)'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(SX(h.x), SY(h.y), T.holeR * u * (0.4 + 0.2 * Math.sin(clock * 2)), 0, Math.PI * 2); cx.stroke();
    }
    // the den: a snow hut with a dark floor, walls on three sides and a doorway at the bottom; snow banks either side of it
    const d = T.den, x0 = SX(-d.half), x1 = SX(d.half), y1 = SY(d.depth);
    cx.fillStyle = '#ffffff'; cx.fillRect(lay.ox, lay.oy, x0 - lay.ox, y1 - lay.oy); cx.fillRect(x1, lay.oy, lay.ox + lay.fw - x1, y1 - lay.oy);
    cx.strokeStyle = '#c9dceb'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(lay.ox, y1); cx.lineTo(x0, y1); cx.moveTo(x1, y1); cx.lineTo(lay.ox + lay.fw, y1); cx.stroke();
    cx.fillStyle = '#9fb3c6'; cx.fillRect(x0, lay.oy, x1 - x0, y1 - lay.oy);
    cx.fillStyle = 'rgba(255,240,200,.55)'; cx.fillRect(SX(-r.door), y1 - 6, SX(r.door) - SX(-r.door), 10);
    cx.strokeStyle = '#ffffff'; cx.lineCap = 'round'; cx.lineWidth = Math.max(8, 0.32 * u);
    for (const w of r.walls) { cx.beginPath(); cx.moveTo(SX(w[0]), SY(w[1])); cx.lineTo(SX(w[2]), SY(w[3])); cx.stroke(); }
    cx.strokeStyle = '#b8cde0'; cx.lineWidth = 2;
    for (const w of r.walls) { cx.beginPath(); cx.moveTo(SX(w[0]), SY(w[1])); cx.lineTo(SX(w[2]), SY(w[3])); cx.stroke(); }
    cx.lineCap = 'butt';
    // a little arrow into the doorway while there are pups out
    if (r.pups.some((p) => !p.home)) {
      const ay = y1 + 0.75 * u + Math.sin(clock * 4) * 4;
      cx.fillStyle = 'rgba(255,190,60,.85)'; cx.beginPath(); cx.moveTo(SX(0), ay - 0.35 * u); cx.lineTo(SX(0) - 0.3 * u, ay + 0.05 * u); cx.lineTo(SX(0) + 0.3 * u, ay + 0.05 * u); cx.closePath(); cx.fill();
    }
    // pups
    for (const p of r.pups) {
      if (p.under) continue;
      const v = Math.hypot(p.vx, p.vy), ang = v > 0.15 ? Math.atan2(p.vy, p.vx) : (p.ang || -Math.PI / 2);
      p.ang = ang;
      topSeal(cx, SX(p.x), SY(p.y), T.pupR * u * 1.3, ang, true, clock * (4 + v * 3) + p.id);
    }
    // splashes
    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i]; s.t += dt; if (s.t > 0.7) { splashes.splice(i, 1); continue; }
      cx.strokeStyle = 'rgba(255,255,255,' + (1 - s.t / 0.7) + ')'; cx.lineWidth = 3;
      cx.beginPath(); cx.arc(SX(s.x), SY(s.y), (0.3 + s.t * 1.2) * u, 0, Math.PI * 2); cx.stroke();
    }
    // the seal (and the spot it is heading for)
    const s = r.seal;
    if (s.tx != null) { cx.strokeStyle = 'rgba(43,58,85,.35)'; cx.lineWidth = 2; cx.setLineDash([4, 5]); cx.beginPath(); cx.arc(SX(s.tx), SY(s.ty), 0.5 * u, 0, Math.PI * 2); cx.stroke(); cx.setLineDash([]); }
    const sv = Math.hypot(s.vx, s.vy); if (sv > 0.2) s.ang = Math.atan2(s.vy, s.vx);
    // the scare ring, faint, so the player can learn how close is close
    cx.strokeStyle = 'rgba(255,120,90,.22)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(SX(s.x), SY(s.y), T.scare * u, 0, Math.PI * 2); cx.stroke();
    topSeal(cx, SX(s.x), SY(s.y), T.mumR * u * 1.2, s.ang == null ? -Math.PI / 2 : s.ang, false, clock * (3 + sv));
    // litter count
    const home = r.pups.filter((p) => p.home).length;
    cx.save(); cx.font = '600 ' + Math.max(15, Math.min(20, u * 0.5)) + 'px DynaPuff, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillStyle = '#1d3557'; cx.fillText(home + ' / ' + r.pups.length, SX(0), SY(d.depth * 0.45)); cx.restore();
    fx.draw(cx, dt);
  }
  function handle(e) {
    if (e.kind === 'home') { A.play('pop'); K.score(r.score); fx.text('+1', SX(e.x), SY(e.y) - 10, '#fff'); K.beat('home'); }
    else if (e.kind === 'litter') { A.play('sparkle'); K.score(r.score); K.big(tr('All home! +{0}', e.bonus), 0.9); }
    else if (e.kind === 'wave') { if (e.holes) K.beat('holes'); }
    else if (e.kind === 'dunk') { A.play('splash'); splashes.push({ x: e.x, y: e.y, t: 0 }); K.beat('dunk'); }
    else if (e.kind === 'up') { A.play('bubble'); splashes.push({ x: e.x, y: e.y, t: 0.2 }); }
    else if (e.kind === 'over') K.over(tr('Time is up!'));
  }

  const game = {
    label: 'Points', label2: 'Time', hint: '',
    view: () => view,
    peek: () => r && { mode: r.mode, score: r.score, wave: r.wave, home: r.home, left: r.left, H: r.H, seal: Object.assign({}, r.seal), pups: r.pups.map((p) => ({ x: p.x, y: p.y, home: p.home, under: p.under })), holes: r.holes.slice(), door: r.door },
    /* From the field to the screen, for tests and screenshots. */
    screenOf: (x, y) => ({ x: SX(x), y: SY(y) }),
    start() {
      if (!view) { view = CK.view('#cfe6f5', '#f4f9fc'); bd = CK.board('roundup'); fx = CK.fx(); }
      bd.show(true); bd.fit(); layout();
      r = run({ mum: G.mumMode, height: lay.H }); clock = 0; finger = null; splashes = []; fx.clear();
      K.score(0, true); K.time(r.T.time); K.hint('');
    },
    stop() { bd.show(false); r = null; finger = null; },
    go() {},
    tutSpot(key) { if (key !== 'start' || !r || !lay) return null; return { spot: { x: SX(r.seal.x), y: SY(r.seal.y) } }; },
    pointer(type, x, y) {
      if (!r || !lay) return;
      if (type === 'up') { finger = null; r.aim(null); return; }
      if (type === 'down') finger = true;
      if (finger) r.aim(Math.max(-T.width / 2, Math.min(T.width / 2, FX(x))), Math.max(0, Math.min(r.H, FY(y))));
    },
    key() {},
    update(dt, playing) {
      if (!r) return;
      if (playing) {
        if (keys.size) {   // arrow keys or WASD on a computer: aim a little ahead of the seal
          const dx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0), dy = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
          r.aim(r.seal.x + dx * 1.2, r.seal.y + dy * 1.2);
        } else if (!finger && r.seal.tx != null && keysUsed) { r.aim(null); keysUsed = false; }
        r.step(Math.min(dt, 0.05));
        while (r.events.length) handle(r.events.shift());
        K.time(Math.ceil(r.left));
      }
      draw(playing ? dt : 0);
    },
  };
  const keys = new Set(); let keysUsed = false;
  const KEY = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down' };
  window.addEventListener('keydown', (e) => { const k = KEY[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (G.active === 'roundup' && k) { e.preventDefault(); keys.add(k); keysUsed = true; } });
  window.addEventListener('keyup', (e) => { const k = KEY[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) keys.delete(k); });
  G.ext.roundup = game;
  Object.assign(G.TUTORIALS, {
    roundup: {
      start: { do: 'tap', demo: 'swipe', at: 'bottom', lines: ['Put your finger down and drag: {seal} follows it. The pups shy away from {seal}.', 'Herd them up through the doorway into the den at the top.'] },
      home: { at: 'bottom', lines: ['One home! Bring the whole litter in for 2 extra points, then a bigger litter comes out.'] },
      holes: { at: 'bottom', lines: ['Ice holes! A pup that slides into one pops up somewhere else, so steer them round.'] },
      dunk: { at: 'bottom', lines: ['Splash! The pups slide on the ice, so push gently near the holes.'] },
    },
  });
})(typeof window !== 'undefined' ? (window.PN = window.PN || {}) : (globalThis.PN = globalThis.PN || {}));
