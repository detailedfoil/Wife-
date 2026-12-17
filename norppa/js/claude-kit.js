/* Pikku Norppa: "Claude games" (developer mode, 17 Dec 2026). Three mini games made by Claude, shown on the Play tab as one row,
   "Claude games", that opens a pop-up to pick one (main.js G.claudeGames). This file holds what the three share: the list, a flat
   2D canvas laid over the game screen, and a simple seal drawn on it. The look is basic on purpose: the owner asked for the
   gameplay first. Each game keeps its rules apart from its drawing, so the rules can be tested in node (tools/clinic/*_check.cjs). */
(function (PN) {
  'use strict';
  /* The games in the pop-up, in this order. A game shows only once its own file has loaded (Games.ext[id]). */
  PN.CLAUDE_GAMES = ['hop', 'sort', 'roundup'];
  /* A small random number source that gives the same numbers for the same seed (mulberry32), for the rules and their tests. */
  PN.claudeRnd = function (seed) {
    let a = (seed >>> 0) || 1;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  if (typeof document === 'undefined' || !PN.Games || !PN.Games.kit3d) return;
  const G = PN.Games;

  /* A canvas over the whole game screen, drawn in CSS pixels. It takes no touches itself: they reach the game the usual way
     (main.js -> Games.pointer -> ext.pointer), so the first-time tutorial can hold a touch back until the right move. */
  function board(cls) {
    const el = document.createElement('canvas');
    el.className = 'cg-board ' + (cls || ''); el.hidden = true; el.setAttribute('aria-hidden', 'true');
    const hud = document.getElementById('gamehud');
    hud.insertBefore(el, hud.firstChild);
    const cx = el.getContext('2d');
    const b = {
      el, cx, w: 0, h: 0, dpr: 1, top: 0,
      show(on) { el.hidden = !on; hud.classList.toggle('cg-on', !!on); },
      /* Match the screen, clear, and measure where the top bar ends. Call at the start of every frame. */
      fit() {
        const dpr = Math.min(2, window.devicePixelRatio || 1), w = window.innerWidth, h = window.innerHeight;
        if (w !== b.w || h !== b.h || dpr !== b.dpr) { b.w = w; b.h = h; b.dpr = dpr; el.width = Math.round(w * dpr); el.height = Math.round(h * dpr); }
        cx.setTransform(dpr, 0, 0, dpr, 0, 0);
        cx.clearRect(0, 0, w, h);
        const top = document.querySelector('#gamehud .g-top');
        b.top = top ? top.getBoundingClientRect().bottom : 56;
        return b;
      },
    };
    return b;
  }
  /* The 3D stage behind the canvas: only a sky, since everything else is drawn flat. */
  function view(top, bottom) {
    const v = G.kit3d.stage(top, bottom, { ground: 0xcfe0ea, hemi: 2, key: 1.2 });
    v.camera.position.set(0, 2, 8); v.camera.lookAt(0, 0, 0);
    return v;
  }
  /* A seal lying on its tummy, seen from the side. x, y: the middle of its tummy where it touches the ground; r: about half its length.
     o.dir: 1 faces right, -1 left. o.squash: >1 squashed flat, <1 stretched tall. o.color: the coat. o.pup: rounder and paler. */
  function seal(cx, x, y, r, o) {
    o = o || {};
    const dir = o.dir || 1, sq = o.squash || 1, col = o.color || (o.pup ? '#e9eef2' : '#8f9aa6'), dark = o.pup ? '#c5cfd8' : '#6b7682';
    cx.save();
    cx.translate(x, y); cx.scale(dir * sq, 1 / sq);
    if (o.tilt) cx.rotate(o.tilt);
    cx.lineWidth = Math.max(1.5, r * 0.07); cx.strokeStyle = '#2b3a55';
    // tail flippers
    cx.fillStyle = dark;
    cx.beginPath(); cx.ellipse(-r * 1.02, -r * 0.2, r * 0.3, r * 0.13, -0.5, 0, Math.PI * 2); cx.fill(); cx.stroke();
    cx.beginPath(); cx.ellipse(-r * 1.0, -r * 0.05, r * 0.3, r * 0.13, 0.35, 0, Math.PI * 2); cx.fill(); cx.stroke();
    // body
    cx.fillStyle = col;
    cx.beginPath(); cx.ellipse(-r * 0.1, -r * 0.38, r * 0.85, r * 0.4, 0, 0, Math.PI * 2); cx.fill(); cx.stroke();
    // head
    cx.beginPath(); cx.arc(r * 0.62, -r * 0.62, r * (o.pup ? 0.4 : 0.36), 0, Math.PI * 2); cx.fill(); cx.stroke();
    // ring spots
    if (!o.pup) {
      cx.strokeStyle = 'rgba(43,58,85,.35)'; cx.lineWidth = Math.max(1, r * 0.05);
      [[-0.45, -0.5], [-0.1, -0.62], [0.15, -0.42], [-0.6, -0.3]].forEach(([a, b]) => { cx.beginPath(); cx.ellipse(r * a, r * b, r * 0.09, r * 0.06, 0, 0, Math.PI * 2); cx.stroke(); });
      cx.strokeStyle = '#2b3a55'; cx.lineWidth = Math.max(1.5, r * 0.07);
    }
    // front flipper
    cx.fillStyle = dark;
    cx.beginPath(); cx.ellipse(r * 0.18, -r * 0.08, r * 0.24, r * 0.1, 0.5, 0, Math.PI * 2); cx.fill(); cx.stroke();
    // face: eye, nose, whiskers
    cx.fillStyle = '#17203a';
    cx.beginPath(); cx.arc(r * 0.72, -r * 0.72, r * 0.075, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(r * 0.745, -r * 0.745, r * 0.025, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = '#17203a'; cx.beginPath(); cx.ellipse(r * 0.97, -r * 0.6, r * 0.055, r * 0.04, 0, 0, Math.PI * 2); cx.fill();
    cx.strokeStyle = 'rgba(23,32,58,.55)'; cx.lineWidth = Math.max(1, r * 0.025);
    cx.beginPath(); cx.moveTo(r * 0.9, -r * 0.53); cx.lineTo(r * 1.15, -r * 0.5); cx.moveTo(r * 0.9, -r * 0.5); cx.lineTo(r * 1.13, -r * 0.42); cx.stroke();
    cx.restore();
  }
  /* A plain fish, side on, facing right when dir is 1. */
  function fish(cx, x, y, len, color, dir, o) {
    o = o || {};
    cx.save(); cx.translate(x, y); cx.scale(dir || 1, 1);
    cx.fillStyle = color; cx.strokeStyle = '#22314f'; cx.lineWidth = Math.max(1.2, len * 0.05);
    cx.beginPath(); cx.moveTo(-len * 0.32, 0); cx.lineTo(-len * 0.55, -len * 0.2); cx.lineTo(-len * 0.55, len * 0.2); cx.closePath(); cx.fill(); cx.stroke();
    cx.beginPath(); cx.ellipse(0, 0, len * 0.38, len * (o.fat || 0.2), 0, 0, Math.PI * 2); cx.fill(); cx.stroke();
    if (o.stripes) { cx.strokeStyle = 'rgba(30,40,60,.45)'; for (let i = -1; i <= 1; i++) { cx.beginPath(); cx.moveTo(i * len * 0.12, -len * 0.16); cx.lineTo(i * len * 0.12, len * 0.16); cx.stroke(); } }
    if (o.spots) { cx.fillStyle = 'rgba(255,255,255,.7)'; [[-0.12, -0.05], [0.05, 0.06], [-0.02, -0.1]].forEach(([a, b]) => { cx.beginPath(); cx.arc(a * len, b * len, len * 0.035, 0, Math.PI * 2); cx.fill(); }); }
    cx.fillStyle = '#17203a'; cx.beginPath(); cx.arc(len * 0.22, -len * 0.04, Math.max(1.2, len * 0.04), 0, Math.PI * 2); cx.fill();
    cx.restore();
  }
  /* Short-lived words and splashes drawn on the canvas: pop(text, x, y, color) and ring(x, y, color). */
  function fx() {
    const list = [];
    return {
      text(t, x, y, color, size) { list.push({ k: 't', t, x, y, color: color || '#fff', size: size || 22, age: 0, life: 0.9 }); },
      ring(x, y, color, r) { list.push({ k: 'r', x, y, color: color || 'rgba(255,255,255,.9)', r: r || 30, age: 0, life: 0.6 }); },
      clear() { list.length = 0; },
      draw(cx, dt) {
        for (let i = list.length - 1; i >= 0; i--) {
          const f = list[i]; f.age += dt;
          if (f.age >= f.life) { list.splice(i, 1); continue; }
          const k = f.age / f.life;
          cx.save(); cx.globalAlpha = 1 - k * k;
          if (f.k === 't') {
            cx.font = '600 ' + f.size + 'px DynaPuff, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
            cx.lineWidth = 5; cx.strokeStyle = 'rgba(13,24,60,.55)'; cx.strokeText(f.t, f.x, f.y - k * 34);
            cx.fillStyle = f.color; cx.fillText(f.t, f.x, f.y - k * 34);
          } else {
            cx.strokeStyle = f.color; cx.lineWidth = 3 * (1 - k) + 1;
            cx.beginPath(); cx.ellipse(f.x, f.y, f.r * (0.4 + k), f.r * (0.4 + k) * 0.4, 0, 0, Math.PI * 2); cx.stroke();
          }
          cx.restore();
        }
      },
    };
  }
  PN.ClaudeKit = { board, view, seal, fish, fx };
})(typeof window !== 'undefined' ? (window.PN = window.PN || {}) : (globalThis.PN = globalThis.PN || {}));
