/* Pikku Norppa: British DLC, stage 3 (28 Nov 2026): Dave's clothes.
   While the British DLC theme is on (theme.js), the seal's wardrobe becomes Dave's: flat caps, bobble hats, footy scarves,
   a traffic cone and so on. Every item keeps its id, slot and price, so buying and wearing work exactly as before; only the
   names, notes and shop pictures change. What Dave wears is built here from simple shapes and fixed to the bones of his
   model (geezer-3d.js exposes them), so this file never touches the model or the lounge. */
(function (PN) {
  'use strict';
  if (!PN.Theme || !PN.Theme.geezer) return;

  /* id: [emoji, picture background, English name, Finnish name, English note, Finnish note, look] */
  const WEAR = {
    saunahattu: ['🧢', '#c9a77c', 'Flat cap', 'Lippalakki', 'Tweed, a bit greasy, never comes off. Not even in the bath.', 'Tweediä, vähän rasvainen, ei lähde päästä. Ei edes kylvyssä.', ['cap', 0x8a6a48]],
    knalli: ['🎩', '#9aa4b4', 'Bowler hat', 'Knalli', 'For very important trips to the corner shop.', 'Erittäin tärkeille kioskireissuille.', ['bowler', 0x2a2a2e]],
    pipo_red: ['🧶', '#f0a0a0', 'Red bobble hat', 'Punainen tupsupipo', 'Knitted by his nan. Itches like mad.', 'Mummon neuloma. Kutittaa hirveästi.', ['beanie', 0xc8282e]],
    pipo_blue: ['🧶', '#a8c4f0', 'Blue bobble hat', 'Sininen tupsupipo', 'Matches the blue can. Coincidence? Yes.', 'Sopii siniseen tölkkiin. Sattumaa? Kyllä.', ['beanie', 0x2f5fc0]],
    pipo_yellow: ['🧶', '#f6e08a', 'Yellow bobble hat', 'Keltainen tupsupipo', 'Bright enough to find him in the dark.', 'Niin kirkas, että hänet löytää pimeästäkin.', ['beanie', 0xe8c020]],
    pipo_pink: ['🧶', '#f5c0d8', 'Pink bobble hat', 'Vaaleanpunainen tupsupipo', 'His daughter picked it. He wears it with pride.', 'Tytär valitsi sen. Hän käyttää sitä ylpeänä.', ['beanie', 0xe880b0]],
    pipo_green: ['🧶', '#b4dca0', 'Green bobble hat', 'Vihreä tupsupipo', 'Smells faintly of the allotment.', 'Tuoksuu vähän siirtolapuutarhalta.', ['beanie', 0x3f9a52]],
    earmuffs: ['🎧', '#f0c8d8', 'Earmuffs', 'Korvaläpät', 'For when the neighbours start drilling.', 'Kun naapuri alkaa porata.', ['muffs', 0xe8a0c0]],
    tonttu: ['👑', '#f7d6a0', 'Paper crown', 'Paperikruunu', 'Out of a Christmas cracker. Stays on all year.', 'Joulukeksistä. Pysyy päässä koko vuoden.', ['crown', 0xf2c84a, 1]],
    karvalakki: ['💂', '#b0b0b8', 'Bearskin hat', 'Karhunnahkalakki', 'Very tall, very hot, very hard to get through doors.', 'Tosi korkea, tosi kuuma, tosi vaikea mahtua ovesta.', ['tall', 0x1c1c22]],
    juhlahattu: ['🥳', '#f6c0e0', 'Party hat', 'Juhlahattu', 'It\'s always someone\'s birthday down the road.', 'Jonkun synttärit on aina jossain päin katua.', ['cone', 0xe85aa0, 0.42]],
    baskeri: ['👒', '#e6d6aa', 'Bucket hat', 'Kalastajahattu', 'Very nineties. Very festival. Very much his.', 'Tosi ysäri. Tosi festari. Tosi hänen.', ['bucket', 0xd8c48c]],
    olkihattu: ['🏖️', '#f2eedc', 'Knotted hanky', 'Solmittu nenäliina', 'A hanky with a knot in each corner. Proper seaside style.', 'Nenäliina, jokaisessa kulmassa solmu. Aitoa rantatyyliä.', ['hanky', 0xf6f4ec]],
    kokinhattu: ['👨‍🍳', '#f4f4f0', 'Chippy hat', 'Grillihattu', 'Borrowed from the chip shop. Never returned.', 'Lainattu grilliltä. Ei koskaan palautettu.', ['chef', 0xffffff]],
    yolakki: ['⛑️', '#f6d860', 'Hard hat', 'Kypärä', 'Safety first. Especially on the sofa.', 'Turvallisuus ensin. Varsinkin sohvalla.', ['hard', 0xf2c418]],
    silinteri: ['🎩', '#a0a0b0', 'Top hat', 'Silinteri', 'For posh dos and wedding photos.', 'Hienoihin juhliin ja hääkuviin.', ['top', 0x1e1e24]],
    velho: ['🧙', '#b8a8e8', 'Wizard hat', 'Velhonhattu', 'He reckons it helps at the pub quiz.', 'Hänen mielestään se auttaa tietovisassa.', ['cone', 0x4a3a9a, 0.62]],
    viikinki: ['🚧', '#f8c090', 'Traffic cone', 'Liikennekartio', 'Nobody knows how it got there. Nobody asks.', 'Kukaan ei tiedä, miten se päätyi sinne. Kukaan ei kysy.', ['trafficcone', 0xf26a1a]],
    crown: ['👑', '#f8e08a', 'King of the telly', 'Telkkarin kuningas', 'A shiny crown for the master of the remote.', 'Kiiltävä kruunu kaukosäätimen herralle.', ['crown', 0xe8b830, 0]],
    kukka: ['🌼', '#f6f0b0', 'Daisy', 'Päivänkakkara', 'Picked from the verge outside the bookies.', 'Poimittu tienpientareelta.', ['flower', 0xffffff]],
    bow: ['🎀', '#f6c0d0', 'Hair bow', 'Rusetti', 'No hair, but he likes the bow.', 'Ei hiuksia, mutta rusetti on kiva.', ['bow', 0xe85a88]],
    kissa: ['🐱', '#e8d0c0', 'Cat ears', 'Kissankorvat', 'From a fancy dress party in 2009.', 'Naamiaisista vuodelta 2009.', ['catears', 0x3a3030]],
    pupu: ['🐰', '#f0e0e8', 'Bunny ears', 'Pupunkorvat', 'Easter keeps going in this house.', 'Pääsiäinen jatkuu tässä talossa.', ['bunnyears', 0xf4f0f0]],
    wreath: ['💐', '#f0d0e0', 'Flower crown', 'Kukkaseppele', 'Won at the village fete. Second place.', 'Voitettu kyläjuhlilta. Toinen sija.', ['wreath', 0xe86a9a]],
    sarvet: ['🦌', '#e0c8a8', 'Reindeer antlers', 'Poronsarvet', 'Goes with the Christmas jumper.', 'Sopii joulupuseron kanssa.', ['antlers', 0x8a5a32]],
    kuulokkeet: ['🎧', '#b8c0d0', 'Headphones', 'Kuulokkeet', 'For the footy commentary, loud.', 'Futisselostusta varten, kovaa.', ['phones', 0x2a2c34]],
    sieni: ['🫖', '#e8b8a0', 'Tea cosy hat', 'Teepannumyssy', 'Keeps his head warm and his tea warmer.', 'Pitää pään lämpimänä ja teen vielä lämpimämpänä.', ['cosy', 0xc8504a]],
    sadekeha: ['😇', '#fff0a8', 'Halo', 'Sädekehä', 'He has never done anything wrong. Ever.', 'Hän ei ole koskaan tehnyt mitään väärää. Ikinä.', ['halo', 0xffe060]],
    taskukello: ['⛓️', '#f2dc8a', 'Bling chain', 'Bling-ketju', 'A big gold chain. Possibly gold. Possibly not.', 'Iso kultaketju. Ehkä kultaa. Ehkä ei.', ['chain', 0xe8b830]],
    scarf_red: ['🧣', '#f0a8a8', 'Red footy scarf', 'Punainen futishuivi', 'Red and white, for the home games on the telly.', 'Punavalkoinen, kotipeleihin telkkarin ääressä.', ['scarf', 0xc8282e, 0xf6f4ec]],
    scarf_green: ['🧣', '#b8e0b0', 'Green footy scarf', 'Vihreä futishuivi', 'Green and white, for the away games on the telly.', 'Vihreävalkoinen, vieraspeleihin telkkarin ääressä.', ['scarf', 0x2f8a46, 0xf6f4ec]],
    scarf_blue: ['🧣', '#b0c8f0', 'Blue footy scarf', 'Sininen futishuivi', 'Blue and white, for the cup final.', 'Sinivalkoinen, cupin finaaliin.', ['scarf', 0x2f5fc0, 0xf6f4ec]],
    huivi: ['🔺', '#f0c8a0', 'Neckerchief', 'Kaulahuivi', 'Knotted like a cowboy. A cowboy from Margate.', 'Solmittu kuin cowboylla. Margatesta.', ['kerchief', 0xd85a2a]],
    scarf_rainbow: ['🌈', '#e8d8f8', 'Rainbow scarf', 'Sateenkaarikaulaliina', 'Every colour, all at once.', 'Kaikki värit kerralla.', ['scarf', 0xe84a4a, 0x4a8ae8]],
    solmuke: ['🎀', '#c8c8d8', 'Bow tie', 'Solmuke', 'Clip-on. Of course it\'s clip-on.', 'Klipsi. Tietysti klipsi.', ['bowtie', 0xb8282e]],
    bell: ['🔔', '#f6e0a0', 'Jingle bell', 'Kulkunen', 'So the family can hear him heading for the biscuits.', 'Jotta perhe kuulee, kun hän hiipii keksipurkille.', ['bell', 0xe8c040]],
    solmio: ['👔', '#f0c890', 'Kipper tie', 'Leveä solmio', 'Very wide, very seventies, very orange.', 'Tosi leveä, tosi seiskytluku, tosi oranssi.', ['tie', 0xe0782a]],
    kukkakaulus: ['🌺', '#f8c8d8', 'Flower garland', 'Kukkaseppele kaulaan', 'A souvenir from a holiday he talks about every day.', 'Matkamuisto lomalta, josta hän puhuu joka päivä.', ['garland', 0xe85a8a]],
    helmet: ['📿', '#f0eee8', 'Nan\'s pearls', 'Mummon helmet', 'Borrowed for a special occasion in 1997.', 'Lainattu erityistä tilaisuutta varten vuonna 1997.', ['pearls', 0xf8f6f0]],
    mitali: ['🏅', '#f6dc8a', 'Darts medal', 'Tikkamitali', 'Runner-up, Tuesday league, 2014. Never stops mentioning it.', 'Kakkonen, tiistailiiga, 2014. Mainitsee siitä jatkuvasti.', ['medal', 0xe8b830]],
    punanena: ['🔴', '#f8b0b0', 'Red nose', 'Punainen nenä', 'For charity day. Every day is charity day.', 'Hyväntekeväisyyspäivään. Joka päivä on sellainen.', ['nose', 0xe02828]],
    viikset: ['👨', '#d8c0a8', 'Handlebar moustache', 'Tankoviikset', 'Stick-on. Falls into the gravy.', 'Liimattavat. Putoavat kastikkeeseen.', ['tache', 0x5a3a22]],
    silmalappu: ['🏴‍☠️', '#c0c0c8', 'Eye patch', 'Silmälappu', 'Arr. Pass the remote, matey.', 'Arr. Ojenna kaukosäädin, matruusi.', ['patch', 0x1a1a1e]],
    glasses: ['👓', '#c8d8e8', 'Reading glasses', 'Lukulasit', 'Kept on his head and never found.', 'Pidetään päässä eikä koskaan löydetä.', ['glasses', 0x3a2a22]],
    husbi_glasses: ['🥸', '#e8d8c0', 'Joke glasses', 'Vitsilasit', 'Big nose, bushy eyebrows, total disguise.', 'Iso nenä, tuuheat kulmat, täydellinen naamio.', ['joke', 0x1a1a1e]],
    shades: ['🕶️', '#a8b8d0', 'Holiday shades', 'Lomalasit', 'Two weeks in the sun, every single year.', 'Kaksi viikkoa auringossa, joka ikinen vuosi.', ['shades', 0x111118]],
    sydanlasit: ['😍', '#f8c0c8', 'Heart glasses', 'Sydänlasit', 'Love is in the air. And so is the chippy smell.', 'Rakkaus on ilmassa. Niin on grillin tuoksukin.', ['hearts', 0xe0284a]],
    monokkeli: ['🧐', '#f2e0a8', 'Monocle', 'Monokkeli', 'Terribly posh. Pops out when he laughs.', 'Hirveän hieno. Putoaa, kun hän nauraa.', ['monocle', 0xe8b830]],
    laskettelulasit: ['🥽', '#a8d8f0', 'Swimming goggles', 'Uimalasit', 'For the annual dip in the freezing sea.', 'Vuotuiseen pulahdukseen jääkylmään mereen.', ['goggles', 0x2a9ad8]],
    ilmapallo: ['🎈', '#f8b8b8', 'Balloon', 'Ilmapallo', 'From the kids\' party. He kept it.', 'Lasten juhlista. Hän piti sen.', ['balloon', 0xe83a3a]],
    ankka: ['🦆', '#f8e8a0', 'Rubber duck', 'Kumiankka', 'His bath buddy, now riding on his shoulder.', 'Kylpykaveri, nyt olkapäällä.', ['duck', 0xf8d020]],
    reppu: ['🛍️', '#c8e0c8', 'Bag for life', 'Kestokassi', 'Full of other bags for life.', 'Täynnä muita kestokasseja.', ['bag', 0x3a8a5a]],
    viitta: ['🦸', '#c8b0e8', 'Tea towel cape', 'Keittiöpyyhe-viitta', 'A souvenir tea towel, worn with honour.', 'Matkamuistopyyhe, kannetaan kunnialla.', ['cape', 0x2a4aa0]],
    dinopiikit: ['🦕', '#b8e0b0', 'Dino spikes', 'Dinopiikit', 'From his nephew. Fits surprisingly well.', 'Veljenpojalta. Istuu yllättävän hyvin.', ['spikes', 0x5ab04a]],
    haineva: ['🦈', '#b0c8e0', 'Shark fin', 'Hainevä', 'Da-dum. Da-dum. Dave is coming for the last biscuit.', 'Da-dum. Da-dum. Dave tulee hakemaan viimeistä keksiä.', ['fin', 0x6a7a8a]],
    perhonen: ['🦋', '#d0c0f0', 'Butterfly wings', 'Perhosensiivet', 'Light as a feather. Dave is not.', 'Kevyet kuin höyhen. Dave ei ole.', ['wings', 0x9a6ad8]],
    enkeli: ['👼', '#f4f0e8', 'Angel wings', 'Enkelinsiivet', 'For the nativity play. He was the donkey.', 'Joulunäytelmään. Hän oli aasi.', ['wings', 0xf8f6f0]],
  };
  PN.Theme.pack(WEAR);

  /* ---------- the look on Dave ----------
     Each anchor is a group on one of his bones, turned and scaled so its units and axes match the lounge at rest:
     y up, z towards the camera. Head anchor: 0 is at the chin, his eyes at y 0.33, top of the head at about 0.7. */
  const T = THREE, TAU = Math.PI * 2;
  const mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8 }, o || {}));
  const mesh = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; return o; };
  const sphere = (r, m, x, y, z, sx, sy, sz) => { const o = mesh(new T.SphereGeometry(r, 20, 14), m, x, y, z); o.scale.set(sx || 1, sy || 1, sz || 1); return o; };
  const cyl = (rt, rb, h, m, x, y, z) => mesh(new T.CylinderGeometry(rt, rb, h, 28), m, x, y, z);
  const box = (w, h, d, m, x, y, z) => mesh(new T.BoxGeometry(w, h, d), m, x, y, z);
  const torus = (r, t, m, x, y, z, arc) => mesh(new T.TorusGeometry(r, t, 10, 32, arc || TAU), m, x, y, z);
  const cone = (r, h, m, x, y, z) => mesh(new T.ConeGeometry(r, h, 24), m, x, y, z);
  const tilt = (o, x, y, z) => { o.rotation.set(x || 0, y || 0, z || 0); return o; };
  const group = (...kids) => { const g = new T.Group(); kids.forEach((k) => g.add(k)); return g; };

  /* How far his chest and belly stick out at each height below the neck anchor (measured on the model, plus a little gap). */
  const CHEST = [[0, 0.24], [-0.05, 0.3], [-0.1, 0.38], [-0.15, 0.5], [-0.2, 0.6], [-0.25, 0.65], [-0.3, 0.68], [-0.4, 0.72]];
  const chestZ = (y) => { for (let i = 1; i < CHEST.length; i++) { const [y0, z0] = CHEST[i - 1], [y1, z1] = CHEST[i]; if (y >= y1) return z0 + (z1 - z0) * (y0 - y) / (y0 - y1) + 0.05; } return 0.78; };
  /* A strip laid down his front from y0 to y1, as short boxes that follow the curve. */
  const strip = (w, y0, y1, m, n) => { const g = group(); for (let i = 0; i < n; i++) { const a = y0 + (y1 - y0) * i / n, b = y0 + (y1 - y0) * (i + 1) / n, za = chestZ(a), zb = chestZ(b), len = Math.hypot(a - b, za - zb);
    const o = box(w, len * 1.25 + 0.01, 0.03, m, 0, (a + b) / 2, (za + zb) / 2); o.rotation.x = -Math.atan2(zb - za, a - b); g.add(o); } return g; };
  const EYE = 0.365, FACE = 0.28, NOSE = [0, 0.22, 0.34];
  const LOOKS = {
    beanie: (c) => group(tilt(sphere(0.315, mat(c), 0, 0.51, 0.02, 1, 0.8, 1)), tilt(torus(0.3, 0.05, mat(c), 0, 0.51, 0.02), Math.PI / 2 - 0.12), sphere(0.09, mat(0xf6f4ec, { roughness: 1 }), 0, 0.79, 0.02)),
    cap: (c) => group(tilt(sphere(0.33, mat(c), 0, 0.5, 0.0, 1, 0.55, 1.08), -0.15), tilt(box(0.42, 0.03, 0.2, mat(c), 0, 0.52, 0.3), 0.2)),
    bowler: (c) => group(sphere(0.27, mat(c), 0, 0.6, 0.02, 1, 0.85, 1), cyl(0.4, 0.4, 0.025, mat(c), 0, 0.56, 0.02), cyl(0.272, 0.272, 0.05, mat(0x5a2a2a), 0, 0.6, 0.02)),
    bucket: (c) => group(cyl(0.25, 0.31, 0.2, mat(c), 0, 0.66, 0.02), tilt(cyl(0.45, 0.33, 0.06, mat(c), 0, 0.55, 0.02), -0.08)),
    top: (c) => group(cyl(0.22, 0.22, 0.46, mat(c), 0, 0.88, 0.02), cyl(0.38, 0.38, 0.025, mat(c), 0, 0.66, 0.02), cyl(0.225, 0.225, 0.06, mat(0x8a2a2a), 0, 0.7, 0.02)),
    tall: (c) => group(sphere(0.33, mat(c, { roughness: 1 }), 0, 0.85, 0.0, 1, 1.5, 1), box(0.03, 0.03, 0.4, mat(0xe8b830), 0, 0.42, 0.18)),
    cone: (c, h) => group(tilt(cone(0.2, h, mat(c), 0, 0.62 + h / 2, 0.02), -0.12, 0, 0.15), sphere(0.05, mat(0xffffff), -0.07 * h, 0.62 + h - 0.02, 0.02 - 0.05 * h)),
    crown: (c, paper) => {
      const m = mat(c, paper ? { roughness: 1 } : { metalness: 0.7, roughness: 0.3 });
      const g = group(cyl(0.27, 0.27, 0.12, new T.MeshStandardMaterial({ color: c, roughness: paper ? 1 : 0.3, metalness: paper ? 0 : 0.7, side: T.DoubleSide }), 0, 0.64, 0.02));
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.add(cone(0.05, 0.12, m, Math.sin(a) * 0.25, 0.75, 0.02 + Math.cos(a) * 0.25)); }
      if (!paper) g.add(sphere(0.04, mat(0xc82838, { metalness: 0.3, roughness: 0.2 }), 0, 0.66, 0.29));
      return g;
    },
    hanky: (c) => { const g = group(sphere(0.32, mat(c, { roughness: 1 }), 0, 0.5, 0.02, 1.02, 0.65, 1.02)); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => g.add(sphere(0.045, mat(c, { roughness: 1 }), a * 0.25, 0.52, 0.02 + b * 0.25))); return g; },
    chef: (c) => group(cyl(0.27, 0.27, 0.16, mat(c, { roughness: 1 }), 0, 0.6, 0.02), sphere(0.32, mat(c, { roughness: 1 }), 0, 0.8, 0.02, 1, 0.6, 1)),
    hard: (c) => group(sphere(0.33, mat(c, { roughness: 0.4 }), 0, 0.5, 0.02, 1, 0.75, 1.05), tilt(cyl(0.42, 0.42, 0.03, mat(c, { roughness: 0.4 }), 0, 0.52, 0.08), 0.1), box(0.06, 0.04, 0.6, mat(c, { roughness: 0.4 }), 0, 0.75, 0.02)),
    muffs: (c) => group(tilt(torus(0.33, 0.025, mat(0xd0d0d8, { metalness: 0.5 }), 0, 0.38, 0.0, Math.PI), 0, Math.PI / 2, 0), sphere(0.1, mat(c, { roughness: 1 }), 0.31, 0.3, 0), sphere(0.1, mat(c, { roughness: 1 }), -0.31, 0.3, 0)),
    phones: (c) => group(tilt(torus(0.33, 0.03, mat(c), 0, 0.38, 0.0, Math.PI), 0, Math.PI / 2, 0), tilt(cyl(0.1, 0.1, 0.06, mat(c), 0.31, 0.3, 0), 0, 0, Math.PI / 2), tilt(cyl(0.1, 0.1, 0.06, mat(c), -0.31, 0.3, 0), 0, 0, Math.PI / 2)),
    flower: (c) => { const g = group(sphere(0.04, mat(0xf2c418), 0.22, 0.58, 0.12)); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.add(sphere(0.035, mat(c), 0.22 + Math.cos(a) * 0.06, 0.58 + Math.sin(a) * 0.06, 0.12, 1, 1, 0.5)); } return g; },
    bow: (c) => group(tilt(cone(0.07, 0.14, mat(c), -0.07, 0.72, 0.02), 0, 0, Math.PI / 2), tilt(cone(0.07, 0.14, mat(c), 0.07, 0.72, 0.02), 0, 0, -Math.PI / 2), sphere(0.035, mat(c), 0, 0.72, 0.02)),
    catears: (c) => group(tilt(cone(0.09, 0.18, mat(c), -0.19, 0.64, 0.0), 0, 0, 0.45), tilt(cone(0.09, 0.18, mat(c), 0.19, 0.64, 0.0), 0, 0, -0.45)),
    bunnyears: (c) => group(tilt(sphere(0.07, mat(c), -0.1, 0.82, 0.0, 0.8, 3, 0.5), 0, 0, 0.15), tilt(sphere(0.07, mat(c), 0.1, 0.82, 0.0, 0.8, 3, 0.5), 0, 0, -0.15)),
    wreath: (c) => { const g = group(); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; g.add(sphere(0.045, mat(i % 2 ? c : 0xf2e060), Math.sin(a) * 0.29, 0.56, 0.02 + Math.cos(a) * 0.29)); } return g; },
    antlers: (c) => { const m = mat(c), g = group(); [-1, 1].forEach((s) => { g.add(tilt(cyl(0.025, 0.035, 0.32, m, s * 0.2, 0.78, 0), 0, 0, -s * 0.5)); g.add(tilt(cyl(0.02, 0.025, 0.14, m, s * 0.3, 0.88, 0), 0, 0, s * 0.4)); g.add(tilt(cyl(0.02, 0.025, 0.12, m, s * 0.22, 0.86, 0.04), 0.5, 0, -s * 0.1)); }); return g; },
    cosy: (c) => group(sphere(0.33, mat(c, { roughness: 1 }), 0, 0.6, 0.02, 1, 0.8, 1), tilt(torus(0.31, 0.04, mat(0xf2e060, { roughness: 1 }), 0, 0.56, 0.02), Math.PI / 2 - 0.12), sphere(0.08, mat(0xf2e060, { roughness: 1 }), 0, 0.88, 0.02)),
    halo: (c) => group(tilt(torus(0.22, 0.025, new T.MeshBasicMaterial({ color: c }), 0, 0.88, 0.0), Math.PI / 2 - 0.2)),
    nose: (c) => group(sphere(0.065, mat(c, { roughness: 0.3 }), NOSE[0], NOSE[1], NOSE[2] + 0.02)),
    tache: (c) => group(tilt(sphere(0.07, mat(c, { roughness: 1 }), -0.075, 0.15, 0.32, 1.3, 0.45, 0.6), 0, 0, -0.25), tilt(sphere(0.07, mat(c, { roughness: 1 }), 0.075, 0.15, 0.32, 1.3, 0.45, 0.6), 0, 0, 0.25)),
    patch: (c) => group(tilt(cyl(0.065, 0.065, 0.02, mat(c), -0.1, EYE, FACE + 0.02), Math.PI / 2), tilt(torus(0.32, 0.01, mat(c), 0, EYE + 0.05, 0.0), Math.PI / 2 - 0.15)),
    glasses: (c, lens) => { const m = mat(c, { roughness: 0.4 }), g = group(torus(0.07, 0.012, m, -0.1, EYE, FACE + 0.03), torus(0.07, 0.012, m, 0.1, EYE, FACE + 0.03), box(0.06, 0.012, 0.012, m, 0, EYE + 0.01, FACE + 0.03), box(0.012, 0.012, 0.28, m, -0.17, EYE, FACE - 0.11), box(0.012, 0.012, 0.28, m, 0.17, EYE, FACE - 0.11));
      if (lens) [-0.1, 0.1].forEach((x) => g.add(tilt(cyl(0.068, 0.068, 0.006, mat(lens, { roughness: 0.15, metalness: 0.3 }), x, EYE, FACE + 0.03), Math.PI / 2))); return g; },
    shades: (c) => LOOKS.glasses(c, 0x15151c),
    joke: (c) => { const g = LOOKS.glasses(c); g.add(sphere(0.07, mat(0xf0a888), NOSE[0], NOSE[1], NOSE[2] + 0.03, 1, 1.2, 1), tilt(sphere(0.07, mat(0x2a1a14, { roughness: 1 }), 0, 0.15, 0.33, 1.8, 0.5, 0.6)), box(0.12, 0.03, 0.03, mat(0x2a1a14), -0.1, EYE + 0.09, FACE + 0.03), box(0.12, 0.03, 0.03, mat(0x2a1a14), 0.1, EYE + 0.09, FACE + 0.03)); return g; },
    hearts: (c) => { const m = mat(c, { roughness: 0.3 }), g = group(box(0.06, 0.012, 0.012, m, 0, EYE + 0.01, FACE + 0.03));
      [-0.1, 0.1].forEach((x) => { g.add(sphere(0.045, m, x - 0.03, EYE + 0.02, FACE + 0.03, 1, 1, 0.3), sphere(0.045, m, x + 0.03, EYE + 0.02, FACE + 0.03, 1, 1, 0.3), tilt(box(0.065, 0.065, 0.02, m, x, EYE - 0.02, FACE + 0.03), 0, 0, Math.PI / 4)); }); return g; },
    monocle: (c) => group(torus(0.07, 0.012, mat(c, { metalness: 0.7, roughness: 0.3 }), 0.1, EYE, FACE + 0.03), box(0.006, 0.3, 0.006, mat(c, { metalness: 0.7 }), 0.16, EYE - 0.17, FACE + 0.02)),
    goggles: (c) => group(tilt(torus(0.31, 0.02, mat(0x2a2c34), 0, EYE, 0.0), Math.PI / 2), tilt(cyl(0.075, 0.075, 0.05, mat(c, { roughness: 0.2, metalness: 0.2 }), -0.1, EYE, FACE + 0.02), Math.PI / 2), tilt(cyl(0.075, 0.075, 0.05, mat(c, { roughness: 0.2, metalness: 0.2 }), 0.1, EYE, FACE + 0.02), Math.PI / 2)),
    /* neck anchor: 0 is the bottom of his neck, his chest front at about z 0.3 lower down */
    scarf: (c, c2) => { const g = group(tilt(torus(0.25, 0.06, mat(c, { roughness: 1 }), 0, -0.01, 0.05), Math.PI / 2 - 0.3));
      for (let i = 0; i < 4; i++) { const t = strip(0.12, -0.03 - i * 0.07, -0.1 - i * 0.07, mat(i % 2 ? c2 : c, { roughness: 1 }), 2); t.position.x = 0.12; g.add(t); } return g; },
    kerchief: (c) => group(tilt(torus(0.22, 0.035, mat(c, { roughness: 1 }), 0, 0.02, 0.04), Math.PI / 2 - 0.25), tilt(cone(0.13, 0.2, mat(c, { roughness: 1 }), 0, -0.08, chestZ(-0.08), 3), Math.PI + 0.6, 0, 0)),
    bowtie: (c) => group(tilt(cone(0.06, 0.12, mat(c), -0.06, 0.02, 0.21), 0, 0, Math.PI / 2), tilt(cone(0.06, 0.12, mat(c), 0.06, 0.02, 0.21), 0, 0, -Math.PI / 2), sphere(0.03, mat(c), 0, 0.02, 0.22)),
    tie: (c) => { const g = group(strip(0.14, -0.02, -0.38, mat(c), 6), box(0.07, 0.06, 0.04, mat(c), 0, 0.0, chestZ(0) - 0.02)); g.add(strip(0.07, -0.38, -0.44, mat(c), 1)); return g; },
    chain: (c) => group(tilt(torus(0.22, 0.02, mat(c, { metalness: 0.9, roughness: 0.25 }), 0, -0.06, 0.1), Math.PI / 2 - 0.55)),
    medal: (c) => { const g = group(tilt(torus(0.2, 0.012, mat(0xc82838), 0, -0.04, 0.12), Math.PI / 2 - 0.6)); const d = cyl(0.07, 0.07, 0.02, mat(c, { metalness: 0.9, roughness: 0.25 }), 0, -0.17, chestZ(-0.17) + 0.01); d.rotation.x = Math.PI / 2 - 1.0; g.add(d); return g; },
    bell: (c) => group(tilt(torus(0.22, 0.015, mat(0xc82838), 0, 0.0, 0.06), Math.PI / 2 - 0.3), sphere(0.06, mat(c, { metalness: 0.8, roughness: 0.3 }), 0, -0.07, chestZ(-0.07) + 0.03)),
    pearls: (c) => { const g = group(); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; g.add(sphere(0.022, mat(c, { roughness: 0.2 }), Math.sin(a) * 0.22, -0.04 - Math.max(0, Math.cos(a)) * 0.08, 0.08 + Math.cos(a) * 0.2)); } return g; },
    garland: (c) => { const cols = [c, 0xf2c418, 0xf6f4ec, 0x9a6ad8], g = group(); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; g.add(sphere(0.045, mat(cols[i % 4]), Math.sin(a) * 0.25, -0.02 - Math.max(0, Math.cos(a)) * 0.1, 0.08 + Math.cos(a) * 0.22)); } return g; },
    /* back anchor (Spine2): 0 is mid chest, his back at about z -0.3 */
    cape: (c) => group(tilt(box(0.62, 0.8, 0.02, mat(c, { roughness: 1 }), 0, -0.25, -0.36), -0.12)),
    wings: (c) => group(tilt(sphere(0.28, mat(c, { roughness: 0.6, transparent: true, opacity: 0.92 }), -0.4, 0.15, -0.38, 1.3, 1, 0.12), 0, 0.3, 0.4), tilt(sphere(0.28, mat(c, { roughness: 0.6, transparent: true, opacity: 0.92 }), 0.4, 0.15, -0.38, 1.3, 1, 0.12), 0, -0.3, -0.4)),
    balloon: (c) => group(box(0.006, 0.7, 0.006, mat(0xffffff), 0.42, 0.45, -0.2), sphere(0.17, mat(c, { roughness: 0.25 }), 0.42, 0.9, -0.2, 1, 1.15, 1)),
    duck: (c) => group(sphere(0.08, mat(c, { roughness: 0.4 }), 0.33, 0.22, -0.02, 1.3, 0.9, 1), sphere(0.055, mat(c, { roughness: 0.4 }), 0.36, 0.31, 0.03), tilt(cone(0.025, 0.06, mat(0xf27a1a), 0.36, 0.3, 0.1), Math.PI / 2)),
    bag: (c) => group(box(0.26, 0.3, 0.12, mat(c, { roughness: 1 }), 0.56, -0.28, -0.05), tilt(torus(0.08, 0.01, mat(c), 0.56, -0.1, -0.05, Math.PI), 0, 0, 0)),
    spikes: (c) => { const g = group(); for (let i = 0; i < 5; i++) g.add(tilt(cone(0.06, 0.16, mat(c), 0, 0.3 - i * 0.18, -0.38), -Math.PI / 2)); return g; },
    fin: (c) => group(tilt(cone(0.16, 0.36, mat(c), 0, 0.05, -0.48, 3), -Math.PI / 2 + 0.3)),
  };
  /* The traffic cone is easier to read as its own little builder. */
  LOOKS.trafficcone = (c) => { const g = group(cone(0.22, 0.58, mat(c), 0, 0.29, 0), cyl(0.155, 0.175, 0.08, mat(0xffffff), 0, 0.26, 0), box(0.46, 0.04, 0.46, mat(c), 0, 0.0, 0)); g.position.set(0.04, 0.56, 0.0); g.rotation.z = -0.25; return group(g); };

  const ANCHOR = { head: 'Head', face: 'Head', neck: 'Neck', back: 'Spine2' };
  const G = () => PN.Geezer3D;
  const worn = {};
  let anchors = null, lastKey = '';
  function anchor(bone) {
    const b = G().bones['mixamorig:' + bone], g = new T.Group();
    const p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3();
    b.updateWorldMatrix(true, false); b.matrixWorld.decompose(p, q, s);
    g.quaternion.copy(q).invert(); g.scale.setScalar(1 / s.x);
    b.add(g);
    return g;
  }
  function dress(wearing) {
    if (!anchors) {
      if (!G() || !G().bones || !G().model) return false;
      G().pose(0, 0, 0, 0);
      G().model.updateMatrixWorld(true);
      anchors = {}; for (const slot in ANCHOR) anchors[slot] = anchor(ANCHOR[slot]);
    }
    for (const slot in ANCHOR) {
      const id = wearing[slot] || null;
      if (worn[slot] && worn[slot].id === id) continue;
      if (worn[slot]) { anchors[slot].remove(worn[slot].obj); worn[slot] = null; }
      const look = id && WEAR[id] && WEAR[id][6];
      if (!look) continue;
      const obj = LOOKS[look[0]](look[1], look[2]);
      anchors[slot].add(obj);
      worn[slot] = { id, obj };
    }
    return true;
  }
  setInterval(() => {
    const st = PN.Game && PN.Game.state;
    if (!st || !st.wearing) return;
    const key = JSON.stringify(st.wearing);
    if (key === lastKey) return;
    if (dress(st.wearing)) lastKey = key;
  }, 300);

  PN.DaveWear = { WEAR, LOOKS, dress };

  Object.assign(PN.Theme.words, {
    'Fancy hats': ['Posh hats', 'Hienot hatut'],
    'Ears and flowers': ['Daft hats', 'Hassut hatut'],
    'Tap something you own to put it on or take it off.': ['Tap something Dave owns to put it on or take it off.', 'Napauta jotain Daven omaa laittaaksesi sen päälle tai ottaaksesi pois.'],
  });
})(window.PN = window.PN || {});
