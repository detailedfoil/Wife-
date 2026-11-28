/* Pikku Norppa: British DLC, mini game 4 (28 Nov 2026): Seaside Splash.
   Swimmy Seal for Dave: he is swimming in the murky sea under a rainy seaside pier, in his goggles. Tap to swim up, stop and he
   sinks. He slips between the barnacled pier legs above and the piles of tyres, cones and shopping trolleys dumped below. A quid
   floating in a gap is a bonus point (the fish in the seal version). The rules and numbers are Swimmy Seal's exactly: the same gap
   sizes, speeds, gravity and spacing, three goes and the average counts (one go in Mum Mode), and the same online race picture.
   Plugs into games.js as Games.ext.swim while the DLC is on; the seal version is untouched. */
(function (PN) {
  'use strict';
  if (!PN.Theme || !PN.Theme.geezer || !PN.Games || !PN.Person || !PN.DaveActor) return;
  const T = window.THREE, U = PN.U, W = PN.World, A = PN.Audio, tr = PN.L, G = PN.Games, K = G.kit;
  const PI = Math.PI, H = 4.6, CEIL = 3.9, FLOOR = -3.9, R = 0.27, N = 12;
  const rs = (k) => (Math.random() - 0.5) * 2 * k, rnd = Math.random;
  const grnd = () => G.rnd(), grs = (k) => (grnd() - 0.5) * 2 * k;
  const mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85 }, o || {}));
  const mesh = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); return o; };
  const grp = (...k) => { const g = new T.Group(); k.forEach((o) => g.add(o)); return g; };

  let view = null, scene, camera, rig, tip, player, obs = [], drift = [], rays = [], bubbles = null, rain = null, clock = 0, used = 5;
  let halfW = 2.2, sx = -1, y = 0, vy = 0, dead = false, lastGapY = 0, score = 0, live = false, go = 1, goes = 3, scores = [0], avg = 0, wait = 0;
  const spacing = () => G.mumMode ? 4.75 : 3.55;
  const need = () => U.clamp(Math.ceil((2 * halfW + 3.2 + 5) / spacing()) + 1, 5, N);

  /* ---- the sea ---- */
  const sceneTextures = [];
  function paintTexture(width, height, draw) {
    const texture = U.tex(width, height, draw);
    sceneTextures.push(texture);
    return texture;
  }

  function backdrop() {
    const map = paintTexture(1536, 384, (c, w, h) => {
      const r = U.rng(311), sea = c.createLinearGradient(0, 0, 0, h);
      [[0, '#8fa79c'], [0.3, '#5f7d72'], [0.7, '#3a5650'], [1, '#22332f']].forEach(([s, col]) => sea.addColorStop(s, col));
      c.fillStyle = sea; c.fillRect(0, 0, w, h);
      // Faded X-bracing and bolt plates belong to the distant pier, behind the swim lane.
      for (let x = -45; x < w; x += 84) {
        c.strokeStyle = 'rgba(43,72,68,.35)'; c.lineWidth = 5;
        c.beginPath(); c.moveTo(x, 33); c.lineTo(x + 84, 129);
        c.moveTo(x + 84, 33); c.lineTo(x, 129); c.stroke();
        c.fillStyle = '#506f67'; c.fillRect(x - 4, 0, 9, h * 0.87);
        for (const y of [32, 124]) {
          c.fillStyle = '#71867b'; c.fillRect(x - 5, y, 11, 5);
        }
      }
      // Broken streaks of light just below the surface.
      for (let i = 0; i < 440; i++) {
        const y = r() * r() * h * 0.36, x = r() * w;
        c.fillStyle = 'rgba(193,217,190,.15)';
        c.fillRect(x, y, 4 + r() * 20, 0.8 + r());
      }
      // the seabed far away, with the odd lump of rubbish
      c.fillStyle = '#3d4a42'; c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w; x += 48) c.lineTo(x, h * 0.86 - r() * 18);
      c.lineTo(w, h); c.fill();
      c.strokeStyle = 'rgba(30,36,32,.7)'; c.lineWidth = 4;
      for (let i = 0; i < 14; i++) { const x = r() * w, yy = h * 0.86; c.beginPath(); c.arc(x, yy, 7 + r() * 6, 0, PI * 2); c.stroke(); }
      for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(210,220,200,' + (0.05 + r() * 0.1) + ')'; c.fillRect(r() * w, r() * h * 0.85, 2, 2); }   // muck in the water
    });
    const plane = mesh(new T.PlaneGeometry(58, 15), new T.MeshBasicMaterial({ map, fog: false, toneMapped: false }), 0, -0.4, -4);
    return plane;
  }
  function shingle() {
    return paintTexture(256, 128, (c, w, h) => {
      c.fillStyle = '#6a685c'; c.fillRect(0, 0, w, h); const r = U.rng(9);
      for (let i = 0; i < 500; i++) { const g = 70 + r() * 90 | 0; c.fillStyle = `rgb(${g},${g - 4},${g - 14})`; c.beginPath(); c.ellipse(r() * w, r() * h, 2 + r() * 4, 1.5 + r() * 3, r() * 3, 0, PI * 2); c.fill(); }
    });
  }
  function build() {
    scene = new T.Scene();
    scene.background = paintTexture(4, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#7f8c93'); g.addColorStop(0.12, '#7f8c93'); g.addColorStop(0.13, '#7a968c'); g.addColorStop(1, '#203330'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    scene.fog = new T.FogExp2(0x4d6a62, 0.025);
    scene.add(new T.HemisphereLight(0xd8e4dc, 0x2a3a32, 1.9));
    const sun = new T.DirectionalLight(0xffffff, 1.0); sun.position.set(3, 8, 5); scene.add(sun);
    camera = new T.PerspectiveCamera(40, 1, 0.1, 200);
    rig = new T.Group(); scene.add(rig);
    view = { scene, camera, rig };
    scene.add(backdrop());

    // above the water: a grey sky strip, the pier deck and its railings, and the rain
    const shore = paintTexture(1024, 192, (c, w, h) => {
      const sky = c.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#91a5b0'); sky.addColorStop(0.65, '#c3ccc4'); sky.addColorStop(1, '#93b1a5');
      c.fillStyle = sky; c.fillRect(0, 0, w, h);
      const r = U.rng(56);
      for (let x = 0; x < w; x += 19) {
        const roof = 115 + r() * 18;
        c.fillStyle = '#8a9c9a'; c.fillRect(x, roof, 16, 25);
        c.beginPath(); c.moveTo(x - 1, roof); c.lineTo(x + 8, roof - 9);
        c.lineTo(x + 17, roof); c.fill();
      }
      const sea = c.createLinearGradient(0, 143, 0, h);
      sea.addColorStop(0, '#87aa9f'); sea.addColorStop(1, '#749589');
      c.fillStyle = sea; c.fillRect(0, 143, w, h - 143);
    });
    shore.wrapS = T.RepeatWrapping; shore.repeat.x = 4;
    scene.add(mesh(new T.PlaneGeometry(80, 4), new T.MeshBasicMaterial({ map: shore, fog: false, toneMapped: false }), 0, CEIL + 2, -3.9));
    const deck = mat(0x5a4636, { roughness: 1 });
    scene.add(mesh(new T.BoxGeometry(80, 0.3, 3), deck, 0, CEIL + 0.65, -0.6));
    for (let i = -40; i <= 40; i++) scene.add(mesh(new T.BoxGeometry(0.06, 0.5, 0.06), mat(0xe8e8e0), i * 0.9, CEIL + 1.05, 0.9));
    scene.add(mesh(new T.BoxGeometry(80, 0.06, 0.06), mat(0xe8e8e0), 0, CEIL + 1.3, 0.9));
    // the surface from below: a bright wobbly line with a shimmer just under it
    const surf = mesh(new T.PlaneGeometry(80, 0.035), new T.MeshBasicMaterial({ color: 0xdfeee6, transparent: true, opacity: 0.85, fog: false, toneMapped: false }), 0, CEIL + 0.02, 0.5);
    const shine = mesh(new T.PlaneGeometry(80, 0.7), new T.MeshBasicMaterial({ color: 0xb8d4c8, transparent: true, opacity: 0.09, depthWrite: false, fog: false, toneMapped: false }), 0, CEIL - 0.3, 0.45);
    scene.add(surf, shine);
    const NR = 220, pos = new Float32Array(NR * 6), seed = new Float32Array(NR * 3);
    for (let i = 0; i < NR; i++) { seed[i * 3] = rs(14); seed[i * 3 + 1] = rnd() * 2; seed[i * 3 + 2] = -rnd() * 2.5 + 0.8; }
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(pos, 3));
    const ro = new T.LineSegments(rg, new T.LineBasicMaterial({ color: 0xeef4f8, transparent: true, opacity: 0.7, depthWrite: false, fog: false, toneMapped: false }));
    ro.frustumCulled = false; scene.add(ro); rain = { o: ro, pos, seed, N: NR, t: 0 };

    // the seabed: shingle, with rubbish and weed drifting past
    const sm = shingle(); sm.wrapS = sm.wrapT = T.RepeatWrapping; sm.repeat.set(10, 1);
    scene.add(mesh(new T.BoxGeometry(80, 3, 4), mat(0xffffff, { map: sm, roughness: 1 }), 0, FLOOR - 1.5 + 0.05, -1));
    const tyreM = mat(0x1c1c1e, { roughness: 0.7 }), weedM = mat(0x4f7a3a, { side: T.DoubleSide }), canM = mat(0xc8ccd2, { metalness: 0.6, roughness: 0.4 });
    for (let i = 0; i < 12; i++) {
      const k = i % 3;
      let o;
      if (k === 0) { o = mesh(new T.TorusGeometry(0.3, 0.12, 8, 18), tyreM, 0, FLOOR + 0.25, -0.8 + rs(0.4)); o.rotation.x = 0.4; }
      else if (k === 1) { o = mesh(new T.CylinderGeometry(0.08, 0.08, 0.22, 10), canM, 0, FLOOR + 0.1, -0.5 + rs(0.5)); o.rotation.z = PI / 2; }
      else { o = grp(...[0, 1, 2].map((j) => { const b = mesh(new T.PlaneGeometry(0.12, 0.7 + rnd() * 0.4), weedM, (j - 1) * 0.1, 0.35, 0); b.rotation.z = (j - 1) * 0.25; return b; })); o.position.set(0, FLOOR, -0.6 + rs(0.4)); }
      o.userData.x = i * 2.1 + rs(0.6); scene.add(o); drift.push(o);
    }
    // a little murky daylight coming down from the surface
    const rayMap = paintTexture(64, 128, (c, w, h) => {
      const e = c.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'transparent'); e.addColorStop(0.5, '#eef6e8'); e.addColorStop(1, 'transparent');
      c.fillStyle = e; c.fillRect(0, 0, w, h);
      const f = c.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#fff'); f.addColorStop(1, 'transparent');
      c.globalCompositeOperation = 'destination-in'; c.fillStyle = f; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over';
    });
    const rayM = new T.MeshBasicMaterial({ map: rayMap, color: 0xdce8d4, transparent: true, opacity: 0.16, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
    for (let i = 0; i < 4; i++) { const r = mesh(new T.PlaneGeometry(1 + rnd(), 9), rayM, -4 + i * 2.6, -0.6, -1.9); r.rotation.z = 0.25; r.userData.ph = rnd() * 6; scene.add(r); rays.push(r); }

    // the gaps: a pier leg coming down from above, a pile of dumped rubbish coming up from below, and sometimes a quid
    const grain = paintTexture(128, 512, (c, w, h) => {
      const r = U.rng(83);
      c.fillStyle = '#80644d'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 330; i++) {
        const x = r() * w, y = r() * h;
        c.strokeStyle = i % 3 ? 'rgba(55,40,35,.32)' : 'rgba(203,181,137,.35)';
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 3, y + 19, x + 1, y + 15 + r() * 65); c.stroke();
      }
    });
    const wood = mat(0xffffff, { map: grain, roughness: 1 }), weed = mat(0x3f6a34, { roughness: 1 }), barn = mat(0xc8c8bc, { roughness: 1 }), iron = mat(0x7a4a2a, { metalness: 0.4, roughness: 0.7 });
    const cone = mat(0xf06a1c, { roughness: 0.6 }), band = mat(0xf2f2f2), wire = mat(0xb8bcc4, { metalness: 0.7, roughness: 0.35 }), crate = mat(0x2a62b0, { roughness: 0.7 });
    const gold = mat(0xffc830, { metalness: 0.85, roughness: 0.25, emissive: 0x8a6008, emissiveIntensity: 0.5 });
    const tyreGeo = new T.TorusGeometry(0.33, 0.13, 8, 20);
    for (let i = 0; i < N; i++) {
      const g = new T.Group();
      // the pier leg: its bottom end sits at y 0, and it runs up out of the water
      const leg = grp(mesh(new T.CylinderGeometry(0.36, 0.38, 12, 14), wood, 0, 6, 0), mesh(new T.CylinderGeometry(0.4, 0.4, 0.55, 14), weed, 0, 0.3, 0), mesh(new T.CylinderGeometry(0.39, 0.39, 0.12, 14), iron, 0, 1.6, 0));
      for (let b = 0; b < 9; b++) { const a = rnd() * PI * 2, yy = 0.1 + rnd() * 1.3; leg.add(mesh(new T.SphereGeometry(0.05 + rnd() * 0.04, 6, 5), barn, Math.sin(a) * 0.38, yy, Math.cos(a) * 0.38)); }
      leg.rotation.y = rnd() * 3;
      // the rubbish pile: its top sits at y 0, and it runs down under the seabed
      const pile = new T.Group(), top = i % 3;
      if (top === 0) pile.add(mesh(new T.ConeGeometry(0.28, 0.6, 14), cone, 0, -0.3, 0), mesh(new T.CylinderGeometry(0.17, 0.2, 0.1, 14), band, 0, -0.28, 0), mesh(new T.BoxGeometry(0.62, 0.06, 0.62), cone, 0, -0.63, 0));
      else if (top === 1) {                      // a shopping trolley on its side
        const t = new T.Group();
        [[0, -0.02], [0, -0.58]].forEach(([x, yy]) => t.add(mesh(new T.BoxGeometry(0.8, 0.03, 0.5), wire, x, yy, 0)));
        for (let k = -3; k <= 3; k++) t.add(mesh(new T.BoxGeometry(0.02, 0.56, 0.02), wire, k * 0.13, -0.3, 0.25), mesh(new T.BoxGeometry(0.02, 0.56, 0.02), wire, k * 0.13, -0.3, -0.25));
        t.add(mesh(new T.BoxGeometry(0.03, 0.56, 0.5), wire, 0.4, -0.3, 0), mesh(new T.BoxGeometry(0.03, 0.56, 0.5), wire, -0.4, -0.3, 0));
        t.add(...[[-0.3, 0.2], [0.3, 0.2], [-0.3, -0.2], [0.3, -0.2]].map(([x, z]) => mesh(new T.CylinderGeometry(0.06, 0.06, 0.04, 10), mat(0x1a1a1a), x, -0.64, z)));
        t.rotation.z = rs(0.08); pile.add(t);
      } else pile.add(mesh(new T.BoxGeometry(0.62, 0.42, 0.5), crate, 0, -0.21, 0), mesh(new T.BoxGeometry(0.5, 0.04, 0.45), mat(0x1a4a90), 0, -0.02, 0));   // a milk crate
      for (let k = 0; k < 24; k++) { const t = mesh(tyreGeo, mat(0x1c1c1e, { roughness: 0.75 }), rs(0.08), -0.78 - k * 0.27, rs(0.06)); t.rotation.x = PI / 2 + rs(0.1); pile.add(t); }
      // the quid
      const coin = grp(mesh(new T.CylinderGeometry(0.16, 0.16, 0.04, 18), gold, 0, 0, 0)); coin.children[0].rotation.x = PI / 2;
      g.add(leg, pile, coin); scene.add(g);
      obs.push({ g, leg, pile, coin, x: 0, top: 0, bot: 0, mid: 0, passed: false, hasCoin: false });
    }

    // Dave, lying flat to swim: rig (moves and tilts) > tip (lays him down) > Dave (faces the way he swims)
    player = PN.Avatar({ look: 'dave', pose: 'swim' }); player.freeY = true; player.shadow.visible = false;
    tip = new T.Group(); tip.rotation.z = -PI / 2; tip.scale.setScalar(0.6); rig.add(tip);
    player.g.rotation.y = PI / 2; player.g.position.set(0, -0.85, 0); tip.add(player.g);
    bubbles = puffs(40, 0xdff2ea, 0.55);
  }
  /* Swimming goggles on Dave's head bone. Sizes are in the head's own space, measured from his eye whites (centred at x ±0.068,
     y 0.256, front at z 0.29; the head is 0.45 wide). */
  function goggles() {
    const m = player && player.model; if (!m || player.goggles) return;
    const head = m.bones['mixamorig:Head']; if (!head) return;
    const lens = mat(0x2a7ab8, { metalness: 0.4, roughness: 0.1, transparent: true, opacity: 0.7 }), rim = mat(0x1e1e24, { roughness: 0.5 });
    const g = new T.Group();
    [-0.068, 0.068].forEach((x) => {
      g.add(mesh(new T.TorusGeometry(0.068, 0.017, 8, 20), rim, x, 0.256, 0.305));
      g.add(mesh(new T.CircleGeometry(0.064, 20), lens, x, 0.256, 0.31));
    });
    g.add(mesh(new T.BoxGeometry(0.04, 0.014, 0.014), rim, 0, 0.26, 0.31));
    [-1, 1].forEach((k) => { const b = mesh(new T.BoxGeometry(0.1, 0.022, 0.022), rim, k * 0.17, 0.256, 0.25); b.rotation.y = k * 0.9; g.add(b); });   // the strap, where it meets the lenses
    head.add(g); player.goggles = g;
  }
  function puffs(n, color, opacity) {
    const geo = new T.SphereGeometry(1, 8, 6), m = new T.MeshBasicMaterial({ color, transparent: true, opacity, toneMapped: false, depthWrite: false });
    const list = []; let next = 0;
    for (let i = 0; i < n; i++) { const o = new T.Mesh(geo, m); o.visible = false; scene.add(o); list.push({ m: o, life: 0, max: 1, vx: 0, vy: 0, vz: 0, g: 0, r: 0.1 }); }
    return {
      emit(x, yy, z, count, speed, r, life, grav) {
        for (let i = 0; i < count; i++) {
          const p = list[next++ % n]; p.m.position.set(x + rs(r), yy + rs(r), z + rs(r));
          p.vx = rs(speed); p.vy = rs(speed) * 0.6 + speed * 0.5; p.vz = rs(speed); p.r = r * (0.6 + rnd() * 0.8); p.life = p.max = life * (0.7 + rnd() * 0.6); p.g = grav;
          p.m.scale.setScalar(p.r); p.m.visible = true;
        }
      },
      update(dt, dx) {
        list.forEach((p) => {
          if (p.life <= 0) return; p.life -= dt; if (p.life <= 0) { p.m.visible = false; return; }
          p.vy -= p.g * dt; p.m.position.x += p.vx * dt + dx; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
          if (p.m.position.y > CEIL) p.life = 0;
          p.m.scale.setScalar(p.r * (0.4 + 0.6 * p.life / p.max));
        });
      },
      clear() { list.forEach((p) => { p.life = 0; p.m.visible = false; }); },
    };
  }

  /* ---- Swimmy Seal's rules, unchanged ---- */
  function place(o, x) {
    const gap = G.mumMode ? 3.2 : 2.45 - Math.min(0.55, score * 0.025);
    const mid = G.mumMode ? grs(0.7) : U.clamp(lastGapY + grs(2.4), -2.2, 2.2);
    lastGapY = mid;
    o.x = x; o.mid = mid; o.top = mid + gap / 2; o.bot = mid - gap / 2; o.passed = false;
    o.leg.position.y = o.top; o.pile.position.y = o.bot;
    o.hasCoin = grnd() < 0.45; o.coin.visible = o.hasCoin;
    o.g.position.x = x;
  }
  function flap() {
    if (dead) return;
    vy = 4.6;
    A.play('bubble');
    bubbles.emit(sx - 0.45, y, 0.25, 3, 0.5, 0.07, 0.9, -2.6);
    player.gesture('stroke', true);
  }
  function tally() {
    scores[go - 1] = score;
    avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    K.result(avg);
  }
  function point() { score++; K.shown(score); tally(); }
  function die() {
    dead = true;
    A.play('thud');
    player.gesture('bonk', true);
    bubbles.emit(sx, y, 0.3, 12, 1.6, 0.09, 1.1, -2.6);
    if (go < goes) { K.big(tr(score >= 10 ? 'Wow!' : 'Bonk!')); wait = 0.9; }
    else K.over(tr(avg >= 10 ? 'Wow!' : 'Bonk!'));
  }
  function reset() {
    y = 0.3; vy = 0; dead = false; live = false; score = 0; lastGapY = 0;
    G.reseed(go);
    bubbles.clear();
    halfW = H * W.aspect;
    used = need();
    obs.forEach((o, i) => { o.g.visible = i < used; if (i < used) place(o, halfW + 3.2 + i * (spacing() - 0.05)); });
  }
  function nextGo() {
    go++; reset(); scores.push(0); tally();
    K.time(go + '/' + goes); K.shown(0); K.hint(''); K.big('');
    live = true; flap();
  }
  const speed0 = () => (dead ? 0 : live ? 2.7 + Math.min(1.5, score * 0.06) : 1.2);
  const tap = () => { if (dead) { if (go < goes && wait <= 0) nextGo(); } else flap(); };

  G.ext.swim = {
    label: 'Gaps', label2: 'Go', hint: 'Tap to swim up. Three goes, and the average counts.',
    view: () => view,
    start() {
      if (!view) build();
      go = 1; goes = G.mumMode ? 1 : 3; scores = [0]; avg = 0; wait = 0;
      reset();
      K.time(go + '/' + goes);
    },
    go() { live = true; flap(); },
    snap() {
      const n = (v) => Math.round(U.clamp(v, -0.5, 1.5) * 100) / 100, span = CEIL - FLOOR;
      return { y: n((y - FLOOR) / span), d: dead ? 1 : 0, o: obs.slice(0, used).filter((o) => o.x > -halfW - 1 && o.x < halfW + 1).map((o) => [n((o.x + halfW) / (2 * halfW)), n((o.top - FLOOR) / span), n((o.bot - FLOOR) / span)]), s: n((sx + halfW) / (2 * halfW)), v: Math.round(speed0() / (2 * halfW) * 1000) / 1000 };
    },
    pointer(type) { if (type === 'down') tap(); },
    key(k) { if (k === ' ' || k === 'ArrowUp' || k === 'w') tap(); },
    update(dt, playing) {
      if (!view) return;
      clock += dt;
      camera.aspect = W.aspect; camera.fov = W.camera.fov; camera.updateProjectionMatrix();
      camera.position.set(0, 0, H / Math.tan(camera.fov * PI / 360)); camera.lookAt(0, 0, 0);
      halfW = H * W.aspect; sx = -halfW * 0.42;
      const speed = dead ? 0 : live ? 2.7 + (G.mumMode ? 0 : Math.min(1.5, score * 0.06)) : 1.2;
      const motion = dt * (G.mumMode ? 0.64 : 1), dx = speed * motion;
      drift.forEach((m) => { m.userData.x -= dx; if (m.userData.x < -12.6) m.userData.x += 25.2; m.position.x = m.userData.x; });
      rays.forEach((r) => { r.rotation.z = 0.25 + Math.sin(clock * 0.35 + r.userData.ph) * 0.05; });
      rain.t += dt;
      for (let i = 0; i < rain.N; i++) { const s = rain.seed, yy = CEIL + ((s[i * 3 + 1] - rain.t * 9) % 2 + 2) % 2, x = s[i * 3] - (yy - CEIL) * 0.1, z = s[i * 3 + 2]; rain.pos.set([x, yy, z, x - 0.02, yy + 0.3, z], i * 6); }
      rain.o.geometry.attributes.position.needsUpdate = true;
      goggles();
      // Dave
      if (!live) y = 0.3 + Math.sin(clock * 2.2) * 0.18;
      else {
        vy = Math.max(-6, vy - 11 * motion);
        y += vy * motion;
        if (y + R > CEIL) { y = CEIL - R; vy = Math.min(vy, 0); }
        if (y - R < FLOOR) { y = FLOOR + R; if (G.mumMode) vy = 0; else if (!dead) die(); }
      }
      rig.position.set(sx, y, 0);
      rig.rotation.z = U.damp(rig.rotation.z, live ? U.clamp(vy * 0.11, -0.75, 0.5) : 0, 10, dt);
      // pier legs above, rubbish below
      let far = -99;
      for (let i = 0; i < used; i++) if (obs[i].x > far) far = obs[i].x;
      for (const want = need(); used < want; used++) { const o = obs[used]; o.g.visible = true; place(o, far + spacing() - 0.25 + grnd() * 0.5); far = o.x; }
      obs.slice(0, used).forEach((o) => {
        if (live) o.x -= dx;
        if (o.x < -halfW - 1.6) { place(o, far + spacing() - 0.25 + grnd() * 0.5); far = o.x; }
        o.g.position.x = o.x;
        if (o.hasCoin) { o.coin.position.y = o.mid + Math.sin(clock * 3 + o.x) * 0.12; o.coin.rotation.y = clock * 3 + o.x; }
        if (!playing || dead) return;
        const ax = Math.abs(o.x - sx);
        if (ax < 0.44 + R * 0.8 && (y + R > o.top || y - R < o.bot)) { die(); return; }
        if (o.hasCoin && ax < 0.55 && Math.abs(o.coin.position.y - y) < 0.6) {
          o.hasCoin = false; o.coin.visible = false;
          point(); A.play('sparkle'); K.beat('fish');
          bubbles.emit(o.x, o.mid, 0.2, 5, 0.9, 0.06, 0.7, -2);
        }
        if (!o.passed && o.x + 0.5 < sx - R) { o.passed = true; point(); A.play('pop'); K.hint(''); }
      });
      bubbles.update(dt, -dx);
      if (live && !dead && rnd() < dt * 2) bubbles.emit(sx + 0.5, y + 0.1, 0.2, 1, 0.2, 0.05, 1, -2.2);
      if (dead && go < goes && wait > 0 && playing) { wait -= dt; if (wait <= 0) { K.hint(tr('Average so far: {0}. Tap for go {1} of {2}.', avg, go + 1, goes)); K.beat('again'); } }
      player.update(dt, clock, null);
    },
    peek: () => (view ? { y, vy, dead, live, score, go, avg, sx, obs: obs.slice(0, used).map((o) => [o.x, o.top, o.bot]) } : null),
    stop() {
      sceneTextures.splice(0).forEach(texture => U.releaseTex(texture));
      if (player && player.goggles) { player.goggles.parent && player.goggles.parent.remove(player.goggles); player.goggles = null; }
      if (scene) scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      view = null; scene = camera = rig = tip = player = rain = bubbles = null; obs = []; drift = []; rays = [];
    },
  };

  Object.assign(PN.Theme.words, {
    'Slip through the gaps between the ice and the kelp.': ['Slip through the gaps between the pier legs and the junk.', 'Pujottele laiturin tolppien ja romukasojen välistä.'],
    'Tap to swim up. Three goes, and the average counts.': ['Tap to swim up. Three goes, and the average counts.', 'Napauta, niin Dave ui ylöspäin. Kolme yritystä, keskiarvo lasketaan.'],
    'Yum! A fish in a gap is a bonus point.': ['Nice! A quid in a gap is a bonus point.', 'Jes! Punta raossa on bonuspiste.'],
  });
})(window.PN = window.PN || {});
