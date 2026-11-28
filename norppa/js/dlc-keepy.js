/* Pikku Norppa: British DLC, mini game 2 (28 Nov 2026): Keepy Uppies.
   Nose Ball for Dave: a muddy, wet football pitch in the rain, Dave in a footy shirt heading the ball up and up. The rules are
   Nose Ball's exactly (same gravity, same bounce, same off-centre sideways kick, the ball falls faster with each header); only the
   stage and the character change. It plugs into games.js as an arcade game (Games.ext.ball), so while the DLC is on it takes the
   place of the seal version, which is untouched. */
(function (PN) {
  'use strict';
  if (!PN.Theme || !PN.Theme.geezer || !PN.Games || !PN.Person) return;
  const T = window.THREE, U = PN.U, W = PN.World, A = PN.Audio, tr = PN.L, G = PN.Games, K = G.kit;
  const TAU = Math.PI * 2;
  const rs = (k) => (Math.random() - 0.5) * 2 * k;
  const R = 0.3;                        // the ball
  let view = null, scene, camera, rain = null, ball, player, mud = [], clock = 0, half = 2.5, st = null, shownW = 0;
  const mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.9 }, o || {}));
  const mesh = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; return o; };
  const v1 = new T.Vector3();

  function pitchTexture() {
    return U.tex(512, 512, (c, w, h) => {
      c.fillStyle = '#4a7436'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.05)'; c.fillRect(0, i * h / 8, w, h / 8); }
      const r = U.rng(11);
      for (let i = 0; i < 40; i++) {             // worn, muddy patches, thickest in the middle
        const x = w * (0.2 + r() * 0.6), y = h * (0.25 + r() * 0.6), rad = 30 + r() * 80;
        const gr = c.createRadialGradient(x, y, 4, x, y, rad); gr.addColorStop(0, 'rgba(78,54,32,.85)'); gr.addColorStop(0.6, 'rgba(78,54,32,.4)'); gr.addColorStop(1, 'rgba(78,54,32,0)');
        c.fillStyle = gr; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      for (let i = 0; i < 700; i++) { c.fillStyle = r() < 0.5 ? 'rgba(52,36,20,.35)' : 'rgba(110,150,80,.25)'; c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2); }
      c.strokeStyle = 'rgba(240,240,240,.55)'; c.lineWidth = 6; c.strokeRect(10, 40, w - 20, h - 90);   // pitch lines, half rubbed away by the mud
      c.beginPath(); c.moveTo(10, h * 0.45); c.lineTo(w - 10, h * 0.45); c.stroke();
      c.beginPath(); c.arc(w / 2, h * 0.45, 56, 0, TAU); c.stroke();
    });
  }
  function ballTexture() {
    return U.tex(128, 64, (c, w, h) => {
      c.fillStyle = '#f4f2ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#1c1c20';
      [[16, 14], [48, 40], [80, 14], [112, 40], [32, 56], [96, 56], [64, 8]].forEach(([x, y]) => { c.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - Math.PI / 2; c.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); } c.closePath(); c.fill(); });
      const r = U.rng(5); for (let i = 0; i < 90; i++) { c.fillStyle = 'rgba(86,58,34,.5)'; c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
    });
  }

  function makeRain() {
    const N = 1000, pos = new Float32Array(N * 6), seed = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { seed[i * 3] = (Math.random() - 0.5) * 26; seed[i * 3 + 1] = Math.random() * 14; seed[i * 3 + 2] = (Math.random() - 0.5) * 24; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
    const o = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xdfeaf4, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false }));
    o.frustumCulled = false; o.renderOrder = 5; scene.add(o);
    rain = { o, pos, seed, N, t: 0 };
  }
  function stepRain(dt) {
    if (!rain) return;
    rain.t += dt;
    const { pos, seed, N } = rain;
    for (let i = 0; i < N; i++) {
      const y = ((seed[i * 3 + 1] - rain.t * 16) % 14 + 14) % 14 - 0.4, x = seed[i * 3] - y * 0.1, z = seed[i * 3 + 2] + 2;
      pos.set([x, y, z, x - 0.03, y + 0.6, z], i * 6);
    }
    rain.o.geometry.attributes.position.needsUpdate = true;
  }

  function build() {
    scene = new T.Scene();
    scene.background = U.tex(4, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#707c85'); g.addColorStop(1, '#aab4ba'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    scene.fog = new T.Fog(0x9ba6ad, 20, 52);
    scene.add(new T.HemisphereLight(0xdfe6ea, 0x4a5a40, 1.6));
    const sun = new T.DirectionalLight(0xffffff, 1.0); sun.position.set(-4, 9, 6); scene.add(sun);
    camera = new T.PerspectiveCamera(40, 1, 0.1, 120);
    view = { scene, camera };
    // the pitch, with a few shiny puddles
    const pt = pitchTexture(); pt.wrapS = pt.wrapT = T.RepeatWrapping;
    const pitch = mesh(new T.PlaneGeometry(60, 44), mat(0xffffff, { map: pt, roughness: 0.95 }), 0, 0, -6); pitch.rotation.x = -Math.PI / 2; pitch.castShadow = false; pitch.receiveShadow = true; scene.add(pitch);
    [[-1.6, 0.4, 1.2], [1.8, -0.2, 0.9], [0.2, 1.2, 0.7], [-3.4, -1.5, 1.4], [3.6, 0.8, 1.1]].forEach(([x, z, r]) => {
      const p = mesh(new T.CircleGeometry(r, 24), mat(0x6c5a42, { roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.75 }), x, 0.012, z);
      p.rotation.x = -Math.PI / 2; p.scale.y = 0.55; p.castShadow = false; scene.add(p);
    });
    // the goal, far back, with a net
    const post = mat(0xf4f4f4, { roughness: 0.4 });
    const gx = 3.6, gz = -15;
    [-gx, gx].forEach((x) => scene.add(mesh(new T.CylinderGeometry(0.07, 0.07, 2.6, 10), post, x, 1.3, gz)));
    const bar = mesh(new T.CylinderGeometry(0.07, 0.07, gx * 2, 10), post, 0, 2.6, gz); bar.rotation.z = Math.PI / 2; scene.add(bar);
    const net = mesh(new T.PlaneGeometry(gx * 2, 2.6, 18, 8), mat(0xffffff, { wireframe: true, transparent: true, opacity: 0.55 }), 0, 1.3, gz - 1.3); net.castShadow = false; scene.add(net);
    // a stand full of wet fans, and floodlights
    scene.add(mesh(new T.BoxGeometry(34, 3.4, 1.4), mat(0x586068), 0, 1.7, -22));
    scene.add(mesh(new T.BoxGeometry(34, 0.3, 6), mat(0x3a4048), 0, 3.6, -23));
    const fans = new T.InstancedMesh(new T.SphereGeometry(0.2, 8, 6), mat(0xffffff), 160), m4 = new T.Matrix4(), col = new T.Color();
    const cols = [0xc82a2a, 0xf4f4f4, 0x2a4aa0, 0xf2c418, 0x2a2a30];
    for (let i = 0; i < 160; i++) { m4.makeTranslation(-14 + (i % 40) * 0.72 + (Math.random() - 0.5) * 0.2, 2.9 + Math.floor(i / 40) * 0.5, -21.1); fans.setMatrixAt(i, m4); fans.setColorAt(i, col.setHex(cols[i % cols.length])); }
    scene.add(fans);
    [-11, 11].forEach((x) => { scene.add(mesh(new T.CylinderGeometry(0.12, 0.18, 9, 8), mat(0x6a7078), x, 4.5, -15)); scene.add(mesh(new T.BoxGeometry(2.2, 0.7, 0.3), mat(0xfff6d0, { emissive: 0xffeeb0, emissiveIntensity: 0.9 }), x, 9.2, -15)); });
    // a corner flag
    scene.add(mesh(new T.CylinderGeometry(0.02, 0.02, 1.5, 6), mat(0xf4f4f4), 6.5, 0.75, -6));
    const flag = mesh(new T.PlaneGeometry(0.4, 0.28), mat(0xf2c418, { side: T.DoubleSide }), 6.7, 1.35, -6); scene.add(flag);
    makeRain();
    // the ball, muddy
    ball = mesh(new T.SphereGeometry(R, 20, 14), mat(0xffffff, { map: ballTexture(), roughness: 0.55 }), 0, 4, 0); scene.add(ball);
    // Dave, in a footy shirt
    player = PN.Avatar({ look: 'keepy', stand: true }); player.freeY = true; player.shadow.visible = true; player.shadow.scale.set(0.9, 0.9, 1);
    player.heading = 0; player.g.rotation.y = 0; scene.add(player.g);
    // mud flicks
    mud = []; const mg = new T.SphereGeometry(1, 6, 5), mm = mat(0x4e3620, { roughness: 1 });
    for (let i = 0; i < 40; i++) { const m = new T.Mesh(mg, mm); m.visible = false; scene.add(m); mud.push({ m, life: 0, vx: 0, vy: 0, vz: 0, r: 0.05 }); }
  }
  let nextMud = 0;
  function splash(x, z, n, speed) {
    for (let i = 0; i < n; i++) {
      const p = mud[nextMud++ % mud.length];
      p.m.position.set(x + rs(0.2), 0.05, z + rs(0.2)); p.vx = rs(speed); p.vy = 2 + Math.random() * speed * 1.4; p.vz = rs(speed) * 0.7 + speed * 0.4; p.r = 0.05 + Math.random() * 0.07; p.life = 0.8; p.m.visible = true; p.m.scale.setScalar(p.r);
    }
  }
  function stepMud(dt) {
    mud.forEach((p) => {
      if (p.life <= 0) return;
      p.life -= dt; if (p.life <= 0 || p.m.position.y < 0) { p.life = 0; p.m.visible = false; return; }
      p.vy -= 12 * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
    });
  }

  /* Frame the pitch for the shape of the screen: the same height on every screen, and as much width as the lens gives. */
  function fit() {
    const w = window.innerWidth, h = window.innerHeight; shownW = w + h * 1000;
    camera.aspect = W.aspect || w / h; camera.fov = 40; camera.updateProjectionMatrix();
    const tan = Math.tan(camera.fov * Math.PI / 360), d = 11.5;
    camera.position.set(0, 3.2, d); camera.lookAt(0, 2.5, 0);
    half = Math.max(1.25, Math.min(3.4, d * tan * camera.aspect - 0.45));
  }
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  function worldX(x, y) {
    const rect = W.renderer.domElement.getBoundingClientRect();
    ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    camera.updateMatrixWorld(true); ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin, dir = ray.ray.direction; return o.x + dir.x * ((0 - o.z) / dir.z);
  }
  const grav = (score) => 8.6 + Math.min(5.8, score * 0.2);

  G.ext.ball = {
    label: 'Headers',
    hint: 'Slide to get under the ball and head it. Keep it out of the mud.',
    start() {
      build(); fit();
      st = { score: 0, tx: 0, vx: 0, saves: G.mumMode ? 2 : 0, over: false, b: { x: 0, y: 4.5, vx: 0, vy: 0 }, bigAt: null };
      player.g.position.set(0, 0, 0); ball.position.set(0, 4.5, 0);
    },
    go() { K.score(0, true); st.b.y = 4.6; st.b.vx = 0; st.b.vy = 0; },
    view: () => view,
    pointer(type, x, y) { if (type === 'up' || !st || st.over) return; st.tx = U.clamp(worldX(x, y), -half, half); },
    update(dt, playing) {
      if (!view) return;
      clock += dt;
      if (shownW !== window.innerWidth + window.innerHeight * 1000) fit();
      stepRain(dt); stepMud(dt); player.update(dt, clock, null);
      const b = st.b, p = player.g.position;
      if (!playing) { ball.position.set(0, 4.5 + Math.sin(clock * 2) * 0.08, 0); return; }
      const key = K.keys(); if (key) st.tx = U.clamp(st.tx + key * 7 * dt, -half, half);
      const px = p.x, want = U.damp(px, st.tx, 12, dt), step = U.clamp(want - px, -7.5 * dt, 7.5 * dt);
      p.x = px + step; st.vx = step / Math.max(dt, 0.001);
      player.g.rotation.y = U.clamp(st.vx * 0.04, -0.4, 0.4);
      if (st.over) { ball.position.y = Math.max(R, ball.position.y); return; }
      b.vy -= grav(st.score) * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      const wall = half + 0.3;
      if (b.x > wall) { b.x = wall; b.vx = -Math.abs(b.vx); A.play('tap', 0.1); }
      else if (b.x < -wall) { b.x = -wall; b.vx = Math.abs(b.vx); A.play('tap', 0.1); }
      if (player.headTop) player.headTop(v1); else { player.head.getWorldPosition(v1); v1.y += 0.27; }
      const top = v1.y, hx = v1.x;
      if (b.vy < 0 && b.y - R < top && b.y - R > top - 0.7 && Math.abs(b.x - hx) < 0.3 + (G.mumMode ? 0.64 : 0.3)) {
        st.score++; K.score(st.score);
        b.y = top + R;
        const g2 = grav(st.score);
        b.vy = Math.sqrt(2 * g2 * (2.75 + G.rnd() * 0.6));
        b.vx = U.clamp((b.x - hx) * 5.2 + st.vx * 0.4 + G.rs(2.2 + Math.min(4.4, st.score * 0.2)), -8.5, 8.5);
        player.gesture('header', true);
        K.beat('bounce'); A.play('boing');
        splash(p.x, p.z + 0.1, 3, 1.4);
        if (st.score % 10 === 0) { A.play('chirp'); K.big(st.score + '!'); }
      }
      ball.position.set(b.x, Math.max(b.y, R), 0.2);
      ball.rotation.z -= b.vx * dt * 1.6; ball.rotation.x += dt * 1.3;
      if (b.y <= R) {
        A.play('thud'); splash(b.x, 0.2, 14, 3);
        if (st.saves > 0) { st.saves--; b.x = hx; b.y = 4.5; b.vx = 0; b.vy = 0; K.big(tr('Try that bounce again!')); return; }
        st.over = true; player.gesture('slip', true);
        K.over(tr(st.score >= 10 ? 'Wow!' : 'Oops!'));
      }
    },
    peek: () => (st ? { x: st.b.x, y: st.b.y, px: player.g.position.x, score: st.score, over: st.over } : null),
    stop() {
      view = null; rain = null; st = null; mud = [];
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      scene = camera = ball = player = null;
    },
  };

  Object.assign(PN.Theme.words, {
    'bounce': ['header', 'pääpallo'], 'bounces': ['headers', 'päätä'],
    'Headers': ['Headers', 'Päätyjä'],
    'Slide to get under the ball and head it. Keep it out of the mud.': ['Slide to get under the ball and head it. Keep it out of the mud.', 'Liu\'uta sormea ja ota pallo päähän. Älä anna sen pudota lokaan.'],
    'Slide your finger left or right to move the seal.': ['Slide your finger left or right to move Dave.', 'Liu\'uta sormea vasemmalle tai oikealle liikuttaaksesi Davea.'],
    "Get under the ball and keep it bouncing on {seal}'s nose!": ['Get under the ball and keep it up with your head. Proper keepy uppies!', 'Mene pallon alle ja pidä se ilmassa päälläsi. Kunnon pompottelua!'],
    "Nice bounce! That's a point.": ['Cracking header! That\'s a point.', 'Upea pääpallo! Siitä tulee piste.'],
    'Hit it off-centre to send it sideways. It falls faster the longer you go.': ['Head it off-centre to send it sideways. It drops faster the longer you go.', 'Osu palloon sivusta, niin se lentää sivulle. Se putoaa nopeammin, mitä pidempään jatkat.'],
  });
})(window.PN = window.PN || {});
