/* Pikku Norppa: theme packs (28 Nov 2026).
   The British DLC ("geezer") is a theme pack inside the same app: Big Dave in his lounge instead of the seal on the shore.
   It is in progress, so it can only be switched on in developer mode (Settings), and it is only ever loaded while it is on (index.html). Dave has his own save slot: the seal's
   save is never touched while he is on, and switching back brings the seal back exactly as it was.
   Later stages hang their words, items, art and sounds off PN.Theme; the rules of the game stay the same underneath. */
(function (PN) {
  'use strict';

  const KEY = 'pikkunorppa.theme';
  const THEMES = { seal: { save: '' }, geezer: { save: '.geezer' } };
  let id = 'seal';
  /* The DLC needs developer mode, and developer mode is the seal's own save (Dave's save is always "developer"). When the seal's developer mode is
     off, whatever left the switch on (turned off while playing Dave, a restored save, an old build) is cleared and the seal it is. Nothing is deleted:
     Dave's save waits in its own slot. */
  const sealDev = () => { try { const s = JSON.parse(localStorage.getItem('pikkunorppa.save.v1') || 'null'); return !!(s && s.dev === true); } catch (e) { return false; } };
  try {
    if (localStorage.getItem(KEY) === 'geezer') { if (sealDev()) id = 'geezer'; else localStorage.removeItem(KEY); }
    localStorage.removeItem('pikkunorppa.geezer');        // the old look-only prototype switch, replaced by this
  } catch (e) { /* private browsing: the seal it is */ }

  /* A shop picture: the emoji on a round coloured plate. */
  function plate(emoji, bg, size) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), r = size / 2;
    g.fillStyle = bg; g.beginPath(); g.arc(r, r, r * 0.86, 0, Math.PI * 2); g.fill();
    g.lineWidth = size * 0.05; g.strokeStyle = 'rgba(42, 26, 20, .85)'; g.stroke();
    g.font = Math.round(size * 0.52) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(emoji, r, r * 1.06);
    return c.toDataURL('image/png');
  }

  PN.Theme = {
    id,
    geezer: id === 'geezer',
    /* The save key for the theme that is on: the seal keeps the original key, Dave gets his own. */
    /* Rewordings for the theme that is on: English line (the key PN.L is called with) -> [English, Finnish]. Filled by dlc-*.js. */
    words: {},
    /* ids that an item pack has renamed */
    packed: {},
    saveKey(base) { return base + THEMES[id].save; },
    /* An item pack: { id: [emoji, picture background, English name, Finnish name, English note, Finnish note] }. The items keep
       their ids and numbers; only their names, notes and shop pictures change, and the names follow the language. */
    pack(map) {
      if (!this.geezer) return;
      Object.assign(this.packed, map);
      const names = () => {
        const fi = PN.lang === 'fi';
        const lists = PN.DATA ? [PN.DATA.FISH, PN.DATA.FOODS, PN.DATA.WEAR, PN.DATA.DECOR, PN.DATA.TRINKETS] : [];
        const set = (it, f) => { it.fi = fi ? f[3] : f[2]; it.en = f[2]; it.note = f[4]; };
        for (const id in map) if (PN.items[id]) set(PN.items[id], map[id]);
        lists.forEach((list) => (list || []).forEach((it) => { if (map[it.id]) set(it, map[it.id]); }));   // the shop lists hold their own copies
      };
      names();
      const setLang = PN.setLang, itemNote = PN.itemNote, build = PN.Thumbs.build;
      PN.setLang = function () { const out = setLang.apply(this, arguments); names(); return out; };
      PN.itemNote = (it) => (map[it.id] ? map[it.id][PN.lang === 'fi' ? 5 : 4] : itemNote(it));
      PN.Thumbs.build = function (size) {
        const out = build.apply(this, arguments);
        for (const id in map) PN.Thumbs.map[id] = plate(map[id][0], map[id][1], size || 128);
        return out;
      };
    },
    /* Change theme and start the game again in it. The caller saves first. */
    set(next) {
      try { if (next === 'geezer') localStorage.setItem(KEY, 'geezer'); else localStorage.removeItem(KEY); } catch (e) { return false; }
      return true;
    },
  };
})(window.PN = window.PN || {});
