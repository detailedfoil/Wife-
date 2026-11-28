/* Pikku Norppa: British DLC, mini games (28 Nov 2026): the real Dave in the games.
   The first stand-in (PN.Person) looked nothing like him, so while the DLC is on the games that need the player use Dave's own
   model (art/geezer/dave.glb, the same one as the lounge) with his own skin. DaveActor has the same handful of calls as PN.Person
   and PN.Seal: g, shadow, heading, freeY, update, gesture, setStage, setWear, applyScale. He is posed in code, bone by bone, like
   in the lounge: standing for Keepy Uppies, sitting for the bus. Bystanders stay PN.Person. */
(function (PN) {
  'use strict';
  if (!PN.Theme || !PN.Theme.geezer || !PN.loadGLB) return;
  const T = window.THREE, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const STAND = [['LeftArm', Z, -0.5], ['RightArm', Z, 0.5], ['LeftForeArm', X, -0.18], ['RightForeArm', X, -0.18]];
  const SIT = [['LeftUpLeg', X, -1.25], ['RightUpLeg', X, -1.25], ['LeftUpLeg', Y, 0.3], ['RightUpLeg', Y, -0.3],
    ['LeftLeg', X, 1.05], ['RightLeg', X, 1.05], ['Spine', X, -0.12],
    ['LeftArm', Z, -0.55], ['RightArm', Z, 0.55], ['LeftForeArm', X, -1.4], ['RightForeArm', X, -1.4]];
  const TRAY = [['LeftArm', Z, -0.3], ['RightArm', Z, 0.3], ['LeftArm', X, -1.05], ['RightArm', X, -1.05], ['LeftForeArm', X, -0.95], ['RightForeArm', X, -0.95]];
  const CHEER = [['Spine1', X, 0.13], ['Spine2', X, -0.2], ['LeftShoulder', Z, 0.4], ['RightShoulder', Z, -0.43], ['LeftArm', Z, 1.68], ['RightArm', Z, -1.76],
    ['LeftForeArm', X, -0.68], ['RightForeArm', X, -0.57]];
  // Swimming front crawl, lying flat: arms in close, chin up to see where he's going. The game tips him over; the arms windmill.
  const SWIM = [['LeftArm', Z, -0.62], ['RightArm', Z, 0.62], ['LeftForeArm', X, -0.12], ['RightForeArm', X, -0.12], ['Neck', X, -0.35], ['Head', X, -0.55]];
  let model = null, loading = null;
  const qa = new T.Quaternion(), qb = new T.Quaternion(), qm = new T.Quaternion(), va = new T.Vector3();

  function prepare(g) {
    g.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.frustumCulled = false;
      if (o.isSkinnedMesh && o.parent.name === 'Dave' && PN.Geezer3D && PN.Geezer3D.paintDave) PN.Geezer3D.paintDave(o);
      else if (!o.isSkinnedMesh && o.material.map) {
        o.material.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb, 0.60);\n#include <opaque_fragment>'); };
      }
    });
    g.restQ = {}; for (const k in g.bones) g.restQ[k] = g.bones[k].quaternion.clone();
    return g;
  }
  function load() { return loading || (loading = PN.loadGLB('art/geezer/dave.glb').then((g) => (model = prepare(g)))); }
  load();   // start fetching now; the file is cached from the lounge anyway

  class DaveActor {
    constructor(opts) {
      opts = opts || {};
      this.isDave = true; this.stand = !!opts.stand; this.tray = opts.pose === 'tray'; this.swim = opts.pose === 'swim'; this.stage = 0; this.grow = 1; this.baseScale = 1; this.heading = 0; this.freeY = false; this.worn = {}; this.wornId = {};
      this.g = new T.Group(); this.sq = new T.Group(); this.g.add(this.sq);
      this.shadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
      this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.01; this.shadow.scale.set(1, 1, 1); this.g.add(this.shadow);
      this.attached = false; this.gest = null; this.size = 1.75;
      if (model) this.attach(model); else load().then((m) => this.attach(m));
    }
    attach(m) {
      if (m.parent) m.parent.remove(m);
      this.model = m; this.sq.add(m);
      m.scale.setScalar(this.stand ? 1.04 : 1); m.position.set(0, 0, 0); this.attached = true;
    }
    setStage() {} setAppearance() {} setWear() {} setDirt() {} setMood() {} applyScale() {} halt() {} dispose() {}
    place(x, y, z, h) { this.g.position.set(x, y, z); if (h != null) { this.heading = h; this.g.rotation.y = h; } }
    gesture(name, force) {
      const dur = { stroke: 0.5, header: 0.42, slip: 1.0, bonk: 1.1, catch: 0.3, happy: 1.3, cheer: 1.3, nod: 0.7, no: 0.9, boop: 0.45, hop: 0.6, sad: 2.0 }[name] || 1;
      if (this.gest && !force) return;
      this.gest = { name, t: 0, dur };
    }
    /* Where the top of his head is, in world space. */
    headTop(out) {
      if (!this.model) return out.set(this.g.position.x, 1.75, this.g.position.z);
      this.model.updateWorldMatrix(true, true);
      this.model.bones['mixamorig:Head'].getWorldPosition(out);
      out.y += 0.2 * (this.model.getWorldScale(va).x);
      return out;
    }
    turn(name, axis, ang) {
      const b = this.model.bones['mixamorig:' + name]; if (!b || !ang) return;
      b.parent.getWorldQuaternion(qa);
      va.fromArray(axis).applyQuaternion(qm).applyQuaternion(qa.invert()).normalize();
      b.quaternion.premultiply(qb.setFromAxisAngle(va, ang));
    }
    pose(list, k) { if (k) for (const p of list) this.turn(p[0], p[1], p[2] * k); }
    shuffle(dt, velocity) {
      // A quick step out, then draw the trailing foot in. Reverse the cycle when Dave changes direction.
      const speed = Math.abs(velocity);
      this.stepWeight = PN.U.damp(this.stepWeight || 0, Math.min(1, speed / 1.6), 16, dt);
      if (this.stepWeight < 0.005) { this.stepPhase = 0; return; }
      this.stepPhase = (this.stepPhase || 0) + Math.sign(velocity) * Math.min(speed * 7, 17) * dt;
      const stride = Math.sin(this.stepPhase) * this.stepWeight;
      const lift = Math.cos(this.stepPhase) * this.stepWeight;
      for (const side of ['Left', 'Right']) {
        const sign = side === 'Left' ? 1 : -1;
        const reach = sign * (0.12 * this.stepWeight + 0.27 * stride);
        const bend = Math.max(0, sign * lift);
        this.turn(side + 'UpLeg', Z, reach);
        this.turn(side + 'UpLeg', X, -0.52 * bend);
        this.turn(side + 'Leg', X, 1.05 * bend);
        this.turn(side + 'Foot', X, -0.52 * bend);
        this.turn(side + 'Foot', Z, -reach);
        this.turn(side + 'Arm', Z, -sign * 0.12 * this.stepWeight + 0.08 * stride);
      }
      this.turn('Spine1', Z, -0.045 * stride);
    }
    update(dt, t, lateralVelocity) {
      const m = this.model; if (!m) return;
      for (const k in m.bones) m.bones[k].quaternion.copy(m.restQ[k]);
      this.g.updateMatrixWorld(true); m.getWorldQuaternion(qm);
      let lean = 0, hop = 0, roll = 0, swing = 0, cheer = 0, nod = 0, stroke = 0;
      if (this.gest) {
        const g = this.gest, k = g.t / g.dur, e = Math.sin(Math.min(1, k) * Math.PI);
        if (g.name === 'header') {
          lean = k < 0.3 ? -0.32 * (k / 0.3) : 0.4 * Math.sin(Math.min(1, (k - 0.3) / 0.7) * Math.PI) - 0.32 * Math.max(0, 1 - (k - 0.3) / 0.25);
          hop = Math.sin(Math.min(1, k) * Math.PI) * 0.16; swing = e * 0.5;
        } else if (g.name === 'bonk') { roll = Math.sin(k * 9) * 0.28 * (1 - k); lean = -e * 0.35; hop = e * 0.05; swing = e * 0.4; }
        else if (g.name === 'catch') { lean = e * 0.18; hop = e * 0.05; }
        else if (g.name === 'slip') { roll = e * 0.7; lean = -e * 0.5; hop = e * 0.08; swing = e * 1.2; }
        else if (g.name === 'happy' || g.name === 'cheer') cheer = e;
        else if (g.name === 'nod') nod = e;
        else if (g.name === 'hop' || g.name === 'boop') hop = e * 0.08;
        else if (g.name === 'stroke') stroke = e;
        g.t += dt; if (g.t >= g.dur) this.gest = null;
      }
      if (this.swim) {
        this.pose(SWIM, 1);
        const kick = Math.sin(t * (9 + stroke * 6)) * (0.22 + stroke * 0.15);
        this.turn('LeftUpLeg', X, kick); this.turn('RightUpLeg', X, -kick); this.turn('LeftLeg', X, 0.25 + kick * 0.6); this.turn('RightLeg', X, 0.25 - kick * 0.6);
        this.crawl = (this.crawl || 0) + dt * (3.2 + stroke * 9);
        this.turn('LeftArm', X, this.crawl % (Math.PI * 2)); this.turn('RightArm', X, (this.crawl + Math.PI) % (Math.PI * 2));
        if (roll) this.turn('Spine1', Z, roll);
        this.sq.position.y = 0; return;
      }
      this.pose(this.stand ? (this.tray ? TRAY : STAND) : SIT, 1);
      if (typeof lateralVelocity === 'number' || this.stepWeight > 0.005) this.shuffle(dt, lateralVelocity || 0);
      const br = Math.sin(t * 1.7) * 0.02; this.turn('Spine2', X, br);
      if (lean) { this.turn('Spine', X, lean * 0.3); this.turn('Spine1', X, lean * 0.35); this.turn('Spine2', X, lean * 0.35); this.turn('Head', X, -lean * 0.3); }
      if (roll) this.turn('Spine1', Z, roll);
      if (swing) { this.turn('LeftArm', Z, swing); this.turn('RightArm', Z, -swing); }
      this.pose(CHEER, cheer); if (nod) { this.turn('Spine1', X, nod * 0.1); this.turn('Head', X, nod * 0.3); }
      this.sq.position.y = hop;
    }
    /* Sit him on a bus seat: the rig is the seat, 1 unit across. Scales and places him so he fills it. */
    fitSeat(rig) {
      this.attach(this.model || model);
      rig.scale.setScalar(0.5); this.g.position.set(0, -0.62, 0.08); this.g.rotation.y = Math.PI;
    }
  }
  PN.DaveActor = DaveActor;

  /* When a game ends the shore (the seal's home) used to flash up for up to half a second before the lounge came back, because the
     lounge overlay only checks twice a second. For a moment after any game ends, put the lounge back on screen straight away. */
  let wasActive = false, endedAt = 0;
  setInterval(() => {
    const W = PN.World, v = PN.Geezer3D;
    if (PN.Games && PN.Games.active) { wasActive = true; endedAt = 0; return; }
    if (!wasActive || !W || !v || !v.view) return;
    if (!endedAt) endedAt = performance.now();
    if (!W.override) W.override = v.view;
    if (performance.now() - endedAt > 2500) wasActive = false;
  }, 30);
})(window.PN = window.PN || {});
