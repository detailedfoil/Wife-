/* Pikku Norppa: British DLC, mini game 3 (28 Nov 2026): Scrap Dash.
   Fish Rain for Dave: it is chucking it down at the scrapyard and the crane magnet is dropping scrap metal. Dave holds a bin bag
   open and slides about to catch it. Same rules as Fish Rain, with the same numbers: 45 seconds, the same fall speeds and sway, the
   rarer scrap falls less often, the gold-plated trophy is worth 3, and a car battery (instead of the snowball) knocks a point off and
   stuns him for a second. The scrap dealer pays in scran: each bit of scrap is tied to the food it replaces, so what he catches goes
   to the pantry exactly as the fish did. Plugs into games.js as Games.ext.catch while the DLC is on; the seal version is untouched. */
(function (PN) {
  'use strict';
  if (!PN.Theme || !PN.Theme.geezer || !PN.Games || !PN.Person || !PN.DaveActor) return;
  const T = window.THREE, U = PN.U, W = PN.World, A = PN.Audio, tr = PN.L, G = PN.Games, K = G.kit, D = PN.DATA;
  const TAU = Math.PI * 2, LEN = 45, TRAY_Y = 1.15;
  const FISH_W = [0, 64, 22, 8, 2.5, 0.7];
  const rs = (k) => (Math.random() - 0.5) * 2 * k;
  let view = null, scene, camera, rain = null, player, tray, bag, magnet, cable, items = [], mud = [], clock = 0, half = 2.5, st = null, shownW = 0, nextMud = 0;
  const mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85 }, o || {}));
  const mesh = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; return o; };
  const sph = (r, m, x, y, z, sx, sy, sz) => { const o = mesh(new T.SphereGeometry(r, 14, 10), m, x, y, z); o.scale.set(sx || 1, sy || 1, sz || 1); return o; };
  const cyl = (rt, rb, h, m, x, y, z) => mesh(new T.CylinderGeometry(rt, rb, h, 18), m, x, y, z);
  const box = (w, h, d, m, x, y, z) => mesh(new T.BoxGeometry(w, h, d), m, x, y, z);
  const tor = (r, t, m, x, y, z) => mesh(new T.TorusGeometry(r, t, 8, 20), m, x, y, z);
  const grp = (...k) => { const g = new T.Group(); k.forEach((o) => g.add(o)); return g; };
  const rotx = (o, a) => { o.rotation.x = a; return o; };
  const roty = (o, a) => { o.rotation.y = a; return o; };
  const rotz = (o, a) => { o.rotation.z = a; return o; };
  const v1 = new T.Vector3();

  /* ---- the scrap: one little model for each of the fish it replaces (same ids, so the pantry gets the same food) ---- */
  const STEEL = (c) => mat(c, { metalness: 0.7, roughness: 0.4 });
  const can = (c, h) => grp(cyl(0.13, 0.13, h || 0.28, STEEL(c), 0, 0, 0), tor(0.125, 0.012, STEEL(0xd8dade), 0, (h || 0.28) / 2, 0), tor(0.125, 0.012, STEEL(0xd8dade), 0, -(h || 0.28) / 2, 0));
  const FOODS = {
    muikku: () => rotx(can(0xc8ccd2), 0.4),                                              // tin can
    kuore: () => rotx(can(0xd8803a, 0.2), 0.3),                                         // bean tin
    ahven: () => grp(tor(0.24, 0.035, mat(0x2a2a2e), 0, 0, 0), tor(0.2, 0.012, STEEL(0xb8bcc2), 0, 0, 0), cyl(0.03, 0.03, 0.06, STEEL(0xb8bcc2), 0, 0, 0)),   // bike wheel
    sarki: () => grp(sph(0.17, STEEL(0xc83030), 0, 0, 0, 1, 0.9, 1), cyl(0.05, 0.08, 0.1, STEEL(0xc83030), 0, 0.17, 0), tor(0.1, 0.018, mat(0x2a2a2e), 0.14, 0.04, 0), cyl(0.012, 0.025, 0.2, STEEL(0xc83030), -0.2, 0.04, 0)),  // kettle
    kiiski: () => grp(box(0.07, 0.42, 0.03, STEEL(0xaab0b8), 0, 0, 0), tor(0.075, 0.025, STEEL(0xaab0b8), 0, 0.22, 0), box(0.1, 0.08, 0.03, STEEL(0xaab0b8), 0, -0.22, 0)),   // spanner
    siika: () => grp(box(0.5, 0.36, 0.08, STEEL(0xe8e8e4), 0, 0, 0), ...[-0.18, -0.06, 0.06, 0.18].map((x) => box(0.05, 0.32, 0.1, STEEL(0xd2d2ce), x, 0, 0.02))),   // radiator
    harjus: () => grp(rotz(cyl(0.035, 0.035, 0.6, STEEL(0xc8743a), 0, 0, 0), Math.PI / 2), rotz(tor(0.1, 0.035, STEEL(0xc8743a), 0.3, 0, 0), 0)),   // copper pipe
    made: () => grp(rotz(cyl(0.06, 0.06, 0.55, STEEL(0x7a7e86), 0, 0, 0), Math.PI / 2), rotz(cyl(0.1, 0.1, 0.18, STEEL(0x6a6e76), 0.18, 0, 0), Math.PI / 2)),   // exhaust
    hauki: () => grp(cyl(0.2, 0.18, 0.06, STEEL(0x2a2a2e), 0, 0, 0), box(0.3, 0.035, 0.06, STEEL(0x2a2a2e), 0.3, 0.02, 0)),   // frying pan
    kuha: () => grp(box(0.42, 0.24, 0.24, STEEL(0xd0d2d6), 0, 0, 0), box(0.3, 0.02, 0.04, mat(0x1a1a1a), 0, 0.13, 0), box(0.06, 0.06, 0.04, mat(0xc82a2a), 0.17, 0.0, 0.13)),   // toaster
    taimen: () => grp(cyl(0.09, 0.09, 0.42, mat(0xc82a2a, { metalness: 0.5 }), 0, 0, 0), sph(0.09, mat(0xc82a2a, { metalness: 0.5 }), 0, 0.21, 0), cyl(0.025, 0.025, 0.1, mat(0x2a2a2e), 0.04, 0.3, 0)),   // fire extinguisher
    nieria: () => grp(cyl(0.04, 0.07, 0.34, STEEL(0xd8b040), 0, 0, 0), cyl(0.12, 0.05, 0.08, STEEL(0xd8b040), 0, -0.2, 0), sph(0.07, STEEL(0xd8b040), 0, 0.2, 0)),   // brass lamp
    lohi: () => grp(cyl(0.3, 0.3, 0.05, STEEL(0xbcc0c6), 0, 0, 0), cyl(0.1, 0.1, 0.07, STEEL(0x8a8e96), 0, 0.02, 0), ...[0, 1, 2, 3, 4].map((i) => cyl(0.02, 0.02, 0.08, STEEL(0x6a6e76), Math.cos(i * 1.256) * 0.18, 0.02, Math.sin(i * 1.256) * 0.18))),   // hubcap
    kultamuikku: () => grp(cyl(0.08, 0.1, 0.06, STEEL(0xffc830), 0, -0.2, 0), cyl(0.025, 0.025, 0.2, STEEL(0xffc830), 0, -0.1, 0), cyl(0.17, 0.08, 0.26, mat(0xffc830, { emissive: 0xe8a010, emissiveIntensity: 0.6, metalness: 0.8, roughness: 0.2 }), 0, 0.1, 0), tor(0.17, 0.02, STEEL(0xffe27a), 0, 0.23, 0)),   // gold-plated trophy
  };
  const slipper = () => grp(box(0.44, 0.3, 0.26, mat(0x2a2a30, { roughness: 0.6 }), 0, 0, 0), box(0.1, 0.05, 0.1, mat(0xc8ccd2, { metalness: 0.8 }), -0.12, 0.17, 0), box(0.1, 0.05, 0.1, mat(0xc82a2a), 0.12, 0.17, 0));   // an old car battery

  /* ---- the garden ---- */
  function yard() {
    return U.tex(256, 256, (c, w, h) => {
      c.fillStyle = '#6a6254'; c.fillRect(0, 0, w, h); const r = U.rng(21);
      for (let i = 0; i < 600; i++) { c.fillStyle = r() < 0.5 ? 'rgba(30,26,20,.35)' : 'rgba(150,140,120,.25)'; c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
      for (let i = 0; i < 12; i++) { const x = r() * w, y = r() * h, rad = 12 + r() * 26, gr = c.createRadialGradient(x, y, 2, x, y, rad); gr.addColorStop(0, 'rgba(20,18,16,.6)'); gr.addColorStop(1, 'rgba(20,18,16,0)'); c.fillStyle = gr; c.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    });
  }
  function build() {
    scene = new T.Scene();
    scene.background = U.tex(4, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5a6570'); g.addColorStop(1, '#98a2a9'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    scene.fog = new T.Fog(0x8f9aa2, 16, 40);
    scene.add(new T.HemisphereLight(0xdfe6ea, 0x4a4a40, 1.6));
    const sun = new T.DirectionalLight(0xffffff, 0.9); sun.position.set(-4, 9, 6); scene.add(sun);
    camera = new T.PerspectiveCamera(40, 1, 0.1, 120); view = { scene, camera };
    const lt = yard(); lt.wrapS = lt.wrapT = T.RepeatWrapping; lt.repeat.set(6, 4);
    const ground = mesh(new T.PlaneGeometry(50, 30), mat(0xffffff, { map: lt, roughness: 0.95 }), 0, 0, -6); ground.rotation.x = -Math.PI / 2; ground.castShadow = false; ground.receiveShadow = true; scene.add(ground);
    [[-1.7, 0.6, 1.1], [1.9, -0.3, 0.8], [0.3, 1.4, 0.6]].forEach(([x, z, r]) => { const p = mesh(new T.CircleGeometry(r, 20), mat(0x4a5058, { roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.75 }), x, 0.03, z); p.rotation.x = -Math.PI / 2; p.scale.y = 0.55; p.castShadow = false; scene.add(p); });
    // corrugated fence, stacked car wrecks, a hut and the crane
    const sheet = mat(0x7a8a90, { metalness: 0.5, roughness: 0.6 });
    for (let i = -14; i <= 14; i++) scene.add(box(0.5, 3.0, 0.06, i % 2 ? sheet : mat(0x6a7a80, { metalness: 0.5, roughness: 0.6 }), i * 0.52, 1.5, -10));
    const wreck = (x, y, z, c, ry) => { const g = grp(box(1.9, 0.5, 0.9, mat(c, { roughness: 0.7 }), 0, 0.5, 0), box(1.0, 0.4, 0.8, mat(c, { roughness: 0.7 }), -0.1, 0.9, 0), box(0.9, 0.3, 0.82, mat(0x9ab0bc, { roughness: 0.2 }), -0.1, 0.9, 0)); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); };
    wreck(-5.5, 0, -7, 0xc83a2a, 0.1); wreck(-5.4, 1.0, -7, 0x2a5aa0, -0.15); wreck(5.6, 0, -6.5, 0xe0c030, -0.1); wreck(4.2, 0, -8, 0x3a8a4a, 0.3); wreck(-3, 0, -8.5, 0xd8d8d4, 0.05);
    scene.add(box(2.6, 2.0, 2.2, mat(0x5a6a76, { metalness: 0.4 }), 7.4, 1.0, -5), box(2.8, 0.1, 2.4, mat(0x3a4048), 7.4, 2.05, -5));
    // the crane: a tall mast, a long arm, and a cable with a magnet (the magnet is moved each frame)
    scene.add(box(0.35, 7.6, 0.35, mat(0xe0b020), 8.8, 3.8, -9), box(20, 0.3, 0.3, mat(0xe0b020), 0, 7.6, -9), box(0.9, 0.7, 0.7, mat(0x3a4048), 8.8, 7.6, -9));
    cable = box(0.03, 6, 0.03, mat(0x2a2a2e), 0, 8, -0.2); magnet = grp(cyl(0.34, 0.34, 0.14, mat(0x3a3a42, { metalness: 0.6 }), 0, 0, 0), tor(0.22, 0.03, mat(0xc82a2a), 0, 0.09, 0)); magnet.position.set(0, 6, -0.2);
    scene.add(cable, magnet);
    // the rain
    const N = 1000, pos = new Float32Array(N * 6), seed = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { seed[i * 3] = (Math.random() - 0.5) * 26; seed[i * 3 + 1] = Math.random() * 14; seed[i * 3 + 2] = (Math.random() - 0.5) * 22; }
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(pos, 3));
    const ro = new T.LineSegments(rg, new T.LineBasicMaterial({ color: 0xdfeaf4, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false }));
    ro.frustumCulled = false; ro.renderOrder = 5; scene.add(ro); rain = { o: ro, pos, seed, N, t: 0 };
    // Dave, holding a bin bag open
    player = PN.Avatar({ look: 'keepy', stand: true, pose: 'tray' }); player.freeY = true; player.shadow.scale.set(0.9, 0.9, 1);
    player.heading = 0; player.g.rotation.y = 0; scene.add(player.g);
    const black = mat(0x16161a, { roughness: 0.25, metalness: 0.1 });
    // a crinkly sack: flat shading on a low-poly lathe gives the plastic creases
    const sack = [[0.02, -0.66], [0.16, -0.64], [0.27, -0.55], [0.32, -0.38], [0.31, -0.18], [0.26, -0.02], [0.24, 0.06], [0.27, 0.1]].map(([r, y]) => new T.Vector2(r, y));
    const crinkle = new T.MeshStandardMaterial({ color: 0x1b1c22, roughness: 0.3, metalness: 0.15, flatShading: true, side: T.DoubleSide });
    bag = mesh(new T.LatheGeometry(sack, 9), crinkle, 0, 0, 0); bag.rotation.y = 0.3;
    const lip = tor(0.27, 0.035, crinkle, 0, 0.1, 0); lip.rotation.x = Math.PI / 2;
    const hole = cyl(0.24, 0.24, 0.01, mat(0x040406), 0, 0.085, 0);
    tray = grp(bag, lip, hole); tray.position.set(0, TRAY_Y, 0.5); scene.add(tray);
    mud = []; const mg = new T.SphereGeometry(1, 6, 5), mm = mat(0xa8aab0, { roughness: 1 });
    for (let i = 0; i < 40; i++) { const m = new T.Mesh(mg, mm); m.visible = false; scene.add(m); mud.push({ m, life: 0, vx: 0, vy: 0, vz: 0, r: 0.05 }); }
  }
  function cone(r, h, m, x, y, z) { return mesh(new T.ConeGeometry(r, h, 16), m, x, y, z); }
  function crumbs(x, y, z, n, col) {
    mud.forEach((p) => { p.m.material.color.setHex(col); });
    for (let i = 0; i < n; i++) { const p = mud[nextMud++ % mud.length]; p.m.position.set(x + rs(0.2), y, z + rs(0.1)); p.vx = rs(1.8); p.vy = 1.5 + Math.random() * 2; p.vz = rs(1.2) + 0.8; p.r = 0.04 + Math.random() * 0.05; p.life = 0.7; p.m.visible = true; p.m.scale.setScalar(p.r); }
  }
  function stepFx(dt) {
    rain.t += dt; const { pos, seed, N } = rain;
    for (let i = 0; i < N; i++) { const y = ((seed[i * 3 + 1] - rain.t * 16) % 14 + 14) % 14 - 0.4, x = seed[i * 3] - y * 0.1, z = seed[i * 3 + 2] + 1; pos.set([x, y, z, x - 0.03, y + 0.6, z], i * 6); }
    rain.o.geometry.attributes.position.needsUpdate = true;
    mud.forEach((p) => { if (p.life <= 0) return; p.life -= dt; if (p.life <= 0) { p.m.visible = false; return; } p.vy -= 10 * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; });
  }

  function fit() {
    const w = window.innerWidth, h = window.innerHeight; shownW = w + h * 1000;
    camera.aspect = W.aspect || w / h; camera.fov = 40; camera.updateProjectionMatrix();
    const tan = Math.tan(camera.fov * Math.PI / 360), d = 11.5;
    camera.position.set(0, 3.4, d); camera.lookAt(0, 2.9, 0);
    half = Math.max(1.25, Math.min(3.4, d * tan * camera.aspect - 0.45));
    // the magnet hangs just inside the top of the picture, and the scrap drops from it
    camera.updateMatrixWorld(true); ndc.set(0, 1); ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin, dir = ray.ray.direction, edge = o.y + dir.y * ((0.3 - o.z) / dir.z);
    st && (st.top = edge - 0.6);
  }
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  function worldX(x, y) {
    const rect = W.renderer.domElement.getBoundingClientRect();
    ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    camera.updateMatrixWorld(true); ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin, dir = ray.ray.direction; return o.x + dir.x * ((0 - o.z) / dir.z);
  }
  function pickFish() {
    const list = D.FISH; let total = 0; list.forEach((f) => { total += FISH_W[f.rarity]; });
    let r = G.rnd() * total; for (let i = 0; i < list.length; i++) { r -= FISH_W[list[i].rarity]; if (r <= 0) return list[i]; }
    return list[0];
  }
  function spawn() {
    const isSlipper = st.clock > 3 && G.rnd() < (0.37) * (G.mumMode ? 0.3 : 1);
    const holder = new T.Group(); let it;
    if (isSlipper) { holder.add(slipper()); holder.scale.setScalar(1.15); it = { m: holder, ball: true, v: 8, spin: 3 }; }
    else {
      const f = pickFish(), model = (FOODS[f.id] || FOODS.muikku)();
      holder.add(model); it = { m: holder, id: f.id, gold: f.rarity === 5, v: 7.4 + G.rnd() * 1.2, spin: rs(3), inner: model };
      if (G.rnd() < 0.9) { it.sway = 0.4 + G.rnd() * 0.7; it.swayF = 2 + G.rnd() * 2.2; it.swayP = G.rnd() * 6.3; }
    }
    const x = G.seeded() ? G.rs(half) : U.clamp(player.g.position.x + rs(3.4), -half, half);
    it.x0 = x; holder.position.set(x, st.top - 0.75, 0.3); scene.add(holder); items.push(it); st.magX = x; st.magT = 0.35;
  }
  function dropOne() {
    if (st.score <= 0) return false;
    st.score--;
    const ids = Object.keys(st.caught).filter((k) => st.caught[k] > 0 && !st.gold[k]);
    if (ids.length) { const k = ids[Math.floor(Math.random() * ids.length)]; st.caught[k]--; K.caught(k, -1); }
    return true;
  }
  function remove(i) { scene.remove(items[i].m); items.splice(i, 1); }

  G.ext.catch = {
    label: 'Scrap',
    label2: 'Time',
    hint: 'Slide to catch the scrap in your bin bag. Dodge the car batteries.',
    start() { build(); items = []; st = { score: 0, tx: 0, vx: 0, stun: 0, spawnT: 0.5, time: LEN, clock: 0, caught: {}, gold: {}, top: 6.6, lastTick: 99, sawSlipper: false }; D.FISH.forEach((f) => { if (f.rarity === 5) st.gold[f.id] = 1; }); fit(); K.time(LEN); },
    go() { K.score(0, true); },
    view: () => view,
    pointer(type, x, y) { if (type === 'up' || !st) return; st.tx = U.clamp(worldX(x, y), -half, half); },
    update(dt, playing) {
      if (!view) return;
      clock += dt; if (shownW !== window.innerWidth + window.innerHeight * 1000) fit();
      stepFx(dt); player.update(dt, clock, null); tray.position.x = player.g.position.x; tray.position.y = TRAY_Y + (player.sq.position.y || 0) * 0.5;
      st.wob = (st.wob || 0) * Math.max(0, 1 - dt * 4);
      const fill = Math.min(1, st.score / 30), wob = Math.sin(clock * 22) * st.wob;
      bag.scale.set(1 + fill * 0.35 + wob * 0.25, 1 + fill * 0.25 - wob * 0.2, 1 + fill * 0.3 + wob * 0.2);
      tray.rotation.z = -st.vx * 0.012 + wob * 0.1;
      st.magX = st.magX == null ? 0 : st.magX; magnet.position.x += (st.magX - magnet.position.x) * Math.min(1, dt * 6); magnet.position.y = st.top - 0.35 + Math.sin(clock * 3) * 0.05; cable.position.x = magnet.position.x; cable.position.y = magnet.position.y + 3; magnet.rotation.z = Math.sin(clock * 2) * 0.05;
      if (!playing) return;
      st.clock += dt;
      const key = K.keys(); if (key) st.tx = U.clamp(st.tx + key * 7 * dt, -half, half);
      if (st.stun > 0) { st.stun -= dt; st.vx = 0; } else {
        const px = player.g.position.x, want = U.damp(px, st.tx, 12, dt), step = U.clamp(want - px, -7.5 * dt, 7.5 * dt);
        player.g.position.x = px + step; st.vx = step / Math.max(dt, 0.001);
      }
      player.g.rotation.y = U.clamp(st.vx * 0.04, -0.4, 0.4);
      const over = st.time <= 0;
      if (!over) {
        st.time -= dt; const whole = Math.max(0, Math.ceil(st.time));
        if (whole !== st.lastTick) { st.lastTick = whole; K.time(whole); if (whole <= 5 && whole > 0) A.play('tick'); }
        st.spawnT -= dt;
        if (st.spawnT <= 0 && st.time > 1.2) { st.spawnT = 0.4 * (0.75 + G.rnd() * 0.5); spawn(); }
      }
      const mx = player.g.position.x;
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i], p = it.m.position;
        p.y -= it.v * dt;
        if (it.sway) p.x = U.clamp(it.x0 + Math.sin(st.clock * it.swayF + it.swayP) * it.sway, -half - 0.2, half + 0.2);
        it.m.rotation.x += it.spin * dt;
        if (it.ball && !over && !st.sawSlipper && p.y < st.top - 1.2) { st.sawSlipper = true; K.beat('snowball'); }
        const reach = it.ball ? 0.72 : 0.6;
        if (!over && st.stun <= 0 && p.y < TRAY_Y + 0.55 && p.y > TRAY_Y - 0.2 && Math.abs(p.x - mx) < reach) {
          if (it.ball) {
            st.stun = 1.2; st.wob = 1.6; player.gesture('bonk', true); A.play('thud'); A.play('sneeze');
            const lost = dropOne(); K.big(tr('Bonk!') + (lost ? ' −1' : '')); if (lost) K.score(st.score);
            crumbs(p.x, p.y, 0.3, 8, 0x9a9ca4);
          } else {
            st.score += it.gold ? 3 : 1; st.caught[it.id] = (st.caught[it.id] || 0) + 1; K.caught(it.id, 1); K.score(st.score); st.wob = 1;
            player.gesture(it.gold ? 'cheer' : 'catch', true); A.play(it.gold ? 'sparkle' : 'gulp'); A.play('squeak', 0.5);
            crumbs(p.x, p.y, 0.3, it.gold ? 14 : 4, it.gold ? 0xffd45c : 0xb8bcc4); K.beat('caught');
          }
          remove(i); continue;
        }
        if (p.y < 0.15) { crumbs(p.x, 0.1, 0.3, 3, 0xb8bcc4); remove(i); }
      }
      if (st.time <= 0 && !st.ended) { st.ended = true; K.over(tr('Time!')); A.play('go'); }
    },
    peek: () => (st ? { score: st.score, time: st.time, items: items.length, px: player.g.position.x, stun: st.stun } : null),
    stop() {
      view = null; rain = null; st = null; items = []; mud = [];
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      scene = camera = player = tray = null;
    },
  };

  Object.assign(PN.Theme.words, {
    'Scrap': ['Scrap', 'Romua'],
    'Slide to catch the scrap in your bin bag. Dodge the car batteries.': ['Slide to catch the scrap in your bin bag. Dodge the car batteries.', 'Liu\'uta sormea ja ota romu roskasäkkiin. Väistä autonakut.'],
    'Slide your finger to move the seal under the falling fish.': ['Slide your finger to move Dave and his bin bag under the falling scrap.', 'Liu\'uta sormea siirtääksesi Daven ja roskasäkin putoavan romun alle.'],
    'Every fish is a point. Gold ones are worth 3!': ['Every bit of scrap is a point. The gold-plated trophy is worth 3!', 'Jokainen romupala on piste. Kullattu pokaali on 3 pisteen arvoinen!'],
    'Got one! Now and then a catch is yours to keep.': ['Got one! The scrap dealer pays you in scran now and then.', 'Sait yhden! Romukauppias maksaa välillä safkana.'],
    'Snowball coming! Slide out of the way.': ['Car battery coming! Slide out of the way.', 'Autonakku tulossa! Väistä!'],
    'A hit knocks off a point and stuns you for a second.': ['A hit knocks off a point and stuns you for a second.', 'Osuma vie pisteen ja huimaa sekunnin ajan.'],
    'Bonk!': ['Bonk!', 'Pomps!'],
  });
})(window.PN = window.PN || {});
