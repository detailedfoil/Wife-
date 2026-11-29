/* Pikku Norppa: British DLC, mini game (29 Nov 2026): Bin It.
   Snowball Toss for Dave: flick an empty can into a slatted park bin, in a muddy park in the rain. The rules and numbers are
   Snowball Toss's exactly (the same throw, gravity, reach, wind, bin size and scoring circle, misses, tutorial guide and the
   online race picture). The flag is gone: the rain shows the wind instead, slanting with it, more slant for more wind, almost
   sideways at 10. The wind number and arrow stay. Plugs into games.js as Games.ext.toss while the DLC is on. */
(function (PN) {
  'use strict';
  if (!PN.Theme || !PN.Theme.geezer || !PN.Games || !PN.Games.ext || !PN.DaveActor) return;
  const T = window.THREE, U = PN.U, W = PN.World, A = PN.Audio, tr = PN.L, G = PN.Games, K = G.kit;
  const PI = Math.PI;
  const rs = (k) => (Math.random() - 0.5) * 2 * k, rnd = Math.random;
  const grnd = () => G.rnd();
  const mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8 }, o || {}));
  const mesh = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); return o; };

  /* the game's card and texts, in Dave's words */
  if (PN.GAMES.toss) Object.assign(PN.GAMES.toss, { title: 'Bin It', text: 'Flick the empty can into the bin. Mind the wind!', unit: 'cans binned' });
  if (PN.MUM_GAME_TEXT) PN.MUM_GAME_TEXT.toss = 'Follow the guide to flick the can into the bin. You get five misses.';
  if (G.TUTORIALS) G.TUTORIALS.toss = {
    start: { do: 'flick', demo: 'flick', at: 'top', lines: ['Flick the can up the screen along the dotted line.', 'For your first three throws, the line leans into the wind for you.'] },
    solo: { at: 'top', lines: ["That's the guide done. From now on you're on your own.", 'Check the rain and the wind number before every throw, and lean your flick into the wind. Three misses and it is over.'] },
  };

  /* Snowball Toss's numbers, unchanged */
  const GRAV = 12, ELEV = 50 * PI / 180, SY = 0.8, SZ = 3.2, ZB = 0.4, RANGE = 5.253, BR = 0.14, RIM = 0.65, HIT = 0.85, RIM_Y = 0.62, WINDK = 0.855;
  let view = null, can = null, canMats = [], bin = null, splash = null, windEl = null, player = null, rain = null, clock = 0;
  const restPos = new T.Vector3(0, SY, SZ + ZB), onScreen = new T.Vector3(), edgePos = new T.Vector3(), upDir = new T.Vector3();
  let wind = 0, score = 0, top = 0, tries = 0, mode = 'ready', wait = 0, drag = null, dist = 5, prevY = 0, spin = 0, tumble = 0;
  const bv = new T.Vector3(), bk = new T.Vector3();

  /* ---- the park ---- */
  function mudTex() {
    const t = U.tex(512, 512, (c, w, h) => {
      const r = U.rng(77);
      c.fillStyle = '#4f6b34'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2500; i++) { c.fillStyle = ['#5d7b3c', '#44602d', '#6a8642', '#3c5428'][i % 4]; c.fillRect(r() * w, r() * h, 2, 4 + r() * 5); }   // blades of grass
      for (let i = 0; i < 16; i++) {                       // churned mud
        const x = r() * w, y = r() * h, s = 30 + r() * 70;
        const g = c.createRadialGradient(x, y, 4, x, y, s); g.addColorStop(0, 'rgba(70,52,34,.95)'); g.addColorStop(0.6, 'rgba(84,64,40,.7)'); g.addColorStop(1, 'rgba(84,64,40,0)');
        c.fillStyle = g; c.beginPath(); c.ellipse(x, y, s, s * 0.6, r() * PI, 0, 2 * PI); c.fill();
      }
      for (let i = 0; i < 200; i++) { c.fillStyle = 'rgba(40,30,20,.4)'; c.fillRect(r() * w, r() * h, 3 + r() * 6, 1.5); }
    });
    t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(9, 9);
    return t;
  }
  function tree(h) {
    const g = new T.Group(), bark = mat(0x3e3226, { roughness: 1 });
    g.add(mesh(new T.CylinderGeometry(0.12 * h, 0.18 * h, h * 1.4, 7), bark, 0, h * 0.7, 0));
    const leaf = mat([0x55682f, 0x6b6a2a, 0x7a5a24, 0x4c5e2c][Math.floor(rnd() * 4)], { roughness: 1, flatShading: true });
    for (let i = 0; i < 5; i++) g.add(mesh(new T.IcosahedronGeometry(h * (0.55 + rnd() * 0.3), 0), leaf, rs(h * 0.5), h * (1.5 + rnd() * 0.6), rs(h * 0.4)));
    return g;
  }
  function railings(sc, z, x0, x1) {
    const green = mat(0x1f6b45, { roughness: 0.5, metalness: 0.3 }), g = new T.Group();
    for (let x = x0; x <= x1; x += 0.22) g.add(mesh(new T.CylinderGeometry(0.022, 0.022, 1.3, 6), green, x, 0.65, z));
    for (let x = x0; x <= x1; x += 2.2) g.add(mesh(new T.BoxGeometry(0.09, 1.42, 0.09), green, x, 0.71, z));
    for (const y of [0.12, 1.18]) g.add(mesh(new T.BoxGeometry(x1 - x0, 0.04, 0.04), green, (x0 + x1) / 2, y, z));
    sc.add(g);
  }
  /* The bin from the photo: a flared cage of dark steel straps on a little stem, with a green liner inside. */
  function makeBin() {
    const g = new T.Group(), steel = mat(0x2b2724, { roughness: 0.45, metalness: 0.55 }), liner = mat(0x1f8a5a, { roughness: 0.5, metalness: 0.2 });
    const N = 18, bottomR = RIM * 0.6, bottomY = 0.1;
    for (let i = 0; i < N; i++) {
      const a = i / N * 2 * PI, strap = new T.Group();
      // each strap bows outwards near the top, so the cage flares like a tulip
      const pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8, r = t < 0.7 ? U.lerp(bottomR, RIM * 0.74, t / 0.7) : U.lerp(RIM * 0.74, RIM, Math.pow((t - 0.7) / 0.3, 1.6)); pts.push(new T.Vector3(r, U.lerp(bottomY, RIM_Y, t), 0)); }
      const curve = new T.CatmullRomCurve3(pts), m = new T.Mesh(new T.TubeGeometry(curve, 10, 0.016, 4, false), steel);
      m.scale.set(1, 1, 2.2); strap.add(m); strap.rotation.y = a; g.add(strap);
    }
    const ring = (r, y, t) => { const o = mesh(new T.TorusGeometry(r, t, 6, 40), steel, 0, y, 0); o.rotation.x = PI / 2; return o; };
    g.add(ring(RIM, RIM_Y, 0.03), ring(RIM * 0.7, 0.37, 0.018), ring(bottomR, bottomY, 0.02));
    const sleeve = mesh(new T.CylinderGeometry(RIM * 0.72, bottomR * 0.95, RIM_Y * 0.7, 28, 1, true), liner, 0, bottomY + RIM_Y * 0.33, 0); sleeve.material.side = T.DoubleSide; g.add(sleeve);
    g.add(mesh(new T.CylinderGeometry(bottomR * 0.95, bottomR * 0.95, 0.02, 24), mat(0x16402c), 0, bottomY + 0.02, 0));
    g.add(mesh(new T.CylinderGeometry(0.04, 0.05, bottomY, 8), steel, 0, bottomY / 2, 0), mesh(new T.CylinderGeometry(0.2, 0.24, 0.03, 16), steel, 0, 0.015, 0));
    const shadow = mesh(new T.CircleGeometry(0.9, 28), new T.MeshBasicMaterial({ color: 0x1a1a10, transparent: true, opacity: 0.25, depthWrite: false }), 0, 0.012, 0);
    shadow.rotation.x = -PI / 2; shadow.scale.y = 0.8; g.add(shadow);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return g;
  }
  /* An empty can of fizzy pop, made-up brands. */
  function canLabel(bg, fg, name) {
    return U.tex(256, 128, (c, w, h) => {
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(0, h * 0.2, w, 8);
      c.fillStyle = fg; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText(name, w / 4, h * 0.62); c.fillText(name, w * 3 / 4, h * 0.62);
      c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(0, h - 10, w, 10);
    });
  }
  function makeCan() {
    const g = new T.Group();
    canMats = [['#c82a2a', '#ffffff', 'BULLDOG'], ['#1f5fc4', '#ffd23c', 'GAFFER'], ['#2c9a4a', '#ffffff', 'FIZZ'], ['#f2a51c', '#7a2a10', 'TANGO-ISH']]
      .map(([bg, fg, n]) => new T.MeshStandardMaterial({ map: canLabel(bg, fg, n), roughness: 0.3, metalness: 0.5 }));
    const body = mesh(new T.CylinderGeometry(0.075, 0.075, 0.24, 18), canMats[0]);
    const alu = mat(0xd4d7dc, { roughness: 0.25, metalness: 0.8 });
    const lid = mesh(new T.CylinderGeometry(0.066, 0.075, 0.025, 18), alu, 0, 0.132, 0), base = mesh(new T.CylinderGeometry(0.075, 0.066, 0.02, 18), alu, 0, -0.13, 0);
    const tab = mesh(new T.BoxGeometry(0.03, 0.005, 0.045), alu, 0, 0.147, 0.01);
    g.add(body, lid, base, tab); g.userData.body = body;
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return g;
  }
  function makeRain(sc) {
    const N = 1100, pos = new Float32Array(N * 6), seed = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { seed[i * 3] = rs(9); seed[i * 3 + 1] = rnd() * 7; seed[i * 3 + 2] = -9 + rnd() * 15; }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const o = new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0xcfd8e0, transparent: true, opacity: 0.6, fog: false }));
    o.frustumCulled = false; sc.add(o);
    return { o, pos, seed, N, t: 0 };
  }
  /* The rain falls along the wind: straight down when it is still, leaning more with every point, almost sideways at 10. */
  function stepRain(dt) {
    const r = rain, w = U.clamp(wind / 10, -1, 1), ang = w * 1.36, dx = Math.sin(ang), dy = -Math.cos(ang), speed = 9 + Math.abs(w) * 7, len = 0.35 + Math.abs(w) * 0.35;
    r.t += dt;
    const wrap = (v, lo, hi) => lo + (((v - lo) % (hi - lo)) + (hi - lo)) % (hi - lo);
    for (let i = 0; i < r.N; i++) {
      const s = r.seed, x = wrap(s[i * 3] + dx * speed * r.t, -9, 9), y = wrap(s[i * 3 + 1] + dy * speed * r.t, 0, 7);
      r.pos.set([x, y, s[i * 3 + 2], x - dx * len, y - dy * len, s[i * 3 + 2]], i * 6);
    }
    r.o.geometry.attributes.position.needsUpdate = true;
  }
  function Splash(sc, n) {
    const geo = new T.SphereGeometry(1, 6, 5), m = new T.MeshBasicMaterial({ color: 0x4e3a26 });
    const list = []; for (let i = 0; i < n; i++) { const o = new T.Mesh(geo, m); o.visible = false; sc.add(o); list.push({ o, life: 0, max: 1, vx: 0, vy: 0, vz: 0, r: 0.05 }); }
    let next = 0;
    return {
      emit(x, y, z, count, speed, r, col) { for (let i = 0; i < count; i++) { const p = list[next++ % n]; p.o.position.set(x + rs(r), y, z + rs(r)); p.vx = rs(speed); p.vy = speed * (0.5 + rnd() * 0.6); p.vz = rs(speed); p.r = r * (0.5 + rnd() * 0.8); p.life = p.max = 0.5 + rnd() * 0.3; p.o.material = col ? p.o.material : m; p.o.scale.setScalar(p.r); p.o.visible = true; } },
      update(dt) { for (const p of list) { if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) { p.o.visible = false; continue; } p.vy -= 9 * dt; p.o.position.x += p.vx * dt; p.o.position.y += p.vy * dt; p.o.position.z += p.vz * dt; p.o.scale.setScalar(p.r * Math.min(1, p.life / p.max * 1.6)); } },
      clear() { list.forEach((p) => { p.life = 0; p.o.visible = false; }); },
    };
  }

  function build() {
    const scene = new T.Scene();
    scene.background = U.tex(4, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#7d878d'); g.addColorStop(1, '#c3c8c9'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    scene.fog = new T.Fog(0xaeb4b6, 12, 42);
    scene.add(new T.HemisphereLight(0xdfe6ea, 0x4a5236, 1.9));
    const d = new T.DirectionalLight(0xffffff, 0.9); d.position.set(3, 8, 5); scene.add(d);
    const camera = new T.PerspectiveCamera(40, 1, 0.1, 200), rig = new T.Group(); scene.add(rig);
    view = { scene, camera, rig };
    const ground = mesh(new T.PlaneGeometry(140, 140), new T.MeshStandardMaterial({ map: mudTex(), roughness: 0.95 }));
    ground.rotation.x = -PI / 2; scene.add(ground);
    // a muddy footpath across the grass, and puddles
    const path = mesh(new T.PlaneGeometry(60, 1.6), mat(0x5a4a3a, { roughness: 0.9 }), 0, 0.006, -5.2); path.rotation.x = -PI / 2; path.rotation.z = 0.05; scene.add(path);
    [[-1.6, 1.2, 0.7], [1.8, -0.4, 0.55], [0.9, 2.2, 0.4], [-2.6, -2.8, 0.9], [2.9, -6.5, 1.2]].forEach(([x, z, r]) => {
      const p = mesh(new T.CircleGeometry(r, 22), mat(0x6a747a, { roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.8 }), x, 0.012, z);
      p.rotation.x = -PI / 2; p.scale.y = 0.6; scene.add(p);
    });
    railings(scene, -4.2, -14, 14);
    for (let i = 0; i < 12; i++) { const t = tree(0.9 + rnd() * 0.8); t.position.set(-16 + i * 2.9 + rs(0.8), 0, -9 - rnd() * 7); scene.add(t); }
    // a park bench and a lamp post behind the railings
    const wood = mat(0x6b4a2e), iron = mat(0x222, { metalness: 0.4, roughness: 0.5 });
    const bench = new T.Group();
    for (let i = 0; i < 3; i++) bench.add(mesh(new T.BoxGeometry(1.8, 0.05, 0.12), wood, 0, 0.45, -0.15 + i * 0.15));
    for (let i = 0; i < 2; i++) bench.add(mesh(new T.BoxGeometry(1.8, 0.12, 0.04), wood, 0, 0.72 + i * 0.16, -0.27));
    for (const x of [-0.8, 0.8]) bench.add(mesh(new T.BoxGeometry(0.06, 0.45, 0.4), iron, x, 0.22, 0));
    bench.position.set(-3.6, 0, -6); scene.add(bench);
    const lamp = new T.Group(); lamp.add(mesh(new T.CylinderGeometry(0.05, 0.07, 3.6, 8), iron, 0, 1.8, 0), mesh(new T.BoxGeometry(0.3, 0.3, 0.3), mat(0xfff0c0, { emissive: 0x887040 }), 0, 3.7, 0));
    lamp.position.set(3.4, 0, -6.4); scene.add(lamp);
    bin = makeBin(); scene.add(bin);
    can = makeCan(); scene.add(can);
    splash = Splash(scene, 40);
    rain = makeRain(scene);
    player = new PN.DaveActor({ stand: true }); player.shadow.visible = false; rig.add(player.g);
    rig.scale.setScalar(1.15 / 1.75);
  }

  const lives = () => G.mumMode ? 5 : 3;
  const throwsLeft = () => tr(lives() - tries === 1 ? 'One miss left' : 'Misses left: {0}', lives() - tries);
  let throws = 0, aimYaw = 0, aim = null;
  function setUp() {
    dist = 5;
    wind = Math.round((G.mumMode ? 3 : 10) * Math.pow(grnd(), 1.2) * 10) / 10 * (grnd() < 0.5 ? -1 : 1);
    bk.set(0, 0, SZ - dist);
    bin.position.copy(bk);
    const width = G.mumMode ? 1.35 : 1;
    bin.scale.set(width, 1, width);
    view.rig.position.set(-1.05, 0, bk.z + 0.15);
    paintWind();
    can.position.set(0, SY, SZ + ZB); can.visible = true; can.rotation.set(0, 0, 0);
    can.userData.body.material = canMats[throws % canMats.length];
    mode = 'ready';
    K.hint(throwsLeft());
    if (G.mumMode || K.tutoring()) aimYaw = solveYaw();
    if (!G.mumMode && throws === 3) K.beat('solo');
  }
  function paintWind() {
    if (!windEl) { windEl = document.createElement('div'); windEl.className = 'tw'; windEl.setAttribute('aria-hidden', 'true'); document.getElementById('gamehud').appendChild(windEl); }
    const w = Math.abs(wind), col = ['#ffffff', '#bfe3ff', '#ffe08a', '#ffb066', '#ff7a6b'][Math.min(4, Math.round(w / 2.5))];
    windEl.style.setProperty('--tw', col);
    windEl.innerHTML = '<small>' + tr('Wind') + '</small><b>' + w.toFixed(1) + '</b>'
      + (w ? '<span class="tw-arrow ' + (wind > 0 ? 'r' : 'l') + '"><i style="width:' + Math.round(14 + w * 6.5) + 'px"></i><em></em></span>' : '');
  }
  function placeWind() {
    if (!windEl) return;
    windEl.hidden = mode === 'done';
    view.camera.updateMatrixWorld(true);
    onScreen.copy(restPos).project(view.camera);
    edgePos.copy(restPos).addScaledVector(upDir.setFromMatrixColumn(view.camera.matrixWorld, 1), BR).project(view.camera);
    const rect = W.renderer.domElement.getBoundingClientRect();
    windEl.style.left = (rect.left + (onScreen.x * 0.5 + 0.5) * rect.width) + 'px';
    windEl.style.top = (rect.top + (-edgePos.y * 0.5 + 0.5) * rect.height) + 'px';
  }
  function solveYaw() {
    const v = Math.sqrt(GRAV * RANGE / Math.sin(2 * ELEV)), ch = Math.cos(ELEV) * v, h = 1 / 180;
    let bestYaw = 0, bestD = Infinity;
    for (let yaw = -1.25; yaw <= 1.25; yaw += 0.004) {
      let x = 0, y = SY, z = SZ + ZB, vx = Math.tan(yaw) * ch, vy = Math.sin(ELEV) * v, prev = SY;
      for (let i = 0; i < 1500; i++) {
        vx += wind * WINDK * h; vy -= GRAV * h;
        x += vx * h; y += vy * h; z -= ch * h;
        if (prev >= RIM_Y && y < RIM_Y) { const d = Math.hypot(x - bk.x, z - bk.z); if (d < bestD) { bestD = d; bestYaw = yaw; } break; }
        prev = y;
      }
    }
    return bestYaw;
  }
  function buildAim() {
    const el = document.createElement('div');
    el.className = 'tl'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<svg><line class="glow"/><line class="dash"/><polygon/><circle/><g class="fing">' + G.fingerShapes + '</g><text></text></svg>';
    const hud = document.getElementById('gamehud'); hud.insertBefore(el, hud.firstChild);
    const q = (n) => el.querySelector(n);
    aim = { el, svg: q('svg'), glow: q('.glow'), dash: q('.dash'), head: q('polygon'), ring: q('circle'), fing: q('.fing'), label: q('text'), w: 0, h: 0 };
    aim.label.textContent = tr('Flick along the line');
  }
  function placeAim() {
    const show = (G.mumMode || (K.tutoring() && throws < 3)) && mode === 'ready';
    if (!aim) { if (!show) return; buildAim(); }
    aim.el.hidden = !show;
    if (!show) return;
    const rect = W.renderer.domElement.getBoundingClientRect(), w = window.innerWidth, h = window.innerHeight;
    if (aim.w !== w || aim.h !== h) { aim.svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h); aim.w = w; aim.h = h; }
    const sx = rect.left + (onScreen.x * 0.5 + 0.5) * rect.width, sy = rect.top + (-onScreen.y * 0.5 + 0.5) * rect.height;
    const ang = Math.abs(aimYaw) < 0.02 ? 0 : aimYaw + Math.sign(aimYaw) * 0.07;
    const dx = Math.sin(ang), dy = -Math.cos(ang);
    let len = U.clamp((sy - (rect.top + 120)) * 0.8, 120, 420);
    if (Math.abs(dx) > 0.01) len = Math.min(len, ((dx > 0 ? w - 34 - sx : sx - 34) / Math.abs(dx)));
    const ex = sx + dx * len, ey = sy + dy * len, px = -dy, py = dx;
    [aim.glow, aim.dash].forEach((l) => { l.setAttribute('x1', sx); l.setAttribute('y1', sy); l.setAttribute('x2', ex); l.setAttribute('y2', ey); });
    aim.head.setAttribute('points', [ex, ey, ex - dx * 26 + px * 14, ey - dy * 26 + py * 14, ex - dx * 26 - px * 14, ey - dy * 26 - py * 14].map((n) => n.toFixed(1)).join(' '));
    aim.ring.setAttribute('cx', sx); aim.ring.setAttribute('cy', sy); aim.ring.setAttribute('r', 26);
    const t = (clock * 0.75) % 1.5, f = Math.min(1, t), e = f * f * (3 - 2 * f), k = 1.25;
    aim.fing.setAttribute('transform', 'translate(' + (sx + dx * len * e - 16 * k).toFixed(1) + ' ' + (sy + dy * len * e - 2 * k).toFixed(1) + ') scale(' + k + ')');
    aim.fing.style.opacity = t < 1.15 ? 1 : 0;
    aim.label.setAttribute('x', U.clamp(ex, 105, w - 105)); aim.label.setAttribute('y', ey - 34);
  }
  function launch(yaw) {
    const v = Math.sqrt(GRAV * RANGE / Math.sin(2 * ELEV)), ch = Math.cos(ELEV) * v;
    bv.set(Math.tan(yaw) * ch, Math.sin(ELEV) * v, -ch);
    mode = 'fly'; prevY = SY; spin = 9; tumble = rs(2); throws++;
    A.play('whoosh');
    K.hint('');
  }
  function miss(text) {
    if (mode === 'out') return;
    mode = 'out'; wait = 0.9;
    A.play('nope'); player.gesture('bonk', true);
    K.big(text);
  }
  function basket() {
    mode = 'in'; wait = 0.9;
    score++; K.shown(score);
    if (score > top) { top = score; K.result(top); }
    A.play('match'); A.play('thud', 0.1);
    player.gesture(score % 5 === 0 ? 'cheer' : 'happy', true);
    K.big(score % 5 === 0 ? String(score) + '!' : tr('Get in!'));
  }

  G.ext.toss = {
    label: 'Binned', back: true, nocount: true, hint: 'Flick the can into the bin. Three misses and it is over.',
    snap() {
      const r = (n) => Math.round(n * 100) / 100;
      return { b: can && can.visible ? [r(can.position.x), r(can.position.z), r(can.position.y)] : null, k: [r(bk.x), r(bk.z)], w: wind, m: mode === 'fly' ? 1 : mode === 'in' ? 2 : mode === 'out' ? 3 : 0, t: tries, l: lives() };
    },
    view: () => view,
    peek: () => ({ wind, mode, score, tries }),
    test: { wind(w) { wind = w; paintWind(); if (G.mumMode || K.tutoring()) aimYaw = solveYaw(); } },   // for screenshots
    start() {
      if (!view) build();
      player.g.position.set(0, 0, 0); player.g.rotation.y = 0; player.heading = 0; player.gest = null;
      score = 0; top = 0; tries = 0; throws = 0; splash.clear();
      setUp();
    },
    stop() { if (aim) { aim.el.remove(); aim = null; } if (windEl) { windEl.remove(); windEl = null; } },
    go() {},
    pointer(type, x, y) {
      if (mode !== 'ready') return;
      if (type === 'down') { drag = { x, y, t: performance.now() }; return; }
      if (!drag || type !== 'up') return;
      const dx = x - drag.x, dy = y - drag.y;
      drag = null;
      if (dy > (G.mumMode ? -16 : -30) || Math.hypot(dx, dy) < (G.mumMode ? 22 : 40)) return;
      const ang = Math.atan2(dx, -dy);
      launch(U.clamp(Math.sign(ang) * Math.max(0, Math.abs(ang) - 0.07), -1.25, 1.25));
    },
    update(dt, playing) {
      clock += dt;
      const c = view.camera;
      c.aspect = W.aspect; c.fov = W.camera.fov; c.updateProjectionMatrix();
      c.position.set(0, 2.1, SZ + 2.6);
      const tip = Math.max(11.5, 30.6 - 0.62 * c.fov / 2) * PI / 180;
      c.lookAt(0, 2.1 - 10 * Math.sin(tip), SZ + 2.6 - 10 * Math.cos(tip));
      placeWind();
      placeAim();
      stepRain(dt);
      if (mode === 'ready') { can.position.y = SY + Math.sin(clock * 3) * 0.02; can.rotation.z = Math.sin(clock * 2) * 0.05; }
      if (mode === 'fly' || mode === 'out' && can.visible && bv.lengthSq() > 0.01) {
        const steps = 3, h = dt * (G.mumMode ? 0.78 : 1) / steps, hit = G.mumMode ? 1.25 : HIT;
        for (let i = 0; i < steps; i++) {
          bv.x += wind * WINDK * h; bv.y -= GRAV * h;
          can.position.addScaledVector(bv, h);
          const p = can.position, d = Math.hypot(p.x - bk.x, p.z - bk.z);
          can.rotation.x -= spin * h; can.rotation.z += tumble * h;   // end over end
          if (mode === 'fly' && prevY >= RIM_Y && p.y < RIM_Y) {
            if (d < hit - BR * 0.5) { p.set(bk.x + (p.x - bk.x) * 0.5, RIM_Y - 0.25, bk.z + (p.z - bk.z) * 0.5); bv.set(0, 0, 0); basket(); break; }
            if (d < hit + BR) {                                      // clang off the rim
              A.play('tap'); A.play('thud', 0.1);
              const ox = (p.x - bk.x) / (d || 1), oz = (p.z - bk.z) / (d || 1);
              bv.set(ox * 2.2, Math.abs(bv.y) * 0.4, oz * 2.2);
              p.y = RIM_Y + 0.01;
              miss(tr('So close!'));
            }
          }
          if (mode === 'fly' && p.y < RIM_Y && d < hit + BR && d > hit - BR) { bv.x *= -0.4; bv.z *= -0.4; miss(tr('So close!')); }
          prevY = p.y;
          if (p.y < 0.075) {                                          // in the mud, on its side
            p.y = 0.075; can.rotation.set(0, can.rotation.y + rs(0.5), PI / 2);
            splash.emit(p.x, 0.05, p.z, 8, 1.1, 0.04);
            bv.set(0, 0, 0);
            if (mode === 'fly') miss(tr('Miss'));
            break;
          }
        }
      }
      if ((mode === 'in' || mode === 'out') && playing) {
        wait -= dt;
        if (wait <= 0) {
          if (mode === 'out') tries++;
          if (tries >= lives()) { mode = 'done'; K.over(tr(score >= 15 ? 'Wow!' : score >= 5 ? 'Nice!' : 'Done!')); }
          else setUp();
        }
      }
      splash.update(dt);
      player.update(dt, clock);
    },
  };

  Object.assign(PN.Theme.words, {
    'Bin It': ['Bin It', 'Roskiin'],
    'Flick the snowball up the screen along the dotted line.': ['Flick the can up the screen along the dotted line.', 'Sipaise tölkkiä ylöspäin pisteviivaa pitkin.'],
    'Flick the empty can into the bin. Mind the wind!': ['Flick the empty can into the bin. Mind the wind!', 'Sipaise tyhjä tölkki roskikseen. Varo tuulta!'],
    'cans binned': ['cans binned', 'tölkkiä roskiin'],
    'Binned': ['Binned', 'Roskiin'],
    'Get in!': ['Get in!', 'Sisään!'],
    'Flick the can into the bin. Three misses and it is over.': ['Flick the can into the bin. Three misses and it is over.', 'Sipaise tölkki roskikseen. Kolme ohiheittoa ja peli loppuu.'],
    'Follow the guide to flick the can into the bin. You get five misses.': ['Follow the guide to flick the can into the bin. You get five misses.', 'Seuraa opasviivaa ja sipaise tölkki roskikseen. Saat viisi ohiheittoa.'],
    'Flick the can up the screen along the dotted line.': ['Flick the can up the screen along the dotted line.', 'Sipaise tölkkiä ylöspäin pisteviivaa pitkin.'],
    'Check the rain and the wind number before every throw, and lean your flick into the wind. Three misses and it is over.': ['Check the rain and the wind number before every throw, and lean your flick into the wind. Three misses and it is over.', 'Katso sade ja tuulen lukema ennen jokaista heittoa, ja kallista sipaisua tuulta vasten. Kolme ohiheittoa ja peli loppuu.'],
  });
})(window.PN = window.PN || {});
