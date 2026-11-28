/* Pikku Norppa: British DLC (28 Nov 2026): Dodgy Shower, Dave's bath time. It takes the place of the seal's sauna: the Bath button runs it.
   Dave is having a shower over the bath, but the shower's cold tap is broken, so the water keeps getting hotter on its own, sometimes
   slowly and sometimes in a rush. Hold the red hot push tap on the sink: it steals the hot water, so the shower cools down (the
   tap springs shut the moment you let go). Keep the
   thermometer in the green, in the middle: every second in the green is a point. Too hot and he's scalded, too cold and he's frozen,
   and the shower is over. Like the sauna it is how he gets clean, not a game for coins: every 4 comfy seconds is a round of scrubbing,
   and Sim.saunaDone counts the rounds exactly as it does the sauna's (5 rounds is a full clean). The shower lasts as long as the job
   needs plus a bit of slack, and ends as soon as he is clean. Mum Mode is gentler and never fails. It registers itself as
   Games.ext.sauna while the DLC is on, with its own tutorial, so nothing else changes. */
(function (PN) {
  'use strict';
  if (!PN.Theme || !PN.Theme.geezer || !PN.Games || !PN.DaveActor || !PN.GAMES) return;
  const T = window.THREE, U = PN.U, W = PN.World, A = PN.Audio, tr = PN.L, G = PN.Games, K = G.kit;
  const PI = Math.PI, ROUND = 4, ZONE = 0.1, START = 0.45;
  const rnd = Math.random, rs = (k) => (rnd() - 0.5) * 2 * k;
  const mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6 }, o || {}));
  const mesh = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; o.receiveShadow = true; return o; };
  const box = (w, h, d, m, x, y, z) => mesh(new T.BoxGeometry(w, h, d), m, x, y, z);
  const cyl = (rt, rb, h, m, x, y, z, n) => mesh(new T.CylinderGeometry(rt, rb, h, n || 20), m, x, y, z);
  const grp = (...k) => { const g = new T.Group(); k.forEach((o) => g.add(o)); return g; };

  /* the Bath button's card and texts, in Dave's words */
  if (PN.GAMES.sauna) Object.assign(PN.GAMES.sauna, { icon: 'drop', tint: 'sea', text: 'The cold tap is broken. Hold the sink\'s hot tap to keep the shower comfy.' });
  if (PN.MUM_GAME_TEXT) PN.MUM_GAME_TEXT.sauna = 'Hold the sink\'s hot tap to keep the shower comfy.';
  if (G.TUTORIALS) G.TUTORIALS.sauna = {
    start: { do: 'tap', demo: 'tap', at: 'top', lines: ['The shower\'s cold tap is broken, so the water keeps getting hotter.', 'Hold the red hot tap on the sink. It pinches the hot water, so the shower cools down.'] },
    comfy: { at: 'top', lines: ['Lovely! Keep the thermometer in the green while he scrubs.'] },
    round: { at: 'top', lines: ['Every 4 comfy seconds is a round of scrubbing. Enough rounds and he is squeaky clean.'] },
    hot: { at: 'top', lines: ['Scorchio! Hold the tap to cool it down.'] },
    cold: { at: 'top', lines: ['Brass monkeys! Let go and the water warms up again.'] },
  };

  let view = null, scene, camera, player, sinkG, tapCold, tapHot, capCold, capHot, sinkWater, showerWater, steam = [], drops = null, rainWin = null, clock = 0, shownW = 0;
  let ui = null, st = null;

  /* ---- textures ---- */
  function tiles() {
    return U.tex(256, 256, (c, w, h) => {
      c.fillStyle = '#c9cfc8'; c.fillRect(0, 0, w, h);
      const n = 4, s = w / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = (i + j) % 7 === 3 ? '#9fb98a' : '#f1f1ea'; c.fillRect(i * s + 2, j * s + 2, s - 4, s - 4); }
    });
  }
  function lino() {
    return U.tex(256, 256, (c, w, h) => {
      const n = 8, s = w / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = (i + j) % 2 ? '#6b5a44' : '#d8cdb2'; c.fillRect(i * s, j * s, s, s); }
    });
  }
  function curtainTex() {
    return U.tex(256, 256, (c, w, h) => {
      c.fillStyle = '#f2e8cf'; c.fillRect(0, 0, w, h);
      const cols = ['#e07a2c', '#c9a227', '#7a9a3a'];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const x = i * 64 + (j % 2) * 32 + 16, y = j * 64 + 32;
        for (let k = 3; k > 0; k--) { c.fillStyle = cols[(k + i + j) % 3]; c.beginPath(); c.arc(x, y, k * 8, 0, PI * 2); c.fill(); }
      }
    });
  }
  function soft() {
    return U.tex(64, 64, (c, w, h) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  }

  /* A self-closing push tap like the ones in pub toilets: a round foot, a tapered body, a spout, and a chunky cap with a coloured dot. */
  function pushTap(dot) {
    const chrome = mat(0xf4f6f8, { metalness: 0.35, roughness: 0.14, emissive: 0x30363c, emissiveIntensity: 0.35 });
    const g = new T.Group();
    g.add(cyl(0.11, 0.12, 0.04, chrome, 0, 0.02, 0, 24));
    g.add(cyl(0.055, 0.075, 0.28, chrome, 0, 0.17, 0, 24));
    const spout = cyl(0.03, 0.035, 0.22, chrome, 0, 0, 0, 16); spout.rotation.x = PI / 2 - 0.35; spout.position.set(0, 0.24, 0.1); g.add(spout);
    g.add(cyl(0.032, 0.032, 0.03, chrome, 0, 0.2, 0.2, 16));
    g.add(cyl(0.062, 0.062, 0.05, chrome, 0, 0.33, 0, 24));
    const dm = mat(dot, { roughness: 0.3, emissive: dot, emissiveIntensity: 0.35 });
    const cap = grp(cyl(0.085, 0.085, 0.11, chrome, 0, 0, 0, 28), cyl(0.05, 0.05, 0.018, dm, 0, 0.062, 0, 20), cyl(0.087, 0.087, 0.025, dm, 0, 0.0, 0, 28));   // the coloured dot on top, and a band round it so it reads from the front
    cap.position.y = 0.41; g.add(cap);
    return { g, cap };
  }

  function build() {
    scene = new T.Scene(); scene.background = new T.Color(0xc9cfc8);
    scene.add(new T.HemisphereLight(0xfff8ec, 0x6a6050, 1.5));
    const key = new T.DirectionalLight(0xffffff, 1.1); key.position.set(2, 5, 6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); scene.add(key);
    camera = new T.PerspectiveCamera(40, 1, 0.1, 60); view = { scene, camera };
    const tt = tiles(); tt.wrapS = tt.wrapT = T.RepeatWrapping; tt.repeat.set(8, 4);
    scene.add(mesh(new T.PlaneGeometry(14, 7), mat(0xffffff, { map: tt, roughness: 0.35 }), 0, 3.5, -1.4));
    const lt = lino(); lt.wrapS = lt.wrapT = T.RepeatWrapping; lt.repeat.set(6, 4);
    const floor = mesh(new T.PlaneGeometry(14, 8), mat(0xffffff, { map: lt, roughness: 0.8 }), 0, 0, 2); floor.rotation.x = -PI / 2; scene.add(floor);
    // a frosted window over the bath, with rain on it
    scene.add(box(1.0, 0.8, 0.06, mat(0xf4f4f0), -1.0, 2.75, -1.37), mesh(new T.PlaneGeometry(0.86, 0.66), mat(0xb8c4cc, { roughness: 0.2, emissive: 0x8a96a0, emissiveIntensity: 0.5 }), -1.0, 2.75, -1.33));
    const NR = 40, rp = new Float32Array(NR * 6), rseed = new Float32Array(NR * 2);
    for (let i = 0; i < NR; i++) { rseed[i * 2] = -1.4 + rnd() * 0.8; rseed[i * 2 + 1] = rnd(); }
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(rp, 3));
    const rl = new T.LineSegments(rg, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })); rl.frustumCulled = false; scene.add(rl); rainWin = { rp, rseed, N: NR, o: rl };
    // the avocado bath along the back wall
    const avo = mat(0x9db07a, { roughness: 0.25 });
    scene.add(box(2.7, 0.55, 0.85, avo, 0, 0.275, -0.95), box(2.8, 0.06, 0.95, avo, 0, 0.57, -0.95));
    // the shower: a riser on the wall and a head, with water falling behind the curtain
    const chrome = mat(0xdfe4ea, { metalness: 0.55, roughness: 0.2 });
    scene.add(cyl(0.025, 0.025, 1.9, chrome, 0, 1.6, -1.33), cyl(0.12, 0.08, 0.06, chrome, 0, 2.55, -1.15));
    const NW = 60, wp = new Float32Array(NW * 6), wseed = new Float32Array(NW * 3);
    for (let i = 0; i < NW; i++) { wseed[i * 3] = rs(0.1); wseed[i * 3 + 1] = rnd(); wseed[i * 3 + 2] = rs(0.1); }
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.BufferAttribute(wp, 3));
    const wl = new T.LineSegments(wg, new T.LineBasicMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.8 })); wl.frustumCulled = false; scene.add(wl); showerWater = { wp, wseed, N: NW, o: wl };
    // Dave, stood in the bath behind the curtain: only his head shows over the top
    player = PN.Avatar({ look: 'dave', stand: true }); player.freeY = true; player.shadow.visible = false;
    player.g.position.set(0, 0.42, -0.95); scene.add(player.g);
    // the curtain: a wavy sheet hanging from a rail, rings along the top
    const cg = new T.PlaneGeometry(2.7, 1.25, 60, 1), cp = cg.attributes.position;
    for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 14) * 0.05);
    cg.computeVertexNormals();
    const ct = curtainTex(); ct.wrapS = ct.wrapT = T.RepeatWrapping; ct.repeat.set(3, 1.4);
    const curtain = mesh(cg, mat(0xffffff, { map: ct, roughness: 0.8, side: T.DoubleSide }), 0, 1.22, -0.52); scene.add(curtain);
    scene.add(cyl(0.02, 0.02, 2.9, chrome, 0, 0, 0)); scene.children[scene.children.length - 1].rotation.z = PI / 2; scene.children[scene.children.length - 1].position.set(0, 1.86, -0.52);
    for (let i = 0; i < 16; i++) { const r = mesh(new T.TorusGeometry(0.035, 0.008, 6, 12), chrome, -1.3 + i * 0.173, 1.84, -0.52); scene.add(r); }
    // the sink, nearer the camera, with the two push taps (hot on the left, cold on the right, the British way)
    const china = mat(0xf6f6f2, { roughness: 0.2 });
    const sink = grp(cyl(0.11, 0.16, 0.85, china, 0, 0.425, 0), box(0.95, 0.16, 0.58, china, 0, 0.92, 0), box(0.8, 0.02, 0.42, mat(0xdfe3e6, { roughness: 0.1 }), 0, 1.0, 0.04));
    sinkG = new T.Group(); sinkG.add(sink); scene.add(sinkG);   // fit() moves it: in front of Dave on a tall screen, off to the right on a wide one
    const hot = pushTap(0xd8262c), cold = pushTap(0x1f6fd8);
    hot.g.position.set(-0.22, 1.0, -0.2); cold.g.position.set(0.22, 1.0, -0.2);
    sinkG.add(hot.g, cold.g); tapHot = hot.g; tapCold = cold.g; capHot = hot.cap; capCold = cold.cap;
    sinkWater = mesh(new T.CylinderGeometry(0.012, 0.016, 0.22, 8), mat(0xd8ecff, { transparent: true, opacity: 0.75, roughness: 0.1 }), -0.22, 1.16, 0.05); sinkWater.visible = false; sinkG.add(sinkWater);
    // a mirror cabinet over the sink, a towel and a rubber duck on the bath
    scene.add(box(0.75, 0.6, 0.12, mat(0xf2f2ee), 1.75, 2.15, -1.33), mesh(new T.PlaneGeometry(0.62, 0.48), mat(0xbfd0d8, { metalness: 0.3, roughness: 0.05 }), 1.75, 2.15, -1.26));
    scene.add(box(0.05, 0.05, 0.6, chrome, -1.75, 1.4, -0.4), box(0.5, 0.75, 0.04, mat(0xc8443a, { roughness: 1 }), -1.75, 1.05, -0.4));
    scene.children[scene.children.length - 1].rotation.y = PI / 2;
    const duck = grp(mesh(new T.SphereGeometry(0.07, 12, 10), mat(0xf4cf2a), 0, 0.06, 0), mesh(new T.SphereGeometry(0.045, 12, 10), mat(0xf4cf2a), 0.04, 0.14, 0), mesh(new T.ConeGeometry(0.018, 0.04, 8), mat(0xf08a1a), 0.09, 0.14, 0));
    duck.children[2].rotation.z = -PI / 2; duck.position.set(0.95, 0.6, -0.65); scene.add(duck);
    // steam puffs
    const sm = new T.SpriteMaterial({ map: soft(), transparent: true, depthWrite: false, opacity: 0 });
    steam = [];
    for (let i = 0; i < 24; i++) { const s = new T.Sprite(sm.clone()); s.visible = false; scene.add(s); steam.push({ s, life: 0 }); }
  }

  /* ---- the thermometer and the hot/cold glow round the edge, drawn over the picture ---- */
  function makeUi() {
    if (!document.getElementById('shStyle')) {
      const css = document.createElement('style'); css.id = 'shStyle';
      css.textContent = '.sh-therm{position:absolute;left:12px;top:24%;height:46%;width:46px;pointer-events:none;z-index:1}'
        + '.sh-tube{position:absolute;left:12px;top:0;bottom:30px;width:22px;border-radius:11px;background:linear-gradient(#e2412b,#f2a23a 30%,#5fbf5a 40%,#5fbf5a 60%,#6fb6e8 70%,#2d6fd0);box-shadow:inset 0 0 0 3px rgba(255,255,255,.9),0 3px 10px rgba(13,24,60,.35)}'
        + '.sh-band{position:absolute;left:-5px;right:-5px;top:40%;height:20%;border:3px solid #fff;border-radius:8px;box-shadow:0 0 0 2px rgba(13,24,60,.35)}'
        + '.sh-needle{position:absolute;left:-9px;right:-9px;height:6px;margin-top:-3px;border-radius:3px;background:#1b2a55;box-shadow:0 0 0 2px #fff}'
        + '.sh-bulb{position:absolute;left:5px;bottom:0;width:36px;height:36px;border-radius:50%;background:#e2412b;box-shadow:inset 0 0 0 3px rgba(255,255,255,.9),0 3px 10px rgba(13,24,60,.35)}'
        + '.sh-lab{position:absolute;left:48px;font:700 13px var(--display,sans-serif);color:#fff;text-shadow:0 2px 0 rgba(13,24,60,.55);white-space:nowrap}'
        + '.sh-glow{position:absolute;inset:0;pointer-events:none;z-index:0;transition:box-shadow .2s}';
      document.head.appendChild(css);
    }
    const hud = document.getElementById('gamehud');
    const glow = document.createElement('div'); glow.className = 'sh-glow';
    const th = document.createElement('div'); th.className = 'sh-therm';
    th.innerHTML = '<div class="sh-tube"><div class="sh-band"></div><div class="sh-needle"></div></div><div class="sh-bulb"></div>'
      + '<b class="sh-lab" style="top:-4px">' + tr('Scorchio') + '</b><b class="sh-lab" style="top:calc(50% - 22px)">' + tr('Comfy') + '</b><b class="sh-lab" style="bottom:36px">' + tr('Brass monkeys') + '</b>';
    hud.appendChild(glow); hud.appendChild(th);
    ui = { th, glow, needle: th.querySelector('.sh-needle'), band: th.querySelector('.sh-band') };
  }
  function drawUi() {
    if (!ui || !st) return;
    const z = st.zone;
    ui.band.style.top = ((0.5 - z) * 100) + '%'; ui.band.style.height = (z * 200) + '%';
    ui.needle.style.top = ((1 - U.clamp(st.temp, 0, 1)) * 100) + '%';
    const hotA = U.clamp((st.temp - 0.6) / 0.4, 0, 1), coldA = U.clamp((0.4 - st.temp) / 0.4, 0, 1);
    ui.glow.style.boxShadow = hotA > 0 ? 'inset 0 0 ' + (40 + hotA * 80) + 'px rgba(230,60,30,' + (hotA * 0.7).toFixed(2) + ')' : coldA > 0 ? 'inset 0 0 ' + (40 + coldA * 80) + 'px rgba(60,140,240,' + (coldA * 0.7).toFixed(2) + ')' : 'none';
  }

  /* ---- the rules ---- */
  /* How fast the water heats up, a smooth wobble that gets busier through the go, with the odd rush. Seeded, so a race could match. */
  function heatAt(t) {
    const p = st.phase, prog = Math.min(1, t / 20);
    const base = 0.13 + 0.1 * prog;
    let h = base * (1 + 0.55 * Math.sin(t * p[0] + p[1]) + 0.3 * Math.sin(t * p[2] + p[3]));
    for (const r of st.rush) { const d = t - r; if (d > 0 && d < 1.6) h += 0.28 * Math.sin(d / 1.6 * PI); }
    h = Math.max(0.03, h);
    return G.mumMode ? h * 0.64 : h;
  }
  function newGo() {
    G.reseed(1);
    st.temp = START; st.flow = 0; st.t = 0; st.comfy = 0; st.dead = false; st.live = false; st.wait = 0; st.saidHot = st.saidCold = false;
    st.phase = [1.1 + G.rnd() * 0.8, G.rnd() * 6.3, 2.3 + G.rnd() * 1.4, G.rnd() * 6.3];
    st.rush = []; for (let t = 3 + G.rnd() * 3; t < st.len - 1; t += 3.5 + G.rnd() * 4) st.rush.push(t);
    st.zone = G.mumMode ? 0.16 : ZONE;
  }
  /* How many rounds of scrubbing so far: what the score shows and what Sim.saunaDone gets. */
  function tally() {
    const r = Math.min(st.need, Math.floor(st.comfy / ROUND + 1e-6));
    if (r !== st.rounds) { st.rounds = r; K.shown(r); K.result(r); if (r > 0) { A.play('coin', 0.4); player.gesture('nod'); K.beat('round'); } }
  }
  function endGo(why) {
    st.dead = true; st.held = false;
    tally();
    if (why === 'hot') { A.play('thud'); A.play('sneeze'); player.gesture('bonk', true); }
    else if (why === 'cold') { A.play('thud'); player.gesture('bonk', true); }
    else { A.play('go'); player.gesture(st.rounds >= st.need ? 'cheer' : 'nod', true); }
    K.over(tr(why === 'hot' ? 'Scalded!' : why === 'cold' ? 'Frozen!' : why === 'clean' ? 'Squeaky clean!' : 'Done!'));
  }
  const press = (on) => {
    if (!st) return;
    if (on && st.dead) return;
    if (on && !st.held) A.play('bubble');
    st.held = on;
  };

  function fit() {
    const w = window.innerWidth, h = window.innerHeight; shownW = w + h * 1000;
    camera.aspect = W.aspect || w / h; camera.fov = 40; camera.updateProjectionMatrix();
    // Dave's head in the upper middle, the sink close in the foreground below: right in front on a tall screen, off to the right on a wide one
    const wide = camera.aspect > 1;
    camera.position.set(wide ? 0.35 : 0, wide ? 1.85 : 1.75, wide ? 3.9 : 6.4); camera.lookAt(wide ? 0.35 : 0, wide ? 1.5 : 1.3, 0);
    sinkG.position.set(wide ? 1.35 : 0.2, 0, wide ? 0.7 : 2.2);
  }

  G.ext.sauna = {
    label: 'Rounds', label2: 'Time', hint: 'Hold the red tap to cool the shower. Keep it in the green.',
    view: () => view,
    start() {
      if (!view) build();
      const need = (G.opts && G.opts.need) || 5;
      st = { need, len: need * ROUND + 8, rounds: 0, held: false };   // enough time for the job, with 8 seconds' slack
      newGo(); fit(); makeUi(); drawUi();
      K.time(st.len); K.shown(0); K.result(0);
    },
    go() { st.live = true; },
    pointer(type) { if (type === 'down') press(true); else if (type === 'up') press(false); },
    key(k) { if (k === ' ' || k === 'ArrowDown' || k === 's') { press(true); setTimeout(() => press(false), 400); } },
    update(dt, playing) {
      if (!view) return;
      clock += dt; if (shownW !== window.innerWidth + window.innerHeight * 1000) fit();
      // the self-closing tap: opens quickly while held, springs shut when let go
      const want = st.held && !st.dead ? 1 : 0;
      st.flow = U.clamp(st.flow + (want ? 7 : -5) * dt, 0, 1);
      capHot.position.y = 0.41 - st.flow * 0.035; capCold.position.y = 0.41;   // the hot one: running it at the sink pinches the shower's hot water
      sinkWater.visible = st.flow > 0.05; sinkWater.scale.set(0.6 + st.flow * 0.6, 1, 0.6 + st.flow * 0.6);
      if (playing && st.live && !st.dead) {
        st.t += dt;
        st.temp += (heatAt(st.t) - st.flow * 0.42) * dt;
        if (G.mumMode) st.temp = U.clamp(st.temp, 0.02, 0.98);
        const inZone = Math.abs(st.temp - 0.5) < st.zone;
        if (inZone) { const before = Math.floor(st.comfy); st.comfy += dt; if (Math.floor(st.comfy) !== before) { tally(); A.play('pop', 0.25); } if (st.t > 1) K.beat('comfy'); }
        if (st.temp > 0.8) { if (!st.saidHot) { st.saidHot = true; K.big(tr('Scorchio!')); } K.beat('hot'); }
        else if (st.temp < 0.62) st.saidHot = false;
        if (st.temp < 0.2) { if (!st.saidCold) { st.saidCold = true; K.big(tr('Brass monkeys!')); } K.beat('cold'); }
        else if (st.temp > 0.38) st.saidCold = false;
        const left = Math.max(0, st.len - st.t); K.time(Math.ceil(left));
        if (st.rounds >= st.need) endGo('clean'); else if (st.temp >= 1) endGo('hot'); else if (st.temp <= 0) endGo('cold'); else if (left <= 0) endGo('time');
      }
      // Dave: shivers when cold, bobs and fidgets when hot
      const temp = st.temp, hotK = U.clamp((temp - 0.6) / 0.4, 0, 1), coldK = U.clamp((0.4 - temp) / 0.4, 0, 1);
      player.update(dt, clock, 0);
      player.g.rotation.z = coldK * Math.sin(clock * 55) * 0.035 + hotK * Math.sin(clock * 9) * 0.05;
      player.g.position.x = coldK * Math.sin(clock * 47) * 0.012;
      player.g.position.y = 0.42 + hotK * Math.abs(Math.sin(clock * 7)) * 0.06;
      // the shower, the rain on the window, the steam
      const sw = showerWater;
      for (let i = 0; i < sw.N; i++) { const s = sw.wseed, k = (s[i * 3 + 1] + clock * 2.4) % 1, y = 2.5 - k * 0.75, x = s[i * 3] * (1 + k * 2), z = -1.15 + s[i * 3 + 2] * (1 + k * 2) + k * 0.25; sw.wp.set([x, y, z, x, y - 0.08, z], i * 6); }
      sw.o.geometry.attributes.position.needsUpdate = true;
      const rw = rainWin;
      for (let i = 0; i < rw.N; i++) { const k = (rw.rseed[i * 2 + 1] + clock * 0.5) % 1, x = rw.rseed[i * 2], y = 3.08 - k * 0.62; rw.rp.set([x, y, -1.3, x, y - 0.05, -1.3], i * 6); }
      rw.o.geometry.attributes.position.needsUpdate = true;
      const steamK = U.clamp((temp - 0.3) / 0.7, 0, 1);
      steam.forEach((p) => {
        if (p.life <= 0) { if (rnd() < dt * steamK * 10) { p.life = 1.6; p.s.position.set(rs(0.7), 2.25 + rnd() * 0.2, -1.0 + rs(0.2)); p.s.visible = true; } else { p.s.visible = false; return; } }
        p.life -= dt; p.s.position.y += dt * 0.45; p.s.position.x += dt * 0.08;
        const a = Math.sin(U.clamp(p.life / 1.6, 0, 1) * PI) * (0.15 + steamK * 0.4); p.s.material.opacity = a; p.s.scale.setScalar(0.3 + (1.6 - p.life) * 0.3);
      });
      drawUi();
    },
    peek: () => (st ? { temp: st.temp, flow: st.flow, held: st.held, t: st.t, comfy: st.comfy, dead: st.dead, live: st.live, rounds: st.rounds, need: st.need, len: st.len, heat: st.live ? heatAt(st.t) : 0 } : null),
    stop() {
      if (ui) { ui.th.remove(); ui.glow.remove(); ui = null; }
      if (scene) scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      view = null; scene = camera = player = null; steam = []; st = null;
    },
  };

  Object.assign(PN.Theme.words, {
    'Dodgy Shower': ['Dodgy Shower', 'Kehno suihku'],
    'The cold tap is broken. Hold the sink\'s hot tap to keep the shower comfy.': ['The cold tap is broken. Hold the sink\'s hot tap to keep the shower comfy.', 'Kylmä hana on rikki. Pidä lavuaarin kuumaa hanaa pohjassa, niin suihku pysyy mukavana.'],
    'Hold the sink\'s hot tap to keep the shower comfy.': ['Hold the sink\'s hot tap to keep the shower comfy.', 'Pidä lavuaarin kuumaa hanaa pohjassa, niin suihku pysyy mukavana.'],
    'Rounds': ['Rounds', 'Kierrokset'],
    'Comfy': ['Comfy', 'Mukava'],
    'Scorchio': ['Scorchio', 'Polttaa'],
    'Brass monkeys': ['Brass monkeys', 'Hyytää'],
    'Scorchio!': ['Scorchio!', 'Polttaa!'],
    'Brass monkeys!': ['Brass monkeys!', 'Hyytää!'],
    'Scalded!': ['Scalded!', 'Palovamma!'],
    'Frozen!': ['Frozen!', 'Jäätyi!'],
    'Squeaky clean!': ['Squeaky clean!', 'Puhtaaksi kiillotettu!'],
    'Done!': ['Done!', 'Valmis!'],
    'Hold the red tap to cool the shower. Keep it in the green.': ['Hold the red tap to cool the shower. Keep it in the green.', 'Pidä punaista hanaa pohjassa, niin suihku viilenee. Pidä se vihreällä.'],
    'The shower\'s cold tap is broken, so the water keeps getting hotter.': ['The shower\'s cold tap is broken, so the water keeps getting hotter.', 'Suihkun kylmä hana on rikki, joten vesi kuumenee koko ajan.'],
    'Hold the red hot tap on the sink. It pinches the hot water, so the shower cools down.': ['Hold the red hot tap on the sink. It pinches the hot water, so the shower cools down.', 'Pidä lavuaarin punaista kuumaa hanaa pohjassa. Se vie kuuman veden, joten suihku viilenee.'],
    'Lovely! Keep the thermometer in the green while he scrubs.': ['Lovely! Keep the thermometer in the green while he scrubs.', 'Ihanaa! Pidä lämpömittari vihreällä, kun hän peseytyy.'],
    'Every 4 comfy seconds is a round of scrubbing. Enough rounds and he is squeaky clean.': ['Every 4 comfy seconds is a round of scrubbing. Enough rounds and he is squeaky clean.', 'Joka 4 mukavaa sekuntia on yksi pesukierros. Kun kierroksia on tarpeeksi, hän on puhdas.'],
    'Scorchio! Hold the tap to cool it down.': ['Scorchio! Hold the tap to cool it down.', 'Polttaa! Pidä hanaa pohjassa, niin vesi viilenee.'],
    'Brass monkeys! Let go and the water warms up again.': ['Brass monkeys! Let go and the water warms up again.', 'Hyytää! Päästä irti, niin vesi lämpenee taas.'],
    // the bath result card and the mucky note, which say sauna for the seal
    'The heat got away before a single round. No clean this time.': ['Out before a single round of scrubbing. No clean this time.', 'Ulos ennen yhtäkään pesukierrosta. Ei puhdasta tällä kertaa.'],
    'Cleaner, but not spotless. Another go will finish the job.': ['Cleaner, but not spotless. Another shower will finish the job.', 'Puhtaampi, mutta ei tahraton. Toinen suihku hoitaa loput.'],
    'Ahh. Warm, clean and happy.': ['Ahh. Warm, clean and happy.', 'Ahh. Lämmin, puhdas ja onnellinen.'],
    '{seal} is mucky: −{0}% coins. Time for a sauna.': ['{seal} is mucky: −{0}% coins. Time for a bath.', '{seal} on likainen: −{0} % kolikoista. Kylpyaika.'],
  });
})(window.PN = window.PN || {});
