/* Pikku Norppa: leaderboards (developer mode only for now).
   Every game with a score has a board: Everyone (all seals) and Friends (the seals met online). A board shows each player's best
   score only, one row per player. The owner's phones are marked once with "This is me" (needs the feedback passcode, checked on the
   server), and from then on all their scores show as one "Developer" row in its own colour.

   Sending: after a game, a new best of this seal's (not in Mum Mode, not in the British DLC, not on localhost) is kept in state.lb
   and sent to Supabase (leaderboard/setup.sql). Offline bests wait and go later. With developer mode on, scores are only sent from a
   phone marked as the owner's, so free unlocks cannot put anyone on a board; the server checks this too.

   The board comes up by itself after a new best and slides the player's row from where it was to where it is now (from the
   bottom on a first score). It can also be opened for any game from the Play page or the game result.
   On localhost (or with ?lb=mock) a pretend board with made-up seals is used, so it can be tried and screenshotted offline. */
(function (PN) {
  'use strict';
  const tr = PN.L, esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const URL = 'https://kmkmtkjjlebqdmhsfewx.supabase.co';
  const KEY = 'sb_publishable_55XiQN6TSodc2KOTab49Yg_g96sKZeC';
  const SKIP = ['bj', 'coffee'];                 // no board (owner's choice)
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private browsing */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* private browsing */ } },
  };
  const local = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|)$/.test(location.hostname);
  const mock = local || /[?&]lb=mock\b/.test(location.search);

  /* This seal's id for good: the same one online play uses, so friends met online are found on the board. */
  function oid() {
    let id = store.get('pikkunorppa.oid');
    if (!id) { id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); store.set('pikkunorppa.oid', id); }
    return id;
  }
  const preferenceKey = () => 'pikkunorppa.lbPreference.' + oid();
  function preference() {
    return JSON.parse(store.get(preferenceKey()) || 'null');
  }
  const optedOut = () => { const p = preference(); return !!p && (p.hidden || p.pending); };
  const offMessage = 'Leaderboards are off. You can opt back in from Settings.';
  let updating = false, retryTimer;
  async function sendPreference() {
    const p = preference();
    if (!p || !p.pending || updating) return;
    updating = true;
    clearTimeout(retryTimer);
    try {
      const r = await rpc('lb_participation', { p_oid: oid(), p_key: p.key, p_hidden: p.hidden, p_revision: p.revision });
      if (r?.ok && preference()?.revision === p.revision) {
        p.pending = false;
        store.set(preferenceKey(), JSON.stringify(p));
        PN.UI.renderSheet();
        if (!p.hidden) sync();
      }
    } catch { /* Keep the request until the connection returns. */ }
    finally {
      updating = false;
      const next = preference();
      if (next?.pending) retryTimer = setTimeout(sendPreference, next.revision === p.revision ? 30000 : 0);
    }
  }
  async function setParticipation(hidden) {
    if (!getState?.()?.dev || dlc()) return;
    const change = () => {
      const prev = preference();
      const key = prev?.key || Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
      const p = { key, hidden, pending: true, revision: Math.max(Date.now(), (prev?.revision || 0) + 1) };
      localStorage.setItem(preferenceKey(), JSON.stringify(p));
    };
    try {
      if (navigator.locks) await navigator.locks.request(preferenceKey(), change);
      else change();
    } catch {
      PN.UI.toast(tr('Could not save your leaderboard setting.'), 'trophy');
      return;
    }
    PN.UI.renderSheet();
    await sendPreference();
    PN.UI.toast(tr(preference()?.pending ? 'Leaderboard change pending. It will sync when connected.' : hidden ? offMessage : 'Leaderboards are on.'), 'trophy');
  }
  const friends = () => { try { const l = JSON.parse(store.get('pikkunorppa.friends') || '[]'); return Array.isArray(l) ? l.map((f) => f && f.oid).filter(Boolean).slice(0, 20) : []; } catch (e) { return []; } };
  const isOwner = () => store.get('pikkunorppa.lbdev') === '1';
  const pass = () => store.get('pikkunorppa.lbpass') || '';

  const games = () => PN.GAME_ORDER.filter((id) => PN.GAMES[id] && PN.GAMES[id].best && SKIP.indexOf(id) < 0 && !PN.GAMES[id].dev);
  const has = (id) => games().indexOf(id) >= 0;
  const low = (id) => !!(PN.GAMES[id] && PN.GAMES[id].low);
  const better = (id, a, b) => (b == null ? a > 0 : low(id) ? a > 0 && a < b : a > b);
  const show = (id, s) => (low(id) ? PN.mmss(s) : String(s));
  const dlc = () => !!(PN.Theme && PN.Theme.geezer);

  /* ---------- the server (or the pretend one) ---------- */
  function rpc(fn, body) {
    if (mock) return Promise.resolve(Mock[fn](body));
    if (typeof fetch !== 'function') return Promise.reject(new Error('offline'));
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 6000) : null;
    return fetch(URL + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then((r) => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .finally(() => { if (timer) clearTimeout(timer); });
  }

  /* A pretend board for localhost: made-up seals, kept in this tab only. Answers like the real functions. */
  const Mock = (() => {
    const NAMES = ['Pulla', 'Lumi', 'Nuppu', 'Saimi', 'Hilla', 'Tähti', 'Muikku', 'Pilvi', 'Kuura', 'Onni', 'Lumi', 'Nappi', 'Sisu', 'Viima', 'Pulla', 'Ahti', 'Halla', 'Ruska', 'Pikku', 'Kide', 'Myrsky', 'Usva', 'Täplä', 'Siiri'];
    const T = {};
    const top = { ball: 160, shuffle: 1800, catch: 66, swim: 160, stack: 200, puff: 40, toss: 13, piano: 1500, curl: 27, type: 23, sled: 680 };
    let nid = 1;
    function board(g) {
      if (!T[g]) {
        T[g] = NAMES.map((n, i) => {
          const f = Math.pow(0.88, i), s = low(g) ? Math.round(top[g] / f) : Math.max(1, Math.round(top[g] * f));
          return { k: 'm' + i, i: nid++, n, s, d: false, at: i };
        });
        T[g].splice(3, 0, { k: 'dev', i: nid++, n: '', s: low(g) ? Math.round(top[g] / 0.95) : Math.round(top[g] * 0.95), d: true, at: 99 });
      }
      return T[g];
    }
    const hidden = new Set();
    const visible = (g) => board(g).filter(r => !hidden.has(r.k));
    const sorted = (g) => visible(g).slice().sort((a, b) => (low(g) ? a.s - b.s : b.s - a.s) || a.at - b.at);
    const place = (g, k, s) => 1 + visible(g).filter((r) => r.k !== k && (low(g) ? r.s < s : r.s > s)).length;
    const meK = (o) => (isOwner() ? 'dev' : o);
    const out = (g, r, me) => ({ i: r.i, n: r.n, s: r.s, d: r.d, me: r.k === me, r: place(g, r.k, r.s) });
    return {
      lb_participation(b) {
        if (b.p_hidden) hidden.add(meK(b.p_oid)); else hidden.delete(meK(b.p_oid));
        return { ok: true };
      },
      lb_submit(b) {
        if (hidden.has(meK(b.p_oid))) return { ok: false, why: 'hidden' };
        const g = b.p_game, me = meK(b.p_oid), list = board(g);
        let row = list.find((r) => r.k === me);
        const before = row ? row.s : null;
        if (!row) { row = { k: me, i: nid++, n: b.p_name, s: b.p_score, d: me === 'dev', at: Date.now() }; list.push(row); }
        else if (better(g, b.p_score, row.s)) { row.s = b.p_score; row.at = Date.now(); }
        if (me !== 'dev') row.n = b.p_name;
        return { ok: true, better: before == null || better(g, b.p_score, before), prev_rank: before == null ? null : place(g, me, before), rank: place(g, me, row.s), total: list.length };
      },
      lb_top(b) {
        if (hidden.has(meK(b.p_oid))) return { ok: false, why: 'hidden' };
        const g = b.p_game, me = meK(b.p_oid), list = sorted(g), mine = list.find((r) => r.k === me);
        return { ok: true, total: list.length, top: list.slice(0, 50).map((r) => out(g, r, me)), mine: mine ? out(g, mine, me) : null,
          friends: list.filter((r) => r.k === me || r.k === 'dev' || r.k === 'm1' || r.k === 'm5').map((r) => out(g, r, me)) };
      },
      lb_claim(b) { return b.pass ? { ok: true } : { ok: false, why: 'pass' }; },
      lb_remove(b) { Object.keys(T).forEach((g) => { T[g] = T[g].filter((r) => r.i !== b.p_id); }); return { ok: true }; },
    };
  })();

  /* ---------- keeping and sending this seal's bests ---------- */
  let getState = null, sending = {}, busy = false;
  /* PUBLIC: players outside developer mode send their bests too (on since 30 Nov 2026; privacy.html says so under Leaderboards).
     The boards themselves are still only shown in developer mode. */
  let PUBLIC = true;
  const eligible = (st) => !!st && !optedOut() && !dlc() && (!st.dev || isOwner()) && !(st.settings && st.settings.mumMode);
  const may = (st) => eligible(st) && (mock || !local) && (PUBLIC || st.dev) && !(st.settings && st.settings.stats === false);   // play stats switched off in Settings: nothing is sent here either

  function submit(st, id) {
    const s = st.lb && st.lb[id];
    if (!s || sending[id] || !may(st)) return Promise.resolve(null);
    sending[id] = true;
    return rpc('lb_submit', { p_game: id, p_oid: oid(), p_name: String(st.name || '').slice(0, 20) || '?', p_score: s, p_dev: !!st.dev })
      .then((r) => {
        // done with this score: sent, or refused for good (out of range, removed, a developer-mode score from someone else)
        if (r && (r.ok || (r.why && r.why !== 'hidden'))) { st.lbSent = st.lbSent || {}; st.lbSent[id] = s; if (PN.Game && PN.Game.save) PN.Game.save(); }
        return r;
      })
      .catch(() => null)
      .finally(() => { sending[id] = false; });
  }
  /* Send any best that has not gone yet (offline earlier). skip: a game whose board is about to open and sends its own. */
  function sync(skip) {
    const st = getState && getState();
    if (busy || !may(st) || !st.lb) return;
    const todo = Object.keys(st.lb).filter((id) => id !== skip && has(id) && (st.lbSent || {})[id] !== st.lb[id]);
    if (!todo.length) return;
    busy = true;
    todo.reduce((p, id) => p.then(() => submit(st, id)), Promise.resolve()).finally(() => { busy = false; });
  }

  PN.Board = {
    games, has, optedOut, setParticipation, preferencePending: () => !!preference()?.pending,
    owner: isOwner,
    start(getter) {
      getState = getter;
      const st = getState();
      // the first time: bests from before there were boards count, unless they might be Mum Mode or developer mode scores
      if (st && !st.lb && !dlc()) {
        st.lb = {};
        if (!optedOut() && !st.dev && !(st.settings && st.settings.mumMode)) games().forEach((id) => { const b = st.counters[PN.GAMES[id].best]; if (b > 0) st.lb[id] = b; });
      }
      setTimeout(() => sync(), 4000);
      sendPreference();
      window.addEventListener('online', () => { sendPreference(); sync(); });
      window.addEventListener('storage', (e) => {
        if (e.key !== preferenceKey()) return;
        PN.UI.renderSheet();
        if (optedOut()) document.querySelector('.lb')?.replaceChildren(document.createTextNode(tr(offMessage)));
      });
    },
    /* A game ended. True when it is a new best for the boards (the board should open on it). */
    played(st, id, score) {
      if (!has(id) || !eligible(st) || !(score > 0)) return false;
      st.lb = st.lb || {};
      if (!better(id, score, st.lb[id])) return false;
      st.lb[id] = score;
      if (!st.dev) sync();            // boards are only shown in developer mode for now; others just send
      return true;
    },
    sync,
    /* "This is me": the passcode is checked on the server. on = false takes the mark off this phone. */
    claim(code, on) {
      return rpc('lb_claim', { pass: code, p_oid: oid(), p_on: on !== false }).then((r) => {
        if (r && r.ok) { if (on === false) { store.del('pikkunorppa.lbdev'); store.del('pikkunorppa.lbpass'); } else { store.set('pikkunorppa.lbdev', '1'); store.set('pikkunorppa.lbpass', code); } }
        return r && r.ok ? 'ok' : r && r.why === 'pass' ? 'pass' : 'fail';
      }).catch(() => 'fail');
    },

    /* Open the board. o.slide: a new best was just set, so send it and slide the row from the old place to the new one. */
    open(id, o) {
      o = o || {};
      const st = getState && getState();
      if (optedOut()) { PN.UI.toast(tr(offMessage), 'trophy'); return; }
      if (!has(id)) id = games()[0];
      let tab = 'all', data = null, moved = null, picked = null;
      const UI = PN.UI;
      const rowHtml = (r) => '<li class="lb-row' + (r.me ? ' me' : '') + (r.d ? ' dev' : '') + '" data-i="' + r.i + '"><span class="lb-rank">' + r.r + '</span><span class="lb-name">'
        + (r.d ? tr('Developer') : esc(r.n)) + (r.me ? ' <em>' + tr('(you)') + '</em>' : '') + '</span><span class="lb-score">' + show(id, r.s) + '</span>'
        + (picked === r.i && isOwner() && !r.me ? '<button class="lb-remove" data-rm="' + r.i + '">' + tr('Remove') + '</button>' : '') + '</li>';
      function body() {
        if (!data) return '<p class="lb-wait">' + tr('Loading the leaderboard...') + '</p>';
        if (!data.ok) return '<p class="lb-wait">' + tr('Could not reach the leaderboard. Your best is kept and sent later.') + '</p>';
        let list = tab === 'all' ? data.top.slice() : data.friends.slice();
        if (tab === 'all' && data.mine && !list.some((r) => r.me)) list.push(Object.assign({ far: true }, data.mine));
        if (!list.length) return '<p class="lb-wait">' + tr(tab === 'all' ? 'No scores yet. Be the first!' : 'Seals you meet online show up here. Play with a friend to fill this board.') + '</p>';
        return '<ol class="lb-list">' + list.map((r) => (r.far ? '<li class="lb-gap">···</li>' : '') + rowHtml(r)).join('') + '</ol>';
      }
      const head = () => {
        const mine = data && data.ok && (tab === 'all' ? data.mine : data.friends.find((r) => r.me));
        if (moved && moved.rank && tab === 'all') return moved.prev ? (moved.prev > moved.rank ? tr('New best! Up from #{0} to #{1}.', moved.prev, moved.rank) : tr('New best! Still #{0}.', moved.rank)) : tr('Your first score: #{0} of {1}.', moved.rank, data.total);
        return mine ? tr('Your best: {0}, #{1} of {2}.', show(id, mine.s), mine.r, tab === 'all' ? data.total : data.friends.length) : tr('Play this game to get on the board.');
      };
      const html = '<div class="lb"><div class="chips lb-games">' + games().map((g) => '<button class="chip-btn' + (g === id ? ' on' : '') + '" data-g="' + g + '">' + tr(PN.GAMES[g].title) + '</button>').join('') + '</div>'
        + '<span class="seg lb-tabs"><button type="button" class="on" data-t="all">' + tr('Everyone') + '</button><button type="button" data-t="friends">' + tr('Friends') + '</button></span>'
        + '<p class="lb-head"></p><div class="lb-box"></div><p class="lb-note">' + tr('Scores are sent from players’ phones and are not checked.') + '</p>' + (st?.dev ? '<p class="lb-note">' + tr('Opting out hides your previous scores. You can join again in Settings.') + '</p>' : '') + '</div>';
      let card = null;
      function paint(animate) {
        if (!card?.querySelector('.lb-box') || optedOut()) return;
        card.querySelector('.lb-head').textContent = data && data.ok ? head() : '';
        const box = card.querySelector('.lb-box');
        box.innerHTML = body();
        const me = box.querySelector('.lb-row.me');
        if (animate && me && moved && tab === 'all') slide(box, me, moved); else if (me) box.scrollTop = Math.max(0, me.offsetTop - box.clientHeight / 2 + me.offsetHeight / 2);
      }
      function load(animate) {
        if (optedOut()) return;
        data = null; paint(false);
        const want = id;
        rpc('lb_top', { p_game: id, p_oid: oid(), p_friends: friends() }).then((r) => r, () => ({ ok: false })).then((r) => {
          if (want !== id) return;
          data = r && r.ok ? r : { ok: false };
          paint(animate);
        });
      }
      const go = () => {
        if (o.slide && st && st.lb && st.lb[id]) {
          data = null;
          submit(st, id).then((r) => {
            if (r && r.ok) moved = { prev: r.prev_rank, rank: r.rank };
            load(!!moved);
          });
        } else load(false);
        sync(id);
      };
      return UI.modal({
        title: tr('Leaderboard'), html, layout: null,
        actions: [{ label: tr('Close'), value: 0 }].concat(st?.dev ? [{ label: tr('Opt out of leaderboards'), value: 'optout' }] : []),
        onOpen(c) {
          card = c; card.classList.add('lb-card');
          if (optedOut()) { card.querySelector('.lb').textContent = tr(offMessage); return; }
          const chips = card.querySelector('.lb-games'), on = chips.querySelector('.on');
          if (on) chips.scrollLeft = on.offsetLeft - chips.clientWidth / 2 + on.offsetWidth / 2;
          card.querySelector('.lb').addEventListener('click', (e) => {
            const g = e.target.closest('[data-g]'), t = e.target.closest('[data-t]'), rm = e.target.closest('[data-rm]'), row = e.target.closest('.lb-row');
            if (g && g.dataset.g !== id) { id = g.dataset.g; moved = null; picked = null; chips.querySelectorAll('.chip-btn').forEach((b) => b.classList.toggle('on', b === g)); PN.Audio.play('tap'); load(false); }
            else if (t && t.dataset.t !== tab) { tab = t.dataset.t; card.querySelectorAll('.lb-tabs button').forEach((b) => b.classList.toggle('on', b === t)); PN.Audio.play('tap'); paint(false); }
            else if (rm) {
              rpc('lb_remove', { pass: pass(), p_id: +rm.dataset.rm }).then((r) => { UI.toast(tr(r && r.ok ? 'Score removed.' : 'Could not remove it.'), 'star'); picked = null; load(false); }, () => UI.toast(tr('Could not remove it.'), 'star'));
            } else if (row && isOwner()) { picked = picked === +row.dataset.i ? null : +row.dataset.i; paint(false); }
          });
          go();
        },
      }).then((choice) => {
        card = null;
        if (choice === 'optout') return setParticipation(true);
      });
    },
  };
  PN.Board.Mock = mock ? Mock : null;
  if (mock) PN.Board.mockPublic = (on) => { PUBLIC = on !== false; };   // screenshots: try the board as a player outside developer mode

  /* The slide: the list is drawn in its new order; the player's row starts where it used to be (or below the bottom on a first
     score) and glides up, the rows it passes drop one place, and the list scrolls along with it. */
  function slide(box, me, mv) {
    const rows = Array.from(box.querySelectorAll('.lb-row')), at = rows.indexOf(me), h = me.offsetHeight + 4;
    let from = mv.prev ? Math.min(rows.length, at + (mv.prev - mv.rank)) : rows.length + 1;
    if (from <= at) { box.scrollTop = Math.max(0, me.offsetTop - box.clientHeight / 2); me.classList.add('glow'); return; }
    const passed = rows.slice(at + 1, from + 1);
    const dist = (from - at) * h, T = Math.min(2600, 900 + (from - at) * 140), t0 = performance.now() + 450;
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    me.classList.add('moving');
    const frame = (now) => {
      const t = Math.max(0, Math.min(1, (now - t0) / T)), e = ease(t), off = dist * (1 - e);
      me.style.transform = 'translateY(' + off + 'px)';
      const v = at + off / h;          // where the player's row is now, counted in rows
      passed.forEach((r, i) => { const was = at + i; r.style.transform = 'translateY(' + (-h * Math.max(0, Math.min(1, v - was))) + 'px)'; });
      box.scrollTop = Math.max(0, me.offsetTop + off - box.clientHeight / 2 + me.offsetHeight / 2);
      if (t < 1) requestAnimationFrame(frame);
      else { me.classList.remove('moving'); me.classList.add('glow'); me.style.transform = ''; passed.forEach((r) => { r.style.transform = ''; }); if (PN.Audio) PN.Audio.play('award'); }
    };
    frame(performance.now());
  }
})(window.PN = window.PN || {});
