/* Pikku Norppa: British DLC, mini game (29 Nov 2026): Tower of Toast.
   Ice Cream Stack for Dave, with slices of toast instead of scoops. A slice slides across, tap to drop it; whatever hangs over the
   edge snaps off, so the tower narrows; miss altogether and it is over. The rules and numbers are Ice Cream Stack's exactly (the
   same sizes, speeds, tolerance, width won back after three spot-on drops, the camera and the online race picture). Only the look
   changes: the slices are plain, buttered, cheesy, yeast-spread or burnt, they stack on a plate on a kitchen table (no rider: the owner wanted just the toast), and
   at the end a tin of beans is poured over the top: a heap of beans on a glossy layer a bit wider than the toast edges (not the
   corners) that drips unevenly down the sides of the tower from the top and floods the plate. Plugs into games.js as Games.ext.stack while the DLC is on. */
(function (PN) {
  'use strict';
  if (!PN.Theme || !PN.Theme.geezer || !PN.Games || !PN.Games.ext || !PN.DaveActor) return;
  const T = window.THREE, U = PN.U, W = PN.World, A = PN.Audio, tr = PN.L, G = PN.Games, K = G.kit;
  const PI = Math.PI;
  const rs = (k) => (Math.random() - 0.5) * 2 * k, rnd = Math.random;

  /* the game's card: same price and pay as Ice Cream Stack, Dave's name for it */
  if (PN.GAMES.stack) Object.assign(PN.GAMES.stack, { title: 'Tower of Toast', text: 'Tap to drop each slice of toast neatly. Overhanging bits snap off.', unit: 'slices stacked' });
  if (G.TUTORIALS) G.TUTORIALS.stack = {
    now: { do: 'tap', demo: 'tap', at: 'bottom', lines: ['Tap now to drop the toast!', 'It is right over the pile, so it lands spot on.'] },
    cut: { at: 'bottom', lines: ['Anything hanging over the edge snaps off, so the tower gets narrower.', 'Line the slices up to keep your width.'] },
    perfect: { at: 'bottom', lines: ['Spot on! Nothing snaps off.', 'Three spot-on slices in a row even win some width back.'] },
  };

  /* ---- Ice Cream Stack's numbers, unchanged ---- */
  const S0 = 2, BH = 0.42, R = 3, TOL = 0.09, GROW = 0.12, HOP = 0.28, KEEP = 46;
  const speedAt = (n) => Math.min(6, 2.6 + 0.085 * n);
  const PLATE_TOP = -BH, TABLE_TOP = PLATE_TOP - 0.16, FLOOR = TABLE_TOP - 13.6;   // a real table is 75 cm, and a slice of toast is about 11 cm (2 units)

  let view = null, player = null, clock = 0;
  let toastGeo = null, mats = null, batchMat = null, baseSlice = null, crumbs = null, history = [];
  let blocks = [], cuts = [], cur = null, top = null, layers = [];
  let score = 0, misses = 0, streak = 0, turn = 0, mode = 'idle', wait = 0, camY = 0, hopT = 1, revealT = 0;
  let tin = null, tinHome = new T.Vector3(), stream = null, beans = null;
  const at = new T.Vector3(), from = new T.Vector3(), to = new T.Vector3();
  const towerBounds = new T.Box3(), revealCentre = new T.Vector3(), revealSize = new T.Vector3();

  /* ---- textures ---- */
  const KINDS = ['plain', 'butter', 'cheese', 'marmite', 'burnt'];
  const ORDER = [0, 1, 2, 0, 3, 1, 4, 2, 1, 3, 0, 2, 4, 1, 3];   // a mix that never repeats the same topping twice running
  const kindOf = (n) => ORDER[n % ORDER.length];
  function toastTop(kind) {
    return U.tex(256, 256, (c, w, h) => {
      const r = U.rng(31 + kind * 7), burnt = kind === 4;
      c.fillStyle = burnt ? '#2a1a10' : '#9a5a24'; c.fillRect(0, 0, w, h);                // the crust
      const g = c.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.62);
      if (burnt) { g.addColorStop(0, '#4a2c16'); g.addColorStop(0.7, '#36200f'); g.addColorStop(1, '#22140a'); }
      else { g.addColorStop(0, '#f0c27a'); g.addColorStop(0.65, '#e2a656'); g.addColorStop(1, '#c47f36'); }
      c.fillStyle = g; c.fillRect(14, 14, w - 28, h - 28);
      for (let i = 0; i < 900; i++) { c.fillStyle = burnt ? 'rgba(0,0,0,' + r() * 0.5 + ')' : 'rgba(120,64,20,' + r() * 0.35 + ')'; c.fillRect(14 + r() * (w - 28), 14 + r() * (h - 28), 1 + r() * 3, 1 + r() * 2); }
      if (burnt) for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(8,4,2,.55)'; c.beginPath(); c.ellipse(30 + r() * (w - 60), 30 + r() * (h - 60), 10 + r() * 26, 6 + r() * 18, r() * PI, 0, 2 * PI); c.fill(); }
      if (kind === 1) {                                  // butter: pale melted puddles with a shine
        for (let i = 0; i < 9; i++) { const x = 40 + r() * (w - 80), y = 40 + r() * (h - 80), s = 16 + r() * 30; c.fillStyle = 'rgba(255,224,120,.75)'; c.beginPath(); c.ellipse(x, y, s, s * 0.7, r() * PI, 0, 2 * PI); c.fill(); c.fillStyle = 'rgba(255,250,220,.6)'; c.beginPath(); c.ellipse(x - s * 0.25, y - s * 0.2, s * 0.3, s * 0.15, 0.4, 0, 2 * PI); c.fill(); }
        c.fillStyle = '#ffe48a'; c.fillRect(w / 2 - 22, h / 2 - 14, 44, 28);   // a pat of butter not spread yet
        c.fillStyle = '#fff3c0'; c.fillRect(w / 2 - 22, h / 2 - 14, 44, 6);
      } else if (kind === 2) {                           // cheese: melted with browned bubbles
        c.fillStyle = '#f2b532'; c.beginPath();
        for (let a = 0; a <= 2 * PI + 0.01; a += 0.2) { const rr = 92 + 10 * Math.sin(a * 5 + 1) + 6 * Math.cos(a * 3); c.lineTo(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr); }
        c.fill();
        for (let i = 0; i < 40; i++) { const x = w / 2 + rs(80), y = h / 2 + rs(80), s = 3 + r() * 9; c.fillStyle = 'rgba(176,96,24,' + (0.4 + r() * 0.4) + ')'; c.beginPath(); c.arc(x, y, s, 0, 2 * PI); c.fill(); }
        for (let i = 0; i < 30; i++) { c.fillStyle = 'rgba(255,230,140,.7)'; c.fillRect(w / 2 + rs(85), h / 2 + rs(85), 4, 2); }
      } else if (kind === 3) {                           // the yeasty spread: thin, dark, streaky
        c.globalAlpha = 0.85;
        for (let i = 0; i < 9; i++) { c.strokeStyle = i % 3 ? '#2b1608' : '#3e220e'; c.lineWidth = 18 + r() * 14; c.lineCap = 'round'; c.beginPath(); const y = 34 + i * 22 + rs(6); c.moveTo(30 + r() * 20, y); c.bezierCurveTo(90, y + rs(16), 160, y + rs(16), w - 30 - r() * 20, y + rs(8)); c.stroke(); }
        c.globalAlpha = 1; c.fillStyle = 'rgba(255,240,220,.18)'; for (let i = 0; i < 20; i++) c.fillRect(40 + r() * (w - 80), 40 + r() * (h - 80), 10, 2);
      }
    });
  }
  const crustTex = (burnt) => U.tex(64, 16, (c, w, h) => { c.fillStyle = burnt ? '#24160c' : '#8a4e1c'; c.fillRect(0, 0, w, h); const r = U.rng(5); for (let i = 0; i < 120; i++) { c.fillStyle = burnt ? 'rgba(0,0,0,.4)' : 'rgba(60,30,8,.35)'; c.fillRect(r() * w, r() * h, 2, 1); } c.fillStyle = burnt ? '#3a2412' : '#e3b070'; c.fillRect(0, h * 0.45, w, h * 0.12); });

  function slice(w, d, n) {
    const g = new T.Group(), m = new T.Mesh(toastGeo, mats[kindOf(n)]);
    m.castShadow = true; m.receiveShadow = true; g.add(m);
    g.scale.set(w, 1, d);
    view.scene.add(g);
    return g;
  }

  /* ---- the kitchen ---- */
  function wallTex(kind) {
    return U.tex(1024, 768, (c, w, h) => {
      const r = U.rng(kind * 13 + 3), px = w / 3.2, line = h - 0.92 * px;          // 3.2 m of wall across, so px is a metre
      // the 70s wallpaper up top
      c.fillStyle = '#d9c79a'; c.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 48) for (let y = 0; y < h; y += 48) { c.fillStyle = (x / 48 + y / 48) % 2 ? '#b98c4a' : '#c9a564'; c.beginPath(); c.arc(x + 24, y + 24, 14, 0, 2 * PI); c.fill(); c.fillStyle = '#e8dcb8'; c.beginPath(); c.arc(x + 24, y + 24, 6, 0, 2 * PI); c.fill(); }
      const tiles = (x0, x1, y0, y1) => { c.fillStyle = '#f2efe4'; c.fillRect(x0, y0, x1 - x0, y1 - y0); c.strokeStyle = '#cfc8b6'; c.lineWidth = 2; for (let x = x0; x <= x1; x += 26) { c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke(); } for (let y = y0; y <= y1; y += 26) { c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); } };
      const doors = (x0, x1, y0, y1, col) => { const n = Math.max(1, Math.round((x1 - x0) / (0.5 * px))), dw = (x1 - x0) / n; for (let i = 0; i < n; i++) { c.fillStyle = col; c.fillRect(x0 + i * dw + 3, y0, dw - 6, y1 - y0); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 3; c.strokeRect(x0 + i * dw + 14, y0 + 12, dw - 28, y1 - y0 - 24); c.fillStyle = '#c9b26a'; c.fillRect(x0 + i * dw + (i % 2 ? 14 : dw - 22), y0 + (y1 - y0) * 0.45, 6, 26); } };
      if (kind === 0) {                                    // the cooker wall: cupboards, worktop, kettle, toaster and the cooker
        tiles(0, w, line - 0.6 * px, line);
        doors(0, w * 0.42, line, h, '#7a8c4e'); doors(w * 0.62, w, line, h, '#7a8c4e');
        c.fillStyle = '#e6e2d8'; c.fillRect(w * 0.42, line - 0.03 * px, w * 0.2, h);   // the cooker
        c.fillStyle = '#222'; c.fillRect(w * 0.44, line + 0.18 * px, w * 0.16, 0.45 * px); c.fillStyle = '#5a3a2a'; c.fillRect(w * 0.45, line + 0.22 * px, w * 0.14, 0.37 * px);
        for (let i = 0; i < 4; i++) { c.fillStyle = '#333'; c.beginPath(); c.arc(w * 0.45 + i * w * 0.043, line + 0.08 * px, 7, 0, 2 * PI); c.fill(); }
        c.fillStyle = '#8f7a62'; c.fillRect(0, line - 0.05 * px, w, 0.05 * px);   // the worktop
        doors(0, w * 0.4, 0.35 * px, line - 0.6 * px - 0.1 * px, '#7a8c4e');
        c.fillStyle = '#d0d0d0'; c.fillRect(w * 0.1, line - 0.32 * px, 0.2 * px, 0.27 * px); c.fillStyle = '#999'; c.fillRect(w * 0.1 - 18, line - 0.25 * px, 18, 30);   // kettle
        c.fillStyle = '#b8bcc4'; c.fillRect(w * 0.27, line - 0.22 * px, 0.28 * px, 0.17 * px); c.fillStyle = '#333'; c.fillRect(w * 0.29, line - 0.22 * px, 0.08 * px, 0.03 * px); c.fillRect(w * 0.33, line - 0.22 * px, 0.08 * px, 0.03 * px);   // toaster
        c.fillStyle = '#6b4a2e'; for (let i = 0; i < 5; i++) c.fillRect(w * 0.7 + i * 30, line - 0.6 * px - 0.4 * px, 24, 0.3 * px);   // a shelf of jars
        c.fillStyle = '#5c4630'; c.fillRect(w * 0.66, line - 0.6 * px - 0.1 * px, w * 0.3, 10);
      } else if (kind === 1) {                             // the sink wall with the rainy window
        tiles(0, w, line - 0.6 * px, line);
        doors(0, w, line, h, '#7a8c4e');
        c.fillStyle = '#8f7a62'; c.fillRect(0, line - 0.05 * px, w, 0.05 * px);
        c.fillStyle = '#c8ccd0'; c.fillRect(w * 0.38, line - 0.06 * px, w * 0.24, 0.05 * px);   // the steel sink
        c.fillStyle = '#f4f4f0'; c.fillRect(w * 0.3, line - 1.75 * px, w * 0.4, 1.05 * px);       // the window frame
        const sky = c.createLinearGradient(0, line - 1.7 * px, 0, line - 0.75 * px); sky.addColorStop(0, '#9aa4ac'); sky.addColorStop(1, '#c4c9cc');
        c.fillStyle = sky; c.fillRect(w * 0.31, line - 1.7 * px, w * 0.38, 0.95 * px);
        c.fillStyle = '#6a6f72'; for (let i = 0; i < 9; i++) c.fillRect(w * 0.31 + i * w * 0.042, line - 1.05 * px - (i % 3) * 18, w * 0.04, 0.3 * px + (i % 3) * 18);   // the houses over the back
        c.fillStyle = '#f4f4f0'; c.fillRect(w * 0.495, line - 1.7 * px, 8, 0.95 * px); c.fillRect(w * 0.31, line - 1.25 * px, w * 0.38, 8);
        c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.5; for (let i = 0; i < 120; i++) { const x = w * 0.31 + r() * w * 0.38, y = line - 1.7 * px + r() * 0.9 * px; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 2, y + 10); c.stroke(); }
        c.fillStyle = '#c84b4b'; c.fillRect(w * 0.28, line - 1.85 * px, w * 0.44, 0.12 * px);   // a frilly pelmet
        c.fillStyle = '#3f7a3a'; c.fillRect(w * 0.6, line - 0.86 * px, 0.08 * px, 0.1 * px);     // a plant on the sill
        c.fillStyle = '#58a04c'; c.beginPath(); c.arc(w * 0.6 + 0.04 * px, line - 0.9 * px, 16, 0, 2 * PI); c.fill();
      } else if (kind === 2) {                             // the fridge and the back door
        c.fillStyle = '#f0ede6'; c.fillRect(w * 0.08, line - 1.0 * px, 0.6 * px, h);
        c.fillStyle = '#d8d4cb'; c.fillRect(w * 0.08, line - 0.35 * px, 0.6 * px, 5); c.fillStyle = '#999'; c.fillRect(w * 0.08 + 0.52 * px, line - 0.85 * px, 6, 0.4 * px);
        for (let i = 0; i < 6; i++) { c.fillStyle = ['#e33', '#38f', '#fc3', '#3b5', '#f8f', '#f80'][i]; c.fillRect(w * 0.1 + (i % 3) * 40, line - 0.95 * px + (i / 3 | 0) * 50, 26, 26); }   // fridge magnets
        c.fillStyle = '#fffbe8'; c.fillRect(w * 0.12, line - 0.62 * px, 70, 90); c.fillStyle = '#c33'; c.font = 'bold 14px sans-serif'; c.fillText('BEANS', w * 0.12 + 8, line - 0.62 * px + 24); c.fillText('TEA', w * 0.12 + 8, line - 0.62 * px + 44);
        c.fillStyle = '#7a4a2a'; c.fillRect(w * 0.55, line - 1.6 * px, 0.85 * px, h);   // the door
        c.fillStyle = '#bcd0dc'; c.fillRect(w * 0.55 + 0.12 * px, line - 1.45 * px, 0.6 * px, 0.6 * px);
        c.fillStyle = '#d9b84a'; c.beginPath(); c.arc(w * 0.55 + 0.72 * px, line - 0.5 * px, 9, 0, 2 * PI); c.fill();
        c.fillStyle = '#8f7a62'; c.fillRect(0, h - 0.1 * px, w, 0.1 * px);
      } else {                                             // the dresser wall with a clock and a calendar
        c.fillStyle = '#6b4a2e'; c.fillRect(w * 0.2, line - 1.2 * px, w * 0.6, h);
        c.fillStyle = '#7d5a3a'; for (let i = 0; i < 3; i++) c.fillRect(w * 0.2, line - 1.2 * px + i * 0.35 * px, w * 0.6, 10);
        for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#f4f0e4' : '#3d6ba8'; c.beginPath(); c.arc(w * 0.24 + i * w * 0.047, line - 1.0 * px + (i % 3) * 0.35 * px, 22, 0, 2 * PI); c.fill(); c.fillStyle = '#c33'; c.beginPath(); c.arc(w * 0.24 + i * w * 0.047, line - 1.0 * px + (i % 3) * 0.35 * px, 7, 0, 2 * PI); c.fill(); }
        doors(w * 0.2, w * 0.8, line, h, '#5d3e24');
        c.fillStyle = '#fafafa'; c.beginPath(); c.arc(w * 0.12, line - 1.7 * px, 40, 0, 2 * PI); c.fill(); c.strokeStyle = '#222'; c.lineWidth = 5; c.stroke();
        c.beginPath(); c.moveTo(w * 0.12, line - 1.7 * px); c.lineTo(w * 0.12, line - 1.7 * px - 28); c.moveTo(w * 0.12, line - 1.7 * px); c.lineTo(w * 0.12 + 20, line - 1.7 * px + 6); c.stroke();
        c.fillStyle = '#fff'; c.fillRect(w * 0.86, line - 1.5 * px, 90, 120); c.fillStyle = '#4a7a3a'; c.fillRect(w * 0.86, line - 1.5 * px, 90, 50); c.fillStyle = '#c33'; c.fillRect(w * 0.86, line - 1.5 * px + 54, 90, 12);
        c.fillStyle = '#ccc'; for (let i = 0; i < 20; i++) c.fillRect(w * 0.86 + 6 + (i % 5) * 17, line - 1.5 * px + 72 + (i / 5 | 0) * 11, 12, 7);
      }
    });
  }
  function kitchen(sc) {
    const RX = 28, RZ = 32, HIGH = 44;   // a 3 m by 3.5 m kitchen, 2.4 m to the ceiling
    // Walls face into the room only, so when the camera pulls right back past a wall at the end, it sees through it.
    const walls = [[0, -RZ, 0, 2 * RX], [RX, 0, -PI / 2, 2 * RZ], [0, RZ, PI, 2 * RX], [-RX, 0, PI / 2, 2 * RZ]];
    walls.forEach(([x, z, ry, len], i) => {
      const m = new T.Mesh(new T.PlaneGeometry(len, HIGH), new T.MeshStandardMaterial({ map: wallTex(i), roughness: 0.9 }));
      m.position.set(x, FLOOR + HIGH / 2, z); m.rotation.y = ry; sc.add(m);
    });
    const lino = U.tex(256, 256, (c, w, h) => { for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { c.fillStyle = (x + y) % 2 ? '#8a3a2a' : '#e8dcc0'; c.fillRect(x * 32, y * 32, 32, 32); } });
    lino.wrapS = lino.wrapT = T.RepeatWrapping; lino.repeat.set(6, 7);
    const floor = new T.Mesh(new T.PlaneGeometry(2 * RX, 2 * RZ), new T.MeshStandardMaterial({ map: lino, roughness: 0.6 }));
    floor.rotation.x = -PI / 2; floor.position.y = FLOOR; floor.receiveShadow = true; sc.add(floor);
    // the kitchen table: pine, with a red and white oilcloth
    const cloth = U.tex(256, 256, (c, w, h) => { c.fillStyle = '#fbf6ee'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(200,40,40,.55)'; for (let i = 0; i < 8; i += 2) { c.fillRect(i * 32, 0, 32, h); c.fillRect(0, i * 32, w, 32); } });
    cloth.wrapS = cloth.wrapT = T.RepeatWrapping; cloth.repeat.set(12, 8);
    const pine = U.mat(0xc8975a, { roughness: 0.7 });
    const TW = 26, TD = 17;
    const table = new T.Mesh(new T.BoxGeometry(TW, 0.5, TD), [pine, pine, new T.MeshStandardMaterial({ map: cloth, roughness: 0.55 }), pine, pine, pine]);
    table.position.set(-3, TABLE_TOP - 0.25, -1.5); table.receiveShadow = true; sc.add(table);
    for (const [x, z] of [[-3 - TW / 2 + 1, -1.5 - TD / 2 + 1], [-3 + TW / 2 - 1, -1.5 - TD / 2 + 1], [-3 - TW / 2 + 1, -1.5 + TD / 2 - 1], [-3 + TW / 2 - 1, -1.5 + TD / 2 - 1]]) sc.add(U.mesh(new T.BoxGeometry(0.9, 13.1, 0.9), pine, x, (TABLE_TOP - 0.5 + FLOOR) / 2, z));
    // the plate the toast goes on
    const china = U.mat(0xfff5e1, { roughness: 0.42 }), glaze = U.mat(0x3c62a8, { roughness: 0.32 });
    sc.add(U.cyl(3.0, 2.85, 0.16, china, 0, PLATE_TOP - 0.08, 0, 64));
    sc.add(U.rot(U.torus(2.87, 0.035, glaze, 0, PLATE_TOP + 0.002, 0, PI * 2, 64), PI / 2));
    sc.add(U.rot(U.torus(2.69, 0.013, glaze, 0, PLATE_TOP + 0.004, 0, PI * 2, 64), PI / 2));
    // a mug of tea, the brown sauce and the salt, at the back of the table
    const mug = new T.Group(), mugMat = U.mat(0xf2f2f2, { roughness: 0.3 });
    mug.add(U.cyl(0.62, 0.58, 1.7, mugMat, 0, 0.85, 0, 28), U.cyl(0.55, 0.55, 0.02, U.mat(0xa0683c, { roughness: 0.2 }), 0, 1.55, 0, 28));
    const handle = U.torus(0.36, 0.09, mugMat, 0.7, 0.85, 0, PI * 2, 16); mug.add(handle);
    const mugTex = U.tex(256, 64, (c, w, h) => { c.fillStyle = '#f2f2f2'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8262c'; c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.fillText('WORLD\'S OKAYEST', w * 0.25, 38); c.fillText('GEEZER', w * 0.75, 38); });
    mug.children[0].material = new T.MeshStandardMaterial({ map: mugTex, roughness: 0.3 });
    mug.position.set(-1.6, TABLE_TOP, -4.6); mug.rotation.y = 0.6; sc.add(mug);
    const sauceTex = U.tex(128, 128, (c, w, h) => { c.fillStyle = '#3a1c10'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2e6c8'; c.fillRect(0, 30, w, 66); c.fillStyle = '#7a1e18'; c.font = 'bold 18px sans-serif'; c.textAlign = 'center'; c.fillText('GAFFER\'S', w / 2, 56); c.font = 'bold 14px sans-serif'; c.fillText('BROWN SAUCE', w / 2, 80); });
    const sauce = new T.Group(); sauce.add(U.cyl(0.42, 0.42, 1.9, new T.MeshStandardMaterial({ map: sauceTex, roughness: 0.25 }), 0, 0.95, 0, 24), U.cyl(0.18, 0.42, 0.5, U.mat(0x3a1c10, { roughness: 0.2 }), 0, 2.15, 0, 20), U.cyl(0.2, 0.2, 0.3, U.mat(0xe0e0e0), 0, 2.5, 0, 16));
    sauce.position.set(-4.8, TABLE_TOP, -3.6); sauce.rotation.y = 0.9; sc.add(sauce);
    sc.add(U.cyl(0.28, 0.32, 1.0, U.mat(0xf6f6f6, { roughness: 0.2 }), -3.6, TABLE_TOP + 0.5, -5.2, 16));
    // the tin of beans: open, waiting for the end
    const tinTex = U.tex(256, 128, (c, w, h) => {
      c.fillStyle = '#1f6fb8'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#f4f0e0'; c.beginPath(); c.ellipse(w * 0.3, h * 0.55, 56, 38, 0, 0, 2 * PI); c.fill();
      c.fillStyle = '#c8461b'; c.font = 'bold 20px sans-serif'; c.textAlign = 'center'; c.fillText('BULLDOG', w * 0.3, h * 0.5); c.font = 'bold 13px sans-serif'; c.fillText('BAKED BEANS', w * 0.3, h * 0.66);
      c.fillStyle = '#c8461b'; for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(w * 0.65 + (i % 3) * 22, h * 0.35 + (i / 3 | 0) * 18, 9, 6, 0.4, 0, 2 * PI); c.fill(); }
      c.fillStyle = '#e8c040'; c.fillRect(0, 8, w, 6); c.fillRect(0, h - 14, w, 6);
    });
    tin = new T.Group();
    const steel = U.mat(0xc8ccd2, { metalness: 0.6, roughness: 0.3 });
    const body = U.cyl(0.68, 0.68, 2.0, new T.MeshStandardMaterial({ map: tinTex, roughness: 0.4 }), 0, 1.0, 0, 32);
    const rimTop = U.rot(U.torus(0.66, 0.04, steel, 0, 2.0, 0, PI * 2, 32), PI / 2), rimBot = U.rot(U.torus(0.66, 0.04, steel, 0, 0.02, 0, PI * 2, 32), PI / 2);
    const inside = U.cyl(0.64, 0.64, 0.02, U.mat(0xc8461b, { roughness: 0.3 }), 0, 1.85, 0, 32);
    const lid = U.cyl(0.66, 0.66, 0.02, steel, 0, 2.3, -0.75, 32); lid.rotation.x = -1.2;   // peeled back on its hinge
    tin.add(body, rimTop, rimBot, inside, lid);
    tin.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    tinHome.set(-4.4, TABLE_TOP, -0.9); tin.position.copy(tinHome); sc.add(tin);
    stream = U.mesh(new T.CylinderGeometry(0.22, 0.3, 1, 14), U.mat(0xc8461b, { roughness: 0.25 }), 0, 0, 0); stream.geometry.translate(0, -0.5, 0); stream.visible = false; sc.add(stream);
  }

  /* ---- the beans at the end ---- */
  const sauceMat = () => new T.MeshStandardMaterial({ color: 0xd2501c, roughness: 0.18, metalness: 0.0, emissive: 0x3a0c00 });
  function pourBeans() {
    clearBeans();
    const sc = view.scene, hw = top.w / 2 + 0.13, hd = top.d / 2 + 0.13, n = 4;   // a rounded square a bit wider than the toast edges, short of its corners
    const shape = new T.Shape();
    for (let i = 0; i <= 64; i++) { const a = i / 64 * 2 * PI, c = Math.cos(a), s = Math.sin(a); const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * hw, y = Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * hd; if (i) shape.lineTo(x, y); else shape.moveTo(x, y); }
    const geo = new T.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3, curveSegments: 4 });
    geo.rotateX(-PI / 2);
    const m = sauceMat(), cap = new T.Mesh(geo, m); cap.castShadow = true;
    const g = new T.Group(); g.position.set(top.x, top.y + 0.005, top.z); g.add(cap); sc.add(g);
    const beanGeo = new T.SphereGeometry(1, 8, 6), beanMat = U.mat(0xe89448, { roughness: 0.3 });
    // a big heap of beans: a dome of sauce with hundreds of beans on and in it
    const H = 0.22 + 0.32 * Math.min(top.w, top.d) / 2, heap = new T.Group(); heap.position.y = 0.08; g.add(heap);
    const mound = new T.Mesh(new T.SphereGeometry(1, 32, 12, 0, 2 * PI, 0, PI / 2), m); mound.scale.set(hw * 0.97, H, hd * 0.97); mound.castShadow = true; heap.add(mound);
    const N = Math.round(380 * (top.w * top.d) / 4 + 70), heapBeans = new T.InstancedMesh(beanGeo, beanMat, N), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), SC = new T.Vector3();
    for (let i = 0; i < N; i++) {
      let u, v; do { u = rs(1); v = rs(1); } while (u * u + v * v > 1);
      const h = H * Math.sqrt(1 - u * u - v * v) + 0.01 - rnd() * 0.03;
      P.set(u * hw * 0.95, h, v * hd * 0.95); Q.setFromEuler(E.set(rs(0.6), rnd() * PI, rs(0.6))); SC.set(0.11, 0.065, 0.075).multiplyScalar(0.85 + rnd() * 0.3);
      heapBeans.setMatrixAt(i, M.compose(P, Q, SC));
    }
    heapBeans.count = 0; heapBeans.castShadow = true; heapBeans.frustumCulled = false; heap.add(heapBeans);
    // and what overflows onto the plate: a lumpy puddle round the bottom of the tower, with more beans in it
    const base = layers[0], reach = Math.hypot(base.w, base.d) / 2;
    const poolGeo = new T.CylinderGeometry(1, 1, 0.06, 48, 1); { const q = poolGeo.attributes.position, ph = rnd() * 6; for (let j = 0; j < q.count; j++) { const x = q.getX(j), z = q.getZ(j), a = Math.atan2(z, x), k = 1 + 0.08 * Math.sin(a * 5 + ph) + 0.05 * Math.sin(a * 9 - ph); q.setX(j, x * k); q.setZ(j, z * k); } poolGeo.computeVertexNormals(); }
    const pool = new T.Group(), puddle = new T.Mesh(poolGeo, m); pool.add(puddle); pool.position.set(0, PLATE_TOP + 0.03, 0); sc.add(pool);
    const NP = 150, poolBeans = new T.InstancedMesh(beanGeo, beanMat, NP);
    const rings = Array.from({ length: NP }, () => reach * 0.75 + rnd() * (2.45 - reach * 0.75)).sort((p, q) => p - q);   // nearest first, so they spread outwards
    for (let i = 0; i < NP; i++) {
      const a = rnd() * 2 * PI, r = rings[i];
      P.set(Math.cos(a) * r, 0.05 + rnd() * 0.03, Math.sin(a) * r); Q.setFromEuler(E.set(rs(0.4), rnd() * PI, rs(0.4))); SC.set(0.11, 0.065, 0.075).multiplyScalar(0.85 + rnd() * 0.3);
      poolBeans.setMatrixAt(i, M.compose(P, Q, SC));
    }
    poolBeans.count = 0; poolBeans.frustumCulled = false; pool.add(poolBeans);
    const list = [];
    // drips over the sides: where each one hangs, and how far it can run before the toast below sticks out further and catches it
    const drips = [];
    for (let side = 0; side < 4; side++) {
      const alongX = side < 2, half = alongX ? top.w / 2 : top.d / 2, out = side % 2 ? -1 : 1, count = 3 + Math.floor(rnd() * 3);
      for (let k = 0; k < count; k++) {
        const along = rs(half * 0.75), px = alongX ? top.x + along : top.x + out * (top.w / 2 + 0.05), pz = alongX ? top.z + out * (top.d / 2 + 0.05) : top.z + along;
        let stop = PLATE_TOP;
        for (let i = layers.length - 2; i >= 0; i--) { const L = layers[i]; if (Math.abs(px - L.x) < L.w / 2 + 0.02 && Math.abs(pz - L.z) < L.d / 2 + 0.02) { stop = L.y + BH; break; } }
        const len = Math.max(0.15, Math.min(top.y - stop, 0.3 + rnd() * 3.2)), r = 0.05 + rnd() * 0.07;
        const d = new T.Group(); d.position.set(px - top.x, 0.06, pz - top.z);
        const rodGeo = new T.CylinderGeometry(r * 1.7, r * 0.7, 1, 10, 6); rodGeo.translate(0, -0.5, 0);
        { const q = rodGeo.attributes.position, ph = rnd() * 6; for (let j = 0; j < q.count; j++) { const yy = -q.getY(j); q.setX(j, q.getX(j) * (1 + 0.25 * Math.sin(yy * 9 + ph)) + 0.02 * Math.sin(yy * 5 + ph)); } rodGeo.computeVertexNormals(); }   // a bit lumpy, not a pipe
        const rod = new T.Mesh(rodGeo, m); rod.scale.y = 0.001;
        const tip = new T.Mesh(new T.SphereGeometry(r * 1.35, 10, 8), m); tip.scale.set(1, 1.25, 1);
        d.add(rod, tip); g.add(d);
        drips.push({ rod, tip, len, start: 0.75 + rnd() * 0.7, speed: 0.7 + rnd() * 1.1, pooled: len >= top.y - stop - 0.01 });
      }
    }
    beans = { g, cap, list, drips, hw, hd, heap, heapBeans, N, pool, poolBeans, NP, reach };
    puddle.scale.set(0.001, 1, 0.001); beans.puddle = puddle;
    g.scale.set(0.001, 1, 0.001); list.forEach((b) => (b.visible = false));
  }
  function clearBeans() {
    if (!beans) return;
    view.scene.remove(beans.g); view.scene.remove(beans.pool);
    [beans.g, beans.pool].forEach((o) => o.traverse((q) => { if (q.isInstancedMesh) q.dispose(); }));
    beans.pool.children[0].geometry.dispose();
    beans.g.traverse((o) => { if (o.geometry && o.geometry.type !== 'SphereGeometry') o.geometry.dispose(); });
    beans = null;
  }
  /* The tin flies up, tips, pours, and goes back; the sauce spreads, the beans land, the drips run down from the top. */
  const v1 = new T.Vector3(), v2 = new T.Vector3(), DOWN = new T.Vector3(0, -1, 0), PA = new T.Vector3();
  function animateBeans(t) {
    if (!beans) return;
    const pourAt = PA.set(top.x + 1.6, top.y + 2.9, top.z);
    let k;
    if (t < 0.45) { k = U.smooth(0, 0.45, t); tin.position.lerpVectors(tinHome, pourAt, k); tin.position.y += Math.sin(k * PI) * 1.5; tin.rotation.z = k * 2.2; }
    else if (t < 1.5) { tin.position.copy(pourAt); tin.rotation.z = 2.2 + Math.sin((t - 0.45) * 9) * 0.05; }
    else if (t < 2.1) { k = U.smooth(1.5, 2.1, t); tin.position.lerpVectors(pourAt, tinHome, k); tin.position.y += Math.sin(k * PI) * 1.5; tin.rotation.z = 2.2 * (1 - k); }
    else { tin.position.copy(tinHome); tin.rotation.z = 0; }
    // the stream from the tin's mouth to the top of the toast
    const pouring = t > 0.4 && t < 1.55;
    stream.visible = pouring;
    if (pouring) {
      tin.updateMatrixWorld(true); v2.set(0, 2.0, 0).applyMatrix4(tin.matrixWorld);
      v1.set(top.x, top.y, top.z).sub(v2); const len = v1.length();
      stream.position.copy(v2); stream.quaternion.setFromUnitVectors(DOWN, v1.normalize()); stream.scale.set(1, Math.max(0.01, len), 1);
    }
    // the sauce spreads out from the middle, wobbly
    const spread = U.smooth(0.5, 1.4, t), wob = 1 + Math.sin(t * 13) * 0.03 * (1 - spread);
    beans.g.scale.set(Math.max(0.001, spread * wob), 1, Math.max(0.001, spread / wob));
    beans.heap.scale.y = Math.max(0.001, U.smooth(0.55, 1.6, t));
    beans.heapBeans.count = Math.floor(beans.N * U.smooth(0.5, 1.6, t));
    // the overflow spreads across the plate once the drips get down there
    const flood = U.smooth(1.6, 3.3, t), pr = U.lerp(beans.reach * 0.8, 2.6, flood);
    beans.pool.visible = t > 1.6; beans.puddle.scale.set(pr, 1, pr);
    beans.poolBeans.count = Math.floor(beans.NP * flood);
    // drips: each starts on its own and runs down at its own speed, then swells a little where it stops
    beans.drips.forEach((d) => {
      const run = Math.max(0, t - d.start) * d.speed, l = Math.min(d.len, run * (1 - Math.min(0.5, run * 0.12)) + 0.001);
      d.rod.scale.y = l; d.tip.position.y = -l; d.tip.visible = t > d.start;
      const done = l >= d.len - 0.001; d.tip.scale.set(done && d.pooled ? 1.6 : 1, done && d.pooled ? 0.7 : 1.25, done && d.pooled ? 1.6 : 1);
    });
    if (t > 0.5 && t < 1.5 && rnd() < 0.5) crumbs.emit(top.x + rs(0.3), top.y + 0.1, top.z + rs(0.3), 1, 1.2, 0.06, 0.4, 8);
  }

  /* ---- the slices: Ice Cream Stack's logic ---- */
  function build() {
    const scene = new T.Scene();
    scene.background = new T.Color(0x6e5a44);
    scene.add(new T.HemisphereLight(0xfff4e0, 0x5a4636, 1.7));
    const d = new T.DirectionalLight(0xfff0d8, 1.5); d.position.set(3, 8, 5); scene.add(d);
    const camera = new T.PerspectiveCamera(40, 1, 0.1, 300), rig = new T.Group(); scene.add(rig);
    view = { scene, camera, rig };
    toastGeo = new T.BoxGeometry(1, BH, 1, 6, 2, 6);
    const p = toastGeo.attributes.position;
    // Round the slice off a little: the top bulges, the edges are soft.
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), edge = Math.max(Math.abs(x), Math.abs(z)) * 2;
      if (y > 0) p.setY(i, y + 0.04 * (1 - edge * edge));
      const pinch = Math.abs(y) > 0.1 ? 0.97 : 1; p.setX(i, x * pinch); p.setZ(i, z * pinch);
    }
    toastGeo.translate(0, BH / 2, 0); toastGeo.computeVertexNormals();
    // one draw for the four crust sides, one for the top, one for the underneath
    const gr = toastGeo.groups, idx = toastGeo.index.array, part = (i) => Array.from(idx.slice(gr[i].start, gr[i].start + gr[i].count));
    const sides = [0, 1, 4, 5].flatMap(part), topI = part(2), botI = part(3);
    toastGeo.setIndex(sides.concat(topI, botI)); toastGeo.clearGroups();
    toastGeo.addGroup(0, sides.length, 0); toastGeo.addGroup(sides.length, topI.length, 1); toastGeo.addGroup(sides.length + topI.length, botI.length, 2);
    const crust = new T.MeshStandardMaterial({ map: crustTex(false), roughness: 0.85 }), crustBurnt = new T.MeshStandardMaterial({ map: crustTex(true), roughness: 0.9 });
    const under = new T.MeshStandardMaterial({ map: toastTop(0), roughness: 0.85 }), underBurnt = new T.MeshStandardMaterial({ map: toastTop(4), roughness: 0.9 });
    mats = KINDS.map((k, i) => {
      const top = new T.MeshStandardMaterial({ map: toastTop(i), roughness: i === 1 ? 0.45 : i === 2 ? 0.55 : 0.85 }), side = i === 4 ? crustBurnt : crust, bottom = i === 4 ? underBurnt : under;
      return [side, top, bottom];
    });
    batchMat = mats[0];
    kitchen(scene);
    baseSlice = slice(S0, S0, 0); baseSlice.position.set(0, -BH, 0);
    crumbs = Puffs(scene, 40, 0xc8893c, 1);
    player = { g: new T.Group(), heading: 0, gest: null, gesture() {}, update() {} };   // no rider: the owner wanted just the toast (29 Nov)
  }
  function Puffs(scene, n, color, opacity) {
    const geo = new T.SphereGeometry(1, 6, 5), mat = new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: false });
    const list = []; for (let i = 0; i < n; i++) { const m = new T.Mesh(geo, mat); m.visible = false; scene.add(m); list.push({ m, life: 0, max: 1, vx: 0, vy: 0, vz: 0, g: 0, r: 0.1 }); }
    let next = 0;
    return {
      emit(x, y, z, count, speed, r, life, grav) { for (let i = 0; i < count; i++) { const p = list[next++ % n]; p.m.position.set(x + rs(r), y + rs(r), z + rs(r)); p.vx = rs(speed); p.vy = rs(speed) * 0.6 + speed * 0.5; p.vz = rs(speed); p.r = r * (0.6 + rnd() * 0.8); p.life = p.max = life * (0.7 + rnd() * 0.6); p.g = grav; p.m.scale.setScalar(p.r); p.m.visible = true; } },
      update(dt) { for (const p of list) { if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) { p.m.visible = false; continue; } p.vy -= p.g * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; p.m.scale.setScalar(p.r * Math.min(1, p.life / p.max * 1.6)); } },
      clear() { list.forEach((p) => { p.life = 0; p.m.visible = false; }); },
    };
  }
  function hopTo() { from.copy(at); hopT = 0; }
  function spawn() {
    const axis = turn++ % 2 ? 'z' : 'x';
    cur = { g: slice(top.w, top.d, score + 1), axis, p: -R, v: speedAt(score), w: top.w, d: top.d };
    cur.g.position.set(top.x + (axis === 'x' ? -R : 0), top.y, top.z + (axis === 'z' ? -R : 0));
    mode = 'slide'; hopTo();
    if (player) player.gesture('hop');
  }
  function fall(g, sx, sz) { cuts.push({ g, vx: sx * 1.6, vz: sz * 1.6, vy: 0, rx: sz * 2.4, rz: -sx * 2.4 }); }
  function drop() {
    if (mode !== 'slide') return;
    const x = cur.axis === 'x', c = x ? top.x : top.z, size = x ? top.w : top.d;
    const delta = cur.p, ad = Math.abs(delta), sgn = delta < 0 ? -1 : 1;
    if (ad >= size) {                                        // clean past the tower: the slice is lost
      fall(cur.g, x ? sgn : 0, x ? 0 : sgn); cur = null; hopTo();
      misses++; streak = 0; A.play('nope'); player.gesture('bonk', true);
      mode = 'rest'; wait = 0.75;
      return;
    }
    let keep = size, mid = c;
    if (ad <= TOL) {                                         // spot on: nothing snaps off, and a run of them wins some width back
      streak++;
      if (streak >= 3 && size < S0) keep = Math.min(S0, size + GROW);
      K.big(tr('Spot on!')); A.play('match'); K.beat('perfect');
      crumbs.emit(top.x, top.y + 0.1, top.z, 10, 1.6, 0.06, 0.5, 6);
    } else {
      streak = 0; keep = size - ad; mid = c + delta / 2;
      const off = slice(x ? ad : top.w, x ? top.d : ad, score + 1), oc = c + delta + sgn * (size - ad) / 2;
      off.position.set(x ? oc : top.x, top.y, x ? top.z : oc);
      fall(off, x ? sgn : 0, x ? 0 : sgn);
      crumbs.emit(x ? c + sgn * size / 2 : top.x, top.y + 0.2, x ? top.z : c + sgn * size / 2, 6, 1.2, 0.05, 0.5, 8);
      A.play('pop'); K.beat('cut');
    }
    top = { x: x ? mid : top.x, z: x ? top.z : mid, w: x ? keep : top.w, d: x ? top.d : keep, y: top.y + BH };
    cur.g.scale.set(top.w, 1, top.d); cur.g.position.set(top.x, top.y - BH, top.z);
    cur.g.userData.settle = 0;
    cur.g.updateMatrixWorld(true); towerBounds.expandByObject(cur.g);
    layers.push({ x: top.x, z: top.z, w: top.w, d: top.d, y: top.y - BH });
    blocks.push(cur.g); cur = null;
    // Keep the whole tower for the end, merging older slices into one mesh for phones.
    if (blocks.length > KEEP + 15) {
      const parts = [];
      for (let i = 0; i < 16; i++) { const old = blocks.shift(); old.updateMatrixWorld(true); parts.push(old); }
      const batch = new T.Group();
      parts.forEach((old) => { view.scene.remove(old); const m = old.children[0]; m.matrixAutoUpdate = false; m.matrix.copy(m.matrixWorld); batch.add(m); });
      history.push(batch); view.scene.add(batch);
    }
    score++; K.score(score); K.hint('');
    if (score % 10 === 0) { A.play('award'); player.gesture('happy', true); }
    mode = 'rest'; wait = 0.16;
  }

  G.ext.stack = {
    label: 'Slices', hint: 'Tap to stack the toast. Keep your tower tidy!',
    snap() {
      const r = (n) => Math.round(n * 100) / 100;
      return top ? { t: [r(top.x), r(top.z), r(top.w), r(top.d)], c: cur ? [r(cur.g.position.x), r(cur.g.position.z), r(cur.w), r(cur.d)] : null, n: score } : null;
    },
    view: () => view,
    peek: () => (cur && mode === 'slide' ? cur.p : null),
    start() {
      if (!view) build();
      blocks.concat(cuts.map((c) => c.g)).forEach((g) => view.scene.remove(g));
      if (cur) view.scene.remove(cur.g);
      history.forEach((m) => view.scene.remove(m)); history = [];
      clearBeans(); tin.position.copy(tinHome); tin.rotation.set(0, 0, 0); stream.visible = false;
      blocks = []; cuts = []; cur = null; crumbs.clear(); revealT = 0;
      towerBounds.set(new T.Vector3(-3, -1.2, -3), new T.Vector3(3, 0, 3));
      top = { x: 0, z: 0, w: S0, d: S0, y: 0 };
      layers = [{ x: 0, z: 0, w: S0, d: S0, y: -BH }];
      score = 0; misses = 0; streak = 0; turn = 0; mode = 'idle'; camY = 0; hopT = 1;
      player.g.position.set(0, 0, 0); player.g.rotation.y = PI / 4; player.heading = PI / 4; player.gest = null;
      at.set(0, 0, 0);
    },
    go() { spawn(); },
    pointer(type) { if (type === 'down') drop(); },
    key(k) { if (k === ' ' || k === 'Enter' || k === 'ArrowDown' || k === 'ArrowUp') drop(); },
    update(dt, playing) {
      clock += dt;
      const c = view.camera;
      c.aspect = W.aspect; c.fov = W.camera.fov; c.updateProjectionMatrix();
      const half = Math.atan(Math.tan(c.fov * PI / 360) * c.aspect);
      // the same framing as Ice Cream Stack
      const vertical = c.fov * PI / 360;
      const usableHeight = Math.max(0.35, 1 - 120 / window.innerHeight);
      const fitHalf = c.aspect > 1 ? Math.min(half, Math.atan(Math.tan(vertical) * usableHeight)) : half;
      const d = (R * 0.707 + S0 * 0.75) / Math.tan(fitHalf), k = d * 0.577;
      camY = U.damp(camY, top.y, 4, dt);
      c.position.set(k, camY + 1.2 + k, k);
      c.lookAt(0, camY + 1.2, 0);
      if (cur && mode === 'slide' && playing) {
        cur.p += cur.v * dt;
        if (cur.p > R) { cur.p = 2 * R - cur.p; cur.v = -cur.v; } else if (cur.p < -R) { cur.p = -2 * R - cur.p; cur.v = -cur.v; }
        if (cur.axis === 'x') cur.g.position.x = top.x + cur.p; else cur.g.position.z = top.z + cur.p;
        if (score === 0 && Math.abs(cur.p) < TOL * 0.5) K.beat('now');
      }
      if (mode === 'rest' && playing) {
        wait -= dt;
        if (wait <= 0) {
          if (misses >= 1) { mode = 'reveal'; revealT = 0; pourBeans(); }
          else spawn();
        }
      }
      // a little squash as each slice lands
      blocks.forEach((g) => { g.userData.settle = Math.min(1, (g.userData.settle || 0) + dt / 0.28); g.children[0].scale.y = 1 - 0.07 * Math.sin(g.userData.settle * PI); });
      if (mode === 'reveal' || mode === 'done') {
        revealT += dt;
        animateBeans(revealT);
        const progress = U.smooth(0, 1.8, revealT);
        towerBounds.getCenter(revealCentre); towerBounds.getSize(revealSize);
        revealCentre.y += 0.7;
        const radius = Math.hypot(revealSize.x, revealSize.y + 2, revealSize.z) / 2;
        const distance = radius / Math.sin(Math.min(half, vertical)) * 1.10;
        const angle = PI / 4 + U.smooth(0, 3.6, revealT) * PI * 2;
        const direction = new T.Vector3(Math.sin(angle) * Math.SQRT2, 0.65, Math.cos(angle) * Math.SQRT2).normalize();
        const target = revealCentre.clone().addScaledVector(direction, distance);
        c.position.lerp(target, progress);
        const focus = new T.Vector3(0, camY + 1.2, 0).lerp(revealCentre, progress);
        c.lookAt(focus);
        if (mode === 'reveal' && revealT >= 3.6) { mode = 'done'; K.over(tr('Lush!')); A.play('award'); player.gesture('cheer', true); }
      }
      // Dave rides the sliding slice, and hops across to each new one
      if (cur) to.set(cur.g.position.x, top.y + BH, cur.g.position.z); else to.set(top.x, top.y, top.z);
      if (hopT < 1) {
        hopT = Math.min(1, hopT + dt / HOP);
        const e = hopT * hopT * (3 - 2 * hopT);
        at.lerpVectors(from, to, e); at.y += Math.sin(PI * hopT) * 0.55;
      } else at.copy(to);
      view.rig.position.copy(at);
      for (let i = cuts.length - 1; i >= 0; i--) {
        const q = cuts[i];
        q.vy -= 14 * dt;
        q.g.position.x += q.vx * dt; q.g.position.y += q.vy * dt; q.g.position.z += q.vz * dt;
        q.g.rotation.x += q.rx * dt; q.g.rotation.z += q.rz * dt;
        if (q.g.position.y < FLOOR + 0.1) { q.g.position.y = FLOOR + 0.1; q.vx = q.vz = q.vy = q.rx = q.rz = 0; }   // it lands on the lino and stays there
      }
      crumbs.update(dt);
      player.update(dt, clock);
    },
  };

  Object.assign(PN.Theme.words, {
    'Tower of Toast': ['Tower of Toast', 'Paahtoleipätorni'],
    'Tap to drop each slice of toast neatly. Overhanging bits snap off.': ['Tap to drop each slice of toast neatly. Overhanging bits snap off.', 'Pudota jokainen paahtoleipä siististi napauttamalla. Yli jäävät palat katkeavat pois.'],
    'slices stacked': ['slices stacked', 'viipaletta pinottu'],
    'Slices': ['Slices', 'Viipaleet'],
    'Tap to stack the toast. Keep your tower tidy!': ['Tap to stack the toast. Keep your tower tidy!', 'Pinoa paahtoleipää napauttamalla. Pidä torni siistinä!'],
    'Spot on!': ['Spot on!', 'Täydellinen!'],
    'Lush!': ['Lush!', 'Herkkua!'],
    'Tap now to drop the toast!': ['Tap now to drop the toast!', 'Napauta nyt, niin leipä putoaa!'],
    'It is right over the pile, so it lands spot on.': ['It is right over the pile, so it lands spot on.', 'Se on aivan pinon päällä, joten se osuu täydellisesti.'],
    'Anything hanging over the edge snaps off, so the tower gets narrower.': ['Anything hanging over the edge snaps off, so the tower gets narrower.', 'Reunan yli jäävä osa katkeaa pois, joten torni kapenee.'],
    'Line the slices up to keep your width.': ['Line the slices up to keep your width.', 'Asettele viipaleet kohdalleen, niin leveys säilyy.'],
    'Spot on! Nothing snaps off.': ['Spot on! Nothing snaps off.', 'Täydellinen! Mitään ei katkea.'],
    'Three spot-on slices in a row even win some width back.': ['Three spot-on slices in a row even win some width back.', 'Kolme täydellistä viipaletta peräkkäin tuo vähän leveyttä takaisin.'],
  });
})(window.PN = window.PN || {});
