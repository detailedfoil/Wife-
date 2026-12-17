/* Pikku Norppa: content tables.
   Fish, food, things to wear, things for the shore, finds, Finnish words, awards. */
(function (PN) {
  /* When the game was last changed. Stamped by hand each time the game is updated. */
  PN.UPDATED = '17 Dec 2026, 19:40';
  /* An update stamp as a number that sorts by time. Compared as text, "10 Dec" would come before "18 Nov". */
  PN.stampKey = function (s) {
    const m = /^\s*(\d{1,2}) ([A-Za-z]{3}) (\d{4}),? (\d{1,2}):(\d{2})\s*$/.exec(String(s || ''));
    const mon = m ? ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[2].toLowerCase()) : -1;
    return m && mon >= 0 ? ((((+m[3] * 12 + mon) * 31 + +m[1]) * 24 + +m[4]) * 60 + +m[5]) : 0;
  };
  'use strict';

  /* Fish. rarity: 1 common, 2 uncommon, 3 rare, 4 epic, 5 legendary.
     look feeds the 3D fish builder in props.js. */
  const FISH = [
    { id: 'muikku', fi: 'Muikku', en: 'Vendace', rarity: 1, food: 12, price: 3,
      note: "Small, silvery, and a ringed seal's favourite snack.",
      look: { len: 0.85, tall: 0.30, back: 0x5f86b0, belly: 0xf2f6fa, fin: 0x9fb4c9, pattern: 'plain' } },
    { id: 'kuore', fi: 'Kuore', en: 'Smelt', rarity: 1, food: 10,
      note: 'Fresh from the water it smells of cucumber. Really.',
      look: { len: 0.8, tall: 0.24, back: 0x9fbfae, belly: 0xf4f7f2, fin: 0xcfdcd3, pattern: 'plain' } },
    { id: 'ahven', fi: 'Ahven', en: 'Perch', rarity: 1, food: 15, price: 5,
      note: "Finland's national fish, striped like a little tiger.",
      look: { len: 0.95, tall: 0.42, back: 0x6f8f3a, belly: 0xf3ead0, fin: 0xe2582e, pattern: 'stripes', mark: 0x2f4420, dorsal: 1.5 } },
    { id: 'sarki', fi: 'Särki', en: 'Roach', rarity: 1, food: 13,
      note: 'Red eyes, red fins, found in nearly every lake.',
      look: { len: 0.9, tall: 0.40, back: 0x7c8fa3, belly: 0xeef1f4, fin: 0xd9533f, pattern: 'plain', eye: 0xd9533f } },
    { id: 'kiiski', fi: 'Kiiski', en: 'Ruffe', rarity: 1, food: 9,
      note: 'Small and spiky. Mind the fins.',
      look: { len: 0.7, tall: 0.38, back: 0x8a7a55, belly: 0xe9dfc3, fin: 0xa89466, pattern: 'spots', mark: 0x4f4430, dorsal: 1.7 } },
    { id: 'siika', fi: 'Siika', en: 'Whitefish', rarity: 2, food: 20, price: 9,
      note: 'Lovely smoked. Seals prefer it raw.',
      look: { len: 1.15, tall: 0.36, back: 0x8fa7b8, belly: 0xfafcfd, fin: 0x9aa9b6, pattern: 'plain' } },
    { id: 'harjus', fi: 'Harjus', en: 'Grayling', rarity: 2, food: 20,
      note: 'Wears a tall fin like a sail.',
      look: { len: 1.05, tall: 0.36, back: 0x7d7f9c, belly: 0xe8e6ee, fin: 0xb0527a, pattern: 'spots', mark: 0x444466, dorsal: 2.4 } },
    { id: 'made', fi: 'Made', en: 'Burbot', rarity: 2, food: 22,
      note: 'Lays its eggs in midwinter, under the ice.',
      look: { len: 1.25, tall: 0.30, back: 0x6b5a3c, belly: 0xe2d6b8, fin: 0x7a6947, pattern: 'marble', mark: 0x3d3221 } },
    { id: 'hauki', fi: 'Hauki', en: 'Pike', rarity: 3, food: 28,
      note: 'The long-nosed hunter of the reed beds.',
      look: { len: 1.5, tall: 0.30, back: 0x4f7a3f, belly: 0xeef0d8, fin: 0xb8793a, pattern: 'spots', mark: 0xd8e0a0, snout: 1.6 } },
    { id: 'kuha', fi: 'Kuha', en: 'Zander', rarity: 3, food: 26,
      note: 'Glassy eyes that see in murky water.',
      look: { len: 1.3, tall: 0.34, back: 0x7a7f5e, belly: 0xf1eedb, fin: 0x8d916f, pattern: 'stripes', mark: 0x3f4433, dorsal: 1.5 } },
    { id: 'taimen', fi: 'Taimen', en: 'Brown trout', rarity: 3, food: 30,
      note: 'Dotted with red, as if painted.',
      look: { len: 1.25, tall: 0.38, back: 0x7a6a45, belly: 0xf0e6c8, fin: 0xb98a4a, pattern: 'spots', mark: 0xb23a2a } },
    { id: 'nieria', fi: 'Nieriä', en: 'Arctic char', rarity: 4, food: 32,
      note: 'A fish of the coldest northern lakes, with a sunset belly.',
      look: { len: 1.2, tall: 0.38, back: 0x2f5a52, belly: 0xf0603a, fin: 0xf7f2e8, pattern: 'spots', mark: 0xf2c9b0 } },
    { id: 'lohi', fi: 'Lohi', en: 'Salmon', rarity: 4, food: 36,
      note: 'Swam all the way up from the sea.',
      look: { len: 1.6, tall: 0.40, back: 0x5a7896, belly: 0xf5f7f9, fin: 0x6f879c, pattern: 'spots', mark: 0x2b3c4d } },
    { id: 'kultamuikku', fi: 'Kultamuikku', en: 'Golden vendace', rarity: 5, food: 50, joy: 20,
      note: 'Fishermen swear it is only a story.',
      look: { len: 0.9, tall: 0.32, back: 0xf2b73a, belly: 0xfff1b8, fin: 0xffd866, pattern: 'gold' } },
  ];

  /* Shop food that is not a fish. */
  const FOODS = [
    { id: 'katkarapu', fi: 'Katkarapu', en: 'Shrimp', food: 8, joy: 14, price: 4,   // food no longer lifts happiness, so a snack is priced as a snack
      note: 'A little treat, but only a snack.' },
    { id: 'kalakukko', fi: 'Kalakukko', en: 'Fish pie', food: 42, joy: 8, price: 18,
      note: 'Fish baked inside a rye loaf. Very filling.' },
    { id: 'lohikeitto', fi: 'Lohikeitto', en: 'Salmon soup', food: 48, joy: 14, price: 24,
      note: 'Creamy, warm, with plenty of dill.' },
    /* The energy drinks, three sizes of can. Their names are the same in Finnish and English. The id stays 'sealsius' so saves keep their cans. */
    { id: 'redseal', fi: 'Zippy Seal', en: 'Zippy Seal energy drink', food: 2, joy: 4, energy: 22, price: 12,
      note: 'The slim red can with a cheeky seal on it. A small lift of energy, hardly any dinner.' },
    { id: 'sealsius', fi: 'Frostfizz', en: 'Frostfizz energy drink', food: 4, joy: 6, energy: 35, price: 20,
      note: 'Zero sugar, seven vitamins and a very high squeak content. A burst of energy, but only a sip of dinner.' },
    { id: 'kraken', fi: 'Giant Squid', en: 'Giant Squid energy drink', food: 6, joy: 8, energy: 60, price: 34,
      note: 'A huge black can with a tentacle on it. A big lift of energy, but not much of a dinner.' },
    /* full: fills tummy, happiness and energy at once (not cleanliness). Dear on purpose: it is for a visit with no time to play. */
    { id: 'kahvi', fi: 'Kahvi', en: 'Coffee', full: true, food: 0, price: 160,
      note: 'A big mug of strong coffee. Fills the tummy, happiness and energy in one go. {seal} still needs a sauna.' },
    /* Reward of the daily goals: not sold. Eaten, it holds tummy, happiness and cleanliness at 100 for eight hours. */
    { id: 'salmiakki', fi: 'Super salmiakki', en: 'Super salmiakki', super: true, reward: true, food: 0,
      note: 'Black, salty and a little bit magic. Keeps tummy, happiness and cleanliness full for 8 hours.' },
    { id: 'lakkamehu', fi: 'Lakkamehu', en: 'Cloudberry juice', med: true, price: 25,
      note: 'Golden and full of vitamins. Makes a poorly seal better.' },
  ];

  /* Things to wear. slot: where it goes on the seal (head, neck, face or back; one thing per slot).
     cat: which shelf of the shop it sits on. Prices here are base prices; see ECON below. */
  const WEAR_CATS = [
    { id: 'pipot', t: 'Woolly hats' }, { id: 'hatut', t: 'Fancy hats' }, { id: 'korvat', t: 'Ears and flowers' },
    { id: 'kaula', t: 'Round the neck' }, { id: 'kasvot', t: 'On the face' }, { id: 'selka', t: 'On the back' },
  ];
  const WEAR = [
    { id: 'saunahattu', slot: 'head', cat: 'hatut', fi: 'Saunahattu', en: 'Sauna hat', price: 100, note: 'A soft felt hat for a cosy sauna visit.' },
    { id: 'knalli', slot: 'head', cat: 'hatut', fi: 'Knalli', en: 'Bowler hat', price: 170, note: 'A little rounded hat with a navy ribbon. Ready for a very important waddle.' },
    { id: 'taskukello', slot: 'neck', cat: 'kaula', fi: 'Taskukello', en: 'Pocket watch necklace', price: 210, note: 'A golden watch on a fine chain. Always time for one more fish.' },
    { id: 'pipo_red', slot: 'head', cat: 'pipot', fi: 'Punainen pipo', en: 'Red bobble hat', price: 60 },
    { id: 'pipo_blue', slot: 'head', cat: 'pipot', fi: 'Sininen pipo', en: 'Blue bobble hat', price: 60 },
    { id: 'pipo_yellow', slot: 'head', cat: 'pipot', fi: 'Keltainen pipo', en: 'Yellow bobble hat', price: 60 },
    { id: 'pipo_pink', slot: 'head', cat: 'pipot', fi: 'Vaaleanpunainen pipo', en: 'Pink bobble hat', price: 60 },
    { id: 'pipo_green', slot: 'head', cat: 'pipot', fi: 'Vihreä pipo', en: 'Green bobble hat', price: 60 },
    { id: 'earmuffs', slot: 'head', cat: 'pipot', fi: 'Korvaläpät', en: 'Earmuffs', price: 90 },
    { id: 'tonttu', slot: 'head', cat: 'pipot', fi: 'Tonttulakki', en: 'Elf hat', price: 110 },
    { id: 'karvalakki', slot: 'head', cat: 'pipot', fi: 'Karvalakki', en: 'Fur hat', price: 140 },

    { id: 'juhlahattu', slot: 'head', cat: 'hatut', fi: 'Juhlahattu', en: 'Party hat', price: 80 },
    { id: 'baskeri', slot: 'head', cat: 'hatut', fi: 'Baskeri', en: 'Beret', price: 90 },
    { id: 'olkihattu', slot: 'head', cat: 'hatut', fi: 'Olkihattu', en: 'Straw hat', price: 100 },
    { id: 'kokinhattu', slot: 'head', cat: 'hatut', fi: 'Kokinhattu', en: "Chef's hat", price: 120 },
    { id: 'yolakki', slot: 'head', cat: 'hatut', fi: 'Ylioppilaslakki', en: 'Student cap', price: 150 },
    { id: 'silinteri', slot: 'head', cat: 'hatut', fi: 'Silinteri', en: 'Top hat', price: 180 },
    { id: 'velho', slot: 'head', cat: 'hatut', fi: 'Velhonhattu', en: 'Wizard hat', price: 200 },
    { id: 'viikinki', slot: 'head', cat: 'hatut', fi: 'Viikinkikypärä', en: 'Viking helmet', price: 220 },
    { id: 'crown', slot: 'head', cat: 'hatut', fi: 'Kruunu', en: 'Tiny crown', price: 300 },

    { id: 'kukka', slot: 'head', cat: 'korvat', fi: 'Päivänkakkara', en: 'Daisy', price: 70 },
    { id: 'bow', slot: 'head', cat: 'korvat', fi: 'Rusetti', en: 'Bow', price: 80 },
    { id: 'kissa', slot: 'head', cat: 'korvat', fi: 'Kissankorvat', en: 'Cat ears', price: 100 },
    { id: 'pupu', slot: 'head', cat: 'korvat', fi: 'Pupunkorvat', en: 'Bunny ears', price: 110 },
    { id: 'wreath', slot: 'head', cat: 'korvat', fi: 'Kukkaseppele', en: 'Flower crown', price: 120 },
    { id: 'sarvet', slot: 'head', cat: 'korvat', fi: 'Poronsarvet', en: 'Reindeer antlers', price: 130 },
    { id: 'kuulokkeet', slot: 'head', cat: 'korvat', fi: 'Kuulokkeet', en: 'Headphones', price: 140 },
    { id: 'sieni', slot: 'head', cat: 'korvat', fi: 'Kärpässienihattu', en: 'Toadstool hat', price: 150 },
    { id: 'sadekeha', slot: 'head', cat: 'korvat', fi: 'Sädekehä', en: 'Halo', price: 250 },

    { id: 'scarf_red', slot: 'neck', cat: 'kaula', fi: 'Raitakaulaliina', en: 'Striped scarf', price: 70 },
    { id: 'scarf_green', slot: 'neck', cat: 'kaula', fi: 'Vihreä kaulaliina', en: 'Green scarf', price: 70 },
    { id: 'scarf_blue', slot: 'neck', cat: 'kaula', fi: 'Sinivalkoinen kaulaliina', en: 'Blue and white scarf', price: 70 },
    { id: 'huivi', slot: 'neck', cat: 'kaula', fi: 'Huivi', en: 'Neckerchief', price: 80 },
    { id: 'scarf_rainbow', slot: 'neck', cat: 'kaula', fi: 'Sateenkaarikaulaliina', en: 'Rainbow scarf', price: 90 },
    { id: 'solmuke', slot: 'neck', cat: 'kaula', fi: 'Solmuke', en: 'Bow tie', price: 90 },
    { id: 'bell', slot: 'neck', cat: 'kaula', fi: 'Kulkunen', en: 'Jingle bell', price: 100 },
    { id: 'solmio', slot: 'neck', cat: 'kaula', fi: 'Solmio', en: 'Necktie', price: 100 },
    { id: 'kukkakaulus', slot: 'neck', cat: 'kaula', fi: 'Kukkaköynnös', en: 'Flower garland', price: 120 },
    { id: 'helmet', slot: 'neck', cat: 'kaula', fi: 'Helminauha', en: 'Pearl necklace', price: 180 },
    { id: 'mitali', slot: 'neck', cat: 'kaula', fi: 'Kultamitali', en: 'Gold medal', price: 200 },

    { id: 'punanena', slot: 'face', cat: 'kasvot', fi: 'Punainen nenä', en: 'Red nose', price: 60 },
    { id: 'viikset', slot: 'face', cat: 'kasvot', fi: 'Viikset', en: 'Moustache', price: 90 },
    { id: 'silmalappu', slot: 'face', cat: 'kasvot', fi: 'Silmälappu', en: 'Eye patch', price: 90 },
    { id: 'glasses', slot: 'face', cat: 'kasvot', fi: 'Silmälasit', en: 'Round glasses', price: 130 },
    { id: 'husbi_glasses', slot: 'face', cat: 'kasvot', fi: 'Husbi-lasit', en: 'Husbi glasses', price: 130 },
    { id: 'shades', slot: 'face', cat: 'kasvot', fi: 'Aurinkolasit', en: 'Sunglasses', price: 130 },
    { id: 'sydanlasit', slot: 'face', cat: 'kasvot', fi: 'Sydänlasit', en: 'Heart glasses', price: 150 },
    { id: 'monokkeli', slot: 'face', cat: 'kasvot', fi: 'Monokkeli', en: 'Monocle', price: 160 },
    { id: 'laskettelulasit', slot: 'face', cat: 'kasvot', fi: 'Laskettelulasit', en: 'Ski goggles', price: 170 },

    { id: 'ilmapallo', slot: 'back', cat: 'selka', fi: 'Ilmapallo', en: 'Balloon', price: 100 },
    { id: 'ankka', slot: 'back', cat: 'selka', fi: 'Kumiankka', en: 'Rubber duck', price: 110 },
    { id: 'reppu', slot: 'back', cat: 'selka', fi: 'Reppu', en: 'Backpack', price: 120 },
    { id: 'viitta', slot: 'back', cat: 'selka', fi: 'Viitta', en: 'Cape', price: 160 },
    { id: 'dinopiikit', slot: 'back', cat: 'selka', fi: 'Dinopiikit', en: 'Dino spikes', price: 170 },
    { id: 'haineva', slot: 'back', cat: 'selka', fi: 'Hainevä', en: 'Shark fin', price: 180 },
    { id: 'perhonen', slot: 'back', cat: 'selka', fi: 'Perhosensiivet', en: 'Butterfly wings', price: 200 },
    { id: 'enkeli', slot: 'back', cat: 'selka', fi: 'Enkelinsiivet', en: 'Angel wings', price: 260 },
  ];

  /* Things for the shore. Each has its own place to stand. swap: things that share one place,
     so putting one out tidies the other away. */
  const DECOR_CATS = [
    { id: 'valot', t: 'Lights' }, { id: 'leiri', t: 'Camp and comfort' }, { id: 'lumi', t: 'Snow and ice' },
    { id: 'juhla', t: 'Festive' }, { id: 'luonto', t: 'Nature and friends' }, { id: 'koti', t: 'Cosy den' },
  ];
  const DECOR = [
    { id: 'cookie', cat: 'luonto', fi: 'Cookie', en: 'Cookie', price: 310, note: 'stupid' },
    {"id":"naali","en":"Arctic fox","fi":"Naali","price":230,"note":"A fluffy visitor with snowy fur and a very curious nose.","cat":"luonto"},
    {"id":"janis","en":"Mountain hare","fi":"Metsäjänis","price":190,"note":"Long ears, soft paws and a tiny cotton tail.","cat":"luonto"},
    {"id":"orava","en":"Red squirrel","fi":"Orava","price":180,"note":"A little nut collector with a magnificent tail.","cat":"luonto"},
    {"id":"siili","en":"Hedgehog","fi":"Siili","price":170,"note":"A round little friend with prickles and a gentle nose.","cat":"luonto"},
    {"id":"saukko","en":"Otter","fi":"Saukko","price":240,"note":"A whiskery neighbour taking a break by the lake.","cat":"luonto"},
    {"id":"sorsa","en":"Mallard duck","fi":"Sinisorsa","price":200,"note":"A green-headed friend who enjoys a quiet lakeside waddle.","cat":"luonto"},
    {"id":"ankanpoikaset","en":"Ducklings","fi":"Ankanpoikaset","price":220,"note":"Three little bundles of sunshine, always together.","cat":"luonto"},
    { id: 'rahi', cat: 'koti', fi: 'Pehmustettu rahi', en: 'Cushion stool', price: 130, note: 'A little wooden stool with a squishy blue cushion. Just the spot for tired flippers.' },
    { id: 'piknikkori', cat: 'leiri', fi: 'Piknikkori', en: 'Picnic basket', price: 150, note: 'A woven basket with a checked cloth and a flask. Every lakeside adventure deserves a picnic.' },
    { id: 'lantern', cat: 'valot', fi: 'Lyhty', en: 'Lantern', price: 0, note: 'Keeps the dark cosy.' },
    { id: 'lumilyhty', cat: 'valot', fi: 'Lumilyhty', en: 'Snowball lantern', price: 70, note: 'A little pyramid of snowballs with a candle glowing inside.' },
    { id: 'jaalyhty', cat: 'valot', fi: 'Jäälyhty', en: 'Ice lantern', price: 90, note: 'A candle in a shell of ice. In winter there is one on every Finnish doorstep.' },
    { id: 'ulkotulet', cat: 'valot', fi: 'Ulkotulet', en: 'Garden torches', price: 110, note: 'Two little flames to light the way home.' },
    { id: 'lights', cat: 'valot', swap: 'arch', fi: 'Valosarja', en: 'Fairy lights', price: 120, note: 'A string of little glows for long nights.' },
    { id: 'tahti', cat: 'valot', fi: 'Paperitähti', en: 'Paper star', price: 130, note: 'The kind that glows in windows all through the dark months.' },

    { id: 'matto', cat: 'leiri', fi: 'Räsymatto', en: 'Rag rug', price: 90, note: 'Woven from old clothes. Makes anywhere feel like home.' },
    { id: 'sled', cat: 'leiri', fi: 'Potkukelkka', en: 'Kicksled', price: 140, note: 'How you pop to the shops when the roads are ice.' },
    { id: 'campfire', cat: 'leiri', fi: 'Nuotio', en: 'Campfire', price: 150, note: 'Warm flippers, toasty nose.' },
    { id: 'pilkki', cat: 'leiri', fi: 'Pilkkipaikka', en: 'Ice-fishing spot', price: 160, note: 'A stool, a little rod and a lot of patience.' },
    { id: 'laituri', cat: 'leiri', fi: 'Laituri', en: 'Jetty', price: 180, note: 'For cooling your toes after the sauna.' },
    { id: 'teltta', cat: 'leiri', fi: 'Teltta', en: 'Tent', price: 200, note: 'For nights when the sky is too good to miss.' },
    { id: 'vene', cat: 'leiri', fi: 'Soutuvene', en: 'Rowing boat', price: 240, note: 'Every lakeside cabin has one.' },
    { id: 'palju', cat: 'leiri', fi: 'Palju', en: 'Hot tub', price: 320, note: 'A wooden tub of hot water under the open sky.' },
    { id: 'sauna', cat: 'leiri', fi: 'Sauna', en: 'Sauna', hidden: true, note: 'Always on the shore. Tap it for a sauna, which is how {seal} gets clean.' },

    { id: 'snowman', cat: 'lumi', fi: 'Lumiukko', en: 'Snowman', price: 80, note: 'Good company. Never complains about the cold.' },
    { id: 'luminorppa', cat: 'lumi', fi: 'Luminorppa', en: 'Snow seal', price: 100, note: 'A friend made of snow. It looks a bit familiar.' },
    { id: 'iceheart', cat: 'lumi', fi: 'Jääsydän', en: 'Ice heart', price: 160, note: 'Carved from lake ice. Catches the light.' },
    { id: 'lumilinna', cat: 'lumi', fi: 'Lumilinna', en: 'Snow castle', price: 280, note: 'With towers, a gate and a flag on top.' },

    { id: 'flag', cat: 'juhla', fi: 'Lipputanko', en: 'Flagpole', price: 100, note: 'Blue for the lakes, white for the snow.' },
    { id: 'kurpitsa', cat: 'juhla', fi: 'Kurpitsalyhty', en: 'Pumpkin lantern', price: 100, note: 'It grins in the dark.' },
    { id: 'viirit', cat: 'juhla', swap: 'arch', fi: 'Viirinauha', en: 'Bunting', price: 110, note: 'Little flags for any day worth celebrating. Hangs where the fairy lights go.' },
    { id: 'ilmapallot', cat: 'juhla', fi: 'Ilmapallot', en: 'Balloons', price: 120, note: 'A bunch tied to the den, as on Vappu, the May Day carnival.' },
    { id: 'lahjat', cat: 'juhla', fi: 'Lahjat', en: 'Presents', price: 130, note: 'No peeking before Christmas Eve.' },
    { id: 'xmastree', cat: 'juhla', fi: 'Joulukuusi', en: 'Christmas tree', price: 200, note: 'With a star on top, of course.' },

    { id: 'feeder', cat: 'luonto', fi: 'Lintulauta', en: 'Bird table', price: 180, note: 'A kuukkeli, the friendly Siberian jay, likes to visit.' },
    { id: 'joutsen', cat: 'luonto', fi: 'Laulujoutsen', en: 'Whooper swan', price: 220, note: "Finland's national bird, gliding by." },
    { id: 'poro', cat: 'luonto', fi: 'Poro', en: 'Reindeer', price: 260, note: 'Wanders over from the fells to say hello.' },

    // for the den itself: rugs, a blanket and soft things, all at the door where she sleeps
    { id: 'tyynyt', cat: 'koti', fi: 'Tyynyt', en: 'Cushions', price: 100, note: 'A soft heap of cushions by the door, for lounging about.' },
    { id: 'kynttilat', cat: 'koti', fi: 'Kynttilät', en: 'Candlelight', price: 120, note: 'Candles in jars by the door, and a warm glow from inside the den once it gets dark.' },
    { id: 'verho', cat: 'koti', fi: 'Oviverho', en: 'Door curtain', price: 140, note: 'A woollen curtain over the doorway, tied back at the sides. Keeps the draught out.' },
    { id: 'talja', cat: 'koti', fi: 'Porontalja', en: 'Reindeer hide', price: 150, note: 'A soft reindeer hide to sleep on, as in every Lapland cabin. It lies in the doorway of the den.' },
    { id: 'ryijy', cat: 'koti', fi: 'Ryijy', en: 'Rya rug', price: 170, note: 'A thick, shaggy Finnish rug, knotted by hand. Laid out in front of the den.' },
    { id: 'peitto', cat: 'koti', fi: 'Torkkupeitto', en: 'Snuggle blanket', price: 190, note: 'A knitted wool blanket. At night {seal} sleeps tucked up under it; by day it waits folded by the door.' },
  ];

  PN.SHOPS = [{"id":"suomi","en":"Suomi Classics","fi":"Suomalaiset suosikit","level":1,"icon":"🇫🇮","items":["saunahattu","pipo_red","pipo_blue","pipo_green","scarf_blue","wreath","viikinki","flag","tonttu","sarvet"]},{"id":"cozy","en":"Cozy Corner","fi":"Kotoisa nurkka","level":2,"icon":"🏡","items":["lantern","lights","matto","tyynyt","kynttilat","verho","talja","ryijy","peitto","rahi"]},{"id":"fashion","en":"Flipper Fashion","fi":"Räpylämuoti","level":3,"icon":"🧣","items":["pipo_yellow","pipo_pink","scarf_red","scarf_green","scarf_rainbow","huivi","baskeri","bow","glasses","husbi_glasses","shades","sydanlasit","kuulokkeet"]},{"id":"outdoor","en":"Outdoor Living","fi":"Ulkoelämää","level":6,"icon":"🏕️","items":["palju","teltta","campfire","laituri","vene","pilkki","ulkotulet","olkihattu","reppu","piknikkori"]},{"id":"pets","en":"Little Friends Pet Shop","fi":"Pikku ystävien eläinkauppa","level":10,"icon":"🐦","items":["feeder","joutsen","poro","naali","janis","orava","siili","saukko","sorsa","ankanpoikaset","cookie"]},{"id":"party","en":"Party on the Shore","fi":"Rantajuhlat","level":14,"icon":"🎈","items":["viirit","ilmapallot","ilmapallo","lahjat","kurpitsa","xmastree","tahti","juhlahattu","bell","punanena"]},{"id":"winter","en":"Winter Wonders","fi":"Talven ihmeet","level":18,"icon":"❄️","items":["snowman","luminorppa","iceheart","lumilinna","lumilyhty","jaalyhty","sled","earmuffs","karvalakki","laskettelulasit"]},{"id":"dapper","en":"The Dapper Seal","fi":"Tyylikäs norppa","level":22,"icon":"🎩","items":["silinteri","yolakki","solmuke","solmio","helmet","mitali","monokkeli","crown","knalli","taskukello"]},{"id":"fantasy","en":"Make Believe Boutique","fi":"Mielikuvituspuoti","level":26,"icon":"🪄","items":["velho","kokinhattu","kissa","pupu","kukka","kukkakaulus","sieni","sadekeha","viikset","silmalappu","ankka","viitta","dinopiikit","haineva","perhonen","enkeli"]},{"id":"sturgeon","en":"Plastic Sturgeon","fi":"Plastic Sturgeon","level":30,"icon":"🐟","items":[]}];
  PN.shopFor = (id) => PN.SHOPS.find((shop) => shop.items.includes(id));

  /* Finds from the lake bottom. */
  const TRINKETS = [
    { id: 'kivi', fi: 'Sileä kivi', en: 'Smooth pebble', rarity: 1, note: 'Polished by the lake for a thousand years.' },
    { id: 'kapy', fi: 'Käpy', en: 'Pine cone', rarity: 1, note: 'Sank all the way from the shore.' },
    { id: 'lapanen', fi: 'Lapanen', en: 'Lost mitten', rarity: 1, note: "Somebody's hand got cold." },
    { id: 'uistin', fi: 'Uistin', en: 'Fishing lure', rarity: 2, note: 'The one that got away took this with it.' },
    { id: 'markka', fi: 'Vanha markka', en: 'Old markka coin', rarity: 2, note: "Finland's money before the euro." },
    { id: 'avain', fi: 'Vanha avain', en: 'Old key', rarity: 2, note: 'To a boathouse, maybe.' },
    { id: 'tuohivene', fi: 'Tuohivene', en: 'Birch-bark boat', rarity: 2, note: 'A toy boat folded from birch bark.' },
    { id: 'poronkello', fi: 'Poronkello', en: 'Reindeer bell', rarity: 3, note: 'It still rings under water.' },
    { id: 'kuksa', fi: 'Kuksa', en: 'Kuksa cup', rarity: 3, note: "A cup carved from birch. Lapland's travel mug." },
    { id: 'pulloposti', fi: 'Pulloposti', en: 'Message in a bottle', rarity: 3, note: 'The note inside says: hei!' },
    { id: 'meripihka', fi: 'Meripihka', en: 'Amber', rarity: 4, note: 'Ancient resin, warm as honey.' },
    { id: 'jokihelmi', fi: 'Jokihelmi', en: 'River pearl', rarity: 4, note: 'From a river mussel. Very rare, very shiny.' },
  ];

  /* Finnish words picked up along the way. */
  const WORDS = [
    { id: 'norppa', fi: 'norppa', en: 'ringed seal', note: 'The small seal of northern lakes and seas.' },
    { id: 'kuutti', fi: 'kuutti', en: 'seal pup' },
    { id: 'kala', fi: 'kala', en: 'fish' },
    { id: 'herkku', fi: 'herkku', en: 'treat' },
    { id: 'nalka', fi: 'nälkä', en: 'hunger' },
    { id: 'kylpy', fi: 'kylpy', en: 'bath' },
    { id: 'uni', fi: 'uni', en: 'sleep', note: 'Also the word for a dream.' },
    { id: 'hyvaa_yota', fi: 'hyvää yötä', en: 'good night' },
    { id: 'huomenta', fi: 'hyvää huomenta', en: 'good morning' },
    { id: 'kiitos', fi: 'kiitos', en: 'thank you' },
    { id: 'kakka', fi: 'kakka', en: 'poo' },
    { id: 'avanto', fi: 'avanto', en: 'hole in the ice', note: 'Finns swim in these. On purpose.' },
    { id: 'aarre', fi: 'aarre', en: 'treasure' },
    { id: 'pallo', fi: 'pallo', en: 'ball' },
    { id: 'leikki', fi: 'leikki', en: 'play' },
    { id: 'kauppa', fi: 'kauppa', en: 'shop' },
    { id: 'pipo', fi: 'pipo', en: 'woolly hat' },
    { id: 'kaulaliina', fi: 'kaulaliina', en: 'scarf' },
    { id: 'lyhty', fi: 'lyhty', en: 'lantern' },
    { id: 'pesa', fi: 'pesä', en: 'den', note: 'Ringed seals raise their pups in a snow den on the ice.' },
    { id: 'lumi', fi: 'lumi', en: 'snow' },
    { id: 'pakkanen', fi: 'pakkanen', en: 'hard frost', note: 'Proper cold, well below zero.' },
    { id: 'revontulet', fi: 'revontulet', en: 'northern lights',
      note: 'Literally fox fires. In the old story a fox sweeps sparks into the sky with its tail.' },
    { id: 'kaamos', fi: 'kaamos', en: 'polar night', note: 'Midwinter in Lapland, when the sun stays below the horizon.' },
    { id: 'yoton_yo', fi: 'yötön yö', en: 'nightless night', note: 'Midsummer, when the sun does not set.' },
    { id: 'sininen_hetki', fi: 'sininen hetki', en: 'the blue moment', note: 'Winter twilight, when the snow glows blue.' },
    { id: 'kuu', fi: 'kuu', en: 'moon' },
    { id: 'tahti', fi: 'tähti', en: 'star' },
    { id: 'aurinko', fi: 'aurinko', en: 'sun' },
    { id: 'talvi', fi: 'talvi', en: 'winter' },
    { id: 'kevat', fi: 'kevät', en: 'spring' },
    { id: 'kesa', fi: 'kesä', en: 'summer' },
    { id: 'syksy', fi: 'syksy', en: 'autumn' },
    { id: 'sauna', fi: 'sauna', en: 'sauna', note: 'The one Finnish word the whole world borrowed.' },
    { id: 'loyly', fi: 'löyly', en: 'sauna steam' },
    { id: 'ystava', fi: 'ystävä', en: 'friend' },
    { id: 'rakas', fi: 'rakas', en: 'dear one' },
    { id: 'perhe', fi: 'perhe', en: 'family' },
    { id: 'anteeksi', fi: 'anteeksi', en: 'sorry' },
    { id: 'sisu', fi: 'sisu', en: 'grit', note: 'Quiet determination. Getting through it anyway.' },
    { id: 'onnea', fi: 'onnea', en: 'congratulations' },
    { id: 'heihei', fi: 'hei hei', en: 'bye bye' },
  ];

  const kinds = (o) => Object.keys(o).filter((k) => o[k] > 0).length;
  const ownedOf = (s, list) => list.filter((it) => s.owned[it.id]).length;

  /* Awards. test(state) is checked after every action. */
  const AWARDS = [
    { id: 'first_bite', t: 'First bite', d: 'Feed your seal.', c: 10, test: (s) => s.counters.feeds >= 1 },
    { id: 'clean', t: 'Squeaky clean', d: 'Get your seal clean in the sauna.', c: 10, test: (s) => s.counters.washes >= 1 },
    { id: 'goodnight', t: 'Hyvää yötä', d: 'Tuck your seal in.', c: 10, test: (s) => s.counters.tucks >= 1 },
    { id: 'friend', t: 'Ystävä', d: 'Stroke your seal 100 times.', c: 25, test: (s) => s.counters.pets >= 100 },
    { id: 'bestfriend', t: 'Paras ystävä', d: 'Stroke your seal 1,000 times. It means best friend.', c: 80, test: (s) => s.counters.pets >= 1000 },
    { id: 'patrol', t: 'Poo patrol', d: 'Clear away 20 poos.', c: 25, test: (s) => s.counters.poops >= 20 },
    { id: 'avanto', t: 'Avanto!', d: 'Send your seal on a dive.', c: 10, test: (s) => s.counters.dives >= 1 },
    { id: 'deep', t: 'Deep diver', d: 'Dive 25 times.', c: 50, test: (s) => s.counters.dives >= 25 },
    { id: 'fish5', t: 'Fish spotter', d: 'Discover 5 kinds of fish.', c: 20, test: (s) => kinds(s.fish) >= 5 },
    { id: 'fish10', t: 'Fish scholar', d: 'Discover 10 kinds of fish.', c: 50, test: (s) => kinds(s.fish) >= 10 },
    { id: 'fishall', t: 'Kalakuningas', d: 'Discover every fish in the lake. It means fish king.', c: 150, test: (s) => kinds(s.fish) >= FISH.length },
    { id: 'finds5', t: 'Beachcomber', d: 'Find 5 different treasures.', c: 30, test: (s) => kinds(s.trinkets) >= 5 },
    { id: 'findsall', t: 'Aarteenetsijä', d: 'Find every treasure. It means treasure hunter.', c: 150, test: (s) => kinds(s.trinkets) >= TRINKETS.length },
    { id: 'words10', t: 'Ten words', d: 'Learn 10 Finnish words.', c: 20, test: (s) => Object.keys(s.words).length >= 10 },
    { id: 'words30', t: 'Sanaseppä', d: 'Learn 30 Finnish words. It means wordsmith.', c: 80, test: (s) => Object.keys(s.words).length >= 30 },
    { id: 'lvl5', t: 'Close friends', d: 'Reach friendship level 5.', c: 30, test: (s) => PN.Sim.level(s).level >= 5 },
    { id: 'lvl10', t: 'Inseparable', d: 'Reach friendship level 10.', c: 80, test: (s) => PN.Sim.level(s).level >= 10 },
    { id: 'lvl15', t: 'Sielunkumppani', d: 'Reach friendship level 15. It means soulmate.', c: 150, test: (s) => PN.Sim.level(s).level >= 15 },
    { id: 'young', t: 'Growing up', d: 'Your pup becomes a young seal.', c: 40, test: (s) => s.stage >= 1 },
    { id: 'adult', t: 'All grown up', d: 'Your seal is fully grown.', c: 80, test: (s) => s.stage >= 2 },
    { id: 'perhe', t: 'Perhe', d: 'Welcome a pup of your own.', c: 60, test: (s) => s.pups.length + s.family.length >= 1 },
    { id: 'proud', t: 'Proud parent', d: 'Raise a pup until it is ready for the lake.', c: 100, test: (s) => s.counters.pupsGrown >= 1 },
    { id: 'streak3', t: 'Three days running', d: 'Visit 3 days in a row.', c: 20, test: (s) => s.gift.streak >= 3 },
    { id: 'streak7', t: 'A whole week', d: 'Visit 7 days in a row.', c: 60, test: (s) => s.gift.streak >= 7 },
    { id: 'streak30', t: 'Kuukausi', d: 'Visit every day for a month.', c: 200, test: (s) => s.gift.streak >= 30 },
    { id: 'catch25', t: 'Quick flippers', d: 'Catch 25 fish in one Fish Rain.', c: 30, test: (s) => s.counters.bestCatch >= 25 },
    { id: 'ball20', t: 'Nose for it', d: 'Bounce the ball 20 times in one go.', c: 30, test: (s) => s.counters.bestBall >= 20 },
    { id: 'aurora', t: 'Revontulet', d: 'See the northern lights.', c: 30, test: (s) => !!s.seen.aurora },
    { id: 'kaamos', t: 'Kaamos', d: 'Visit during the polar night.', c: 30, test: (s) => !!s.seen.kaamos },
    { id: 'yoton', t: 'Yötön yö', d: 'Visit under the midnight sun.', c: 30, test: (s) => !!s.seen.midnightSun },
    { id: 'owl', t: 'Night owl', d: 'Visit between 1 and 4 in the morning.', c: 15, test: (s) => !!s.seen.owl },
    { id: 'early', t: 'Early bird', d: 'Visit between 5 and 7 in the morning.', c: 15, test: (s) => !!s.seen.early },
    { id: 'hats3', t: 'Hat stand', d: 'Own 3 things for the head.', c: 30, test: (s) => ownedOf(s, WEAR.filter((w) => w.slot === 'head')) >= 3 },
    { id: 'home5', t: 'Oma koti kullan kallis', d: 'Own 5 things for the shore. The saying goes: your own home is worth gold.', c: 60, test: (s) => ownedOf(s, DECOR) >= 5 },
    { id: 'wear10', t: 'Dressing-up box', d: 'Own 10 things to wear.', c: 60, test: (s) => ownedOf(s, WEAR) >= 10 },
    { id: 'wear25', t: 'Walk-in wardrobe', d: 'Own 25 things to wear.', c: 150, test: (s) => ownedOf(s, WEAR) >= 25 },
    { id: 'home12', t: 'Kylä', d: 'Own 12 things for the shore. It means village.', c: 150, test: (s) => ownedOf(s, DECOR) >= 12 },
    { id: 'loyly', t: 'Löyly', d: 'Take a sauna.', c: 30, test: (s) => s.counters.saunas >= 1 },
    { id: 'sorry', t: 'Anteeksi', d: 'Make up after an angry spell.', c: 10, test: (s) => s.counters.forgiven >= 1 },
  ];

  /* Names to suggest, with what they mean. */
  const NAMES = [
    ['Pulla', 'sweet bun'], ['Lumi', 'snow'], ['Nuppu', 'bud'], ['Kuura', 'hoarfrost'], ['Helmi', 'pearl'],
    ['Taika', 'magic'], ['Pyry', 'snow flurry'], ['Tuisku', 'blizzard'], ['Muru', 'crumb, darling'],
    ['Hilla', 'cloudberry'], ['Sulo', 'charm'], ['Viima', 'icy wind'], ['Halla', 'night frost'],
    ['Pilvi', 'cloud'], ['Tähti', 'star'], ['Usva', 'mist'], ['Hippu', 'nugget'], ['Mustikka', 'bilberry'],
    ['Puolukka', 'lingonberry'], ['Sisu', 'grit'], ['Kide', 'crystal'], ['Routa', 'ground frost'],
    ['Sumu', 'fog'], ['Nietos', 'snowdrift'],
  ];

  const STAGES = [
    { fi: 'kuutti', en: 'pup' },
    { fi: 'nuori norppa', en: 'young seal' },
    { fi: 'norppa', en: 'grown seal' },
  ];

  /* Economy dial. Shop prices are doubled and earnings cut to two thirds. Cosmetics (wear and decor)
     cost 12x their base price at the top end, but are then spread on a curve so the cheapest sits near
     cosmeticFloor coins and the dearest stays put. Every fish fills a quarter less. Change these to retune. */
  /* Mini-games and what they cost to unlock. Nose Ball, Seal Seat Shuffle and Fish Rain are free from the start (with the dive, that is four things to do straight away); the rest are bought with coins. */
  const GAMES = {
    // len: about how many seconds a usual play lasts, so the Play menu can show what a game does to her happiness for a whole play
    shuffle: { len: 55, joyMul: 1.04, price: 0, muck: 3, title: 'Seal Seat Shuffle', icon: 'seal', tint: 'sky', text: 'Choose an empty seat as far away from others as possible, be quick.', best: 'best_shuffle', pay: [0.172, 0.7], unit: 'points out of 2,000' },
    ball: { len: 25, joyMul: 1.16, price: 0, muck: 7, title: 'Nose Ball', icon: 'up', tint: 'warm', text: 'Keep the ball in the air for as long as you can.', best: 'bestBall', pay: [0.648, 1.1] },
    catch: { len: 45, joyMul: 1.1, price: 0, muck: 6, title: 'Fish Rain', icon: 'fish', tint: 'sea', text: 'Slide left and right to catch the fish.', best: 'bestCatch', pay: [0.777, 1] },
    swim: { len: 50, joyMul: 1.05, price: 600, muck: 3, title: 'Swimmy Seal', icon: 'drop', tint: 'sea', text: 'Tap to swim. Your points from all three goes add up.', best: 'best_swim_total', pay: [1.3, 1.03], unit: 'total points', mumUnit: 'total points' },
    stack: { len: 40, joyMul: 1.05, price: 750, muck: 6, title: 'Ice Cream Stack', icon: 'stack', tint: 'sea', text: 'Tap to stack each scoop neatly. Overhanging bits tumble off.', best: 'best_stack', pay: [0.704, 0.96], unit: 'scoops stacked' },
    stackco: { len: 70, price: 0, dev: true, coop: true, muck: 6, title: 'Ice Cream Stack Co-op', icon: 'stack', tint: 'rose', text: 'Build one ice cream together, taking turns. Every scoop lands on the last one.', best: 'best_stackco', pay: [0.66, 0.96], unit: 'points' },   // developer mode (5 Dec 2026): two seals take turns on one tower, online with a friend or on one phone. Score = scoops + 1 per perfect, so pay is the solo stack's scaled down by the usual share of perfects (about 1.2 points a scoop); tuned again before release
    puff: { len: 50, joyMul: 1.05, price: 850, muck: 5, title: 'Puffer Sweeper', icon: 'flag', tint: 'warm', text: 'Minesweeper-style game. Find and flag the pufferfish.', best: 'best_puff', pay: [66.7, -0.3], low: true, quick: 10, unit: 'to clear the ice' },
    zamboni: { len: 300, price: 900, ext: true, clip: true, muck: 2, title: 'Zamboni Run', icon: 'snow', tint: 'sky', text: 'Drive the ice machine over every rough square. The rinks never stop, but the spare fuel shrinks.', best: 'best_zamboni', pay: [3, 1], unit: 'points' },   // released 17 Dec 2026 for 900 coins (owner). An endless route puzzle, all in zamboni.js. Score: a point a rink plus the fuel left. Pay cut from [5.5, 1] to [3, 1] (owner, 17 Dec): the owner's first runs paid 66.7 coins/min (15.5 points in 90 s) because the first rinks carry most of the points; at [3, 1] that is ~36, a steady run to rink 6 ~28, to rink 9 ~21, and the 150 cap (50 points) is out of reach.
    hop: { len: 52, price: 0, dev: true, ext: true, claude: true, muck: 4, title: 'Floe Hop', icon: 'up', tint: 'sea', text: 'Hold to aim, let go to hop from floe to floe. Land in the middle for a Perfect.', best: 'best_hop', pay: [1.3, 0.7], unit: 'points' },   // a Claude game (developer mode, 17 Dec 2026), all in hop.js; shown only through the "Claude games" row. Pay from the bots in tools/clinic/hop_check.cjs: Perfect streaks make the best scores run far ahead, so the pay grows slower than the score (bots earn about 17, 23, 31 and 40 coins a minute from new to expert); not tuned on real plays yet
    sort: { len: 52, price: 0, dev: true, ext: true, claude: true, muck: 2, title: 'Sort the Catch', icon: 'fish', tint: 'warm', text: 'Swipe each fish to the crate with its picture. Boots go back in the lake. The crates keep swapping!', best: 'best_sort', pay: [1.9, 0.53], unit: 'points' },   // a Claude game (developer mode, 17 Dec 2026), all in sort.js; shown only through the "Claude games" row. Pay from the bots in tools/clinic/sort_check.cjs: the multiplier makes the best scores run far ahead, so the pay grows much slower than the score (bots earn about 17, 23, 30 and 40 coins a minute from new to expert); not tuned on real plays yet
    roundup: { len: 66, price: 0, dev: true, ext: true, claude: true, muck: 6, title: 'Pup Roundup', icon: 'seal', tint: 'rose', text: 'Drag to move {0}. The pups shy away, so herd them into the den. Mind the ice holes!', best: 'best_roundup', pay: [1.5, 1], unit: 'points' },   // a Claude game (developer mode, 17 Dec 2026), all in roundup.js; shown only through the "Claude games" row. Pay from the sheepdog bots in tools/clinic/roundup_check.cjs (about 22, 27, 32 and 37 coins a minute from new to expert; the bots never steer round ice holes, real players should spread wider); not tuned on real plays yet
    piano: { len: 35, joyMul: 1.1, price: 1050, muck: 3, title: 'Kantele Tiles', icon: 'piano', tint: 'sky', text: 'Tap the musical tiles as they slide down the screen.', best: 'best_piano', pay: [0.142, 1], unit: 'tiles played' },
    toss: { len: 55, joyMul: 1.1, price: 950, muck: 10, title: 'Snowball Toss', icon: 'ball', tint: 'rose', text: 'Flick the snowball into the bucket, look out for the wind!', best: 'best_toss', pay: [2.89, 1], unit: 'baskets' },
    fishnet: { len: 45, price: 0, dev: true, coop: true, ext: true, muck: 0, title: "Fish Net Frenzy", icon: "fish", tint: "sea", text: "Work one net together. Catch fish and steer round the rocks.", best: "best_fishnet", pay: [0.24, 1], unit: "fish banked" },
    canoe: { len: 120, price: 650, coop: true, ext: true, muck: 5, title: 'Seal Canoe', icon: 'canoe', tint: 'sea', text: 'Two seals paddle one canoe down the river. Paddle together to go fastest.', best: 'best_canoe', pay: [0.72, 0.8], unit: 'points' },
    sauna: { price: 0, muck: 0, title: 'Sauna', icon: 'steam', tint: 'warm', text: 'Pull {0} out of the sauna when the heat is just right.', unit: 'rounds' },   // not a game to play for coins: it is how she gets clean (see Sim.saunaDone), so it is not in GAME_ORDER
    loyly: { price: 0, muck: 0, title: 'Löyly', icon: 'steam', tint: 'warm', text: 'Hold to throw water on the stones. Keep the heat just right.', unit: 'rounds' },   // the first sauna game, back as a choice on the Sauna button (developer mode, 29 Nov); like the sauna it is how she gets clean, not in GAME_ORDER
    curl: { len: 65, joyMul: 0.997, price: 1350, muck: 7, title: 'Curling Seal', icon: 'dice', tint: 'leaf', text: 'Pull back and let go to slide. Aim for the target.', best: 'best_curl', pay: [5.88, 0.6], unit: 'points' },
    sled: { len: 25, joyMul: 1.05, price: 1650, muck: 12, title: 'Sled Run', icon: 'bolt', tint: 'warm', text: 'Avoid the trees and rocks, catch the fish and hit the ramps!', best: 'best_sled', pay: [0.00513, 1.3], unit: 'metres' },
    coffee: { len: 110, joyMul: 0.997, ext: true, price: 1150, muck: 3, title: 'Coffee Memory', icon: 'steam', tint: 'warm', text: 'Remember each customer\'s order and make the drink from memory.', best: 'best_coffee', pay: [0.849, 1.85], unit: 'drinks served' },   // ext: its rules live in coffee.js; 1,150 coins, between Kantele Tiles and Curling Seal; tuned for a player who reaches 11 drinks fairly often in about two minutes (65 coins, 31 a minute with the boost): 4 drinks pay 10, 6 pay 21, 9 pay 46, 12 pay 76, 14 pay 100, and the 150 cap is reached around 18 drinks, just after the orders stop growing at ten things
    type: { len: 65, joyMul: 1.05, price: 1450, muck: 3, title: 'Typing Seal', icon: 'keys', tint: 'sky', text: 'A word appears. Type it before the time runs out.', best: 'best_type', pay: [1.23, 1.1], unit: 'words typed' },   // dev: public since 27 Nov (1,450 coins, between Curling Seal and Sled Run). Tuned 27 Nov from one player (the owner's best is 26 words, a run of about 85 s): about 3.3 s a word, so 11 words (a typical run, 40 s) pay 20 coins and 26 words pay 52, about 31 to 35 coins a minute. The weekly auto-balance takes over once there are real stats
    bj: { len: 90, price: 2000, muck: 3, title: 'Blackjack', icon: 'dice', tint: 'leaf', text: 'Five hands against the dealer. Every win adds coins, and winning all five is a jackpot.', best: 'best_bj', pay: [0.5, 1], unit: 'tokens won' },
  };
  /* pay: [a, b] means a game pays a * score^b coins (what lands in the purse), at most 150. Tuned by simulating every game at four
     skill levels so a new player earns about 16 coins a minute, a casual one 24, a good one 31 and an expert 37, whichever game
     they play, counting the whole visit (the 3-2-1, the play, the ending). Energy goes by how long you played, not per game. */
  /* Puffer Sweeper is the odd one out: one board, and the score is the seconds it took (low: smaller is better; 0 means a pufferfish
     was woken, which pays nothing). It pays 60.5 * seconds^-0.3 (10% above the balanced rate, by request), so about 30 coins for 10 seconds or less (quick), 25 for 20 seconds,
     22 for 30, 19 for 45, 18 for a minute and 14 for two. A set board cleared faster is also more boards a minute, so quick players
     earn more a minute here than elsewhere and slow ones less: about 10, 21, 41 and 79 at the four skill levels. */
  /* Tunes for Kantele Tiles. Each note is a pitch and how long it lasts in sixteenths; a bar line (|) is only there for reading.
     bpm is the speed on the sheet; the game starts at 78 and steps up by 7.5 at every half loop to 134 (62 felt sluggish and 155 was far too fast).
     Ievan polkka is a traditional Finnish polka tune. */
  /* speed is how much faster this tune's notes come than Ievan polkka's (the game draws its tiles that much shorter, so the scroll looks the same);
     pay multiplies what each tile is worth. Both are set so that every tune earns what Ievan polkka does
     at every skill level (checked with the balance bot: within about 3 to 10% a minute from a new player to an expert), because the tunes differ in how
     fast their notes come and how many tiles a loop holds. The speed-up steps come every half of Ievan's 83 tiles, whichever tune it is. */
  PN.SONGS = {
    // New tunes match Ievan's mean tap rate, capped at Maamme's fastest interval.
    // pay compensates any cap; original phrasing and the shared difficulty ramp are preserved.
    // Traditional melody; melody-only game transcription. Source: https://trillian.mit.edu/~jc/music/abc/polka/Sakkijarven_P.abc
    sakkijarven: { title: "Säkkijärven polkka", bpm: 100, speed: 1.17, pay: 1.0, notes: "A4:2 E4:2 D4:2 C4:2 | C4:2 B3:2 B3:2 C4:1 D4:1 | E4:3 D4:1 C4:2 B3:2 | B3:2 A3:2 A3:2 C4:1 E4:1 | A4:2 E4:2 D4:2 C4:2 | C4:2 B3:2 B3:2 C4:1 D4:1 | E4:2 D4:2 C4:2 B3:2 | A3:6 E4:2 | A4:2 E4:2 D4:2 C4:2 | C4:2 B3:2 B3:2 C4:1 D4:1 | E4:3 D4:1 C4:2 B3:2 | B3:2 A3:2 A3:2 C4:1 E4:1 | A4:2 E4:2 D4:2 C4:2 | C4:2 B3:2 B3:2 C4:1 D4:1 | E4:2 D4:2 C4:2 B3:2 | A3:6 E4:2 | A3:1 B3:1 C4:1 D4:1 E4:2 A4:2 | A4:2 G#4:2 G#4:1 A4:1 B4:2 | E4:1 F#4:1 G#4:1 A4:1 B4:2 C5:2 | B4:2 A4:2 A4:1 G#4:1 A4:2 | A3:1 B3:1 C4:1 D4:1 E4:2 A4:2 | A4:2 G#4:2 G#4:1 A4:1 B4:2 | E4:2 E4:2 F#4:2 G#4:2 | A4:8 | A3:1 B3:1 C4:1 D4:1 E4:2 A4:2 | A4:2 G#4:2 G#4:1 A4:1 B4:2 | E4:1 F#4:1 G#4:1 A4:1 B4:2 C5:2 | B4:2 A4:2 A4:1 G#4:1 A4:2 | A3:1 B3:1 C4:1 D4:1 E4:2 A4:2 | A4:2 G#4:2 G#4:1 A4:1 B4:2 | E4:2 E4:2 F#4:2 G#4:2 | A4:8" },
    // Traditional melody; melody-only game transcription. Source: https://trillian.mit.edu/~jc/music/abc/Finland/KarjalanKunnailla_Gm.abc
    karjalan: { title: "Karjalan kunnailla", bpm: 100, speed: 3.11, pay: 1.0, notes: "D4:4 | Bb4:8 D4:2 F4:2 | A4:4 A4:4 Bb4:4 | G4:8 G4:4 | D4:8 Bb3:2 D4:2 | F4:4 F4:4 A4:4 | G4:4 G4:4 Eb4:4 | D4:8 Eb4:4 | F4:8 D4:2 D4:2 | Bb4:8 D5:4 | A4:4 A4:4 Bb4:4 | G4:8 A4:4 | D4:8 Bb4:4 | G4:4 G4:4 Bb4:4 | D5:8 F#4:4 | A4:8 Bb4:4 | G4:8" },
    // Traditional melody; melody-only game transcription. Source: https://selkolaulukirja.fi/wp-content/uploads/31487388_selkolaulukirja_1_nuotilla_036.pdf
    kalliolle: { title: "Kalliolle, kukkulalle", bpm: 100, speed: 1.95, pay: 1.0, notes: "E4:3 B3:1 E4:4 G4:4 | F#4:3 D#4:1 F#4:4 A4:4 | B4:3 G4:1 E4:4 G4:3 G4:1 | F#4:3 D#4:1 E4:8 | E4:3 B3:1 E4:4 G4:4 | F#4:3 D#4:1 F#4:4 A4:4 | B4:3 G4:1 E4:4 G4:3 G4:1 | F#4:3 D#4:1 E4:8 | E4:3 G4:1 B4:4 B4:4 | F#4:3 G4:1 A4:4 A4:4 | B4:3 G4:1 E4:4 G4:3 G4:1 | F#4:3 D#4:1 E4:8 | E4:3 G4:1 B4:4 B4:4 | F#4:3 G4:1 A4:4 A4:4 | B4:3 G4:1 E4:4 G4:3 G4:1 | F#4:3 D#4:1 E4:8" },

    // Public domain compositions; original synthesized melody playback, no third-party recordings.
    // Maamme: Fredrik Pacius (1848); National Library source: https://www.finna.fi/Record/fikka.5828760
    maamme: { title: 'Maamme · Finnish national anthem', bpm: 90, speed: 1.96, pay: 1.38, notes: 'E4:2 C#4:2 D4:2 | E4:6 A4:2 B4:3 E4:1 | C#5:8 A4:4 | F#4:3 B4:1 A4:4 G#4:4 | A4:8 | E4:4 | B4:3 A4:1 G#4:2 F#4:2 E4:2 D4:2 | C#4:2 F#4:2 E4:4 E4:4 | B4:3 A4:1 G#4:2 F#4:2 E4:2 D4:2 | C#4:2 F#4:2 E4:6 E4:2 | A4:3 E4:1 C#4:2 E4:2 A4:2 B4:2 | C#5:8 A4:4 | F#4:3 B4:1 A4:4 G#4:4 | A4:8 | E4:4 | B4:3 A4:1 G#4:2 F#4:2 E4:2 D4:2 | C#4:2 F#4:2 E4:4 E4:4 | B4:3 A4:1 G#4:2 F#4:2 E4:2 D4:2 | C#4:2 F#4:2 E4:6 E4:2 | A4:3 E4:1 C#4:2 E4:2 A4:2 B4:2 | C#5:8 A4:4 | F#4:3 B4:1 A4:4 G#4:4 | A4:8' },
    ievan: { title: 'Ievan polkka', bpm: 100, notes:
      'D4:2 G4:2 G4:3 A4:1 Bb4:2 G4:1 G4:2 G4:1 G4:1 Bb4:1 | A4:2 F4:2 F4:2 A4:2 Bb4:2 G4:2 G4:2 G4:1 G4:1 | '
      + 'D4:2 G4:2 G4:3 A4:1 Bb4:2 G4:2 G4:2 G4:1 Bb4:1 | D5:1 D5:1 D5:1 C5:1 Bb4:2 A4:2 Bb4:2 G4:2 G4:2 G4:1 Bb4:1 | '
      + 'D5:2 D5:2 C5:2 Bb4:2 A4:2 F4:2 F4:2 F4:1 A4:1 | C5:1 C5:1 C5:1 C5:1 Bb4:1 Bb4:1 A4:1 A4:1 Bb4:2 G4:2 G4:2 G4:1 Bb4:1 | '
      + 'D5:2 D5:2 C5:2 Bb4:2 A4:1 A4:1 F4:2 F4:2 F4:1 A4:1 | C5:1 C5:1 C5:1 C5:1 Bb4:1 Bb4:1 A4:1 A4:1 Bb4:2 G4:2 G4:3 G4:1' },
  };
  /* muck: how mucky a game leaves her, in cleanliness points a minute of play (sim.js: a mucky seal earns less). Sledging and
     snowballs are the muckiest; the piano, the card table and anything in the water the least. */
  /* Typing Seal (a game behind developer mode). Words in three tiers, single spaces only. English is plain a to z; Finnish uses proper ä, ö and å (the owner said so, 27 Nov; the typing check lower-cases and NFC-normalises what is typed, so Ä and Ö work). Finnish customer names still have no accents.
     A run starts in tier 1 and drifts to tier 3 (longer words and short phrases) as it goes. An online race uses one language for both players (the inviter's). */
  const TW = (s) => s.split(/\s+/).filter(Boolean);
  const TWP = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);   // tier 3 holds phrases, so it is split on commas
  PN.TYPE_WORDS = {
    en: [
      TW('seal fish ice snow cold nose pup sled swim wave floe fin tail dive slide pool hole gull hat bell star moon sun sky wind frost cosy nap fur paw lake pine fir coat boot mitt tea jam bun cake milk egg ball kite song hop run jump play nest rock sand ship boat net hook bait snack bay peak drift flake chill brisk glide splash whale bubble'),
      TW('winter frozen icicle glacier whisker flipper blubber iceberg harbour fishing skating sledging cuddle tummy bubbles shiver mitten snowman snowball lantern cabin coffee cocoa pancake blanket sunrise sunset reindeer walrus penguin herring salmon perch pike whitefish forest meadow cuddly sparkle freezing slippery'),
      TWP('snowflake, snowstorm, avalanche, shimmering, frostbitten, northern lights, icy water, fresh herring, cold wet nose, sleepy little seal, slippery ice, a fish for lunch, belly flop, winter wonderland, warm woolly hat, hot chocolate, chilly morning, cosy blanket, splashing waves, arctic breeze, seal on the ice, catch the fish, frozen lake, snowy mountain, quiet snowfall, fluffy white pup, dive under the ice, sunny winter day'),
    ],
    fi: [
      TW('kala lumi meri vesi kivi puu reki pipo sukka hiihto hanki tuuli pilvi kuu aalto sauna pulla kahvi maito mehu puuro kana nokka lokki ahven hauki lohi siika saari ranta polku talo tupa kello lahja joulu kuusi koivu kuutti norppa uida turkki tassu huivi lapanen takki hattu kaakao jää löyly kämmen järvi käpy tähti pöllö kenkä'),
      TW('pakkanen revontulet lumipallo lumiukko pulkka luistin sukset lapaset villasukat kalastaja silakka saaristo majakka laituri purjevene pyydys verkko merikotka kalalokki hylkeet kinos huurre taivas aurinko nuotio takka lyhty tunturi kalakeitto mustikka puolukka karhu kettu ilves saukko hanhi joutsen kurki jäälautta jääpuikko jääkarhu jäätelö lämmin kylmä ystävä pehmeä päivä'),
      TWP('lumihiutale, lumimyrsky, revontulet taivaalla, pikku norppa, iso kala, kuuma sauna, valkoinen lumi, tuore silakka, lumi sataa, talvi tulee, kuu paistaa, tuuli puhaltaa, norppa nukkuu, kala uiskentelee, pakkanen paukkuu, kuutti uimassa, nopea norppa, villasukat jalassa, kuuma kaakao, norppa saa kalan, iso lumipallo, musta kahvi, harmaa norppa, norppa uiskentelee, lumiset kuuset, tuulinen ranta, pieni kuutti, puro solisee, jäällä on kylmä, löyly lämmittää, pehmeä jää, järvi jäätyy, lämmin kämmen, hyvää päivää, tähti tuikkii, pöllö huhuilee'),
    ],
  };
  /* The typing window: a base plus so many seconds a letter, and the seconds a letter gets shrink with every word until they hit the floor. Mum Mode gets longer. */
  PN.TYPE = { lives: 3, mumLives: 5, show: 1.5, base: 0.56, perStart: 0.52, perDecay: 0.965, perFloor: 0.19, mumTime: 1.8 };   // about 30% more forgiving than before (27 Nov, by request)
  PN.typeWindow = (n, len, mum) => (PN.TYPE.base + len * Math.max(PN.TYPE.perFloor, PN.TYPE.perStart * Math.pow(PN.TYPE.perDecay, n))) * (mum ? PN.TYPE.mumTime : 1);
  PN.mmss = (s) => Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2);
  PN.GAME_ORDER = ['ball', 'shuffle', 'catch', 'swim', 'stack', 'stackco', 'canoe', 'fishnet', 'puff', 'zamboni', 'hop', 'sort', 'roundup', 'toss', 'piano', 'coffee', 'curl', 'type', 'sled', 'bj'];
  PN.GAMES = GAMES;
  /* Left- or right-handed (4 Dec, for everyone): main.js sets the class from Settings. Games keep their bars and gauges on the side away from
     the playing hand, so the part you touch sits under your thumb. Right-handed is the default: bars on the left, the touch area on the right. */
  PN.lefty = () => document.documentElement.classList.contains('lefty');
  /* The Google Play app is the same game opened in an Android wrapper (a Trusted Web Activity). The wrapper opens it with ?app=play, or
     with an android-app:// referrer; the flag lives in sessionStorage because the wrapper shares storage with Chrome and a saved flag would
     leak into ordinary browsing. In that app Blackjack (simulated gambling, a higher store rating) is a developer-only game, so players
     never see it, and the Brains list leaves it out. Saves are untouched: a Blackjack bought on the web is still owned. */
  PN.PLAY_APP = (() => {
    try {
      if (typeof location === 'undefined') return false;
      let on = false;
      try { on = sessionStorage.getItem('pikkunorppa.playapp') === '1'; } catch (e) { /* storage blocked */ }
      if (/[?&]app=play\b/.test(location.search) || /^android-app:\/\//.test(document.referrer || '')) {
        on = true;
        try { sessionStorage.setItem('pikkunorppa.playapp', '1'); } catch (e) { /* storage blocked */ }
      }
      return on;
    } catch (e) { return false; }
  })();
  if (PN.PLAY_APP) GAMES.bj.dev = true;
  PN.MUM_GAME_TEXT = {
    swim: 'Tap to swim up and slip through the gaps. You get one go.',
    toss: 'Follow the guide to flick the snowball into the bucket. You get five misses.',
    piano: 'Tap the green tiles in order before they slide off the bottom.',
  };
  /* Pup skills (18 Nov 2026). A pup at home learns from what the family does: every game played while she is home is practice in
     that game's skill, and cuddles and saunas are practice in Care. Her best skill when she grows up is what she becomes (Sim.pupSpec),
     an all-rounder when her two best are close. Every pup raised adds to the family bonus on all game coins, and a grown pup who is
     visiting helps in the games of their own skill. The numbers are in Sim.T (famBonusEach and below). */
  PN.SKILLS = {
    water: { icon: 'drop', tint: 'sea', name: 'Swimming', spec: 'Swimmer', games: ['catch', 'swim', 'canoe', 'fishnet', 'hop'] },
    sport: { icon: 'ball', tint: 'warm', name: 'Sports', spec: 'Sporty', games: ['ball', 'stack', 'stackco', 'toss', 'curl', 'sled', 'roundup'] },
    brain: { icon: 'star', tint: 'sky', name: 'Brains', spec: 'Clever', games: ['shuffle', 'puff', 'zamboni', 'sort', 'piano', 'type', 'coffee', 'bj'] },
    care: { icon: 'heart', tint: 'rose', name: 'Care', spec: 'Cuddler', games: [] },   // cuddles and saunas
  };
  PN.SKILL_ORDER = ['water', 'sport', 'brain', 'care'];
  if (PN.PLAY_APP) PN.SKILLS.brain.games = PN.SKILLS.brain.games.filter((g) => g !== 'bj');
  PN.skillOf = (game) => PN.SKILL_ORDER.find((k) => PN.SKILLS[k].games.indexOf(game) >= 0) || null;
  const ECON = { price: 2, food: 1.25, cosmetic: 6, cosmeticFloor: 200, cosmeticCut: 0.85, earn: 2 / 3, fishFood: 0.75 };   // food: fish and food cost a quarter more; cosmeticCut: things to wear and for the shore cost 15% less
  PN.ECON = ECON;
  [FISH, FOODS].forEach((list) => list.forEach((x) => { if (x.price) x.price = Math.round(x.price * ECON.price * (x.med ? 1 : ECON.food)); }));
  {
    const cos = WEAR.concat(DECOR).filter((x) => x.price);
    const old = (x) => x.price * ECON.price * ECON.cosmetic;
    const lo = Math.min.apply(null, cos.map(old)), hi = Math.max.apply(null, cos.map(old));
    const k = Math.log(hi / ECON.cosmeticFloor) / Math.log(hi / lo);
    cos.forEach((x) => {
      const v = ECON.cosmeticFloor * Math.pow(old(x) / lo, k) * ECON.cosmeticCut;
      x.price = Math.round(v / 10) * 10;
    });
  }
  FISH.forEach((f) => { f.food = Math.max(3, Math.round(f.food * ECON.fishFood)); });
  AWARDS.forEach((a) => { a.c = Math.max(1, Math.round(a.c * ECON.earn)); });

  /* One lookup for everything that can be owned, eaten or found. */
  const items = {};
  FISH.forEach((f) => { items[f.id] = Object.assign({ kind: 'fish', joy: 2 }, f); });
  FOODS.forEach((f) => { items[f.id] = Object.assign({ kind: f.med ? 'med' : 'food' }, f); });
  WEAR.forEach((w) => { items[w.id] = Object.assign({ kind: 'wear' }, w); });
  DECOR.forEach((d) => { items[d.id] = Object.assign({ kind: 'decor' }, d); });
  TRINKETS.forEach((t) => { items[t.id] = Object.assign({ kind: 'trinket' }, t); });
  items.ball = { id: 'ball', kind: 'toy', fi: 'Pallo', en: 'Ball' };

  const byId = (list) => list.reduce((m, x) => { m[x.id] = x; return m; }, {});

  PN.DATA = { FISH, FOODS, WEAR, DECOR, WEAR_CATS, DECOR_CATS, TRINKETS, WORDS, AWARDS, NAMES, STAGES,
    words: byId(WORDS), awards: byId(AWARDS) };
  PN.items = items;
})(window.PN = window.PN || {});

