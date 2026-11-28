/* Pikku Norppa: "geezer" home prototype (developer mode only, 27 Nov 2026).
   A look-only test of a different main character: a big British bloke in his
   lounge instead of the seal on the shore. It lays its own home screen over the
   normal one; nothing in the save, the sim, the games or the shop changes.
   Since 28 Nov it is the home of the British DLC theme (theme.js): Settings (developer mode) > British DLC, with Dave on his own save. The 3D lounge is in geezer-3d.js. */
(function (PN) {
  'use strict';

  const tr = (s, a) => PN.L(s, a);

  Object.assign(PN.LANG.FI, {
    'British DLC (in progress)': 'Brittiläinen lisäosa (kesken)',
    'Big Dave in his lounge instead of the seal on the shore. He has his own save, so the seal stays exactly as it is.': 'Iso Dave olohuoneessaan norpan ja rannan sijaan. Hänellä on oma tallennus, joten norppa pysyy juuri sellaisena kuin se on.',
    'Switch to the British DLC?': 'Vaihdetaanko brittiläiseen lisäosaan?',
    'The game starts again with Big Dave in his lounge. {0} is saved and waits for you here.': 'Peli alkaa alusta Ison Daven olohuoneessa. {0} on tallessa ja odottaa sinua täällä.',
    'Your seal': 'Norppasi',
    'Back to the seal?': 'Takaisin norppaan?',
    'Dave is saved, and the game starts again with your seal.': 'Dave on tallessa, ja peli alkaa alusta norppasi kanssa.',
    'Switch': 'Vaihda', 'Stay with Dave': 'Pysy Daven luona',
    'Back to the seal': 'Takaisin norppaan',
    'Big Dave': 'Iso Dave',
    'Proper geezer': 'Aito äijä',
    'Belly': 'Maha', 'Mood': 'Fiilis', 'Oomph': 'Puhti', 'Fresh': 'Raikas',
    'Scran': 'Safka', 'Telly': 'Telkkari', 'Bath': 'Kylpy', 'Corner shop': 'Kioski',
    'Kip': 'Torkut', 'Wake up': 'Herätys', 'Tidy up': 'Siivoa',
    'Zzz... five more minutes...': 'Zzz... viisi minuuttia vielä...',
    'Hmph. Not now.': 'Hmph. Ei nyt.',
    'Cheers for that.': 'Kiitti tästä.',
    'Bin that, would you?': 'Heitätkö tuon roskiin?',
    'Alright, mate?': 'Moro, kaveri!',
    'Pass us the remote.': 'Ojenna se kaukosäädin.',
    'I\'m not lazy, I\'m on energy saving mode.': 'En ole laiska, olen virransäästötilassa.',
    'Kettle on, is it?': 'Laitetaanko vesipannu päälle?',
    'Mind the pizza box.': 'Varo pizzalaatikkoa.',
    'Get in! What a goal!': 'Jes! Mikä maali!',
    'Oi, ref! You need glasses!': 'Hei tuomari! Hanki lasit!',
    'Just one more episode.': 'Vielä yksi jakso.',
    'Snooker\'s on. Shh.': 'Snookeria tulee. Hys.',
    'Lovely jubbly!': 'Herkkua!',
    'That hits the spot.': 'Tätä mä tarvitsin.',
    'Proper scran, that.': 'Kunnon safkaa.',
    'Close': 'Sulje',
  });

  let root = null, bubbleT = 0, tray = null;
  const ORBIT_LIMIT = 22 * Math.PI / 180;
  let orbit = 0, drag = null, dragged = false;
  const on = () => PN.Theme.geezer;
  const $ = (id) => document.getElementById(id);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  const TELLY = ['Get in! What a goal!', 'Oi, ref! You need glasses!', 'Just one more episode.', 'Snooker\'s on. Shh.'];
  const YUM = ['Lovely jubbly!', 'That hits the spot.', 'Proper scran, that.'];
  const PATTED = ['Alright, mate?', 'Cheers for that.', 'Pass us the remote.', 'I\'m not lazy, I\'m on energy saving mode.', 'Kettle on, is it?', 'Mind the pizza box.'];

  function build() {
    root = document.createElement('div');
    root.className = 'gz';
    root.hidden = true;
    root.innerHTML = ''
      + '<div class="gz-top"><div class="gz-plate"><b data-l="Big Dave">' + tr('Big Dave') + '</b><span data-l="Proper geezer">' + tr('Proper geezer') + '</span></div>'
      + '<div class="gz-top-r"><div class="gz-coins"><i></i><b id="gzCoins">0</b></div><button class="gz-round" id="gzSettings" aria-label="Settings" data-la="Settings">⚙</button></div></div>'
      + '<div class="gz-meters">' + [['food', 'Belly', '🥧'], ['joy', 'Mood', '🙂'], ['energy', 'Oomph', '⚡'], ['clean', 'Fresh', '🧼']]
        .map((m) => '<div class="gz-meter" data-stat="' + m[0] + '"><span class="gz-mi">' + m[2] + '</span><span class="gz-ml" data-l="' + m[1] + '">' + tr(m[1]) + '</span><span class="gz-bar"><i></i></span></div>').join('') + '</div>'
      + '<button class="gz-back" id="gzBack" data-l="Back to the seal">' + tr('Back to the seal') + '</button>'
      + '<div class="gz-bubble" id="gzBubble" hidden></div>'
      + '<div class="gz-tray" id="gzTray" hidden></div>'
      + '<button class="gz-mess" id="gzMess" data-gz="tidy" hidden><span>🍕</span><b data-l="Tidy up">' + tr('Tidy up') + '</b><i id="gzMessN"></i></button>'
      + '<nav class="gz-dock">' + [['feed', 'Scran', '🍔'], ['telly', 'Telly', '📺'], ['bath', 'Bath', '🛁'], ['sleep', 'Kip', '💤'], ['shop', 'Corner shop', '🏪']]
        .map((d) => '<button data-gz="' + d[0] + '"><span class="gz-di">' + d[2] + '</span><span' + (d[0] === 'sleep' ? ' id="gzSleepL"' : ' data-l="' + d[1] + '"') + '>' + tr(d[1]) + '</span></button>').join('') + '</nav>';
    const hud = $('hud');
    hud.parentNode.insertBefore(root, hud.nextSibling);
    tray = $('gzTray');
    root.addEventListener('pointerdown', startOrbit);
    root.addEventListener('pointermove', moveOrbit);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      root.addEventListener(type, endOrbit);
    }
    root.addEventListener('click', onClick);
  }

  function startOrbit(e) {
    if (!e.isPrimary || e.button !== 0) return;
    dragged = false;
    if (e.target !== root || !tray.hidden) return;
    drag = { id: e.pointerId, x: e.clientX };
    root.setPointerCapture(e.pointerId);
  }

  function moveOrbit(e) {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    if (!dragged) {
      if (Math.abs(dx) < 6) return;
      dragged = true;
      root.classList.add('gz-dragging');
    }
    orbit = Math.max(-ORBIT_LIMIT, Math.min(ORBIT_LIMIT, orbit - dx * .004));
    drag.x = e.clientX;
  }

  function endOrbit(e) {
    if (drag?.id !== e.pointerId) return;
    drag = null;
    root.classList.remove('gz-dragging');
  }

  /* While it shows, the game's renderer draws the lounge instead of the shore. */
  let raf = 0, last = 0;
  function loop(ts) {
    raf = requestAnimationFrame(loop);
    const W = PN.World, dt = Math.min(0.1, (ts - (last || ts)) / 1000); last = ts;
    const v = PN.Geezer3D.build();
    v.frame(innerWidth, innerHeight, orbit);
    v.update(dt, ts / 1000);
    if (!W.override || W.override === v.view) W.override = v.view;
  }
  function start() { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } }
  function stop() {
    if (raf) cancelAnimationFrame(raf); raf = 0;
    if (drag) {
      if (root.hasPointerCapture(drag.id)) root.releasePointerCapture(drag.id);
      drag = null;
      root.classList.remove('gz-dragging');
    }
    dragged = false;
    orbit = 0;
    const W = PN.World, v = PN.Geezer3D;
    if (v.view && W.override === v.view) W.override = null;
  }

  function say(text) {
    const b = $('gzBubble');
    b.textContent = tr(text); b.hidden = false;
    b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    clearTimeout(bubbleT); bubbleT = setTimeout(() => { b.hidden = true; }, 2600);
  }
  function act(name) { PN.Geezer3D.act(name); }
  function tap() { if (PN.Audio) PN.Audio.play('tap'); }

  /* The dock and Dave himself use the seal's own rules (Sim and Game), so his needs, coins and timers work just the same.
     Only the words and the room are his. The food, play and shop sheets are still the seal's until later DLC stages. */
  const G = () => PN.Game;
  function patDave() {
    const st = G().state;
    if (G().busy) return;
    const r = PN.Sim.pet(st, Date.now());
    if (r.asleep) { say('Zzz... five more minutes...'); return; }
    if (r.sulking) { if (PN.Audio) PN.Audio.play('hmph'); say('Hmph. Not now.'); PN.UI.refresh(); return; }
    say(pick(PATTED)); act('nod'); PN.UI.refresh();
  }
  function tidy() {
    const st = G().state;
    if (!st.poops.length || G().busy) return;
    const r = PN.Sim.cleanPoop(st, st.poops.length - 1);
    if (!r.ok) return;
    if (PN.Audio) { PN.Audio.play('pop'); PN.Audio.play('coin', 0.3); }
    const m = $('gzMess').getBoundingClientRect();
    PN.UI.float('+1', m.left + m.width / 2, m.top - 10, '#ffd45c');
    if (!st.poops.length) say('Cheers for that.');
    PN.UI.refresh();
  }
  /* Eating goes through the seal's feed sheet; Dave lifts his can and says something when food goes down. */
  let fedHooked = false;
  function hookFeed() {
    if (fedHooked || !G().feed) return;
    fedHooked = true;
    const feed = G().feed;
    G().feed = function () {
      const before = G().state.counters.feeds, out = feed.apply(this, arguments);
      if (on() && G().state.counters.feeds > before) { act('sip'); setTimeout(() => say(pick(YUM)), 600); }
      return out;
    };
  }

  function onClick(e) {
    if (e.target === root && dragged) { dragged = false; return; }
    const b = e.target.closest('[data-gz], #gzSettings, #gzBack');
    if (!b) {
      if (!tray.hidden && !e.target.closest('.gz-tray')) { tray.hidden = true; return; }
      if (e.target === root && PN.Geezer3D.hitDave(e.clientX, e.clientY, innerWidth, innerHeight)) { tap(); patDave(); }
      else if (e.target === root && PN.DaveWindow && PN.DaveWindow.hit(e.clientX, e.clientY, innerWidth, innerHeight)) { tap(); say(PN.DaveWindow.line()); }
      return;
    }
    if (b.id === 'gzSettings') { tap(); PN.UI.openSheet('settings'); return; }
    if (b.id === 'gzBack') { tap(); PN.Game.themeToggle(); return; }
    const k = b.dataset.gz;
    if (k === 'tidy') { tidy(); return; }
    tap();
    if (k === 'feed') PN.UI.openSheet('feed');
    else if (k === 'telly') { PN.UI.openSheet('play'); if (!G().state.asleep) { act('telly'); say(pick(TELLY)); } }
    else if (k === 'bath') G().sauna();
    else if (k === 'sleep') G().sleepToggle();
    else if (k === 'shop') PN.UI.openSheet('shop');
  }

  /* Show it only on the home screen, only in developer mode. */
  function tick() {
    const G = PN.Game;
    if (!G || !G.state) return;
    const show = on() && !$('hud').hidden && $('gamehud').hidden;
    if (show && !root) build();
    if (!root) return;
    if (root.hidden === show) { root.hidden = !show; if (show) PN.setLang(PN.lang); }
    document.body.classList.toggle('gz-on', show);
    if (show) start(); else stop();
    if (!show) return;
    hookFeed();
    $('gzCoins').textContent = Math.floor(G.state.coins).toLocaleString();
    const asleep = !!G.state.asleep, mess = G.state.poops.length;
    root.classList.toggle('gz-asleep', asleep);
    $('gzSleepL').textContent = tr(asleep ? 'Wake up' : 'Kip');
    $('gzMess').hidden = !mess || asleep;
    $('gzMessN').textContent = mess > 1 ? '×' + mess : '';
    root.querySelectorAll('.gz-meter').forEach((m) => {
      const v = Math.max(0, Math.min(100, G.state.stats[m.dataset.stat] || 0));
      m.querySelector('i').style.width = v + '%';
      m.classList.toggle('low', v < 25);
    });
  }

  PN.Geezer = { on };
  setInterval(tick, 500);
})(window.PN = window.PN || {});
