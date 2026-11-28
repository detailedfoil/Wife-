/* Pikku Norppa: British DLC, stage 2 (28 Nov 2026): food and drink.
   While the British DLC theme is on (theme.js), the seal's fish and shop food become British scran, the energy drinks become
   fizzy pop (no beer, for the age rating), coffee becomes a cuppa and cloudberry juice becomes honey and lemon. Only names, notes and pictures change: every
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
    redseal: ['🥤', '#e0484a', 'Gaffer Fizz', 'Gaffer Fizz', 'The slim red can of fizzy pop. A small lift of Oomph, hardly any dinner.', 'Kapea punainen limutölkki. Vähän puhtia, tuskin yhtään ruokaa.'],
    sealsius: ['🥤', '#4a7fd6', 'Bulldog Pop', 'Bulldog Pop', 'Blue can, bulldog on the front, very loud burps. A burst of Oomph, only a sip of dinner.', 'Sininen tölkki, bulldoggi kyljessä, tosi kovat röyhtäykset. Reilusti puhtia, vain tilkka ruokaa.'],
    kraken: ['🥤', '#3a3440', 'Bulldog Mega', 'Bulldog Mega', 'A huge black can of fizzy pop. A big lift of Oomph, but not much of a dinner.', 'Valtava musta limutölkki. Paljon puhtia, mutta ei juuri ruokaa.'],
    kahvi: ['☕', '#c99a6b', 'Cuppa', 'Kuppi teetä', 'A big mug of builder\'s tea, milk and two sugars. Fills Belly, Mood and Oomph in one go. Dave still needs a bath.', 'Iso muki vahvaa teetä, maitoa ja kaksi sokeria. Täyttää mahan, fiiliksen ja puhdin kerralla. Dave tarvitsee silti kylvyn.'],
    lakkamehu: ['🍋', '#f3e27a', 'Honey and lemon', 'Hunajasitruuna', 'A hot honey and lemon drink. Makes a poorly Dave better.', 'Kuuma hunaja-sitruunajuoma. Parantaa kipeän Daven.'],
  };

  PN.Theme.pack(FOOD);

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
