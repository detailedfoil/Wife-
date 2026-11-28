/* Pikku Norppa: British DLC, the big window behind Big Dave (28 Nov 2026).
   The owner asked for a much bigger lounge window with a real 3D street outside that looks British, with the weather and
   the time of day matching Leighton Buzzard right now. The sky, sun and moon are worked out for Leighton Buzzard at this
   moment, and the weather comes live from Open-Meteo (free, no key), with a made-up British forecast when there is no signal.
   The street is built from simple shapes, merged into a handful of meshes, and lit by hand (unlit materials tinted for the
   time of day) so the lounge's own lamps never light it. Tapping the window makes Dave say what it is doing out there.
   Kept in its own file; geezer-3d.js only names the old window, wall, picture and radiator so this file can rework them. */
(function (PN) {
  'use strict';
  const T = window.THREE;
  if (!T || !PN.Geezer3D || !PN.U) return;
  const U = PN.U, G = PN.Geezer3D, TAU = Math.PI * 2, RAD = Math.PI / 180, DAY = 864e5, HOUR = 36e5;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;

  /* The opening in the back wall (lounge units). The inner sill stays at the old height so window-sill decor still sits on it. */
  const WALL_Z = -2.6, X0 = 0.25, X1 = 3.75, Y0 = 1.45, Y1 = 3.0, CX = (X0 + X1) / 2, WW = X1 - X0, WH = Y1 - Y0, DEPTH = 0.3;

  /* ---------- Leighton Buzzard: the sun, the moon and the weather ---------- */
  const LAT = 51.917, LON = -0.660, PLACE = 'Leighton Buzzard';
  function sunMoon(d) {
    const doy = (d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 0)) / DAY;
    const g = TAU / 365 * (doy - 1.5);
    const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
      - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const utcMin = d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
    const ha = ((utcMin + eqt + 4 * LON) / 4 - 180) * RAD;
    const sl = Math.sin(LAT * RAD), cl = Math.cos(LAT * RAD);
    const altAz = (dec, h) => ({
      el: Math.asin(sl * Math.sin(dec) + cl * Math.cos(dec) * Math.cos(h)) / RAD,
      az: (Math.atan2(Math.sin(h), Math.cos(h) * sl - Math.tan(dec) * cl) / RAD + 540) % 360,
    });
    const phase = ((((d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / DAY) / 29.530588853) % 1 + 1) % 1;   // 0 new, 0.5 full
    const sun = altAz(decl, ha);
    const moon = altAz(-decl * Math.cos(TAU * (phase - 0.5)) * 0.9, ha - phase * TAU);
    moon.phase = phase;
    return { sun, moon };
  }
  let clockFmt = null;
  function londonClock(d) {
    try {
      if (!clockFmt) clockFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false });
      return clockFmt.format(d);
    } catch (e) {
      const p = (n) => (n < 10 ? '0' : '') + n;
      return p(d.getUTCHours()) + ':' + p(d.getUTCMinutes());
    }
  }

  /* Smooth noise over time, so the made-up weather drifts and is the same for everyone at the same moment. */
  function h1(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function vnoise(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return h1(i) * (1 - u) + h1(i + 1) * u; }
  function kindOf(cloud, precip, frozen) {
    if (precip > 0.55) return frozen ? 'heavysnow' : 'rain';
    if (precip > 0.04) return frozen ? 'snow' : 'drizzle';
    if (cloud > 0.62) return 'cloudy';
    if (cloud > 0.25) return 'partly';
    return 'clear';
  }
  /* No signal: a believable Bedfordshire day. Mostly grey, often damp, mild. */
  function madeUp(d) {
    const th = d.getTime() / HOUR;
    const doy = (d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 0)) / DAY;
    const raw = 0.55 * vnoise(th / 6.1 + 13.7) + 0.3 * vnoise(th / 2.3 + 71.2) + 0.15 * vnoise(th / 0.9 + 3.4);
    const cloud = smooth(0.22, 0.6, raw), precip = smooth(0.62, 0.86, raw);
    const hour = (d.getUTCHours() + d.getUTCMinutes() / 60);
    const temp = Math.round(10.5 - 6.5 * Math.cos(TAU * (doy - 20) / 365.24) + 3 * Math.cos((hour - 15) / 24 * TAU) * (1 - 0.6 * cloud)
      + 4 * (2 * vnoise(th / 31 + 2.5) - 1));
    const frozen = temp <= 1;
    const fog = cloud < 0.7 && hour > 4 && hour < 10 && vnoise(th / 9 + 40) > 0.8 && (doy > 270 || doy < 80);
    return { cloud, precip, wind: 0.15 + 0.7 * vnoise(th / 4.1 + 91), temp, frozen, kind: fog ? 'fog' : kindOf(cloud, precip, frozen), fog, storm: false, live: false };
  }
  const FALL = { 51: 0.15, 53: 0.25, 55: 0.4, 56: 0.2, 57: 0.4, 61: 0.3, 63: 0.6, 65: 0.9, 66: 0.3, 67: 0.7, 71: 0.25, 73: 0.6, 75: 0.95, 77: 0.2,
    80: 0.3, 81: 0.6, 82: 0.9, 85: 0.4, 86: 0.85, 95: 0.8, 96: 0.9, 99: 1 };
  /* Open-Meteo's "current" block into the scene's numbers. */
  function fromService(c) {
    if (!c || typeof c.temperature_2m !== 'number' || !isFinite(c.temperature_2m)) return null;
    const code = c.weather_code | 0, t = c.temperature_2m;
    const snowy = (code >= 71 && code <= 77) || code === 85 || code === 86;
    let precip = FALL[code] || 0;
    if (!precip && c.precipitation > 0.1) precip = 0.15;
    let cloud = typeof c.cloud_cover === 'number' ? clamp(c.cloud_cover / 100, 0, 1) : code === 0 ? 0.05 : code === 1 ? 0.2 : code === 2 ? 0.5 : 0.95;
    const fog = code === 45 || code === 48;
    if (precip > 0 || fog) cloud = Math.max(cloud, 0.85);
    const frozen = snowy || (precip > 0 ? t <= 0.5 : t <= 1);
    return { cloud, precip, wind: clamp((c.wind_speed_10m || 0) / 12, 0.05, 1), temp: Math.round(t), frozen, fog, storm: code >= 95,
      kind: code >= 95 ? 'storm' : fog ? 'fog' : kindOf(cloud, precip, frozen), code, live: true };
  }
  const WX_KEY = 'pikkunorppa.wx.leighton', FRESH = 3 * HOUR;
  const WX_URL = 'https://api.open-meteo.com/v1/forecast?latitude=' + LAT + '&longitude=' + LON
    + '&wind_speed_unit=ms&current=temperature_2m,precipitation,wind_speed_10m,weather_code,cloud_cover';
  const live = { obs: null, at: 0, tried: 0, busy: false };
  try {
    const kept = JSON.parse(localStorage.getItem(WX_KEY) || 'null');
    if (kept && kept.obs && typeof kept.obs.temp === 'number' && kept.at <= Date.now() && Date.now() - kept.at < FRESH) { live.obs = kept.obs; live.at = kept.at; }
  } catch (e) { /* a broken note is no weather at all */ }
  function refresh() {
    if (live.busy || typeof fetch !== 'function') return;
    live.busy = true; live.tried = Date.now();
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = setTimeout(() => { if (ctl) ctl.abort(); }, 9000);
    fetch(WX_URL, { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then((r) => { if (!r.ok) throw new Error('weather ' + r.status); return r.json(); })
      .then((j) => {
        const obs = fromService(j && j.current);
        if (!obs) return;
        live.obs = obs; live.at = Date.now();
        try { localStorage.setItem(WX_KEY, JSON.stringify({ at: live.at, obs })); } catch (e) { /* no room: never mind */ }
      })
      .catch(() => { /* no signal: the made-up forecast carries on */ })
      .then(() => { clearTimeout(timer); live.busy = false; });
  }
  /* What it is like out there now. W.force lets the developer (and the screenshot script) try any hour and weather. */
  function now() {
    const f = W.force;
    let d = new Date();
    if (f && f.hour != null) {
      // that London clock time today (London is UTC or UTC+1; close enough for the sky)
      const summer = d.getUTCMonth() > 2 && d.getUTCMonth() < 10 ? 1 : 0;
      d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0) + (f.hour - summer) * HOUR);
    }
    if (f && f.date) d = new Date(f.date);
    let wx = live.obs && Date.now() - live.at < FRESH && !(f && (f.hour != null || f.date)) ? Object.assign({}, live.obs) : madeUp(d);
    if (f && f.wx) {
      wx = Object.assign({ cloud: 0.5, precip: 0, wind: 0.3, temp: 8, frozen: false, fog: false, storm: false }, f.wx);
      wx.kind = wx.storm ? 'storm' : wx.fog ? 'fog' : kindOf(wx.cloud, wx.precip, wx.frozen);
      wx.live = false;
    }
    return Object.assign(sunMoon(d), { wx, date: d });
  }

  /* ---------- painted textures ---------- */
  const tex = {};
  function textures() {
    if (tex.brick) return tex;
    tex.brick = U.tex(256, 256, (g, w, h) => {
      const r = U.rng(77);
      g.fillStyle = '#cfc6b8'; g.fillRect(0, 0, w, h);   // mortar
      const rows = 16, bw = 32, bh = h / rows;
      for (let y = 0; y < rows; y++) for (let x = -1; x < w / bw + 1; x++) {
        const ox = (y % 2) * bw / 2, k = r();
        const c = k < 0.12 ? [122, 58, 42] : k < 0.3 ? [168, 86, 60] : k < 0.5 ? [150, 70, 52] : [158, 78, 56];
        const v = 0.9 + r() * 0.2;
        g.fillStyle = 'rgb(' + c.map((n) => Math.round(n * v)).join(',') + ')';
        g.fillRect(x * bw + ox + 1, y * bh + 1, bw - 2, bh - 2);
      }
    });
    tex.brick.wrapS = tex.brick.wrapT = T.RepeatWrapping;
    tex.tarmac = U.tex(128, 128, (g, w, h) => {
      const r = U.rng(9);
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { const v = 200 + Math.floor(r() * 55); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(r() * w, r() * h, 1.5, 1.5); }
    });
    tex.tarmac.wrapS = tex.tarmac.wrapT = T.RepeatWrapping;
    tex.slabs = U.tex(128, 128, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(70,70,70,.45)'; g.lineWidth = 2;
      for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(3, 3, 58, 58); g.fillRect(67, 67, 58, 58);
    });
    tex.slabs.wrapS = tex.slabs.wrapT = T.RepeatWrapping;
    tex.grass = U.tex(128, 128, (g, w, h) => {
      const r = U.rng(31);
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 700; i++) { const v = 190 + Math.floor(r() * 65); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(r() * w, r() * h, 1, 3); }
    });
    tex.grass.wrapS = tex.grass.wrapT = T.RepeatWrapping;
    // raindrops on the glass: beads with a bright rim, and a few runs
    tex.drops = U.tex(256, 256, (g, w, h) => {
      const r = U.rng(5);
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < 140; i++) {
        const x = r() * w, y = r() * h, s = 1.2 + r() * 3.2;
        g.fillStyle = 'rgba(220,235,255,.35)'; g.beginPath(); g.ellipse(x, y, s, s * 1.15, 0, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(x - s * 0.3, y - s * 0.35, s * 0.35, 0, TAU); g.fill();
      }
      g.strokeStyle = 'rgba(220,235,255,.28)'; g.lineWidth = 1.6;
      for (let i = 0; i < 12; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 3, y + 20, x + 1, y + 30 + r() * 30); g.stroke(); }
    });
    tex.drops.wrapS = tex.drops.wrapT = T.RepeatWrapping;
    tex.flake = U.tex(32, 32, (g) => {
      const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    });
    tex.pool = U.tex(64, 64, (g) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    });
    return tex;
  }

  /* ---------- merging many simple shapes into one mesh, with soft hand-made shading baked into vertex colours ---------- */
  const LIGHT = new T.Vector3(-0.35, 0.8, 0.5).normalize();
  function Batch(map, tile) { this.parts = []; this.map = map; this.tile = tile || 1; }
  Batch.prototype.add = function (geo, color, x, y, z, ry, rx, rz) {
    const m = new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(1, 1, 1));
    this.parts.push({ geo, color: new T.Color(color), m });
    return this;
  };
  Batch.prototype.box = function (w, h, d, color, x, y, z, ry) { return this.add(new T.BoxGeometry(w, h, d), color, x, y + h / 2, z, ry); };
  Batch.prototype.mesh = function (material) {
    let n = 0;
    const list = this.parts.map((p) => { const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone(); g.applyMatrix4(p.m); n += g.attributes.position.count; p.geo.dispose(); return { g, c: p.color }; });
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    const nv = new T.Vector3();
    let o = 0;
    for (const it of list) {
      const P = it.g.attributes.position, N = it.g.attributes.normal, cnt = P.count;
      for (let i = 0; i < cnt; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = o + i;
        pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
        nv.set(N.getX(i), N.getY(i), N.getZ(i));
        const shade = 0.58 + 0.42 * Math.max(0, nv.dot(LIGHT));
        col[k * 3] = it.c.r * shade; col[k * 3 + 1] = it.c.g * shade; col[k * 3 + 2] = it.c.b * shade;
        // project the texture along the face's main direction, in metres
        const ax = Math.abs(nv.x), ay = Math.abs(nv.y), az = Math.abs(nv.z), s = 1 / this.tile;
        if (ay >= ax && ay >= az) { uv[k * 2] = x * s; uv[k * 2 + 1] = z * s; }
        else if (ax >= az) { uv[k * 2] = z * s; uv[k * 2 + 1] = y * s; }
        else { uv[k * 2] = x * s; uv[k * 2 + 1] = y * s; }
      }
      o += cnt; it.g.dispose();
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    return new T.Mesh(geo, material);
  };

  /* Materials of the outside world: unlit, tinted every frame by the daylight. */
  const tinted = [];
  function outMat(map, extra) {
    const m = new T.MeshBasicMaterial(Object.assign({ vertexColors: true, map: map || null, toneMapped: false }, extra));
    tinted.push(m); return m;
  }
  /* Things that glow at night (street lamps, lit windows, headlights): their opacity follows the dark. */
  const glows = [];
  function glowMat(color, kind) {
    const m = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false, blending: T.AdditiveBlending });
    glows.push({ m, kind }); return m;
  }

  /* ---------- the street (built in metres, then shrunk to fit the lounge's scale; see `S`) ---------- */
  /* Dave's lounge is upstairs (a flat over the shops), so he looks across the road at the terrace opposite: red-brick
     houses with white sash windows, slate roofs and chimney pots, street trees and sodium lamps in front, a church spire
     and trees behind, and the sky above the roofs. Local layout, minus z away from the house: pavement, a two-lane road with
     double yellow lines, the far pavement with the trees, little front gardens, then the houses. The street's height follows
     the camera (see `update`), so the roofline sits at the same place in the window on tall and wide screens alike. */
  const S = 0.4, OUT_Z = WALL_Z - DEPTH, RIDGE = 8.0;
  const Z = { wall: -15.5, pave: -16, kerb: -19, road: -19, far: -27, farPave: -30, gardens: -30.2, face: -38, back: -47 };
  const DOORS = [0x8c1d24, 0x1f2f5a, 0x23452f, 0x16181c, 0xe0b52c, 0x5a2a5e, 0x8c1d24, 0x2c6f86, 0xf2f0ea];
  const parts = {};   // moving bits: trees, rain, the sky

  function buildStreet() {
    const t = textures(), r = U.rng(2811);
    const root = new T.Group(); root.name = 'dlcStreet';
    root.position.set(CX, 0, OUT_Z); root.scale.setScalar(S);
    const plain = new Batch(), brick = new Batch(t.brick, 2.4), tarmac = new Batch(t.tarmac, 3), slabs = new Batch(t.slabs, 1.2), grass = new Batch(t.grass, 2);
    const glass = new Batch(), roofs = new Batch(), snowy = new Batch(), lit = [];
    const L = -70, R = 70, LEN = R - L;

    // ground: lawn, pavement, kerbs, road, far pavement, front gardens, and fields behind
    grass.add(new T.PlaneGeometry(LEN, 16), 0x5f8a45, 0, 0, -7.75, 0, -Math.PI / 2);
    slabs.add(new T.PlaneGeometry(LEN, 3), 0xb3b0aa, 0, 0.12, -17.5, 0, -Math.PI / 2);
    plain.box(LEN, 0.14, 0.25, 0x9d9a94, 0, 0, Z.kerb + 0.12);
    tarmac.add(new T.PlaneGeometry(LEN, 8), 0x4a4c50, 0, 0, -23, 0, -Math.PI / 2);
    plain.box(LEN, 0.14, 0.25, 0x9d9a94, 0, 0, Z.far - 0.12);
    slabs.add(new T.PlaneGeometry(LEN, 3), 0xb3b0aa, 0, 0.12, -28.5, 0, -Math.PI / 2);
    grass.add(new T.PlaneGeometry(LEN, 8), 0x5a8442, 0, 0.02, -34.1, 0, -Math.PI / 2);
    // road markings: white dashes down the middle, double yellow lines by both kerbs
    for (let x = L; x < R; x += 6) plain.add(new T.PlaneGeometry(3, 0.14), 0xeeeeea, x, 0.015, -23, 0, -Math.PI / 2);
    for (const z of [Z.kerb - 0.35, Z.kerb - 0.55, Z.far + 0.35, Z.far + 0.55]) plain.add(new T.PlaneGeometry(LEN, 0.1), 0xe8c43a, 0, 0.016, z, 0, -Math.PI / 2);
    // drains
    for (let x = -40; x < 40; x += 17) plain.add(new T.PlaneGeometry(0.6, 0.35), 0x2b2b2b, x + 3, 0.02, Z.kerb - 0.25, 0, -Math.PI / 2);

    // street lamps on both pavements (sodium orange at night), and a pillar box over the road
    const post = 0xb3171d;
    plain.add(new T.CylinderGeometry(0.3, 0.3, 1.4, 14), post, 4, 0.82, -28.6);
    plain.add(new T.SphereGeometry(0.31, 14, 8, 0, TAU, 0, Math.PI / 2), post, 4, 1.52, -28.6);
    plain.add(new T.PlaneGeometry(0.34, 0.06), 0x111111, 4, 1.3, -28.29);
    function lamp(x, z, face) {
      plain.add(new T.CylinderGeometry(0.07, 0.11, 6, 8), 0x3b3f44, x, 3.12, z);
      plain.box(0.18, 0.12, 1.3, 0x3b3f44, x, 6, z + face * 0.6);
      plain.box(0.32, 0.18, 0.6, 0x2f3236, x, 5.95, z + face * 1.15);
      const bulb = new T.Mesh(new T.BoxGeometry(0.26, 0.05, 0.5), glowMat(0xffb24a, 'lamp')); bulb.position.set(x, 5.92, z + face * 1.15); root.add(bulb);
      const halo = U.halo(0xffa640, 3.6, 0); halo.position.set(x, 5.75, z + face * 1.15); root.add(halo); glows.push({ m: halo.material, kind: 'lamp', k: 0.75 });
      const pool = new T.Mesh(new T.PlaneGeometry(7, 5), new T.MeshBasicMaterial({ map: t.pool, color: 0xff9a3c, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false, blending: T.AdditiveBlending }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.17, z + face * 1.6); root.add(pool); glows.push({ m: pool.material, kind: 'lamp', k: 0.42 });
    }
    lamp(6, -18.6, -1); lamp(-22, -18.6, -1); lamp(-10, -29.3, 1); lamp(20, -29.3, 1);

    // the terrace across the road: brick fronts, white sash windows, bay windows, coloured doors, slate roofs, chimney pots
    const HW = 5.2, H1 = 2.9, H2 = 5.8;
    let door = 0;
    for (let x0 = -46.8; x0 < 46; x0 += HW) {
      const cx = x0 + HW / 2, tone = [0xffffff, 0xf2e2dc, 0xe8d6cc, 0xfff2ea][Math.floor(r() * 4)], painted = r() < 0.14;
      if (painted) plain.box(HW, H2, 9, [0xf1ede2, 0xe6dcc6, 0xdfe6e4][Math.floor(r() * 3)], cx, 0, Z.face - 4.5);
      else brick.box(HW, H2, 9, tone, cx, 0, Z.face - 4.5);
      plain.box(HW + 0.05, 0.12, 0.08, 0xe9e5dc, cx, H1, Z.face + 0.04);        // a string course between floors
      plain.box(HW + 0.1, 0.18, 0.3, 0xe9e5dc, cx, H2 - 0.1, Z.face + 0.1);   // eaves
      // roof: a long prism of slate, front slope and back slope
      const roof = new T.BufferGeometry(), dz = 4.5, rh = RIDGE - H2;
      const v = [-HW / 2, 0, 0.35, HW / 2, 0, 0.35, HW / 2, rh, -dz, -HW / 2, 0, 0.35, HW / 2, rh, -dz, -HW / 2, rh, -dz,
        -HW / 2, rh, -dz, HW / 2, rh, -dz, HW / 2, 0, -9.35, -HW / 2, rh, -dz, HW / 2, 0, -9.35, -HW / 2, 0, -9.35];
      roof.setAttribute('position', new T.Float32BufferAttribute(v, 3)); roof.computeVertexNormals();
      roofs.add(roof, r() < 0.2 ? 0x6b4a3e : 0x4d5560, cx, H2, Z.face);
      snowy.add(roof.clone(), 0xffffff, cx, H2 + 0.06, Z.face);   // snow on the roof, shown while it snows
      // chimney stack on the party wall with pots
      brick.box(0.9, 1.5, 0.7, 0xf0d8cc, x0, RIDGE - 0.3, Z.face - dz);
      plain.box(1.0, 0.12, 0.8, 0xd8d2c6, x0, RIDGE + 1.2, Z.face - dz);
      for (const px of [-0.25, 0.22]) plain.add(new T.CylinderGeometry(0.11, 0.14, 0.5, 8), 0xb85f3a, x0 + px, RIDGE + 1.57, Z.face - dz);
      // upstairs: two sash windows
      for (const wx of [-1.25, 1.25]) {
        plain.box(1.1, 1.5, 0.08, 0xf4f2ec, cx + wx, H1 + 0.55, Z.face + 0.03);
        glass.add(new T.PlaneGeometry(0.9, 1.3), 0x2d3a48, cx + wx, H1 + 1.3, Z.face + 0.08);
        plain.box(0.9, 0.06, 0.04, 0xf4f2ec, cx + wx, H1 + 1.27, Z.face + 0.1);
        plain.box(1.25, 0.1, 0.2, 0xe9e5dc, cx + wx, H1 + 0.45, Z.face + 0.1);
        lit.push([cx + wx, H1 + 1.3, Z.face + 0.1, 0.9, 1.3, r()]);
      }
      // downstairs: a bay window and the front door with a fanlight
      const bx = cx - 1.0;
      plain.box(2.4, 2.2, 0.9, 0xf4f2ec, bx, 0, Z.face + 0.45);
      plain.box(2.6, 0.18, 1.05, 0x4d5560, bx, 2.2, Z.face + 0.5);
      glass.add(new T.PlaneGeometry(1.9, 1.3), 0x2d3a48, bx, 1.35, Z.face + 0.91);
      for (const mx of [-0.33, 0.33]) plain.box(0.06, 1.3, 0.04, 0xf4f2ec, bx + mx, 0.7, Z.face + 0.93);
      lit.push([bx, 1.35, Z.face + 0.93, 1.9, 1.3, r()]);
      const dx = cx + 1.6, dc = DOORS[door++ % DOORS.length];
      plain.box(1.2, 2.55, 0.06, 0xf4f2ec, dx, 0, Z.face + 0.02);
      plain.box(0.95, 2.05, 0.08, dc, dx, 0.05, Z.face + 0.04);
      plain.add(new T.CircleGeometry(0.06, 8), 0xd9b44a, dx + 0.3, 1.05, Z.face + 0.09);
      glass.add(new T.PlaneGeometry(0.9, 0.32), 0x2d3a48, dx, 2.32, Z.face + 0.07);
      lit.push([dx, 2.32, Z.face + 0.08, 0.9, 0.32, r()]);
    }

    // behind the houses: trees, a church spire, and the downs on the skyline
    for (let i = 0; i < 26; i++) {
      const x = -80 + i * 6.5 + r() * 3, z = -55 - r() * 12, s = 1.8 + r() * 1.3;
      plain.add(new T.SphereGeometry(s, 9, 7), r() < 0.5 ? 0x3d5d34 : 0x4b6b3a, x, s + 4, z);
      plain.add(new T.CylinderGeometry(0.25, 0.35, 4, 6), 0x4a3a2c, x, 2, z);
    }
    // the parish church: a stone tower and a tall spire, like the one the town is known for
    const CH = [40, -125];
    plain.box(3, 9.6, 3, 0xc9bda8, CH[0], 0, CH[1]);
    plain.box(3.4, 0.4, 3.4, 0xb9ad98, CH[0], 9.6, CH[1]);
    for (const k of [-1, 1]) plain.add(new T.PlaneGeometry(0.55, 1.4), 0x2b2b30, CH[0] + k * 0.7, 7.6, CH[1] + 1.52);
    plain.add(new T.ConeGeometry(1.55, 13.5, 8), 0x8a8e94, CH[0], 16.75, CH[1], Math.PI / 8);
    const mats = {
      plain: outMat(null), brick: outMat(t.brick), tarmac: outMat(t.tarmac), slabs: outMat(t.slabs), grass: outMat(t.grass),
      glass: outMat(null), roofs: outMat(null), snowy: outMat(null, { transparent: true, opacity: 0, depthWrite: false }),
    };
    parts.tarmac = mats.tarmac; parts.slabs = mats.slabs; parts.grass = mats.grass; parts.plainMat = mats.plain; parts.brickMat = mats.brick; parts.snowy = mats.snowy;
    root.add(plain.mesh(mats.plain), brick.mesh(mats.brick), tarmac.mesh(mats.tarmac), slabs.mesh(mats.slabs), grass.mesh(mats.grass), glass.mesh(mats.glass), roofs.mesh(mats.roofs), snowy.mesh(mats.snowy));

    // lit windows at night: each one has its own bedtime, so the street goes dark bit by bit
    const litMat = glowMat(0xffc878, 'windows');
    parts.lit = lit.map(([x, y, z, w, h, seed]) => {
      const m = new T.Mesh(new T.PlaneGeometry(w * 0.96, h * 0.96), litMat);
      m.position.set(x, y, z + 0.02); root.add(m);
      return { m, wake: 5.5 + seed * 2.5, off: 21.5 + (seed * 7.3 % 1) * 4, never: seed < 0.18 };
    });

    // street trees on the far pavement, crowns sway in the wind
    parts.trees = [];
    const trunkGeo = paintGeo(new T.CylinderGeometry(0.16, 0.24, 4.2, 7), 0x5b4636), geo = paintGeo(new T.SphereGeometry(1, 10, 8), 0x4a6e3a);
    for (let x = -42; x < 44; x += 13) {
      const tx = x + r() * 3, tz = -29.2;
      const tree = new T.Group(); tree.position.set(tx, 0, tz);
      tree.add(U.mesh(trunkGeo, mats.plain, 0, 2.1, 0));
      const crown = new T.Group(); crown.position.y = 4;
      for (const [cx2, cy, cz, s] of [[0, 1.4, 0, 1.8], [-0.9, 0.8, 0.3, 1.2], [0.9, 1, -0.2, 1.3], [0.2, 2.4, 0.1, 1.2]]) {
        const ball = new T.Mesh(geo, mats.plain); ball.position.set(cx2, cy, cz); ball.scale.setScalar(s); crown.add(ball);
      }
      tree.add(crown); root.add(tree);
      parts.trees.push({ crown, phase: r() * TAU });
    }

    parts.root = root;
    return root;
  }
  function paintGeo(geo, color) {
    const c = new T.Color(color), N = geo.attributes.normal, n = N.count, col = new Float32Array(n * 3), v = new T.Vector3();
    for (let i = 0; i < n; i++) {
      v.set(N.getX(i), N.getY(i), N.getZ(i));
      const s = 0.58 + 0.42 * Math.max(0, v.dot(LIGHT));
      col[i * 3] = c.r * s; col[i * 3 + 1] = c.g * s; col[i * 3 + 2] = c.b * s;
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    return geo;
  }

  /* ---------- the sky: a big painted backdrop with a gradient, clouds, the sun's glow, the moon and stars ---------- */
  const SKY_V = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const SKY_F = `precision highp float;
    varying vec3 vW;
    uniform vec3 uZen, uHor, uCloudLit, uCloudDark, uSunCol, uFogCol;
    uniform vec3 uSunDir, uMoonDir, uEye;
    uniform float uCloud, uRain, uTime, uWind, uStars, uMoon, uPhase, uGlow, uFog, uFlash, uHz;
    float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
    float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++){ v += a*noise(p); p = p*2.03 + 17.1; a *= .5; } return v; }
    void main(){
      vec3 d = normalize(vW - uEye);
      float h = clamp((d.y - uHz)*7. + .1, 0., 1.);
      vec3 col = mix(uHor, uZen, pow(h, .7));
      float sd = max(dot(d, uSunDir), 0.);
      col += uSunCol * (pow(sd, 24.)*.35 + pow(sd, 300.)*.5) * uGlow;
      col += uSunCol * smoothstep(.99984, .9999, sd) * uGlow * 2.;
      // stars and the moon on clear nights
      vec2 sp = d.xy / max(.2, -d.z) * 420.;
      float st = step(.993, hash(floor(sp))) * (.6 + .4*sin(uTime*2. + hash(floor(sp)+3.)*30.));
      col += vec3(st) * uStars * h;
      float md = dot(d, uMoonDir);
      float disc = smoothstep(.99968, .99976, md);
      vec3 side = normalize(cross(uMoonDir, vec3(0.,1.,0.)));
      float lit = smoothstep(-.02, .02, dot(normalize(d - uMoonDir*md), side) * (uPhase < .5 ? -1. : 1.) + cos(uPhase*6.2832)*.022);
      col = mix(col, vec3(.95,.94,.86), disc * mix(.12, 1., lit) * uMoon);
      col += vec3(.5,.55,.7) * pow(max(md,0.), 900.) * .3 * uMoon;
      // clouds drifting with the wind
      vec2 cp = vec2(vW.x/55. + uTime*.004*(.3+uWind*2.), vW.y/16.);
      float n = fbm(cp*vec2(1.,2.2));
      float cover = smoothstep(1.02 - uCloud*.95, 1.18 - uCloud*.8, n + .25*uCloud);
      float shade = fbm(cp*vec2(1.,2.2) + vec2(.18,.35));
      vec3 cc = mix(uCloudLit, uCloudDark, clamp(shade*1.3 - .1 + uRain*.4, 0., 1.));
      col = mix(col, cc, cover * clamp(.35 + h*2., 0., 1.));
      col = mix(col, uFogCol, uFog);
      col += vec3(.75,.8,1.) * uFlash;
      gl_FragColor = vec4(col, 1.);
      #include <colorspace_fragment>
    }`;
  function buildSky() {
    const mat = new T.ShaderMaterial({
      vertexShader: SKY_V, fragmentShader: SKY_F, depthWrite: false, fog: false,
      uniforms: {
        uZen: { value: new T.Color() }, uHor: { value: new T.Color() }, uCloudLit: { value: new T.Color() }, uCloudDark: { value: new T.Color() },
        uSunCol: { value: new T.Color() }, uFogCol: { value: new T.Color() }, uSunDir: { value: new T.Vector3(0, -1, 0) }, uMoonDir: { value: new T.Vector3(0, -1, 0) },
        uEye: { value: new T.Vector3(CX, 2, 0) }, uCloud: { value: 0.5 }, uRain: { value: 0 }, uTime: { value: 0 }, uWind: { value: 0.3 }, uStars: { value: 0 },
        uMoon: { value: 0 }, uPhase: { value: 0.5 }, uGlow: { value: 0 }, uFog: { value: 0 }, uFlash: { value: 0 }, uHz: { value: 0 },
      },
    });
    const sky = new T.Mesh(new T.PlaneGeometry(420, 200), mat);
    sky.position.set(CX, 40, -105); sky.renderOrder = -1;
    parts.sky = mat;
    return sky;
  }

  /* ---------- rain and snow, falling in the street (only seen through the window) ---------- */
  const RAIN_N = 900, SNOW_N = 520, BOX = { x0: CX - 8, x1: CX + 13, y: 7.5, z0: -8, z1: -17.5 };
  function buildFall(scene) {
    const t = textures(), r = U.rng(44);
    const seed = new Float32Array(RAIN_N * 3);
    for (let i = 0; i < RAIN_N; i++) { seed[i * 3] = r(); seed[i * 3 + 1] = r(); seed[i * 3 + 2] = r(); }
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(new Float32Array(RAIN_N * 6), 3));
    const rain = new T.LineSegments(rg, new T.LineBasicMaterial({ color: 0xc8d4e2, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    rain.frustumCulled = false; scene.add(rain);
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(new Float32Array(SNOW_N * 3), 3));
    const snow = new T.Points(sg, new T.PointsMaterial({ map: t.flake, size: 0.34, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    snow.frustumCulled = false; scene.add(snow);
    parts.rain = { o: rain, seed }; parts.snow = { o: snow };
  }
  function stepFall(time, look, base) {
    const { o: rain, seed } = parts.rain, snow = parts.snow.o;
    const W = BOX.x1 - BOX.x0, D = BOX.z0 - BOX.z1, slant = (look.wind - 0.15) * 0.6;
    const nR = look.rain > 0.01 ? Math.floor(RAIN_N * clamp(0.15 + look.rain, 0, 1)) : 0;
    rain.visible = nR > 0;
    if (nR) {
      const p = rain.geometry.attributes.position.array, len = 0.28 + 0.25 * look.rain;
      for (let i = 0; i < nR; i++) {
        const y = ((seed[i * 3 + 1] * BOX.y - time * (9 + seed[i * 3 + 2] * 3)) % BOX.y + BOX.y) % BOX.y;
        const x = BOX.x0 + ((seed[i * 3] * W + y * slant * 0.3) % W + W) % W, z = BOX.z0 - seed[i * 3 + 2] * D;
        p[i * 6] = x; p[i * 6 + 1] = base + y; p[i * 6 + 2] = z; p[i * 6 + 3] = x - slant * len; p[i * 6 + 4] = base + y + len; p[i * 6 + 5] = z;
      }
      rain.geometry.setDrawRange(0, nR * 2);
      rain.geometry.attributes.position.needsUpdate = true;
      rain.material.opacity = 0.22 + 0.3 * look.rain;
    }
    const nS = look.snow > 0.01 ? Math.floor(SNOW_N * clamp(0.2 + look.snow, 0, 1)) : 0;
    snow.visible = nS > 0;
    if (nS) {
      const p = snow.geometry.attributes.position.array;
      for (let i = 0; i < nS; i++) {
        const a = seed[i * 3], b = seed[i * 3 + 1], c = seed[i * 3 + 2];
        const y = ((b * BOX.y - time * (0.7 + c * 0.5)) % BOX.y + BOX.y) % BOX.y;
        p[i * 3] = BOX.x0 + ((a * W + Math.sin(time * 0.8 + c * 20) * 0.4 + time * slant * 0.8) % W + W) % W;
        p[i * 3 + 1] = base + y; p[i * 3 + 2] = BOX.z0 - c * D;
      }
      snow.geometry.setDrawRange(0, nS);
      snow.geometry.attributes.position.needsUpdate = true;
      snow.material.opacity = 0.9;
    }
  }

  /* ---------- the window itself: reveal, white uPVC frames, glass, sill, curtains ---------- */
  function buildWindow(scene) {
    const t = textures();
    const plaster = U.mat(0xefe8dc, { roughness: 1 }), pvc = U.mat(0xf6f5f0, { roughness: 0.45 });
    const g = new T.Group(); g.name = 'dlcWindow';
    // the reveal: the thickness of the wall round the opening
    const rv = (w, h, d, x, y, z) => { const m = U.box(w, h, d, plaster, x, y, z); m.receiveShadow = true; g.add(m); };
    rv(0.05, WH, DEPTH, X0 - 0.025, (Y0 + Y1) / 2, WALL_Z - DEPTH / 2);
    rv(0.05, WH, DEPTH, X1 + 0.025, (Y0 + Y1) / 2, WALL_Z - DEPTH / 2);
    rv(WW + 0.1, 0.05, DEPTH, CX, Y1 + 0.025, WALL_Z - DEPTH / 2);
    rv(WW + 0.1, 0.05, DEPTH, CX, Y0 - 0.025, WALL_Z - DEPTH / 2);
    // frame: outer box, two mullions, a transom with top openers
    const FZ = WALL_Z - DEPTH * 0.55, F = 0.075, TR = Y1 - 0.48;
    const bar = (w, h, x, y) => g.add(U.box(w, h, 0.08, pvc, x, y, FZ));
    bar(WW, F, CX, Y1 - F / 2); bar(WW, F, CX, Y0 + F / 2); bar(F, WH, X0 + F / 2, (Y0 + Y1) / 2); bar(F, WH, X1 - F / 2, (Y0 + Y1) / 2);
    bar(WW, 0.06, CX, TR);
    for (const k of [1, 2]) bar(0.07, WH, X0 + WW * k / 3, (Y0 + Y1) / 2);
    for (const k of [0, 2]) {   // the two side casements open, so they have their own sash and a handle
      const x = X0 + WW * (k + 0.5) / 3, w = WW / 3 - 0.07;
      g.add(U.box(w, 0.04, 0.1, pvc, x, TR - 0.05, FZ + 0.01), U.box(w, 0.04, 0.1, pvc, x, Y0 + F + 0.02, FZ + 0.01));
      g.add(U.box(0.025, 0.12, 0.04, U.mat(0xb9bcc0, { roughness: 0.4, metalness: 0.4 }), x + (k ? -1 : 1) * (w / 2 - 0.05), (Y0 + TR) / 2, FZ + 0.06));
    }
    for (const k of [0, 1, 2]) g.add(U.box(WW / 3 - 0.08, 0.035, 0.1, pvc, X0 + WW * (k + 0.5) / 3, TR + 0.05, FZ + 0.01));
    // glass, with raindrops that fade in with the rain and slowly run down
    const glass = new T.Mesh(new T.PlaneGeometry(WW - 0.1, WH - 0.1), new T.MeshBasicMaterial({ color: 0xd8ecff, transparent: true, opacity: 0.05, depthWrite: false, toneMapped: false }));
    glass.position.set(CX, (Y0 + Y1) / 2, FZ - 0.01); g.add(glass);
    const dropMat = new T.MeshBasicMaterial({ map: t.drops, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    t.drops.repeat.set(WW / 0.9, WH / 0.9);
    const drops = new T.Mesh(new T.PlaneGeometry(WW - 0.1, WH - 0.1), dropMat);
    drops.position.set(CX, (Y0 + Y1) / 2, FZ + 0.045); g.add(drops);
    parts.drops = dropMat;
    // inside sill: same height as the old one (window-sill decor sits at y 1.41)
    const sill = U.box(WW + 0.5, 0.06, 0.26, U.mat(0xf2efe8), CX, 1.38, WALL_Z + 0.1);
    sill.castShadow = true; sill.receiveShadow = true; g.add(sill);
    // curtain rail and tied-back curtains, reusing the old curtain fabric when it is there
    let cloth = null;
    if (G.win) G.win.traverse((o) => { if (!cloth && o.isMesh && o.material && o.material.map && o.geometry.type === 'CylinderGeometry') cloth = o.material; });
    cloth = cloth || U.mat(0xe9e1cf, { roughness: 1 });
    const railY = Y1 + 0.16;
    g.add(U.rot(U.cyl(0.03, 0.03, WW + 0.9, U.mat(0x7a5a32), CX, railY, WALL_Z + 0.15), 0, 0, Math.PI / 2));
    for (const s of [-1, 1]) g.add(U.ball(0.05, U.mat(0x7a5a32), CX + s * (WW / 2 + 0.47), railY, WALL_Z + 0.15));
    for (const s of [-1, 1]) {
      const x = s < 0 ? X0 - 0.06 : X1 + 0.06;
      const c = U.cyl(0.12, 0.2, railY - 1.05, cloth, x, (railY + 1.05) / 2, WALL_Z + 0.14, 16); c.scale.z = 0.45; c.castShadow = true; g.add(c);
      const tie = U.torus(0.2, 0.025, U.mat(0xc9a35a), x, 1.75, WALL_Z + 0.14); tie.rotation.x = Math.PI / 2; tie.scale.set(1, 0.45, 1); g.add(tie);
    }
    scene.add(g);
  }

  /* Cut the opening into the back wall: the same wallpaper, now with a hole and a bit taller (so nothing outside peeks over it). */
  function cutWall() {
    const back = G.backWall;
    if (!back) return;
    const s = new T.Shape();
    s.moveTo(-6, 0); s.lineTo(6, 0); s.lineTo(6, 9); s.lineTo(-6, 9); s.closePath();
    const hole = new T.Path(); hole.moveTo(X0, Y0); hole.lineTo(X0, Y1); hole.lineTo(X1, Y1); hole.lineTo(X1, Y0); hole.closePath();
    s.holes.push(hole);
    const geo = new T.ShapeGeometry(s), P = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < P.count; i++) uv.setXY(i, (P.getX(i) + 6) / 12, P.getY(i) / 4.2);
    back.geometry.dispose(); back.geometry = geo; back.position.set(0, 0, WALL_Z);
  }

  /* ---------- putting it in the lounge ---------- */
  let built = false;
  function fit() {
    if (built || !G.scene) return;
    built = true;
    const scene = G.scene;
    if (G.win) G.win.visible = false;
    cutWall();
    if (G.busPic) { G.busPic[0].position.set(-2.6, 2.62, -2.57); G.busPic[1].position.set(-2.6, 2.62, -2.54); }   // the bus picture moves above the shelf
    if (G.rad) G.rad.position.x = CX;
    buildWindow(scene);
    scene.add(buildStreet());
    scene.add(buildSky());
    buildFall(scene);
    scene.fog = new T.Fog(0xb0b6bb, 30, 200);
    G.camera.far = 240; G.camera.updateProjectionMatrix();
  }

  /* The look eases towards the real conditions, so a change in the weather fades in instead of jumping. */
  const look = { day: 1, dusk: 0, cloud: 0.6, rain: 0, snow: 0, wind: 0.3, fog: 0, dark: 0, flash: 0, wet: 0, storm: 0 };
  let nextBolt = 8, lastSample = -1, want = null;
  const C = (h) => new T.Color(h);
  const COL = {
    zenDay: C(0x5f9bd4), horDay: C(0xc4dcec), zenGrey: C(0x8f979e), horGrey: C(0xc4c8ca), zenRain: C(0x6c747c), horRain: C(0x9aa1a6),
    zenNight: C(0x070b1a), horNight: C(0x1a1f33), horTown: C(0x3d3135), zenDusk: C(0x3e4c7c), horDusk: C(0xf0a46e),
    fogDay: C(0xbcc1c4), fogNight: C(0x2a2a30),
    cloudDay: C(0xf4f4f2), cloudDayDark: C(0x9aa0a6), cloudNight: C(0x2c2a33), cloudNightDark: C(0x16151b), cloudDusk: C(0xf6b98e),
    sunDay: C(0xfff3d6), sunDusk: C(0xff9a50),
  };
  const tmpA = new T.Color(), tmpB = new T.Color(), tint = new T.Color();
  function lerpC(out, a, b, k) { return out.copy(a).lerp(b, clamp(k, 0, 1)); }
  /* Where the sun or moon shows on the backdrop. The window faces south. The sky is squeezed a lot, so that whenever the moon
     (or a low sun) is up in the southern half of the sky it shows just above the roofs, where the window can see it. */
  function skyDir(out, body, hz, squeeze) {
    const r = (15 + (((body.az - 180) % 360 + 540) % 360 - 180) * 0.13) * RAD;
    const e = squeeze ? Math.atan(hz) + (body.el < 0 ? body.el * 0.5 : 1.8 + Math.min(body.el, 60) / 60 * 2) * RAD : body.el * RAD;
    return out.set(Math.sin(r) * Math.cos(e), Math.sin(e), -Math.cos(r) * Math.cos(e)).normalize();
  }

  function sample() {
    const n = now();
    want = n;
    const { sun, moon, wx } = n;
    W.state = { place: PLACE, clock: londonClock(n.date), sunEl: sun.el, moonEl: moon.el, wx };
  }

  const fwd = new T.Vector3(), corner = new T.Vector3();
  function update(dt, time) {
    if (!built) return;
    if (lastSample < 0 || time - lastSample > 5 || W.dirty) { sample(); lastSample = time; W.dirty = false; }
    if (Date.now() - live.tried > 15 * 60e3 && !document.hidden) refresh();
    const { sun, moon, wx } = want;
    const k = W.force ? 1 : 1 - Math.exp(-dt * 0.6);
    const ease = (key, v) => { look[key] += (v - look[key]) * k; };
    ease('day', smooth(-7, 7, sun.el));
    ease('dusk', clamp(1 - Math.abs(sun.el - 1) / 8, 0, 1));
    ease('cloud', wx.cloud); ease('wind', wx.wind);
    ease('rain', wx.frozen ? 0 : wx.precip); ease('snow', wx.frozen ? wx.precip : 0);
    ease('fog', wx.fog ? 1 : 0); ease('storm', wx.storm ? 1 : 0);
    ease('wet', wx.precip > 0 && !wx.frozen ? 1 : 0);
    const dark = 1 - look.day;

    // lightning in a storm
    if (look.storm > 0.5) { nextBolt -= dt; if (nextBolt < 0) { look.flash = 1; nextBolt = 5 + Math.random() * 10; } }
    look.flash = Math.max(0, look.flash - dt * 3.5);
    const flash = look.flash > 0.6 || (look.flash > 0.2 && look.flash < 0.35) ? look.flash : 0;

    // the street's height: the roofline sits about halfway up the part of the window that the screen shows
    const cam = G.camera, eyeY = cam.position.y, span = cam.position.z - (WALL_Z - DEPTH * 0.55);
    const sb = (Y0 + 0.08 - eyeY) / span;
    const st = Math.max(sb + 0.02, (Math.min(Y1 - 0.08, hudLine(time)) - eyeY) / span);
    const roofSlope = sb + 0.58 * (st - sb);
    parts.root.position.y = eyeY + roofSlope * (cam.position.z - (OUT_Z + S * Z.face)) - S * RIDGE;

    // sky colours
    const grey = clamp(look.cloud * 1.1 - 0.1, 0, 1), wetSky = clamp(look.rain + look.snow * 0.6, 0, 1);
    const P = parts.sky.uniforms;
    lerpC(tmpA, COL.zenDay, COL.zenGrey, grey).lerp(COL.zenRain, wetSky * 0.8);
    lerpC(tmpB, COL.horDay, COL.horGrey, grey).lerp(COL.horRain, wetSky * 0.8);
    P.uZen.value.copy(COL.zenNight).lerp(tmpA, look.day).lerp(COL.zenDusk, look.dusk * (1 - grey * 0.8) * 0.6);
    P.uHor.value.copy(COL.horNight).lerp(COL.horTown, grey * 0.8).lerp(tmpB, look.day).lerp(COL.horDusk, look.dusk * (1 - grey * 0.75) * 0.8);
    lerpC(P.uCloudLit.value, COL.cloudNight, COL.cloudDay, look.day).lerp(COL.cloudDusk, look.dusk * 0.5 * (1 - grey));
    P.uCloudLit.value.lerp(COL.horGrey, wetSky * 0.5 * look.day);
    lerpC(P.uCloudDark.value, COL.cloudNightDark, COL.cloudDayDark, look.day).lerp(COL.zenRain, wetSky * 0.6 * look.day);
    if (dark > 0.5) P.uCloudLit.value.lerp(COL.horTown, 0.35 * grey);   // the town's orange glow on low cloud
    lerpC(P.uSunCol.value, COL.sunDusk, COL.sunDay, smooth(0, 12, sun.el));
    lerpC(P.uFogCol.value, COL.fogNight, COL.fogDay, look.day);
    skyDir(P.uSunDir.value, sun, roofSlope, false); skyDir(P.uMoonDir.value, moon, roofSlope, true); P.uHz.value = roofSlope; P.uEye.value.copy(G.camera.position);
    P.uGlow.value = smooth(-6, 0, sun.el) * (1 - grey * 0.85);
    P.uCloud.value = look.cloud; P.uRain.value = wetSky; P.uTime.value = time; P.uWind.value = look.wind;
    P.uStars.value = smooth(-8, -14, sun.el) * (1 - smooth(0.3, 0.7, look.cloud)) * (1 - look.fog);
    P.uMoon.value = smooth(-1, 3, moon.el) * (1 - smooth(0.55, 0.85, look.cloud)) * (1 - look.fog) * (0.25 + 0.75 * dark);
    P.uPhase.value = moon.phase; P.uFog.value = look.fog * 0.8; P.uFlash.value = flash * 0.6;

    // daylight on the street
    const bright = (0.78 + 0.22 * (1 - grey)) * (1 - 0.18 * wetSky);
    tint.setRGB(0.15, 0.17, 0.27).lerp(tmpA.setRGB(bright, bright, bright), look.day);
    tint.lerp(tmpB.setRGB(1.0, 0.72, 0.52), look.dusk * (1 - grey * 0.7) * 0.45 * look.day);
    if (dark > 0.5) tint.lerp(tmpB.setRGB(0.32, 0.24, 0.2), 0.4 * (dark - 0.5));   // sodium glow
    if (flash) tint.lerp(tmpB.setRGB(1, 1, 1.1), flash * 0.7);
    tint.convertSRGBToLinear();
    for (const m of tinted) m.color.copy(tint);
    // wet roads go darker, snow whitens the ground a bit
    parts.tarmac.color.multiplyScalar(1 - 0.35 * look.wet);
    parts.slabs.color.multiplyScalar(1 - 0.25 * look.wet);
    if (look.snow > 0.05) { const s = look.snow * 0.5; parts.grass.color.lerp(tmpB.copy(tint).multiplyScalar(2.5), s); parts.tarmac.color.lerp(tmpB.copy(tint).multiplyScalar(1.6), s * 0.5); }

    parts.snowy.opacity = smooth(0.05, 0.4, look.snow) * 0.9;
    // street lights, windows and headlights in the dark (and on very gloomy days)
    const gloom = clamp(dark + (look.cloud > 0.8 ? 0.15 : 0) + look.fog * 0.2 + wetSky * 0.1, 0, 1);
    const lampsOn = smooth(0.45, 0.6, gloom);
    const hm = W.state.clock.split(':'), hour = (+hm[0] || 0) + (+hm[1] || 0) / 60, windowsOn = smooth(0.3, 0.6, gloom);
    for (const gl of glows) {
      const base = gl.kind === 'lamp' ? lampsOn : gl.kind === 'headlights' ? smooth(0.35, 0.55, gloom) : smooth(0.3, 0.6, gloom);
      gl.m.opacity = base * (gl.k || 1) * (1 - 0.6 * look.fog);
    }
    for (const w of parts.lit) {
      const asleep = w.off < 24 ? hour >= w.off || hour < w.wake : hour >= w.off - 24 && hour < w.wake;
      w.m.visible = !w.never && windowsOn > 0.01 && !asleep;
    }

    // fog: start just behind the lounge's back wall so the room stays clear; thicker in rain and real fog
    cam.getWorldDirection(fwd);
    let near = 0;
    for (const x of [-4.2, 4.2]) for (const y of [0, 4.2]) { corner.set(x, y, WALL_Z).sub(cam.position); near = Math.max(near, corner.dot(fwd)); }
    const reach = mix(mix(230, 120, grey), 70, wetSky) * (1 - 0.82 * look.fog);
    scene().fog.near = near + 0.5; scene().fog.far = near + 0.5 + reach;
    scene().fog.color.copy(P.uHor.value).lerp(P.uFogCol.value, look.fog);

    // trees sway, rain and snow fall, drops on the glass
    for (const tr of parts.trees) { tr.crown.rotation.z = Math.sin(time * (0.8 + look.wind) + tr.phase) * 0.03 * (0.3 + look.wind * 1.5); }
    stepFall(time, look, parts.root.position.y + 0.4);
    parts.drops.opacity = 0.85 * smooth(0, 0.6, look.wet) * (0.5 + 0.5 * look.rain);
    textures().drops.offset.y += dt * 0.004 * (0.4 + look.rain);
  }
  const scene = () => G.scene;
  /* How high up the window the top bar of meters reaches (lounge units), checked twice a second. */
  let hudAt = -1, hudY = 9;
  function hudLine(time) {
    if (time - hudAt < 0.5 && hudAt >= 0) return hudY;
    hudAt = time; hudY = 9;
    const el = document.querySelector('.gz-meters');
    if (!el || !innerHeight) return hudY;
    const b = el.getBoundingClientRect().bottom;
    if (!(b > 0)) return hudY;
    ray.setFromCamera(ndc.set(0, 1 - 2 * b / innerHeight), G.camera);
    if (ray.ray.intersectPlane(plane, hit)) hudY = hit.y;
    return hudY;
  }

  /* What Dave says when you tap the window. Finnish players get Finnish. */
  const LINES = {
    clear: ['Sun\'s out. {t}. Shorts weather, nearly.', 'Aurinko paistaa. {t}. Melkein shortsikeli.'],
    clearNight: ['Clear night. {t}. Nippy.', 'Selkeä yö. {t}. Kirpeää.'],
    partly: ['Bit of sun, bit of cloud. {t}. Can\'t complain.', 'Vähän aurinkoa, vähän pilveä. {t}. Ei voi valittaa.'],
    cloudy: ['Grey again. {t}. Proper British.', 'Taas harmaata. {t}. Aitoa brittisäätä.'],
    drizzle: ['Drizzling. {t}. Not worth a brolly.', 'Tihkuttaa. {t}. Ei sateenvarjon arvoista.'],
    rain: ['Chucking it down! {t}. I\'m staying in.', 'Kaatamalla sataa! {t}. Mä pysyn sisällä.'],
    snow: ['It\'s snowing! {t}. Kettle on.', 'Sataa lunta! {t}. Vesi kiehumaan.'],
    heavysnow: ['Proper snow out there. {t}. Nobody\'s going anywhere.', 'Kunnon lumipyry. {t}. Kukaan ei lähde mihinkään.'],
    fog: ['Pea-souper out there. {t}. Can\'t see the end of the road.', 'Sakeaa sumua. {t}. Tien päätä ei näy.'],
    storm: ['Thunder! {t}. Unplug the telly!', 'Ukkostaa! {t}. Töpseli irti telkkarista!'],
  };
  function line() {
    if (!want) sample();
    const fi = PN.lang === 'fi', s = W.state, wx = s.wx;
    let key = wx.kind;
    if (key === 'clear' && s.sunEl < -4) key = 'clearNight';
    const temp = wx.temp + (fi ? ' astetta' : '°C');
    return PLACE + ', ' + s.clock + '. ' + (LINES[key] || LINES.cloudy)[fi ? 1 : 0].replace('{t}', temp);
  }
  /* Did a tap land on the window? */
  const ray = new T.Raycaster(), ndc = new T.Vector2(), plane = new T.Plane(new T.Vector3(0, 0, 1), -WALL_Z), hit = new T.Vector3();
  function hitWindow(x, y, w, h) {
    if (!built) return false;
    ndc.set(x / w * 2 - 1, -(y / h) * 2 + 1);
    ray.setFromCamera(ndc, G.camera);
    if (!ray.ray.intersectPlane(plane, hit)) return false;
    return hit.x > X0 && hit.x < X1 && hit.y > Y0 && hit.y < Y1;
  }

  /* Hook into the lounge: build the window with the room, and move the outside world with Dave's own update. */
  const build = G.build, upd = G.update;
  G.build = function () { const v = build.apply(this, arguments); fit(); return v; };
  G.update = function (dt, time) { upd.apply(this, arguments); try { update(dt, time); } catch (e) { if (!W.err) { W.err = e; console.warn('dlc-window', e); } } };

  const W = PN.DaveWindow = { now, line, hit: hitWindow, refresh, madeUp, fromService, sunMoon, live, force: null, dirty: false, state: null,
    set(f) { W.force = f; W.dirty = true; } };
})(window.PN = window.PN || {});
