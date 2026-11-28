/* Pikku Norppa: British DLC, stage 2 (28 Nov 2026): food and drink.
   While the British DLC theme is on (theme.js), the seal's fish and shop food become British scran, the energy drinks become
   alcohol-free lager, fizzy pop and alcohol-free stout (0.0, to keep the age rating low), coffee becomes a cuppa and cloudberry juice becomes honey and lemon. Only names, notes and pictures change: every
   item keeps its id, price, rarity and how much it fills, so saves, balancing and stats stay the same. */
(function (PN) {
  'use strict';
  if (!PN.Theme || !PN.Theme.geezer) return;

  /* id: [emoji, picture background, English name, Finnish name, English note, Finnish note] */
  const FOOD = {
    muikku: ['🍟', '#f6d27a', 'Chip butty', 'Ranskalaisvoileipä', 'Chips in a buttered roll. Dave calls it a balanced meal.', 'Ranskalaisia voidellussa sämpylässä. Daven mielestä tasapainoinen ateria.'],
    kuore: ['🥐', '#f0c890', 'Sausage roll', 'Makkarapiirakka', 'Flaky pastry, warm sausage, crumbs everywhere.', 'Lehtitaikinaa, lämmin makkara ja muruja joka paikassa.'],
    ahven: ['🥓', '#f3b3a0', 'Bacon butty', 'Pekonisämpylä', 'With brown sauce. Never ketchup. Never.', 'Ruskean kastikkeen kanssa. Ei koskaan ketsuppia. Ei koskaan.'],
    sarki: ['🍞', '#f2a65a', 'Beans on toast', 'Papuja paahtoleivällä', 'Ready in three minutes. Dave\'s signature dish.', 'Valmis kolmessa minuutissa. Daven nimikkoannos.'],
    kiiski: ['🍩', '#f5b8cf', 'Jam doughnut', 'Hillomunkki', 'Impossible to eat without licking your lips.', 'Mahdoton syödä nuolematta huulia.'],
    siika: ['🥚', '#e9d3a6', 'Scotch egg', 'Skotlantilainen muna', 'An egg in a sausage jacket. Nobody knows who thought of it.', 'Muna makkaratakissa. Kukaan ei tiedä, kuka sen keksi.'],
    harjus: ['🥧', '#e8c07a', 'Pork pie', 'Porsaspiiras', 'Best eaten cold, straight from the fridge, at midnight.', 'Parasta kylmänä, suoraan jääkaapista, keskiyöllä.'],
    made: ['🥟', '#efcf95', 'Cornish pasty', 'Cornish-piirakka', 'A crimped pasty full of beef and potato.', 'Poimutettu piirakka täynnä naudanlihaa ja perunaa.'],
    hauki: ['🌭', '#d9b48a', 'Bangers and mash', 'Makkaraa ja muusia', 'Swimming in onion gravy, just how Dave likes it.', 'Sipulikastikkeessa, juuri niin kuin Dave tykkää.'],
    kuha: ['🥔', '#d8c39a', 'Jacket potato', 'Uuniperuna', 'With cheese and beans. Proper comfort food.', 'Juuston ja papujen kanssa. Kunnon lohturuokaa.'],
    taimen: ['🍲', '#c9a27a', 'Hotpot', 'Pataruoka', 'Lamb and sliced potatoes, slow cooked all afternoon.', 'Lammasta ja perunaviipaleita, haudutettu koko iltapäivän.'],
    nieria: ['🍗', '#e6a873', 'Sunday roast', 'Sunnuntaipaisti', 'Roast beef, Yorkshire puddings and far too much gravy.', 'Paahtopaistia, Yorkshire-puddingeja ja aivan liikaa kastiketta.'],
    lohi: ['🍳', '#f4d58a', 'Full English', 'Englantilainen aamiainen', 'Eggs, bacon, sausages, beans and toast. Breakfast at any hour.', 'Munia, pekonia, makkaraa, papuja ja paahtoleipää. Aamiainen mihin aikaan tahansa.'],
    kultamuikku: ['🌟', '#ffd34d', 'Golden pie', 'Kultainen piiras', 'The man at the chippy swears it is only a story.', 'Grillin pitäjä vannoo, että se on vain tarina.'],
    katkarapu: ['🦐', '#f7c2b4', 'Prawn cocktail crisps', 'Katkarapusipsit', 'A little treat, but only a snack.', 'Pieni herkku, mutta vain välipala.'],
    kalakukko: ['🐟', '#a9cfe6', 'Fish and chips', 'Fish and chips', 'Wrapped in paper, with salt and vinegar. Very filling.', 'Paperiin käärittynä, suolan ja etikan kanssa. Todella täyttävää.'],
    lohikeitto: ['🍛', '#f0b65e', 'Curry night', 'Curryilta', 'A takeaway curry with rice, naan and poppadoms.', 'Noutocurry riisin, naanin ja papadumien kanssa.'],
    redseal: ['🍺', '#f2c14e', 'Gaffer 0.0 Lager', 'Gaffer 0.0 -lager', 'A cold can of alcohol-free lager. A small lift of Oomph, hardly any dinner.', 'Kylmä tölkki alkoholitonta lageria. Vähän puhtia, tuskin yhtään ruokaa.'],
    sealsius: ['🥤', '#4a7fd6', 'Bulldog Pop', 'Bulldog Pop', 'Blue can, bulldog on the front, very loud burps. A burst of Oomph, only a sip of dinner.', 'Sininen tölkki, bulldoggi kyljessä, tosi kovat röyhtäykset. Reilusti puhtia, vain tilkka ruokaa.'],
    kraken: ['🍺', '#3a2a22', 'Bulldog 0.0 Stout', 'Bulldog 0.0 -stout', 'A big black can of alcohol-free stout with a creamy head. A big lift of Oomph, but not much of a dinner.', 'Iso musta tölkki alkoholitonta stoutia, kermainen vaahto. Paljon puhtia, mutta ei juuri ruokaa.'],
    kahvi: ['☕', '#c99a6b', 'Cuppa', 'Kuppi teetä', 'A big mug of builder\'s tea, milk and two sugars. Fills Belly, Mood and Oomph in one go. Dave still needs a bath.', 'Iso muki vahvaa teetä, maitoa ja kaksi sokeria. Täyttää mahan, fiiliksen ja puhdin kerralla. Dave tarvitsee silti kylvyn.'],
    lakkamehu: ['🍋', '#f3e27a', 'Honey and lemon', 'Hunajasitruuna', 'A hot honey and lemon drink. Makes a poorly Dave better.', 'Kuuma hunaja-sitruunajuoma. Parantaa kipeän Daven.'],
  };

  /* The names follow the language: the game shows an item's own name from its fi field, in both languages. */
  function names() {
    const fi = PN.lang === 'fi';
    for (const id in FOOD) {
      const it = PN.items[id], f = FOOD[id];
      if (!it) continue;
      it.fi = fi ? f[3] : f[2]; it.en = f[2]; it.note = f[4];
    }
  }
  names();
  const setLang = PN.setLang;
  PN.setLang = function () { const out = setLang.apply(this, arguments); names(); return out; };
  const itemNote = PN.itemNote;
  PN.itemNote = (it) => (FOOD[it.id] ? (PN.lang === 'fi' ? FOOD[it.id][5] : FOOD[it.id][4]) : itemNote(it));

  /* Pictures: the emoji on a round coloured plate, in place of the 3D fish and food. */
  function picture(f, size) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), r = size / 2;
    g.fillStyle = f[1]; g.beginPath(); g.arc(r, r, r * 0.86, 0, Math.PI * 2); g.fill();
    g.lineWidth = size * 0.05; g.strokeStyle = 'rgba(42, 26, 20, .85)'; g.stroke();
    g.font = Math.round(size * 0.52) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(f[0], r, r * 1.06);
    return c.toDataURL('image/png');
  }
  const build = PN.Thumbs.build;
  PN.Thumbs.build = function (size) {
    const out = build.apply(this, arguments);
    for (const id in FOOD) PN.Thumbs.map[id] = picture(FOOD[id], size || 128);
    return out;
  };

  /* Lines around food, the need bars and the larder, in Dave's words. */
  Object.assign(PN.Theme.words, {
    'Tummy': ['Belly', 'Maha'],
    'Happiness': ['Mood', 'Fiilis'],
    'Energy': ['Oomph', 'Puhti'],
    'Cleanliness': ['Fresh', 'Raikas'],
    'Tummy {0}%. ': ['Belly {0}%. ', 'Maha {0} %. '],
    'Fills tummy, happiness and energy': ['Fills Belly, Mood and Oomph', 'Täyttää mahan, fiiliksen ja puhdin'],
    'Cures a poorly seal': ['Makes a poorly Dave better', 'Parantaa kipeän Daven'],
    'There is one fish {0} loves best. Try them all to find it.': ['There is one scran {0} loves best. Try them all to find it.', 'Yksi safka on ylitse muiden. Kokeile kaikkia, niin löydät suosikin.'],
    'The larder is empty. Catch fish in Fish Rain, send {0} diving, or buy some.': ['The cupboard is bare. Win some scran in the games, or buy some at the corner shop.', 'Kaappi on tyhjä. Voita safkaa peleistä tai osta kioskista.'],
    ' With no coins either, the neighbours will spare a few fish.': [' With no coins either, the neighbours will spare a bit of scran.', ' Jos kolikoitakaan ei ole, naapurit antavat vähän safkaa.'],
    'Into the larder': ['Into the cupboard', 'Kaappiin'],
  });
})(window.PN = window.PN || {});
