/* Pikku Norppa: British DLC, mini game 3 (28 Nov 2026): Raining Scran.
   Fish Rain for Dave: it is chucking it down in the back garden and scran is falling out of the sky. Dave holds a tea tray and
   slides about to catch it. Same rules as Fish Rain, with the same numbers: 45 seconds, the same fall speeds and sway, the rarer
   foods fall less often, a Golden Pie is worth 3, and Nan's slipper (instead of the snowball) knocks a point off and stuns him for
   a second. What he catches goes to the pantry exactly as the fish did. Plugs into games.js as Games.ext.catch while the DLC is
   on; the seal version is untouched. */
(function (PN) {
  'use strict';
  if (!PN.Theme || !PN.Theme.geezer || !PN.Games || !PN.Person || !PN.DaveActor) return;
  const T = window.THREE, U = PN.U, W = PN.World, A = PN.Audio, tr = PN.L, G = PN.Games, K = G.kit, D = PN.DATA;
  const TAU = Math.PI * 2, LEN = 45, TRAY_Y = 1.15;
  const FISH_W = [0, 64, 22, 8, 2.5, 0.7];
  const rs = (k) => (Math.random() - 0.5) * 2 * k;
  let view = null, scene, camera, rain = null, player, tray, items = [], mud = [], clock = 0, half = 2.5, st = null, shownW = 0, nextMud = 0;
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

  /* ---- the scran: one little model for each of the fish it replaces ---- */
  const BUN = 0xe8b46a, CRUST = 0xc88a3c, PLATE = 0xf4f4f0;
  const plate = () => cyl(0.33, 0.3, 0.04, mat(PLATE, { roughness: 0.3 }), 0, -0.1, 0);
  const sausage = (x, y, z, a) => roty(rotz(cyl(0.05, 0.05, 0.26, mat(0x8a4a2a), x, y, z), Math.PI / 2), a || 0);
  const FOODS = {
    muikku: () => grp(sph(0.24, mat(BUN), 0, -0.05, 0, 1.15, 0.5, 0.9), sph(0.24, mat(BUN), 0, 0.08, 0, 1.15, 0.45, 0.9), ...[-0.12, -0.04, 0.04, 0.12].map((x, i) => box(0.05, 0.05, 0.3, mat(0xf2d050), x, 0.02, 0.02 + (i % 2) * 0.04))),
    kuore: () => grp(rotz(cyl(0.12, 0.12, 0.5, mat(0xd8a24a), 0, 0, 0), Math.PI / 2), rotz(cyl(0.085, 0.085, 0.53, mat(0xd8845a), 0, 0, 0), Math.PI / 2)),
    ahven: () => grp(sph(0.24, mat(BUN), 0, -0.07, 0, 1.15, 0.45, 0.9), sph(0.24, mat(BUN), 0, 0.09, 0, 1.15, 0.42, 0.9), box(0.5, 0.03, 0.2, mat(0xd8503a), 0, 0.01, 0.0), box(0.46, 0.03, 0.2, mat(0xb8402e), 0, 0.04, 0.03)),
    sarki: () => grp(box(0.5, 0.06, 0.4, mat(0xe0a850), 0, -0.05, 0), ...[[-0.14, 0.0, -0.08], [0.05, 0.01, 0.08], [0.15, 0.0, -0.05], [-0.05, 0.02, 0.0], [0.0, 0.0, -0.12], [-0.17, 0.0, 0.1]].map((p) => sph(0.05, mat(0xe86a1a), p[0], p[1] - 0.0, p[2], 1.3, 0.8, 1))),
    kiiski: () => grp(sph(0.25, mat(0xe0a45a), 0, 0, 0, 1, 0.85, 1), sph(0.1, mat(0xc82a3a, { roughness: 0.4 }), 0, 0.12, 0.17, 1, 0.7, 0.5), ...[...Array(10)].map((_, i) => sph(0.018, mat(0xffffff), Math.cos(i * 2.2) * 0.2, 0.1 + Math.sin(i * 1.3) * 0.08, Math.sin(i * 2.2) * 0.2))),
    siika: () => grp(sph(0.22, mat(0xb8803a), 0, 0, 0, 1, 1.1, 1), cyl(0.1, 0.1, 0.01, mat(0xf4e8b8), 0, 0, 0.215)),
    harjus: () => grp(cyl(0.22, 0.25, 0.28, mat(0xd8a860), 0, 0, 0), tor(0.2, 0.025, mat(0xc89048), 0, 0.14, 0), rotx(cyl(0.2, 0.2, 0.02, mat(0xd0a458), 0, 0.14, 0), 0)),
    made: () => grp(rotx(sph(0.28, mat(0xdca04c), 0, 0, 0, 1.15, 0.5, 0.75), 0), ...[...Array(9)].map((_, i) => sph(0.03, mat(0xc88a3c), -0.3 + i * 0.075, 0.09 - Math.abs(i - 4) * 0.012, 0))),
    hauki: () => grp(plate(), sph(0.17, mat(0xf4ecc8), 0, 0, -0.03, 1.2, 0.8, 1), sausage(-0.1, 0.0, 0.14, 0.3), sausage(0.08, 0.0, 0.17, -0.3)),
    kuha: () => grp(sph(0.24, mat(0x9a6a3a), 0, 0, 0, 1.2, 0.8, 0.9), box(0.3, 0.02, 0.14, mat(0xf2e070), 0, 0.17, 0.0), sph(0.07, mat(0xf2c030), 0.02, 0.2, 0, 1, 0.6, 1)),
    taimen: () => grp(sph(0.28, mat(0x8a5a30), 0, 0, 0, 1, 0.55, 1), ...[...Array(8)].map((_, i) => cyl(0.08, 0.08, 0.025, mat(0xe8d08a), Math.cos(i * 0.785) * 0.17, 0.14, Math.sin(i * 0.785) * 0.17))),
    nieria: () => grp(plate(), box(0.3, 0.07, 0.2, mat(0x7a4a2a), -0.03, -0.04, 0.0), sph(0.09, mat(0xe8b040), 0.14, 0.0, 0.1, 1, 0.9, 1), sph(0.09, mat(0xe8b040), 0.1, 0.0, -0.1, 1, 0.9, 1), ...[0, 1, 2, 3].map((i) => sph(0.03, mat(0x4aa04a), -0.16 + i * 0.05, -0.05, 0.14))),
    lohi: () => grp(plate(), cyl(0.09, 0.09, 0.01, mat(0xffffff), -0.06, -0.07, -0.06), sph(0.035, mat(0xf2b818), -0.06, -0.06, -0.06, 1, 0.7, 1), sausage(0.1, -0.06, 0.05, 0.6), box(0.2, 0.01, 0.07, mat(0xb8402e), -0.05, -0.06, 0.12), sph(0.07, mat(0xe86a1a), 0.14, -0.06, -0.1, 1.3, 0.5, 1)),
    kultamuikku: () => grp(cyl(0.26, 0.3, 0.26, mat(0xffc830, { emissive: 0xe8a010, emissiveIntensity: 0.6, metalness: 0.5, roughness: 0.3 }), 0, 0, 0), tor(0.24, 0.035, mat(0xffe27a, { emissive: 0xffc030, emissiveIntensity: 0.7 }), 0, 0.14, 0), rotx(tor(0.3, 0.012, mat(0xfff2b0, { emissive: 0xffe070, emissiveIntensity: 1 }), 0, 0, 0), Math.PI / 2)),
  };
  const slipper = () => grp(box(0.2, 0.05, 0.46, mat(0xe86aa8), 0, 0, 0), sph(0.13, mat(0xf48ac0, { roughness: 1 }), 0, 0.04, 0.1, 1, 0.7, 1.3), sph(0.1, mat(0xffd0e4, { roughness: 1 }), 0, 0.07, -0.08, 1.2, 0.6, 1));

  /* ---- the garden ---- */
  function lawn() {
    return U.tex(256, 256, (c, w, h) => {
      c.fillStyle = '#3c6a2e'; c.fillRect(0, 0, w, h); const r = U.rng(21);
      for (let i = 0; i < 500; i++) { c.fillStyle = r() < 0.5 ? 'rgba(20,50,16,.35)' : 'rgba(110,160,70,.25)'; c.fillRect(r() * w, r() * h, 1 + r() * 2, 2 + r() * 5); }
      for (let i = 0; i < 14; i++) { const x = r() * w, y = r() * h, rad = 10 + r() * 24, gr = c.createRadialGradient(x, y, 2, x, y, rad); gr.addColorStop(0, 'rgba(70,54,34,.55)'); gr.addColorStop(1, 'rgba(70,54,34,0)'); c.fillStyle = gr; c.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    });
  }
  function build() {
    scene = new T.Scene();
    scene.background = U.tex(4, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5f6c78'); g.addColorStop(1, '#9ca6ad'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    scene.fog = new T.Fog(0x8f9aa2, 16, 40);
    scene.add(new T.HemisphereLight(0xdfe6ea, 0x4a5a40, 1.6));
    const sun = new T.DirectionalLight(0xffffff, 0.9); sun.position.set(-4, 9, 6); scene.add(sun);
    camera = new T.PerspectiveCamera(40, 1, 0.1, 120); view = { scene, camera };
    const lt = lawn(); lt.wrapS = lt.wrapT = T.RepeatWrapping; lt.repeat.set(6, 4);
    const ground = mesh(new T.PlaneGeometry(50, 30), mat(0xffffff, { map: lt, roughness: 0.95 }), 0, 0, -6); ground.rotation.x = -Math.PI / 2; ground.castShadow = false; ground.receiveShadow = true; scene.add(ground);
    scene.add(box(2.2, 0.03, 12, mat(0x8a8a86), 0, 0.015, -3));           // a paving path
    [[-1.7, 0.6, 1.1], [1.9, -0.3, 0.8], [0.3, 1.4, 0.6]].forEach(([x, z, r]) => { const p = mesh(new T.CircleGeometry(r, 20), mat(0x6c7a82, { roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.7 }), x, 0.03, z); p.rotation.x = -Math.PI / 2; p.scale.y = 0.55; p.castShadow = false; scene.add(p); });
    // fence, shed, gnome, washing line
    const fence = mat(0x8a6a44);
    for (let i = -14; i <= 14; i++) scene.add(box(0.5, 2.0 + (i % 3) * 0.04, 0.08, fence, i * 0.52, 1.0, -9));
    scene.add(box(30, 0.12, 0.1, mat(0x6a4e30), 0, 0.5, -8.9), box(30, 0.12, 0.1, mat(0x6a4e30), 0, 1.6, -8.9));
    scene.add(box(3.2, 2.2, 2.4, mat(0x5a7a5a), -5.2, 1.1, -7.2), roty(box(3.6, 0.12, 2.8, mat(0x4a4a4a), -5.2, 2.28, -7.2), 0), box(0.9, 1.5, 0.05, mat(0x3a5a3a), -4.2, 0.8, -5.97));
    const gnome = grp(cone(0.22, 0.5, mat(0xc82a2a), 0, 0.85, 0), sph(0.17, mat(0xf0c0a0), 0, 0.58, 0.02), sph(0.2, mat(0xf4f4f0), 0, 0.42, 0.06, 1, 1.3, 0.8), cyl(0.2, 0.26, 0.4, mat(0x2a5aa0), 0, 0.2, 0));
    gnome.position.set(3.7, 0, -3.2); scene.add(gnome);
    [-6, 6].forEach((x) => scene.add(cyl(0.05, 0.05, 3.2, mat(0x8a8a90), x, 1.6, -6)));
    scene.add(box(12, 0.015, 0.015, mat(0xdddddd), 0, 3.1, -6));
    [[-4.2, 0xf4f4f0, 0.8], [-3.2, 0xc82a2a, 0.6], [-2.2, 0xf2c418, 0.5], [2.6, 0x2a4aa0, 0.9], [3.6, 0xf4f4f0, 0.6]].forEach(([x, c, w]) => scene.add(box(w * 0.5, w * 0.7, 0.03, mat(c, { roughness: 1 }), x, 2.7, -6)));
    // the rain
    const N = 1000, pos = new Float32Array(N * 6), seed = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { seed[i * 3] = (Math.random() - 0.5) * 26; seed[i * 3 + 1] = Math.random() * 14; seed[i * 3 + 2] = (Math.random() - 0.5) * 22; }
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(pos, 3));
    const ro = new T.LineSegments(rg, new T.LineBasicMaterial({ color: 0xdfeaf4, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false }));
    ro.frustumCulled = false; ro.renderOrder = 5; scene.add(ro); rain = { o: ro, pos, seed, N, t: 0 };
    // Dave with his tea tray
    player = PN.Avatar({ look: 'keepy', stand: true, pose: 'tray' }); player.freeY = true; player.shadow.scale.set(0.9, 0.9, 1);
    player.heading = 0; player.g.rotation.y = 0; scene.add(player.g);
    tray = grp(cyl(0.46, 0.46, 0.035, mat(0xc8ccd2, { metalness: 0.7, roughness: 0.25 }), 0, 0, 0), tor(0.46, 0.03, mat(0xdfe2e6, { metalness: 0.7, roughness: 0.25 }), 0, 0.02, 0));
    tray.children[1].rotation.x = Math.PI / 2; tray.position.set(0, TRAY_Y, 0.42); scene.add(tray);
    mud = []; const mg = new T.SphereGeometry(1, 6, 5), mm = mat(0xe8b46a, { roughness: 1 });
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
    camera.position.set(0, 3.2, d); camera.lookAt(0, 2.5, 0);
    half = Math.max(1.25, Math.min(3.4, d * tan * camera.aspect - 0.45));
    st && (st.top = 3.2 + (d) * tan * 1.05);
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
    if (isSlipper) { holder.add(slipper()); holder.scale.setScalar(1.15); it = { m: holder, ball: true, v: 8, spin: 5 }; }
    else {
      const f = pickFish(), model = (FOODS[f.id] || FOODS.muikku)();
      holder.add(model); it = { m: holder, id: f.id, gold: f.rarity === 5, v: 7.4 + G.rnd() * 1.2, spin: rs(3), inner: model };
      if (G.rnd() < 0.9) { it.sway = 0.4 + G.rnd() * 0.7; it.swayF = 2 + G.rnd() * 2.2; it.swayP = G.rnd() * 6.3; }
    }
    const x = G.seeded() ? G.rs(half) : U.clamp(player.g.position.x + rs(3.4), -half, half);
    it.x0 = x; holder.position.set(x, st.top, 0.3); scene.add(holder); items.push(it);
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
    label: 'Scran',
    label2: 'Time',
    hint: 'Slide to catch the scran on your tray. Dodge the slippers.',
    start() { build(); items = []; st = { score: 0, tx: 0, vx: 0, stun: 0, spawnT: 0.5, time: LEN, clock: 0, caught: {}, gold: {}, top: 6.6, lastTick: 99, sawSlipper: false }; D.FISH.forEach((f) => { if (f.rarity === 5) st.gold[f.id] = 1; }); fit(); K.time(LEN); },
    go() { K.score(0, true); },
    view: () => view,
    pointer(type, x, y) { if (type === 'up' || !st) return; st.tx = U.clamp(worldX(x, y), -half, half); },
    update(dt, playing) {
      if (!view) return;
      clock += dt; if (shownW !== window.innerWidth + window.innerHeight * 1000) fit();
      stepFx(dt); player.update(dt, clock, null); tray.position.x = player.g.position.x; tray.position.y = TRAY_Y + (player.sq.position.y || 0) * 0.5;
      tray.rotation.z = -st.vx * 0.012;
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
            st.stun = 1.2; player.gesture('bonk', true); A.play('thud'); A.play('sneeze');
            const lost = dropOne(); K.big(tr('Bonk!') + (lost ? ' −1' : '')); if (lost) K.score(st.score);
            crumbs(p.x, p.y, 0.3, 8, 0xf48ac0);
          } else {
            st.score += it.gold ? 3 : 1; st.caught[it.id] = (st.caught[it.id] || 0) + 1; K.caught(it.id, 1); K.score(st.score);
            player.gesture(it.gold ? 'cheer' : 'catch', true); A.play(it.gold ? 'sparkle' : 'gulp'); A.play('squeak', 0.5);
            crumbs(p.x, p.y, 0.3, it.gold ? 14 : 4, it.gold ? 0xffd45c : 0xe8b46a); K.beat('caught');
          }
          remove(i); continue;
        }
        if (p.y < 0.15) { crumbs(p.x, 0.1, 0.3, 3, 0xe8b46a); remove(i); }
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
    'Scran': ['Scran', 'Safka'],
    'Slide to catch the scran on your tray. Dodge the slippers.': ['Slide to catch the scran on your tray. Dodge the slippers.', 'Liu\'uta sormea ja ota safka tarjottimelle. Väistä tossut.'],
    'Slide your finger to move the seal under the falling fish.': ['Slide your finger to move Dave under the falling scran.', 'Liu\'uta sormea siirtääksesi Daven putoavan safkan alle.'],
    'Every fish is a point. Gold ones are worth 3!': ['Every bit of scran is a point. The Golden Pie is worth 3!', 'Jokainen safkapala on piste. Kultainen piiras on 3 pisteen arvoinen!'],
    'Got one! Now and then a catch is yours to keep.': ['Got one! Now and then a catch goes in your larder.', 'Sait yhden! Silloin tällöin saalis päätyy ruokakomeroon.'],
    'Snowball coming! Slide out of the way.': ['Slipper coming! Nan\'s aim is deadly. Slide out of the way.', 'Tohveli tulossa! Mummon tähtäys on tappava. Väistä!'],
    'A hit knocks off a point and stuns you for a second.': ['A hit knocks off a point and stuns you for a second.', 'Osuma vie pisteen ja huimaa sekunnin ajan.'],
    'Bonk!': ['Bonk!', 'Pomps!'],
  });
})(window.PN = window.PN || {});
