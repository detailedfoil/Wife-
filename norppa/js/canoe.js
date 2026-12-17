/* Pikku Norppa: Seal Canoe (developer mode, December 2026).
   Two seals in one wooden canoe paddle down an endless river. The left paddle turns the canoe right, the right paddle turns it
   left, both together go straight, and strokes made at the same moment (in sync) push harder. Leave the paddles alone and the
   current carries you downstream. The canoe has momentum and turns with weight, so it keeps gliding and keeps turning a little.
   The rules live in PN.CanoeSim, which draws nothing, so tools/clinic/canoe_sim_check.cjs can test the handling in node.
   The 3D game is PN.Games.ext.canoe. On your own you hold both paddles: two halves of the screen, or A/D and the arrow keys. */
(function (PN) {
  'use strict';
  const PI = Math.PI;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function mulberry(seed) {                  // the same small random numbers on every phone
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  /* ================= the river =================
     The river runs down the y axis (metres downstream); its middle wanders sideways (cx) and its half width (hw) changes, so
     there is never a loop or a dead end. Control points every SEG metres, joined with smooth curves. Bands by distance:
     a calm lake, then narrower, then logs, rocks and ice, then rapids, then winding with a bit of everything. */
  const SEG = 12;
  const BANDS = [
    { from: 0, name: 'lake', hw: 6.8, wob: 1.0, cur: 0.9, wind: 0 },
    { from: 100, name: 'narrow', hw: 4.7, wob: 3.0, cur: 1.2, wind: 0 },
    { from: 250, name: 'obstacles', hw: 5.4, wob: 2.4, cur: 1.5, wind: 0 },
    { from: 500, name: 'rapids', hw: 4.5, wob: 2.0, cur: 3.0, wind: 0 },
    { from: 750, name: 'winding', hw: 4.9, wob: 1.2, cur: 2.0, wind: 6 },
  ];
  /* The river runs ever faster the further you go (owner, 6 Dec): the start is as before, it builds from 200 m, is really quick by
     1000 m and keeps getting a little quicker after that. Metres a second added to the band's current. */
  const RUSH = (y) => 7 * smooth(200, 1000, y) + Math.min(4, Math.max(0, y - 1000) * 0.004);
  const bandAt = (y) => { let i = 0; while (i + 1 < BANDS.length && y >= BANDS[i + 1].from) i++; return i; };
  function blend(y, key) {                   // changes smoothly over the first 30 m of each band
    const i = bandAt(y), b = BANDS[i], p = BANDS[Math.max(0, i - 1)];
    return lerp(p[key], b[key], smooth(b.from, b.from + 30, y));
  }
  function catmull(p0, p1, p2, p3, t) {
    return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  }
  /* What is in the water, by band: obstacles per 12 m stretch, the kinds and how likely each is, and fish per stretch. */
  const STUFF = [
    { obs: 1.0, kinds: { ice: 0.6, rock: 0.4 }, fish: 0.6 },     // owner 17 Dec: the lake is no longer empty
    { obs: 1.0, kinds: { rock: 0.6, ice: 0.4 }, fish: 0.55 },
    { obs: 1.3, kinds: { log: 0.35, rock: 0.4, ice: 0.25 }, fish: 0.6 },
    { obs: 1.4, kinds: { rock: 0.8, log: 0.2 }, fish: 0.5 },
    { obs: 1.3, kinds: { rock: 0.45, log: 0.3, ice: 0.25 }, fish: 0.55 },
  ];
  const CLEAR = 1.45;                        // how far every obstacle keeps from the safe line (the canoe is 0.84 wide)
  function River(seed) {
    const r = mulberry(seed), r2 = mulberry(seed ^ 0x9e3779b9), xs = [], ws = [], sl = [], segs = new Map();
    let walk = 0, phase = 0, nextId = 1;
    function grow() {
      const i = xs.length, y = i * SEG;
      if (y < 36) { xs.push(0); ws.push(BANDS[0].hw); sl.push(0); return; }      // the start is straight and wide
      const wob = blend(y, 'wob'), wind = blend(y, 'wind');
      walk = walk * 0.72 + (r() - 0.5) * 2 * wob;
      phase += 2 * PI * SEG / (105 + r() * 30);
      const prev = xs[i - 1];
      xs.push(clamp(walk + wind * Math.sin(phase), prev - 4.8, prev + 4.8));   // never steeper than about 1 in 2.5
      const w = blend(y, 'hw') + (r() - 0.5) * 1.0;
      ws.push(w);
      // the safe line: a way through that is always clear, wandering across the river but never quicker than a canoe can follow
      const room = Math.max(0, w - 1.7);
      sl.push(clamp(sl[i - 1] + (r2() - 0.5) * 2.4, -room, room));
    }
    function at(arr, y) {
      const f = y / SEG, i = Math.floor(f);
      while (xs.length < i + 4) grow();
      const g = (j) => arr[Math.max(0, j)];
      return catmull(g(i - 1), g(i), g(i + 1), g(i + 2), f - i);
    }
    const cx = (y) => at(xs, y), hw = (y) => at(ws, y), safe = (y) => at(xs, y) + at(sl, y);
    function pick(rng, kinds) { let v = rng(); for (const k in kinds) { v -= kinds[k]; if (v <= 0) return k; } return Object.keys(kinds)[0]; }
    /* Stretch i of the river: its obstacles, fish, and the odd surprise. Made the first time it is asked for, the same on every phone. */
    function seg(i) {
      if (segs.has(i)) return segs.get(i);
      const out = { obs: [], fish: [], wave: null, careful: false };
      segs.set(i, out);
      const y0 = i * SEG, yMid = y0 + SEG / 2;
      if (y0 < 24) return out;                       // a short quiet start
      const rng = mulberry((Math.imul(seed, 31) + Math.imul(i, 2654435761)) >>> 0), b = bandAt(yMid), st = STUFF[b];
      out.careful = b >= 2 && i % 13 === 7 && rng() < 0.7;     // now and then a tight stretch to steer through with care
      const carefulRun = out.careful || (b >= 2 && i % 13 === 8 && seg(i - 1).careful);
      const clear = carefulRun ? 1.2 : CLEAR;
      let n = Math.floor(st.obs + (carefulRun ? 2 : 0) + rng());
      const fits = (cs) => cs.every(([x, y, rad]) => Math.abs(x - safe(y)) > rad + clear && Math.abs(x - cx(y)) < hw(y) + 0.4
        && out.obs.every((o) => o.circles.every(([ox, oy, orad]) => Math.hypot(ox - x, oy - y) > orad + rad + 0.25)));
      for (let tries = 0; n > 0 && tries < 14; tries++) {
        const kind = pick(rng, st.kinds), y = y0 + rng() * SEG, across = (rng() * 2 - 1) * (hw(y) - 0.4);
        let o;
        if (kind === 'log') {                        // a fallen trunk reaching out from one bank
          const side = rng() < 0.5 ? -1 : 1, len = 2 + rng() * 1.8, ang = (rng() - 0.5) * 1.0;
          const x1 = cx(y) + side * (hw(y) + 0.3), dx = -side * Math.cos(ang), dy = Math.sin(ang), cs = [];
          for (let d = 0.25; d <= len; d += 0.45) cs.push([x1 + dx * d, y + dy * d, 0.28]);
          o = { kind, circles: cs, x1, y1: y, x2: x1 + dx * len, y2: y + dy * len };
        } else {
          const rad = kind === 'rock' ? 0.42 + rng() * 0.38 : 0.55 + rng() * 0.5;
          o = { kind, circles: [[cx(y) + across, y, rad]] };
          o.x = o.circles[0][0]; o.y = y; o.r = rad;
        }
        if (!fits(o.circles)) continue;
        o.id = nextId++; out.obs.push(o); n--;
      }
      let f = Math.floor(st.fish + rng() * 0.9);
      for (let tries = 0; f > 0 && tries < 8; tries++) {
        const y = y0 + rng() * SEG, x = rng() < 0.55 ? safe(y) : cx(y) + (rng() * 2 - 1) * (hw(y) - 0.9);
        if (!out.obs.every((o) => o.circles.every(([ox, oy, orad]) => Math.hypot(ox - x, oy - y) > orad + 0.7))) continue;
        out.fish.push({ id: nextId++, x, y, got: false }); f--;
      }
      if (b >= 3 && !carefulRun && rng() < 0.09) out.wave = { y: yMid, side: rng() < 0.5 ? -1 : 1, done: false };   // a big wave rolls in from one side
      return out;
    }
    return {
      cx, hw, safe, seg, SEG,
      cur: (y) => { y = Math.max(300, y); return blend(y, 'cur') + RUSH(y); },   // owner 17 Dec: the river starts at the speed it has at 300 m
      curBand: (y) => blend(Math.max(0, y), 'cur'),  // the band's own current, without the build-up (for the look of the water)
      band: (y) => bandAt(Math.max(0, y)),
      dir(y) { const d = at(xs, y + 1) - at(xs, y - 1), n = Math.hypot(d, 2); return [d / n, 2 / n]; },   // downstream, as [x, y]
    };
  }

  /* ================= the canoe =================
     A stroke pushes for POWER seconds. Each paddle needs RECOVER seconds to give a full stroke (mashing gives weak ones, slower
     overall than a steady rhythm, and nothing at all inside COOL). A stroke on its own pushes at LONE strength and turns the canoe (left paddle: right turn).
     Two strokes from different paddles within the sync window pair up: their turning cancels and both push at SYNC strength.
     Water drag works on the speed through the water (the current moves the water), and is far stronger sideways than forward
     (the keel), which is what makes the canoe carve round a turn instead of skidding. */
  const C = {
    STEP: 1 / 60, COOL: 0.15, RECOVER: 0.55, POWER: 0.28, THRUST: 1.38, LONE: 0.85, SYNC: 1.35, TURN: 1.6, SIDE: 2.6, WIN: 0.13,
    KF: 0.42, KQ: 0.0175, KL: 3.2, CARVE: 8, KW: 2.3, HALF: 1.4, BEAM: 0.42,
  };
  function make(seed, opts) {
    opts = opts || {};
    const s = {
      C, river: River((seed >>> 0) || 1), t: 0, x: 0, y: 4, vx: 0, vy: 0, h: 0, w: 0, startY: 4,
      last: [-9, -9], strokes: [], win: opts.win || C.WIN,
      streak: 0, best: 0, pairs: 0, count: 0, dist: 0, boost: 0, bankT: 0, events: [],
      lives: opts.lives || 3, imm: 0, fish: 0, over: false, careful: -1, ghost: !!opts.ghost,
    };
    s.prev = { x: s.x, y: s.y, h: s.h };
    return s;
  }
  function pairUp(s, a, b) {
    const fx = Math.sin(s.h), fy = Math.cos(s.h);
    [a, b].forEach((k) => {
      const top = (C.SYNC - k.mul) * k.given;            // the part already pushed gets the sync strength too
      s.vx += fx * top; s.vy += fy * top;
      k.mul = C.SYNC;
      s.w -= k.spun; s.h -= k.turned;                    // and the bit of turning it started is taken back
      s.vx -= fy * k.slid; s.vy += fx * k.slid;
      k.yaw = 0; k.spun = 0; k.turned = 0; k.slid = 0;
    });
    a.mate = b; b.mate = a;
    s.pairs++; s.streak++; s.best = Math.max(s.best, s.streak); s.boost = 1;
    s.events.push({ type: 'sync', streak: s.streak });
  }
  /* A paddle stroke. pad 0 is the left paddle, 1 the right. t is when it was pressed (on the sim's clock); now if left out.
     Returns null when that paddle is still too soon after its last stroke. */
  function stroke(s, pad, t) {
    if (s.over) return null;
    if (t == null || t > s.t) t = s.t;
    if (t - s.last[pad] < C.COOL) return null;
    const eff = s.last[pad] < -5 ? 1 : clamp(Math.pow((t - s.last[pad]) / C.RECOVER, 1.5), 0.2, 1);   // a steady stroke every RECOVER seconds is fastest; mashing gives weak strokes
    s.last[pad] = t; s.count++;
    const k = { pad, t, eff, mul: C.LONE, yaw: pad ? -1 : 1, age: s.t - t, done: 0, given: 0, spun: 0, turned: 0, slid: 0, mate: null };
    const other = s.strokes.find((o) => o.pad !== pad && !o.mate && Math.abs(o.t - t) <= s.win);
    s.strokes.push(k);
    s.events.push({ type: 'stroke', pad, eff, sync: !!other });
    if (other) pairUp(s, other, k);
    return { sync: !!other, eff };
  }
  function step(s) {
    const dt = C.STEP, R = s.river;
    s.prev.x = s.x; s.prev.y = s.y; s.prev.h = s.h;
    s.t += dt;
    let fx = Math.sin(s.h), fy = Math.cos(s.h);
    const decay = Math.exp(-C.KW * dt);
    for (let i = s.strokes.length - 1; i >= 0; i--) {
      const k = s.strokes[i];
      k.age += dt;
      const p = (Math.min(k.age, C.POWER) - Math.min(k.done, C.POWER)) / C.POWER;   // the share of the push in this step (a late stroke catches up at once)
      k.done = k.age;
      if (p > 0) {
        const dv = C.THRUST * k.eff * p;
        s.vx += fx * dv * k.mul; s.vy += fy * dv * k.mul; k.given += dv;
        if (k.yaw) {
          const dw = k.yaw * C.TURN * k.eff * p; s.w += dw; k.spun += dw;
          const ds = k.yaw * C.SIDE * k.eff * p;       // and a lone stroke shoves the canoe sideways a little, away from the paddle
          s.vx += fy * ds; s.vy -= fx * ds; k.slid += ds;
        }
      }
      k.spun *= decay; k.turned += k.spun * dt;
      if (k.age > Math.max(C.POWER, s.win) + 0.02) {
        s.strokes.splice(i, 1);
        if (!k.mate && s.streak) { s.streak = 0; s.events.push({ type: 'break' }); }   // a stroke nobody matched ends the run of syncs
      }
    }
    // the river keeps the canoe pointing more or less downstream: past about 70 degrees it pushes the bow back round
    const d = R.dir(s.y), along = Math.atan2(d[0], d[1]);
    let rel = s.h - along; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    if (Math.abs(rel) > 1.2) s.w -= Math.sign(rel) * (Math.abs(rel) - 1.2) * 4 * dt;
    s.w *= decay;
    s.h += s.w * dt;
    if (s.h > PI) s.h -= 2 * PI; else if (s.h < -PI) s.h += 2 * PI;
    fx = Math.sin(s.h); fy = Math.cos(s.h);
    const cur = R.cur(s.y), ux = d[0] * cur, uy = d[1] * cur;
    let rx = s.vx - ux, ry = s.vy - uy;
    { // owner 17 Dec: the keel carves, so speed through the water swings round to where the bow points (a turn moves the canoe across, not just spins it)
      const sp = Math.hypot(rx, ry);
      if (sp > 0.05) {
        let a = Math.atan2(rx, ry), e = Math.atan2(Math.sin(s.h - a), Math.cos(s.h - a));
        if (Math.abs(e) < 1.4 && Math.abs(rel) < 1.1) { a += e * Math.min(1, C.CARVE * dt); rx = Math.sin(a) * sp; ry = Math.cos(a) * sp; s.vx = ux + rx; s.vy = uy + ry; }
      }
    }
    const rf = rx * fx + ry * fy, rl = rx * fy - ry * fx;              // through the water: forward, and sideways (to the right)
    const af = C.KF * rf + C.KQ * rf * Math.abs(rf), al = C.KL * rl;
    s.vx -= (fx * af + fy * al) * dt; s.vy -= (fy * af - fx * al) * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.boost = Math.max(0, s.boost - dt);
    s.bankT = Math.max(0, s.bankT - dt);
    banks(s, fx, fy);
    s.imm = Math.max(0, s.imm - dt);
    things(s, fx, fy);
    if (!s.ghost && !s.over) s.dist = Math.max(s.dist, s.y - s.startY);   // online, the guest's distance comes from the host
  }
  /* The banks: the bow, the stern and the middle are kept inside the water; a bump bounces the canoe off and turns it away. */
  function banks(s, fx, fy) {
    const R = s.river;
    let hit = 0, side = 0;
    for (const [ox, oy, pad] of [[fx * C.HALF, fy * C.HALF, 0.25], [-fx * C.HALF, -fy * C.HALF, 0.25], [0, 0, 0.25 + C.BEAM]]) {
      const px = s.x + ox, py = s.y + oy, d = px - R.cx(py), lim = R.hw(py) - pad;
      if (Math.abs(d) <= lim) continue;
      const sd = Math.sign(d), over = Math.abs(d) - lim;
      s.x -= sd * over;
      const vn = s.vx * sd;                              // speed into the bank
      if (vn > 0) {
        const J = vn * 1.3;
        s.vx -= sd * J;
        s.w -= oy * sd * J * 0.35;                       // an end that hits swings away
        if (vn > 0.5) { s.vy *= 0.92; }
        if (vn > hit) { hit = vn; side = sd; }
      }
    }
    if (hit > 0.6 && s.bankT <= 0) { s.bankT = 0.4; s.events.push({ type: 'bank', side, hard: hit }); }
  }
  /* Obstacles, fish and waves near the canoe. The canoe is a line from stern to bow, BEAM wide. Hitting something costs a life
     (then a moment of safety, IMM seconds, when bumps only bounce); the last life ends the run. A run has one life (owner, 6 Dec:
     one crash and the trip is over), so any crash ends it; opts.lives can still give more. Fish are caught by sailing over them. */
  const IMM = 2;
  function things(s, fx, fy) {
    const R = s.river, ax = s.x - fx * C.HALF, ay = s.y - fy * C.HALF, bx = s.x + fx * C.HALF, by = s.y + fy * C.HALF;
    const near = (px, py) => {                       // the closest point on the canoe's middle line
      let k = ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / (4 * C.HALF * C.HALF);
      k = clamp(k, 0, 1);
      return [ax + (bx - ax) * k, ay + (by - ay) * k];
    };
    const i0 = Math.floor((s.y - 4) / SEG), i1 = Math.floor((s.y + 4) / SEG);
    for (let i = i0; i <= i1; i++) {
      const sg = R.seg(i);
      if (sg.careful && s.careful !== i && Math.abs(s.y - i * SEG) < 4) { s.careful = i; s.events.push({ type: 'careful' }); }
      if (sg.wave && !sg.wave.done && s.y >= sg.wave.y) {
        sg.wave.done = true;
        const d = R.dir(s.y), push = 2.6 * sg.wave.side;   // across the river
        s.vx += d[1] * push; s.vy -= d[0] * push; s.w += 0.5 * sg.wave.side;
        s.events.push({ type: 'wave', side: sg.wave.side });
      }
      for (const f of sg.fish) {
        if (f.got || s.ghost) continue;
        const [qx, qy] = near(f.x, f.y);
        if (Math.hypot(f.x - qx, f.y - qy) < 0.8) { f.got = true; s.fish++; s.events.push({ type: 'fish', id: f.id, x: f.x, y: f.y }); }
      }
      if (s.over) continue;
      for (const o of sg.obs) for (const [ox, oy, rad] of o.circles) {
        if (o.sunk) continue;                        // knocked under after a hit, so the canoe can't get stuck on it
        const [qx, qy] = near(ox, oy), dx = qx - ox, dy = qy - oy, d = Math.hypot(dx, dy) || 0.001, lim = rad + C.BEAM;
        if (d >= lim) continue;
        const nx = dx / d, ny = dy / d;
        s.x += nx * (lim - d); s.y += ny * (lim - d);
        const vn = s.vx * nx + s.vy * ny;
        if (vn < 0) { s.vx -= 1.3 * vn * nx; s.vy -= 1.3 * vn * ny; }
        const ox2 = qx - s.x, oy2 = qy - s.y;
        s.w -= (ox2 * ny - oy2 * nx) * 0.6;          // a knock at one end swings the canoe round
        if (s.ghost) { if (s.imm <= 0) o.sunk = true; continue; }   // the friend's copy: the host will count this hit, so sink it here at once too
        if (s.imm > 0) continue;
        s.lives--; s.imm = IMM; s.vx *= 0.55; s.vy *= 0.55; s.streak = 0;
        o.sunk = true;
        s.events.push({ type: 'hit', kind: o.kind, id: o.id, x: ox, y: oy, lives: s.lives });
        if (s.lives <= 0) { s.over = true; s.strokes.length = 0; s.events.push({ type: 'over' }); }
      }
    }
  }
  const speed = (s) => Math.hypot(s.vx, s.vy);
  PN.CanoeSim = { C, BANDS, STUFF, IMM, River, make, stroke, step, speed };

  if (typeof THREE === 'undefined' || !PN.Games || !PN.Games.kit3d) return;

  /* ================= the 3D game ================= */
  const T = THREE, U = PN.U, W = PN.World, A = PN.Audio, tr = PN.L, G = PN.Games, K = G.kit, Sim = PN.CanoeSim;
  const CH = 24;                                   // the banks are built in pieces this long
  const STROKE_T = 0.55;                           // how long a paddle's swing takes on screen
  const FISH_PTS = 10;
  const BAND_SAY = ['', 'The river narrows', 'Logs and rocks ahead!', 'Rapids!', 'Winding river'];

  const canoe = (() => {
    let view = null, sim = null, acc = 0, going = false, clock = 0, seed = 1;
    let boat = null, hull = null, shadow = null, bilge = null, bilgeFoam = null, lid = null, sloshT = 0, water = null, flow = 0, puffs = null;
    const seals = [null, null], holders = [], paddles = [], anim = [{ t: 9, entered: true }, { t: 9, entered: true }];
    const chunks = new Map(), firPool = [], rings = [];
    const cam = { yaw: 0, x: 0, z: 0, ready: false };
    let sink = 0, foamT = 0, shake = 0, roll = 0, rollV = 0, pitch = 0, idle = 0, band = 0, syncPts = 0, shown = '', wakeT = 0;
    let hud = null, padEls = [], streakEl = null, livesEl = null, tut = { left: 0, right: 0, both: false };
    let bankMat = null;

    /* ---------- pictures painted once ---------- */
    function waterTex() {
      const t = U.tex(256, 256, (c, w, h) => {
        const r = U.rng(4471);
        c.fillStyle = '#4d93a7'; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 26; i++) {                 // soft deeper and lighter patches
          const x = r() * w, y = r() * h, rad = 20 + r() * 50;
          for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
            const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rad);
            g.addColorStop(0, i % 2 ? 'rgba(38,104,128,0.22)' : 'rgba(120,186,196,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
            c.fillStyle = g; c.fillRect(x + dx - rad, y + dy - rad, rad * 2, rad * 2);
          }
        }
        for (let i = 0; i < 34; i++) {                 // faint glints drawn along the flow
          const x = r() * w, y = r() * h, len = 8 + r() * 18, bend = (r() - 0.5) * 8;
          c.strokeStyle = i % 5 ? 'rgba(214,240,240,0.16)' : 'rgba(255,255,255,0.3)';
          c.lineWidth = 1 + r() * 2; c.lineCap = 'round';
          for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
            c.beginPath(); c.moveTo(x + dx, y + dy); c.quadraticCurveTo(x + dx + bend, y + dy + len / 2, x + dx, y + dy + len); c.stroke();
          }
        }
      });
      t.wrapS = t.wrapT = T.RepeatWrapping;
      return t;
    }
    // A repeating strip of painted water. Red and green hold the two tones
    // of the current, blue holds the little paired brush strokes.
    const WATER_REPEAT = 28;
    function riverPaint() {
      const tex = U.tex(512, 1024, (c, w, h) => {
        const rand = U.rng(7381);
        c.fillStyle = 'black'; c.fillRect(0, 0, w, h);
        c.globalCompositeOperation = 'lighter';
        c.lineCap = 'round';
        // Wrap the artwork at the ends of the strip. The sides end under the banks.
        function stamp(x, y, draw) {
          for (const dy of [-h, 0, h]) {
            c.save(); c.translate(x, y + dy); draw(); c.restore();
          }
        }
        for (let i = 0; i < 92; i++) {
          const rx = 26 + rand() * 63, ry = 8 + rand() * 25, skew = rand() * .5 - .25;
          c.fillStyle = i % 2 ? '#ff0000' : '#00ff00';
          stamp(rand() * w, rand() * h, () => {
            c.rotate(skew); c.scale(rx, ry);
            c.beginPath(); c.moveTo(-1, 0);
            c.bezierCurveTo(-1, -.8, -.5, -1.2, .08, -.76);
            c.bezierCurveTo(.5, -.5, 1, -.85, 1, 0);
            c.bezierCurveTo(1, .55, .25, .4, -.1, .82);
            c.bezierCurveTo(-.53, 1.2, -1, .74, -1, 0);
            c.fill();
          });
        }
        for (let j = 0; j < 13; j++) for (let i = 0; i < 5; i++) {
          const x = (i + .2 + rand() * .6) * w / 5, y = (j + rand()) * h / 13;
          const len = 13 + 23 * rand(), bend = 3 + 6 * rand(), pair = rand() < .52;
          c.lineWidth = 2.3 + rand() * 1.7;
          c.strokeStyle = rand() < .25 ? '#0000ff' : '#00008c';
          stamp(x, y, () => {
            c.beginPath(); c.moveTo(-len * .5, 0);
            c.quadraticCurveTo(-len * .1, bend, len * .5, 0); c.stroke();
            if (pair) {
              c.lineWidth *= .76; c.beginPath(); c.moveTo(0, 11);
              c.quadraticCurveTo(len * .2, 13, len * .38, 10); c.stroke();
            }
          });
        }
      });
      tex.colorSpace = T.NoColorSpace;
      tex.wrapT = T.RepeatWrapping;
      return tex;
    }

    // Reflect only the large shapes. Each channel holds one flat wash of
    // colour (cool shadow, snow, wood), so there is no second lighting pass.
    function riverReflections(sc) {
      const target = new T.WebGLRenderTarget(256, 448);
      const layer = new T.Scene(), pool = [];
      layer.background = new T.Color(0);
      layer.scale.y = -1;
      layer.position.y = 2 * water.position.y;
      water.material.uniforms.reflections.value = target.texture;
      function wash(r, g, b, fir = false) {
        return new T.ShaderMaterial({
          side: T.DoubleSide, vertexColors: fir,
          uniforms: { tint: { value: new T.Vector3(r, g, b) }, surface: { value: water.position.y } },
          vertexShader: `
            varying vec3 ink;
            varying float height;
            uniform vec3 tint;
            uniform float surface;
            void main() {
              vec4 p = vec4(position, 1.);
              ink = tint;
              #ifdef USE_INSTANCING
                p = instanceMatrix * p;
                ink = mix(tint, vec3(0.,.62,0.), smoothstep(.25,.65,color.g));
              #endif
              p = modelMatrix * p;
              height = surface - p.y;
              gl_Position = projectionMatrix * viewMatrix * p;
            }`,
          fragmentShader: `
            varying vec3 ink;
            varying float height;
            void main() {
              if (height < 0.) discard;
              gl_FragColor = vec4(ink, 1.);
            }`
        });
      }
      const dark = wash(1,0,0), snow = wash(0,1,0), wood = wash(0,0,1);
      const pine = wash(.9,0,0,true), bank = wash(0,.64,0);
      // The reflection needs only the outline of each snowy tier. Draw the
      // whole stretch of forest in one batch, without all the individual boughs.
      const profile = [new T.Vector2(.07,0)], shades = [.1];
      for (let i = 0; i < 4; i++) {
        const y = .28 + i*.35, r = .53 - i*.087;
        profile.push(new T.Vector2(r,y), new T.Vector2(r*.94,y+.17), new T.Vector2(.01,y+.63));
        shades.push(.1,.35,.95);
      }
      const tree = new T.LatheGeometry(profile, 7);
      const tint = new T.BufferAttribute(new Float32Array(tree.attributes.position.count * 3), 3);
      for (let i = 0; i < tint.count; i++) tint.setY(i, shades[i % shades.length]);
      tree.setAttribute('color', tint);
      const trees = new T.InstancedMesh(tree, pine, 18 * (1 + Math.ceil(80 / CH)));
      trees.frustumCulled = false; layer.add(trees);
      let used = 0;
      // Share geometry and the current pose. These meshes never own game objects.
      function reflect(m, mat) {
        if (!pool[used]) {
          const copy = new T.Mesh(m.geometry, mat);
          copy.matrixAutoUpdate = false;
          layer.add(copy); pool.push(copy);
        }
        const copy = pool[used++];
        copy.visible = true; copy.geometry = m.geometry; copy.material = mat;
        copy.matrix.copy(m.matrixWorld);
      }
      sc.onBeforeRender = (renderer, scene, camera) => {
        const aspect = camera.aspect;
        const w = Math.max(1, Math.round(448 * Math.min(1, aspect)));
        const h = Math.max(1, Math.round(448 * Math.min(1, 1/aspect)));
        target.setSize(w, h);
        used = 0;
        trees.count = 0;
        for (const [k, ch] of chunks) {
          if ((k+1)*CH < sim.y-10 || k*CH > sim.y+70) continue;
          for (let j = 0; j < ch.meshes.length; j += 2) reflect(ch.meshes[j], bank);
          for (const f of ch.firs) {
            if (-f.position.z < sim.y-10 || -f.position.z > sim.y+70) continue;
            trees.setMatrixAt(trees.count++, f.matrixWorld);
          }
        }
        trees.instanceMatrix.needsUpdate = true;
        for (const m of shownThings.values()) {
          const kind = m.userData.kind;
          if (!m.visible || kind === 'fish' || Math.abs(m.position.z + sim.y) > 48) continue;
          reflect(m.children[0], kind === 'log' ? wood : kind === 'ice' ? snow : dark);
          if (kind === 'rock') reflect(m.children[1], snow);
        }
        if (boat.visible) {
          reflect(hull.children[0], wood);
          for (const s of seals) { reflect(s.body, dark); reflect(s.head, dark); }
          for (const p of paddles) for (const m of p.lean.children) if (m.isMesh) reflect(m, wood);
        }
        for (let i = used; i < pool.length; i++) pool[i].visible = false;
        const previous = renderer.getRenderTarget();
        try {
          renderer.setRenderTarget(target);
          renderer.render(layer, camera);
        } finally {
          renderer.setRenderTarget(previous);
        }
      };
    }

    function riverMaterial() {
      return new T.ShaderMaterial({
        uniforms: {
          ...T.UniformsUtils.clone(T.UniformsLib.fog),
          current:{value:0}, seconds:{value:0}, rapids:{value:0}, paint:{value:riverPaint()}, reflections:{value:null}
        },
        fog: true,
        vertexShader: `
          #include <fog_pars_vertex>
          varying vec2 river;
          varying vec4 clip;
          void main() {
            river = uv;
            vec4 mvPosition = modelViewMatrix * vec4(position,1.);
            gl_Position = projectionMatrix * mvPosition;
            clip = gl_Position;
            #include <fog_vertex>
          }`,
        fragmentShader: `
          #include <fog_pars_fragment>
          varying vec2 river;
          varying vec4 clip;
          uniform float current, seconds, rapids;
          uniform sampler2D paint, reflections;
          void main() {
            // One metre-based current for the colour patches and ripple marks.
            vec2 p = vec2(river.x * .7 + .5, river.y - current);
            float phase = 6.2831853 * p.y;
            float roll = sin(phase * 4. + seconds * .7 + 9. * p.x);
            float curl = sin(phase * 11. + 14. * p.x + roll);
            p.x += .012 * roll + .005 * curl;
            p.y += .004 * sin(19. * p.x + phase * 3. + seconds * .9);
            vec3 ink = texture2D(paint, p).rgb;
            // Flat blue pools, turquoise shallows and a scalloped waterline.
            float edge = abs(river.x) * 1.4;
            float shore = edge + .048 * roll + .029 * curl;
            vec3 col = mix(vec3(.044,.32,.51), vec3(.085,.49,.63), smoothstep(.04,.84,edge));
            col += (ink.g - ink.r) * vec3(.015,.046,.046);
            col = mix(col,vec3(.15,.62,.69),smoothstep(.76,.79,shore));
            col = mix(col,vec3(.34,.79,.81),smoothstep(.88,.90,shore));
            col = mix(col,vec3(.81,.97,1.),smoothstep(.937,.951,shore + .018*curl));
            // Short horizontal breaks ripple through the reflected shapes.
            vec2 screen = .5 + .5 * clip.xy / clip.w;
            float band = sin(phase * 35. + curl + .7 * roll);
            float wobble = sin(phase * 16. + seconds * 1.5 + 2. * curl + p.x * 83.);
            vec2 drift = vec2(.009 * band + .005 * wobble, .0036 * wobble + .002 * curl);
            drift *= clamp(13. / clip.w, .22, 1.);
            vec3 mirror = texture2D(reflections, screen + drift).rgb;
            float glaze = (.77 + .23 * band) * (1. - .2 * rapids) * (1. - smoothstep(38.,58.,clip.w));
            col = mix(col, vec3(.008,.075,.145), .55 * glaze * mirror.r);
            col = mix(col, vec3(.63,.89,.97), .41 * glaze * mirror.g);
            col = mix(col, vec3(.12,.084,.078), .55 * glaze * mirror.b);
            float marks = ink.b * (.45 + .14*roll + .19*rapids);
            col = mix(col,vec3(.83,.99,1.),marks);
            gl_FragColor = vec4(col,1.);
            #include <colorspace_fragment>
            #include <fog_fragment>
          }`
      });
    }

    // Water coordinates are measured along the river and across its width.
    // Use fixed metre rows so moving the camera never drags the texture.
    let anchor = null, arc = 0;
    const ROWS = 136, breakers = [];
    function riverSurface(R, y, dt) {
      const base = Math.floor(y) - 32;
      if (base !== anchor) {
        const distance = i => Math.hypot(1, R.cx(i + 1) - R.cx(i));
        if (anchor == null || Math.abs(base - anchor) > ROWS) { anchor = base; arc = 0; }
        while (anchor < base) arc += distance(anchor++);
        while (anchor > base) arc -= distance(--anchor);
        const { position, uv } = water.geometry.attributes;
        let along = arc;
        for (let j = 0; j <= ROWS; j++) {
          const at = base + j, centre = R.cx(at), width = R.hw(at);
          const row = 2 * (ROWS - j);
          // PlaneGeometry's local +Y points downstream after the X rotation.
          for (let i = 0; i < 2; i++) {
            const side = i ? 1 : -1;
            position.setXYZ(row + i, centre + side * width * 1.4, j, 0);
            uv.setXY(row + i, side, along / WATER_REPEAT);
          }
          along += distance(at);
        }
        water.position.z = -base;
        position.needsUpdate = uv.needsUpdate = true;
      }
      flow = (flow + R.cur(y) * dt) % WATER_REPEAT;
      water.material.uniforms.current.value = flow / WATER_REPEAT;
      water.material.uniforms.seconds.value = clock;
    }

    // A following wave overtakes the stern, reaches the centre at the
    // existing shove, then runs out ahead of the bow.
    let rearView = 0;
    const SLICES = 64, drop = new T.Object3D();
    let sprayGeo, sprayMat;
    const profile = [
      // metres from lip, height, colour
      [-1.65, 0, 0x5399ac], [-1.05, .065, 0x3289a2], [-.52, .23, 0x18829f],
      [-.25, .55, 0x34bfd0], [-.14, .76, 0xa5f3ef], [-.08, .84, 0xffffff],
      [.08, .87, 0xffffff], [.24, .73, 0xcbf9ff], [.45, .46, 0x52c2cf],
      [.78, .24, 0x78d8db], [1.6, 0, 0x5399ac],
    ].map(([offset, height, colour]) => ({offset, height, colour: new T.Color(colour)}));
    function buildBreaker(sc) {
      if (!sprayGeo) {
        sprayGeo = new T.IcosahedronGeometry(1, 0);
        sprayMat = notInBoat(new T.MeshBasicMaterial({color: 0xefffff}));
      }
      const geo = new T.PlaneGeometry(1, 1, SLICES, profile.length - 1);
      const colors = new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 4), 4);
      geo.setAttribute('color', colors);
      const mat = notInBoat(new T.MeshBasicMaterial({ vertexColors: true, transparent: true,
        depthWrite: false, side: T.DoubleSide }));
      const mesh = new T.Mesh(geo, mat);
      mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 3;
      sc.add(mesh);
      const spray = new T.InstancedMesh(sprayGeo, sprayMat, SLICES);
      spray.frustumCulled = false;
      mesh.add(spray);
      breakers.push(mesh);
    }
    function drawBreakers(R, y, x, heading, dt) {
      const fx = Math.sin(heading), fy = Math.cos(heading);
      let count = 0, warning = 0;
      for (let i = Math.floor((y - 15) / SEG); i <= Math.floor((y + 20) / SEG); i++) {
        const wave = R.seg(i).wave;
        if (!wave) continue;
        const gap = wave.y - y;
        if (gap < -15 || gap > 20 || (wave.done && gap > .5)) continue;
        const mesh = breakers[count++], {position, color} = mesh.geometry.attributes;
        const strength = smooth(0, 7, 20 - gap) * smooth(0, 11, gap + 15);
        warning = Math.max(warning, smooth(0, 8, 20-gap) * smooth(0, 6, gap+6));
        mesh.visible = true;
        const spray = mesh.children[0];
        spray.count = 0;
        mesh.material.opacity = strength * .94;
        const lateral = clamp((x - R.cx(y)) / R.hw(y), -1, 1);
        // Keep the warning in the short strip visible behind the stern.
        const behind = gap > 0 ? 2.2 * (1 - Math.exp(-gap / 4)) + gap * .105 : gap * .93;
        const tilt = 1.28 - .65 * smooth(0, 8, Math.abs(gap));
        const front = y - behind + wave.side * lateral * tilt * (1 - smooth(0, 7, Math.abs(gap)));
        for (let j = 0; j <= SLICES; j++) {
          const u = j * 2 / SLICES - 1, across = u * wave.side;
          const ripple = Math.sin(16 * across - clock * 6) + .48 * Math.sin(39 * across - clock * 9);
          const crest = front - across * tilt + .1 * ripple;
          // Split the crest at the hull even on devices without a stencil buffer.
          const dx = R.cx(crest) + u * R.hw(crest) - x, dy = crest - y;
          const reach = Math.max(0, Math.abs(dx * fx + dy * fy) - 1.25);
          const clear = smooth(.55, 1.45, Math.hypot(dx * fy - dy * fx, reach));
          const height = clear * strength * (1 - .24 * across + .09 * ripple) * smooth(0, .16, 1 - Math.abs(u));
          if (height > .1 && j % 3 !== 0) {
            const t = (clock * 2.3 + j * .618) % 1;
            drop.position.set(x + dx + wave.side * t * .26, height * (.82 + 1.35 * t * (1 - t)), -crest - t * .35);
            drop.scale.setScalar(height * Math.sin(t * PI) * (.026 + .024 * Math.sin(j * 8) ** 2));
            drop.updateMatrix();
            spray.setMatrixAt(spray.count++, drop.matrix);
          }
          for (let k = 0; k < profile.length; k++) {
            const p = profile[k], n = k * (SLICES + 1) + j;
            const at = crest - p.offset * (1 + ripple * .18);
            position.setXYZ(n, R.cx(at) + u * R.hw(at), -.032 + height * p.height, -at);
            const froth = (k === 4 || k === 7) ? smooth(-.6, 1, ripple) : 0;
            color.setXYZW(n, lerp(p.colour.r, 1, froth), lerp(p.colour.g, 1, froth), lerp(p.colour.b, 1, froth),
              smooth(0, .42, p.height) * smooth(0, .12, height));
          }
        }
        spray.instanceMatrix.needsUpdate = true;
        position.needsUpdate = color.needsUpdate = true;
      }
      rearView = U.damp(rearView, warning, 5, dt);
      while (count < breakers.length) breakers[count++].visible = false;
    }

    function plankTex(outside) {
      return U.tex(256, 256, (c, w, h) => {
        const r = U.rng(outside ? 77 : 78);
        c.fillStyle = outside ? '#b9774a' : '#e2b27e'; c.fillRect(0, 0, w, h);
        const n = 9;
        for (let i = 0; i < n; i++) {                  // strakes along the hull, each a slightly different wood
          const x0 = i * w / n, tone = r();
          c.fillStyle = outside ? `rgba(${120 + tone * 40},${62 + tone * 26},${32 + tone * 14},0.35)` : `rgba(${200 + tone * 30},${150 + tone * 30},${100 + tone * 20},0.35)`;
          c.fillRect(x0, 0, w / n, h);
          c.fillStyle = outside ? 'rgba(70,36,20,0.55)' : 'rgba(150,100,60,0.45)'; c.fillRect(x0, 0, 1.5, h);
          for (let k = 0; k < 7; k++) {                // grain
            c.strokeStyle = outside ? 'rgba(90,46,24,0.18)' : 'rgba(160,110,70,0.2)'; c.lineWidth = 1;
            const gx = x0 + r() * w / n; c.beginPath(); c.moveTo(gx, 0);
            for (let y = 0; y <= h; y += 16) c.lineTo(gx + Math.sin(y * 0.05 + k) * 2, y);
            c.stroke();
          }
        }
        if (outside) {                                 // a painted band under each gunwale
          for (const x of [0, w - 22]) { c.fillStyle = '#c4553f'; c.fillRect(x, 0, 22, h); }
          c.fillStyle = '#f4e7c8'; c.fillRect(22, 0, 3, h); c.fillRect(w - 25, 0, 3, h);
        }
      });
    }
    let blobTex = null;
    function blob() {
      if (!blobTex) blobTex = U.tex(64, 64, (c) => {
        const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, 'rgba(20,50,70,0.45)'); g.addColorStop(1, 'rgba(20,50,70,0)');
        c.fillStyle = g; c.fillRect(0, 0, 64, 64);
      });
      return blobTex;
    }

    /* ---------- the canoe ---------- */
    const LEN = 3.0;
    const bw = (u) => 0.43 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.4)), 0.55);   // half the beam along the length (u from -1 stern to 1 bow)
    const bot = (u) => -0.27 + 0.22 * Math.pow(Math.abs(u), 3.2);
    const top = (u) => 0.1 + 0.18 * Math.pow(Math.abs(u), 5);
    function hullPoint(u, phi, k) {                    // phi: -PI/2 the right gunwale, 0 the keel, PI/2 the left gunwale; k shrinks it inwards
      const s = Math.sin(phi), c = Math.cos(phi);
      return new T.Vector3(bw(u) * k * Math.sign(s) * Math.pow(Math.abs(s), 0.65), top(u) - (top(u) - bot(u)) * Math.pow(c, 1.6) * (k < 1 ? k : 1) + (k < 1 ? (1 - k) * 0.6 : 0), u * LEN / 2);
    }
    /* The hull's outline seen from above at height y (in the canoe's own space), k shrinks it a touch. */
    function outline(y, k, hole) {                   // hole: also cut out the same outline shrunk by this much (a ring along the edge)
      const right = [];
      for (let i = 0; i <= 40; i++) {
        const u = -1 + 2 * i / 40, t = top(u), b = bot(u);
        let x = 0;
        if (y >= t) x = bw(u); else if (y > b) { const c = Math.pow((t - y) / (t - b), 1 / 1.6), sn = Math.sqrt(Math.max(0, 1 - c * c)); x = bw(u) * Math.pow(sn, 0.65); }
        if (x > 0.004) right.push([x * k, u * LEN / 2 * (k < 1 ? 0.995 : 1)]);
      }
      const sh = new T.Shape();
      right.forEach(([x, z], i) => (i ? sh.lineTo(x, -z) : sh.moveTo(x, -z)));
      for (let i = right.length - 1; i >= 0; i--) sh.lineTo(-right[i][0], -right[i][1]);
      if (hole && right.length > 2) {
        const zm = (right[0][1] + right[right.length - 1][1]) / 2, hz = (z) => zm + (z - zm) * (1 - (1 - hole) * 0.6);
        const h = new T.Path();
        right.forEach(([x, z], i) => (i ? h.lineTo(x * hole, -hz(z)) : h.moveTo(x * hole, -hz(z))));
        for (let i = right.length - 1; i >= 0; i--) h.lineTo(-right[i][0] * hole, -hz(right[i][1]));
        sh.holes.push(h);
      }
      const geo = new T.ShapeGeometry(sh, 1);
      geo.rotateX(-PI / 2);                          // flat, lying in the canoe
      return geo;
    }
    function buildBoat() {
      const g = new T.Group(); g.rotation.order = 'YXZ';
      const NI = 30, NJ = 16, pos = [], uv = [], idx = [];
      for (let i = 0; i <= NI; i++) {
        const u = -1 + 2 * i / NI;
        for (let j = 0; j <= NJ; j++) {
          const p = hullPoint(u, -PI / 2 + PI * j / NJ, 1);
          pos.push(p.x, p.y, p.z); uv.push(j / NJ, i / NI * 3);
          if (i < NI && j < NJ) { const a = i * (NJ + 1) + j, b = a + NJ + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
        }
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx); geo.computeVertexNormals();
      const outT = plankTex(true), inT = plankTex(false);
      [outT, inT].forEach((t) => { t.wrapS = t.wrapT = T.RepeatWrapping; });
      const outside = new T.MeshStandardMaterial({ map: outT, roughness: 0.55, side: T.BackSide });     // the faces are wound to point inwards
      const inside = new T.MeshStandardMaterial({ map: inT, roughness: 0.7, side: T.FrontSide });
      hull = new T.Group();
      hull.add(new T.Mesh(geo, outside), new T.Mesh(geo, inside));
      g.add(hull);
      const dark = U.mat(0x7a4a2c, { roughness: 0.6 }), mid = U.mat(0xc08a58, { roughness: 0.7 }), light = U.mat(0xe7bd86, { roughness: 0.7 });
      for (const side of [-1, 1]) {                    // gunwales
        const pts = [];
        for (let i = 0; i <= 24; i++) { const u = -0.985 + 1.97 * i / 24, p = hullPoint(u, side * PI / 2, 1); p.y += 0.012; pts.push(p); }
        g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 48, 0.034, 6, false), dark));
      }
      for (let r = -3; r <= 3; r++) {                  // ribs inside
        const u = r * 0.24, pts = [];
        for (let j = 0; j <= 10; j++) pts.push(hullPoint(u, -PI / 2 + PI * j / 10, 0.94));
        g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, 0.016, 5, false), mid));
      }
      for (const z of [0.72, -0.72]) {                 // two seats and a middle thwart
        const u = z / (LEN / 2), w = bw(u) * 1.9;
        g.add(U.box(w, 0.045, 0.24, light, 0, 0.0, z));
      }
      g.add(U.box(bw(0) * 2, 0.04, 0.07, dark, 0, top(0) - 0.01, 0));
      for (const end of [-1, 1]) {                     // little decks at the ends and the stem posts
        const u = end * 0.86, p = hullPoint(u, PI / 2, 1);
        const deck = U.box(p.x * 1.7, 0.03, 0.28, dark, 0, p.y - 0.01, end * (LEN / 2) * 0.86);
        deck.rotation.x = end * -0.18; g.add(deck);
        const stem = U.box(0.05, 0.16, 0.06, dark, 0, top(end) - 0.02, end * (LEN / 2 - 0.01)); stem.rotation.x = end * -0.3; g.add(stem);
      }
      // The river must not show inside the canoe, even when she rocks or sits low. An invisible cover over the opening, along the
      // gunwales, marks the screen's stencil wherever you look into the canoe, and the river (and its ripples and the boat's shadow)
      // is not drawn there. Any look through the opening lands on the inside of the hull, so this is exact at every angle and tilt.
      // Water that comes in (one more each life lost) is a surface of its own inside.
      const rim = [], rimIdx = [];
      for (let i = 0; i <= 40; i++) {
        const u = -0.99 + 1.98 * i / 40, x = bw(u) + 0.02, y = top(u) + 0.02, z = u * LEN / 2;
        rim.push(x, y, z, -x, y, z);
        if (i < 40) { const a = i * 2; rimIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const rimGeo = new T.BufferGeometry(); rimGeo.setAttribute('position', new T.Float32BufferAttribute(rim, 3)); rimGeo.setIndex(rimIdx);
      lid = new T.Mesh(rimGeo, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide,
        stencilWrite: true, stencilRef: 1, stencilFunc: T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp }));
      lid.renderOrder = 1; g.add(lid);
      // murkier and lighter than the river, with a ring of froth along its edge, so it reads as water slopping about in the canoe
      bilge = new T.Mesh(outline(-0.2, 0.93), new T.MeshStandardMaterial({ color: 0xa6e2d6, emissive: 0x1d3c38, map: waterTex(), roughness: 0.2, metalness: 0.05 }));
      bilge.material.map.repeat.set(0.45, 0.45); bilge.renderOrder = 0.5; bilge.visible = false; bilge.userData.y = -0.3; bilge.userData.built = -0.2;
      bilgeFoam = new T.Mesh(outline(-0.2, 0.93, 0.8), new T.MeshBasicMaterial({ color: 0xe6f6f3, toneMapped: false }));
      bilgeFoam.position.y = 0.004; bilgeFoam.renderOrder = 0.5; bilge.add(bilgeFoam);
      g.add(bilge);
      shadow = new T.Mesh(new T.PlaneGeometry(1, 1), notInBoat(new T.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, toneMapped: false })));
      shadow.rotation.x = -PI / 2; shadow.scale.set(1.3, 3.6, 1); shadow.position.y = -0.024;
      view.scene.add(shadow);
      // the paddles, one each side, held by the seal on that seat: the bow seal holds the left paddle, the stern seal the right
      [[1, 0.72], [-1, -0.72]].forEach(([side, z], pad) => {
        const holder = new T.Group(); holder.position.set(0, -0.12, z - 0.1); g.add(holder); holders[pad] = holder;
        const pivot = new T.Group(), swing = new T.Group(), lean = new T.Group();
        pivot.position.set(side * 0.34, 0.44, z + 0.1); pivot.add(swing); swing.add(lean);
        const shaft = U.cyl(0.021, 0.021, 1.22, dark, 0, -0.33, 0, 8);
        const grip = U.box(0.13, 0.035, 0.04, dark, 0, 0.27, 0);
        const blade = U.ball(0.12, light, 0, -1.0, 0, 0.78, 1.8, 0.16, 14);
        const tip = new T.Object3D(); tip.position.set(0, -1.1, 0);
        lean.add(shaft, grip, blade, tip);
        g.add(pivot);
        paddles[pad] = { side, pivot, swing, lean, tip, sw: 0.9, le: 1.0 };
      });
      return g;
    }

    /* ---------- the seals ---------- */
    function sealFor(who) {                            // 'me', a friend's profile, or null for a stand-in seal
      const st = PN.Game.state;
      let look, stage, wear = null, grow = 1;
      if (who === 'me') { look = st.appearance; stage = st.stage; wear = st.wearing; grow = PN.Game.seal ? PN.Game.seal.grow : 1; }
      else if (who && who.appearance) { look = who.appearance; stage = clamp(who.stage | 0, 0, 2); wear = who.wearing; }
      else { look = { coat: st.appearance && st.appearance.coat === 'silver' ? 'brown' : 'silver', belly: 'pearl', marking: 'charcoal' }; stage = 2; }
      const s = new PN.Seal({ stage, appearance: look });
      s.freeY = true; s.shadow.visible = false; s.grow = grow; s.applyScale();
      if (wear) ['head', 'neck', 'face', 'back'].forEach((slot) => { const id = wear[slot]; if (id && PN.items[id]) s.setWear(slot, id); });
      return s;
    }
    function seat(pad, who) {
      if (seals[pad]) { holders[pad].remove(seals[pad].g); seals[pad].dispose(); }
      const s = seals[pad] = sealFor(who);
      holders[pad].add(s.g);
      holders[pad].scale.setScalar(0.42 / s.size);
      s.place(0, 0, 0, 0);
    }

    /* ---------- the banks and the forest, built a piece at a time as the river comes ---------- */
    const PROFILE = [[-1.4, -0.5, 0x3d7586], [-0.2, -0.04, 0x80a0a6], [0.04, 0.06, 0xe4f0f4], [0.3, 0.13, 0xbfd4dc],
      [0.8, 0.34, 0xe9f0f3], [1.7, 0.54, 0xf8f8f3], [4.2, 0.68, 0xedf3f5], [11, 0.82, 0xf3f6f7], [40, 0.9, 0xf1f5f7]];
    function bankMesh(k, side) {
      const R = sim.river, y0 = k * CH, n = CH / 1.5, P = PROFILE.length, pts = [], col = [], idx = [], tint = new T.Color();
      for (let j = 0; j <= n; j++) {
        const y = y0 + j * 1.5, e = R.cx(y) + side * R.hw(y);
        PROFILE.forEach(([o, hgt, c], i) => {
          const lump = i > 3 ? 0.07 * Math.sin(y * 0.61 + o * 1.7 + side) + 0.05 * Math.sin(y * 1.37 - o) : 0;
          pts.push(e + side * o, hgt + lump, -y);
          tint.setHex(c); col.push(tint.r, tint.g, tint.b);
        });
        if (j === n) break;
        for (let i = 0; i < P - 1; i++) {
          const a = j * P + i, b = a + P;
          if (side > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      geo.setIndex(idx); geo.computeVertexNormals();
      return new T.Mesh(geo, bankMat);
    }
    /* Stones with snow caps and tufts of dry reeds along the water's edge, one merged mesh per bank piece. */
    let stoneGeo = null, reedGeo = null;
    function shoreMesh(k, side, rr) {
      if (!stoneGeo) { stoneGeo = new T.IcosahedronGeometry(1, 0).toNonIndexed(); reedGeo = new T.ConeGeometry(0.035, 1, 3, 1, true).toNonIndexed(); reedGeo.translate(0, 0.5, 0); }
      const R = sim.river, pos = [], col = [], c = new T.Color(), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), sc = new T.Vector3();
      const put = (geo, x, y, z, sx, sy, sz, rx, ry, rz, colour) => {
        e.set(rx, ry, rz); q.setFromEuler(e); sc.set(sx, sy, sz); m.compose(v.set(x, y, z), q, sc);
        const P = geo.attributes.position, w = new T.Vector3();
        for (let i = 0; i < P.count; i++) { w.fromBufferAttribute(P, i); const top = w.y; w.applyMatrix4(m); pos.push(w.x, w.y, w.z); colour(top, c); col.push(c.r, c.g, c.b); }
      };
      for (let i = 0; i < 9; i++) {                  // stones half in the water
        const y = k * CH + rr() * CH, e0 = R.cx(y) + side * R.hw(y), o = -0.15 + rr() * 0.9, sz = 0.18 + rr() * 0.32, grey = 0.48 + rr() * 0.14;
        put(stoneGeo, e0 + side * o, -0.04 + sz * 0.15, -y, sz * (1 + rr() * 0.5), sz * 0.6, sz * (1 + rr() * 0.6), rr() * 0.3, rr() * 6.3, rr() * 0.3,
          (t, c) => (t > 0.7 ? c.setHex(0xf3f6f7) : c.setRGB(grey, grey * 1.06, grey * 1.12)));
      }
      for (let i = 0; i < 4; i++) {                  // tufts of reeds poking out of the shallows
        const y = k * CH + rr() * CH, e0 = R.cx(y) + side * R.hw(y), o = -0.35 + rr() * 0.3;
        for (let j = 0; j < 5; j++) {
          const h = 0.45 + rr() * 0.45;
          put(reedGeo, e0 + side * (o + (rr() - 0.5) * 0.3), -0.05, -y + (rr() - 0.5) * 0.4, 1, h, 1, (rr() - 0.5) * 0.5, 0, (rr() - 0.5) * 0.5,
            (t, c) => c.setHex(t > 0.6 ? 0xd9c48a : 0x9a8350));
        }
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      geo.computeVertexNormals();
      return new T.Mesh(geo, bankMat);
    }
    function fir() { return firPool.pop() || G.kit3d.winterFir(1); }
    function makeChunk(k) {
      const R = sim.river, rr = U.rng((seed * 131 + k * 7919) >>> 0), ch = { meshes: [], firs: [] };
      for (const side of [-1, 1]) {
        const m = bankMesh(k, side); view.scene.add(m); ch.meshes.push(m);
        const st = shoreMesh(k, side, rr); view.scene.add(st); ch.meshes.push(st);
        for (let i = 0; i < 9; i++) {
          const y = k * CH + rr() * CH, near = i < 6, o = near ? 2.2 + rr() * 8 : 11 + rr() * 16;
          const f = fir(); f.scale.setScalar(near ? 1.4 + rr() * 1.2 : 2.2 + rr() * 1.4);
          f.position.set(R.cx(y) + side * (R.hw(y) + o), o < 4 ? 0.55 : 0.75, -y); f.visible = true;
          view.scene.add(f); ch.firs.push(f);
        }
      }
      chunks.set(k, ch);
    }
    function dropChunk(k) {
      const ch = chunks.get(k);
      ch.meshes.forEach((m) => { view.scene.remove(m); m.geometry.dispose(); });
      ch.firs.forEach((f) => { view.scene.remove(f); firPool.push(f); });
      chunks.delete(k);
    }
    function syncChunks() {
      const k0 = Math.floor((sim.y - 30) / CH), k1 = Math.floor((sim.y + 105) / CH);
      for (const k of Array.from(chunks.keys())) if (k < k0 || k > k1) dropChunk(k);
      for (let k = k0; k <= k1; k++) if (!chunks.has(k)) makeChunk(k);
    }
    function clearChunks() { for (const k of Array.from(chunks.keys())) dropChunk(k); clearThings(); }

    /* ---------- rocks, logs, ice floes and fish: a picture for each one near the canoe ---------- */
    const shownThings = new Map(), spare = { rock: [], log: [], ice: [], fish: [] };
    let rockM = null, snowM = null, barkM = null, cutM = null, iceM = null;
    function thingMesh(kind) {
      if (spare[kind].length) return spare[kind].pop();
      if (!rockM) {
        rockM = U.mat(0x7d8792, { roughness: 1 }); snowM = U.mat(0xf6f9fb, { roughness: 1 });
        barkM = U.mat(0x6e4b33, { roughness: 0.95 }); cutM = U.mat(0xd8b285, { roughness: 0.9 }); iceM = U.mat(0xdcecf3, { roughness: 0.5 });
      }
      if (kind === 'rock') return U.group(U.ball(1, rockM, 0, 0.1, 0, 1, 0.75, 0.9, 12), U.ball(0.86, snowM, 0, 0.42, 0, 1, 0.42, 0.85, 12));
      if (kind === 'ice') return U.group(U.cyl(1, 0.94, 0.18, iceM, 0, 0.03, 0, 9), U.cyl(0.9, 1, 0.04, snowM, 0, 0.13, 0, 9));
      if (kind === 'log') {
        const g = new T.Group(), body = U.cyl(0.27, 0.27, 1, barkM, 0, 0, 0, 10);
        body.rotation.z = PI / 2; g.add(body);
        for (const e of [-0.5, 0.5]) { const end = U.cyl(0.22, 0.22, 0.02, cutM, e, 0, 0, 10); end.rotation.z = PI / 2; g.add(end); }
        g.userData.body = body; g.userData.ends = [g.children[1], g.children[2]];
        return g;
      }
      const f = PN.Props.fish(PN.items.ahven.look, true); f.scale.setScalar(0.55);
      const g = U.group(f); g.userData.inner = f;
      return g;
    }
    function showThing(t, kind) {
      const m = thingMesh(kind);
      m.userData.kind = kind; m.visible = true;
      if (kind === 'log') {
        const len = Math.hypot(t.x2 - t.x1, t.y2 - t.y1);
        m.userData.body.scale.y = len; m.userData.ends[0].position.x = -len / 2; m.userData.ends[1].position.x = len / 2;
        m.position.set((t.x1 + t.x2) / 2, 0.06, -(t.y1 + t.y2) / 2);
        m.rotation.set(0, Math.atan2(t.y2 - t.y1, t.x2 - t.x1), 0);
      } else if (kind === 'fish') { m.position.set(t.x, 0.2, -t.y); m.userData.phase = t.id * 1.7; }
      else { m.scale.setScalar(t.r); m.position.set(t.x, kind === 'ice' ? -0.02 : -0.05, -t.y); m.rotation.y = t.id * 2.1; }
      m.userData.y0 = m.position.y; m.userData.sunkAt = null;
      view.scene.add(m);
      shownThings.set(t.id, m);
    }
    function hideThing(id) { const m = shownThings.get(id); if (!m) return; view.scene.remove(m); spare[m.userData.kind].push(m); shownThings.delete(id); }
    function clearThings() { for (const id of Array.from(shownThings.keys())) hideThing(id); }
    const keep = new Set();
    function syncThings() {
      const R = sim.river, i0 = Math.floor((sim.y - 16) / R.SEG), i1 = Math.floor((sim.y + 100) / R.SEG);
      keep.clear();
      for (let i = i0; i <= i1; i++) {
        const sg = R.seg(i);
        sg.obs.forEach((o) => {
          if (o.sunk && !shownThings.has(o.id)) return;
          keep.add(o.id); if (!shownThings.has(o.id)) showThing(o, o.kind);
          if (!o.sunk) return;
          const m = shownThings.get(o.id), u = m.userData;   // a thing the canoe crashed into tips over and sinks out of the way
          if (u.sunkAt == null) u.sunkAt = clock;
          const k = Math.min(1, (clock - u.sunkAt) / 1.3);
          m.position.y = u.y0 - k * k * 0.9; m.rotation.z = k * 0.5; m.visible = k < 1;
        });
        sg.fish.forEach((f) => { if (f.got) return; keep.add(f.id); if (!shownThings.has(f.id)) showThing(f, 'fish'); });
      }
      for (const id of Array.from(shownThings.keys())) if (!keep.has(id)) hideThing(id);
      shownThings.forEach((m) => {                   // the fish swim round and leap now and then
        if (m.userData.kind !== 'fish') return;
        const ph = clock * 2.2 + m.userData.phase, hop = Math.max(0, Math.sin(ph * 0.5)) ** 8;
        m.userData.inner.rotation.y += 0.04; m.position.y = 0.12 + 0.06 * Math.sin(ph * 2) + hop * 0.5;
        m.userData.inner.rotation.z = hop * 0.6;
      });
    }

    /* things on the river's surface that must not show inside the canoe (see the cover over its opening in buildBoat) */
    const notInBoat = (m) => { m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = T.NotEqualStencilFunc; m.stencilFail = m.stencilZFail = m.stencilZPass = T.KeepStencilOp; return m; };
    /* ---------- ripples on the water: the wake, paddle splashes and the gold ring of a stroke in sync ---------- */
    function buildRings() {
      const geo = new T.RingGeometry(0.86, 1, 40);
      for (let i = 0; i < 48; i++) {
        const m = new T.Mesh(geo, notInBoat(new T.MeshBasicMaterial({ color: 0xe9f7f8, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })));
        m.rotation.x = -PI / 2; m.visible = false; view.scene.add(m);
        rings.push({ m, life: 0, max: 1, r0: 0.1, r1: 1, op: 0.4 });
      }
    }
    let ringNext = 0;
    function ring(x, z, r0, r1, life, op, color) {
      const r = rings[ringNext++ % rings.length];
      r.m.position.set(x, 0.012 + (ringNext % 7) * 0.0015, z); r.m.visible = true; r.m.material.color.setHex(color || 0xe9f7f8);
      r.life = r.max = life; r.r0 = r0; r.r1 = r1; r.op = op;
    }
    function stepRings(dt) {
      rings.forEach((r) => {
        if (r.life <= 0) return;
        r.life -= dt;
        if (r.life <= 0) { r.m.visible = false; return; }
        const at = -r.m.position.z, R = sim.river;
        const travel = R.cur(at) * R.dir(at)[1] * dt;
        r.m.position.x += R.cx(at + travel) - R.cx(at);
        r.m.position.z -= travel;
        const k = 1 - r.life / r.max, e = 1 - Math.pow(1 - k, 2.2);
        r.m.scale.setScalar(lerp(r.r0, r.r1, e)); r.m.material.opacity = r.op * (1 - k);
      });
    }

    function build() {
      const k3 = G.kit3d;
      view = k3.stage('#9fcbe4', '#eef5f8', { ground: 0xcfe0ea, hemi: 2.0, key: 1.35 });
      const sc = view.scene;
      sc.fog = new T.Fog(0xe6eff4, 30, 95);
      water = U.mesh(new T.PlaneGeometry(1, 1, 1, ROWS), notInBoat(riverMaterial()), 0, -0.03, 0);
      water.rotation.x = -PI / 2; water.renderOrder = 2; water.frustumCulled = false; sc.add(water);
      // At most three wave midpoints fit in the 35 m preview window.
      for (let i = 0; i < 3; i++) buildBreaker(sc);
      bankMat = U.mat(0xffffff, { vertexColors: true, roughness: 1 });
      boat = buildBoat(); sc.add(boat);
      riverReflections(sc);
      puffs = k3.Puffs(sc, 90, 0xf4fbff, 0.95);
      buildRings();
    }

    /* ---------- the buttons on screen ---------- */
    const PADDLE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3l9 12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M15 13.5c2.6-1.2 5 .9 4.6 3.4-.4 2.4-3.3 4.4-5.6 3.3-2-1-1.7-5.4 1-6.7z" fill="currentColor"/></svg>';
    function buildHud() {
      const desk = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      if (hud) hud.remove(); if (streakEl) streakEl.remove(); if (livesEl) livesEl.remove();
      hud = document.createElement('div'); hud.className = 'cn-pads';
      if (net && !net.solo) {
        const mine = net.pad, side = mine ? 'r' : 'l';
        hud.classList.add('one');
        hud.innerHTML = '<div class="cn-pad big ' + side + '">' + PADDLE_SVG + '<b>' + tr(mine ? 'Right paddle' : 'Left paddle') + '</b><small>' + tr(desk ? 'Space, A, D or arrows' : 'Tap anywhere to paddle') + '</small></div>'
          + '<div class="cn-mate ' + (mine ? 'l' : 'r') + '">' + PN.UI.esc(net.name || tr('Your friend')) + ' · ' + tr(mine ? 'Left paddle' : 'Right paddle') + '</div>';
        net.mateEl = hud.querySelector('.cn-mate');
      } else hud.innerHTML = [0, 1].map((p) => '<div class="cn-pad ' + (p ? 'r' : 'l') + '">' + PADDLE_SVG + '<b>' + tr(p ? 'Right paddle' : 'Left paddle') + '</b>' + (desk ? '<small>' + (p ? 'D / →' : 'A / ←') + '</small>' : '') + '</div>').join('');
      streakEl = document.createElement('div'); streakEl.className = 'cn-streak'; streakEl.setAttribute('role', 'status');
      livesEl = document.createElement('div'); livesEl.className = 'cn-lives';   // three lives again (owner 17 Dec)
      const gh = document.getElementById('gamehud');
      gh.appendChild(hud); gh.appendChild(streakEl); gh.appendChild(livesEl); gh.classList.add('cn-on');
      padEls = Array.from(hud.querySelectorAll('.cn-pad'));
    }
    function flash(pad, sync) {
      const el = net && !net.solo ? (pad === net.pad ? padEls[0] : null) : padEls[pad]; if (!el) return;
      el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
    }
    function paintStreak() {
      if (!streakEl) return;
      const n = sim.streak;
      streakEl.classList.toggle('on', n >= 2);
      if (n >= 2) { streakEl.innerHTML = tr('In sync') + ' <b>×' + n + '</b>'; streakEl.classList.remove('pulse'); void streakEl.offsetWidth; streakEl.classList.add('pulse'); }
    }
    const mult = () => 1 + Math.min(4, Math.floor(sim.streak / 4)) * 0.5;      // a long run of syncs is worth up to three times as much
    const points = () => sim.fish * FISH_PTS;   // owner 17 Dec: points only from grabbing fish (no distance, no sync bonus)
    function paintLives(lost) {
      if (!livesEl) return;
      livesEl.innerHTML = [0, 1, 2].map((i) => '<i class="' + (i < sim.lives ? 'on' : '') + (lost && i === sim.lives ? ' lost' : '') + '">♥</i>').join('');
    }

    /* ---------- playing ---------- */
    function press(pad) {
      if (!going || !sim) return;
      if (net && !net.solo) pad = net.pad;          // online each phone holds one paddle
      if (net) catchUp();                            // the stroke is made now, even if the last frame was a while ago
      const r = Sim.stroke(sim, pad);
      if (PN.Games.cnLog) PN.Games.cnLog.push(['me', pad, +sim.t.toFixed(3), r && r.sync]);
      if (!r) return;
      if (net && !net.solo) netSend({ a: 'st', p: pad, t: +sim.t.toFixed(3) });
      anim[pad] = { t: 0, entered: false, sync: r.sync };
      idle = 0;
      flash(pad, r.sync);
      if (pad === 0) tut.left++; else tut.right++;
      if (sim.count === 8) K.hint('');              // the controls are clear by now
    }
    /* ---------- online: one paddle per phone ----------
       The host's phone runs the real canoe and decides hits, fish and the score. The guest's phone runs its own copy of the same
       river and canoe (a ghost: it moves and bounces but decides nothing), so the guest's own strokes move the canoe at once, with
       no wait. Each stroke is sent with the time it was pressed on the host's clock (the guest keeps an estimate of it), so the
       host judges sync on when the strokes were really made, with a window widened for the network. About 15 times a second the
       host sends where the canoe is, and the guest eases its copy towards that (snapping only if it is far out). */
    let net = null;
    const SNAP_EVERY = 1 / 15, SYNC_WIN_ONLINE = 0.22;
    function netSend(m) { if (G.net) G.net.send('cn', m); }
    const r3 = (n) => Math.round(n * 1000) / 1000;
    function sendSnap() {
      const fishGot = net.fishOut.splice(0), sunk = net.sunkOut.splice(0);
      netSend({ a: 'sn', t: r3(sim.t), x: r3(sim.x), y: r3(sim.y), vx: r3(sim.vx), vy: r3(sim.vy), h: r3(sim.h), w: r3(sim.w), L: sim.lives, im: r3(sim.imm),
        f: sim.fish, o: sim.over ? 1 : 0, sk: sim.streak, b: sim.best, pr: sim.pairs, c: sim.count, sp: syncPts, d: Math.floor(sim.dist), g: fishGot, sx: sunk });   // (not k: the room uses k for the game key)
    }
    function netIn(m) {
      if (!net || !sim || m.kind !== 'cn') return;
      if (m.a === 'st') {                            // the other phone's stroke
        const pad = m.p === 1 ? 1 : 0;
        if (pad === net.pad || !(m.t >= 0)) return;
        const t = net.host ? clamp(+m.t, sim.t - 0.5, sim.t) : Math.min(+m.t, sim.t);
        const r = Sim.stroke(sim, pad, t);
        if (PN.Games.cnLog) PN.Games.cnLog.push(['in', pad, +m.t, +sim.t.toFixed(3), r && r.sync]);
        if (!r) return;
        anim[pad] = { t: Math.max(0, sim.t - t), entered: false, sync: r.sync };
        flash(pad, r.sync);
        if (net.mateEl) { net.mateEl.classList.remove('hit'); void net.mateEl.offsetWidth; net.mateEl.classList.add('hit'); }
      } else if (m.a === 'sn' && !net.host) {        // where the host's canoe is
        // keep this phone's clock on the host's: the least delayed of the recent snapshots shows best where the host's clock is
        const o = +m.t - (net.t0 != null ? performance.now() / 1000 - net.t0 : sim.t), offs = net.offs;
        offs.push(o); if (offs.length > 30) offs.shift();
        const best = Math.max(...offs), fix = Math.abs(best) > 0.5 ? best : best * 0.4;
        if (net.t0 != null) net.t0 -= fix;          // this phone's canoe catches up (or waits) on its next frames
        for (let i = 0; i < offs.length; i++) offs[i] -= fix;
        const lat = clamp(best - o + 0.05, 0, 0.4);  // how late this snapshot is
        const tx = m.x + m.vx * lat, ty = m.y + m.vy * lat, th = m.h + m.w * lat;
        const ex = tx - sim.x, ey = ty - sim.y;
        let eh = th - sim.h; eh = Math.atan2(Math.sin(eh), Math.cos(eh));
        if (sim.t > 2) net.jump = Math.max(net.jump, Math.hypot(ex, ey));   // the first moments, before the clocks agree, do not count
        const k = Math.hypot(ex, ey) > 3 ? 1 : 0.3;
        sim.x += ex * k; sim.y += ey * k; sim.h += eh * k;
        sim.vx += (m.vx - sim.vx) * 0.5; sim.vy += (m.vy - sim.vy) * 0.5; sim.w += (m.w - sim.w) * 0.5;
        if (k === 1) { sim.prev.x = sim.x; sim.prev.y = sim.y; sim.prev.h = sim.h; }
        (m.g || []).forEach((g) => { const f = findFish(g); if (f && !f.got) { f.got = true; sim.events.push({ type: 'fish', id: f.id, x: f.x, y: f.y }); } });
        (m.sx || []).forEach((id) => { const o = findFish(id, 'obs'); if (o) o.sunk = true; });
        if (m.L < sim.lives) sim.events.push({ type: 'hit', kind: '', x: sim.x, y: sim.y, lives: m.L });
        sim.lives = m.L; sim.imm = m.im; sim.fish = m.f; sim.best = m.b; sim.pairs = m.pr; sim.count = Math.max(sim.count, m.c);
        if (m.sk < sim.streak && m.sk === 0) sim.events.push({ type: 'break' });
        sim.streak = m.sk; syncPts = m.sp; sim.dist = Math.max(sim.dist, m.d);
        if (m.o && !sim.over) { sim.over = true; sim.events.push({ type: 'over' }); }
        net.heard = clock;
      }
    }
    function findFish(id, list) {                    // a fish (or with list 'obs', an obstacle) near the canoe by its id
      const R = sim.river, i0 = Math.floor((sim.y - 30) / R.SEG), i1 = Math.floor((sim.y + 30) / R.SEG);
      for (let i = i0; i <= i1; i++) { const f = R.seg(i)[list || 'fish'].find((x) => x.id === id); if (f) return f; }
      return null;
    }
    function catchUp() {
      if (!net || net.t0 == null) return;
      const target = performance.now() / 1000 - net.t0;
      for (let n = 0; n < 60 && sim.t + Sim.C.STEP <= target; n++) Sim.step(sim);
      acc = 0;
    }
    function snaps(dt) {
      if (!net || !net.host || net.solo) return;
      net.snapT -= dt;
      if (net.snapT <= 0) { net.snapT = SNAP_EVERY; sendSnap(); }
    }
    function friendGone() {                         // the friend left: this phone takes both paddles and decides everything itself
      if (!net || net.solo) return;
      net.solo = true; sim.ghost = false; sim.win = Sim.C.WIN;
      K.hint(tr('{0} had to go. You hold both paddles now.', PN.UI.esc(net.name || tr('Your friend'))));
      if (seals[1 - net.pad]) seals[1 - net.pad].gesture('wave', true);
      buildHud();
    }
    function onEvents() {
      sim.events.forEach((e) => {
        if (e.type === 'stroke') rollV += (e.pad === 0 ? -1 : 1) * 0.55 * e.eff;
        // owner 17 Dec: no ring, sound, big text or streak label for strokes in sync
        else if (e.type === 'bank') {
          A.play('thud', clamp(e.hard / 3, 0.3, 0.8));
          seals.forEach((s) => s && s.gesture('surprise', true));
          rollV += e.side * 1.2;
          const R = sim.river, by = sim.y, bx = R.cx(by) + e.side * R.hw(by);
          puffs.emit(bx - e.side * 0.2, 0.3, -by, 10, 2.2, 0.09, 0.6, 7);
          K.beat('bank');
        } else if (e.type === 'fish') {
          hideThing(e.id);
          if (net && net.host && !net.solo) net.fishOut.push(e.id);
          A.play('gulp'); K.big('+' + FISH_PTS); K.caught('ahven', 1);
          puffs.emit(e.x, 0.3, -e.y, 8, 1.6, 0.06, 0.5, 5);
          ring(e.x, -e.y, 0.2, 1.2, 0.6, 0.6, 0xbfe9ff);
          seals[0] && seals[0].gesture('chomp', true);
          K.beat('fish');
        } else if (e.type === 'hit') {
          A.play('thud', 0.8); A.play('splash', 0.6);
          if (net && net.host && !net.solo && e.id != null) net.sunkOut.push(e.id);   // the friend's phone sinks it too
          seals.forEach((s) => s && s.gesture(e.lives > 0 ? 'surprise' : 'sad', true));
          rollV += (Math.random() < 0.5 ? -1 : 1) * 2.2; pitch += 0.08; shake = 0.35;
          puffs.emit(e.x, 0.3, -e.y, 16, 2.6, 0.08, 0.6, 7);
          puffs.emit(sim.x, 0.45, -sim.y, 14, 1.4, 0.07, 0.6, 6);   // and some of the river splashes in
          paintLives(true);
        } else if (e.type === 'over') {
          K.over(tr(sim.dist > 600 ? 'What a trip!' : 'Crash!'));
        } else if (e.type === 'careful') {
          K.big(tr('Steer carefully!'), 1.4); A.play('word');
        } else if (e.type === 'wave') {
          K.big(tr('Big wave!'), 1.2); A.play('whoosh');
          rollV += e.side * 2.5;
          seals.forEach((s) => s && s.gesture('surprise', true));
          for (let k = 0; k < 4; k++) puffs.emit(sim.x - e.side * 1.5, 0.2, -sim.y + (k - 1.5), 5, 2, 0.08, 0.6, 6);
        }
      });
      sim.events.length = 0;
      // the run is over: keep telling the game until it listens (it ignores this while a card has it paused, which can happen on the
      // friend's phone when the end arrives in a snapshot; once it has ended, this does nothing)
      if (sim.over) K.over(tr(sim.dist > 600 ? 'What a trip!' : 'Crash!'));
    }
    function score() {
      const s = points() + '|' + Math.floor(sim.dist);
      if (s === shown) return;
      shown = s;
      K.score(points(), true);
      K.time(Math.floor(sim.dist));
    }

    /* ---------- drawing ---------- */
    const v1 = new T.Vector3();
    function posePaddle(p, a, dt) {
      const k = a.t / STROKE_T;
      let sw = 0.9, le = 1.0;                          // resting across the gunwale, blade behind and out of the water
      if (k < 0.12) { const e = k / 0.12; sw = lerp(0.9, -0.75, e); le = lerp(1.0, 0.42, e); }
      else if (k < 0.55) { sw = lerp(-0.75, 0.65, (k - 0.12) / 0.43); le = 0.42; }
      else if (k < 0.85) { const e = (k - 0.55) / 0.3; sw = lerp(0.65, 0.9, e); le = lerp(0.42, 1.0, e); }
      p.sw = U.damp(p.sw, sw, 26, dt); p.le = U.damp(p.le, le, 26, dt);
      p.swing.rotation.x = p.sw; p.lean.rotation.z = p.side * p.le;
      if (!a.entered && k >= 0.12) {                   // the blade goes in: a splash and a ripple
        a.entered = true;
        p.tip.getWorldPosition(v1);
        puffs.emit(v1.x, 0.05, v1.z, a.sync ? 9 : 6, 1.3, 0.05, 0.45, 6);
        ring(v1.x, v1.z, 0.08, 0.7, 0.8, 0.5);
      }
      if (a.entered && !a.out && k >= 0.55) { a.out = true; p.tip.getWorldPosition(v1); ring(v1.x, v1.z, 0.1, 0.55, 0.7, 0.35); puffs.emit(v1.x, 0.05, v1.z, 3, 0.8, 0.04, 0.35, 6); }
    }
    function draw(dt) {
      const a = acc / Sim.C.STEP, P = sim.prev;
      let dh = sim.h - P.h; if (dh > PI) dh -= 2 * PI; else if (dh < -PI) dh += 2 * PI;
      const x = lerp(P.x, sim.x, a), y = lerp(P.y, sim.y, a), h = P.h + dh * a;
      rollV += (-28 * roll - 4.5 * rollV) * dt; roll += rollV * dt;
      pitch = U.damp(pitch, 0, 3, dt);
      // water in the boat: dry while she sails, and it floods in when she crashes (and she settles lower)
      const lost = sim.over ? 3 : Math.max(0, Math.min(3, 3 - sim.lives)), want = [-0.3, -0.09, 0.04, 0.08][lost];   // owner 17 Dec: one hit half full, two almost full, three sinks
      const B = bilge.userData;
      B.y = U.damp(B.y, want, 2.5, dt);
      bilge.visible = B.y > -0.255;
      if (bilge.visible && Math.abs(B.y - B.built) > 0.004) {
        bilge.geometry.dispose(); bilge.geometry = outline(B.y, 0.93); B.built = B.y;
        bilgeFoam.geometry.dispose(); bilgeFoam.geometry = outline(B.y, 0.93, 0.8 + 0.1 * smooth(-0.14, -0.02, B.y));
      }
      bilge.position.y = B.y + 0.006 * Math.sin(clock * 3.1);
      bilge.rotation.set(-pitch * 0.8, 0, -roll * 0.8);   // the water stays level while the canoe rocks
      bilge.material.map.offset.set(0.05 * Math.sin(clock * 0.9), clock * 0.03);
      sloshT -= dt * (lost + Math.abs(rollV) * 2);
      if (bilge.visible && lost > 0 && sloshT <= 0) {     // and it slops about, throwing up the odd drop
        sloshT = 0.5 + Math.random() * 0.6;
        const u = (Math.random() * 2 - 1) * 0.75, side = Math.random() < 0.5 ? -1 : 1;
        v1.set(side * bw(u) * 0.7, B.y + 0.02, u * LEN / 2); bilge.parent.localToWorld(v1);
        puffs.emit(v1.x, v1.y, v1.z, 2 + lost, 0.7, 0.035, 0.35, 5);
      }
      sink = U.damp(sink, sim.over ? 0.75 : lost * 0.04, sim.over ? 3 : 2, dt);   // the third hit sends her under
      boat.position.set(x, 0.015 * Math.sin(clock * 2.1) - sink, -y);
      boat.rotation.set(pitch + 0.012 * Math.sin(clock * 1.7), PI - h, roll + 0.018 * Math.sin(clock * 1.3));
      shadow.position.x = x; shadow.position.z = -y; shadow.rotation.z = h;
      for (let p = 0; p < 2; p++) { anim[p].t += dt; posePaddle(paddles[p], anim[p], dt); }
      seals.forEach((s, p) => {
        if (!s) return;
        s.update(dt, clock, null);
        const pd = paddles[p], f = p === 0 ? s.flipL : s.flipR, sd = p === 0 ? 1 : -1;   // the flipper on the paddle's side reaches for it
        f.rotation.x = -0.35 - pd.sw * 0.55; f.rotation.z = sd * (0.55 + (1 - pd.le) * 0.5);
        s.sq.rotation.x += -(0.9 - pd.sw) * 0.06;     // and the seal leans into the stroke
      });
      // the wake: little ripples off the stern while the canoe moves through the water
      const R = sim.river, d = R.dir(y), cur = R.cur(y), rel = Math.hypot(sim.vx - d[0] * cur, sim.vy - d[1] * cur);
      wakeT -= dt;
      if (wakeT <= 0 && rel > 0.7) {
        wakeT = clamp(0.9 / rel, 0.14, 0.35);
        const fx = Math.sin(h), fy = Math.cos(h);
        for (const sd of [-1, 1]) ring(x - fx * 1.25 + fy * sd * 0.2, -(y - fy * 1.25 - fx * sd * 0.2), 0.12, 0.8 + rel * 0.12, 1.1, 0.2);
        if (rel > 2.5) puffs.emit(x + fx * 1.45, 0.03, -(y + fy * 1.45), 1, 0.6, 0.04, 0.3, 4);
      }
      // the rapids run white: lighter water and foam breaking here and there
      const rapid = smooth(1.2, 2.6, R.curBand(y));
      water.material.uniforms.rapids.value = rapid;
      foamT -= dt;
      if (foamT <= 0 && rapid > 0.1) {
        foamT = 0.18 / rapid;
        const fy = y + 3 + Math.random() * 14, fx = R.cx(fy) + (Math.random() * 2 - 1) * R.hw(fy) * 0.9;
        ring(fx, -fy, 0.2, 0.9 + Math.random() * 0.8, 1.4, 0.45);
        puffs.emit(fx, 0.05, -fy, 3, 0.9, 0.07, 0.5, 4);
      }
      if (rel > 3) {                                 // the bow pushes up a little wave either side
        const fx = Math.sin(h), fy = Math.cos(h);
        if (Math.random() < dt * rel * 2) for (const sd of [-1, 1]) puffs.emit(x + fx * 1.35 + fy * sd * 0.2, 0.04, -(y + fy * 1.35 - fx * sd * 0.2), 1, 0.5, 0.045, 0.35, 3);
      }
      stepRings(dt);
      puffs.update(dt);
      riverSurface(R, y, dt);
      syncChunks();
      syncThings();
      drawBreakers(R, y, x, h, dt);
      boat.visible = !(sim.imm > 0 && Math.floor(clock * 10) % 2);   // blinking while safe after a hit
      aim(dt, x, y);
    }
    let camTest = null;                              // tests only: a close look at the canoe
    const dampYaw = (a, b, k, dt) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * (1 - Math.exp(-k * dt)); };
    function aim(dt, x, y) {
      const hh = G.kit3d.lens(view), port = W.aspect < 0.85;
      const elev = camTest ? camTest.elev : 0.6;            // the owner liked landscape's lower look ahead, so portrait uses it too (6 Dec)
      const normalD = port ? clamp(2.6 / Math.tan(hh), 7.5, 12.5) : clamp(4.6 / Math.tan(hh), 7.5, 11);
      const D = camTest ? camTest.D : normalD + rearView * (port ? 1.15 : 2.25);
      const d = sim.river.dir(y + 6), yaw = Math.atan2(d[0], d[1]);
      if (!cam.ready) { cam.ready = true; cam.yaw = yaw; cam.x = x; cam.z = -y; }
      cam.yaw = dampYaw(cam.yaw, yaw, 1.4, dt);
      cam.x = U.damp(cam.x, x, 7, dt); cam.z = U.damp(cam.z, -y, 7, dt);
      const Fx = Math.sin(cam.yaw), Fz = -Math.cos(cam.yaw), ahead = camTest ? 0 : (port ? 4.2 : 4.6) - rearView * (port ? 1.9 : 3.35), back = D * Math.cos(elev);
      const c = view.camera;
      c.position.set(cam.x - Fx * back, D * Math.sin(elev), cam.z - Fz * back);
      c.lookAt(cam.x + Fx * ahead, 0, cam.z + Fz * ahead);
      view.scene.fog.near = D + 14; view.scene.fog.far = D + 75;
    }

    return {
      label: 'Points', label2: 'Metres', hint: 'Tap the left and right side to paddle. Both together go straight.',
      view: () => view,
      start() {
        if (!view) build();
        const vs = G.versusInfo && G.versusInfo();
        seed = vs && vs.seed ? vs.seed >>> 0 : (Math.random() * 4294967296) >>> 0;
        net = vs && vs.coop ? { host: !vs.me, pad: vs.me ? 1 : 0, name: vs.name || '', friend: vs.friend || null, solo: false, fishOut: [], sunkOut: [], offs: [], snapT: 0, heard: 0, jump: 0, mateEl: null } : null;
        sim = Sim.make(seed, net ? { win: SYNC_WIN_ONLINE, ghost: !net.host } : null);
        acc = 0; going = false; clock = 0; roll = rollV = pitch = 0; idle = 0; syncPts = 0; shown = ''; wakeT = 0;
        band = 0; flow = 0; anchor = null; rearView = 0; cam.ready = false; tut = { left: 0, right: 0, both: false };
        anim[0] = { t: 9, entered: true, out: true }; anim[1] = { t: 9, entered: true, out: true };
        clearChunks(); rings.forEach((r) => { r.life = 0; r.m.visible = false; }); puffs.clear();
        if (net) { seat(net.pad, 'me'); seat(1 - net.pad, net.friend); } else { seat(0, 'me'); seat(1, null); }
        shake = 0; sink = 0; foamT = 0; bilge.userData.y = -0.3; bilge.visible = false;
        PN.Games.lastCo = null;
        buildHud();
        paintLives();
        score();
        draw(0.001);
      },
      go() { going = true; if (!net) K.beat('start'); },
      remote(m) { if (m.kind === 'cogone') friendGone(); else netIn(m); },
      tutSpot(key) {
        const half = window.innerWidth / 2, y = window.innerHeight - 70;
        if (key === 'start') return { where: (px) => px < half, spot: { x: half / 2, y } };
        if (key === 'right') return { where: (px) => px >= half, spot: { x: half * 1.5, y } };
        return null;
      },
      pointer(type, px) { if (type === 'down') press(px < window.innerWidth / 2 ? 0 : 1); },
      key(k) {
        const key = k.length === 1 ? k.toLowerCase() : k;
        if (net && !net.solo) { if (['a', 'd', ' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'Enter'].includes(key)) press(net.pad); return; }
        if (key === 'a' || key === 'ArrowLeft') press(0);
        else if (key === 'd' || key === 'ArrowRight') press(1);
      },
      peek: () => sim,                               // for the tests
      camTest: (o) => { camTest = o || null; },
      netInfo: () => net && { host: net.host, pad: net.pad, solo: net.solo, jump: net.jump },
      update(dt, playing) {
        clock += dt;
        // online both canoes must keep to real time even when frames are slow (the game loop caps a frame at 0.05 s)
        if (net && going && net.t0 == null) net.t0 = performance.now() / 1000 - sim.t;
        const sdt = net && going ? clamp(performance.now() / 1000 - net.t0 - sim.t - acc, 0, 1) : dt;   // online: catch up to the clock
        if (going && sim.over) {                    // after the last life: the canoe drifts on while the game ends
          acc += net ? sdt : Math.min(sdt, 0.1);
          while (acc >= Sim.C.STEP) { acc -= Sim.C.STEP; Sim.step(sim); }
          onEvents(); snaps(dt); score();           // online the last numbers can still arrive here
        } else if (playing && going) {
          acc += net ? sdt : Math.min(sdt, 0.1);
          while (acc >= Sim.C.STEP) { acc -= Sim.C.STEP; Sim.step(sim); }
          onEvents(); snaps(dt);
          idle += dt;
          if (idle > 3.5 && sim.count > 2) K.beat('drift');
          if (tut.left && !tut.right && sim.t - sim.last[0] > 0.9) K.beat('right');
          if (tut.left && tut.right && !tut.both && sim.t - Math.max(sim.last[0], sim.last[1]) > 0.8) { tut.both = true; K.beat('both'); }
          const b = sim.river.band(sim.y);
          if (b !== band) { band = b; if (BAND_SAY[b]) { K.big(tr(BAND_SAY[b]), 1.6); A.play('word'); } }
          if (sim.y > 18) K.beat('rocks');   // obstacles start in the lake now (owner 17 Dec)
          score();
        } else acc = 0;
        draw(dt);
      },
      stop() {
        if (sim) {
          const syncPct = sim.count ? Math.round(200 * sim.pairs / sim.count) : 0;
          PN.Games.lastCo = { kind: 'canoe', solo: !net || net.solo, online: !!net, mate: net ? net.name : '', dist: Math.floor(sim.dist), fish: sim.fish, fishPts: sim.fish * FISH_PTS, syncPct: Math.min(100, syncPct), best: sim.best, syncPts, points: points() };
        }
        if (hud) hud.remove(); if (streakEl) streakEl.remove(); if (livesEl) livesEl.remove();
        hud = streakEl = livesEl = null; padEls = [];
        document.getElementById('gamehud').classList.remove('cn-on');
        going = false;
      },
    };
  })();

  G.ext.canoe = canoe;
})(typeof window !== 'undefined' ? (window.PN = window.PN || {}) : module.exports);
