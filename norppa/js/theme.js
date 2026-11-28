/* Pikku Norppa: theme packs (28 Nov 2026).
   The British DLC ("geezer") is a theme pack inside the same app: Big Dave in his lounge instead of the seal on the shore.
   It is in progress, so it can only be switched on in developer mode (Settings). Dave has his own save slot: the seal's
   save is never touched while he is on, and switching back brings the seal back exactly as it was.
   Later stages hang their words, items, art and sounds off PN.Theme; the rules of the game stay the same underneath. */
(function (PN) {
  'use strict';

  const KEY = 'pikkunorppa.theme';
  const THEMES = { seal: { save: '' }, geezer: { save: '.geezer' } };
  let id = 'seal';
  try {
    if (localStorage.getItem(KEY) === 'geezer') id = 'geezer';
    localStorage.removeItem('pikkunorppa.geezer');        // the old look-only prototype switch, replaced by this
  } catch (e) { /* private browsing: the seal it is */ }

  PN.Theme = {
    id,
    geezer: id === 'geezer',
    /* The save key for the theme that is on: the seal keeps the original key, Dave gets his own. */
    /* Rewordings for the theme that is on: English line (the key PN.L is called with) -> [English, Finnish]. Filled by dlc-*.js. */
    words: {},
    saveKey(base) { return base + THEMES[id].save; },
    /* Change theme and start the game again in it. The caller saves first. */
    set(next) {
      try { if (next === 'geezer') localStorage.setItem(KEY, 'geezer'); else localStorage.removeItem(KEY); } catch (e) { return false; }
      return true;
    },
  };
})(window.PN = window.PN || {});
