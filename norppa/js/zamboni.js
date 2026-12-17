/* Pikku Norppa: Zamboni Run (developer mode). A puzzle: the seal drives an ice resurfacer round a rink of rough ice.
   The rules come first (no drawing there, so they can be tested on their own); the board that plays them is the second half.
   A rink is a grid. '.' is rough ice, '#' is a post or a bench, 'S' is where the machine is parked (that square starts clean).
   Drag from the machine to drive it one square at a time. Every square it drives onto uses one fuel, clean or not, so going over
   the same ice twice wastes fuel. Every rink can be cleaned in one go without driving over any square twice (tools/zamboni/levels.cjs
   finds that route before a rink is kept, and tools/clinic/zamboni_check.cjs checks it again), and the tank holds only a little more
   than that route needs. Clean every square to pass: a point for the rink and one for every drop of fuel left. The run is endless. Run the tank dry (or tap Retry) and a jerry can is lost; nothing else costs one. Retry is hidden on the last can.
   Pay (data.js): a good player saves about 18 fuel over the eight rinks in about four minutes. */
(function (PN) {
  'use strict';

  /* ================= the rules ================= */
  /* How much spare fuel rink k (0 = the first) gets on top of the best route. The run is endless (owner, 17 Dec), and the spare shrinks as it goes:
     4 on rinks 1-3, 3 on 4-6, 2 on 7-9, 1 on 10-12, and none from rink 13 on, where only a perfect route will do. Mum Mode gets three more. */
  const spare = (k, mum) => Math.max(0, 4 - Math.floor(Math.max(0, k) / 3)) + (mum ? 3 : 0);
  const HEARTS = 3;

  /* Read a rink from its rows. */
  function parse(rows) {
    const h = rows.length, w = rows[0].length, open = new Uint8Array(w * h);
    let start = -1, rough = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = rows[y][x], i = y * w + x;
      if (c === '#') continue;
      open[i] = 1;
      if (c === 'S') start = i; else rough++;
    }
    return { w, h, open, start, rough, rows };
  }
  /* The squares next to a square (up, down, left, right) that the machine can drive onto. */
  function next(r, i) {
    const x = i % r.w, y = (i - x) / r.w, out = [];
    if (y > 0 && r.open[i - r.w]) out.push(i - r.w);
    if (y < r.h - 1 && r.open[i + r.w]) out.push(i + r.w);
    if (x > 0 && r.open[i - 1]) out.push(i - 1);
    if (x < r.w - 1 && r.open[i + 1]) out.push(i + 1);
    return out;
  }

  /* Find a route from the machine over every square, never twice on one: the best a route can be (one fuel per rough square).
     Depth first, with two checks that cut most dead ends early: the ice still to clean must all hang together, and at most one
     square of it may be a dead end (only the last square of the route can be). limit: give up after this many steps (null = no route found). */
  function solve(r, limit) {
    const n = r.w * r.h, seen = new Uint8Array(n), path = [r.start], nb = [];
    for (let i = 0; i < n; i++) nb.push(r.open[i] ? next(r, i) : []);
    let left = r.rough, steps = 0;
    // quick no's before searching: a grid is a chessboard, and a route steps light, dark, light... from the parking spot, so the two colours
    // must come out even (or one more of the start's colour); and only the last square of a route can be a dead end
    let same = 0, other = 0, ends = 0;
    const sc = (r.start % r.w + Math.floor(r.start / r.w)) & 1;
    for (let i = 0; i < n; i++) {
      if (!r.open[i]) continue;
      if (((i % r.w + Math.floor(i / r.w)) & 1) === sc) same++; else other++;
      if (i !== r.start && nb[i].length <= 1) ends++;
    }
    if (same - other !== ((r.rough + 1) & 1) || ends > 1) return { ok: false, path: null, steps: 0 };
    seen[r.start] = 1;
    const mark = new Uint8Array(n), stack = new Int32Array(n);
    function fine(at) {
      if (!left) return true;
      // everything not yet cleaned must be reachable from here through ice not yet cleaned
      let first = -1, ends = 0;
      for (const j of nb[at]) if (!seen[j]) { first = j; break; }
      if (first < 0) return false;
      mark.fill(0); let sp = 0, got = 0; stack[sp++] = first; mark[first] = 1;
      while (sp) {
        const i = stack[--sp]; got++;
        let free = 0;
        for (const j of nb[i]) { if (!seen[j]) { free++; if (!mark[j]) { mark[j] = 1; stack[sp++] = j; } } else if (j === at) free++; }
        if (free <= 1 && ++ends > 1) return false;   // a dead end has to be the last square, and there is only one last square
      }
      return got === left;
    }
    function go(at) {
      if (!left) return true;
      if (limit && ++steps > limit) return false;
      const opts = nb[at].filter((j) => !seen[j]);
      // try the squares with fewest ways on first (Warnsdorff), so the corners are not left behind
      opts.sort((a, b) => nb[a].filter((k) => !seen[k]).length - nb[b].filter((k) => !seen[k]).length);
      for (const j of opts) {
        seen[j] = 1; left--; path.push(j);
        if (fine(j) && go(j)) return true;
        seen[j] = 0; left++; path.pop();
      }
      return false;
    }
    const ok = go(r.start);
    return { ok, path: ok ? path.slice() : null, steps };
  }

  /* One try at a rink: the machine, the fuel, and what is clean. */
  function run(rows, mum, k) {
    const r = parse(rows), n = r.w * r.h, clean = new Uint8Array(n);
    clean[r.start] = 1;
    const st = { r, at: r.start, clean, rough: r.rough, fuel: r.rough + spare(k || 0, mum), tank: 0, route: [r.start], state: 'drive' };
    st.tank = st.fuel;
    /* Drive onto a square next to the machine. Returns false if it cannot go there. */
    st.drive = function (j) {
      if (st.state !== 'drive' || next(r, st.at).indexOf(j) < 0) return false;
      st.at = j; st.fuel--; st.route.push(j);
      if (!clean[j]) { clean[j] = 1; st.rough--; }
      if (!st.rough) st.state = 'done';
      else if (!st.fuel) st.state = 'empty';   // only an empty tank ends a try (owner, 17 Dec): the player can see the gauge and drive on to the last drop
      return true;
    };
    st.left = () => (st.state === 'done' ? st.fuel : 0);
    return st;
  }

  /* The rinks, smallest first. Made and checked by tools/zamboni/levels.cjs (node tools/zamboni/levels.cjs > out), which keeps only
     rinks it can find a perfect route for. Since 17 Dec they are only a fallback for make(), below. A run is endless: rinks grow through the eight sizes, then stay at the biggest
     while the spare fuel shrinks to none, and it is over when the jerry cans run out. The first run also starts with a small practice rink. */
  const TUTORIAL = ['....', '.#..', '...S'];
  const TIERS = /*LEVELS*/[["...#/..../..../..../S.#.","..../.#../..../..../.#.S","..../...#/.#../..../S...",".#../..../..#./..../.S..","...#/..../..../..../#.S.","..../.#../..../..../.S.#","...#/..../..../...#/S...","..../..../##../..../..S."],
    ["..#.#/...../...../..#../S....","#.#../...../...../..#../....S",".#.../.#.../....#/...../.S...","...../#..../#.#../...../.S...","...../...../.#..#/...../S.#..","..#.#/...../.#.../...../..S..","...../...../..##./...../..S.#",".#..#/...../#..../...../...S."],
    [".#.../...../..#../##.../...../..S..","..#../....#/..#../#..../...../..S..","....#/...../...#./.#..#/...../S....","..#../#.#../...../.#.../...../..S..","..##./...../..#../..#../...../..S..","...../##.../#..../...../...../..S.#",".##../...../...../..##./...../..S..","...../#..../#..../#..../..#../S...."],
    [".#..../...#../#...../....../....../#.S...","....../..#.../....../.....#/...#../.S...#","....../..#.../#...../....../...#../.#...S",".#..../....#./..#.../....../....#./..S...","....../#...../##..#./....../....../..S...","....../....../.##.../.....#/....../#.S...","..##../.##.../....../....../....../...S..","#.#.../..#.../...#../....../....../.....S"],
    ["..##../....#./.#..../....../....#./....../S.....","....../.....#/##.#../....../....#./....../.S....","##..../....../...#.#/....../#...../....../....S.","....../....../..#..#/....../#..#../#...../..S...",".#...#/....../....#./...#../....../....../..S..#","##..../....../....../....../#....#/....../..S..#",".....#/.#..../..#.../.....#/....../....../.S...#","....../....../#..#../...#../#...../....../...S.#"],
    ["#...#./....../...#../....../....../....#./..#.../..#..S","#...../....../.#...#/....../....#./#...../....../.#.S..","#...../#...../...#../....##/....#./....../....../...S..","....../....../..##../#...../....#./..#.../....../...#.S","....../#...../....##/..##../..#.../....../....../..S...","#...../....#./....../#...../#...../....../..#..#/S.....",".#..../....../..#..#/.....#/.#..../....../..#.../....S.","#....#/....../...#../....../....#./....../#..#../.....S"],
    ["......./...#.../......./..##..#/....#../......./#....../....#.S","#..#.../...#.#./.....#./......./......./......./...#.../.S..#..","...#..#/....#../......./.....##/......#/......./...#.../.S.....","......./.....##/..#..../....#../......./#...#../..#..../.....S.",".....#./......./......./....#../#.#..../#....#./...#.../.S.....",".#...../......./...#..#/.#....#/....#../..#..../......./...S...","......./..#..../......./......./..#..../......./###...#/....S.#","......./......./....#../......#/..##.../...#.../......./S..##.."],
    ["...##../......./#...#../.#....#/......./....##./......./......./.S.....","......./......./.#..#../.....#./......#/....#.#/..#..../......./.S..#..","......./....#../..#.#../......./##...../......#/......./.....#./..S..#.",".#...../......./......./......./.#..#../.#.#.../...#.##/......./....S..","......#/......./#....#./....#../...#..#/.....#./......./...#.../.S.....",".....#./.#...../...#.../......./......./.##..../.#..#../......./S.....#","......./....#../..#..../...#.#./.....##/..#..../..#..../......./.....S.","......./.....#./......./#....../#.....#/..##.../..#..#./......./.S.....","......./......./.#....#/......./......./......./..#.##./##...../#..S...","......./....##./......./...#.#./.##..../..#..../......./.#...../...S..."]]/*END*/;

  /* Each rink is made fresh in the game (owner, 17 Dec): posts and benches dropped at random, the machine on the bottom edge, and kept only
     if solve() finds a perfect route. Of the first few that pass, the one with the fewest perfect routes is played (the trickiest).
     SHAPES: [width, height, posts] for each of the eight rinks of a run. If no rink passes in time (it never has in tests), a ready-made
     rink from TIERS is played instead. */
  const SHAPES = [[4, 5, 2], [5, 5, 3], [5, 6, 4], [6, 6, 4], [6, 7, 5], [6, 8, 6], [7, 8, 7], [7, 9, 8]];
  /* How many perfect routes a rink has, up to cap (fewer is harder). Same checks as solve(); gives up after `limit` steps. */
  function count(r, cap, limit) {
    const n = r.w * r.h, seen = new Uint8Array(n), nb = []; let left = r.rough, routes = 0, steps = 0;
    for (let i = 0; i < n; i++) nb.push(r.open[i] ? next(r, i) : []);
    const mark = new Uint8Array(n), stack = new Int32Array(n);
    function fine(at) {
      if (!left) return true;
      let first = -1, ends = 0;
      for (const j of nb[at]) if (!seen[j]) { first = j; break; }
      if (first < 0) return false;
      mark.fill(0); let sp = 0, got = 0; stack[sp++] = first; mark[first] = 1;
      while (sp) {
        const i = stack[--sp]; got++; let free = 0;
        for (const j of nb[i]) { if (!seen[j]) { free++; if (!mark[j]) { mark[j] = 1; stack[sp++] = j; } } else if (j === at) free++; }
        if (free <= 1 && ++ends > 1) return false;
      }
      return got === left;
    }
    seen[r.start] = 1;
    (function go(at) {
      if (!left) { routes++; return; }
      if (routes >= cap || ++steps > limit) return;
      for (const j of nb[at]) {
        if (seen[j]) continue;
        seen[j] = 1; left--; if (fine(j)) go(j); seen[j] = 0; left++;
        if (routes >= cap || steps > limit) return;
      }
    })(r.start);
    return routes;
  }
  /* A fresh rink for rink number k (0 to 7). rnd: a random number source (Math.random in the game, seeded in tests). */
  function make(k, rnd) {
    rnd = rnd || Math.random;
    const [w, h, posts] = SHAPES[Math.min(k, SHAPES.length - 1)];
    let best = null;
    for (let t = 0, kept = 0, want = k >= 6 ? 4 : 6; t < 300 && kept < want; t++) {
      const g = Array.from({ length: h }, () => Array(w).fill('.'));
      const sx = Math.floor(rnd() * w); g[h - 1][sx] = 'S';
      for (let p = 0, guard = 0; p < posts && guard < 500; guard++) {
        const x = Math.floor(rnd() * w), y = Math.floor(rnd() * h);
        if (g[y][x] !== '.' || (y >= h - 2 && Math.abs(x - sx) <= 1)) continue;
        g[y][x] = '#'; p++;
      }
      const rows = g.map((row) => row.join('')), r = parse(rows);
      if (!solve(r, 20000).ok) continue;
      kept++;
      const routes = count(r, 40, 40000);
      if (!best || routes < best.routes) best = { rows, routes };
    }
    if (best) return best.rows;
    const list = TIERS[Math.min(k, TIERS.length - 1)];
    return list[Math.floor(rnd() * list.length)].split('/');
  }

  PN.Zamboni = { V: 3, HEARTS, spare, parse, next, solve, count, make, run, TUTORIAL, TIERS, SHAPES };

  /* ================= the board ================= */
  if (typeof document === 'undefined' || !PN.Games || !PN.Games.kit || !PN.Games.kit3d) return;
  const G = PN.Games, K = G.kit, A = PN.Audio, tr = PN.L;
  let view = null, box = null, cv = null, opening = false, bar = null, cansEl = null, levelEl = null, retryEl = null;
  let st = null, tier = 0, played = 0, cans = HEARTS, score = 0, mode = 'idle', wait = 0, rows = null, tut = false;
  let sol = null, replay = null, shown = 0, noteEl = null, lay = null, drag = false, firstMove = false, sawClean = false;
  /* A jerry can: a life. */
  const CAN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2.5h6.5l1.6 2H18a2 2 0 0 1 2 2V20a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7.8L7 4.5z" fill="currentColor" stroke="#4a1f1a" stroke-width="1.2" stroke-linejoin="round"/>'
    + '<path d="M8.5 4.5h4" stroke="#4a1f1a" stroke-width="1.6" stroke-linecap="round"/><path d="M7.5 10.5l9 8m0-8l-9 8" stroke="rgba(0,0,0,.28)" stroke-width="1.6"/><rect x="16" y="1.5" width="3" height="3.5" rx=".8" fill="#f3d36b" stroke="#4a1f1a" stroke-width=".9"/></svg>';
  let gauge = null, gaugeFill = null;
  /* The fuel gauge beside the number at the top: full is the tank at the start of the rink. */
  function paintGauge() {
    if (!gaugeFill || !st) return;
    const k = Math.max(0, st.fuel / st.tank);
    gaugeFill.style.width = (k * 100) + '%';
    gaugeFill.style.background = st.fuel < st.rough ? '#e2503a' : st.fuel === st.rough ? '#f0a43c' : '#4cc27a';   // red: not enough left to finish; amber: no spare left
  }

  function build() {
    view = PN.makeZamboniView();
    // The transparent canvas only receives input and the tutorial highlight.
    // The whole scene renders through the game's existing WebGL context.
    window.addEventListener('pointerdown', (e) => {
      if (!opening || e.target.closest?.('.g-top')) return;
      e.stopPropagation(); opening = false;
    }, true);
    window.addEventListener('keydown', (e) => {
      if (opening && /^(Arrow(Up|Down|Left|Right)|[wasd ]|Enter)$/i.test(e.key)) opening = false;
    }, true);
    box = document.createElement('div'); box.className = 'zb'; box.id = 'zbBoard'; box.hidden = true;
    box.innerHTML = '<canvas></canvas><div class="zb-bar"><span class="zb-cans"></span><span class="zb-level"></span><button type="button" class="zb-retry"></button></div><div class="zb-note" hidden></div>';
    document.getElementById('gamehud').appendChild(box);
    cv = box.querySelector('canvas'); noteEl = box.querySelector('.zb-note');
    // a tap anywhere (but the top bar) skips the replay of the green route
    window.addEventListener('pointerdown', (e) => {
      if (mode !== 'replay' || shown < 0.4 || (e.target && e.target.closest && e.target.closest('.g-top'))) return;
      while (replay.i < sol.length - 1) replayStep();
      end();
    });
    bar = box.querySelector('.zb-bar'); cansEl = box.querySelector('.zb-cans'); levelEl = box.querySelector('.zb-level'); retryEl = box.querySelector('.zb-retry');
    retryEl.addEventListener('click', () => { if (mode === 'drive' && st && st.route.length > 1 && cans > 1) { A.play('tap'); lose(tr('Try again!')); } });
    cv.addEventListener('pointerdown', (e) => { drag = true; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* fine without it */ } toward(e.clientX, e.clientY, true); });
    cv.addEventListener('pointermove', (e) => { if (drag) toward(e.clientX, e.clientY, false); });
    const up = () => { drag = false; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  /* Where the rink sits on the screen, and which way round. The rinks are taller than wide; on a landscape screen the board is turned sideways (its rows become columns). */
  function layout() {
    const w = window.innerWidth, h = window.innerHeight;
    if (lay && lay.w === w && lay.h === h) return;
    const top = document.querySelector('#gamehud .g-top').getBoundingClientRect().bottom;
    const bot = bar.getBoundingClientRect().top;
    const r = st.r, side = (w > h) !== (r.w > r.h),
      cols = side ? r.h : r.w, nrows = side ? r.w : r.h;
    const t = Math.max(1, Math.floor(Math.min(w / (cols + .62), (bot - top) / (nrows + .78))));
    const bw = t * cols, bh = t * nrows, ox = Math.round((w - bw) / 2), oy = Math.round(top + (bot - top - bh) / 2);
    cv.style.left = (ox - 10) + 'px'; cv.style.top = (oy - 10) + 'px';
    cv.style.width = (bw + 20) + 'px'; cv.style.height = (bh + 20) + 'px';
    lay = { w, h, side, t, cols, nrows, ox, oy, bw, bh };
    const finger = box.parentElement.querySelector('.tut-spot');
    if (finger) {
      const p = spot(st.at);
      finger.style.left = (ox + p.x - 10 + t / 2) + 'px';
      finger.style.top = (oy + p.y - 10 + t / 2) + 'px';
    }
  }
  /* A square of the rink -> its top-left corner on the canvas (in CSS pixels, canvas space), and back. */
  function spot(i) {
    const r = st.r, x = i % r.w, y = (i - x) / r.w;
    return lay.side ? { x: 10 + y * lay.t, y: 10 + x * lay.t } : { x: 10 + x * lay.t, y: 10 + y * lay.t };
  }
  function cellAt(px, py) {
    const rc = cv.getBoundingClientRect(), cxp = px - rc.left - 10, cyp = py - rc.top - 10;
    const c = Math.floor(cxp / lay.t), rr = Math.floor(cyp / lay.t);
    if (c < 0 || rr < 0 || c >= lay.cols || rr >= lay.nrows) return -1;
    const x = lay.side ? rr : c, y = lay.side ? c : rr;
    return y * st.r.w + x;
  }
  /* The finger is over a square: drive towards it, one square at a time, as long as it is in a straight line from the machine. */
  function toward(px, py, tap) {
    if (mode !== 'drive' || !st) return;
    const j = cellAt(px, py);
    if (j < 0 || j === st.at) return;
    const w = st.r.w, ax = st.at % w, ay = (st.at - ax) / w, bx = j % w, by = (j - bx) / w;
    if (ax !== bx && ay !== by) {   // off the line: take the bigger step only if the finger is clearly past the next square that way
      if (tap) return;
      const dx = bx - ax, dy = by - ay;   // a corner cut on a quick drag (a diagonal square) does nothing, so a turn never drives the wrong way
      if (Math.abs(dx) >= Math.abs(dy) + 1) step(st.at + Math.sign(dx)); else if (Math.abs(dy) >= Math.abs(dx) + 1) step(st.at + Math.sign(dy) * w);
      return;
    }
    const d = ax === bx ? Math.sign(by - ay) * w : Math.sign(bx - ax);
    while (mode === 'drive' && st.at !== j) if (!step(st.at + d)) break;
  }
  function step(j) {
    if (!st.drive(j)) return false;
    A.play('resurface', 0.095);
    K.time(st.fuel); paintGauge();
    if (!firstMove) { firstMove = true; K.beat('fuel'); }
    if (st.state === 'done') {
      score += 1 + st.fuel; K.score(score);   // a point for the rink, and one for every drop of fuel left
      mode = 'won'; wait = 1.1; played++;
      A.play('rinkWin'); K.big(st.fuel ? tr('Clean! +{0}', st.fuel) : tr('Clean!'), 1);
    } else if (st.state === 'empty') lose(tr('Out of fuel!'));
    return true;
  }
  function lose(text) {
    cans--; paintBar();
    A.play('nope'); K.big(text, 1);
    if (cans <= 0) {
      // the last jerry can went on an empty tank: before the run ends, the machine drives a route that works, in green (owner, 17 Dec)
      const s = st.state === 'empty' ? solve(st.r, null) : null;
      if (s && s.ok) {
        sol = s.path; st = run(rows, G.mumMode, rows === TUTORIAL ? 0 : tier - 1); K.time(st.fuel); paintGauge();
        replay = { i: 0, t: 0, every: Math.min(0.18, Math.max(0.07, 3 / sol.length)), hold: 0 };
        mode = 'replay'; shown = 0; note(tr('Here is a route that works. Tap to skip.'));
        return;
      }
      end(); return;
    }
    mode = 'lost'; wait = 0.9;   // the same rink comes back for another go
    K.beat('lost');
  }
  function end() { mode = 'over'; K.result(score); K.over(tr('Out of jerry cans')); }
  /* One step of the replay: the machine drives the next square of the green route. Quiet, and it scores nothing. */
  function replayStep() {
    const j = sol[++replay.i];
    st.drive(j); K.time(st.fuel); paintGauge();
  }
  function begin(again) {
    if (again !== true) {
      if (tut && !played) rows = TUTORIAL;
      else {
        tier++;   // so tier is now the number of this rink, 1, 2, 3...
        rows = make(tier - 1);   // the size stops growing at the last of SHAPES (7 x 9); after that only the spare fuel shrinks
      }
    }
    st = run(rows, G.mumMode, rows === TUTORIAL ? 0 : tier - 1); mode = 'drive'; lay = null; drag = false; sol = null; replay = null; note('');
    K.time(st.fuel); paintGauge(); paintBar(); layout();
  }
  function note(text) { if (!noteEl) return; noteEl.textContent = text; noteEl.hidden = !text; }
  function paintBar() {
    let h = '';
    for (let i = 0; i < HEARTS; i++) h += '<i class="zb-can' + (i >= cans ? ' lost' : '') + '">' + CAN + '</i>';
    cansEl.innerHTML = h;
    levelEl.textContent = rows === TUTORIAL ? tr('Practice rink') : tr('Rink {0} · spare fuel {1}', tier, st ? st.tank - st.r.rough : spare(tier - 1, G.mumMode));
    retryEl.textContent = tr('Retry');
    retryEl.hidden = cans <= 1;   // on the last jerry can Retry would just end the run, so it goes away (owner, 17 Dec)
    retryEl.setAttribute('aria-label', tr('Start this rink again (costs a jerry can)'));
  }

  const game = {
    label: 'Points', label2: 'Fuel', nocount: true, hint: '',
    view: () => view,
    peek: () => ({ mode, cans, score, tier, played, rows, at: st && st.at, fuel: st && st.fuel, rough: st && st.rough, route: st && st.route.slice(), lay }),
    drive: (j) => step(j),
    screenOf(i) { const p = spot(i), rc = cv.getBoundingClientRect(); return { x: rc.left + p.x + lay.t / 2, y: rc.top + p.y + lay.t / 2 }; },
    tutSpot(key) { if (key !== 'start' || !st) return null; const s = game.screenOf(st.at); return { spot: s }; },
    start() {
      if (!view) build();
      tut = K.tutoring(); tier = 0; played = 0; cans = HEARTS; score = 0; firstMove = false; sawClean = false; rows = null;
      if (!gauge) { gauge = document.createElement('span'); gauge.className = 'zb-gauge'; gauge.setAttribute('aria-hidden', 'true'); gaugeFill = document.createElement('i'); gauge.appendChild(gaugeFill); }
      document.querySelector('#gamehud .g-top').appendChild(gauge);   // its own full-width row under the top pills, so it can't be missed (owner, 17 Dec)
      document.getElementById('gamehud').classList.add('zb-on');
      opening = view.start();
      box.hidden = false; begin(false); K.score(0, true); K.hint('');
    },
    opening(dt) {
      if (!opening) return false;
      layout();
      opening = view.draw(dt, st, mode, lay, true);
      return opening;
    },
    stop() {
      opening = false; view.stop();
      document.getElementById('gamehud').classList.remove('zb-on');
      gauge.remove(); box.hidden = true; mode = 'idle'; drag = false;
    },
    go() { K.hint(''); },
    pointer() {},
    key(k) {
      if (mode !== 'drive' || !st) return;
      const w = st.r.w, sd = lay && lay.side;
      const d = { ArrowUp: sd ? -1 : -w, w: sd ? -1 : -w, ArrowDown: sd ? 1 : w, s: sd ? 1 : w, ArrowLeft: sd ? -w : -1, a: sd ? -w : -1, ArrowRight: sd ? w : 1, d: sd ? w : 1 }[k.length === 1 ? k.toLowerCase() : k];
      if (!d) return;
      const x = st.at % w;
      if ((d === -1 && x === 0) || (d === 1 && x === w - 1)) return;
      step(st.at + d);
    },
    update(dt, playing) {
      if (!st) return;
      layout();
      if (playing && mode === 'replay') {
        shown += dt; replay.t += dt;
        while (replay.i < sol.length - 1 && replay.t >= replay.every) { replay.t -= replay.every; replayStep(); }
        if (replay.i >= sol.length - 1 && (replay.hold += dt) > 0.9) end();
      }
      if (playing && (mode === 'won' || mode === 'lost')) {   // not while a tutorial card is up
        wait -= dt;
        if (wait <= 0) {
          if (mode === 'won' && !sawClean) { sawClean = true; if (K.beat('clean')) { view.draw(dt, st, mode, lay, false); return; } }
          begin(mode === 'lost');
        }
      }
      view.draw(dt, st, mode, lay, false);
    },
  };
  G.ext.zamboni = game;
  Object.assign(G.TUTORIALS, {
    zamboni: {
      start: { do: 'tap', target: '#zbBoard canvas', demo: 'swipe', at: 'top', lines: ['Put your finger on the Zamboni and drag to drive it.', 'Drive over every rough square to make the ice smooth.'] },
      fuel: { do: 'tap', at: 'top', lines: ['Every square you drive onto uses one fuel, even ice that is already smooth.', 'There is only a little spare, so plan a route that never goes over the same square twice. Tap anywhere to go on.'] },
      clean: { do: 'tap', at: 'top', lines: ['All smooth! Each rink is worth a point, plus one for every drop of fuel left over.', 'The rinks never stop, but the spare fuel shrinks. Run the tank dry, or tap Retry, and you lose a jerry can. Three jerry cans, then the run is over. Tap anywhere to go on.'] },
      lost: { do: 'tap', at: 'top', lines: ['Out of fuel! The same rink comes back, so try a different route.', 'Tap anywhere to go on.'] },
    },
  });
})(typeof window !== 'undefined' ? (window.PN = window.PN || {}) : globalThis.PN = globalThis.PN || {});
