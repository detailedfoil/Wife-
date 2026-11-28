/* Pikku Norppa: British DLC (28 Nov 2026): litter instead of poo.
   Dave doesn't do poos on the floor; he leaves rubbish about. Each bit of the seal's mess (state.poops, same timer, same rules) is a
   crisp packet or a crushed can on the lounge rug. Tap one to bin it, or use Tidy up: either way it is Sim.cleanPoop, so the coin,
   the Fresh boost and the xp are the same as before. PN.Props.poop is swapped too, so nothing anywhere shows a poo while the DLC
   is on. */
(function (PN) {
  'use strict';
  if (!PN.Theme || !PN.Theme.geezer) return;
  const T = window.THREE, U = PN.U;
  const mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6 }, o || {}));

  /* made-up crisp brands, one wrapper texture each */
  const BRANDS = [['#d8262c', '#ffd23c', 'CRUNCHOS'], ['#1f5fc4', '#ffffff', 'SALT & VINNY'], ['#2c9a4a', '#ffffff', 'CHEESE & ONYA'], ['#f2a51c', '#7a2a10', 'PRAWN COCKERS']];
  const wrap = BRANDS.map(([bg, fg, name]) => U.tex(128, 160, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(0, 0, w, 10); c.fillRect(0, h - 10, w, 10);
    c.fillStyle = fg; c.beginPath(); c.ellipse(w / 2, h * 0.62, 36, 26, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = bg; c.font = 'bold 16px sans-serif'; c.textAlign = 'center'; c.fillText('CRISPS', w / 2, h * 0.66);
    c.fillStyle = fg; c.font = 'bold ' + (name.length > 9 ? 13 : 18) + 'px sans-serif'; c.fillText(name, w / 2, h * 0.3);
  }));
  const CANS = [0xc82a2a, 0x2a5ac8, 0x3aa04a, 0xe8c030];

  /* One bit of litter, about 0.25 across, lying on the floor at y 0. k picks which. */
  function litter(k) {
    const g = new T.Group();
    if (k % 2 === 0) {                       // a crisp packet, scrunched at the ends
      const tex = wrap[(k / 2 | 0) % wrap.length];
      const geo = new T.BoxGeometry(0.2, 0.035, 0.26, 4, 1, 4), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const z = p.getZ(i), x = p.getX(i), pinch = Math.abs(z) > 0.11 ? 0.35 : 1; p.setY(i, p.getY(i) * pinch + 0.004 * Math.sin(x * 60 + z * 40)); }
      geo.computeVertexNormals();
      const bag = new T.Mesh(geo, [mat(0xd0d0d0, { metalness: 0.6, roughness: 0.3 }), mat(0xd0d0d0, { metalness: 0.6, roughness: 0.3 }), mat(0xffffff, { map: tex, roughness: 0.35, metalness: 0.2 }), mat(0xc8c8c8, { metalness: 0.6, roughness: 0.3 }), mat(0xc8c8c8), mat(0xc8c8c8)]);
      bag.position.y = 0.02; bag.rotation.y = k * 1.3; g.add(bag);
    } else {                                 // a crushed can on its side
      const col = CANS[(k / 2 | 0) % CANS.length];
      const geo = new T.CylinderGeometry(0.045, 0.045, 0.13, 14, 3), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (Math.abs(y) < 0.03) { p.setX(i, p.getX(i) * 0.8); p.setZ(i, p.getZ(i) * 0.65); } }
      geo.computeVertexNormals();
      const can = new T.Mesh(geo, mat(col, { metalness: 0.6, roughness: 0.3 }));
      const top = new T.Mesh(new T.CylinderGeometry(0.043, 0.043, 0.006, 14), mat(0xd8dade, { metalness: 0.8, roughness: 0.25 })); top.position.y = 0.066; can.add(top);
      can.rotation.z = Math.PI / 2; can.rotation.y = k * 0.9; can.position.y = 0.035; g.add(can);
    }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return g;
  }

  /* Anywhere the game would make a poo (the seal's shore, mostly), make rubbish instead, a bit bigger to fill the same spot. */
  if (PN.Props) { let n = 0; PN.Props.poop = function () { const g = litter(n++); g.scale.setScalar(1.6); return g; }; }

  /* ---- the lounge: one bit of litter on the rug for each bit of mess ---- */
  let group = null, shownKey = '';
  /* On a wide screen the dock covers the middle of the rug, so the litter goes out to the sides of it instead. */
  const spot = (p, i) => (innerWidth > innerHeight
    ? (i % 3 === 2 ? [0.95 + p.a * 0.5, -0.9 + p.r * 0.5] : [-3.2 + p.a * 0.8 + (i % 3) * 0.55, -0.1 + p.r * 0.7])
    : [-0.95 + p.a * 1.75, 0.62 + p.r * 0.5]);
  function sync() {
    const v = PN.Geezer3D, st = PN.Game && PN.Game.state;
    if (!v || !v.scene || !st || !st.poops) return;
    if (!group) { group = new T.Group(); group.name = 'dlcLitter'; v.scene.add(group); }
    const key = st.poops.map((p) => p.a.toFixed(3) + p.r.toFixed(3)).join(',') + (st.asleep ? 'z' : '') + (innerWidth > innerHeight ? 'L' : 'P');
    if (key === shownKey) return;
    shownKey = key;
    while (group.children.length) group.remove(group.children[0]);
    st.poops.forEach((p, i) => {
      const o = litter(Math.floor(p.a * 997 + p.r * 131)), [x, z] = spot(p, i);
      o.position.set(x, 0.005, z); o.userData.i = i; group.add(o);
    });
  }
  setInterval(sync, 250);

  /* Tap a bit of litter to bin it. */
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  let down = null;
  document.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; }, true);
  document.addEventListener('click', (e) => {
    const t = e.target, v = PN.Geezer3D, st = PN.Game && PN.Game.state;
    if (!group || !group.children.length || !v || !v.camera || !st || !t || !t.classList || !t.classList.contains('gz') || t.hidden) return;
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return;   // that was a drag to look round
    if (PN.Game.busy || st.asleep) return;
    ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, v.camera);
    const hit = ray.intersectObject(group, true)[0];
    if (!hit) return;
    let o = hit.object; while (o.parent && o.parent !== group) o = o.parent;
    const r = PN.Sim.cleanPoop(st, o.userData.i);
    if (!r.ok) return;
    e.stopPropagation(); e.preventDefault();
    if (PN.Audio) { PN.Audio.play('pop'); PN.Audio.play('coin', 0.3); }
    if (PN.UI.float) PN.UI.float('+1', e.clientX, e.clientY - 20, '#ffd45c');
    sync(); PN.UI.refresh();
  }, true);
})(window.PN = window.PN || {});
