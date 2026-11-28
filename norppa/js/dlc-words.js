/* Pikku Norppa: British DLC words (28 Nov 2026).
   The owner's rule: in the British DLC, English play has no Finnish words and no mention of Finland anywhere. Names are
   English, ideally British slang. Finnish play still gets Finnish. This file covers the home, menus, album, awards, shops,
   settings and title screen; each mini game gets its own wording when it is reskinned. */
(function (PN) {
  'use strict';
  if (!PN.Theme || !PN.Theme.geezer) return;
  const fi = () => PN.lang === 'fi';

  /* No Finnish word lessons: nothing is learned, so no "X means Y" messages and no Words page. The two awards for
     learning words are left out too, so every award can still be won. */
  if (PN.Sim) PN.Sim.learn = () => false;
  if (PN.DATA) {
    const A = PN.DATA.AWARDS;
    for (let i = A.length - 1; i >= 0; i--) if (A[i].id === 'words10' || A[i].id === 'words30') A.splice(i, 1);
  }

  /* Every item without a DLC name of its own (things for the shore, finds) shows its English name in English. */
  const finnish = {};
  function itemNames() {
    const lists = [PN.DATA.FISH, PN.DATA.FOODS, PN.DATA.WEAR, PN.DATA.DECOR, PN.DATA.TRINKETS].concat([Object.values(PN.items)]);
    lists.forEach((list) => list.forEach((it) => {
      if (PN.Theme.packed[it.id] || !it.en) return;
      const key = it.kind ? 'i:' + it.id : 'd:' + it.id;
      if (!(key in finnish)) finnish[key] = it.fi;
      it.fi = fi() ? finnish[key] : it.en;
    }));
  }

  /* Growing up: nipper, lad, geezer. */
  const STAGES = [['nipper', 'pikkuäijä'], ['lad', 'nuori äijä'], ['geezer', 'äijä']];
  function stageNames() { PN.DATA.STAGES.forEach((s, i) => { s.fi = STAGES[i][fi() ? 1 : 0]; s.en = STAGES[i][0]; }); }

  /* The shops on the high street. */
  const SHOPS = {
    suomi: ['🛒', 'Bargain Bucket', 'Halpahalli'], cozy: ['🏡', 'Nan\'s Front Room', 'Mummon olohuone'], fashion: ['🧣', 'Market Stall Fashion', 'Torimuoti'],
    outdoor: ['🏕️', 'Garden Centre', 'Puutarhamyymälä'], pets: ['🐦', 'Corner Pet Shop', 'Kulman eläinkauppa'], party: ['🎈', 'Party Shop', 'Juhlakauppa'],
    winter: ['❄️', 'Winter Wonderland', 'Talven ihmemaa'], dapper: ['🎩', 'The Posh Shop', 'Hieno puoti'], fantasy: ['🪄', 'Fancy Dress Shop', 'Naamiaisliike'],
    sturgeon: ['💈', 'Makeover Parlour', 'Kauneushoitola'],
  };
  (PN.SHOPS || []).forEach((s) => { const n = SHOPS[s.id]; if (n) { s.icon = n[0]; s.en = n[1]; s.fi = n[2]; } });

  /* Awards in Dave's words: [title, text, Finnish title, Finnish text]. */
  const AWARDS = {
    first_bite: ['First bite', 'Feed Dave.', 'Ensimmäinen haukku', 'Syötä Dave.'],
    clean: ['Squeaky clean', 'Get Dave clean in the bath.', 'Puhdas kuin pulmunen', 'Peseydy kylvyssä.'],
    goodnight: ['Night night', 'Send Dave off for a kip.', 'Hyvää yötä', 'Laita Dave torkuille.'],
    friend: ['Mate', 'Give Dave 100 pats on the back.', 'Kaveri', 'Taputa Davea 100 kertaa.'],
    bestfriend: ['Best mate', 'Give Dave 1,000 pats on the back.', 'Paras kaveri', 'Taputa Davea 1 000 kertaa.'],
    patrol: ['Tidy up', 'Clear away 20 bits of mess.', 'Siivooja', 'Siivoa 20 sotkua.'],
    avanto: ['Down the back of the sofa', 'Have a rummage.', 'Sohvan uumenissa', 'Penkoa kerran.'],
    deep: ['Sofa explorer', 'Have 25 rummages.', 'Sohvatutkija', 'Penkoa 25 kertaa.'],
    fish5: ['Peckish', 'Try 5 kinds of scran.', 'Nälkäinen', 'Maista 5 erilaista safkaa.'],
    fish10: ['Foodie', 'Try 10 kinds of scran.', 'Herkkusuu', 'Maista 10 erilaista safkaa.'],
    fishall: ['King of the chippy', 'Try every kind of scran.', 'Grillin kuningas', 'Maista kaikkea safkaa.'],
    finds5: ['Rummager', 'Find 5 different bits and bobs.', 'Penkoja', 'Löydä 5 erilaista tavaraa.'],
    findsall: ['Jumble sale king', 'Find every bit and bob.', 'Kirpparikuningas', 'Löydä kaikki tavarat.'],
    lvl5: ['Mates', 'Reach friendship level 5.', 'Kaverit', 'Saavuta ystävyystaso 5.'],
    lvl10: ['Thick as thieves', 'Reach friendship level 10.', 'Erottamattomat', 'Saavuta ystävyystaso 10.'],
    lvl15: ['Brothers from another mother', 'Reach friendship level 15.', 'Sielunveljet', 'Saavuta ystävyystaso 15.'],
    young: ['Growing up', 'Dave becomes a lad.', 'Kasvuikä', 'Davesta tulee nuori äijä.'],
    adult: ['Proper geezer', 'Dave is fully grown.', 'Aito äijä', 'Dave on täysikasvuinen.'],
    perhe: ['The family', 'Welcome a nipper of your own.', 'Perhe', 'Toivota oma pikkuäijä tervetulleeksi.'],
    proud: ['Proud dad', 'Raise a nipper until they\'re ready to fly the nest.', 'Ylpeä isä', 'Kasvata pikkuäijä, kunnes hän on valmis lähtemään pesästä.'],
    streak3: ['Three days running', 'Pop round 3 days in a row.', 'Kolme päivää putkeen', 'Käy 3 päivää peräkkäin.'],
    streak7: ['A whole week', 'Pop round 7 days in a row.', 'Koko viikko', 'Käy 7 päivää peräkkäin.'],
    streak30: ['Regular', 'Pop round every day for a month.', 'Kanta-asiakas', 'Käy joka päivä kuukauden ajan.'],
    catch25: ['Butterfingers? Never', 'Catch 25 in one game of the catching game.', 'Ei liukkaat sormet', 'Nappaa 25 yhdessä nappauspelissä.'],
    ball20: ['Keepy uppy king', 'Keep the ball up 20 times in one go.', 'Pompottelun kuningas', 'Pompota palloa 20 kertaa putkeen.'],
    aurora: ['Lights in the sky', 'See the lights in the sky.', 'Valoja taivaalla', 'Näe valot taivaalla.'],
    kaamos: ['Dark by four', 'Pop round in the darkest bit of winter.', 'Pimeää jo neljältä', 'Käy talven pimeimpään aikaan.'],
    yoton: ['Still light at midnight', 'Pop round when it\'s light all night.', 'Valoisaa keskiyöllä', 'Käy, kun on valoisaa koko yön.'],
    owl: ['Night owl', 'Pop round between 1 and 4 in the morning.', 'Yökyöpeli', 'Käy kello 1 ja 4 välillä yöllä.'],
    early: ['Early bird', 'Pop round between 5 and 7 in the morning.', 'Aamuvirkku', 'Käy kello 5 ja 7 välillä aamulla.'],
    hats3: ['Hat stand', 'Own 3 things for the head.', 'Hattuteline', 'Omista 3 päähinettä.'],
    home5: ['An Englishman\'s home', 'Own 5 things for the house. It\'s his castle.', 'Koti on linna', 'Omista 5 tavaraa kotiin.'],
    wear10: ['Dressing-up box', 'Own 10 things to wear.', 'Naamiaislaatikko', 'Omista 10 vaatetta.'],
    wear25: ['Walk-in wardrobe', 'Own 25 things to wear.', 'Vaatehuone', 'Omista 25 vaatetta.'],
    home12: ['Proper pad', 'Own 12 things for the house.', 'Kunnon kämppä', 'Omista 12 tavaraa kotiin.'],
    loyly: ['Bath time', 'Have a bath.', 'Kylpyaika', 'Käy kylvyssä.'],
    sorry: ['No hard feelings', 'Make up after a strop.', 'Ei pahaa verta', 'Sovi mököttämisen jälkeen.'],
  };
  const awardTitle = PN.awardTitle, awardText = PN.awardText;
  PN.awardTitle = (a) => (AWARDS[a.id] ? AWARDS[a.id][fi() ? 2 : 0] : awardTitle(a));
  PN.awardText = (a) => (AWARDS[a.id] ? AWARDS[a.id][fi() ? 3 : 1] : awardText(a));

  /* Settings instruments: the names stay English. */
  const INST = { original: ['Original', 'Our familiar little tune.'], kantele: ['Twangy strings', 'New little lullabies on plucked strings.'], flute: ['Tin whistle', 'An airy whistle on a quiet evening.'] };
  if (PN.Audio && PN.Audio.instruments) PN.Audio.instruments.forEach((i) => { if (INST[i.id]) { i.name = INST[i.id][0]; i.description = INST[i.id][1]; } });

  /* Run the name swaps now and again whenever the language changes. */
  function all() { itemNames(); stageNames(); }
  all();
  const setLang = PN.setLang;
  PN.setLang = function () { const out = setLang.apply(this, arguments); all(); title(); return out; };

  /* The title screen. */
  function title() {
    const h = document.querySelector('#title h1');
    if (h) h.innerHTML = fi() ? 'Iso<br>Dave' : 'Big<br>Dave';
  }
  title();

  Object.assign(PN.Theme.words, {
    'Hyvää huomenta!': ['Morning!', 'Huomenta!'],
    'Hyvää huomenta, {0}!': ['Morning, {0}! Kettle on?', 'Huomenta, {0}! Keitetäänkö teetä?'],
    'Hyvää yötä, {0}.': ['Night night, {0}.', 'Hyvää yötä, {0}.'],
    'Kiitos!': ['Cheers!', 'Kiitti!'],
    'The neighbours left {0} vendace and a bottle of cloudberry juice on the ice. Kiitos!': ['The neighbours left {0} bits of scran and some honey and lemon on the doorstep. Cheers!', 'Naapurit jättivät ovelle {0} safkaa ja hunajasitruunaa. Kiitti!'],
    'The neighbours left a bottle of cloudberry juice on the ice. Kiitos!': ['The neighbours left some honey and lemon on the doorstep. Cheers!', 'Naapurit jättivät ovelle hunajasitruunaa. Kiitti!'],
    'The neighbours left {0} vendace on the ice. Kiitos!': ['The neighbours left {0} bits of scran on the doorstep. Cheers!', 'Naapurit jättivät ovelle {0} safkaa. Kiitti!'],
    'Norppa is Finnish for a ringed seal. Pikku means little.': ['Big Dave. Proper geezer. Lives on the sofa.', 'Iso Dave. Aito äijä. Asuu sohvalla.'],
    'A little seal is waiting under the snow.': ['Dave is waiting on the sofa.', 'Dave odottaa sohvalla.'],
    'Meet your seal': ['Meet Dave', 'Tapaa Dave'],
    'Packing the snow': ['Putting the kettle on', 'Vesipannu kiehuu'],
    'Real time shows the daylight over Inari in Lapland and the weather in Tampere as they are right now.': ['Real time shows the daylight and the weather as they are right now.', 'Oikea aika näyttää päivänvalon ja sään juuri nyt.'],
    'Little shops for your seal and shore. New doors open as your friendship grows.': ['Shops down the high street. New ones open as you and Dave become better mates.', 'Kauppoja kauppakadulla. Uusia avautuu, kun sinusta ja Davesta tulee parempia kavereita.'],
    'tab|Fish': ['Scran', 'Safka'],
    'Finds': ['Bits and bobs', 'Tavarat'],
    'Pup stats': ['Nipper stats', 'Pikkuäijät'],
    '{0} of {1} fish discovered. Fish Rain, dives and gifts bring new ones.': ['{0} of {1} kinds of scran tried. Games, rummages and gifts bring new ones.', '{0}/{1} safkaa maistettu. Pelit, penkominen ja lahjat tuovat uusia.'],
    '{0} of {1} treasures found. They turn up on dives.': ['{0} of {1} bits and bobs found. They turn up down the back of the sofa.', '{0}/{1} tavaraa löydetty. Niitä löytyy sohvan uumenista.'],
    'Send {0} down the ice hole and see what comes back up.': ['Send {0} rummaging down the back of the sofa and see what turns up.', 'Lähetä {0} penkomaan sohvan uumeniin ja katso, mitä löytyy.'],
    'Dive': ['Sofa rummage', 'Sohvapenkominen'],
    '{0} as a kuutti': ['{0} as a nipper', '{0} pikkuäijänä'],
    'Open the new-seal creator with a random kuutti, just to test it. Nothing is saved and your seal stays exactly as it is.': ['Open the seal creator with a random seal, just to test it. Nothing is saved.', 'Avaa norppaluonti satunnaisella norpalla, vain testiksi. Mitään ei tallenneta.'],
  });

  /* Game names in the Play list, until each game gets its own reskin. Only the names change for now. */
  Object.assign(PN.Theme.words, {
    'Seal Seat Shuffle': ['Bus Seat Shuffle', 'Bussipaikkasäätö'],
    'Nose Ball': ['Keepy Uppies', 'Pompottelu'],
    'Fish Rain': ['Raining Scran', 'Safkasade'],
    'Swimmy Seal': ['Seaside Splash', 'Rantapulahdus'],
    'Ice Cream Stack': ['99 Stack', '99-torni'],
    'Snowball Toss': ['Snowball Lob', 'Lumipallonheitto'],
    'Kantele Tiles': ['Joanna Tiles', 'Joanna-laatat'],
    'Curling Seal': ['Kitchen Curling', 'Keittiöcurling'],
    'Sled Run': ['Tea Tray Sledging', 'Teetarjotinlasku'],
    'Coffee Memory': ['Brew Memory', 'Teemuisti'],
    'Typing Seal': ['Typing Dave', 'Kirjoittava Dave'],
    'Blackjack': ['Pontoon', 'Pontoon'],
    'Sauna': ['Bath Time', 'Kylpyaika'],
  });

  /* the end-of-game card */
  Object.assign(PN.Theme.words, {
    'Happy seal: +{0}% coins.': ['Happy Dave: +{0}% coins.', 'Iloinen Dave: +{0} % kolikoita.'],
  });

  /* Bus Seat Shuffle */
  Object.assign(PN.Theme.words, {
    'Choose an empty seat as far away from others as possible, be quick.': ['Grab a seat as far from everyone else as you can. Quick, before the bus pulls off.', 'Nappaa penkki mahdollisimman kaukaa muista. Nopeasti, ennen kuin bussi lähtee.'],
    'Choose the seat furthest from its nearest seal.': ['Pick the seat furthest from the nearest passenger.', 'Valitse penkki mahdollisimman kaukaa lähimmästä matkustajasta.'],
    'Tap the seat furthest from any other seal. Try the one with the arrow!': ['Tap the seat furthest from any other passenger. Try the one with the arrow!', 'Napauta penkkiä kauimpana muista matkustajista. Kokeile nuolella merkittyä!'],
    'The further from other seals, the more points. Green seats score most, red seats least.': ['The further from the other passengers, the more points. Green seats score most, red seats least.', 'Mitä kauempana muista matkustajista, sitä enemmän pisteitä. Vihreät penkit tuottavat eniten, punaiset vähiten.'],
    'Your turn! Tap the seat furthest from the seals.': ['Your turn! Tap the seat furthest from the other passengers.', 'Sinun vuorosi! Napauta penkkiä kauimpana muista matkustajista.'],
    'Bus {0} / {1} · Find your personal space': ['Bus {0} / {1} · Find your personal space', 'Bussi {0}/{1} · Etsi oma rauha'],
  });
})(window.PN = window.PN || {});
