/* Pikku Norppa: anonymous play stats.
   Sends small events (a game ended, a visit started or ended, a game unlocked, something bought, a play that was blocked, an error) to a
   Supabase table so the owner can see which games are played, for how long, what they pay, and how the game is paced. Each device gets a random id; there is no name, email or anything personal. It can be switched off in Settings
   (state.settings.stats). Only seal-game plays are recorded in Dev Mode (unreleased games under a 'dev-' name), nothing runs on localhost, and offline events wait to send. */
(function (PN) {
  'use strict';
  const URL = 'https://kmkmtkjjlebqdmhsfewx.supabase.co';
  const KEY = 'sb_publishable_55XiQN6TSodc2KOTab49Yg_g96sKZeC';      // the publishable key is meant to be public; the table only lets it add rows
  const PID = 'pikkunorppa.pid', QUEUE = 'pikkunorppa.q', MAXQ = 150;

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private browsing: nothing is kept */ } },
  };
  const uid = () => {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* older browser */ }
    return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  };

  let getState = null, visibleSince = null, flushing = false;
  const session = uid();
  let player = store.get(PID);
  if (!player) { player = uid(); store.set(PID, player); }

  const local = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|)$/.test(location.hostname);
  const optedIn = () => {
    const st = getState && getState();
    return !local && !!st && st.settings.stats !== false;
  };
  const on = (publicPlay) => optedIn() && (publicPlay || !getState().dev);
  const publicGame = (id) => {
    const games = PN.GAMES;
    return !!(games && Object.prototype.hasOwnProperty.call(games, id) && games[id] && !games[id].dev && !(PN.Theme && PN.Theme.geezer));
  };
  const readQueue = () => { try { const q = JSON.parse(store.get(QUEUE) || '[]'); return Array.isArray(q) ? q : []; } catch (e) { return []; } };
  const writeQueue = (q) => store.set(QUEUE, JSON.stringify(q.slice(-MAXQ)));
  const int = (n) => (isFinite(n) ? Math.max(0, Math.round(n)) : null);

  const S = () => PN.Sim;
  const state = () => (getState ? getState() : null);
  const levelOf = () => { try { const st = state(); return st ? S().level(st).level : null; } catch (e) { return null; } };
  const ageDays = () => { try { const st = state(); return st && st.createdAt ? Math.floor((Date.now() - st.createdAt) / 864e5) : null; } catch (e) { return null; } };

  function entrySource() {
    const key = 'pikkunorppa.entry-host';
    let landing = null, host = '';
    try {
      const pending = sessionStorage.getItem(key);
      sessionStorage.removeItem(key);
      landing = JSON.parse(pending);
    } catch (e) { /* Ignore unavailable storage. */ }
    try {
      const ref = new window.URL(document.referrer);
      if (/^https?:$/.test(ref.protocol)) {
        if (ref.hostname !== location.hostname) host = ref.hostname;
        else if (ref.origin === location.origin &&
          [new window.URL('../', location.href).pathname, new window.URL('../index.html', location.href).pathname].includes(ref.pathname) &&
          Array.isArray(landing) && Date.now() - landing[1] >= 0 && Date.now() - landing[1] < 30000) {
          host = landing[0];
        }
      }
    } catch (e) { /* No browser referrer. */ }
    host = String(host || '').toLowerCase().replace(/\.$/, '').replace(/^www\./, '');
    // Don't send local names, IPs, ports, URLs, or custom link data.
    if (host.length > 253 || host === location.hostname ||
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/.test(host) ||
      /(?:^|\.)(?:localhost|local|lan|internal|home|test|invalid|example|onion)$/.test(host) ||
      host.endsWith('.home.arpa')) host = '';
    return 'referrer:' + (host || 'unavailable');
  }

  const source = entrySource(); // Read on load, before the player spends time in the intro.

  function add(event, extra, publicPlay) {
    if (!on(publicPlay)) return;
    const row = Object.assign({ player_id: player, session_id: session, event, lang: PN.lang === 'fi' ? 'fi' : 'en' }, extra || {});
    const q = readQueue(); q.push(row); writeQueue(q);
    flush();
  }

  function flush() {
    if (flushing || !optedIn() || typeof fetch !== 'function') return;
    const batch = readQueue();
    if (!batch.length) return;
    flushing = true;
    fetch(URL + '/rest/v1/events', {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(batch),
      keepalive: JSON.stringify(batch).length < 60000,
    }).then((res) => {
      // sent, or refused for good (a 4xx other than "slow down"): either way these rows leave the queue; network trouble keeps them
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) writeQueue(readQueue().slice(batch.length));
    }).catch(() => { /* offline: try again next time */ }).then(() => { flushing = false; });
  }

  function seen() {            // visible seconds since the last time the page came into view
    if (visibleSince == null) return;
    const secs = (Date.now() - visibleSince) / 1000;
    visibleSince = null;
    if (secs >= 1) add('session_end', { duration_sec: int(Math.min(secs, 6 * 3600)), coins: int(getState().coins), level: levelOf() });
  }

  /* Feedback typed by the player in Settings. Goes to its own table even when play stats are off (the player chose to send it).
     Resolves 'ok', 'slow' (sent too many lately), 'empty' or 'fail' (offline, or the table is not set up yet). */
  const FBK = 'pikkunorppa.fb';
  function feedback(text, kind) {
    text = String(text || '').trim().slice(0, 1000);
    if (text.length < 3) return Promise.resolve('empty');
    let times = []; try { times = JSON.parse(store.get(FBK) || '[]').filter((t) => Date.now() - t < 864e5); } catch (e) { times = []; }
    if (times.length >= 5 || (times.length && Date.now() - times[times.length - 1] < 60e3)) return Promise.resolve('slow');
    if (typeof fetch !== 'function') return Promise.resolve('fail');
    const st = state();
    const row = { player_id: player, kind: ['bug', 'idea', 'other', 'found'].includes(kind) ? kind : 'other', message: text, lang: PN.lang === 'fi' ? 'fi' : 'en', version: String(PN.UPDATED || ''), level: levelOf(), dev: !!(st && st.dev) };
    return fetch(URL + '/rest/v1/feedback', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(row) })
      .then((res) => { if (!res.ok) return 'fail'; times.push(Date.now()); store.set(FBK, JSON.stringify(times)); store.set('pikkunorppa.fbsent', '1'); return 'ok'; })
      .catch(() => 'fail');
  }

  PN.Track = {
    feedback,
    sent: () => !!store.get('pikkunorppa.fbsent'),
    /* Called once the game is up. getter returns the saved state. */
    start(getter) {
      getState = getter;
      visibleSince = document.visibilityState === 'hidden' ? null : Date.now();
      const st = getState(), sx = st.stats || {};
      let installed = 0, screen = null;
      try { installed = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone ? 1 : 0; } catch (e) { /* unknown */ }
      try { screen = (Math.round(innerWidth / 10) * 10) + 'x' + (Math.round(innerHeight / 10) * 10); } catch (e) { /* unknown */ }
      add('session_start', { coins: int(st.coins), level: levelOf(), age_days: ageDays(), n_food: int(sx.food), n_joy: int(sx.joy), n_energy: int(sx.energy), n_clean: int(sx.clean), installed, screen, info: source });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') seen();
        else if (visibleSince == null) { visibleSince = Date.now(); flush(); }
      });
      window.addEventListener('pagehide', seen);
      window.addEventListener('online', flush);
    },
    /* A game finished (or was given up): how long it was played, the score, and what it did: coins paid, happiness change, energy used,
       her taste for the game, the happy bonus and the muck penalty (percent). Those last ones are for balancing the games. */
    game(id, gaveUp, secs, score, r, fps, info, mum) {
      if (mum) return;   // Easy Mode is never recorded
      const st = state();
      if (!publicGame(id)) {
        // An unreleased game is recorded only for a developer testing it on the seal (not the DLC), under its own name ('dev-zamboni'),
        // so the owner can see what it pays; the stats page lists it apart and the weekly balancer never touches it.
        // 'full' in info marks plays made with "Keep all stats full" on (her happiness, and so the happy bonus, was at its top).
        if (!st || !st.dev || !PN.GAMES || !PN.GAMES[id] || !PN.GAMES[id].dev || (PN.Theme && PN.Theme.geezer)) return;
        if (st.settings && st.settings.statsFull) info = (info ? info + ' ' : '') + 'full';
        id = 'dev-' + id;
      }
      if (gaveUp && !(secs >= 1)) return;
      r = r || {};
      const whole = (n) => (isFinite(n) ? Math.round(n) : null);
      add(gaveUp ? 'game_quit' : 'game_end', {
        game: String(id).slice(0, 32), duration_sec: int(secs), score: int(score), coins: int(r.coins),
        joy: whole(r.joy), energy: int(r.tired), taste: whole(r.taste), bonus: int(r.happy), muck: int(r.muck),
        level: st && st.dev ? null : levelOf(), fps: int(fps), info: info ? String(info).slice(0, 32) : null, mum: mum ? 1 : 0,
      }, true);
    },
    /* A game was bought. */
    unlock(id, cost) { if (publicGame(id)) add('unlock', { game: String(id).slice(0, 32), coins: int(cost), level: levelOf(), age_days: ageDays() }); },
    /* Something was bought in the shop: what, what kind (wear, decor, food...) and the price. */
    buy(id, kind, cost) { add('purchase', { info: String(id).slice(0, 32), game: String(kind || '').slice(0, 32), coins: int(cost), level: levelOf(), age_days: ageDays() }); },
    /* She could not play (asleep, poorly, sulking, too tired). */
    blocked(id, why) { if (publicGame(id)) add('blocked', { game: String(id).slice(0, 32), info: String(why || '').slice(0, 32), level: levelOf() }); },
    /* A script error, at most a few a visit. */
    error(msg) { if (errors++ < 5) add('error', { info: String(msg || '').slice(0, 64) }); },
  };
  let errors = 0;
  const where = (f) => String(f || '').split('/').pop().split('?')[0];
  window.addEventListener('error', (e) => PN.Track.error((e.message || 'error') + ' ' + where(e.filename) + ':' + (e.lineno || 0)));
  window.addEventListener('unhandledrejection', (e) => PN.Track.error('promise ' + String((e.reason && e.reason.message) || e.reason || '')));
})(window.PN = window.PN || {});
