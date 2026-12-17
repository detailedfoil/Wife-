/* Pikku Norppa: the pet brain.
   Pure logic with no drawing: needs, real-time catch-up while the game is closed,
   what neglect costs, growing up, pups, rewards and saving. */
(function (PN) {
  'use strict';

  const H = 3600e3, DAY = 24 * H;
  const SEAL_KEY = 'pikkunorppa.save.v1';
  const KEY = PN.Theme ? PN.Theme.saveKey(SEAL_KEY) : SEAL_KEY;   // Dave (British DLC) has his own slot, see theme.js
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const pct = (v) => clamp(v, 0, 100);

  /* Tuning. Rates are points per hour on a 0 to 100 scale. */
  const T = {
    earnRate: PN.ECON.earn,
    food: 12.6,                          // the same asleep, awake or with the game closed: a quarter left after about 6 hours
    joyAwake: 27, joyAsleep: 6.1,
    salmiHours: 8, salmiMax: 10,         // super salmiakki (daily goals reward): tummy, happiness and cleanliness stay full this long; at most this many in the pantry
    nightFood: 0.25, nightClean: 0.4, nightJoy: 1.5,   // a night's sleep: food and dirt build up at these fractions of the usual pace and happiness slips only nightJoy an hour, so a healthy 10 hour sleep leaves her fed and in a good mood (naps keep the daytime pace)
    energyAwake: 8.25, energyAsleep: 25,
    clean: 13.5, cleanPerPoop: 3.4,   // about 20% slower everyday dirt buildup
    poopEvery: 5 / 3, maxPoops: 6,        // a poo every 100 minutes awake
    careGood: 50, careLow: 25,            // growing slows once her lowest need drops below careGood and stops at careLow
    sleepGrace: 20,                       // asleep for the night, her tummy counts this much fuller
    neglectLine: 25,                      // below this she sulks, friendship slips and growing goes backwards
    setback: 1,                           // hours of growing lost per hour spent below neglectLine
    diveSulkChance: 0.15, diveSulk: 100,
    grudgePerH: 12, xpLossPerH: 12, xpRate: 1,
    sulkGrow: 0.5, sulkBlock: 20,         // a sulk halves growing; sulking harder than sulkBlock, she will not play
    medHour: 5, medBonus: 100,             // she has anxiety from 5am until she has had it; a photo of the pill earns a bonus
    sulkTreats: 3, sulkPats: 20,          // she picks three different treats and wants twenty head pats and a bath
    sulkSleepH: 4, sulkTreatCut: 1 / 5, sulkPatCut: 1 / 5, sulkBathCut: 1 / 5,   // a full sulk naps off in 4 h; each of the three treats takes a fifth off it, the twenty pats together a fifth, and the sauna a fifth
    starveToSick: 6 * H, filthToSick: 10 * H, wellToCure: 4 * H,
    nurseMin: 35, nurseGain: 15, nurseCost: 2.25,
    pupFood: 9, pupJoy: 6,
    pupStarveToSick: 18 * H, pupStarveToLost: 42 * H,
    pupGrow: 2 * DAY, pupGap: 2.5 * DAY, firstPupDelay: 0, maxPups: 2, twinChance: 0.15, pupWait: 9 * H,   // once she has the xp the pup waits for the game to be closed; next load she has met someone, and the pup arrives pupWait later   // a pup is grown and ready to swim off after 2 days; a birth is twins one time in seven or so; the friendship points for the next birth only count once they have gone
    tuckSettle: 30 * 60e3, visitPresents: 2, gameFull: 24, joyRef: 45, joyLongMax: 2.5, joyLongPow: 0.85,   // a tuck pays once she has slept this long; this many pup visits a day bring presents; a game this many seconds long gives full friendship and happiness
    growCoins: 50, farewellCoins: 200, visitWait: H, visitStay: 8 * H, visitCooldown: 12 * H, visitCoins: 100, maxVisitors: 2,   // a grown pup can be called home: arrives in an hour, stays up to 8, can be called again 12 hours after the call
    // Pup levels and skill points (data.js PN.SKILLS): a pup at home earns xp from everything the family does and gets a skill point every pupXpStep xp, up to pupMaxPoints.
    // You spend them on her card and they are locked once spent. A grown pup gives pointBonus% coins per point in the games of that skill while she visits, and each Care point
    // makes happiness drop carePoint% slower while the game is closed (best Care pup only). Every pup raised adds famBonusEach% to all game coins, up to famBonusMax%.
    famBonusEach: 1, famBonusMax: 10, pupMaxPoints: 10, pupSkillMax: 6, pupXpStep: 30, pointBonus: 1, carePoint: 5, diveSulkCut: 1,
    stageAge: [2 * DAY, 6 * DAY], stageLevel: [6, 10], pupLevel: 10,   // a pup can come once she has the xp it takes to reach level 10 (1009)
    diveCooldown: 25 * 60e3,
    // The sauna is how she gets clean: a good round of the sauna scrubs a fifth of the dirt away, so saunaRounds in a go is a full clean. It is free, costs no
    // energy, and pays a bonus in proportion to how much of a clean it did. She will not take one when she is already cleaner than saunaClean, unless she is angry and still wants her sauna.
    ballJoy: 1, ballJoyGoes: 6,   // a bounce on the nose lifts happiness by a point (a quarter of that if it is quick after the last), and only the first six an hour
    petJoy: 0.2, petJoyPats: 10,   // a pat lifts happiness by only a fifth of a point, and only the first ten an hour
    saunaRounds: 5, saunaBonus: 12, saunaClean: 95, saunaJoy: 6,
    canWake: 25, gameEnergy: 6, gameMax: 150, gameBoost: 1.075,   // gameBoost: every mini-game pays 7.5% over its balanced curve, cap included
    catchKeepChance: 0.1,
    playEnergy: 0.14, playEnergyMin: 2, playEnergyMax: 20, playEnergyNeed: 6,   // a game tires her by how long it lasted: 6 for a 43 second round of Fish Rain (halved, by request)
    // Care and games. Every game leaves her muckier (GAMES[id].muck, cleanliness points a minute, 1 to muckMost a game), and under
    // muckLine clean she earns less, down to muckCut less when filthy. And she has tastes: every game she has (bar the ones left
    // out, at most skipMax) carries a taste from -tasteMax to +tasteMax, which is the percent more or less it pays. Playing a
    // game takes tasteDrop off it and shares that among the others; tastes drift tasteDrift points an hour towards a mix that is
    // dealt afresh every tasteRoll. Tastes no longer change a game's coins: they change her happiness, gameJoy plus joyPer a point
    // of taste (so -12 to +19 a play, 1.75 times what it was), and her happiness sets one flat bonus on every game: happyMax percent at full happiness,
    // rising from nothing at happyMid, and never a penalty. From a usual 70 happiness, favourites reach the full +8% in about 4 games and hold it;
    // a random mix takes 10 to 18 games and drifts about +4%; she must be above happyMid to earn anything.
    muckLine: 50, muckFirst: 0.01, muckCut: 0.25, muckMost: 15,   // nothing above 50 clean, 1% less at 50, climbing steeply (squared) to 25% less when filthy
    tasteMax: 15, tasteDrop: 5, tasteDrift: 2.5, tasteRoll: 8 * H, skipMax: 2,
    gameJoy: 3.5, joyPer: 1.05, happyMax: 8, happyMid: 55, gameCalm: 5,   // games never take joy or cleanliness below neglectLine + gameCalm
    handoutGap: 4 * H, handoutFish: 3, handoutFill: 60, juiceGap: DAY,
    maxCatchUp: 14 * DAY,
  };

  /* Things that just happened, for the interface to show. */
  let events = [];
  const emit = (type, data) => { events.push(Object.assign({ type }, data)); };
  const drain = () => { const e = events; events = []; return e; };

  const localHour = (t) => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60; };
  // Her night follows the player's own bedtime and wake-up time from Settings (21:30 and 07:00 to begin with).
  let bedH = 21.5, wakeH = 7;
  const syncSleep = (state) => { const st = (state && state.settings) || {}; bedH = st.bed >= 0 ? st.bed : 21.5; wakeH = st.wake >= 0 ? st.wake : 7; };
  const within = (h, a, b) => (a <= b ? h >= a && h < b : h >= a || h < b);
  const isNight = (t) => within(localHour(t), bedH, wakeH);
  const isBedtime = (t) => within(localHour(t), (bedH - 2.5 + 24) % 24, wakeH);   // tucked in from 2.5 hours before bedtime, she sleeps the night through
  const dayKey = (t) => {
    const d = new Date(t), p = (n) => (n < 10 ? '0' : '') + n;
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  };

  // Medicine days roll over at 5am in the player's local time, including DST changes.
  const medDayKey = (t) => {
    const d = new Date(t);
    if (d.getHours() < T.medHour) d.setDate(d.getDate() - 1);
    return dayKey(d);
  };

  /* Small seeded random, kept in the save so catch-up is repeatable. */
  function rnd(state) {
    state.seed = (state.seed + 0x6D2B79F5) | 0;
    let a = state.seed;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  }

  function newState(now) {
    const s = {
      v: 1, createdAt: now, lastSeen: now, seed: (now % 2147483647) | 0,
      angyCleared: 1, shufflePaid: 1, angyDiveOnly: 1, shuffleScore2: 1, canoeFish: 1, tuckXp: 0, tuckAt: 0, visitDay: '', visitN: 0,   // the one-time changes in migrate() are for older saves: a new one starts with them done, or it would lose Seal Seat Shuffle (and an angry spell) the second time it is opened
      name: '', stage: 0, ageMs: 0, xp: 0, maxLevel: 1,
      stats: { food: 62, joy: 70, energy: 88, clean: 90 },
      asleep: false, sleepKind: null, wakeAt: 100,
      sick: false, wellMs: 0, starveMs: 0, filthMs: 0,
      grudge: 0, griefUntil: 0, neglectMs: 0,
      med: { day: '', photoDay: '', since: medDayKey(now), n: 0 }, medLate: false,   // her daily medicine: the day it was last taken, and the day the routine began
      poops: [], poopT: 1.5,
      coins: 40, coinCarry: 0,
      pantry: { muikku: 5, ahven: 2 },
      owned: { lantern: true, sauna: true }, placed: { lantern: true, sauna: true },
      wearing: { head: null, neck: null, face: null, back: null },
      fish: { muikku: 5, ahven: 2 },
      trinkets: {}, words: {}, awards: {}, seen: {},
      pups: [], family: [], nextPupAt: 0, pupSeq: 0, pupProg: 0, pupMet: 0, pupBirthAt: 0,   // pupMet: 0, 'ready' (told on the next load), 'waiting' (due at pupBirthAt)   // pupProg: friendship xp earned while no pup is at home; the next pup needs xpFor(pupLevel) of it
      fav: 'muikku', favKnown: false, coffee: false,
      gift: { last: dayKey(now), streak: 1 },
      dive: { readyAt: 0 }, saunaAt: 0, ballAt: 0, handoutAt: 0, juiceAt: 0,
      petWin: { t0: 0, n: 0 }, ballWin: { t0: 0, n: 0 },
      taste: {}, tasteGoal: {}, tasteAt: now, tasteRollAt: 0, tasteKey: '', skip: [],
      counters: { pets: 0, feeds: 0, washes: 0, tucks: 0, poops: 0, dives: 0, games: 0, balls: 0,
        bestCatch: 0, bestBall: 0, bestPairs: 0, saunas: 0, forgiven: 0, pupsLost: 0, pupsGrown: 0 },
      settings: { bed: 21.5, wake: 7, sound: true, music: true, instrument: 'original', sky: 'live', haptics: true, medicine: false, stats: true, mumMode: false, energyCard: true, hand: 'right' },   // medicine: the daily pill routine is off until it is switched on in Settings
      tut: 0, pupsFresh: 1,   // pupsFresh: pups at home when skill points arrived were started again, once; a new seal never needs it
    };
    PN.Appearance.born(s, s.seed);
    s.fav = ['muikku', 'kuore', 'ahven', 'sarki', 'siika'][Math.floor(rnd(s) * 5)];
    return s;
  }

  /* Fill in anything an older save is missing. */
  function migrate(obj) {
    const base = newState(obj && obj.createdAt ? obj.createdAt : Date.now());
    const hadProg = !!(obj && obj.pupProg !== undefined);
    const hadFresh = !!(obj && obj.pupsFresh);
    const fill = (dst, src) => {
      Object.keys(src).forEach((k) => {
        const v = src[k];
        if (dst[k] === undefined || dst[k] === null && v !== null && typeof v === 'object') dst[k] = v;
        else if (v && typeof v === 'object' && !Array.isArray(v) && typeof dst[k] === 'object' && !Array.isArray(dst[k])
          && ['stats', 'counters', 'settings', 'wearing', 'gift', 'dive', 'petWin', 'ballWin'].indexOf(k) >= 0) fill(dst[k], v);
      });
      return dst;
    };
    if (obj && !obj.med) obj.med = { day: '', photoDay: '', since: medDayKey(Date.now()), n: 0 };   // for an old save the medicine routine starts tomorrow
    if (obj && !obj.angyCleared) { obj.grudge = 0; obj.sulkWant = null; obj.angyCleared = 1; }
    if (obj && !obj.shuffleScore2) { obj.shuffleScore2 = 1; if (obj.counters) obj.counters.best_shuffle = 0; }   // one time only: Seal Seat Shuffle scores seats differently now, so the old best is cleared
    if (obj && !obj.canoeFish) { obj.canoeFish = 1; if (obj.counters) obj.counters.best_canoe = 0; if (obj.lb) delete obj.lb.canoe; if (obj.lbSent) delete obj.lbSent.canoe; }   // one time only (owner 17 Dec): Seal Canoe scores fish only now, so the old best is cleared
    if (obj && !obj.shufflePaid) { obj.shufflePaid = 1; if (obj.owned) delete obj.owned.game_shuffle; }   // one time only: Seal Seat Shuffle was free and now costs coins, so everyone buys it afresh
    if (obj && !obj.angyDiveOnly) { obj.angyDiveOnly = 1; if (!obj.medLate) { obj.grudge = 0; obj.sulkWant = null; } }   // one time only: being left alone no longer makes her angry, so neglect sulks already on a save end   // one time only: the angry rules changed, so everyone starts clean
    PN.Appearance.ensure(obj);
    (obj.pups || []).concat(obj.family || []).forEach(PN.Appearance.ensure);
    fill(obj, base);
    if (!obj.swimTotalScore && !PN.Theme?.geezer) {
      // Older saves stored a rounded average. Keep it intact for older clients.
      const old = obj.counters.best_swim || 0;
      if (old > 0 && obj.counters.best_swim_total == null) obj.counters.best_swim_total = old * 3;
      obj.swimTotalScore = 1;
    }
    if (obj && !hadProg) obj.pupProg = (!obj.pupSeq && !(obj.family && obj.family.length) && obj.pups && !obj.pups.length) ? obj.xp : 0;   // a seal that has never had a pup counts all her xp; otherwise the count starts afresh
    if (obj.pups && obj.pups.length) obj.pups.forEach((q) => { if (!q.wear) q.wear = pupLook(obj); });   // pups born before outfits get one now
    if (obj.family && obj.family.length) obj.family.forEach((q) => { if (!q.wear) q.wear = pupLook(obj); });   // and so do the ones who have already left
    (obj.pups || []).forEach((q) => pupPointsMigrate(q, !hadFresh));
    obj.pupsFresh = 1;
    (obj.family || []).forEach((f) => { if (f.fate === 'grown') grownPointsMigrate(obj, f); });
    // One time only: pups now come at level 10, so a grown seal who is already there and has never had a pup has met someone: she is told on this load
    // and the pup arrives pupWait later.
    if (obj && !obj.pupAtTen) { obj.pupAtTen = 1; if (obj.stage === 2 && obj.pupProg >= xpFor(T.pupLevel) && !obj.pups.length && !(obj.family && obj.family.length) && !obj.pupSeq && !obj.pupMet) { obj.nextPupAt = 0; obj.pupMet = 'ready'; } }
    if (obj.counters && obj.counters.bestCatch > 0) obj.owned['game_catch'] = true;
    if (obj.owned && !obj.owned.sauna) { obj.owned.sauna = true; if (obj.placed) obj.placed.sauna = true; }   // the sauna is on everyone's shore now: it is how she gets clean
    return obj;
  }

  /* Friendship level from points. */
  const xpFor = (L) => Math.round(30 * Math.pow(Math.max(0, L - 1), 1.6));
  function level(state) {
    let L = 1;
    while (L < 40 && state.xp >= xpFor(L + 1)) L++;
    const a = xpFor(L), b = xpFor(L + 1);
    return { level: L, into: state.xp - a, need: b - a, frac: clamp((state.xp - a) / (b - a), 0, 1) };
  }

  /* Neglect can cost up to two friendship levels, never the whole friendship. */
  const xpFloor = (state) => xpFor(Math.max(1, state.maxLevel - 2));

  function learn(state, id) {
    if (state.words[id] || !PN.DATA.words[id]) return false;
    state.words[id] = 1;
    emit('word', { id });
    return true;
  }

  /* Everything earned goes through here, so the whole economy can be tuned in one place.
     Fractions carry over, so small rewards (like a poo) still pay out now and then. */
  function earn(state, n) {
    const raw = n * T.earnRate + (state.coinCarry || 0);
    const got = Math.floor(raw + 1e-9);
    state.coinCarry = raw - got;
    state.coins += got;
    return got;
  }

  function addXp(state, n) {
    state.xp += n * T.xpRate;
    if (!state.pups.length) state.pupProg += n * T.xpRate;
    pupXp(state, n);   // the pups at home join in with everything
    const L = level(state).level;
    while (state.maxLevel < L) {
      state.maxLevel++;
      const coins = earn(state, 10 * state.maxLevel);
      emit('level', { level: state.maxLevel, coins });
    }
    if (L >= 3) learn(state, 'ystava');
    if (L >= 8) learn(state, 'rakas');
  }

  function check(state) {
    PN.DATA.AWARDS.forEach((a) => {
      if (!state.awards[a.id] && a.test(state)) {
        state.awards[a.id] = Date.now();
        state.coins += a.c; /* already scaled in data.js */
        emit('award', { id: a.id });
      }
    });
  }

  /* What a sulking seal wants before she will forgive you: three different treats of her own choosing, twenty head pats and a sauna.
     She chooses when the sulk starts (or the first time anyone looks), from treats the shop sells at a fair price. */
  function sulkNeeds(state) {
    if (!(state.grudge > 0)) { state.sulkWant = null; return null; }
    if (!state.sulkWant) {
      const pool = Object.keys(PN.items).filter((id) => {
        const it = PN.items[id];
        return (it.kind === 'fish' || it.kind === 'food') && it.price > 0 && it.price <= 50 && !it.energy;
      });
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd(state) * (i + 1)); const x = pool[i]; pool[i] = pool[j]; pool[j] = x; }
      state.sulkWant = { treats: pool.slice(0, T.sulkTreats), got: [], pats: 0, bath: false };
    }
    return state.sulkWant;
  }
  /* Forgiven once every wished-for treat has been given and the pats are done. */
  function sulkCheck(state) {
    const w = state.sulkWant;
    if (!w) return;
    if (state.medLate) { state.grudge = 100; return; }   // nothing but her medicine ends this one
    if (state.grudge > 1e-6) return;
    state.grudge = 0; state.sulkWant = null;
    state.counters.forgiven++;
    learn(state, 'anteeksi');
    emit('forgiven', {});
  }

  function fallAsleep(state, t, kind, wakeAt) {
    state.asleep = true; state.sleepKind = kind; state.wakeAt = wakeAt; state.coffee = false;
  }

  function addPoop(state) {
    state.poops.push({ a: rnd(state), r: rnd(state) });
  }

  /* How well she is growing right now, from 0 (not at all) to 1 (full speed).
     Her lowest need decides it, and a sulk slows it. Asleep for the night, a hungry tummy matters a bit less. */
  // Neglect is hunger and dirt. Happiness used to count too, but it empties in under three hours awake, so a seal visited five times a day
  // was 'neglected' most of the time and lost more than half the friendship she earned. A glum seal now just earns no happiness bonus.
  const lowNeed = (state) => { const s = state.stats; return Math.min(s.food + (state.asleep && state.sleepKind === 'night' ? T.sleepGrace : 0), s.clean); };
  function care(state) {
    if (state.sick) return 0;
    const low = lowNeed(state);
    return clamp((low - T.careLow) / (T.careGood - T.careLow), 0, 1) * (state.grudge > 0 ? T.sulkGrow : 1);
  }

  /* A word for how growing is going right now, for the profile. */
  function growth(state) {
    if (state.sick) return 'sick';
    if (lowNeed(state) < T.neglectLine) return 'back';
    const c = care(state);
    return c >= 0.95 ? 'well' : c > 0.02 ? 'slow' : 'none';
  }

  /* One slice of time. away = the game was closed for this stretch. Needs run at the same pace either way. */
  function step(state, t, dt, away, sum) {
    const h = dt / H, s = state.stats;
    const night = isNight(t + dt);

    // Dozing off and waking without help.
    if (!state.asleep) {
      if (s.energy <= 6) fallAsleep(state, t, night ? 'night' : 'nap', night ? 100 : 60);
      else if (away && night && (s.energy < 70 || state.coffee)) fallAsleep(state, t, 'night', 100);
    } else if (state.sleepKind === 'night' ? (s.energy >= 99.5 && !isBedtime(t + dt)) : s.energy >= state.wakeAt) {
      state.asleep = false; state.sleepKind = null;
      if (state.tuckXp) { addXp(state, state.tuckXp); state.tuckXp = 0; }   // slept until she woke by herself
    }
    if (state.asleep && state.tuckXp && t + dt - state.tuckAt >= T.tuckSettle) { addXp(state, state.tuckXp); state.tuckXp = 0; }
    const asleep = state.asleep;
    if (asleep) sum.sleptH += h;

    // Pups feed from their mother, as long as she has enough herself.
    const nursing = state.pups.length > 0 && s.food > T.nurseMin && !state.sick;

    const held = state.salmiUntil > t ? clamp((state.salmiUntil - t) / (dt || 1), 0, 1) : 0;   // super salmiakki: the share of this step it still works
    if (held > 0) { s.food = s.joy = s.clean = 100; }
    const slow = 1 - held;   // tummy, happiness and cleanliness do not fall while it lasts
    let foodRate = T.food;
    if (nursing) foodRate += T.nurseCost * state.pups.length;
    const nightSleep = asleep && state.sleepKind === 'night';
    if (nightSleep) foodRate *= T.nightFood;
    let joyRate = nightSleep ? T.nightJoy : asleep ? T.joyAsleep : T.joyAwake;
    if (s.food < 25) joyRate *= 1.5;
    if (s.clean < 25) joyRate *= 1.4;
    if (state.sick) joyRate *= 1.5;
    if (away) joyRate *= 1 - careSlow(state) / 100;   // grown pups with Care look in on her while you are away

    const wasFed = s.food > 20;
    s.food = pct(s.food - foodRate * slow * h);
    s.joy = pct(s.joy - joyRate * slow * h);
    s.energy = pct(s.energy + (asleep ? T.energyAsleep * (state.sick ? 0.6 : 1) * h : -T.energyAwake * h));
    s.clean = pct(s.clean - (T.clean + T.cleanPerPoop * state.poops.length) * (nightSleep ? 0.5 * T.nightClean : asleep ? 0.5 : 1) * slow * h);
    if (wasFed && s.food <= 20) sum.hungry = true;
    if (state.griefUntil > t) s.joy = Math.min(s.joy, 50);
    if (state.sick) s.joy = Math.min(s.joy, 60);

    // Poo arrives on schedule.
    if (!asleep && s.food > 5) {
      state.poopT += h;
      if (state.poopT >= T.poopEvery && state.poops.length < T.maxPoops) {
        state.poopT = 0; addPoop(state); sum.poops++;
      }
    }

    // What being left to go without costs.
    const neglected = lowNeed(state) < T.neglectLine;
    if (neglected) {
      state.neglectMs += dt;
      sum.neglectH += h;
      // being left alone no longer makes her angry: that now comes only from a bad dive (and the late medicine)
      const lose = Math.max(0, Math.min(state.xp - xpFloor(state), T.xpLossPerH * h));
      state.xp -= lose; sum.xpLost += lose;
      // and sets her growing back, though never below where her current stage began
      const floor = state.stage > 0 ? T.stageAge[Math.min(state.stage, 2) - 1] : 0;
      if (state.ageMs > floor) state.ageMs = Math.max(floor, state.ageMs - dt * T.setback);
    }
    // A good nap sulks it off: a full sulk is gone after four hours of sleep.
    if (asleep && state.grudge > 0) { state.grudge = Math.max(0, state.grudge - (100 / T.sulkSleepH) * h); sulkCheck(state); }
    const c = care(state);
    state.ageMs += dt * c;                 // growing only counts while she is cared for

    if (s.food <= 0.01) state.starveMs += dt; else if (s.food > 15) state.starveMs = 0;
    if (s.clean <= 0.01) state.filthMs += dt; else if (s.clean > 15) state.filthMs = 0;
    if (!state.sick && (state.starveMs > T.starveToSick || state.filthMs > T.filthToSick)) {
      state.sick = true; state.wellMs = 0; sum.sick = true;
      if (!away) emit('sick', {});
    }
    if (state.sick) {
      if (s.food > 55 && s.clean > 55) {
        state.wellMs += dt;
        if (state.wellMs >= T.wellToCure) { cure(state); sum.cured = true; }
      } else state.wellMs = 0;
    }

    // Pups.
    for (let i = state.pups.length - 1; i >= 0; i--) {
      const p = state.pups[i];
      if (nursing) p.food = pct(p.food + T.nurseGain * h);
      p.food = pct(p.food - T.pupFood * h);
      p.joy = pct(p.joy - T.pupJoy * h);
      if (p.food <= 0.01) p.starveMs += dt;
      else if (p.food > 25) p.starveMs = Math.max(0, p.starveMs - 3 * dt);
      if (!p.sick && p.starveMs > T.pupStarveToSick) {
        p.sick = true; sum.pupSick.push(p.name);
        if (!away) emit('pupSick', { name: p.name });
      }
      if (p.sick && p.starveMs > T.pupStarveToLost) {
        state.pups.splice(i, 1);
        state.family.push({ name: p.name, bornAt: p.bornAt, endAt: t + dt, fate: 'lost', birthAppearance: p.birthAppearance, appearance: p.appearance, wear: p.wear || null });
        state.counters.pupsLost++;
        state.griefUntil = t + dt + DAY;
        const lose = Math.max(0, Math.min(state.xp - xpFloor(state), 60));
        state.xp -= lose; sum.xpLost += lose;
        sum.pupLost.push(p.name);
        if (!away) emit('pupLost', { name: p.name });
        continue;
      }
      if (p.sick && p.food >= 50 && p.starveMs <= 0) { p.sick = false; sum.pupWell.push(p.name); }
      if (!p.sick && p.food > 30) p.grownMs += dt * (1 + 0.25 * p.joy / 100);
      if (!p.ready && p.grownMs >= T.pupGrow) p.ready = true;
    }
  }

  function cure(state) {
    state.sick = false; state.wellMs = 0; state.starveMs = 0; state.filthMs = 0;
    learn(state, 'sisu');
    emit('cured', {});
  }

  /* Move the world forward to now. Returns what happened in between. */
  /* Her daily medicine resets at 5am. Before then, keep yesterday's dose and photo credit.
     The routine begins on the medicine day after it first appears. */
  function medInfo(state, now) {
    syncSleep(state);
    const today = medDayKey(now), m = state.med;
    const taken = m.day === today;
    return { taken, photo: m.photoDay === today, late: !!state.settings.medicine && !taken && today > m.since && localHour(now) >= Math.max(T.medHour, wakeH) };   // due from her wake-up time, never before 5am
  }
  function medSync(state, now) {
    const late = medInfo(state, now).late;
    if (late && !state.medLate) emit('medlate');
    if (!late && state.medLate) { state.grudge = 0; state.sulkWant = null; }   // a new day wipes yesterday's slate
    state.medLate = late;
    if (late) state.grudge = 100;
  }
  /* The daily medicine is off for everyone until it is switched on in Settings. Switching it on starts the routine tomorrow
     (not the moment it is switched on), and switching it off ends any anxiety she is in. */
  function setMedicine(state, on, now) {
    const was = !!state.settings.medicine;
    state.settings.medicine = !!on;
    // Switching it on counts as a dose not yet taken: today is already due. Today's dose and photo bonus are kept as they are,
    // so flicking it off and on again cannot earn the bonus twice.
    if (on && !was) state.med.since = medDayKey(now - 864e5);
    medSync(state, now);
  }
  function takeMed(state, now, photo) {
    const today = medDayKey(now), m = state.med, first = m.day !== today;
    let coins = 0;
    if (first) { m.day = today; m.n = (m.n || 0) + 1; }
    if (photo && first && m.photoDay !== today) {   // the bonus is for the photo that takes the pill; tapping I took it first forfeits it
      m.photoDay = today; coins = T.medBonus; state.coins += coins; }
    const wasLate = state.medLate;
    if (state.medLate) { state.medLate = false; state.grudge = 0; state.sulkWant = null; emit('forgiven'); }
    return { ok: first || coins > 0 || wasLate, first, coins };
  }
  function advance(state, now, opts) {
    syncSleep(state);
    const away = !!(opts && opts.away);
    const sum = { ms: 0, sleptH: 0, poops: 0, neglectH: 0, xpLost: 0, hungry: false, sulk: false,
      sick: false, cured: false, pupSick: [], pupLost: [], pupWell: [] };
    if (!(now > state.lastSeen)) { state.lastSeen = now; medSync(state, now); return sum; }   // clock went backwards: just carry on
    const span = Math.min(now - state.lastSeen, T.maxCatchUp);
    sum.ms = now - state.lastSeen;
    let t = now - span;
    const stepMs = away ? 5 * 60e3 : 60e3;
    while (t < now) {
      const dt = Math.min(stepMs, now - t);
      step(state, t, dt, away, sum);
      t += dt;
    }
    state.lastSeen = now;
    medSync(state, now);
    if (state.dev && state.settings && state.settings.statsFull) { const st = state.stats; st.food = st.joy = st.energy = st.clean = 100; }   // developer mode: "Keep all stats full"
    sum.xpLost = Math.round(sum.xpLost);
    return sum;
  }

  /* ---------- Things the player does ---------- */

  const ok = (extra) => Object.assign({ ok: true }, extra);
  const no = (why) => ({ ok: false, why });

  function giveFish(state, id, n) {
    state.pantry[id] = (state.pantry[id] || 0) + n;
    const isNew = !state.fish[id];
    state.fish[id] = (state.fish[id] || 0) + n;
    return isNew;
  }

  function feed(state, id) {
    const it = PN.items[id], s = state.stats;
    if (!it || !(state.pantry[id] > 0)) return no('none');
    if (it.kind === 'med') {
      if (!state.sick && !state.pups.some((p) => p.sick)) return no('notsick');
      state.pantry[id]--;
      if (state.sick) cure(state);
      state.pups.forEach((p) => {
        if (p.sick) { p.sick = false; p.starveMs = Math.min(p.starveMs, 6 * H); p.food = Math.max(p.food, 45); }
      });
      addXp(state, 3); check(state);
      return ok({ med: true });
    }
    if (it.super) {                        // super salmiakki: keeps tummy, happiness and cleanliness full for T.salmiHours. One at a time, so a second is not wasted
      const now = Date.now();
      if (state.salmiUntil > now) return no('active');
      state.pantry[id]--;
      state.salmiUntil = now + T.salmiHours * H;
      s.food = s.joy = s.clean = 100;
      state.counters.feeds++;
      addXp(state, 4); check(state);
      return ok({ super: true });
    }
    if (it.full) {                         // coffee: tummy, happiness and energy all full at once. Not cleanliness, and it cures nothing (angry, anxiety, poorly)
      state.pantry[id]--;
      s.food = s.joy = s.energy = 100;
      state.coffee = true;                 // so she still goes to bed when the game is closed for the night
      state.counters.feeds++;
      addXp(state, 4); check(state);
      return ok({ full: true });
    }
    const before = s.food, fav = id === state.fav;   // she can be fed in her sleep
    state.pantry[id]--;
    s.food = pct(s.food + it.food);
    if (it.energy) {
      s.energy = pct(s.energy + it.energy);
      if (state.asleep && state.sleepKind !== 'night' && s.energy >= T.canWake) { state.asleep = false; state.sleepKind = null; state.tuckXp = 0; }   // a can in a nap wakes her once it leaves her at least a quarter full: no waiting for sleep
    }
    if (fav && !state.favKnown) { state.favKnown = true; learn(state, 'herkku'); }
    state.counters.feeds++;
    const want = sulkNeeds(state);
    let treat = false;
    if (want && want.treats.indexOf(id) >= 0 && want.got.indexOf(id) < 0) { want.got.push(id); treat = true; state.grudge = Math.max(0, state.grudge - 100 * T.sulkTreatCut); sulkCheck(state); }
    addXp(state, before < 85 ? 4 : 1);
    learn(state, 'kala');
    check(state);
    return ok({ fav, treat });
  }

  function pet(state, now) {
    const s = state.stats;
    if (now - state.petWin.t0 > H) state.petWin = { t0: now, n: 0 };
    if (state.asleep) {                    // stroked in her sleep: the same little cheer, out of the same ten an hour (it used to have no limit at all)
      if (state.petWin.n < T.petJoyPats) { s.joy = pct(s.joy + T.petJoy); state.petWin.n++; }
      return ok({ asleep: true });
    }
    const sulking = state.grudge > 0;
    if (state.petWin.n < T.petJoyPats) s.joy = pct(s.joy + (sulking ? T.petJoy / 3 : T.petJoy));   // a pat is only a little cheer, and only the first few an hour: games she fancies are what lift her
    state.counters.pets++;
    const want = sulkNeeds(state);
    let pat = false;
    if (want && want.pats < T.sulkPats) { want.pats++; pat = true; state.grudge = Math.max(0, state.grudge - 100 * T.sulkPatCut / T.sulkPats); sulkCheck(state); }
    if (state.petWin.n < 10) { state.petWin.n++; addXp(state, 1); }
    check(state);
    return ok({ sulking, pat });
  }

  function tuck(state, now) {
    syncSleep(state);
    const s = state.stats;
    if (state.asleep) return no('asleep');
    if (s.energy > 88) return no('awake');
    const night = isBedtime(now);
    fallAsleep(state, now, night ? 'night' : 'nap', night ? 100 : 95);
    state.counters.tucks++;
    state.tuckXp = s.energy < 50 ? 5 : 2; state.tuckAt = now;   // paid once she has slept half an hour (tucking her in and waking her straight away used to pay every time)
    learn(state, 'hyvaa_yota'); learn(state, 'pesa');
    check(state);
    return ok({ night });
  }

  function wake(state) {
    const s = state.stats;
    if (!state.asleep) return no('awake');
    state.asleep = false; state.sleepKind = null; state.tuckXp = 0;   // woken early: no friendship for the tuck
    if (s.energy < 45) { s.joy = pct(s.joy - 6); return ok({ grumpy: true }); }
    return ok({ grumpy: false });
  }

  function cleanPoop(state, i) {
    if (i < 0 || i >= state.poops.length) return no('none');
    state.poops.splice(i, 1);
    state.stats.clean = pct(state.stats.clean + 5);
    earn(state, 1);
    state.counters.poops++;
    addXp(state, 2);
    learn(state, 'kakka');
    check(state);
    return ok({});
  }

  function playBall(state, now) {
    const s = state.stats;
    if (state.asleep) return no('asleep');
    if (state.grudge > T.sulkBlock) return no('sulk');
    const fresh = now - state.ballAt > 20e3;
    state.ballAt = now;
    if (now - state.ballWin.t0 > H) state.ballWin = { t0: now, n: 0 };
    if (state.ballWin.n < T.ballJoyGoes) s.joy = pct(s.joy + (fresh ? T.ballJoy : T.ballJoy / 4));   // only a little cheer, and only the first few an hour
    state.counters.balls++;
    if (fresh && state.ballWin.n < 6) { state.ballWin.n++; addXp(state, 3); }   // fun any time, friendship points a few times an hour
    learn(state, 'pallo');
    check(state);
    return ok({});
  }

  /* What something costs right now. Developer mode makes everything free. */
  const price = (state, p) => (state.dev ? 0 : p);

  /* Mini-games are bought once with coins. */
  const gameOwned = (state, id) => { const g = PN.GAMES[id]; return !g || (g.dev ? !!state.dev : g.price === 0 || !!state.owned['game_' + id]); };   // a dev game exists only in developer mode
  function unlockGame(state, id) {
    const g = PN.GAMES[id];
    if (!g) return no('none');
    if (gameOwned(state, id)) return no('owned');
    const cost = price(state, g.price);
    if (state.coins < cost) return no('coins');
    state.coins -= cost; state.owned['game_' + id] = true;
    if (id === 'sauna') { state.owned.sauna = true; state.placed.sauna = true; }   // the sauna itself comes with the game
    state.unlocks = state.unlocks || {}; state.unlocks[id] = { at: Date.now(), paid: cost, back: !!(state.unlocks[id] && state.unlocks[id].back) };
    return ok({ price: cost });
  }
  /* Developer mode (player feedback 29 Nov): changed your mind about a game? Lock it again for every coin back, within a day of unlocking it, once per game. */
  const relockDays = 1;
  function canRelock(state, id, now) {
    const u = state.unlocks && state.unlocks[id], g = PN.GAMES[id];
    return !!(g && g.price > 0 && u && !u.back && state.owned['game_' + id] && (now || Date.now()) - u.at < relockDays * DAY);
  }
  function relockGame(state, id, now) {
    if (!canRelock(state, id, now)) return no('none');
    const u = state.unlocks[id];
    state.coins += u.paid; u.back = true; delete state.owned['game_' + id];
    return ok({ coins: u.paid });
  }

  /* How long until she wakes by herself, in ms (0 if she is awake). A night's sleep also holds until morning. */
  function sleepLeft(state) {
    if (!state.asleep) return 0;
    const target = state.sleepKind === 'night' ? 99.5 : state.wakeAt;
    let ms = Math.max(0, target - state.stats.energy) / (T.energyAsleep * (state.sick ? 0.6 : 1)) * H;
    syncSleep(state);
    if (state.sleepKind === 'night') { const h = localHour(Date.now()); if (isBedtime(Date.now())) ms = Math.max(ms, ((wakeH - h + 24) % 24) * H); }
    return ms;
  }

  /* The energy drinks, smallest first, with how many are in the larder and what one costs now. Coffee is not one: it cannot be given in her sleep. */
  function energyCans(state) {
    return Object.keys(PN.items).filter((id) => PN.items[id].energy && !PN.items[id].full && PN.items[id].price != null)
      .map((id) => ({ id, it: PN.items[id], have: state.pantry[id] || 0, cost: price(state, PN.items[id].price) }))
      .sort((a, b) => a.it.energy - b.it.energy);
  }

  function canPlay(state) {
    if (state.asleep) return no('asleep');
    if (state.sick) return no('sick');
    if (state.grudge > T.sulkBlock) return no('sulk');
    if (state.stats.energy < T.playEnergyNeed) return no('tired');
    return ok({});
  }

  function canDive(state, now) {
    const c = canPlay(state);
    if (!c.ok) return c;
    if (now < state.dive.readyAt) return no('wait');
    return ok({});
  }

  const FISH_W = [0, 64, 20, 7, 2, 0.45];
  function pickFish(state, maxRarity) {
    const list = PN.DATA.FISH.filter((f) => f.rarity <= (maxRarity || 5));
    let total = 0;
    list.forEach((f) => { total += FISH_W[f.rarity]; });
    let r = rnd(state) * total;
    for (let i = 0; i < list.length; i++) { r -= FISH_W[list[i].rarity]; if (r <= 0) return list[i].id; }
    return list[0].id;
  }

  const TRINKET_W = [0, 50, 26, 12, 5];
  function pickTrinket(state) {
    const list = PN.DATA.TRINKETS;
    const w = list.map((x) => TRINKET_W[x.rarity] * (state.trinkets[x.id] ? 1 : 2.5));
    let r = rnd(state) * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < list.length; i++) { r -= w[i]; if (r <= 0) return list[i].id; }
    return list[0].id;
  }

  /* The seal comes back up from the ice hole. What did it find? */
  function diveResult(state, now) {
    const s = state.stats;
    s.energy = pct(s.energy - 8); s.clean = pct(s.clean + 20); s.joy = pct(s.joy + 6);
    state.dive.readyAt = now + T.diveCooldown;
    state.counters.dives++;
    addXp(state, 4);
    learn(state, 'avanto');
    // Every dive that finds anything pays 20 to 150 coins, and now and then a fish or a treasure comes up with them.
    let r = rnd(state), loot;
    const early = state.counters.dives <= 2, help = diveHelp(state, now);
    if (!early && r < 0.05) loot = { kind: 'none' };
    else {
      const coins = earn(state, (20 + Math.floor(rnd(state) * 131)) * (1 + help.pct / 100) / T.earnRate);
      let b = rnd(state);
      if (state.counters.dives === 1) b = 0.1;          // first dive: fish for certain
      else if (state.counters.dives === 2) b = 0.7;     // second dive: a first treasure
      if (b < 0.5) {
        const id = state.counters.dives === 1 ? 'muikku' : pickFish(state);
        const n = PN.items[id].rarity === 1 ? 1 + Math.floor(rnd(state) * 2) : 1;
        const isNew = giveFish(state, id, n);
        loot = { kind: 'fish', id, n, isNew, coins };
      } else if (b < 0.8) {
        const id = pickTrinket(state);
        const isNew = !state.trinkets[id];
        state.trinkets[id] = (state.trinkets[id] || 0) + 1;
        learn(state, 'aarre');
        loot = { kind: 'trinket', id, n: 1, isNew, coins };
      } else loot = { kind: 'coins', n: coins, coins };
    }
    // Cold water and no say in it: now and then she comes up in a huff.
    if (rnd(state) < Math.max(0, T.diveSulkChance - help.sulkCut / 100)) {
      if (state.grudge <= 0) state.grudge = T.diveSulk;
      loot.sulked = true;
    }
    if (help.pct > 0) loot.help = { names: help.names, pct: help.pct };
    check(state);
    return loot;
  }

  /* Rewards after a mini-game. fishMap: fish caught in Fish Rain. secs: how long the game lasted, which sets the energy it costs.
     Every game pays a * score^b coins (PN.GAMES[game].pay), tuned so a minute of play earns about the same in each game. */
  /* ---------- her taste in games, and muck ---------- */
  /* The games her tastes are dealt among: the ones she has, less the ones left out. */
  const roster = (state) => PN.GAME_ORDER.filter((id) => !PN.GAMES[id].dev && gameOwned(state, id) && state.skip.indexOf(id) < 0);   // dev games stay out of her tastes, so they never change the real mix
  /* Deal a fresh mix to drift towards: evenly spread from least to most liked, in a random order, so there is always
     something she fancies and something she is off. With few games the spread is narrower. Games left out sit at 0. */
  function tasteDeal(state, now) {
    const ids = roster(state), n = ids.length, amp = T.tasteMax * Math.min(1, (n - 1) / 3);
    const vals = ids.map((_, i) => (n > 1 ? -amp + 2 * amp * i / (n - 1) : 0));
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd(state) * (i + 1)), t = vals[i]; vals[i] = vals[j]; vals[j] = t; }
    state.tasteGoal = {};
    ids.forEach((id, i) => { state.tasteGoal[id] = vals[i]; });
    state.skip.forEach((id) => { state.tasteGoal[id] = 0; });
    state.tasteRollAt = now + T.tasteRoll;
  }
  function tasteDrift(state, ms) {
    const step = T.tasteDrift * ms / H;
    Object.keys(state.taste).forEach((id) => {
      const goal = state.tasteGoal[id] || 0, v = state.taste[id];
      state.taste[id] = Math.abs(goal - v) <= step ? goal : v + Math.sign(goal - v) * step;
    });
  }
  /* Bring her tastes up to now: a new game or a change to what is left out deals a new mix, and time lets them drift. */
  function tasteSync(state, now) {
    const key = roster(state).join(',') + '|' + state.skip.join(',');
    if (key !== state.tasteKey) {
      const first = !state.tasteKey;
      state.tasteKey = key;
      tasteDeal(state, now);
      PN.GAME_ORDER.forEach((id) => {
        if (!gameOwned(state, id) || PN.GAMES[id].dev) return;
        if (state.taste[id] == null || first) state.taste[id] = state.tasteGoal[id];          // a new game starts where the deal put it
        if (state.skip.indexOf(id) >= 0) state.taste[id] = Math.min(0, state.taste[id]);
      });
      state.tasteAt = now;
    }
    for (let i = 0; i < 4 && now >= state.tasteRollAt; i++) {
      const at = Math.max(state.tasteAt, state.tasteRollAt);
      tasteDrift(state, at - state.tasteAt); state.tasteAt = at;
      tasteDeal(state, at);
    }
    if (now >= state.tasteRollAt) state.tasteRollAt = now + T.tasteRoll;
    if (now > state.tasteAt) { tasteDrift(state, now - state.tasteAt); state.tasteAt = now; }
  }
  const tasteOf = (state, id) => state.taste[id] || 0;
  /* Playing a game wears it out a little and makes the others look better. */
  function tastePlayed(state, id) {
    if (state.taste[id] == null) return;
    const others = roster(state).filter((x) => x !== id);
    state.taste[id] = Math.max(-T.tasteMax, state.taste[id] - T.tasteDrop);
    others.forEach((x) => { state.taste[x] = Math.min(T.tasteMax, (state.taste[x] || 0) + T.tasteDrop / others.length); });
  }
  /* How much less a mucky seal earns: nothing above muckLine, muckFirst at it, then steeply more down to muckCut when filthy. */
  const muckLoss = (state) => { const c = state.stats.clean; return c > T.muckLine ? 0 : T.muckFirst + (T.muckCut - T.muckFirst) * Math.pow((T.muckLine - Math.max(0, c)) / T.muckLine, 2); };
  /* What a game's coins are multiplied by right now. */
  /* The flat bonus her happiness gives every game, in percent: happyMax at 100, none at happyMid or below. */
  const happyBonus = (state) => {
    return Math.round(T.happyMax * clamp((state.stats.joy - T.happyMid) / (100 - T.happyMid), 0, 1));   // never a penalty: a glum seal just earns the base rate
  };
  /* What a game's coins are multiplied by right now: her happiness, muck, the family bonus and any grown pup visiting who is good at it. */
  const gameMult = (state, game, now, includePups = true) => {
    const help = game && includePups ? helpers(state, game, now || Date.now()) : [];
    const extra = familyBonus(state) + help.reduce((a, h) => a + (h.pct || 0), 0);
    return (1 + happyBonus(state) / 100) * (1 + extra / 100) * (1 - muckCost(state, help));
  };
  /* What muck takes off a game's coins: each Care point of a visiting grown pup takes carePoint% off it. */
  const muckCost = (state) => muckLoss(state);
  /* While the game is closed her happiness drops this much % slower: carePoint% per Care point of the family's best Care pup (grown, visiting or not). Pups don't stack. */
  const careSlow = (state) => Math.min(100, Math.max(0, ...(state.family || []).filter((f) => f.fate === 'grown' && f.pts).map((f) => (f.pts.care || 0) * T.carePoint)));
  /* How much a game moves her happiness, by her taste for it. */
  /* How much of that a play of this many seconds gives. A usual 45 second game gives the plain amount; a longer one more, as (seconds / 45)
     to the power 0.85 up to two and a half times (reached at about two and a half minutes), so a game that takes minutes lifts her mood
     (or sours it) in proportion; a very short go gives a small share. No seconds given (old callers) means the plain amount. */
  const joyScale = (secs) => (secs > 0 ? Math.min(T.joyLongMax, Math.pow(secs / T.joyRef, T.joyLongPow)) : 1);
  const gameJoy = (taste, skipped) => Math.round(skipped ? Math.min(0, taste) * T.joyPer : T.gameJoy + taste * T.joyPer);
  const joyMul = (id) => (PN.GAMES[id] && PN.GAMES[id].joyMul) || 1;   // a game's own happiness multiplier, set by tools/balance.js so every game gives about the same happiness a minute
  /* What the Play menu shows: each game's taste, whether it is left out, and the muck loss, all in whole percent. */
  function gameMoods(state, now) {
    tasteSync(state, now);
    const out = { muck: Math.round(muckLoss(state) * 100), happy: happyBonus(state), games: {}, skips: state.skip.length, skipMax: T.skipMax };
    PN.GAME_ORDER.forEach((id) => { if (gameOwned(state, id)) out.games[id] = { taste: Math.round(tasteOf(state, id)), joy: Math.round(gameJoy(tasteOf(state, id), state.skip.indexOf(id) >= 0) * joyScale(PN.GAMES[id].len) * joyMul(id)), skip: state.skip.indexOf(id) >= 0 }; });
    return out;
  }
  /* Leave a game out of her tastes, or put it back. A game left out never pays over the odds, but still wears out if played. */
  function setSkip(state, id, on, now) {
    if (!PN.GAMES[id] || !gameOwned(state, id)) return no('none');
    tasteSync(state, now);
    const at = state.skip.indexOf(id);
    if (on && at < 0) { if (state.skip.length >= T.skipMax) return no('full'); state.skip.push(id); }
    else if (!on && at >= 0) state.skip.splice(at, 1);
    tasteSync(state, now);
    return ok({});
  }

  function gamePay(game, score) {
    const gm = PN.GAMES[game];
    if (!gm || !gm.pay || !(score > 0)) return 0;
    return Math.min(T.gameMax, gm.pay[0] * Math.pow(Math.max(score, gm.quick || 0), gm.pay[1])) * T.gameBoost;
  }
  const gameCoinValue = (state, game, score, now, payMult, includePups = true) =>
    gamePay(game, score * (payMult || 1)) * gameMult(state, game, now, includePups);
  // Read the same whole-coin payout without awarding it or changing the carried fraction.
  function previewGameCoins(state, game, score, now, payMult, includePups = true) {
    const value = gameCoinValue(state, game, score, now, payMult, includePups);
    return Math.floor(value / T.earnRate * T.earnRate + (state.coinCarry || 0) + 1e-9);
  }
  function gameReward(state, game, score, fishMap, found, secs, now, payMult, completed = true, dailyPoints = score) {
    const s = state.stats, c = state.counters, gm = PN.GAMES[game];
    let coins = 0, best = false;
    const got = [];
    tasteSync(state, now || state.tasteAt);
    const at = now || Date.now(), help = helpers(state, game, at), fam = familyBonus(state);
    const goal = completed && dailyScored(game) && !(PN.Theme && PN.Theme.geezer)
      ? dailyEnsure(state, at).goals.find((g) => g.t === 'score' && g.game === game && !g.claimed) : null;
    if (goal && Number.isFinite(dailyPoints) && dailyPoints > 0 && (goal.p || 0) < goal.n) {
      goal.p = Math.min(goal.n, (goal.p || 0) + dailyPoints);
    }
    const taste = tasteOf(state, game), muck = muckCost(state, help), happy = happyBonus(state);   // the bonus goes by how happy she was when the game began
    coins = gameCoinValue(state, game, score, at, payMult);   // payMult: a tune that pays differently per tile (Kantele Tiles), so its score and best stay in tiles
    const key = gm && (game === 'swim' && PN.Theme?.geezer ? 'best_swim' : gm.best);
    // In a timed game (low) the score is the seconds it took, so the best is the smallest, and 0 means it was lost.
    if (key && (gm.low ? score > 0 && (!c[key] || score < c[key]) : score > (c[key] || 0))) { c[key] = score; best = score > 0; }
    if (game === 'catch') {
      // Only now and then does the seal get to keep a fish from the round.
      const caught = [];
      Object.keys(fishMap || {}).forEach((id) => { for (let i = 0; i < fishMap[id]; i++) caught.push(id); });
      if (caught.length && rnd(state) < T.catchKeepChance) {
        const id = caught[Math.floor(rnd(state) * caught.length)];
        got.push({ id, n: 1, isNew: giveFish(state, id, 1) });
      }
    }
    // Compare the two whole-coin payouts against the same opening fraction.
    // Family, happiness, dirt, score and song rewards are identical in both.
    const withoutPups = help.length && coins > 0 ? previewGameCoins(state, game, score, at, payMult, false) : null;
    coins = earn(state, coins / T.earnRate);
    const pupCoins = withoutPups === null ? null : coins - withoutPups;
    const tired = secs > 0 ? clamp(Math.round(secs * T.playEnergy), T.playEnergyMin, T.playEnergyMax) : T.gameEnergy;
    s.energy = pct(s.energy - tired);
    // Friendship and happiness go by how long she played, a point of friendship per 3 seconds up to the usual 8 (losing on purpose at once
    // used to count as a full game). No seconds given (old callers) means a full game.
    const part = secs > 0 ? clamp(secs / T.gameFull, 0, 1) : 1;
    const joy = Math.round(gameJoy(taste, state.skip.indexOf(game) >= 0) * joyScale(secs) * joyMul(game));
    // Games never push her over the edge: a disliked game or a muddy romp stops at the sulk line, so only neglect can make her angry.
    const calm = T.neglectLine + T.gameCalm;
    s.joy = pct(joy < 0 ? Math.max(s.joy + joy, Math.min(s.joy, calm)) : s.joy + joy);
    const dirt = gm && gm.muck ? Math.max(1, Math.round(clamp(Math.round((secs > 0 ? secs : 45) / 60 * gm.muck), 1, T.muckMost) * 0.75)) : 0;
    s.clean = pct(Math.max(s.clean - dirt, Math.min(s.clean, calm)));
    if (part >= 0.5) { tastePlayed(state, game); c.games++; dailyNote(state, game, score); }
    addXp(state, secs > 0 ? Math.min(8, Math.floor(secs / 3)) : 8);
    learn(state, 'leikki');
    check(state);
    const helped = help.filter((h) => h.pct || (h.cut && muckLoss(state) > 0)).map((h) => ({ name: h.name, spec: h.spec, pts: h.pts, pct: h.pct || 0, cut: muckLoss(state) > 0 ? h.cut || 0 : 0 }));
    return { coins, pupCoins, best, fish: got, tired, taste: Math.round(taste), happy, muck: Math.round(muck * 100), joy, dirt, fam, help: helped, dailyScore: goal ? { progress: dailyProgress(state, goal), target: goal.n } : null };
  }

  // Pups keep their own wardrobe, including the outfit they arrived in.
  function wardrobe(state, target) {
    if (target == null) return { owned: state.owned, wearing: state.wearing };
    const familyIndex = typeof target === 'string' && /^family:\d+$/.test(target) ? Number(target.slice(7)) : -1;
    const p = familyIndex >= 0 ? state.family[familyIndex] : state.pups.find((p) => p.id === target);
    if (familyIndex >= 0 && (!p || p.fate !== 'grown' || visitStatus(p, Date.now()) !== 'here')) return null;
    if (!p) return null;
    if (!p.owned) p.owned = {};
    Object.values(p.wear || {}).forEach((id) => { if (id) p.owned[id] = true; });
    return { owned: p.owned, wearing: p.wear || (p.wear = {}) };
  }
  function buy(state, id, target) {
    const it = PN.items[id];
    if (!it || it.price == null) return no('nosale');
    const outfit = it.kind === 'wear' ? wardrobe(state, target) : null;
    if (it.kind === 'wear' && !outfit) return no('none');
    if ((it.kind === 'wear' && outfit.owned[id]) || (it.kind === 'decor' && state.owned[id])) return no('owned');
    const shop = PN.shopFor(id);
    if (!state.dev && shop && Math.max(state.maxLevel || 1, level(state).level) < shop.level) return no('locked');
    const cost = price(state, it.price);
    if (state.coins < cost) return no('coins');
    state.coins -= cost;
    let away = null;
    if (it.kind === 'wear') {
      outfit.owned[id] = true; outfit.wearing[it.slot] = id;
      if (id.indexOf('pipo') === 0) learn(state, 'pipo');
      if (id.indexOf('scarf') === 0) learn(state, 'kaulaliina');
    } else if (it.kind === 'decor') {
      state.owned[id] = true; state.placed[id] = true;
      away = makeRoom(state, id);
    } else if (it.kind === 'fish') giveFish(state, id, 1);
    else state.pantry[id] = (state.pantry[id] || 0) + 1;
    learn(state, 'kauppa');
    check(state);
    return ok({ away });
  }

  /* What buying would do, on a copy: nothing is spent and nothing is announced (developer mode's try-before-you-buy card). */
  function tryBuy(state, id, target) {
    const keep = events, trial = JSON.parse(JSON.stringify(state));
    trial.coins = 1e12; events = [];
    const r = buy(trial, id, target);
    events = keep;
    return Object.assign(r, { trial });
  }

  function wear(state, id, target) {
    const it = PN.items[id], outfit = wardrobe(state, target);
    if (!it || it.kind !== 'wear' || !outfit || !outfit.owned[id]) return no('none');
    outfit.wearing[it.slot] = outfit.wearing[it.slot] === id ? null : id;
    return ok({ on: outfit.wearing[it.slot] === id });
  }

  function place(state, id) {
    if (!state.owned[id]) return no('none');
    state.placed[id] = !state.placed[id];
    return ok({ on: state.placed[id], away: state.placed[id] ? makeRoom(state, id) : null });
  }
  /* Two things that share one place cannot both be out. Returns the one that was tidied away, if any. */
  function makeRoom(state, id) {
    const it = PN.items[id];
    let away = null;
    if (it && it.swap) PN.DATA.DECOR.forEach((d) => { if (d.id !== id && d.swap === it.swap && state.placed[d.id]) { state.placed[d.id] = false; away = d.id; } });
    return away;
  }

  /* The sauna: how she gets clean. A go is a run of sauna rounds; each good one scrubs a fifth of the dirt away, so five rounds in one go
     is a full clean from filthy and fewer rounds take more goes. A go asks for just as many rounds as it takes to finish her. */
  const saunaNeed = (state) => Math.max(1, Math.ceil((100 - state.stats.clean) * T.saunaRounds / 100 - 1e-9));
  function canSauna(state) {
    if (state.asleep) return no('asleep');
    if (state.stats.clean >= T.saunaClean) {
      const want = sulkNeeds(state);                       // already clean is no reason to refuse when the sauna is what an angry seal is waiting for
      if (!(want && !want.bath)) return no('clean');
    }
    return ok({});
  }
  /* The end of a go: rounds of the need she got through. Whatever she managed counts, and the bonus is in proportion. */
  function saunaDone(state, rounds, need) {
    const s = state.stats, c = state.counters;
    rounds = clamp(Math.floor(rounds) || 0, 0, need);
    if (!(rounds > 0)) return { rounds: 0, need, coins: 0, clean: Math.round(s.clean), full: false };
    const frac = rounds / need, was = s.clean;
    s.clean = rounds >= need ? 100 : pct(s.clean + rounds * 100 / T.saunaRounds);
    s.joy = pct(s.joy + T.saunaJoy * frac);
    if (s.clean >= 60) state.filthMs = 0;
    const coins = was < 60 ? earn(state, T.saunaBonus * frac / T.earnRate) : 0;   // the coins are for a real wash, begun under 60% clean (a one-round top-up used to pay the full 12)
    c.saunas++; c.washes++;
    addXp(state, was < 60 ? 6 : 2);
    if (state.sick && rounds >= need) state.wellMs += H;
    const want = sulkNeeds(state);
    if (want && !want.bath && s.clean >= 60) { want.bath = true; state.grudge = Math.max(0, state.grudge - 100 * T.sulkBathCut); sulkCheck(state); }
    learn(state, 'kylpy'); learn(state, 'sauna'); learn(state, 'loyly');
    check(state);
    return { rounds, need, coins, clean: Math.round(s.clean), full: rounds >= need };
  }

  /* Nothing to eat and no coins to buy any: the neighbours will spare a few fish, now and then.
     And if she is poorly and the juice costs more than you have, they can spare a bottle once a day. */
  const hasFood = (state) => Object.keys(state.pantry).some((id) => state.pantry[id] > 0 && PN.items[id] && PN.items[id].kind !== 'med');
  const fishSpare = (state, now) => !hasFood(state) && state.coins < PN.items.muikku.price && now >= state.handoutAt;
  const juiceSpare = (state, now) => (state.sick || state.pups.some((p) => p.sick)) && !(state.pantry.lakkamehu > 0)
    && state.coins < PN.items.lakkamehu.price && now >= state.juiceAt;
  function canBorrow(state, now) { return fishSpare(state, now) || juiceSpare(state, now); }
  const spare = (state, now) => ({ fish: fishSpare(state, now), juice: juiceSpare(state, now) });
  function borrow(state, now) {
    if (!canBorrow(state, now)) return no('notyet');
    let n = 0, juice = false;
    if (fishSpare(state, now)) {
      // enough for a proper meal: her tummy to about 60%, never fewer than handoutFish
      n = clamp(Math.ceil((T.handoutFill - state.stats.food) / PN.items.muikku.food), T.handoutFish, 8);
      state.handoutAt = now + T.handoutGap; giveFish(state, 'muikku', n);
    }
    if (juiceSpare(state, now)) { state.juiceAt = now + T.juiceGap; juice = true; state.pantry.lakkamehu = 1; }
    learn(state, 'kiitos');
    return ok({ id: 'muikku', n, juice });
  }

  /* First visit of the day. */
  function dailyGift(state, now) {
    const today = dayKey(now);
    if (state.gift.last === today) return null;
    const kept = state.gift.last === dayKey(now - DAY);
    state.gift.last = today;
    // An angry seal keeps her gift back. The medicine mood does not: the pill is due from 5 am, so the first visit of every day found her anxious,
    // and the gift was withheld and the streak broken every single morning.
    if (state.grudge > T.sulkBlock && !state.medLate) { state.gift.streak = 0; return { withheld: true }; }
    state.gift.streak = kept ? state.gift.streak + 1 : 1;
    const coins = earn(state, 15 + 5 * Math.min(state.gift.streak, 7));
    const id = pickFish(state, 2);
    const isNew = giveFish(state, id, 2);
    addXp(state, 10);
    learn(state, 'kiitos');
    check(state);
    return { coins, streak: state.gift.streak, fish: id, n: 2, isNew };
  }

  /* ---------- Daily goals ----------
     Three small goals a day, picked from what this player can do. Score goals add up across completed rounds,
     with a target of three times the old single-round goal. The third goal is usually care. Finishing all three and claiming them earns a
     super salmiakki (goes into the pantry, can be kept; eaten, it holds tummy, happiness and cleanliness at 100% for T.salmiHours). A seventh
     day in a row earns a second one. No coins, nothing to buy it with and only one at a time works, so there is nothing to farm: at most one a day.
     state.hist keeps the last scores per game; state.daily keeps today's goals. */
  const DAILY_SKIP = { bj: 1, coffee: 1, sauna: 1, loyly: 1, puff: 1 };
  // Preserve the lower targets already promised to players on the previous daily-goals version.
  const LEGACY_DAILY_CAP = { ball: 9, shuffle: 1200, catch: 25, swim: 10, stack: 30, toss: 6, piano: 75, curl: 10, type: 15, sled: 250 };
  const DAILY_STREAK_BONUS = 7;   // every seventh day in a row pays a second salmiakki
  const dailyScored = (id) => { const g = PN.GAMES[id]; return !!g && !g.dev && !g.low && !g.coop && !DAILY_SKIP[id]; };
  const dailyGames = (state) => PN.GAME_ORDER.filter((id) => dailyScored(id) && gameOwned(state, id));
  const median = (a) => { const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  const hashStr = (str) => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };
  /* The best this player has reached in a game, and what they usually reach (null when nothing is known yet). Only the scores they still have count:
     the counters (zeroed by "Reset high scores") and the last few results. state.lb is the best sent to the leaderboard and survives a reset, so it is left out. */
  function dailyAbility(state, id) {
    const history = state.hist || {}, gm = PN.GAMES[id];
    const h = id === 'swim' ? (history.swim_total || (history.swim || []).map((s) => s * DAILY_SWIM_SCALE)) : (history[id] || []);
    const best = Math.max(0, gm && gm.best ? state.counters[gm.best] || 0 : 0, ...h);
    if (!(best > 0)) return null;
    return { best, base: h.length ? median(h) : 0.7 * best };   // older saves without recent results: a little under their best
  }
  // Same per-round target as the original goals, now spread across as many rounds as needed.
  // This scale converts saved goal progress and scores from the old averaged Swimmy Seal.
  const DAILY_SWIM_SCALE = 3;
  function dailyTarget(ab, id) {
    let t = Math.ceil(ab.base * 1.08 - 1e-9);
    if (t <= ab.base) t = Math.floor(ab.base) + 1;
    return 3 * Math.max(1, Math.min(t, Math.max(Math.floor(ab.best) + 1, Math.ceil(ab.best * 1.1))));
  }
  /* "Reset high scores": forget the recent results too, and swap today's unfinished score goals for plain care goals (finished ones stay as they are). */
  function dailyReset(state) {
    state.hist = {};
    const d = state.daily, c = state.counters;
    if (!d) return;
    const mk = { plays: () => ({ t: 'plays', n: c.games < 15 ? 2 : 3, base: c.games, claimed: false }), feed: () => ({ t: 'feed', n: 2, base: c.feeds, claimed: false }), pet: () => ({ t: 'pet', n: 5, base: c.pets, claimed: false }) };
    d.goals = d.goals.map((g) => {
      if (g.t !== 'score' || g.claimed) return g;
      const kind = ['plays', 'feed', 'pet'].find((k) => !d.goals.some((x) => x.t === k)) || 'plays';
      return mk[kind]();
    });
    d.lastGames = [];
  }
  function dailyNote(state, game, score) {
    if (!dailyScored(game) || !(score > 0)) return;
    state.hist = state.hist || {};
    const key = game === 'swim' ? 'swim_total' : game;
    const h = state.hist[key] = (state.hist[key] || []).concat(score).slice(-6);
    return h;
  }
  /* Games a player can buy: not free, not developer-only. The cheapest one they can afford today (null when none, or none affordable). */
  const buyable = (id) => { const g = PN.GAMES[id]; return !!g && !g.dev && !g.coop && g.price > 0; };
  const ownedCount = (state) => PN.GAME_ORDER.filter((id) => buyable(id) && state.owned['game_' + id]).length;
  const lockedGame = (state) => PN.GAME_ORDER.filter((id) => buyable(id) && !state.owned['game_' + id] && price(state, PN.GAMES[id].price) <= state.coins)
    .sort((a, b) => PN.GAMES[a].price - PN.GAMES[b].price)[0] || null;
  function dailyEnsure(state, now) {
    const today = dayKey(now), old = state.daily;
    if (old && old.day === today) {
      // Keep already-issued targets and credit the progress players had in the one-round version.
      old.goals.forEach((g) => {
        if (g.t !== 'score') return;
        if (!g.total && !g.claimed) {
          g.n = Math.min(g.n, LEGACY_DAILY_CAP[g.game] ?? Infinity);
          g.total = true;
        }
        // Change units once. Old rounds only saved their averaged score; keep the fraction already earned.
        if (g.game === 'swim' && !g.swimGaps) {
          g.n *= DAILY_SWIM_SCALE;
          g.p = (g.p || 0) * DAILY_SWIM_SCALE;
          g.swimGaps = true;
        }
      });
      return old;
    }
    const pick = hashStr(today + '|' + (state.createdAt || 0)), c = state.counters;
    const avoid = (old && old.lastGames) || [];
    let pool = dailyGames(state).filter((id) => dailyAbility(state, id));
    const fresh = pool.filter((id) => avoid.indexOf(id) < 0);
    if (fresh.length >= 2) pool = fresh;
    const goals = [], games = [];
    const score = (id) => { const t = dailyTarget(dailyAbility(state, id), id); games.push(id); goals.push({ t: 'score', game: id, n: t, p: 0, total: true, ...(id === 'swim' ? { swimGaps: true } : {}), claimed: false }); };
    if (pool.length) { const i = pick % pool.length; score(pool[i]); pool = pool.filter((id) => id !== pool[i]); }
    if (pool.length) score(pool[(pick >>> 5) % pool.length]);
    const plays = () => goals.push({ t: 'plays', n: c.games < 15 ? 2 : 3, base: c.games, claimed: false });
    const feed = () => goals.push({ t: 'feed', n: 2, base: c.feeds, claimed: false }), pet = () => goals.push({ t: 'pet', n: 5, base: c.pets, claimed: false });
    if (goals.length === 0) { plays(); feed(); pet(); }          // nothing played yet that can be scored: play, feed and pet
    else {
      if (goals.length === 1) plays();
      if (pick & 2 && lockedGame(state)) goals.push({ t: 'unlock', n: 1, base: ownedCount(state), claimed: false });   // some days: open a new game, while there is one to open and they can pay for it
      else if (pick & 1) pet(); else feed();
    }
    state.daily = { day: today, goals, streak: old ? old.streak || 0 : 0, last: old ? old.last || '' : '', lastGames: games };
    return state.daily;
  }
  function dailyProgress(state, g) {
    const c = state.counters;
    const v = g.t === 'score' ? g.p || 0 : g.t === 'plays' ? c.games - g.base : g.t === 'feed' ? c.feeds - g.base : g.t === 'unlock' ? ownedCount(state) - g.base : c.pets - g.base;
    return Math.max(0, Math.min(g.n, Math.floor(v)));
  }
  const dailyDone = (state, g) => dailyProgress(state, g) >= g.n;
  const salmiLeft = (state, now) => (state.salmiUntil > now ? state.salmiUntil - now : 0);   // how long a salmiakki still works
  /* The streak as the player should see it: broken once a day has been missed. */
  const dailyStreak = (state, now) => { const d = state.daily; return d && (d.last === dayKey(now) || d.last === dayKey(now - DAY)) ? d.streak || 0 : 0; };
  function dailyClaim(state, i, now) {
    const d = dailyEnsure(state, now), g = d.goals[i];
    if (!g) return no('none');
    if (g.claimed) return no('claimed');
    if (!dailyDone(state, g)) return no('notyet');
    g.claimed = true;
    let all = false, got = 0, full = false;
    if (d.goals.every((x) => x.claimed)) {
      all = true;
      d.streak = d.last === dayKey(now - DAY) ? (d.streak || 0) + 1 : 1;
      d.last = dayKey(now);
      got = d.streak % DAILY_STREAK_BONUS === 0 ? 2 : 1;
      const room = T.salmiMax - (state.pantry.salmiakki || 0);
      if (got > room) { got = Math.max(0, room); full = true; }
      if (got) state.pantry.salmiakki = (state.pantry.salmiakki || 0) + got;
    }
    addXp(state, 3);
    return ok({ all, streak: d.streak, got, full });
  }

  /* ---------- Growing up and family ---------- */

  function canEvolve(state) {
    if (state.stage >= 2 || state.asleep || state.sick) return false;
    return level(state).level >= T.stageLevel[state.stage];   // she grows up by friendship level, not by age: level 6 for a youngster, level 10 for a grown-up who can have pups
  }

  function evolve(state, now) {
    if (!canEvolve(state)) return no('notyet');
    state.stage++;
    if (state.stage === 2) state.nextPupAt = now + T.firstPupDelay;
    earn(state, T.growCoins / T.earnRate);   // exactly the 50 coins the pop-up shows (it used to pay two thirds of that)
    learn(state, 'onnea');
    check(state);
    return ok({ stage: state.stage });
  }

  /* "Seal birth control" (Settings, developer mode for now): no new pup is met, and one already on the way waits, until it is switched off. */
  const noPups = (state) => !!(state.settings && state.settings.noPups);
  function pupDue(state, now) {
    const s = state.stats;
    return !noPups(state) && state.stage === 2 && state.pups.length < T.maxPups && now >= state.nextPupAt
      && state.pupProg >= xpFor(T.pupLevel) && !state.pupMet && !state.asleep && !state.sick && state.grudge <= 0
      && s.food > 50 && s.joy > 50 && state.griefUntil < now;
  }

  /* The game was closed and has opened again: if she was ready, she has met a special someone and the pup is due pupWait from now. */
  function pupNews(state, now) {
    if (state.pupMet !== 'ready' || state.pups.length >= T.maxPups || noPups(state)) return null;
    state.pupMet = 'waiting'; state.pupBirthAt = now + T.pupWait;
    return { at: state.pupBirthAt, ms: T.pupWait };
  }
  const pupBirthDue = (state, now) => !noPups(state) && state.pupMet === 'waiting' && now >= state.pupBirthAt && state.pups.length < T.maxPups && !state.asleep && !state.sick;

  /* Every pup is born with one little thing to wear, and one in ten gets a second, so the family can be told apart. They are picked from a cute list
     (not the shop's silliest), from different places on the body, and avoid what a brother or sister already has on. */
  const PUP_WEAR = {
    head: ['pipo_red', 'pipo_blue', 'pipo_yellow', 'pipo_pink', 'pipo_green', 'earmuffs', 'bow', 'kukka', 'kissa', 'pupu', 'wreath', 'sieni', 'juhlahattu', 'baskeri', 'olkihattu', 'tonttu'],
    neck: ['scarf_red', 'scarf_green', 'scarf_blue', 'scarf_rainbow', 'huivi', 'solmuke', 'bell', 'kukkakaulus'],
    face: ['punanena', 'glasses', 'shades', 'sydanlasit'],
    back: ['ilmapallo', 'ankka', 'reppu', 'viitta', 'perhonen'],
  };
  function pupLook(state) {
    const taken = {};
    (state.pups || []).forEach((q) => { Object.keys(q.wear || {}).forEach((k) => { taken[q.wear[k]] = 1; }); });
    const slots = ['head', 'neck', 'face', 'back'], pick = (list) => list[Math.floor(rnd(state) * list.length)];
    const first = rnd(state) < 0.75 ? (rnd(state) < 0.6 ? 'head' : 'neck') : slots[Math.floor(rnd(state) * 4)];
    const chosen = [first];
    if (rnd(state) < 0.1) { const rest = slots.filter((k) => k !== first); chosen.push(rest[Math.floor(rnd(state) * rest.length)]); }
    const wear = {};
    chosen.forEach((slot) => {
      const free = PUP_WEAR[slot].filter((id) => !taken[id]);
      wear[slot] = pick(free.length ? free : PUP_WEAR[slot]);
    });
    return wear;
  }

  /* ---------- Pup levels and skill points ----------
     A pup at home earns xp from everything the family does (see addXp) and gets a skill point every T.pupXpStep xp, up to T.pupMaxPoints. The points are hers
     to spend on her card, Swimming, Sports, Brains or Care, and are locked once spent. Where they go is what she becomes. */
  const zeroPts = () => { const o = {}; PN.SKILL_ORDER.forEach((k) => { o[k] = 0; }); return o; };
  const pupLevel = (p) => Math.min(T.pupMaxPoints, Math.floor(((p && p.xp) || 0) / T.pupXpStep));
  const pupSpent = (p) => PN.SKILL_ORDER.reduce((a, k) => a + ((p && p.pts && p.pts[k]) || 0), 0);
  const pupFree = (p) => Math.max(0, pupLevel(p) - pupSpent(p));
  /* What a set of points makes: her one best skill, or 'all' when she has none or two of her skills tie for best. */
  function specOf(pts) {
    const ranked = PN.SKILL_ORDER.slice().sort((a, b) => ((pts && pts[b]) || 0) - ((pts && pts[a]) || 0));
    const best = (pts && pts[ranked[0]]) || 0, next = (pts && pts[ranked[1]]) || 0;
    return best > 0 && best > next ? ranked[0] : 'all';
  }
  const pupSpec = (p) => (p && p.spec) || specOf(p && p.pts);
  /* Every skill she is best at: one, or two or more that tie. A pup with 5 points in two skills is good at both, and her perks already count each point. */
  function topSkills(pts) {
    const best = Math.max(0, ...PN.SKILL_ORDER.map((k) => (pts && pts[k]) || 0));
    return best > 0 ? PN.SKILL_ORDER.filter((k) => ((pts && pts[k]) || 0) === best) : [];
  }
  /* Everything the family does earns the pups at home xp. A level reached is an event, so the game can say so. */
  function pupXp(state, n) {
    if (!(n > 0)) return;
    (state.pups || []).forEach((p) => {
      if (p.sick) return;
      const was = pupLevel(p);
      p.xp = Math.min(T.pupMaxPoints * T.pupXpStep, (p.xp || 0) + n);
      const now = pupLevel(p);
      if (now > was) emit('pupLevel', { name: p.name, level: now, free: pupFree(p) });
    });
  }
  /* Spend one of a pup's points on a skill. Spent points are locked in. */
  function spendPoint(state, i, key) {
    const p = state.pups[i];
    if (!p || PN.SKILL_ORDER.indexOf(key) < 0 || pupFree(p) < 1) return { ok: false };
    if (!p.pts) p.pts = zeroPts();
    if ((p.pts[key] || 0) >= T.pupSkillMax) return { ok: false, full: true };   // no skill goes past pupSkillMax, so a pup is never just one thing
    p.pts[key] = (p.pts[key] || 0) + 1;
    return { ok: true, points: p.pts[key], free: pupFree(p) };
  }
  /* Old saves. Pups at home start again from nothing (level 0, no points, a fresh two days); grown pups keep what they gave before:
     5 points in their skill (5% in its games, or half the muck), an all-rounder 2 in each of the three game skills (2% in every game). */
  function pupPointsMigrate(q, fresh) {
    if (q.pts && !fresh) return;
    q.pts = zeroPts(); q.xp = 0;
    if (fresh) { q.grownMs = 0; q.ready = false; }   // once, whatever she had: a pup at home when points arrived starts as if she had just been born, with the full two days to earn them
    delete q.skill; delete q.lean; delete q.focus;
  }
  function grownPointsMigrate(state, f) {
    if (!f.pts) {
      const k = f.spec || PN.SKILL_ORDER[Math.floor(rnd(state) * PN.SKILL_ORDER.length)];
      f.pts = zeroPts();
      if (k === 'all') { f.pts.water = 2; f.pts.sport = 2; f.pts.brain = 2; } else f.pts[k] = 5;
      delete f.skill; delete f.lean;
    }
    f.spec = specOf(f.pts);
  }
  /* The family bonus on every game, in percent: famBonusEach for each pup raised to grown-up, up to famBonusMax. Lost pups do not count. */
  const familyBonus = (state) => Math.min(T.famBonusMax, T.famBonusEach * (state.family || []).filter((f) => f.fate === 'grown').length);
  /* The grown pups on the shore right now who help in this game: { i, name, spec, pct, cut }. pct is the coin bonus (their points in this game's skill) and cut is the
     percent they take off muck (their Care points). */
  function helpers(state, game, now) {
    const key = PN.skillOf(game), out = [];
    (state.family || []).forEach((f, i) => {
      if (f.fate !== 'grown' || !f.pts || visitStatus(f, now) !== 'here') return;
      const pct = key ? (f.pts[key] || 0) * T.pointBonus : 0;
      if (pct > 0) out.push({ i, name: f.name, spec: f.spec, pts: f.pts, pct, cut: 0 });
    });
    return out;
  }

  /* Visiting grown pups help on dives with their Swimming points: +pointBonus% coins and diveSulkCut points off the chance of coming up angry, per point. */
  function diveHelp(state, now) {
    let pts = 0; const names = [];
    (state.family || []).forEach((f) => {
      if (f.fate !== 'grown' || !f.pts || visitStatus(f, now) !== 'here' || !(f.pts.water > 0)) return;
      pts += f.pts.water; names.push(f.name);
    });
    return { pts, pct: pts * T.pointBonus, sulkCut: pts * T.diveSulkCut, names };
  }

  function addPup(state, now, name) {
    const p = { id: ++state.pupSeq, name, bornAt: now, food: 85, joy: 75, sick: false, starveMs: 0, grownMs: 0, ready: false, wear: pupLook(state) };
    p.xp = 0; p.pts = zeroPts();
    PN.Appearance.born(p, (now + p.id * 7919) | 0, state.birthAppearance);
    state.pups.push(p);
    state.pupProg = 0; state.pupMet = 0; state.pupBirthAt = 0;
    state.nextPupAt = now + T.pupGap;
    addXp(state, 20);
    learn(state, 'perhe');
    check(state);
    return p;
  }

  function cuddlePup(state, i, now) {
    const p = state.pups[i];
    if (!p) return no('none');
    p.joy = pct(p.joy + 6);
    if (now - state.petWin.t0 > H) state.petWin = { t0: now, n: 0 };
    if (state.petWin.n < T.petJoyPats) state.stats.joy = pct(state.stats.joy + T.petJoy);   // the pup loves every cuddle; its mother is cheered as much as by a pat, out of the same ten an hour (it used to be half a point every time, with no limit)
    if (state.petWin.n < 10) { state.petWin.n++; addXp(state, 1); }
    return ok({});
  }

  function graduatePup(state, i, now) {
    const p = state.pups[i];
    if (!p || !p.ready) return no('notyet');
    const spec = pupSpec(p);   // her best skill is what she becomes
    state.pups.splice(i, 1);
    state.family.push({ name: p.name, bornAt: p.bornAt, endAt: now, fate: 'grown', birthAppearance: p.birthAppearance, appearance: p.appearance, owned: p.owned || {}, wear: p.wear || pupLook(state),
      spec, pts: Object.assign({}, p.pts || zeroPts()), level: pupLevel(p) });
    state.counters.pupsGrown++;
    const farewell = earn(state, T.farewellCoins / T.earnRate);   // exactly 200 coins
    state.nextPupAt = Math.max(state.nextPupAt, now + DAY);
    addXp(state, 40);
    learn(state, 'heihei');
    check(state);
    return ok({ name: p.name, coins: farewell, spec, pts: Object.assign({}, p.pts || zeroPts()), level: pupLevel(p), free: pupFree(p), fam: familyBonus(state), index: state.family.length - 1 });
  }

  /* ---------- Calling a grown pup home ----------
     A pup that has grown up and swum off can be called from the Family album. It arrives an hour later (and pays 100 coins for
     the visit), hangs about on the shore, and goes home when sent away or after 8 hours. Each pup can be called once every
     12 hours, counted from the call, and two visitors at a time is the most. Stored on the family entry:
     callAt (when it was called), arriveAt, leaveAt, paid. */
  function visitStatus(f, now) {
    if (!f || !f.arriveAt) return 'home';
    if (now < f.arriveAt) return 'coming';
    if (now < f.leaveAt) return 'here';
    return 'home';
  }
  const visiting = (state, now) => state.family.filter((f) => visitStatus(f, now) !== 'home').length;
  function callWait(state, i, now) {            // how long until this pup may be called again, 0 if it may
    const f = state.family[i];
    if (!f || state.dev) return 0;
    return Math.max(0, (f.callAt || 0) + T.visitCooldown - now);
  }
  function callPup(state, i, now) {
    const f = state.family[i];
    if (!f || f.fate !== 'grown') return no('none');
    if (visitStatus(f, now) !== 'home') return no('busy');
    if (callWait(state, i, now) > 0) return no('wait');
    if (visiting(state, now) >= T.maxVisitors) return no('full');
    f.callAt = now; f.arriveAt = now + T.visitWait; f.leaveAt = f.arriveAt + T.visitStay; f.paid = false;
    return ok({ name: f.name });
  }
  /* Time moves on: pups who have arrived pay their 100 coins (even if the game was closed for the whole visit), and pups whose
     time is up go home. Returns the family numbers of each. */
  function visitTick(state, now) {
    const out = { arrived: [], left: [] };
    state.family.forEach((f, i) => {
      if (!f.arriveAt) return;
      if (now >= f.arriveAt && !f.paid) {
        f.paid = true; f.coins = 0; state.counters.pupVisits = (state.counters.pupVisits || 0) + 1;
        const day = dayKey(f.arriveAt);
        if (state.visitDay !== day) { state.visitDay = day; state.visitN = 0; }
        if (state.visitN < T.visitPresents) { state.visitN++; f.coins = earn(state, T.visitCoins / T.earnRate); addXp(state, 5); }   // the first two visits of the day bring presents
        out.arrived.push(i);
      }
      if (now >= f.leaveAt) { f.arriveAt = 0; f.leaveAt = 0; out.left.push(i); }
    });
    return out;
  }
  const presentsLeft = (state, now) => (state.visitDay === dayKey(now) ? Math.max(0, T.visitPresents - (state.visitN || 0)) : T.visitPresents);
  function sendHome(state, i, now) {
    const f = state.family[i];
    if (!f || visitStatus(f, now) !== 'here') return no('none');
    f.arriveAt = 0; f.leaveAt = 0;
    return ok({ name: f.name });
  }

  /* One word for how the seal feels right now. */
  function mood(state) {
    const s = state.stats;
    if (state.asleep) return 'sleep';
    if (state.sick) return 'sick';
    if (state.grudge > 0) return 'sulk';
    if (s.food < 25) return 'hungry';
    if (s.energy < 20) return 'tired';
    if (s.clean < 25) return 'dirty';
    if (s.joy < 30) return 'sad';
    if (s.joy > 72 && s.food > 45) return 'happy';
    return 'ok';
  }

  /* ---------- Saving ---------- */

  function save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
  }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return KEY !== SEAL_KEY ? freshDave() : null;
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object' || !obj.stats) return null;
      return migrate(obj);
    } catch (e) { return null; }
  }
  /* British DLC: Dave's first save. He arrives already named and settled in (no pup intro or seal tutorial), in developer
     mode because the DLC is still being built, with the seal's language and sound settings. */
  function freshDave() {
    const now = Date.now(), s = newState(now);
    let seal = null;
    try { seal = JSON.parse(localStorage.getItem(SEAL_KEY) || 'null'); } catch (e) { /* no seal save: defaults */ }
    if (seal && seal.settings) Object.assign(s.settings, seal.settings);
    Object.assign(s, { theme: 'geezer', name: 'Dave', dev: true, tut: 6, lookChosen: true, pupPointsSeen: 1 });
    return s;
  }
  /* Developer mode: everything is free. The save from just before it began is kept apart, so it can come back. */
  const DEV_KEY = KEY + '.beforedev';
  function devOn(state) {
    try { if (!localStorage.getItem(DEV_KEY)) localStorage.setItem(DEV_KEY, JSON.stringify(Object.assign({}, state, { dev: false }))); }
    catch (e) { return false; }
    state.dev = true;
    return true;
  }
  function devHasBackup() { try { return !!localStorage.getItem(DEV_KEY); } catch (e) { return false; } }
  function devRestore() {
    try {
      const raw = localStorage.getItem(DEV_KEY);
      if (!raw) return null;
      const obj = migrate(JSON.parse(raw));
      obj.dev = false; obj.lastSeen = Date.now();          // no time passes while developer mode was on
      localStorage.setItem(KEY, JSON.stringify(obj));
      localStorage.removeItem(DEV_KEY);
      return obj;
    } catch (e) { return null; }
  }
  function devOff(state) { state.dev = false; try { localStorage.removeItem(DEV_KEY); } catch (e) { /* nothing to do */ } }
  /* Developer mode turned off while playing Dave: the seal's own save is where developer mode lives, so it is switched off there (what it has now stays,
     the copy from before developer mode is let go, as devOff does). Dave's save is not touched. */
  function sealDevOff() {
    try {
      const raw = localStorage.getItem(SEAL_KEY);
      if (raw) { const o = JSON.parse(raw); o.dev = false; localStorage.setItem(SEAL_KEY, JSON.stringify(o)); }
      localStorage.removeItem(SEAL_KEY + '.beforedev');
      return true;
    } catch (e) { return false; }
  }
  function wipe() { try { localStorage.removeItem(DEV_KEY); localStorage.removeItem(KEY); } catch (e) { /* nothing to do */ } }

  function exportCode(state) {
    return 'PN1.' + btoa(unescape(encodeURIComponent(JSON.stringify(state))));
  }
  function importCode(code) {
    try {
      const str = String(code).trim();
      if (str.indexOf('PN1.') !== 0) return null;
      const obj = JSON.parse(decodeURIComponent(escape(atob(str.slice(4)))));
      if (!obj || typeof obj !== 'object' || !obj.stats || typeof obj.name !== 'string') return null;
      if (obj.theme === 'geezer' && !(PN.Theme && PN.Theme.geezer)) return null;   // Dave's save is not for the seal's slot (British DLC, developer mode)
      return migrate(obj);
    } catch (e) { return null; }
  }

  PN.Sim = { T, H, DAY, care, growth, newState, migrate, advance, level, xpFor, mood, check, learn, addXp, drain, emit,
    feed, pet, tuck, wake, sleepLeft, energyCans, cleanPoop, playBall, canPlay, gameOwned, unlockGame, canDive, diveResult, gameReward, gamePay, previewGameCoins, gameMult, happyBonus, gameJoy, joyScale, gameMoods, setSkip, tasteSync,
    buy, wear, place, saunaNeed, canSauna, saunaDone, dailyGift, canEvolve, evolve, pupDue, pupNews, pupBirthDue, noPups, dailyEnsure, dailyProgress, dailyReset, dailyDone, dailyClaim, salmiLeft, dailyStreak, dailyAbility, dailyTarget, dailyGames, addPup, pupLook, visitStatus, callWait, callPup, visitTick, sendHome, presentsLeft, visiting, cuddlePup, graduatePup,
    pupLevel, pupSpent, pupFree, spendPoint, specOf, pupSpec, topSkills, pupXp, familyBonus, helpers, diveHelp, muckCost, careSlow,
    sulkNeeds, medInfo, medSync, setMedicine, takeMed, price, devOn, devOff, sealDevOff, devRestore, devHasBackup, giveFish, canBorrow, spare, borrow, save, load, wipe, exportCode, importCode, isNight, isBedtime, syncSleep, tryBuy, canRelock, relockGame, dayKey, localHour };
})(window.PN = window.PN || {});

