/* Pikku Norppa: British DLC, stage 4 (28 Nov 2026): things for Dave's house.
   While the British DLC theme is on (theme.js), the seal's things for the shore become things for Dave's lounge: a lava lamp,
   fairy lights, a Staffie, a dartboard, a paddling pool and so on. Every item keeps its id, price and shop, so buying and
   putting things out work exactly as before; only the names, notes and shop pictures change. Whatever Dave has put out is
   built here from simple shapes and stood in its own spot in the lounge (geezer-3d.js exposes the scene). On a tall screen
   the camera steps back a little when things stand out at the sides, so they stay in view. */
(function (PN) {
  'use strict';
  if (!PN.Theme || !PN.Theme.geezer) return;

  /* id: [emoji, picture background, English name, Finnish name, English note, Finnish note] */
  const DECOR = {
    cookie: ['🍪', '#e8c890', 'Cookie', 'Keksi', 'A biscuit the size of a dinner plate. Dave is saving it. For about ten minutes.', 'Lautasen kokoinen keksi. Dave säästää sitä. Noin kymmenen minuuttia.'],
    naali: ['🐈', '#f0c090', 'Ginger tom', 'Punainen kollikissa', 'Sleeps on the back of the chair. Belongs to next door, apparently.', 'Nukkuu nojatuolin selkänojalla. Kuuluu kuulemma naapurille.'],
    janis: ['🐇', '#e0d8d0', 'Pet rabbit', 'Lemmikkikani', 'Called Gary. Eats the carpet.', 'Nimeltään Gary. Syö mattoa.'],
    orava: ['🐹', '#f0d8a8', 'Hamster', 'Hamsteri', 'Runs all night on a squeaky wheel. Dave sleeps through it.', 'Juoksee koko yön narisevassa pyörässä. Dave nukkuu sen läpi.'],
    siili: ['🐢', '#c8d8a8', 'Tortoise', 'Kilpikonna', 'Older than Dave. Faster than Dave.', 'Vanhempi kuin Dave. Nopeampi kuin Dave.'],
    saukko: ['🐕', '#e0c8b0', 'Staffie', 'Staffi', 'Looks hard. Is scared of the hoover.', 'Näyttää kovalta. Pelkää imuria.'],
    sorsa: ['🐦', '#c8e0f0', 'Budgie', 'Undulaatti', 'Can say "put the kettle on". Nothing else.', 'Osaa sanoa "keitä teetä". Ei muuta.'],
    ankanpoikaset: ['🐠', '#b8d8f0', 'Goldfish bowl', 'Kultakalamalja', 'Won at the fair in 2009. Still going.', 'Voitettu tivolista vuonna 2009. Yhä hengissä.'],
    rahi: ['🟫', '#c8a888', 'Pouffe', 'Rahi', 'For his feet. Or his tea. Or his feet and his tea.', 'Jaloille. Tai teelle. Tai jaloille ja teelle.'],
    piknikkori: ['🧊', '#c8e0e8', 'Cool box', 'Kylmälaukku', 'Full of fizzy pop for the big match.', 'Täynnä limsaa isoa ottelua varten.'],
    lantern: ['🫧', '#e8b8e0', 'Lava lamp', 'Laavalamppu', 'Blobs go up, blobs come down. Better than the telly.', 'Möykyt nousevat, möykyt laskevat. Parempi kuin telkkari.'],
    lumilyhty: ['🪨', '#f0c8a8', 'Salt lamp', 'Suolalamppu', 'Nan says it cleans the air. It does not.', 'Mummon mukaan se puhdistaa ilman. Ei puhdista.'],
    jaalyhty: ['🪩', '#d8d8e8', 'Disco ball', 'Discopallo', 'For when the footy goes well.', 'Kun futis menee hyvin.'],
    ulkotulet: ['🍟', '#f8d0a0', 'Neon chippy sign', 'Neon-grillikyltti', 'Nicked from the chippy when it closed. Allegedly.', 'Napattu grillistä, kun se meni kiinni. Väitetysti.'],
    lights: ['💡', '#f8e8a0', 'Fairy lights', 'Jouluvalot', 'Up all year round. Half of them work.', 'Ylhäällä ympäri vuoden. Puolet toimii.'],
    tahti: ['⭐', '#f8e098', 'Light-up star', 'Valotähti', 'Glows in the window so the street knows.', 'Hehkuu ikkunassa, jotta koko katu tietää.'],
    matto: ['⚽', '#a8d8a0', 'Footy pitch rug', 'Jalkapallokenttämatto', 'A whole pitch in the lounge. Mind the penalty spot.', 'Koko kenttä olohuoneessa. Varo pilkkua.'],
    sled: ['🚲', '#c8d0e0', 'Exercise bike', 'Kuntopyörä', 'Used twice. Now a coat stand.', 'Käytetty kahdesti. Nyt naulakko.'],
    campfire: ['🔥', '#f8b890', 'Electric fire', 'Sähkötakka', 'Fake coal, real warmth, huge bill.', 'Feikkihiiltä, oikeaa lämpöä, valtava lasku.'],
    pilkki: ['🎣', '#b8d8d0', 'Fishing gear', 'Kalastusvehkeet', 'For Sundays at the canal. Has never caught anything.', 'Sunnuntaiksi kanavalle. Ei ole koskaan saanut mitään.'],
    laituri: ['🏋️', '#d0d0d8', 'Weights bench', 'Penkkipunnerrus', 'Bought in January. It is a shelf now.', 'Ostettu tammikuussa. Nyt se on hylly.'],
    teltta: ['⛺', '#d8c8f0', 'Blanket fort', 'Peittolinna', 'Made of every blanket in the house. No girls allowed. Or anyone.', 'Tehty talon kaikista peitoista. Ei pääsyä kenelläkään.'],
    vene: ['🛟', '#f8c8a0', 'Blow-up dinghy', 'Kumivene', 'For the seaside. Lives behind the door until August.', 'Rannalle. Asuu oven takana elokuuhun asti.'],
    palju: ['🏊', '#a8d8f0', 'Paddling pool', 'Kahluuallas', 'A heatwave essential. Indoors, somehow.', 'Hellepäivien välttämättömyys. Jotenkin sisällä.'],
    snowman: ['🎮', '#c8c8e8', 'Games console', 'Pelikonsoli', 'One more game. One more game.', 'Vielä yksi peli. Vielä yksi peli.'],
    luminorppa: ['🎯', '#e8c8b8', 'Dartboard', 'Tikkataulu', 'The wall around it has seen things.', 'Sen ympärillä oleva seinä on nähnyt kaikenlaista.'],
    iceheart: ['👕', '#c8d8f0', 'Signed footy shirt', 'Nimikoitu futispaita', 'Signed by a player nobody remembers. Framed with pride.', 'Pelaajan nimikirjoitus, jota kukaan ei muista. Kehystetty ylpeänä.'],
    lumilinna: ['🎵', '#f0c8d8', 'Jukebox', 'Jukeboksi', 'Plays one song. Dave loves that song.', 'Soittaa yhtä kappaletta. Dave rakastaa sitä kappaletta.'],
    flag: ['🚩', '#f0b8b8', 'Club flag', 'Seuran lippu', 'Up the Bulldogs! Every Saturday, win or lose.', 'Bulldogit eteenpäin! Joka lauantai, voitti tai hävisi.'],
    kurpitsa: ['🎃', '#f8c890', 'Pumpkin lantern', 'Kurpitsalyhty', 'Carved for Halloween. It is nearly Christmas.', 'Kaiverrettu halloweeniksi. Kohta on joulu.'],
    viirit: ['🎏', '#f8d0c0', 'Bunting', 'Viirinauha', 'Out for every street party. Hangs where the fairy lights go.', 'Esillä joka katujuhlassa. Roikkuu jouluvalojen paikalla.'],
    ilmapallot: ['🎈', '#f8b8c8', 'Balloons', 'Ilmapallot', 'From his birthday. In March.', 'Hänen synttäreiltään. Maaliskuussa.'],
    lahjat: ['🎁', '#f8c8c8', 'Presents', 'Lahjat', 'Wrapped in yesterday\'s paper. Mostly socks.', 'Kääritty eilisen lehteen. Enimmäkseen sukkia.'],
    xmastree: ['🎄', '#b8e0b8', 'Christmas tree', 'Joulukuusi', 'Plastic, tinsel, and a fairy that has seen better days.', 'Muovia, glitteriä ja keiju, joka on nähnyt parempia päiviä.'],
    feeder: ['🦜', '#b8e8c0', 'Parrot', 'Papukaija', 'Learned every word Dave says during the footy.', 'Oppi jokaisen sanan, jonka Dave sanoo futiksen aikana.'],
    joutsen: ['🕊️', '#e0e0e8', 'Pigeon', 'Pulu', 'Comes in through the window for chips. Has a name now: Kevin.', 'Tulee ikkunasta ranskalaisia hakemaan. Sillä on nyt nimi: Kevin.'],
    poro: ['🦌', '#d8c0a8', 'Stag head', 'Hirvenpää', 'Plastic. Wears a party hat at Christmas.', 'Muovia. Pitää jouluna juhlahattua.'],
    tyynyt: ['🛋️', '#e8c8d8', 'Scatter cushions', 'Koristetyynyt', 'Not for sitting on. Nobody knows what they are for.', 'Ei istumista varten. Kukaan ei tiedä, mitä varten.'],
    kynttilat: ['🕯️', '#f8e0b8', 'Scented candles', 'Tuoksukynttilät', '"Fresh Linen". Fighting a losing battle with the socks.', '"Raikas pyykki". Häviää taistelun sukille.'],
    verho: ['🪟', '#f0f0f0', 'Net curtains', 'Pitsiverhot', 'So the neighbours can\'t see in. Dave can see out.', 'Etteivät naapurit näe sisään. Dave näkee ulos.'],
    talja: ['🐑', '#f4f0e8', 'Sheepskin rug', 'Lampaantalja', 'Fluffy, warm, covered in crisps.', 'Pörröinen, lämmin, täynnä sipsejä.'],
    ryijy: ['🟧', '#f0b890', 'Shag pile rug', 'Nukkamatto', 'Orange, from the seventies. Things get lost in it.', 'Oranssi, seitkytluvulta. Siihen katoaa tavaroita.'],
    peitto: ['🧶', '#e8c0e0', 'Nan\'s crochet blanket', 'Mummon virkattu peitto', 'Every colour at once. Warmer than central heating.', 'Kaikki värit kerralla. Lämpimämpi kuin keskuslämmitys.'],
  };
  PN.Theme.pack(DECOR);
  // the three rugs lie in the same place, so putting one down rolls up the other (the same rule as the fairy lights and bunting)
  if (PN.DATA) PN.DATA.DECOR.forEach((d) => { if (d.id === 'matto' || d.id === 'ryijy' || d.id === 'talja') { d.swap = 'rug'; if (PN.items[d.id]) PN.items[d.id].swap = 'rug'; } });

  const G = () => PN.Geezer3D;
  const T = window.THREE, TAU = Math.PI * 2;
  const mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8 }, o || {}));
  const glow = (c, k) => mat(c, { emissive: c, emissiveIntensity: k || 0.9 });
  const mesh = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; o.receiveShadow = true; return o; };
  const sphere = (r, m, x, y, z, sx, sy, sz) => { const o = mesh(new T.SphereGeometry(r, 18, 12), m, x, y, z); o.scale.set(sx || 1, sy || 1, sz || 1); return o; };
  const cyl = (rt, rb, h, m, x, y, z, n) => mesh(new T.CylinderGeometry(rt, rb, h, n || 24), m, x, y, z);
  const box = (w, h, d, m, x, y, z) => mesh(new T.BoxGeometry(w, h, d), m, x, y, z);
  const torus = (r, t, m, x, y, z, arc) => mesh(new T.TorusGeometry(r, t, 10, 28, arc || TAU), m, x, y, z);
  const cone = (r, h, m, x, y, z, n) => mesh(new T.ConeGeometry(r, h, n || 20), m, x, y, z);
  const rot = (o, x, y, z) => { o.rotation.set(x || 0, y || 0, z || 0); return o; };
  const group = (...kids) => { const g = new T.Group(); kids.forEach((k) => g.add(k)); return g; };
  const flat = (w, d, m, y) => rot(mesh(new T.PlaneGeometry(w, d), m, 0, y || 0.012, 0), -Math.PI / 2);
  /* A picture painted on a canvas, for rugs, signs and the shirt. */
  const paint = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
  /* A string of things hanging in a sagging line from a to b. */
  const sag = (a, b, n, dip, fn) => { const g = group(); for (let i = 0; i <= n; i++) { const t = i / n; g.add(fn(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * dip, a[2] + (b[2] - a[2]) * t, i)); } return g; };
  const pet = (c, s) => mat(c, { roughness: 0.95 });

  /* Each look is built with its base at 0 and its front towards +z (towards the camera). */
  const LOOKS = {
    cookie: () => { const g = group(rot(cyl(0.26, 0.26, 0.05, mat(0xc89048), 0, 0.025, 0), 0, 0, 0)); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.05 + (i % 3) * 0.06; g.add(sphere(0.025, mat(0x3a2414), Math.cos(a) * r, 0.05, Math.sin(a) * r, 1, 0.5, 1)); } return g; },
    naali: () => { const m = pet(0xe08a3a), g = group(sphere(0.2, m, 0, 0.12, 0, 1.3, 0.6, 1), sphere(0.1, m, 0.24, 0.16, 0.04), cone(0.035, 0.07, m, 0.21, 0.27, 0.04), cone(0.035, 0.07, m, 0.29, 0.27, 0.04)); g.add(rot(torus(0.16, 0.035, m, -0.05, 0.1, 0.12, Math.PI), Math.PI / 2, 0, 0.3)); [0.2, 0.28].forEach((x) => g.add(sphere(0.012, mat(0x1a1a1a), x, 0.17, 0.13))); return g; },
    janis: () => { const m = pet(0xd8cfc4); return group(sphere(0.14, m, 0, 0.13, 0, 1, 0.85, 1.25), sphere(0.08, m, 0, 0.24, 0.13), rot(sphere(0.03, m, -0.03, 0.36, 0.11, 1, 3, 0.6), 0, 0, 0.15), rot(sphere(0.03, m, 0.03, 0.36, 0.11, 1, 3, 0.6), 0, 0, -0.15), sphere(0.04, mat(0xffffff), 0, 0.12, -0.17), sphere(0.012, mat(0xd07080), 0, 0.24, 0.21)); },
    orava: () => { const wire = mat(0xc8c8d0, { metalness: 0.6, roughness: 0.3, wireframe: true }), g = group(box(0.6, 0.05, 0.36, mat(0x3a7ac8), 0, 0.025, 0), box(0.58, 0.34, 0.34, wire, 0, 0.22, 0));
      g.add(rot(torus(0.1, 0.012, mat(0xe85a3a), 0.15, 0.16, 0), 0, 0, 0), sphere(0.06, pet(0xe8b878), -0.1, 0.09, 0.04, 1.2, 0.85, 1)); return g; },
    siili: () => { const g = group(sphere(0.16, mat(0x6a7a3a, { roughness: 0.6 }), 0, 0.08, 0, 1, 0.6, 1.2), sphere(0.05, pet(0x9aa070), 0, 0.08, 0.22, 1, 0.9, 1.3)); [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([a, b]) => g.add(cyl(0.03, 0.03, 0.06, pet(0x9aa070), a * 0.11, 0.03, b * 0.12))); return g; },
    saukko: () => { const m = pet(0x8a6a50), w = pet(0xf2ece4), g = group(sphere(0.2, m, 0, 0.3, 0, 1, 0.85, 1.3), sphere(0.15, m, 0, 0.5, 0.25, 1.15, 1, 1), sphere(0.09, w, 0, 0.44, 0.38, 1.2, 0.8, 1), sphere(0.11, w, 0, 0.27, 0.16, 1, 1, 0.6));
      [[-0.1, 0.12], [0.1, 0.12], [-0.1, -0.15], [0.1, -0.15]].forEach(([x, z]) => g.add(cyl(0.045, 0.045, 0.2, m, x, 0.1, z))); [-1, 1].forEach((s) => { g.add(rot(sphere(0.05, m, s * 0.12, 0.62, 0.2, 0.6, 1, 0.4), 0, 0, -s * 0.5)); g.add(sphere(0.018, mat(0x1a1a1a), s * 0.06, 0.53, 0.38)); }); g.add(sphere(0.03, mat(0x1a1a1a), 0, 0.47, 0.47)); return g; },
    sorsa: () => { const m = mat(0x8a5a2a), g = group(cyl(0.12, 0.12, 0.03, m, 0, 0.015, 0), cyl(0.012, 0.012, 1.1, m, 0, 0.55, 0), cyl(0.18, 0.18, 0.02, mat(0xe0e0e8, { metalness: 0.6, roughness: 0.3 }), 0, 1.12, 0));
      g.add(mesh(new T.SphereGeometry(0.18, 16, 10, 0, TAU, 0, Math.PI / 2), mat(0xd8d8e0, { metalness: 0.6, roughness: 0.3, wireframe: true }), 0, 1.12, 0)); g.add(sphere(0.05, mat(0x6ac84a), 0, 1.18, 0.02, 1, 1.3, 1), sphere(0.03, mat(0xf2e050), 0, 1.25, 0.04)); g.scale.setScalar(1.0); return g; },
    ankanpoikaset: () => { const g = group(sphere(0.15, mat(0xc8e8ff, { transparent: true, opacity: 0.45, roughness: 0.05 }), 0, 0.14, 0, 1, 0.9, 1), sphere(0.13, mat(0x5ab0e8, { transparent: true, opacity: 0.5 }), 0, 0.11, 0, 1, 0.6, 1)); g.add(sphere(0.035, glow(0xf28a1a, 0.4), 0.03, 0.13, 0.02, 1.4, 0.9, 0.6)); return g; },
    rahi: () => group(cyl(0.26, 0.26, 0.36, mat(0x8a3a3a, { roughness: 1 }), 0, 0.18, 0), cyl(0.24, 0.26, 0.04, mat(0xa04848, { roughness: 1 }), 0, 0.38, 0), rot(torus(0.25, 0.015, mat(0x6a2a2a), 0, 0.2, 0), Math.PI / 2, 0, 0)),
    piknikkori: () => group(box(0.55, 0.34, 0.36, mat(0x2a7ac8), 0, 0.17, 0), box(0.57, 0.08, 0.38, mat(0xf4f4f0), 0, 0.37, 0), rot(torus(0.12, 0.015, mat(0xf4f4f0), 0, 0.41, 0, Math.PI), 0, 0, 0)),
    lantern: () => { const g = group(cone(0.08, 0.12, mat(0x8a8a98, { metalness: 0.7 }), 0, 0.06, 0), cyl(0.06, 0.09, 0.3, mat(0xff60b0, { emissive: 0xc02870, emissiveIntensity: 0.6, transparent: true, opacity: 0.85 }), 0, 0.27, 0), cone(0.06, 0.08, mat(0x8a8a98, { metalness: 0.7 }), 0, 0.46, 0));
      [[0.02, 0.22, 0.03], [-0.02, 0.32, 0.03]].forEach((p) => g.add(sphere(p[2], glow(0xffd040), p[0], p[1], 0.01))); return g; },
    lumilyhty: () => group(box(0.1, 0.03, 0.1, mat(0x5a3a2a), 0, 0.015, 0), rot(sphere(0.09, glow(0xff9060, 0.7), 0, 0.12, 0, 1, 1.2, 0.9), 0.2, 0.4, 0.1)),
    jaalyhty: () => { const g = group(cyl(0.004, 0.004, 0.8, mat(0x888888), 0, 0.4, 0), sphere(0.17, mat(0xd8d8e8, { metalness: 0.35, roughness: 0.25, flatShading: true, emissive: 0x6a6a80, emissiveIntensity: 0.5 }), 0, -0.05, 0)); g.children[1].geometry = new T.IcosahedronGeometry(0.17, 2); return g; },
    ulkotulet: () => { const t = paint(256, 128, (c, w, h) => { c.fillStyle = '#1a1a22'; c.fillRect(0, 0, w, h); c.font = 'bold 70px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#ffd040'; c.shadowBlur = 18; c.fillStyle = '#fff2a0'; c.fillText('CHIPS', w / 2, h / 2 + 4); });
      return group(box(0.82, 0.42, 0.04, mat(0x1a1a22), 0, 0, 0), mesh(new T.PlaneGeometry(0.78, 0.38), new T.MeshBasicMaterial({ map: t, toneMapped: false }), 0, 0, 0.022)); },
    lights: () => sag([-3.6, 0, 0], [3.6, 0, 0], 40, 0.18, (x, y, z, i) => sphere(0.035, glow([0xff4040, 0x40c040, 0x4080ff, 0xffd040][i % 4], i % 7 === 3 ? 0.05 : 1.1), x, y, z)),
    tahti: () => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? 0.1 : 0.24; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return group(mesh(new T.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }), glow(0xffd040, 1.1), 0, 0, 0)); },
    matto: () => { const t = paint(256, 160, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#3a9a3a' : '#48aa44'; c.fillRect(i * w / 8, 0, w / 8, h); } c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeRect(8, 8, w - 16, h - 16); c.beginPath(); c.moveTo(w / 2, 8); c.lineTo(w / 2, h - 8); c.stroke(); c.beginPath(); c.arc(w / 2, h / 2, 22, 0, TAU); c.stroke(); c.strokeRect(8, h / 2 - 34, 30, 68); c.strokeRect(w - 38, h / 2 - 34, 30, 68); });
      return group(flat(2.0, 1.25, mat(0xffffff, { map: t, roughness: 1 }))); },
    sled: () => { const m = mat(0x3a3a48, { metalness: 0.4 }), g = group(box(0.9, 0.06, 0.12, m, 0, 0.03, 0), rot(box(0.06, 0.8, 0.06, m, 0.2, 0.42, 0), 0, 0, -0.3), rot(box(0.06, 0.7, 0.06, m, -0.25, 0.38, 0), 0, 0, 0.25), box(0.22, 0.06, 0.16, mat(0x1a1a1a), -0.33, 0.75, 0), rot(cyl(0.012, 0.012, 0.4, m, 0.32, 0.88, 0), Math.PI / 2, 0, 0), rot(cyl(0.16, 0.16, 0.05, m, 0.3, 0.2, 0), Math.PI / 2, 0, 0));
      g.add(rot(box(0.4, 0.5, 0.05, mat(0x5a6a3a, { roughness: 1 }), 0.3, 0.68, 0.06), 0, 0, -0.2)); return g; },
    campfire: () => group(box(0.8, 0.5, 0.26, mat(0xd8d0c0), 0, 0.25, 0), box(0.6, 0.3, 0.05, mat(0x1a1a1a), 0, 0.27, 0.12), ...[-0.18, 0, 0.18].map((x) => sphere(0.08, glow(0xff6a20, 0.9), x, 0.2, 0.14, 1, 0.6, 0.5)), box(0.9, 0.04, 0.32, mat(0x6a4a2a), 0, 0.52, 0)),
    pilkki: () => group(box(0.4, 0.22, 0.24, mat(0x3a7a3a), 0, 0.11, 0), box(0.4, 0.03, 0.24, mat(0x2a5a2a), 0, 0.235, 0), rot(cyl(0.01, 0.018, 1.6, mat(0x2a2a2a), 0.1, 0.8, -0.1), 0, 0, -0.35), rot(cyl(0.04, 0.04, 0.05, mat(0x888898, { metalness: 0.6 }), 0.32, 0.25, -0.08), 0, 0, Math.PI / 2)),
    laituri: () => { const m = mat(0x2a2a30, { metalness: 0.4 }), g = group(box(1.1, 0.08, 0.3, mat(0xc82a2a), 0, 0.42, 0), box(0.06, 0.4, 0.06, m, -0.45, 0.2, 0), box(0.06, 0.4, 0.06, m, 0.45, 0.2, 0), box(0.06, 0.8, 0.06, m, -0.42, 0.4, 0.22), box(0.06, 0.8, 0.06, m, -0.42, 0.4, -0.22));
      g.add(rot(cyl(0.02, 0.02, 1.0, m, -0.42, 0.82, 0), Math.PI / 2, 0, 0)); [-0.42, 0.42].forEach((z) => g.add(rot(cyl(0.12, 0.12, 0.04, m, -0.42, 0.82, z), Math.PI / 2, 0, 0))); g.add(rot(box(0.5, 0.08, 0.3, mat(0x7a6a5a, { roughness: 1 }), 0.15, 0.5, 0), 0, 0.2, 0)); return g; },
    teltta: () => { const g = group(); [[0xc84a4a, -0.3], [0x4a7ac8, 0.3]].forEach(([c, x]) => g.add(rot(box(0.9, 0.02, 1.2, mat(c, { roughness: 1, side: T.DoubleSide }), x, 0.45, 0), 0, 0, x < 0 ? 0.9 : -0.9)));
      g.add(rot(box(0.03, 0.9, 0.03, mat(0x8a5a2a), 0, 0.45, 0.55), 0, 0, 0), rot(box(0.03, 0.9, 0.03, mat(0x8a5a2a), 0, 0.45, -0.55), 0, 0, 0), flat(1.4, 1.2, mat(0xe8d8a8, { roughness: 1 }), 0.015)); g.add(sphere(0.12, mat(0xf2e8d0), 0.0, 0.1, 0.3, 1.4, 0.6, 1)); return g; },
    vene: () => { const m = mat(0xf2c41a, { roughness: 0.5 }), g = group(rot(torus(0.36, 0.11, m, 0, 0.11, 0), Math.PI / 2, 0, 0), flat(0.6, 0.6, mat(0x2a6ac8), 0.03)); g.children[0].scale.set(1, 1.5, 1); g.rotation.x = -1.2; g.position.y = 0.0; return group(g); },
    palju: () => group(rot(torus(0.55, 0.11, mat(0x3a9ae8, { roughness: 0.5 }), 0, 0.11, 0), Math.PI / 2, 0, 0), rot(torus(0.55, 0.11, mat(0xf2f2f2, { roughness: 0.5 }), 0, 0.31, 0), Math.PI / 2, 0, 0), cyl(0.58, 0.58, 0.02, mat(0x7ad0f8, { transparent: true, opacity: 0.8, roughness: 0.05 }), 0, 0.3, 0), sphere(0.08, mat(0xf8d020), 0.2, 0.34, 0.1)),
    snowman: () => group(box(0.42, 0.08, 0.3, mat(0x1a1a20), 0, 0.04, 0), box(0.18, 0.03, 0.11, mat(0x2a2a30), 0.3, 0.015, 0.25), sphere(0.03, glow(0x40a0ff), 0.12, 0.085, 0.14), rot(cyl(0.008, 0.008, 0.6, mat(0x1a1a1a), -0.05, 0.02, 0.4), Math.PI / 2, 0, 0.4)),
    luminorppa: () => { const g = group(); [[0.25, 0x1a1a1a], [0.21, 0xc82a2a], [0.16, 0x2a8a3a], [0.11, 0xf2e8d0], [0.05, 0xc82a2a], [0.02, 0x2a8a3a]].forEach(([r, c], i) => g.add(rot(cyl(r, r, 0.03 + i * 0.004, mat(c), 0, 0, 0.0), Math.PI / 2, 0, 0)));
      [[0.05, 0.08], [-0.09, -0.03], [0.32, 0.2]].forEach(([x, y]) => g.add(rot(cyl(0.006, 0.01, 0.1, mat(0xe8c020), x, y, 0.06), Math.PI / 2, 0, 0))); return g; },
    iceheart: () => { const t = paint(160, 200, (c, w, h) => { c.fillStyle = '#e8e4d8'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a4aa0'; c.beginPath(); c.moveTo(30, 40); c.lineTo(55, 25); c.lineTo(105, 25); c.lineTo(130, 40); c.lineTo(145, 80); c.lineTo(120, 88); c.lineTo(118, 175); c.lineTo(42, 175); c.lineTo(40, 88); c.lineTo(15, 80); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 54px sans-serif'; c.textAlign = 'center'; c.fillText('9', 80, 120); c.strokeStyle = '#111'; c.lineWidth = 3; c.beginPath(); c.moveTo(52, 145); c.bezierCurveTo(70, 125, 85, 160, 110, 135); c.stroke(); });
      return group(box(0.62, 0.76, 0.05, mat(0x2a2a2a), 0, 0, 0), mesh(new T.PlaneGeometry(0.54, 0.68), mat(0xffffff, { map: t, roughness: 0.4 }), 0, 0, 0.027)); },
    lumilinna: () => { const g = group(box(0.7, 1.1, 0.45, mat(0x8a3a2a), 0, 0.55, 0), cyl(0.35, 0.35, 0.45, mat(0x8a3a2a), 0, 1.1, 0), box(0.5, 0.3, 0.02, glow(0x60c0ff, 0.5), 0, 0.85, 0.23), box(0.5, 0.25, 0.02, glow(0xff9040, 0.6), 0, 0.35, 0.23));
      g.children[1].rotation.x = Math.PI / 2; g.children[1].scale.set(1, 1, 1); g.add(rot(torus(0.35, 0.03, glow(0xff60a0, 0.8), 0, 1.1, 0.0, Math.PI), 0, 0, 0)); return g; },
    flag: () => { const t = paint(256, 128, (c, w, h) => { c.fillStyle = '#c82a2a'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2f2f2'; c.fillRect(0, h * 0.38, w, h * 0.24); c.fillStyle = '#1a1a22'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('BULLDOGS', w / 2, h / 2 + 2); });
      return group(mesh(new T.PlaneGeometry(1.1, 0.55), mat(0xffffff, { map: t, roughness: 1, side: T.DoubleSide }), 0, 0, 0)); },
    kurpitsa: () => { const g = group(sphere(0.2, mat(0xe8761a, { roughness: 0.7 }), 0, 0.17, 0, 1.15, 0.85, 1.1), cyl(0.025, 0.035, 0.08, mat(0x4a6a2a), 0, 0.35, 0)); [[-0.07, 0.22], [0.07, 0.22]].forEach(([x, y]) => g.add(rot(cone(0.035, 0.05, glow(0xffc040), x, y, 0.21, 3), Math.PI / 2, 0, 0))); g.add(box(0.14, 0.03, 0.02, glow(0xffc040), 0, 0.12, 0.215)); return g; },
    viirit: () => sag([-3.6, 0, 0], [3.6, 0, 0], 22, 0.2, (x, y, z, i) => rot(cone(0.09, 0.2, mat([0xc82a2a, 0xf2f2f2, 0x2a4aa0][i % 3], { roughness: 1 }), x, y - 0.1, z, 3), Math.PI, 0, 0)),
    ilmapallot: () => { const g = group(); [[0, 2.1, 0, 0xe83a3a], [0.2, 1.95, 0.05, 0x3a7ae8], [-0.18, 1.9, -0.05, 0xf2c41a], [0.06, 1.75, 0.12, 0x5ac84a]].forEach(([x, y, z, c]) => { g.add(sphere(0.16, mat(c, { roughness: 0.25 }), x, y, z, 1, 1.15, 1)); const len = y - 0.15; const s = cyl(0.004, 0.004, len, mat(0xffffff), x / 2, len / 2, z / 2); s.rotation.z = Math.atan2(x, len) * -1; g.add(s); }); return g; },
    lahjat: () => group(box(0.34, 0.26, 0.3, mat(0xc82a2a), 0, 0.13, 0), box(0.36, 0.03, 0.06, mat(0xf2d040), 0, 0.27, 0), box(0.06, 0.03, 0.32, mat(0xf2d040), 0, 0.27, 0), box(0.24, 0.2, 0.24, mat(0x2a7ac8), 0.3, 0.1, 0.1), box(0.26, 0.03, 0.05, mat(0xf2f2f2), 0.3, 0.21, 0.1), box(0.2, 0.16, 0.2, mat(0x3aa04a), -0.08, 0.35, 0.02)),
    xmastree: () => { const g = group(cyl(0.16, 0.2, 0.25, mat(0xc82a2a), 0, 0.125, 0), cone(0.6, 0.7, mat(0x2a7a3a), 0, 0.6, 0), cone(0.48, 0.6, mat(0x2a7a3a), 0, 0.95, 0), cone(0.34, 0.5, mat(0x2a7a3a), 0, 1.3, 0), sphere(0.08, mat(0xf8e8f0), 0, 1.6, 0, 1, 1.4, 1));
      for (let i = 0; i < 14; i++) { const a = i * 2.2, y = 0.4 + (i / 14) * 1.0, r = 0.55 - (i / 14) * 0.4; g.add(sphere(0.045, glow([0xff4040, 0xffd040, 0x4080ff, 0xe8e8f0][i % 4], 0.6), Math.cos(a) * r, y, Math.sin(a) * r)); } return g; },
    feeder: () => { const m = mat(0x8a5a2a), g = group(cyl(0.18, 0.18, 0.03, m, 0, 0.015, 0), cyl(0.02, 0.02, 1.2, m, 0, 0.6, 0), rot(cyl(0.015, 0.015, 0.5, m, 0, 1.2, 0), 0, 0, Math.PI / 2));
      g.add(sphere(0.09, mat(0x2ab04a), 0.08, 1.33, 0, 0.9, 1.3, 0.9), sphere(0.06, mat(0xe8342a), 0.08, 1.48, 0.02), rot(cone(0.025, 0.06, mat(0x2a2a2a), 0.08, 1.46, 0.08), Math.PI / 2, 0, 0), rot(box(0.05, 0.22, 0.04, mat(0x2a6ae8), 0.08, 1.17, -0.06), 0.4, 0, 0)); return g; },
    joutsen: () => { const m = mat(0x8a8a98), g = group(sphere(0.09, m, 0, 0.09, 0, 1, 0.9, 1.4), sphere(0.055, mat(0x6a7a90), 0, 0.18, 0.1), rot(cone(0.015, 0.04, mat(0xe8a020), 0, 0.17, 0.17), Math.PI / 2, 0, 0), sphere(0.01, mat(0xe85a1a), 0.03, 0.19, 0.14), sphere(0.01, mat(0xe85a1a), -0.03, 0.19, 0.14));
      g.add(cyl(0.006, 0.006, 0.05, mat(0xd86a6a), 0.03, 0.025, 0), cyl(0.006, 0.006, 0.05, mat(0xd86a6a), -0.03, 0.025, 0)); return g; },
    poro: () => { const m = mat(0x8a5a3a), a = mat(0xe8dcc0), g = group(cyl(0.2, 0.2, 0.04, mat(0x5a3a1a), 0, 0, 0), sphere(0.13, m, 0, -0.02, 0.12, 1, 1.1, 1.2), sphere(0.08, m, 0, -0.08, 0.26, 0.9, 0.8, 1.2), sphere(0.03, mat(0x1a1a1a), 0, -0.07, 0.35));
      g.children[0].rotation.x = Math.PI / 2; [-1, 1].forEach((s) => { g.add(rot(cyl(0.015, 0.02, 0.32, a, s * 0.12, 0.2, 0.1), 0, 0, -s * 0.5), rot(cyl(0.01, 0.015, 0.14, a, s * 0.2, 0.3, 0.1), 0, 0, s * 0.4), rot(cyl(0.01, 0.015, 0.12, a, s * 0.1, 0.32, 0.1), 0, 0, -s * 0.1)); g.add(sphere(0.015, mat(0x1a1a1a), s * 0.06, 0.03, 0.23)); }); return g; },
    tyynyt: () => group(rot(box(0.36, 0.36, 0.12, mat(0xc84a8a, { roughness: 1 }), 0, 0.2, 0), 0.3, 0.2, 0.1), rot(box(0.32, 0.32, 0.11, mat(0xe8c040, { roughness: 1 }), 0.18, 0.17, 0.12), -0.2, -0.3, -0.2), rot(box(0.3, 0.3, 0.1, mat(0x4a8ac8, { roughness: 1 }), -0.16, 0.12, 0.16), 1.2, 0.2, 0)),
    kynttilat: () => group(...[[-0.12, 0.12, 0xf2c8d8], [0, 0.18, 0xd8e8f0], [0.12, 0.09, 0xf2e8c8]].map(([x, h, c]) => group(cyl(0.05, 0.05, h, mat(c), x, h / 2, 0), sphere(0.018, glow(0xffb040, 1.2), x, h + 0.025, 0, 1, 1.6, 1)))),
    verho: () => { const m = mat(0xf8f8f4, { transparent: true, opacity: 0.6, roughness: 1, side: T.DoubleSide }), g = group(); for (let i = 0; i < 12; i++) g.add(cyl(0.07, 0.07, 0.62, m, -0.7 + i * 0.127, 0, 0, 10)); g.add(rot(cyl(0.01, 0.01, 1.6, mat(0xd0d0d0), 0, 0.32, 0), 0, 0, Math.PI / 2)); return g; },
    talja: () => { const s = new T.Shape(); s.moveTo(0, 0.5); [[0.25, 0.42], [0.42, 0.5], [0.35, 0.2], [0.38, -0.2], [0.42, -0.5], [0.15, -0.42], [0, -0.48], [-0.15, -0.42], [-0.42, -0.5], [-0.38, -0.2], [-0.35, 0.2], [-0.42, 0.5], [-0.25, 0.42]].forEach(([x, y]) => s.lineTo(x * 1.8, y * 1.6)); s.lineTo(0, 0.8);
      const o = mesh(new T.ShapeGeometry(s), mat(0xf4f0e6, { roughness: 1 }), 0, 0.015, 0); o.rotation.x = -Math.PI / 2; return group(o); },
    ryijy: () => { const g = group(rot(cyl(1, 1, 0.03, mat(0xe8762a, { roughness: 1 }), 0, 0.015, 0), 0, 0, 0)); g.children[0].scale.set(1.15, 1, 0.75); for (let i = 0; i < 60; i++) { const a = i * 2.4, r = Math.sqrt(i / 60) * 0.95; g.add(cyl(0.025, 0.025, 0.06, mat(i % 3 ? 0xd8662a : 0xf29a3a, { roughness: 1 }), Math.cos(a) * r * 1.15, 0.04, Math.sin(a) * r * 0.75, 5)); } return g; },
    peitto: () => { const t = paint(128, 128, (c, w, h) => { const cols = ['#e84a4a', '#f2c41a', '#4ab04a', '#3a7ae8', '#c84ac8', '#f28a1a']; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = '#1a1a1a'; c.fillRect(x * 32, y * 32, 32, 32); c.fillStyle = cols[(x + y * 2) % 6]; c.fillRect(x * 32 + 4, y * 32 + 4, 24, 24); c.fillStyle = cols[(x + y * 2 + 3) % 6]; c.fillRect(x * 32 + 10, y * 32 + 10, 12, 12); } });
      const m = mat(0xffffff, { map: t, roughness: 1, side: T.DoubleSide }); return group(box(0.3, 0.025, 0.55, m, 0, 0.0, 0), rot(box(0.03, 0.34, 0.55, m, 0.17, -0.15, 0), 0, 0, 0.12), rot(box(0.3, 0.2, 0.025, m, 0, -0.09, 0.28), -0.15, 0, 0)); },
  };

  /* Where each thing stands in the lounge: [x, y, z, turn]. The back wall is at z -2.58, the side walls at x 4.18 and -4.18,
     the chair's arms are 0.83 high at x 0.88 and its back 1.62 high at z -1.65. Wall things face into the room. */
  const SPOTS = {
    cookie: [-1.37, 0.47, 0.42, 0], naali: [-0.4, 1.6, -1.7, -0.75], janis: [-2.3, 0, 0.7, 0.6], orava: [-2.25, 0, -0.35, 0.5], siili: [0.45, 0, 1.25, -0.4],
    saukko: [-0.75, 0, 0.95, 0.5], sorsa: [-3.65, 0, -0.35, 0], ankanpoikaset: [1.95, 1.44, -2.47, 0], rahi: [0.8, 0, 0.0, 0], piknikkori: [-1.95, 0, -1.25, 0.4],
    lantern: [-2.98, 1.98, -2.42, 0], lumilyhty: [-2.18, 1.37, -2.42, 0], jaalyhty: [0.65, 2.95, -1.3, 0], ulkotulet: [-3.65, 2.35, -2.53, 0], lights: [0, 3.05, -2.5, 0],
    tahti: [2.5, 2.3, -2.46, 0], matto: [0, 0, 0.95, 0], sled: [-3.3, 0, 0.5, 1.2], campfire: [-2.6, 0, -2.36, 0], pilkki: [3.6, 0, 0.2, -0.6],
    laituri: [3.3, 0, 1.3, -1.2], teltta: [-3.1, 0, 1.6, 0.5], vene: [3.6, 0, -2.0, -0.6], palju: [-2.0, 0, 2.1, 0], snowman: [0.9, 0, 0.95, -0.6],
    luminorppa: [4.12, 1.85, -1.4, -Math.PI / 2], iceheart: [-4.12, 2.0, -1.2, Math.PI / 2], lumilinna: [3.6, 0, -1.0, -1.0], flag: [-4.12, 2.25, 0.5, Math.PI / 2], kurpitsa: [-1.6, 0, 1.05, 0.3],
    viirit: [0, 3.05, -2.5, 0], ilmapallot: [-0.92, 0.83, -0.75, 0], lahjat: [2.1, 0, -0.55, -0.3], xmastree: [-3.25, 0, -1.6, 0], feeder: [3.4, 0, -0.1, -0.8],
    joutsen: [3.05, 1.41, -2.47, -0.4], poro: [-4.15, 2.2, -0.35, Math.PI / 2], tyynyt: [1.1, 0, -0.35, -0.3], kynttilat: [2.5, 1.41, -2.47, 0], verho: [2.5, 1.68, -2.44, 0],
    talja: [0, 0, 0.9, 0], ryijy: [0, 0, 0.95, 0], peitto: [0.88, 0.85, -0.85, 0],
  };

  let room = null, lastKey = '', extra = 0;
  const shown = {};
  function place(st) {
    const v = G();
    if (!v || !v.scene) return false;
    if (!room) { room = new T.Group(); room.name = 'dlcDecor'; v.scene.add(room); }
    let wide = 0;
    for (const id in SPOTS) {
      const on = !!(st.owned && st.owned[id] && st.placed && st.placed[id]);
      if (on && !shown[id]) { const o = LOOKS[id](), s = SPOTS[id]; o.position.set(s[0], s[1], s[2]); o.rotation.y = s[3]; room.add(o); shown[id] = o; }
      if (!on && shown[id]) { room.remove(shown[id]); delete shown[id]; }
      if (on && SPOTS[id][1] < 3) wide = Math.max(wide, Math.abs(SPOTS[id][0]));
    }
    extra = Math.max(0, Math.min(0.9, (wide - 1.1) * 0.5));
    return true;
  }
  setInterval(() => {
    const st = PN.Game && PN.Game.state;
    if (!st || !st.placed) return;
    const key = JSON.stringify([st.placed, st.owned]);
    if (key === lastKey) return;
    if (place(st)) lastKey = key;
  }, 300);

  /* On a tall screen, step the camera back along its line of sight so things at the sides stay in view. */
  const hook = setInterval(() => {
    const v = G();
    if (!v || !v.frame || v.frame.dlc) return;
    const frame = v.frame;
    v.frame = function (w, h, yaw) {
      frame.apply(this, arguments);
      if (w >= h || !extra) return;
      const c = v.camera, back = new T.Vector3(); c.getWorldDirection(back);
      c.position.addScaledVector(back, -extra); c.updateProjectionMatrix();
    };
    v.frame.dlc = true; clearInterval(hook);
  }, 200);

  PN.DaveDecor = { DECOR, LOOKS, SPOTS, place };

  Object.assign(PN.Theme.words, {
    'For the shore': ['For the house', 'Kotiin'],
    'Things for the shore. Tap one you own to put it out or tidy it away.': ['Things for the house. Tap one Dave owns to put it out or tidy it away.', 'Tavaroita kotiin. Napauta Daven omaa laittaaksesi sen esille tai siivotaksesi pois.'],
    'Lights': ['Mood lighting', 'Tunnelmavalot'],
    'Camp and comfort': ['Hobbies', 'Harrastukset'],
    'Snow and ice': ['Telly and games', 'Telkkari ja pelit'],
    'Festive': ['Party time', 'Juhlat'],
    'Nature and friends': ['Pets', 'Lemmikit'],
    'Cosy den': ['Comfy bits', 'Mukavuudet'],
  });
})(window.PN = window.PN || {});
