/* Pikku Norppa: British DLC, mini games (28 Nov 2026): a cartoon bloke that stands in for the seal.
   The games draw the seal with PN.Seal, a big class with lots of seal-only parts. PN.Person is a small stand-in with the same
   handful of calls the games make (g, shadow, heading, freeY, update, gesture, setStage, setWear, applyScale, place, moveTo),
   built from simple shapes. It sits on a seat facing +z, like the seal does. A game picks it with PN.Avatar() while the British
   DLC is on, so the games themselves only change in the one line that makes their character.
   Looks: 0 flat cap bloke, 1 nan in a bobble hat, 2 builder in a hard hat, and 'dave' (bald, vest, joggers: the player). */
(function (PN) {
  'use strict';
  if (!PN.Theme || !PN.Theme.geezer) return;
  const T = window.THREE, TAU = Math.PI * 2;
  const mats = {};
  const mat = (c, o) => { const k = c + JSON.stringify(o || ''); return mats[k] || (mats[k] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85 }, o || {}))); };
  const geos = {};
  const geo = (k, f) => geos[k] || (geos[k] = f());
  const part = (g, m, x, y, z, sx, sy, sz) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx || 1, sy || 1, sz || 1); o.castShadow = true; return o; };
  const ball = () => geo('ball', () => new T.SphereGeometry(1, 16, 12));
  const cyl = () => geo('cyl', () => new T.CylinderGeometry(1, 1, 1, 16));
  const box = () => geo('box', () => new T.BoxGeometry(1, 1, 1));
  const cone = () => geo('cone', () => new T.ConeGeometry(1, 1, 16));
  const SKIN = 0xf0b48e, DAVE = 0xf2b08a;

  /* the three bystanders and Dave: [skin, top, trousers, shoes] */
  const LOOKS = [
    { skin: 0xe8a888, top: 0x4a5a6a, legs: 0x2a2f3a, shoe: 0x1a1a1a, hat: 'cap', hatc: 0x8a6a48 },
    { skin: 0xf2c0a0, top: 0x8a4a9a, legs: 0x5a3a6a, shoe: 0x4a2a2a, hat: 'bobble', hatc: 0xc8282e, specs: true, bag: 0x3a8a5a },
    { skin: 0xd89878, top: 0xf2c418, legs: 0x3a4a6a, shoe: 0x6a4a2a, hat: 'hard', hatc: 0xf2f2f2, vest: true },
  ];
  LOOKS.keepy = { skin: DAVE, top: 0xc82a2a, legs: 0xf4f4f4, shorts: 0xf4f4f4, sock: 0xc82a2a, shoe: 0x1a1a1a, hat: null, belly: true, stubble: true };
  LOOKS.dave = { skin: DAVE, top: 0xf6f4ec, legs: 0x8a8d96, shoe: 0xf4f4f4, hat: null, vest: false, belly: true, stubble: true };

  class Person {
    constructor(opts) {
      opts = opts || {};
      this.isPerson = true;
      this.look = LOOKS[opts.look == null ? (opts.stage || 0) % 3 : opts.look] || LOOKS[0];
      this.stage = opts.stage || 0; this.grow = 1; this.baseScale = 1; this.heading = 0; this.freeY = false;
      this.seed = Math.random() * 100; this.worn = {}; this.wornId = {};
      this.g = new T.Group();
      this.stand = !!opts.stand;
      this.sq = new T.Group(); this.g.add(this.sq);
      this.up = new T.Group(); this.sq.add(this.up);                          // everything above the hips: it leans for a header
      this.up.position.y = this.stand ? 0.46 : 0;
      this.shadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
      this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.01; this.shadow.scale.set(1.1, 1.1, 1); this.g.add(this.shadow);
      this.build();
    }
    build() {
      const L = this.look, sk = mat(L.skin), top = mat(L.top), legs = mat(L.legs), shoe = mat(L.shoe);
      const belly = L.belly ? 1.25 : 1;
      // seated: bum at y 0.3, torso up to 0.95, head on top; legs go forward (+z) then down
      this.torso = part(cyl(), top, 0, 0.62, 0, 0.3 * belly, 0.62, 0.22 * belly);
      this.up.add(this.torso);
      if (L.belly) { const b = part(ball(), top, 0, 0.5, 0.1, 0.38, 0.3, 0.3); this.up.add(b); }
      if (L.vest) this.up.add(part(cyl(), mat(0xff8a1a), 0, 0.62, 0.001, 0.31, 0.2, 0.225));
      this.head = new T.Group(); this.head.position.set(0, 1.08, 0.02); this.up.add(this.head);
      this.head.add(part(ball(), sk, 0, 0, 0, 0.22, 0.25, 0.22));
      this.head.add(part(ball(), sk, 0, -0.02, 0.2, 0.06, 0.07, 0.06));                 // nose
      [-1, 1].forEach((s) => {
        this.head.add(part(ball(), mat(0xffffff), s * 0.08, 0.04, 0.19, 0.04, 0.045, 0.03), part(ball(), mat(0x1a1a1a), s * 0.08, 0.04, 0.215, 0.018, 0.02, 0.01));
        this.head.add(part(ball(), sk, s * 0.22, -0.02, 0, 0.04, 0.06, 0.03));            // ears
        if (L.specs) this.head.add(part(new T.TorusGeometry(1, 0.12, 6, 16), mat(0x1a1a1a), s * 0.085, 0.04, 0.2, 0.06, 0.06, 0.06));
      });
      this.head.add(part(box(), mat(0x6a2a2a), 0, -0.1, 0.19, 0.08, 0.012, 0.02));         // mouth
      if (L.stubble) this.head.add(part(ball(), mat(0x9a7a64, { transparent: true, opacity: 0.55 }), 0, -0.1, 0.07, 0.19, 0.12, 0.17));
      if (L.hat === 'cap') this.head.add(part(ball(), mat(L.hatc), 0, 0.15, 0.01, 0.235, 0.1, 0.24), part(ball(), mat(L.hatc), 0, 0.12, 0.2, 0.2, 0.025, 0.12));
      if (L.hat === 'bobble') this.head.add(part(ball(), mat(L.hatc), 0, 0.14, 0, 0.235, 0.15, 0.235), part(ball(), mat(0xf6f4ec), 0, 0.3, 0, 0.06, 0.06, 0.06), part(cyl(), mat(0xf6f4ec), 0, 0.1, 0, 0.24, 0.035, 0.24));
      if (L.hat === 'hard') this.head.add(part(ball(), mat(0xf2c418), 0, 0.14, 0, 0.24, 0.14, 0.24), part(cyl(), mat(0xf2c418), 0, 0.1, 0.06, 0.28, 0.02, 0.28));
      this.armL = new T.Group(); this.armR = new T.Group();
      [[this.armL, 1], [this.armR, -1]].forEach(([a, s]) => {
        a.position.set(s * 0.33 * (L.belly ? 1.2 : 1), 0.86, 0);
        a.add(part(cyl(), top, 0, -0.16, 0.03, 0.055, 0.34, 0.055), part(ball(), sk, 0, -0.34, 0.06, 0.06, 0.06, 0.06));
        a.rotation.x = this.stand ? 0.05 : -0.35; a.rotation.z = s * (this.stand ? 0.12 : 0.15); this.up.add(a);
      });
      if (this.stand) {
        [-1, 1].forEach((s) => {
          this.sq.add(part(cyl(), L.shorts ? sk : legs, s * 0.12, 0.29, 0, 0.09, 0.62, 0.09), part(box(), shoe, s * 0.12, 0.03, 0.06, 0.12, 0.07, 0.22));
          if (L.shorts) this.sq.add(part(cyl(), mat(L.shorts), s * 0.12, 0.5, 0, 0.115, 0.26, 0.115));
          if (L.sock) this.sq.add(part(cyl(), mat(L.sock), s * 0.12, 0.14, 0, 0.1, 0.26, 0.1));
        });
        this.sq.add(part(box(), L.shorts ? mat(L.shorts) : legs, 0, 0.58, 0, 0.3, 0.14, 0.2));
      } else {
        [-1, 1].forEach((s) => {
          const thigh = part(cyl(), legs, s * 0.12, 0.3, 0.2, 0.09, 0.42, 0.09); thigh.rotation.x = Math.PI / 2; this.sq.add(thigh);
          this.sq.add(part(cyl(), legs, s * 0.12, 0.17, 0.4, 0.09, 0.3, 0.09));
          this.sq.add(part(box(), shoe, s * 0.12, 0.03, 0.46, 0.12, 0.07, 0.2));
        });
        if (L.bag) this.sq.add(part(box(), mat(L.bag), 0.0, 0.3, 0.52, 0.22, 0.2, 0.1));
        this.sq.add(part(box(), legs, 0, 0.28, -0.02, 0.28, 0.1, 0.26));                     // bum
      }
      this.sq.traverse((o) => { if (o.isMesh) o.userData.person = true; });
    }
    setStage() {}
    setAppearance() {}
    setWear() {}                       // Dave's cosmetics are fixed to his own model, not to this stand-in
    applyScale() { this.g.scale.setScalar(this.baseScale * this.grow); }
    setDirt() {}
    setMood() {}
    place(x, y, z, h) { this.g.position.set(x, y, z); if (h != null) { this.heading = h; this.g.rotation.y = h; } }
    gesture(name, force) {
      const dur = { happy: 1.3, cheer: 1.3, clap: 1.2, wave: 1.4, nod: 0.7, no: 0.9, hop: 0.6, boop: 0.45, sad: 2.0, shake: 0.9, header: 0.42, slip: 1.0 }[name] || 1;
      if (this.gest && !force) return;
      this.gest = { name, t: 0, dur };
    }
    halt() {}
    dispose() {}
    update(dt, t) {
      const br = Math.sin(t * 2 + this.seed) * 0.012;
      this.sq.scale.set(1, 1 + br, 1);
      let nod = 0, up = 0, hop = 0, shake = 0, lean = 0, swing = 0, roll = 0;
      if (this.gest) {
        const g = this.gest, k = g.t / g.dur, e = Math.sin(Math.min(1, k) * Math.PI);
        if (g.name === 'nod') nod = e * 0.3;
        else if (g.name === 'happy' || g.name === 'cheer' || g.name === 'clap' || g.name === 'wave') { up = e; hop = Math.abs(Math.sin(k * 8)) * 0.04 * e; }
        else if (g.name === 'no' || g.name === 'shake') shake = Math.sin(k * 14) * 0.3 * (1 - k);
        else if (g.name === 'hop' || g.name === 'boop') hop = e * 0.08;
        else if (g.name === 'sad') nod = e * 0.4;
        else if (g.name === 'header') {        // wind back, snap forward into the ball, settle; a little hop on the way
          lean = k < 0.3 ? -0.28 * (k / 0.3) : 0.34 * Math.sin(Math.min(1, (k - 0.3) / 0.7) * Math.PI) - 0.28 * Math.max(0, 1 - (k - 0.3) / 0.25);
          hop = Math.sin(Math.min(1, k) * Math.PI) * 0.18; swing = Math.sin(k * Math.PI) * 0.7;
        }
        else if (g.name === 'slip') { roll = Math.sin(k * Math.PI) * 0.9; lean = -Math.sin(k * Math.PI) * 0.5; hop = Math.sin(k * Math.PI) * 0.1; }
        g.t += dt; if (g.t >= g.dur) this.gest = null;
      }
      this.head.rotation.x = nod; this.head.rotation.y = shake;
      this.up.rotation.x = lean; this.up.rotation.z = roll;
      const rest = this.stand ? 0.05 : -0.35;
      this.armL.rotation.x = rest - up * 2.2 - swing; this.armR.rotation.x = rest - up * 2.2 - swing;
      this.sq.position.y = hop;
    }
  }
  Person.LOOKS = LOOKS;
  PN.Person = Person;
  /* the character a game should draw: Dave's lookalike for the player (look 'dave'), a bystander otherwise */
  PN.Avatar = (opts) => ((opts && (opts.look === 'dave' || opts.look === 'keepy') && PN.DaveActor) ? new PN.DaveActor(opts) : new Person(opts));
})(window.PN = window.PN || {});
