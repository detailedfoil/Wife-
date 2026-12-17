/* Pikku Norppa: the mini-games.
   Fish Rain: slide the seal about to catch falling fish.
   Nose Ball: keep the ball in the air.
   The rest live in arcade.js and plug in through Games.ext. */
(function (PN) {
  'use strict';
  const T = THREE, U = PN.U, W = PN.World, S = PN.Sim, D = PN.DATA, UI = PN.UI, FX = PN.FX, A = PN.Audio, tr = PN.L;
  const $ = (id) => document.getElementById(id);
  const Games = PN.Games = { active: null, ext: {} };

  /* First-time tutorials: each game remembers on this device that its tutorial has been seen. Developer mode can clear them all. */
  const TUT = 'pikkunorppa.tut.';
  Games.tutorial = {
    seen(id) { try { return !!localStorage.getItem(TUT + id + (Games.mumMode ? '.mum' : '')); } catch (e) { return false; } },
    mark(id) { try { localStorage.setItem(TUT + id + (Games.mumMode ? '.mum' : ''), '1'); } catch (e) { /* private browsing: it simply shows again next time */ } },
    reset() {
      try { Object.keys(localStorage).filter((k) => k.indexOf(TUT) === 0).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* nothing to do */ }
    },
  };

  /* What each game teaches the first time it is played, a step at a time.
     A step with `do` stops the game and waits for the player to actually do it (tap, swipe, drag, flick), the way the bus tutorial waits for a seat.
     The move that finishes the step goes through to the game, so it counts. `target` limits it to one thing on screen (a button, the board) and lights it up;
     a game can also point at a spot on its canvas through ext.tutSpot(step). A step without `do` is a tip: it shows for a few seconds while play goes on.
     'start' runs when play begins (after the 3-2-1); the rest when the game calls K.beat(name) at that moment.
     demo: the little hand in the card (swipe, tap, drag, flick); at: top or bottom, so the card does not cover the action.
     Seal Seat Shuffle has its own two-bus tutorial in arcade.js. */
  /* Blackjack's five-hand table has its own tutorial, so players who know the old table are shown the new one once. */
  const tutId = (id) => (id === 'bj' ? 'bj5' : id);
  const TUTORIALS = {
    ball: {
      start: { do: 'swipe', demo: 'swipe', at: 'top', lines: [PN.Theme?.geezer ? 'Slide your finger left or right to move the seal.' : 'Slide left or right, or use the arrow keys or A/D.', 'Get under the ball and keep it bouncing on {seal}\'s nose!'] },
      bounce: { at: 'top', lines: ["Nice bounce! That's a point.", 'Hit it off-centre to send it sideways. It falls faster the longer you go.'] },
    },
    catch: {
      start: { do: 'swipe', demo: 'swipe', at: 'top', get lines() { return [desktopSteering() ? steeringHint : 'Slide your finger to move the seal under the falling fish.', 'Every fish is a point. Gold ones are worth 3!']; } },
      caught: { at: 'top', lines: ['Got one! Now and then a catch is yours to keep.'] },
      snowball: { do: 'swipe', demo: 'swipe', at: 'top', lines: ['Snowball coming! Slide out of the way.', 'A hit knocks off a point and stuns you for a second.'] },
    },
    swim: {
      start: { do: 'tap', demo: 'tap', at: 'bottom', lines: [PN.Theme?.geezer ? 'Tap to swim up. Stop tapping and you sink.' : 'Tap or press Space to swim up. You sink between strokes.', 'Slip through the gaps between the ice and the kelp.'] },
      fish: { at: 'bottom', lines: ['Yum! A fish in a gap is a bonus point.'] },
      again: { do: 'tap', demo: 'tap', at: 'bottom', lines: [PN.Theme?.geezer ? 'Bonk! You get three goes, and the average counts.' : 'Bonk! All three goes count towards your total.', PN.Theme?.geezer ? 'Tap to start your next go.' : 'Tap or press Space to start your next go.'] },
    },
    stack: {
      now: { do: 'tap', demo: 'tap', at: 'bottom', get lines() { return [desktopSteering() && !PN.Theme?.geezer ? 'Press Space or tap to drop the scoop!' : 'Tap now to drop the scoop!', 'It is right over the tower, so it lands perfectly.']; } },
      cut: { at: 'bottom', lines: ['Anything hanging over the edge breaks off, so the tower gets narrower.', 'Line the scoops up to keep your width.'] },
      perfect: { at: 'bottom', lines: ['Perfect! Nothing breaks off.', 'Three perfect scoops in a row even win some width back.'] },
    },
    stackco: {   // Ice Cream Stack Co-op on one phone (online games have no tutorial)
      now: { do: 'tap', demo: 'tap', at: 'bottom', lines: ['{seal} goes first. Tap now to drop the scoop!', 'Then pass the phone: the other seal drops the next scoop on top.'] },
      cut: { at: 'bottom', lines: ['Anything hanging over the edge breaks off, so the next seal gets a smaller scoop to land on.', 'Line them up for each other!'] },
      perfect: { at: 'bottom', lines: ['Perfect! That one is worth 2 points.', 'Perfect scoops in a row from both seals are Teamwork!'] },
    },
    canoe: {   // Seal Canoe on your own (online games have no tutorial). Hands-on: tap each side once, then tips
      start: { do: 'tap', demo: 'tap', at: 'top', get lines() { return [desktopSteering() ? 'Tap the left side, or press A or ←, to paddle on the left.' : 'Tap the left side of the screen to paddle on the left.', 'A stroke on the left turns the canoe to the right.']; } },
      right: { do: 'tap', demo: 'tap', at: 'top', get lines() { return [desktopSteering() ? 'Now tap the right side, or press D or →.' : 'Now tap the right side to paddle on the right.', 'That turns the canoe back to the left.']; } },
      both: { at: 'top', lines: ['Paddle on both sides at the same moment to go straight.', 'Strokes in sync push the hardest!'] },
      sync: { at: 'top', lines: ['In sync! Keep paddling together to go faster.'] },
      drift: { at: 'top', lines: ['Stop paddling and the river carries you along.'] },
      bank: { at: 'top', lines: ['Bumping the bank slows you down. Paddle on one side to steer away.'] },
      fish: { at: 'top', lines: ['Fish! Each one you paddle over is worth 10 points. Fish are the only way to score.'] },
      rocks: { at: 'top', lines: ['Logs, rocks and ice ahead! One crash and the trip is over, so steer round them.'] },
    },
    fishnet: {   // Fish Net Frenzy, solo or two on one device (online games have no tutorial). Hands-on: drag a seal first
      start: { do: 'tap', demo: 'swipe', at: 'top', get lines() { return [desktopSteering() ? 'Touch the water, or press A or D, then drag to move a seal. Both seals hold one net.' : 'Touch the water and drag to move a seal. Both seals hold one net.', 'Spread the net wide under a shoal of fish to catch the lot.']; } },
      fish: { at: 'top', lines: ['Fish in the net! Every fish you catch is a point.'] },
      rock: { at: 'top', get lines() { return Games.ext.fishnet?.solo?.() ? ['A rock or log ahead! The other seal picks its own side, so watch it.', 'If it stays past the rock, get across too. If it pulls in, stay on your side. Hit one and the round is over.'] : ['A rock or log ahead! Pull the net in and steer both seals round it.', 'Hit one, or catch the net on it, and the round is over.']; } },
      gap: { at: 'top', lines: ['Clear! The rocks come quicker as you go, so spread out for fish in between.'] },
    },
    puff: {
      start: { do: 'tap', target: '#puffBoard .pf-c', glow: '#puffBoard', demo: 'tap', at: 'bottom', lines: ['Tap any tile to open it. The first tap is always safe.', 'Open every tile without waking a pufferfish. The quicker you clear it, the more coins.'] },
      open: { at: 'bottom', lines: ['A number counts the pufferfish touching that tile.', 'Hold a tile, or switch to Flag, to mark one you have found.'] },
    },
    piano: {
      start: { do: 'tap', at: 'top', lines: ['Tap the Start tile to begin.', 'Then tap every tile in order as it slides down. Miss one and it is over.'] },
      go: { at: 'top', lines: ['The tune has started! Keep tapping each tile as it slides down.', 'It gets faster as the tune goes on.'] },
    },
    type: {
      start: { do: 'tap', target: '#tyBox', demo: 'tap', at: 'bottom', lines: ['Tap the box to start typing.', 'The first word comes with a quick 3, 2, 1. After that each word starts the moment it appears, unless you made a typo. Type it before the bar runs out. No Enter needed.'] },
      first: { do: 'tap', at: 'top', lines: ['Got it! Every word you finish catches a fish.', 'The word stays on screen, so you can read it once and then just type. Tap to go on.'] },
      typo: { do: 'tap', at: 'top', lines: ['A typo costs a heart, and so does running out of time.', 'The word starts over with a new 3, 2, 1. You have three hearts, and when they are gone the run is over. Tap to go on.'] },
      streak: { do: 'tap', at: 'top', lines: ['Words without a typo build a streak, and the faster you go the harder {seal} smashes.', 'Tap to go on.'] },
      shrink: { do: 'tap', at: 'top', lines: ['Careful: the time you get for each word shrinks as you go.', 'The run never ends if you can keep up. Tap to go on.'] },
    },
    toss: {
      start: { do: 'flick', demo: 'flick', at: 'top', lines: ['Flick the snowball up the screen along the dotted line.', 'For your first three throws, the line leans into the wind for you.'] },
      solo: { at: 'top', lines: ["That's the guide done. From now on you're on your own.", 'Check the flag and the wind number before every throw, and lean your flick into the wind. Three misses and it is over.'] },
    },
    curl: {
      start: { do: 'drag', demo: 'drag', at: 'top', lines: ['Drag down and let go to slide the seal.', 'Drag further to go faster, and a little sideways to aim the other way.'] },
      stopped: { at: 'top', lines: ['Closer to the middle scores more. A bullseye is 5 points, and you get 8 slides.'] },
      blocks: { at: 'top', lines: ['Watch out! Blocks now slide across the ice. Hit one and you score nothing.'] },
    },
    sled: {
      start: { do: 'swipe', demo: 'swipe', at: 'top', get lines() { return [desktopSteering() ? steeringHint : 'Slide your finger left and right to steer down the hill.', 'Dodge the trees and rocks. One crash ends the run.']; } },
      fish: { at: 'top', lines: ['Grabbed a fish! That is +10 metres.'] },
      ramp: { at: 'top', lines: ['A ramp! You jump for +20 metres, and nothing can hit you while you are in the air.'] },
    },
    bj: {
      start: { do: 'tap', target: '[data-bj="bet"]', demo: 'tap', at: 'top', lines: ['Your first bet is 5 tokens. Tap the bet button to deal.', 'Beat the dealer by getting closer to 21 without going over.'] },
      play: { do: 'tap', target: '[data-bj="hit"], [data-bj="stand"]', at: 'top', lines: ['Your turn! Hit takes another card. Stand keeps what you have.', 'Face cards count 10, and an Ace is 1 or 11.'] },
      settled: { at: 'top', lines: ['Win and you get your bet back and more. Lose and it is gone.', 'Tap Cash out whenever you like to take your tokens home.'] },
      slide: { do: 'tap', target: '.bj-slide', demo: 'swipe', at: 'top', lines: ['You can bet more now! Slide to choose how much to bet.', 'The most you can bet is a third of your tokens.'] },
    },
    bj5: {
      start: { do: 'tap', target: '[data-bj="bet"]', demo: 'tap', at: 'top', lines: ['Five hands, no bets. Tap Deal to start the first one.', 'Beat the dealer by getting closer to 21 without going over.'] },
      play: { do: 'tap', target: '[data-bj="hit"], [data-bj="stand"]', at: 'top', lines: ['Your turn! Hit takes another card. Stand keeps what you have.', 'Face cards count 10, and an Ace is 1 or 11.'] },
      settled: { at: 'top', lines: ['Every win adds coins. A finished table always pays something.', 'Win all five hands for a big jackpot!'] },
    },
    sauna: {
      // the heat bar sits on the side away from the playing hand (left for right-handed players, see PN.lefty)
      start: { at: 'top', get lines() { return [PN.lefty() ? 'Welcome to the sauna! Watch the heat bar fill up on the right.' : 'Welcome to the sauna! Watch the heat bar fill up on the left.', '{seal} cooks as it rises. Pull {seal} out when the bar is on the gold line.']; } },
      gold: { do: 'drag', demo: 'drag', at: 'bottom', lines: ['Perfect temperature! The bar stops the moment {seal} leaves the sauna.', 'Hold {seal} by the head and drag down out of it.'] },
      out: { at: 'top', lines: ['Well done!', 'Now dunk {seal} in the ice water to cool off and reset the bar.'] },
      cool: { at: 'top', lines: ['Lovely and cool! Drag {seal} back up into the sauna for the next round.'] },
      solo: { at: 'top', lines: ["That's the guide done. From now on you're on your own.", 'Pull {seal} out on the gold line, dunk to reset, and go again until {seal} is squeaky clean.'] },
    },
    coffee: {
      start: { at: 'top', lines: ['Customers leave their order on a receipt.', 'Remember it, then make the drink from memory.'] },
      read: { do: 'tap', at: 'top', lines: ['Read the order, then tap the receipt.', 'Once you tap, it goes away, so take your time.'] },
      step: { do: 'tap', at: 'top', lines: ['Now tap the right option for each step.', 'Size first, then base, temperature, milk, syrups and extras.'] },
      served: { at: 'top', lines: ['Perfect! Every two drinks add one more thing to remember.', 'One wrong drink ends the game.'] },
    },
  };
  let tutCard = null, tutSpotEl = null, tipTimer = 0, glowing = [];
  const MUM_TUTORIAL_LINES = {
    piano: {
      start: ['Tap the Start tile to begin.', 'Tap the green tiles in order before they slide off the bottom.'],
      go: ['The tune has started! Keep tapping each green tile to play the next note.'],
    },
    toss: { start: ['Flick the snowball up the screen along the dotted line.', 'The guide shows where to aim on every throw.'] },
    sled: { start: ['Slide your finger left and right to steer down the hill.', 'Dodge the trees and rocks. You can brush off the first two bumps.'] },
  };

  Games.TUTORIALS = TUTORIALS;   // so a game added later (the British DLC's own games) can bring its tutorial
  function tutDom() {
    if (tutCard) return;
    tutCard = document.createElement('div'); tutCard.className = 'g-tut'; tutCard.hidden = true; tutCard.setAttribute('role', 'status');
    $('gamehud').appendChild(tutCard);
  }
  function unglow() { glowing.forEach((el) => el.classList.remove('tut-glow')); glowing = []; }
  function tutHide() {
    clearTimeout(tipTimer); unglow();
    if (tutSpotEl) { tutSpotEl.remove(); tutSpotEl = null; }
    if (tutCard) { tutCard.hidden = true; tutCard.textContent = ''; }
  }
  /* A pointing hand, drawn once and used by the card demos, the spot marker and Snowball Toss's aim line (inside an svg, tip at 16,2). */
  Games.fingerShapes = '<g fill="#fff" stroke="#1b2a55" stroke-width="2.2" stroke-linejoin="round"><rect x="4" y="22" width="24" height="20" rx="9"/><rect x="12" y="2" width="8" height="28" rx="4"/><rect x="13.1" y="21" width="5.8" height="10" stroke="none"/></g>';
  function tutDemo(kind) {
    const d = document.createElement('div');
    d.className = 'tut-demo ' + kind; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = (kind === 'tap' ? '<span class="rip"></span>' : '<span class="arr a1"></span>' + (kind === 'swipe' ? '<span class="arr a2"></span>' : ''))
      + '<svg viewBox="0 0 32 44">' + Games.fingerShapes + '</svg>';
    return d;
  }
  function tutShow(b, tip) {
    tutHide(); tutDom();
    tutCard.className = 'g-tut ' + (b.at === 'bottom' ? 'at-bottom' : 'at-top') + (tip ? ' tip' : ' ask');
    if (b.demo) tutCard.appendChild(tutDemo(b.demo));
    b.lines.forEach((line) => { const p = document.createElement('p'); p.textContent = tr(line); tutCard.appendChild(p); });
    tutCard.hidden = false;
  }
  /* A tip shows while the game carries on, for about as long as it takes to read. */
  function tutTip(b) {
    tutShow(b, true);
    const words = b.lines.join(' ').split(' ').length, ms = Math.max(3500, 1400 + words * 260);
    tutCard.style.setProperty('--tip-out', (ms - 400) / 1000 + 's');   // fades out just before it goes
    tipTimer = setTimeout(tutHide, ms);
  }
  /* A step: the game stops until the player makes the move. */
  function tutAsk(b, opts) {
    if (g.ext && g.ext.tutSpot) opts = Object.assign(g.ext.tutSpot(b.key) || {}, opts);
    tutShow(b, false);
    g.paused = true; g.drawn = false;
    g.gate = { do: b.do, target: b.target, where: opts && opts.where, sx: null };
    if (b.glow || b.target) document.querySelectorAll(b.glow || b.target).forEach((el) => { el.classList.add('tut-glow'); glowing.push(el); });
    if (opts && opts.spot) {   // a hand tapping the very spot to touch
      tutSpotEl = tutDemo('tap'); tutSpotEl.classList.add('tut-spot');
      tutSpotEl.style.left = opts.spot.x + 'px'; tutSpotEl.style.top = opts.spot.y + 'px';
      $('gamehud').appendChild(tutSpotEl);
    }
  }
  function gateDone() { if (!g || !g.gate) return; g.gate = null; g.paused = false; tutHide(); }
  /* While a step waits, the move that matches it finishes the step and carries on to the game; anything else is held back so a stray tap
     cannot play a wrong move. The top bar (quit, cash out) always works. */
  const inTop = (e) => e.target && e.target.closest && e.target.closest('.g-top');
  const matches = (e) => {
    const gt = g.gate;
    if (gt.target) return !!(e.target && e.target.closest && e.target.closest(gt.target));
    return gt.where ? gt.where(e.clientX, e.clientY) : true;
  };
  window.addEventListener('pointerdown', (e) => {
    if (!g || !g.gate || inTop(e)) return;
    if (!matches(e)) { e.stopPropagation(); return; }
    if (g.gate.do === 'swipe') { g.gate.sx = e.clientX; e.stopPropagation(); return; }   // a swipe counts once the finger has moved
    gateDone();
  }, true);
  window.addEventListener('pointermove', (e) => {
    if (!g || !g.gate) return;
    if (g.gate.do === 'swipe' && g.gate.sx != null && Math.abs(e.clientX - g.gate.sx) >= 28) { gateDone(); Games.pointer('down', e.clientX, e.clientY); return; }
    e.stopPropagation();
  }, true);
  ['pointerup', 'click'].forEach((type) => window.addEventListener(type, (e) => {
    if (!g || !g.gate || inTop(e)) return;
    if (g.gate.do === 'swipe') g.gate.sx = null;
    e.stopPropagation();
  }, true));
  /* A game calls this when something worth explaining has just happened. Once per game per step, and only while the tutorial is on. */
  function beat(key, opts) {
    if (!g || !g.tut || g.paused || g.phase === 'over') return false;
    const src = (TUTORIALS[g.tutId || g.id] || {})[key];
    if (!src || g.tut.shown[key]) return false;
    const b = Object.assign({ key }, src);
    const lines = g.mumMode && !g.tutId && MUM_TUTORIAL_LINES[g.id];
    if (lines && lines[key]) b.lines = g.id === 'sled' && key === 'start' && desktopSteering() ? [steeringHint, ...lines[key].slice(1)] : lines[key];
    g.tut.shown[key] = 1; g.tut.count++;
    if (b.do) tutAsk(b, opts); else tutTip(b);
    return true;
  }

  const LANE_Z = 0.6;          // the seal slides along this line, facing the camera
  // Fixed world-space contacts for the two shore games. Use the mid-stage seal's
  // scale for the round, while keeping the player's coat, features and clothes.
  const SHORE_SEAL_SCALE = 0.8;
  const SHORE_MOUTH = { y: 0.4, z: 1.79 };
  const SHORE_NOSE = { y: 0.78, z: 1.9 };
  const HALF = 2.5;            // how far it can go either way
  const GAME_LEN = 40;         // seconds of Fish Rain
  const FISH_W = [0, 64, 22, 8, 2.5, 0.7];
  const v1 = new T.Vector3(), look = new T.Vector3();
  let g = null;                // the game in play
  /* Random numbers for what a game spawns. In an online race both players get the same seed, so the same things come in the same order. */
  const rnd = Games.rnd = () => (g && g.rng ? g.rng() : Math.random());
  const rs = (k) => (Math.random() - 0.5) * 2 * k;
  const rss = Games.rs = (k) => (rnd() - 0.5) * 2 * k;  // the same, seeded in a race
  /* A game with several goes or rounds calls this at the start of each, so every round is the same for both players however many random numbers the last one used. */
  Games.seeded = () => !!(g && g.versus);
  Games.hold = (on) => { if (g) { g.paused = !!on; g.drawn = false; if (on) g.steerKeys?.clear(); } };   // an online race waits, frozen, for the shared 3, 2, 1 (online.js)
  Games.versusInfo = () => (g && g.versus) || null;   // { seed, name, lang } in an online race (a game can read the language both players use)
  Games.net = null;                                   // set by online.js during a race: { send(kind, data), tie() }
  Games.netIn = (m) => { if (g && g.ext && g.ext.remote) g.ext.remote(m); };   // a message from the other player, for games that talk to each other
  Games.reseed = (n) => { if (g && g.versus) g.rng = seeded((g.versus.seed + Math.imul(n | 0, 7919)) >>> 0); };
  function seeded(seed) {                    // mulberry32: small, quick and the same on every phone
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  let bound = false;
  Object.defineProperty(Games, 'mumMode', { get: () => !!(g && g.mumMode) });

  function big(text, hold, cls) {   // hold: seconds it stays up (0.8 if not given); cls: an extra style, such as 'too-slow'
    const el = $('gBig');
    if (g) { g.bigAt = g.clock; g.bigHold = hold || 0.8; }
    el.className = 'g-big' + (cls ? ' ' + cls : '');
    el.textContent = text;
    void el.offsetWidth; el.classList.add('pop');
  }
  function setScore(n) {
    const el = $('gScore');
    el.textContent = n;
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  }

  /* What the arcade games use to talk to the screen. */
  Games.kit = {
    big,
    score(n, quiet) { if (!g) return; g.score = n; if (quiet) $('gScore').textContent = n; else setScore(n); },
    time(v) { $('gTime').textContent = v; },
    hint(text) { $('gHint').textContent = text; },
    over(text) { if (g && g.phase === 'play') { g.phase = 'over'; g.clock = 0; big(text); } },
    keys: steering,
    caught(id, n) { if (!g) return; g.caught[id] = (g.caught[id] || 0) + n; if (g.caught[id] <= 0) delete g.caught[id]; },   // what an arcade game caught, for the fish book and the pantry
    shown(n) { setScore(n); },                       // change the number on screen, not the result
    result(n, dailyPoints) { if (g) { g.score = n; g.dailyPoints = dailyPoints; } },   // payout score and optional raw total
    beat,                                            // the first-time tutorial: pause with a card, once
    tutoring: () => !!(g && g.tut),                  // true while the first-time tutorial is running for this game
  };

  /* One model of each fish is built once, then copied for every fish that falls. */
  const fishModels = {};
  function fishCopy(id) {
    if (!fishModels[id]) fishModels[id] = PN.Props.fish(PN.items[id].look, true);
    return fishModels[id].clone();
  }
  let snowModel;
  function snowball() {
    if (!snowModel) {
      const geo = new T.SphereGeometry(0.27, 24, 18);
      const pos = geo.attributes.position, colors = [];
      const shade = new T.Color(0xafc9dd), light = new T.Color(0xfff9f0), tint = new T.Color();
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const fold = Math.sin(19 * x + 6 * y) * Math.cos(15 * z - 9 * y);
        const k = 1 + 0.045 * fold;
        pos.setXYZ(i, x * k, y * k, z * k);
        tint.copy(shade).lerp(light, U.clamp(0.62 + y + 0.18 * fold, 0, 1));
        colors.push(tint.r, tint.g, tint.b);
      }
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      snowModel = new T.Mesh(geo, U.mat(0xffffff, { vertexColors: true, roughness: 1 }));
      snowModel.castShadow = true;
    }
    return snowModel.clone();
  }

  const shoreSets = {};
  let matchBall;
  function matchBallMaterial() {
    if (matchBall) return matchBall;
    const map = U.tex(384, 192, (c, w, h) => {
      const panels = ['#e97559', '#fff1cd', '#397e97', '#fff1cd', '#e4a244', '#fff1cd'];
      panels.forEach((col, i) => {
        const left = i * w / 6;
        c.fillStyle = col; c.fillRect(left, 0, w / 6 + 1, h);
        const sheen = c.createLinearGradient(left, 0, left + w / 6, 0);
        sheen.addColorStop(0, 'rgba(34,62,78,0.22)'); sheen.addColorStop(0.12, 'rgba(255,255,255,0.18)');
        sheen.addColorStop(0.65, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(34,62,78,0.12)');
        c.fillStyle = sheen; c.fillRect(left, 0, w / 6, h);
      });
      for (const y of [0, h - 17]) {
        c.fillStyle = '#efcd91'; c.fillRect(0, y, w, 17);
        c.fillStyle = '#fff2d5'; c.fillRect(0, y === 0 ? 0 : y + 3, w, 14);
      }
    });
    matchBall = new T.MeshStandardMaterial({ map, roughness: 0.42 });
    return matchBall;
  }

  function shoreSet(id) {
    if (shoreSets[id]) return shoreSets[id];
    const group = new T.Group(), cream = U.mat(0xffe7ba);
    const wood = new T.MeshStandardMaterial({ color: 0xb88857, map: U.surfaceTex('wood'), roughness: 0.94 });
    if (id === 'catch') {
      // An enamel bait pail with a rolled lip, a dark open mouth and a bent wire handle.
      const enamel = U.mat(0x5c9495, { roughness: 0.48 }), metal = U.mat(0xe3cfaa);
      const pail = U.group(U.cyl(0.38, 0.29, 0.57, enamel, 0, 0.30, 0, 32),
        U.cyl(0.35, 0.35, 0.015, U.mat(0x365657), 0, 0.588, 0, 32),
        U.rot(U.torus(0.37, 0.027, metal, 0, 0.59, 0), Math.PI / 2, 0, 0),
        U.torus(0.37, 0.019, metal, 0, 0.49, 0, Math.PI),
        U.cyl(0.347, 0.339, 0.052, cream, 0, 0.34, 0, 32));
      pail.rotation.y = -0.35;
      pail.position.set(-2.85, W.groundY(-2.85, -0.25), -0.25);
      group.add(pail);
      const rod = U.group(U.cyl(0.024, 0.045, 1.34, wood, 0, 0.89, 0),
        U.cyl(0.062, 0.055, 0.38, U.mat(0x996445), 0, 0.21, 0),
        U.cyl(0.10, 0.10, 0.09, enamel, 0.06, 0.38, 0, 16));
      rod.children[2].rotation.x = Math.PI / 2;
      rod.position.copy(pail.position); rod.position.x -= 0.27; rod.position.z -= 0.22;
      rod.rotation.z = 0.31; group.add(rod);
    } else {
      for (const side of [-1, 1]) {
        const marker = U.group(U.cyl(0.035, 0.046, 0.92, wood, 0, 0.46, 0),
          U.ball(0.065, cream, 0, 0.95, 0));
        const flag = new T.Shape();
        flag.moveTo(0, 0.90); flag.quadraticCurveTo(0.21, 0.93, 0.48, 0.83);
        flag.quadraticCurveTo(0.23, 0.78, 0, 0.66); flag.closePath();
        const cloth = U.mesh(new T.ShapeGeometry(flag), U.mat(side < 0 ? 0xdf7358 : 0x477e94, { side: T.DoubleSide }));
        cloth.scale.x = side; marker.add(cloth);
        marker.position.set(side * 2.87, W.groundY(side * 2.87, -0.3), -0.3);
        group.add(marker);
      }
    }
    U.shadows(group, true, true);
    shoreSets[id] = group;
    return group;
  }
  function pickFish() {
    const list = D.FISH;
    let total = 0;
    list.forEach((f) => { total += FISH_W[f.rarity]; });
    let r = rnd() * total;
    for (let i = 0; i < list.length; i++) { r -= FISH_W[list[i].rarity]; if (r <= 0) return list[i]; }
    return list[0];
  }

  const steerLeft = ['ArrowLeft', 'a'], steerRight = ['ArrowRight', 'd'];
  function steering() {
    if (!g) return 0;
    if (!g.steerKeys) return g.keyR - g.keyL;
    return Number(steerRight.some(k => g.steerKeys.has(k))) - Number(steerLeft.some(k => g.steerKeys.has(k)));
  }
  const desktopSteering = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const steeringHint = 'Use ←/→ or A/D to steer.';
  function bind() {
    if (bound) return;
    bound = true;
    $('gQuit').addEventListener('click', () => { A.play('tap'); if (g) finish(true); });
    window.addEventListener('keydown', (e) => {
      if (g?.id === 'piano') {
        if (g.phase !== 'play' || e.defaultPrevented || e.isComposing || e.repeat ||
            e.ctrlKey || e.metaKey || e.altKey || !/^[1-4]$/.test(e.key) ||
            e.target?.closest?.('input, textarea, select, [contenteditable], [role="dialog"]')) return;
        if (g.paused && (!g.gate || !g.ext.startKey?.(e.key))) return;
        e.preventDefault();
        if (g.gate) gateDone();
        g.ext.key(e.key);
        return;
      }
      if ((g?.id === 'stack' || g?.id === 'stackco') && !PN.Theme?.geezer) {
        if (g.phase !== 'play' || e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey ||
            ![' ', 'Enter', 'ArrowDown', 'ArrowUp'].includes(e.key) || UI.modalOpen ||
            e.target?.closest?.('input, textarea, select, [contenteditable], button, [role="button"], a[href]') ||
            (g.paused && !g.gate)) return;
        e.preventDefault();
        if (e.repeat) return;
        if (g.gate) gateDone();
        g.ext.key(e.key);
        return;
      }
      if (g && (g.steerKeys || (g.id === 'swim' && !PN.Theme?.geezer))) {
        if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || g.phase !== 'play') return;
        const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        const steer = !!g.steerKeys;
        if (steer ? !steerLeft.includes(key) && !steerRight.includes(key) : key !== ' ' && key !== 'ArrowUp' && key !== 'w') return;
        if (e.target?.closest?.('input, textarea, select, [contenteditable]') || (key === ' ' && e.target?.closest?.('button, [role="button"]'))) return;
        if (g.paused && !g.gate) return;   // e.g. waiting for the other player before an online race
        e.preventDefault();
        if (e.repeat && (!steer || g.gate)) return;   // a held key cannot skip a tutorial or repeat a swim stroke
        if (g.gate) gateDone();
        if (steer) g.steerKeys.add(key);
        else g.ext.key(key);
        return;
      }
      if (g && g.gate) gateDone();   // a key press counts as making the move
      if (!g || g.paused) return;
      if (g.ext && g.ext.key && g.phase === 'play' && !e.repeat) g.ext.key(e.key);
      if (e.key === 'ArrowLeft' || e.key === 'a') g.keyL = 1;
      else if (e.key === 'ArrowRight' || e.key === 'd') g.keyR = 1;
    });
    window.addEventListener('keyup', (e) => {
      if (g?.steerKeys) { g.steerKeys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); return; }
      if (!g) return;
      if (e.key === 'ArrowLeft' || e.key === 'a') g.keyL = 0;
      else if (e.key === 'ArrowRight' || e.key === 'd') g.keyR = 0;
    });
    window.addEventListener('blur', () => { g?.steerKeys?.clear(); });
  }

  /* versus: an online race ({ seed, name }); no tutorial, no Mum Mode, and a seeded random so both players get the same game. */
  Games.start = function (id, versus) {
    if (Games.active || (id === 'fishnet' && !PN.isDev?.() && !PN.Game.canJoinDevCoop?.(id, versus))) return;
    bind();
    Games.active = id;
    UI.closeSheet();
    UI.setBubble(null);
    const seal = PN.Game.seal, ext = Games.ext[id];
    const mumMode = !versus && PN.Game.state.settings.mumMode === true && id !== 'coffee' && id !== 'shuffle' && id !== 'stack' && id !== 'stackco' && id !== 'canoe' && id !== 'fishnet';
    UI.showHud(false);
    $('gamehud').hidden = false;
    if (id === 'catch' || id === 'sled' || id === 'canoe' || id === 'fishnet' || ((id === 'stack' || id === 'stackco') && !PN.Theme?.geezer) || (id === 'ball' && !ext) || (id === 'swim' && !PN.Theme?.geezer)) {
      const surface = $('gl');
      surface.tabIndex = -1;
      surface.focus({ preventScroll: true });   // the Play button can otherwise keep focus through the sheet's closing animation
    }
    $('gScoreLabel').textContent = ext ? tr(ext.label) : tr(id === 'catch' ? 'label|Fish' : 'Bounces');
    $('gTimeWrap').hidden = ext ? !ext.label2 : id !== 'catch';
    $('gTimeLabel').textContent = tr((ext && ext.label2) || 'Time');
    $('gScore').textContent = '0';
    const quit = $('gQuit');
    if (ext && ext.back) { quit.classList.add('back'); quit.innerHTML = UI.ic('back') + tr(ext.backLabel || 'Back'); quit.setAttribute('aria-label', tr(ext.backLabel || 'Back')); }
    else if (quit.classList.contains('back')) { quit.classList.remove('back'); quit.innerHTML = UI.ic('close'); quit.setAttribute('aria-label', tr('Stop the game')); }
    $('gTime').textContent = GAME_LEN;
    $('gBig').textContent = '';
    const hint = ext ? ext.hint : id === 'catch' ? 'Slide left and right to catch the fish. Mind the snowballs.' : 'Slide or use ←/→ or A/D to get under the ball.';
    const mumHint = id === 'swim' && !PN.Theme?.geezer ? 'Tap or press Space to swim up through the gaps. You get one go.' : PN.MUM_GAME_TEXT?.[id];
    const desktopHint = id === 'catch' || id === 'sled' ? steeringHint :
      id === 'stack' && !PN.Theme?.geezer ? 'Tap or press Space to drop a scoop.' : id === 'stackco' ? 'Take turns: tap or press Space to drop a scoop.' : id === 'canoe' ? 'Paddle with A and D, or ← and →. Both together go straight.' : '';
    $('gHint').textContent = tr(desktopHint && desktopSteering() ? desktopHint : mumMode ? mumHint || hint : hint);
    if (ext) {
      g = { id, ext, seal, mumMode, phase: 'count', clock: 0, said: -1, score: 0, items: [], caught: {}, keyL: 0, keyR: 0, secs: 0 };
      if (id === 'sled') g.steerKeys = new Set();
      if (versus) { g.versus = versus; g.rng = seeded(versus.seed); }
      else if (TUTORIALS[tutId(id)] && !Games.tutorial.seen(tutId(id))) { g.tut = { shown: {}, count: 0 }; g.tutId = tutId(id); }
      ext.start();
      W.override = ext.view();
      return;
    }
    W.setCamMode('game');
    W.stage(true);
    W.ball.visible = false;
    W.scene.add(shoreSet(id));
    seal.sulk = false; seal.petting = 0;
    seal.moveTo(0, LANE_Z, { speed: 3.2, face: 0 });
    g = { id, seal, mumMode, saves: mumMode ? 2 : 0, phase: 'count', clock: 0, said: -1, tx: 0, vx: 0, score: 0, time: GAME_LEN, items: [], caught: {}, spawn: 0.5, stun: 0,
      keyL: 0, keyR: 0, z: LANE_Z, lastTick: 99, b: null, secs: 0 };
    if (id === 'ball' || id === 'catch') g.steerKeys = new Set();
    if (id === 'ball') { g.homeBallMaterial = W.ball.material; W.ball.material = matchBallMaterial(); }
    if (versus) { g.versus = versus; g.rng = seeded(versus.seed); g.clock = 2.25; g.said = 2; }   // the race counted 3, 2, 1 together already: straight to Go
    else if (TUTORIALS[id] && !Games.tutorial.seen(id)) g.tut = { shown: {}, count: 0 };
  };
  /* What the online race needs to know right now: the score, the seconds left, and a small picture of the game for the corner view
     (snap: numbers between 0 and 1 where it can, so it is tiny to send; null when a game has no live picture). */
  function coreSnap() {
    if (!g || !g.seal) return null;
    const top = skyTop(), floor = W.groundY(0, LANE_Z) + 0.12, nx = (x) => U.clamp((x + HALF) / (2 * HALF), 0, 1), ny = (y) => U.clamp((y - floor) / (top - floor), 0, 1);
    const r2 = (n) => Math.round(n * 100) / 100;
    if (g.id === 'catch') return { x: r2(nx(g.seal.g.position.x)), it: g.items.slice(0, 14).map((it) => [r2(nx(it.m.position.x)), r2(ny(it.m.position.y)), it.ball ? 2 : it.gold ? 1 : 0]), v: r2(4.5 / (top - floor)) };
    if (g.id === 'ball' && g.b) return { x: r2(nx(g.seal.g.position.x)), b: [r2(nx(g.b.x)), r2(ny(g.b.y))] };
    return null;
  }
  Games.live = () => (g ? { score: g.score, time: g.ext ? null : Math.max(0, g.time != null ? g.time : 0), phase: g.phase, snap: g.ext ? (g.ext.snap ? g.ext.snap() : null) : coreSnap() } : null);

  /* A finger on the screen says where the seal should go. */
  Games.pointer = function (type, x, y) {
    if (!g || g.paused) return;
    if (g.ext) { if (g.phase === 'play') g.ext.pointer(type, x, y); return; }
    if (type === 'up') return;
    const ray = W.rayAt(x, y);
    const k = (LANE_Z - ray.origin.z) / ray.direction.z;
    g.tx = U.clamp(ray.origin.x + ray.direction.x * k, -HALF, HALF);
  };

  Games.update = function (dt) {
    if (!g) return;
    const s = g.seal;
    if (g.paused) {   // a tutorial card is up: nothing moves and no time passes (what is on screen is redrawn once, and again if the screen is turned)
      if (g.ext && (!g.drawn || g.pw !== window.innerWidth || g.ph !== window.innerHeight)) { g.drawn = true; g.pw = window.innerWidth; g.ph = window.innerHeight; g.ext.update(0.001, false); }
      return;
    }
    // Optional skippable camera intro, before tutorial prompts and energy accounting.
    if (g.phase === 'count' && g.ext?.opening?.(dt)) return;
    g.clock += dt; g.secs += dt; g.frames = (g.frames || 0) + 1;          // how long the game has lasted: what it costs in energy (frames: for the stats, a measure of how smoothly it ran)
    if (g.ext) { updateExt(dt); return; }
    if (g.phase === 'count') {
      const n = Math.floor(g.clock / 0.75);
      if (n !== g.said && n < 4) {
        g.said = n;
        if (n < 3) { big(String(3 - n)); A.play('tick'); }
        else {
          big(tr('Go!')); A.play('go');
          g.phase = 'play'; g.clock = 0;
          if (beat('start') && g.paused) $('gBig').textContent = '';
          s.halt(); s.g.position.z = LANE_Z; s.heading = 0;
          g.tx = s.g.position.x;
          if (!PN.Theme?.geezer) {
            s.g.scale.setScalar(SHORE_SEAL_SCALE);
            g.fixedContact = true;
          }
          g.z = g.fixedContact ? SHORE_MOUTH.z : s.mouthA.getWorldPosition(v1).z;
          if (g.id === 'ball') {
            g.b = { x: s.g.position.x, y: Math.min(7.5, skyTop() - 1.5), vx: 0, vy: 0 };
            W.ball.visible = true; W.ball.scale.setScalar(1.5);
          }
        }
      }
      s.look = W.camera.position;
      return;
    }
    if (g.fixedContact) s.g.scale.setScalar(SHORE_SEAL_SCALE);
    if (g.phase === 'play') {
      if (g.clock > 0.8 && $('gBig').textContent) $('gBig').textContent = '';
      if (g.clock > 6 && $('gHint').textContent) $('gHint').textContent = '';
      steer(dt);
      if (g.id === 'catch') updateCatch(dt); else updateBall(dt);
    } else if (g.phase === 'over') {
      if (g.id === 'catch') fall(dt, true);
      if (g.clock > 1.15) finish(false);
    }
  };

  /* An arcade game: the same count-in and ending, the game itself runs its own stage. */
  function updateExt(dt) {
    if (g.phase === 'count' && (g.ext.nocount || g.versus)) { g.phase = 'play'; g.clock = 0; g.ext.go(); beat('start'); }
    if (g.phase === 'count') {
      const n = Math.floor(g.clock / 0.75);
      if (n !== g.said && n < 4) {
        g.said = n;
        if (n < 3) { big(String(3 - n)); A.play('tick'); }
        else { big(tr('Go!')); A.play('go'); g.phase = 'play'; g.clock = 0; g.ext.go(); if (beat('start') && g.paused) $('gBig').textContent = ''; }
      }
    }
    if (g.bigAt != null && g.phase === 'play' && g.clock - g.bigAt > (g.bigHold || 0.8)) { $('gBig').textContent = ''; g.bigAt = null; }
    g.ext.update(dt, g.phase === 'play');
    if (g.phase === 'over' && g.clock > 1.4) finish(false);
  }

  function steer(dt) {
    const s = g.seal;
    const key = steering();
    if (key) g.tx = U.clamp(g.tx + key * 7 * dt, -HALF, HALF);
    if (g.stun > 0) { g.stun -= dt; g.vx = 0; }
    else {
      const px = s.g.position.x, want = U.damp(px, g.tx, 12, dt);
      const step = U.clamp(want - px, -7.5 * dt, 7.5 * dt);
      s.g.position.x = px + step;
      g.vx = step / Math.max(dt, 0.001);
    }
    s.g.position.z = LANE_Z;
    s.heading = U.clamp(g.vx * 0.08, -0.55, 0.55);
  }

  /* ---------- Fish Rain ---------- */
  function spawnCatch(prog) {
    const snowballChance = (0.17 + 0.2 * prog) * (g.mumMode ? 0.3 : 1);
    const isBall = g.clock > 3 && rnd() < snowballChance;
    const holder = new T.Group();
    let it;
    if (isBall) {
      holder.add(snowball());
      it = { m: holder, ball: true, v: 5.4 + prog * 2.6, spin: 0 };
    } else {
      const f = pickFish(), model = fishCopy(f.id);
      holder.add(model);
      holder.rotation.z = -Math.PI / 2 + rs(0.35);          // nose down (just for looks, so not seeded)
      holder.scale.setScalar(1.75);
      it = { m: holder, id: f.id, gold: f.rarity === 5, v: 3.9 + prog * 3.5 + rnd() * 1.2, spin: rs(5), inner: model };
      // Later on, some fish wriggle from side to side on the way down.
      if (prog > 0.2 && rnd() < 0.35 + 0.55 * prog) { it.sway = 0.4 + rnd() * 0.7 * prog; it.swayF = 2 + rnd() * 2.2; it.swayP = rnd() * 6.3; }
    }
    // Things fall near the seal; in a race they fall at the same spots for both players, wherever their seals are.
    const x = g.versus ? rss(HALF) : U.clamp(g.seal.g.position.x + rs(3.4), -HALF, HALF);
    it.x0 = x;
    holder.position.set(x, skyTop(), g.z);
    W.scene.add(holder);
    g.items.push(it);
  }
  /* A snowball knocks the last fish caught back out of the score. */
  function dropOne() {
    if (g.score <= 0) return false;
    g.score--;
    const ids = Object.keys(g.caught).filter((k) => g.caught[k] > 0 && PN.items[k].rarity < 5);
    if (ids.length) { const k = ids[Math.floor(Math.random() * ids.length)]; g.caught[k]--; if (!g.caught[k]) delete g.caught[k]; }
    return true;
  }
  /* Just above the top edge of the screen, whatever shape the screen is. */
  const skyTop = () => W.cam.ty + Math.tan(W.camera.fov * Math.PI / 360) * W.cam.dist + 0.7;
  function drop(i) {
    W.scene.remove(g.items[i].m);
    g.items.splice(i, 1);
  }
  /* Everything in the air keeps falling. quiet: the game is over, so nothing can be caught. */
  function fall(dt, quiet) {
    const s = g.seal, size = g.fixedContact ? SHORE_SEAL_SCALE : s.size;
    if (g.fixedContact) v1.set(s.g.position.x, W.groundY(s.g.position.x, LANE_Z) + SHORE_MOUTH.y, SHORE_MOUTH.z);
    else s.mouthA.getWorldPosition(v1);
    const mx = v1.x, my = v1.y;
    let lowest = null;
    for (let i = g.items.length - 1; i >= 0; i--) {
      const it = g.items[i], p = it.m.position;
      p.y -= it.v * dt;
      if (it.sway) p.x = U.clamp(it.x0 + Math.sin(g.clock * it.swayF + it.swayP) * it.sway, -HALF - 0.2, HALF + 0.2);
      if (it.ball && !quiet && !g.sawBall && p.y < skyTop() - 1.2) { g.sawBall = true; beat('snowball'); }   // the first snowball to come into view
      if (it.inner) it.inner.rotation.x += it.spin * dt;
      const reach = it.ball ? 0.44 * size + 0.32 : 0.38 * size + 0.25;
      if (!quiet && g.stun <= 0 && p.y < my + 0.5 && p.y > my - 0.45 * size - 0.25 && Math.abs(p.x - mx) < reach) {
        if (it.ball) {
          g.stun = 1.2;
          s.gesture('shake', true); A.play('thud'); A.play('sneeze');
          FX.puff(p, 8, 0xffffff, 0.45);
          const lost = dropOne();
          big(tr('Bonk!') + (lost ? ' \u22121' : ''));
          if (lost) setScore(g.score);
          g.bigAt = g.clock;
        } else {
          g.score += it.gold ? 3 : 1;
          g.caught[it.id] = (g.caught[it.id] || 0) + 1;
          setScore(g.score);
          s.gesture('gulp', true);
          A.play(it.gold ? 'sparkle' : 'gulp'); A.play('squeak', 0.5);
          FX.sparkle(p, it.gold ? 14 : 4, it.gold ? 0xffd45c : undefined);
          beat('caught');
        }
        drop(i);
        continue;
      }
      const floor = W.groundY(p.x, LANE_Z) + 0.12;
      if (p.y < floor) {
        FX.puff(v1.set(p.x, floor, p.z), 3, 0xffffff, 0.28);
        drop(i);
        continue;
      }
      if (!it.ball && p.y > my && (!lowest || p.y < lowest.y)) lowest = p;
    }
    if (lowest) s.look = look.set(lowest.x, lowest.y, g.z + 2.5);
    else s.look = W.camera.position;
  }
  function updateCatch(dt) {
    g.time -= dt;
    const left = Math.max(0, g.time), prog = 1;   // as hard as the final seconds, from the start
    const whole = Math.ceil(left);
    if (whole !== g.lastTick) {
      g.lastTick = whole;
      $('gTime').textContent = whole;
      if (whole <= 5 && whole > 0) A.play('tick');
    }
    if (g.bigAt != null && g.clock - g.bigAt > 0.7) { $('gBig').textContent = ''; g.bigAt = null; }
    g.spawn -= dt;
    if (g.spawn <= 0 && g.time > 1.2) {
      g.spawn = U.lerp(0.85, 0.4, prog) * (0.75 + rnd() * 0.5);
      spawnCatch(prog);
    }
    fall(dt, false);
    if (g.time <= 0) { g.phase = 'over'; g.clock = 0; big(tr('Time!')); A.play('go'); }
  }

  /* ---------- Nose Ball ---------- */
  function updateBall(dt) {
    const s = g.seal, b = g.b, R = 0.36;
    const grav = 8.6 + Math.min(5.8, g.score * 0.2);    // the ball comes down faster with every bounce
    b.vy -= grav * dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    const wall = HALF + 0.35;
    if (b.x > wall) { b.x = wall; b.vx = -Math.abs(b.vx); A.play('tap', 0.1); }
    else if (b.x < -wall) { b.x = -wall; b.vx = Math.abs(b.vx); A.play('tap', 0.1); }
    const size = g.fixedContact ? SHORE_SEAL_SCALE : s.size;
    if (g.fixedContact) v1.set(s.g.position.x, W.groundY(s.g.position.x, LANE_Z) + SHORE_NOSE.y, SHORE_NOSE.z);
    else s.noseA.getWorldPosition(v1);
    const top = v1.y + (g.fixedContact ? 0 : 0.1 * size), nx = v1.x, nz = v1.z;
    if (b.vy < 0 && b.y - R < top && b.y - R > top - 0.6 && Math.abs(b.x - nx) < 0.36 * size + (g.mumMode ? 0.64 : 0.3)) {
      g.score++;
      setScore(g.score);
      b.y = top + R;
      const g2 = 8.6 + Math.min(5.8, g.score * 0.2);
      b.vy = Math.sqrt(2 * g2 * (2.75 + rnd() * 0.6));   // about the same height, less time to get there
      b.vx = U.clamp((b.x - nx) * 5.2 + g.vx * 0.4 + rss(2.2 + Math.min(4.4, g.score * 0.2)), -8.5, 8.5);   // it can fly off sideways, fast
      s.gesture('boop', true);
      beat('bounce');
      A.play('boing');
      FX.sparkle(v1.set(b.x, b.y - R, nz), 3);
      if (g.score % 10 === 0) { A.play('chirp'); big(String(g.score) + '!'); g.bigAt = g.clock; }
    }
    if (g.bigAt != null && g.clock - g.bigAt > 0.7) { $('gBig').textContent = ''; g.bigAt = null; }
    const floor = W.groundY(b.x, LANE_Z) + R;
    const m = W.ball;
    m.position.set(b.x, Math.max(b.y, floor), nz);
    m.rotation.z -= b.vx * dt * 1.6; m.rotation.x += dt * 1.3;
    s.look = look.set(b.x, b.y, nz + 2.5);
    if (b.y <= floor) {
      A.play('thud');
      FX.puff(v1.set(b.x, floor - R + 0.05, nz), 6, 0xffffff, 0.4);
      if (g.saves > 0) {
        g.saves--;
        b.x = nx; b.y = Math.min(7.5, skyTop() - 1.5); b.vx = 0; b.vy = 0;
        big(tr('Try that bounce again!'));
        g.bigAt = g.clock;
        return;
      }
      s.gesture('surprise', true);
      g.phase = 'over'; g.clock = 0;
      big(tr(g.score >= 10 ? 'Wow!' : 'Oops!'));
    }
  }

  /* ---------- the end of any game ---------- */
  function finish(quit) {
    const id = g.id, score = g.score, dailyPoints = g.dailyPoints, caught = g.caught, secs = g.secs, frames = g.frames || 0, mum = !!g.mumMode;
    let info = Games.lastInfo || null;
    if (g.versus && PN.Online) PN.Online.myEnd(score, !!quit);
    if (g.tut && (!quit || g.tut.count > 1)) Games.tutorial.mark(g.tutId || id);   // leaving straight away from the first card does not count as having seen it
    tutHide(); g.gate = null;
    Games.lastInfo = null;
    (g.items || []).forEach((it) => W.scene.remove(it.m));
    if (shoreSets[id]) W.scene.remove(shoreSets[id]);
    if (g.homeBallMaterial) W.ball.material = g.homeBallMaterial;
    if (g.fixedContact) g.seal.applyScale();
    if (g.ext && g.ext.stop) g.ext.stop();
    const co = (id === 'canoe' || id === 'stackco') && Games.lastCo;   // co-op games: how it was played, for the play stats (set when the game stops)
    if (co) info = (co.online ? (co.solo ? 'online-alone' : 'online') : 'solo') + (id === 'canoe' ? ' d' + co.dist + ' s' + co.syncPct + ' f' + co.fish : ' l' + co.layers);
    g = null;
    Games.active = null;
    W.override = null;
    $('gamehud').hidden = true;
    let reward = null;
    if (id === 'sauna' || id === 'loyly') { if (!(quit && score === 0)) reward = S.saunaDone(PN.Game.state, score, (Games.opts && Games.opts.need) || 5); Games.opts = null; }
    else if (!(quit && score === 0)) { reward = S.gameReward(PN.Game.state, id, score, caught, null, secs, Date.now(), id === 'piano' && Games.opts ? Games.opts.pay : 1, !quit, dailyPoints); Games.opts = null; }
    else Games.opts = null;
    if (PN.Track) PN.Track.game(id, !!quit && !score, secs, score, reward, secs > 2 ? frames / secs : null, info, mum);   // 'gave up' = stopped with nothing; leaving after a finished game is a normal play
    PN.Game.endGame(id, score, reward);
  }
})(window.PN = window.PN || {});
