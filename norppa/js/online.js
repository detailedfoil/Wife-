/* Pikku Norppa: playing with a friend online (the Online trial in Settings, a first prototype).
   One player makes a room and reads out its four-letter code; the other types it in. Both seals then stand on each other's shore,
   and either player can ask the other to race at a game. Both play the same game on their own screen, with the same random seed so the
   same things fall in the same order, and each sends its score a few times a second so the other sees it live in a corner.

   No server of our own: messages go through Supabase Realtime broadcast (the same project as the play stats), over a plain websocket
   speaking the Phoenix channel protocol, so no library is needed. On localhost two tabs talk through a BroadcastChannel instead,
   so the whole flow can be tried on one computer without the network.

   Message kinds (all carry `from`, the sender's random id for this visit):
     hello {p}           I am here; p is my seal (name, stage, look, what she wears). Answered once with a hello back.
     ping                still here (every 4 s). Nothing heard for 15 s means the friend has gone.
     bye                 I left the room.
     full                this room already has two seals (sent to a third).
     invite {game,seed,k} will you race me? k names this invite.
     answer {k,yes,why}  the reply to an invite.
     go {k}              the inviter has started; start now.
     score {k,s,t}       my score s and seconds left t during race k.
     end {k,s,quit}      my final score (quit: I gave up).
   A new game for racing needs: a seeded random in its spawns (Games.rnd), a fixed length, and a score. List it in RACE_GAMES. */
(function (PN) {
  'use strict';
  const tr = PN.L, $ = (id) => document.getElementById(id);
  const URL = 'wss://kmkmtkjjlebqdmhsfewx.supabase.co/realtime/v1/websocket';
  const KEY = 'sb_publishable_55XiQN6TSodc2KOTab49Yg_g96sKZeC';
  /* Room codes are Finnish four-letter words, plain a to z (no ä, ö or å, so anyone can type them). */
  const WORDS = ('aika aita auto hame hiha hiki ilta jalo jano joki juna kala kana kapu kari kasa katu kota koti kuha kuka kuva laji lama lapa loma luku lumi lupa maja mato mela meri muna noki oksa onni '
    + 'paja pata peli pesa pipo poro puku pulu puro raha rata reki ruis saha sana sata savi soma sopu sora susi taka talo tuli tupa uuni vene vesi yksi').split(' ').filter((w) => /^[a-z]{4}$/.test(w)).map((w) => w.toUpperCase());
  /* The games that can be raced: they end with a score where more is better, and what makes each one hard (where things fall, the wind, the tune) comes from the shared seed.
     Live picture in the corner (drawn from a few small numbers, not video): all of them except Seat Shuffle, which shows both players on one shared bus instead.
     Not raced (by choice): Puffer Sweeper, Blackjack and Coffee Memory. Seat Shuffle is raced on one shared bus, with a seat conflict rule (see arcade.js). */
  const RACE_IDS = ['catch', 'ball', 'swim', 'stack', 'toss', 'curl', 'sled', 'piano', 'shuffle', 'type'];
  const gameTitle = (id) => (PN.GAMES[id] ? tr(PN.GAMES[id].title) : id);
  const iOwn = (id) => { try { return PN.Sim.gameOwned(PN.Game.state, id); } catch (e) { return false; } };
  const RACE_GAMES = {}; RACE_IDS.forEach((id) => { RACE_GAMES[id] = id; });
  /* Co-op games (developer mode, 5 Dec 2026): both players build one thing together instead of playing against each other. Started by the
     host like any game, with the 'coop' mode (no stakes, no winner). The game itself talks through PN.Games.net (Ice Cream Stack Co-op sends
     each drop as 'cs'). A regular guest can join any supported online co-op game invited by a Dev Mode host. */
  const COOP_GAMES = { stackco: 1, canoe: 1, fishnet: 1 };
  const devOk = (id) => !(PN.GAMES[id] && PN.GAMES[id].dev) || !!(PN.Game.state && PN.Game.state.dev);
  const coopGuestOk = (id) => COOP_GAMES[id] === 1 && !amHost() && !!(friend && friend.p && friend.p.dev === true);
  const local = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/.test(location.hostname) || /[?&]mp=local\b/.test(location.search);

  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const me = uid();                                   // this visit
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private browsing: nothing is kept */ } },
  };
  let oid = store.get('pikkunorppa.oid');             // this seal, for good: so a friend met twice is the same friend
  if (!oid) { oid = uid(); store.set('pikkunorppa.oid', oid); }

  /* Seals met online are kept on this device (name, look, what she wears), newest first, so they are not lost when the room closes. */
  const FRIENDS = 'pikkunorppa.friends', MAXF = 12;
  function savedFriends() { try { const l = JSON.parse(store.get(FRIENDS) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function saveFriend(p) {
    if (!p || !p.oid || p.oid === oid) return;
    const list = savedFriends().filter((f) => f.oid !== p.oid);
    list.unshift({ oid: p.oid, name: p.name, stage: p.stage, appearance: p.appearance, wearing: p.wearing, met: Date.now() });
    store.set(FRIENDS, JSON.stringify(list.slice(0, MAXF)));
  }


  /* ---------- the wire ---------- */
  /* Both transports: open(room, onMsg, onState) -> { send(obj), close() }. onState('ok' | 'fail' | 'lost'). */
  function openLocal(room, onMsg, onState) {
    if (typeof BroadcastChannel !== 'function') { setTimeout(() => onState('fail'), 0); return { send() {}, close() {} }; }
    const bc = new BroadcastChannel('pikkunorppa.room.' + room);
    bc.onmessage = (e) => onMsg(e.data);
    setTimeout(() => onState('ok'), 50);
    return { send(o) { bc.postMessage(o); }, close() { bc.close(); } };
  }

  function openRealtime(room, onMsg, onState) {
    const topic = 'realtime:pikkunorppa-' + room;
    let ws, ref = 0, joinRef = null, beat = null, joined = false, closed = false;
    const next = () => String(++ref);
    const put = (o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
    try { ws = new WebSocket(URL + '?apikey=' + encodeURIComponent(KEY) + '&vsn=1.0.0'); } catch (e) { setTimeout(() => onState('fail'), 0); return { send() {}, close() {} }; }
    const giveUp = setTimeout(() => { if (!joined && !closed) { closed = true; try { ws.close(); } catch (e) { /* already shut */ } onState('fail'); } }, 10000);
    ws.onopen = () => {
      joinRef = next();
      put({ topic, event: 'phx_join', ref: joinRef, join_ref: joinRef,
        payload: { config: { broadcast: { self: false, ack: false }, presence: { key: '', enabled: false }, postgres_changes: [], private: false } } });
      beat = setInterval(() => put({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: next() }), 25000);
    };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.topic !== topic) return;
      if (m.event === 'phx_reply' && m.ref === joinRef) {
        clearTimeout(giveUp);
        if (m.payload && m.payload.status === 'ok') { joined = true; onState('ok'); } else { closed = true; try { ws.close(); } catch (err) { /* already shut */ } onState('fail'); }
      } else if (m.event === 'broadcast' && m.payload && m.payload.event === 'pn') onMsg(m.payload.payload);
      else if (m.event === 'phx_error' || m.event === 'phx_close') { if (!closed) { closed = true; onState(joined ? 'lost' : 'fail'); } }
    };
    ws.onclose = () => { clearInterval(beat); clearTimeout(giveUp); if (!closed) { closed = true; onState(joined ? 'lost' : 'fail'); } };
    ws.onerror = () => { /* onclose follows */ };
    return {
      send(o) { if (joined) put({ topic, event: 'broadcast', ref: next(), join_ref: joinRef, payload: { type: 'broadcast', event: 'pn', payload: o } }); },
      close() {
        if (closed) return; closed = true;
        clearInterval(beat); clearTimeout(giveUp);
        try { put({ topic, event: 'phx_leave', payload: {}, ref: next(), join_ref: joinRef }); ws.close(); } catch (e) { /* already shut */ }
      },
    };
  }

  /* ---------- the room ---------- */
  let wire = null, room = null, friend = null, heardAt = 0, pinger = null, chip = null;
  let race = null;        // { k, game, seed, me: {s, t, done, quit}, them: {s, t, done, quit}, state: 'asked'|'wait'|'on'|'over' }
  let askedK = null;      // an invite I sent and am waiting on
  let host = false;
  let rtt = null;         // a message's time there and back, in ms (from the pings), so both phones can count 3, 2, 1 together       // true for the seal that made the room: the host starts the races, with the games the host has unlocked

  /* Who is the host. Normally the one who made the room. If both or neither say so (an old save, two people joining the same word),
     the seal with the smaller id is host, so both sides always agree. */
  const amHost = () => {
    if (!friend || !friend.p) return host;
    const theirs = !!friend.p.host;
    return host !== theirs ? host : String(oid) < String(friend.p.oid);
  };
  /* A game the host has can be played by the guest in this room, even if the guest has not unlocked it (nothing is unlocked for good).
     Games still in developer mode are not lent: the guest needs them too. */
  const lendable = (id) => !!RACE_GAMES[id] && (iOwn(id) || !(PN.GAMES[id] && PN.GAMES[id].dev));
  /* Ways to play against a friend, picked by the host before a game: 'fun' (friendly competition, nothing at stake), 'all' (winner takes
     it all: the winner also gets the coins the loser earned in that game, the loser gets none) and 'stake' (each picks an amount of coins,
     both see the other's, the smaller one counts: the winner gains it, the loser loses it, a draw gives it back). All skill, no coins
     are bought. Worked out on each phone with no referee yet. */
  const myCoins = () => Math.max(0, Math.floor((PN.Game.state && PN.Game.state.coins) || 0));
  const roomGames = () => {
    if (amHost()) return RACE_IDS.filter(iOwn);
    const theirs = friend && friend.p.games ? friend.p.games : ['catch'];
    return RACE_IDS.filter((id) => theirs.indexOf(id) >= 0 && lendable(id));
  };

  const profile = () => {
    const st = PN.Game.state;
    return { oid, name: String(st.name || '').slice(0, 24), stage: st.stage, appearance: st.appearance, wearing: st.wearing, games: RACE_IDS.filter(iOwn), host, dev: !!st.dev, shoreRules: 1 };
  };
  const send = (kind, extra) => { if (wire) wire.send(Object.assign({ kind, from: me }, extra || {})); };
  const fname = () => UI().esc(friend ? friend.p.name || tr('Your friend') : tr('Your friend'));
  const UI = () => PN.UI;

  /* A friend's seal name is typed by them and shown to us, so it is cleaned on arrival: markup characters and control characters go,
     it is cut to 24, and a name holding an obvious swear word (English or Finnish, with look-alike digits and spaces ignored) shows as
     "Your friend" instead. Rough on purpose: the room has no chat, and leaving it is always one tap away. */
  const BAD = ['fuck', 'shit', 'cunt', 'bitch', 'nigg', 'faggot', 'rapist', 'nazi', 'hitler', 'porn', 'whore', 'slut', 'pussy', 'dick', 'cock', 'penis', 'vagina', 'vittu', 'perkele', 'paska', 'saatana', 'huora', 'mulkku', 'kyrpa', 'runkk', 'neekeri', 'narttu', 'pillu', 'kusipaa', 'jaatti'];
  const cleanName = (n) => {
    n = String(n == null ? '' : n).replace(/[\u0000-\u001f\u007f<>&"`]/g, '').trim().slice(0, 24);
    const flat = n.toLowerCase().replace(/[äå]/g, 'a').replace(/ö/g, 'o').replace(/0/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[4@]/g, 'a').replace(/[5$]/g, 's').replace(/[^a-z]/g, '');
    return BAD.some((w) => flat.indexOf(w) >= 0) ? '' : n;
  };
  function onMsg(m) {
    if (!m || m.from === me || !wire) return;
    if (friend && m.from !== friend.id) {
      // the same seal back from a minimised app or a reload has a new visit id: it is the friend, not a third player
      if (m.kind === 'hello' && m.p && m.p.oid && friend.p && friend.p.oid === m.p.oid) friend.id = m.from;
      else { if (m.kind === 'hello') send('full', { to: m.from }); return; }
    }
    if (m.kind === 'full') { if (m.to === me && !friend) { PN.Audio.play('nope'); UI().toast(tr('That room already has two seals.'), 'seal', 'bad', 4200); leave(true); } return; }
    if (m.kind === 'hello' && m.p) {
      m.p = Object.assign({}, m.p, { name: cleanName(m.p.name) });
      const first = !friend;
      friend = { id: m.from, p: m.p };
      heardAt = Date.now();
      if (first) saveFriend(m.p);
      if (!m.ack) send('hello', { p: profile(), ack: true });      // answer a hello once (an answer is not answered, so there is no echo)
      if (first) {
        PN.Audio.play('chirp');
        UI().toast(tr('<b>{0}</b> joined your room!', fname()) + (amHost() ? ' ' + tr('Tap a game to play against your friend.') : ''), 'seal', '', 5200);
        if (PN.Game.friendCome) PN.Game.friendCome(friend.p);
      }
      paint();
      return;
    }
    if (!friend) return;
    heardAt = Date.now();
    if (m.kind === 'ping') { if (m.t) send('pong', { t: m.t }); return; }
    if (m.kind === 'pong') { const d = Date.now() - m.t; if (d >= 0 && d < 5000) rtt = rtt == null ? d : rtt * 0.7 + d * 0.3; return; }   // how long a message takes there and back
    if (m.kind === 'bye') { friendGone(tr('<b>{0}</b> left the room.', fname())); return; }
    if (m.kind === 'invite') return gotInvite(m);
    if (m.kind === 'answer') return gotAnswer(m);
    if (m.kind === 'go') {
      if (race && race.k === m.k && race.state === 'wait') startRace(0);
      else if (race && race.k === m.k && race.state === 'stakes') {                         // the host settled the stakes
        const rc = race;
        if (m.h != null && m.g != null) rc.bet = { me: Math.max(1, m.g | 0), them: Math.max(1, m.h | 0) };
        closeStake();
        setTimeout(() => { if (race === rc) startRace(0); }, stakeWait());
      }
      return;
    }
    if (m.kind === 'stake') {
      if (!race || race.k !== m.k || race.state !== 'stakes') return;
      const v = Math.max(1, Math.min(1e9, m.v | 0));
      if (!race.stk) { race.pendingStake = { v, lock: !!m.lock }; return; }   // my screen is not up yet
      race.stk.them = v; race.stk.themLock = !!m.lock;
      stakePaint(); stakeMaybeGo();
      return;
    }
    if (m.kind === 'stakeoff') {
      if (race && race.k === m.k && race.state === 'stakes') { closeStake(); race = null; UI().toast(tr('<b>{0}</b> called off the game.', fname()), 'globe', 'bad', 3600); }
      return;
    }
    if (m.kind === 'earned') { if (race && race.k === m.k) { race.them.earned = m.c | 0; if (race.waiter) race.waiter(); } return; }
    if (m.kind === 'frame') {                        // a small picture of the other player's screen
      if (race && race.k === m.k && typeof m.f === 'string' && m.f.length < 60000) {
        const th = race.them, img = th.frameImg || (th.frameImg = new Image());
        img.onload = () => { th.frameOk = true; th.frameAt = performance.now(); th.fw = m.w || img.naturalWidth; th.fh = m.h || img.naturalHeight; };
        img.src = 'data:image/jpeg;base64,' + m.f;
      }
      return;
    }
    if (m.kind === 'seat' || m.kind === 'cs' || m.kind === 'cn' || m.kind === 'fn') { if (race && race.k === m.k && PN.Games.netIn) PN.Games.netIn(m); return; }   // Seat Shuffle: where the other player sat; Stack Co-op: their drop   // Seat Shuffle: where the other player sat
    if (m.kind === 'score' || m.kind === 'end') {
      if (!race || race.k !== m.k) return;
      race.them.s = m.s | 0; race.them.t = m.t;
      if (m.n) { race.them.snap = m.n; race.them.snapAt = performance.now(); }
      if (m.kind === 'end') { race.them.done = true; race.them.quit = !!m.quit; if (race.mode === 'coop' && race.state === 'on' && m.quit && PN.Games.netIn) PN.Games.netIn({ kind: 'cogone' }); }
      paintRace();
      if (race.waiter) race.waiter();
    }
  }

  /* The connection can drop when the phone is put away, so the room stays open and the game reconnects by itself, for a few minutes. */
  const LOSS_LIMIT = 5 * 60 * 1000, FRIEND_QUIET = 25000;
  let wireGen = 0, everUp = false, lostAt = 0, retryN = 0, retryT = null;
  const ROOM_KEY = 'pikkunorppa.room';
  const remember = (code) => { if (code) store.set(ROOM_KEY, JSON.stringify({ code, at: Date.now(), host })); else store.set(ROOM_KEY, ''); };

  function connect() {
    if (!room) return;
    clearTimeout(retryT);
    if (wire) { try { wire.close(); } catch (e) { /* already shut */ } wire = null; }
    const gen = ++wireGen;
    wire = (local ? openLocal : openRealtime)(room, (m) => { if (gen === wireGen) onMsg(m); }, (st) => { if (gen === wireGen) onWire(st); });
  }
  function retryLater() {
    if (!room) return;
    wire = null;
    if (!lostAt) lostAt = Date.now();
    if (Date.now() - lostAt > LOSS_LIMIT) { PN.Audio.play('nope'); UI().toast(tr('The connection dropped, so you left the room.'), 'seal', 'bad', 4200); leave(true); return; }
    clearTimeout(retryT);
    retryT = setTimeout(connect, Math.min(8000, 1000 * Math.pow(2, retryN++)));
  }
  function onWire(state) {
    if (state === 'ok') {
      everUp = true; lostAt = 0; retryN = 0;
      if (friend) heardAt = Date.now();
      paint();
      send('hello', { p: profile() });
      if (!pinger) pinger = setInterval(() => {
        send('ping', { t: Date.now() });
        if (friend && Date.now() - heardAt > FRIEND_QUIET) friendGone(tr('Lost touch with <b>{0}</b>.', fname()));
      }, 4000);
    } else if (state === 'fail' && !everUp) {
      PN.Audio.play('nope'); UI().toast(tr('Could not reach the room. Are you online?'), 'seal', 'bad', 4200); leave(true);
    } else retryLater();           // 'lost', or a failed try while reconnecting
  }
  /* Back from another app: reconnect at once if the line went, and say hello again so a friend who has gone quiet is found. */
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !room) return;
    if (friend) heardAt = Date.now();             // a pause while both were away is not a lost friend
    if (!wire) { retryN = 0; connect(); } else send('hello', { p: profile() });
  });

  function friendGone(msg) {
    if (!friend) return;
    friend = null;
    if (race && race.state === 'stakes') { closeStake(); race = null; }
    if (race) { race.them.gone = true; if (race.waiter) race.waiter(); if (race.mode === 'coop' && race.state === 'on' && PN.Games.netIn) PN.Games.netIn({ kind: 'cogone' }); }
    if (PN.Game.friendGo) PN.Game.friendGo();
    UI().toast(msg, 'seal', '', 4200);
    paint();
  }

  function join(code, asHost) {
    leave(true);
    host = !!asHost;
    room = code; everUp = false; lostAt = 0; retryN = 0;
    remember(code);
    connect();
    paint();
  }
  function leave(quiet) {
    if (wire) { send('bye'); wire.close(); }
    wireGen++; clearTimeout(retryT); stopPip(); PN.Games.net = null;
    wire = null; room = null; host = false; remember('');
    clearInterval(pinger); pinger = null;
    if (friend && PN.Game.friendGo) PN.Game.friendGo();
    friend = null; askedK = null;
    if (race && race.state === 'stakes') { closeStake(); race = null; }
    if (race && race.waiter) { race.them.gone = true; race.waiter(); }
    if (!quiet) PN.Audio.play('tap');
    paint();
  }
  // No goodbye when the page goes away: putting the app down is not leaving. A friend who really has gone is dropped after a quiet spell.

  /* ---------- the chip on the shore ---------- */
  function paint() {
    if (!chip) {
      chip = document.createElement('button');
      chip.className = 'online-chip pebble'; chip.id = 'onlineChip'; chip.hidden = true;
      chip.addEventListener('click', () => { PN.Audio.play('tap'); Online.open(); });
      const row = document.querySelector('#hud .under'); if (!row) return;
      row.appendChild(chip);                       // in the row under the meters, so it never sits on top of anything
    }
    chip.hidden = !room;
    if (!room) return;
    chip.innerHTML = UI().ic('seal') + '<span>' + tr('Room {0}', room) + '</span><span class="oc-who">' + (friend ? fname() : tr('waiting...')) + '</span>';
    chip.classList.toggle('on', !!friend);
  }

  /* ---------- racing ---------- */
  const canRace = () => PN.Game.raceReady && PN.Game.raceReady();

  const hasRevisedRules = (id) => id === 'swim' || id === 'ball' || id === 'catch';

  async function invite(game, mode) {
    if (!friend || race) return;
    if (hasRevisedRules(game) && friend.p.shoreRules !== 1) {
      UI().toast(tr('Refresh the game on both devices before starting this race.'), 'globe', 'bad', 4200);
      return;
    }
    if (mode === 'coop' && (COOP_GAMES[game] !== 1 || !amHost() || !iOwn(game))) return;
    const why = canRace();
    if (why !== true) return;
    const k = uid(), seed = (Math.random() * 4294967296) >>> 0;
    askedK = k;
    race = { k, game, seed, lang: PN.isFi() ? 'fi' : 'en', me: { s: 0 }, them: { s: 0 }, state: 'asked', mine: true, mode: mode || 'fun', bet: null };
    // co-op: how far behind the friend's phone each phone shows the other's turn, the same number on both (about a round trip and a bit, in seconds)
    if (race.mode === 'coop') race.lag = Math.min(1.2, Math.max(0.3, 0.15 + 1.2 * (rtt == null ? 300 : rtt) / 1000));
    if (race.mode === 'coop' && PN.GAMES[game].dev) send('hello', { p: profile(), ack: true }); // refresh Dev Mode if it changed in this room
    send('invite', { game, seed, k, lang: race.lang, mode: race.mode, lag: race.lag });
    UI().toast(mode === 'coop' ? tr('Asked <b>{0}</b> to play {1} with you...', fname(), gameTitle(game)) : tr('Asked <b>{0}</b> to play against you at {1}...', fname(), gameTitle(game)), 'globe', '', 4000);
    setTimeout(() => { if (race && race.k === k && race.state === 'asked') { race = null; askedK = null; UI().toast(tr('<b>{0}</b> did not answer.', fname()), 'globe', 'bad', 3600); } }, 30000);
  }

  async function gotInvite(m) {
    if (hasRevisedRules(m.game) && friend?.p.shoreRules !== 1) {
      send('answer', { k: m.k, yes: false, why: 'cannot' });
      UI().toast(tr('Refresh the game on both devices before starting this race.'), 'globe', 'bad', 4200);
      return;
    }
    const coop = COOP_GAMES[m.game] === 1 && m.mode === 'coop';
    if (!RACE_GAMES[m.game] && !coop) { send('answer', { k: m.k, yes: false, why: 'game' }); return; }
    if (amHost()) { send('answer', { k: m.k, yes: false, why: 'host' }); return; }   // only the host starts races
    if (!devOk(m.game) && !(coop && coopGuestOk(m.game))) { send('answer', { k: m.k, yes: false, why: 'cannot' }); return; }
    if (!coop && !lendable(m.game)) { send('answer', { k: m.k, yes: false, why: 'own' }); return; }
    if (race || PN.Games.active || UI().modalOpen) { send('answer', { k: m.k, yes: false, why: 'busy' }); return; }
    const title = gameTitle(m.game), mode = coop ? 'coop' : m.mode === 'all' || m.mode === 'stake' ? m.mode : 'fun';
    if (mode === 'stake' && !myCoins()) { send('answer', { k: m.k, yes: false, why: 'coins' }); return; }
    PN.Audio.play('chirp');
    const card = mode === 'coop'
      ? { title: tr('Play together!'), html: '<p>' + tr('<b>{0}</b> wants to play {1} with you.', fname(), title) + '</p><p class="note">' + tr(m.game === 'canoe' ? 'You each hold one paddle of the same canoe. One shared score, no winner.' : m.game === 'fishnet' ? 'Each seal holds one end of the same net. Call the gap number and go through together.' : 'You take turns and build it together. One shared score, no winner.') + '</p>' }
      : mode === 'all'
      ? { title: tr('Winner takes it all'), html: '<p>' + tr('<b>{0}</b> wants to play {1} against you.', fname(), title) + '</p><p>' + tr('Winner takes it all: the winner gets the coins they earn plus the coins the loser would have earned. The loser gets none from this game.') + '</p>' }
      : mode === 'stake'
        ? { title: tr('A game with stakes'), html: '<p>' + tr('<b>{0}</b> wants to play {1} against you.', fname(), title) + '</p><p>' + tr('You each pick an amount of coins to put in and see each other\'s. The smaller one counts: the winner gains it, the loser loses it, and a draw gives it back.') + '</p>' }
        : { title: tr('A game invite!'), html: '<p>' + tr('<b>{0}</b> wants to play {1} against you.', fname(), title) + '</p><p class="note">' + tr('Friendly competition: no coins at stake.') + '</p>' };
    const v = await UI().modal({ title: card.title, html: card.html, actions: [{ label: tr('Join'), value: 1 }, { label: tr('Not now'), value: 0 }] });
    if (!friend) return;
    if (!v) { send('answer', { k: m.k, yes: false, why: 'no' }); return; }
    const why = canRace();
    if (why !== true) { send('answer', { k: m.k, yes: false, why: 'cannot' }); return; }
    race = { k: m.k, game: m.game, seed: m.seed >>> 0, lang: m.lang === 'fi' ? 'fi' : 'en', me: { s: 0 }, them: { s: 0 }, state: mode === 'stake' ? 'stakes' : 'wait', mode, bet: null,
      lag: Math.min(1.2, Math.max(0.3, +m.lag || 0.5)) };
    send('answer', { k: m.k, yes: true });
    const k = m.k;
    if (mode === 'stake') { stakeScreen(); return; }
    setTimeout(() => { if (race && race.k === k && race.state === 'wait') { race = null; UI().toast(tr('The game was called off.'), 'globe', 'bad', 3600); } }, 8000);
  }

  /* ---------- the stake screen: both players see both stakes, and the smaller one is circled ---------- */
  const stakeWait = () => (UI().modalDelay || 300) + 120;      // both phones wait this long after the last lock-in, so the countdown still lines up
  function stakeScreen() {
    const rc = race, have = myCoins(), step = have > 1000 ? 50 : have > 200 ? 10 : have > 50 ? 5 : 1, lo = Math.min(step, have), max = Math.max(lo, Math.floor(have / step) * step), d = Math.max(lo, Math.min(max, step * 2));
    const stk = rc.stk = { me: d, them: null, meLock: false, themLock: false, card: null, done: false, at: performance.now() };
    if (rc.pendingStake) { stk.them = rc.pendingStake.v; stk.themLock = !!rc.pendingStake.lock; rc.pendingStake = null; }
    const html = '<p class="note">' + tr('Pick your stake. The smaller of the two counts: the winner gains it, the loser loses it, a draw gives it back.') + '</p>'
      + '<div class="stake-grid"><div class="stake-box" id="stkMe"><span>' + tr('You') + '</span><b id="stkMeN">' + d + '</b><i>' + tr('Counts') + '</i></div>'
      + '<div class="stake-box" id="stkThem"><span>' + UI().esc(friend ? friend.p.name || tr('Your friend') : tr('Your friend')) + '</span><b id="stkThemN">...</b><i>' + tr('Counts') + '</i></div></div>'
      + '<div class="bet-pick"><button class="btn ghost stk-step" id="stkDown" type="button" aria-label="-">−</button><input type="range" id="betIn" min="' + lo + '" max="' + max + '" step="' + step + '" value="' + d + '" aria-label="' + tr('Your stake') + '"><button class="btn ghost stk-step" id="stkUp" type="button" aria-label="+">+</button></div>'
      + '<p class="note" id="stkNote"></p><button class="btn" id="stkLock" type="button"></button>';
    UI().modal({ title: tr('Your stake'), html, actions: [{ label: tr('Cancel'), value: 0, cls: 'ghost' }],
      onOpen(card) {
        stk.card = card; stk.at = performance.now();
        const inp = card.querySelector('#betIn'), lock = card.querySelector('#stkLock');
        const set = (v) => { if (stk.meLock) return; stk.me = Math.max(lo, Math.min(max, v)); inp.value = stk.me; send('stake', { k: rc.k, v: stk.me, lock: false }); stakePaint(); };
        inp.addEventListener('input', () => set(parseInt(inp.value, 10) || lo));
        card.querySelector('#stkDown').addEventListener('click', () => set(stk.me - step));
        card.querySelector('#stkUp').addEventListener('click', () => set(stk.me + step));
        lock.addEventListener('click', () => { if (stk.meLock) return; stk.meLock = true; PN.Audio.play('tap'); send('stake', { k: rc.k, v: stk.me, lock: true }); stakePaint(); stakeMaybeGo(); });
        send('stake', { k: rc.k, v: stk.me, lock: false });
        stakePaint();
        setTimeout(() => { if (race === rc && rc.state === 'stakes') { closeStake(); race = null; UI().toast(tr('The game was called off.'), 'globe', 'bad', 3600); } }, 3 * 60 * 1000);
      } }).then(() => { if (race === rc && !stk.done) { send('stakeoff', { k: rc.k }); race = null; UI().toast(tr('You called off the game.'), 'globe', '', 3000); } });
  }
  function stakePaint() {
    const rc = race; if (!rc || !rc.stk || !rc.stk.card) return;
    const c = rc.stk.card, s2 = rc.stk, q = (id) => c.querySelector(id), both = s2.them != null, small = both ? Math.min(s2.me, s2.them) : 0;
    q('#stkMeN').textContent = s2.me; q('#stkThemN').textContent = both ? s2.them : '...';
    q('#stkMe').classList.toggle('counts', both && s2.me === small); q('#stkThem').classList.toggle('counts', both && s2.them === small);
    q('#stkMe').classList.toggle('locked', s2.meLock); q('#stkThem').classList.toggle('locked', s2.themLock);
    q('#stkNote').innerHTML = !both ? tr('Waiting for <b>{0}</b> to pick...', fname()) : tr('This counts: <b>{0}</b> coins.', small);
    const lock = q('#stkLock'); lock.disabled = s2.meLock; lock.textContent = s2.meLock ? tr('Locked in. Waiting for {0}...', friend ? UI().esc(friend.p.name || '') : '') : tr('Lock in {0}', s2.me);
    q('#betIn').disabled = s2.meLock; q('#stkDown').disabled = s2.meLock; q('#stkUp').disabled = s2.meLock;
  }
  function closeStake() {
    const rc = race; if (!rc || !rc.stk || !rc.stk.card) return;
    rc.stk.done = true;
    const b = rc.stk.card.querySelector('.actions .btn');
    setTimeout(() => { if (b) b.click(); }, Math.max(0, (UI().modalDelay || 300) + 60 - (performance.now() - rc.stk.at)));
  }
  /* Both locked in: the host settles it, and both phones start together. */
  function stakeMaybeGo() {
    const rc = race; if (!rc || !rc.stk || rc.state !== 'stakes' || !amHost()) return;
    const s2 = rc.stk;
    if (!(s2.meLock && s2.themLock && s2.them != null) || s2.going) return;
    s2.going = true;
    rc.bet = { me: s2.me, them: s2.them };
    send('go', { k: rc.k, h: s2.me, g: s2.them });
    closeStake();
    setTimeout(() => { if (race === rc) startRace(Math.min(800, (rtt == null ? 300 : rtt) / 2)); }, stakeWait());
  }

  function gotAnswer(m) {
    if (!race || race.k !== m.k || race.state !== 'asked') return;
    askedK = null;
    if (!m.yes) {
      race = null;
      const msg = m.why === 'busy' ? tr('<b>{0}</b> is busy right now.', fname()) : m.why === 'cannot' ? tr('<b>{0}</b> cannot play right now.', fname()) : m.why === 'own' ? tr('<b>{0}</b> has not unlocked that game yet.', fname()) : m.why === 'host' ? tr('Only the host can start a game.') : m.why === 'coins' ? tr('<b>{0}</b> has no coins to put in.', fname()) : tr('<b>{0}</b> said not now.', fname());
      UI().toast(msg, 'globe', 'bad', 3600);
      return;
    }
    if (race.mode === 'stake') { race.state = 'stakes'; stakeScreen(); return; }
    if (canRace() !== true || PN.Games.active || UI().modalOpen) { race = null; return; }   // something came up here: the friend's 8 seconds run out and they are told
    send('go', { k: race.k });
    startRace(Math.min(800, (rtt == null ? 300 : rtt) / 2));   // the friend starts when the go arrives, about half a round trip from now
  }

  let sender = null;
  function startRace(lag) {
    race.state = 'on';
    if (friend) race.name = friend.p.name;     // kept with the race, in case they leave before it is over
    const coop = race.mode === 'coop';
    const lent = !iOwn(race.game) && (coop ? !amHost() && PN.GAMES[race.game] && !PN.GAMES[race.game].dev : lendable(race.game));
    const ok = PN.Game.raceStart(race.game, { seed: race.seed, lang: race.lang, name: friend ? friend.p.name : '', lent,
      coop, coopGuest: coop && coopGuestOk(race.game), me: amHost() ? 0 : 1, friend: coop && friend ? friend.p : null, lag: race.lag });
    if (!ok) { send('end', { k: race.k, s: 0, quit: true }); race = null; return; }
    PN.Games.hold(true);
    countIn(race.k, lag || 0);
    PN.Games.net = { send: (kind, data) => send(kind, Object.assign({ k: race && race.k }, data)), tie: () => !!(friend && friend.p && String(oid) < String(friend.p.oid)), rtt: () => rtt };
    if (!coop) paintRace();
    let lastS = -1, lastAt = 0, lastSnapAt = 0;
    clearInterval(sender);
    sender = setInterval(() => {
      if (!race || race.state !== 'on') { clearInterval(sender); return; }
      const live = PN.Games.live && PN.Games.live();
      if (!live) return;
      race.me.s = live.score;
      const now = Date.now();
      // with a live picture: 5 a second, small numbers only. Without: when the score changes, and once a second
      const withSnap = live.snap && now - lastSnapAt > 450;       // the drawn backup, twice a second; the real picture is sent separately
      if (withSnap || live.score !== lastS || now - lastAt > 1000) { lastS = live.score; lastAt = now; if (withSnap) lastSnapAt = now; send('score', { k: race.k, s: live.score, t: live.time == null ? null : Math.ceil(live.time), n: withSnap ? live.snap : undefined }); }
      if (!coop) paintRace();
    }, 200);
    if (coop) return;                     // a co-op game: both see the same game, so no corner picture or score pill
    startPip();
    startFrames();
  }

  /* Both games are loaded and frozen; a big 3, 2, 1 counts in on both phones at the same moment, then both start. */
  let countEl = null;
  function countIn(k, lag) {
    if (!countEl) { countEl = document.createElement('div'); countEl.className = 'race-count'; countEl.innerHTML = '<span class="rc-top"></span><b></b>'; document.body.appendChild(countEl); }
    const top = countEl.querySelector('.rc-top'), big = countEl.querySelector('b');
    const alive = () => race && race.k === k && race.state === 'on' && PN.Games.active;
    top.textContent = tr('Get ready!'); big.textContent = ''; countEl.hidden = false;
    const show = (txt, snd) => { big.textContent = txt; big.classList.remove('pop'); void big.offsetWidth; big.classList.add('pop'); PN.Audio.play(snd); };
    const at = (ms, fn) => setTimeout(() => { if (alive()) fn(); else countEl.hidden = true; }, lag + ms);
    at(0, () => show('3', 'tick'));
    at(1000, () => show('2', 'tick'));
    at(2000, () => show('1', 'tick'));
    at(3000, () => { show(tr('Go!'), 'go'); top.textContent = ''; PN.Games.hold(false); });
    setTimeout(() => { countEl.hidden = true; }, lag + 3600);
  }

  /* ---------- sending a small picture of my own screen ---------- */
  let frameTimer = null, frameCv = null, lastFrameAt = 0, frameFails = 0;
  const FRAME_EVERY = 83;                         // about 12 a second (change this one number to try more or fewer)
  function sendFrame(source) {
    if (!race || race.state !== 'on' || !friend || frameFails > 4) return;
    const now = performance.now();
    if (now - lastFrameAt < FRAME_EVERY) return;
    lastFrameAt = now;
    try {
      const ext = PN.Games.ext && PN.Games.ext[race.game], cr = ext && ext.crop ? ext.crop() : null;   // a game can ask for just part of its screen
      const sx = cr ? cr.x * source.width : 0, sy = cr ? cr.y * source.height : 0, sw = cr ? cr.w * source.width : source.width, sh = cr ? cr.h * source.height : source.height;
      const wide = source.width > source.height, w = cr ? 176 : wide ? 168 : 112, h = Math.max(24, Math.round(w * sh / sw));
      const cv = frameCv || (frameCv = document.createElement('canvas'));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const c2 = cv.getContext('2d');
      c2.fillStyle = race.game === 'piano' ? '#2a1d2a' : '#9fc6e4';   // a see-through screen (Kantele Tiles) would pile every picture on the last one
      c2.fillRect(0, 0, w, h);
      c2.drawImage(source, sx, sy, sw, sh, 0, 0, w, h);
      const url = cv.toDataURL('image/jpeg', 0.5);
      if (url.length > 40000) return;               // far too big for a small picture: skip this one
      send('frame', { k: race.k, w, h, f: url.slice(url.indexOf(',') + 1) });
    } catch (e) { frameFails++; }                   // a browser that will not give up the picture: the drawn view is used instead
  }
  function startFrames() {
    stopFrames(); frameFails = 0;
    if (race.game === 'shuffle') return;
    if (race.game === 'piano') {                    // that game draws on its own flat canvas, which can be read at any time
      frameTimer = setInterval(() => { const c = document.getElementById('pianoCanvas'); if (c && c.width && !document.getElementById('pianoBoard').hidden) sendFrame(c); }, FRAME_EVERY);
    } else if (PN.World) PN.World.afterRender = (cv) => sendFrame(cv);
  }
  function stopFrames() {
    clearInterval(frameTimer); frameTimer = null;
    if (PN.World && PN.World.afterRender) PN.World.afterRender = null;
  }

  /* ---------- the picture in the corner ---------- */
  let pip = null, pipRaf = 0;
  const GREEN = '#3f7d5a', ICE = '#dff1fb';
  function startPip() {
    stopPip();
    if (race && race.game === 'shuffle') return;   // Seat Shuffle: both players are on one shared bus, a second picture adds nothing (owner, 5 Dec)
    const box = document.createElement('div');
    box.className = 'vs-pip'; box.id = 'vsPip';
    box.innerHTML = '<canvas></canvas><div class="vs-pip-name"></div>';
    $('gamehud').appendChild(box);
    pip = { box, cv: box.querySelector('canvas'), name: box.querySelector('.vs-pip-name') };
    pip.name.textContent = race && race.name ? race.name : '';
    const loop = () => { if (!pip) return; drawPip(); pipRaf = requestAnimationFrame(loop); };
    pipRaf = requestAnimationFrame(loop);
  }
  function stopPip() {
    stopFrames();
    cancelAnimationFrame(pipRaf);
    if (pip) { pip.box.remove(); pip = null; }
  }
  let pipT = 0;
  /* A number that glides towards where the last snapshot said it is, so five updates a second look like smooth video. */
  function glide(key, target, rate) {
    const th = race.them, sm = th.sm || (th.sm = {});
    if (sm[key] === undefined || !isFinite(sm[key])) sm[key] = target;
    else sm[key] += (target - sm[key]) * (1 - Math.exp(-(rate || 14) * pip.dt));
    return sm[key];
  }
  function drawPip() {
    if (!pip || !race) return;
    const nowT = performance.now(); pip.dt = Math.min(0.1, (nowT - (pipT || nowT)) / 1000); pipT = nowT;
    const wide = window.innerWidth > window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    const th0 = race.them, real = th0.frameOk && th0.frameImg && th0.fw && (performance.now() - th0.frameAt < 1500 || th0.done || th0.gone);   // once they are done, their last picture stays
    let w = wide ? 132 : 96, h = wide ? 88 : 128;
    if (real) { w = race.game === 'type' ? (wide ? 176 : 150) : wide ? 160 : 108; h = Math.round(Math.min(w * th0.fh / th0.fw, window.innerHeight * 0.3)); }
    if (pip.watch) {   // my game is over and I am watching theirs: a bigger picture, inside the waiting card
      const maxW = Math.min(window.innerWidth - 90, 320), maxH = Math.round(window.innerHeight * (wide ? 0.4 : 0.36));
      if (real) { w = maxW; h = Math.round(w * th0.fh / th0.fw); if (h > maxH) { h = maxH; w = Math.round(h * th0.fw / th0.fh); } }
      else { const k = Math.min(maxW / w, maxH / h); w = Math.round(w * k); h = Math.round(h * k); }
    }
    const cv = pip.cv;
    if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    const th = race.them, n = th.snap, dt = th.snapAt ? Math.min(0.6, (performance.now() - th.snapAt) / 1000) : 0, id = race.game;
    if (real) {                                       // their actual screen
      c.drawImage(th0.frameImg, 0, 0, w, h);
      if (id === 'type' && n && !th.done) {   // their word and progress, drawn over the picture (the word itself is not on the canvas)
        const word = n.w || '', bar = 16;
        c.fillStyle = 'rgba(255,255,255,.88)'; c.fillRect(0, h - bar, w, bar);
        if (n.m === 1) { c.fillStyle = '#d33c52'; c.font = '800 12px sans-serif'; c.textAlign = 'center'; c.fillText(String(n.c || ''), w / 2, h - 4); }
        else { c.font = '800 12px sans-serif'; c.textAlign = 'left'; let x = (w - c.measureText(word).width) / 2; for (let i = 0; i < word.length; i++) { c.fillStyle = i < n.p ? '#2f9e63' : '#26456b'; c.fillText(word[i], x, h - 4); x += c.measureText(word[i]).width; } }
        for (let i = 0; i < (n.k || 3); i++) { c.fillStyle = i < n.l ? '#ee5d7a' : 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(8 + i * 9, 8, 3.2, 0, 6.3); c.fill(); }
        c.fillStyle = '#f5a93b'; c.fillRect(0, h - bar - 3, w * (n.f == null ? 1 : n.f), 3);
      }
      if (th.done || th.gone) { c.fillStyle = 'rgba(20,40,70,.55)'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '800 12px sans-serif'; c.textAlign = 'center'; c.fillText(th.gone && !th.done ? tr('Left') : tr('Done'), w / 2, h / 2); }
      return;
    }
    const stale = th.snapAt && performance.now() - th.snapAt > 2000;
    c.globalAlpha = stale || th.done ? 0.55 : 1;
    const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#a9d3ef'); sky.addColorStop(1, '#eaf5fb');
    const seal = (x, y, r) => { c.fillStyle = '#c9ced6'; c.beginPath(); c.ellipse(x, y, r * 1.5, r, 0, 0, 6.3); c.fill(); c.fillStyle = '#eef0f4'; c.beginPath(); c.arc(x + r * 0.9, y - r * 0.25, r * 0.62, 0, 6.3); c.fill(); c.fillStyle = '#2b3140'; c.beginPath(); c.arc(x + r * 1.1, y - r * 0.4, r * 0.12, 0, 6.3); c.fill(); };
    const dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); };
    if (n && id === 'catch') {
      c.fillStyle = sky; c.fillRect(0, 0, w, h); c.fillStyle = '#f5fbff'; c.fillRect(0, h - 14, w, 14);
      (n.it || []).forEach((it) => { const y = Math.max(0, it[1] - (n.v || 0.4) * dt); const px = 8 + it[0] * (w - 16), py = (1 - y) * (h - 24) + 4; dot(px, py, it[2] === 2 ? 5 : 3.5, it[2] === 2 ? '#ffffff' : it[2] === 1 ? '#ffc94a' : '#ee8a5a'); if (it[2] === 2) { c.strokeStyle = '#9db8cc'; c.lineWidth = 1; c.stroke(); } });
      seal(8 + n.x * (w - 16) - 6, h - 12, 6);
    } else if (n && id === 'ball') {
      c.fillStyle = sky; c.fillRect(0, 0, w, h); c.fillStyle = '#f5fbff'; c.fillRect(0, h - 14, w, 14);
      seal(8 + n.x * (w - 16) - 6, h - 12, 6);
      if (n.b) dot(8 + n.b[0] * (w - 16), (1 - n.b[1]) * (h - 24) + 4, 5, '#e97559');
    } else if (n && id === 'swim') {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5aa6cf'); g.addColorStop(1, '#1d5a86'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      const px = (v) => v * w, py = (v) => (1 - v) * h;
      (n.o || []).forEach((o) => { const x = px(o[0] - (n.v || 0) * dt); c.fillStyle = ICE; c.fillRect(x - 4, 0, 8, py(o[1])); c.fillStyle = GREEN; c.fillRect(x - 4, py(o[2]), 8, h - py(o[2])); });
      seal(px(n.s), py(n.y), 5);
      if (n.d) { c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, 0, w, h); }
    } else if (n && id === 'sled') {
      c.fillStyle = '#f4f9ff'; c.fillRect(0, 0, w, h); c.fillStyle = '#e1ecf7'; c.fillRect(w * 0.1, 0, w * 0.8, h);
      const lane = (x) => w / 2 + x * w * 0.36, zy = (z) => ((z + 24) / 28) * (h - 10) + 2;
      (n.it || []).forEach((it) => { const px = lane(it[1]), py = zy(it[2] + (n.v || 0) * dt); if (py > h + 6) return; if (it[0] === 0) { c.fillStyle = '#2f6b52'; c.beginPath(); c.moveTo(px, py - 7); c.lineTo(px - 5, py + 3); c.lineTo(px + 5, py + 3); c.fill(); } else if (it[0] === 1) dot(px, py, 4, '#7d8793'); else if (it[0] === 2) dot(px, py, 3, '#ee8a5a'); else { c.fillStyle = '#b98b5a'; c.fillRect(px - 5, py - 2, 10, 4); } });
      c.fillStyle = '#c9ced6'; c.beginPath(); c.ellipse(lane(n.x), zy(0), 4, 6, 0, 0, 6.3); c.fill();
      if (n.d) { c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, 0, w, h); }
    } else if (n && id === 'stack') {
      c.fillStyle = '#cfe7f3'; c.fillRect(0, 0, w, h);
      const k = Math.min(w, h - 22) / 7, ox = w / 2, oy = (h - 14) / 2 + 2;
      const rect = (x, z, ww, dd, col, line) => { c.fillStyle = col; c.fillRect(ox + (x - ww / 2) * k, oy + (z - dd / 2) * k, ww * k, dd * k); if (line) { c.strokeStyle = line; c.lineWidth = 1; c.strokeRect(ox + (x - ww / 2) * k, oy + (z - dd / 2) * k, ww * k, dd * k); } };
      rect(n.t[0], n.t[1], n.t[2], n.t[3], '#ffe3a9', '#d9b46c');
      if (n.c) rect(glide('cx', n.c[0], 18), glide('cz', n.c[1], 18), n.c[2], n.c[3], 'rgba(237,176,189,.88)', '#c9788c');
      c.fillStyle = '#26456b'; c.font = '800 11px sans-serif'; c.textAlign = 'center'; c.fillText(String(n.n), w / 2, h - 4);
    } else if (n && id === 'toss') {
      c.fillStyle = sky; c.fillRect(0, 0, w, h); c.fillStyle = '#f5fbff'; c.fillRect(0, 12, w, h - 24);
      const X = (x) => w / 2 + x * (w / 6), Z = (z) => 18 + (z + 2.4) / 6.2 * (h - 44);
      c.fillStyle = '#5c9ba3'; c.beginPath(); c.arc(X(n.k[0]), Z(n.k[1]), 9, 0, 6.3); c.fill(); c.fillStyle = '#2d5c64'; c.beginPath(); c.arc(X(n.k[0]), Z(n.k[1]), 6, 0, 6.3); c.fill();
      if (n.b) { const bx = glide('bx', n.b[0], 22), bz = glide('bz', n.b[1], 22); dot(X(bx), Z(bz) - n.b[2] * 4, 4 + n.b[2] * 0.8, '#ffffff'); c.strokeStyle = '#9db8cc'; c.lineWidth = 1; c.beginPath(); c.arc(X(bx), Z(bz) - n.b[2] * 4, 4 + n.b[2] * 0.8, 0, 6.3); c.stroke(); }
      c.fillStyle = '#26456b'; c.font = '800 10px sans-serif'; c.textAlign = 'center'; c.fillText((n.w < 0 ? '← ' : n.w > 0 ? '→ ' : '') + Math.abs(n.w), w / 2, 22);
      for (let i = 0; i < n.l; i++) dot(w / 2 + (i - (n.l - 1) / 2) * 11, h - 8, 3.5, i < n.t ? '#b3412f' : '#4d8f64');
    } else if (n && id === 'curl') {
      c.fillStyle = '#e8f3fa'; c.fillRect(0, 0, w, h);
      const X = (x) => w / 2 + x * (w / 7), Z = (z) => 14 + (3.4 - z) / 17.5 * (h - 24);
      const gx = X(n.g[0]), gz = Z(n.g[1]);
      [['#3f7fb3', 22], ['#ffffff', 15], ['#d9604c', 9], ['#ffffff', 4]].forEach((r) => { c.fillStyle = r[0]; c.beginPath(); c.arc(gx, gz, r[1] * (wide ? 0.7 : 0.55), 0, 6.3); c.fill(); });
      (n.bl || []).forEach((b) => { c.fillStyle = '#8fb6d4'; c.fillRect(X(glide('bl' + b[1], b[0], 14)) - 6, Z(b[1]) - 3, 12, 6); });
      const sx = glide('sx', n.p[0], 20), sz = glide('sz', n.p[1], 20);
      dot(X(sx), Z(sz), 4.5, '#dfe3ea'); c.strokeStyle = '#6b7380'; c.lineWidth = 1; c.beginPath(); c.arc(X(sx), Z(sz), 4.5, 0, 6.3); c.stroke();
      c.fillStyle = '#26456b'; c.font = '800 10px sans-serif'; c.textAlign = 'center'; c.fillText(n.n + ' / 8', w / 2, h - 3);
    } else if (n && id === 'type') {
      c.fillStyle = sky; c.fillRect(0, 0, w, h);
      const hearts = n.k || 3; for (let i = 0; i < hearts; i++) dot(10 + i * 10, 9, 3.5, i < n.l ? '#ee5d7a' : 'rgba(60,80,110,.3)');
      c.fillStyle = '#26456b'; c.font = '800 10px sans-serif'; c.textAlign = 'right'; c.fillText(String(n.n || 0), w - 6, 12);
      c.fillStyle = '#fff'; c.fillRect(4, 22, w - 8, 36);
      if (n.m === 1) { c.fillStyle = '#d33c52'; c.font = '800 22px sans-serif'; c.textAlign = 'center'; c.fillText(String(n.c || ''), w / 2, 48); }
      else { const word = n.w || '', fs = Math.max(8, Math.min(15, (w - 14) / Math.max(4, word.length) * 1.75)); c.font = '800 ' + fs + 'px sans-serif'; c.textAlign = 'left';
        let x = (w - c.measureText(word).width) / 2; for (let i = 0; i < word.length; i++) { c.fillStyle = i < n.p ? '#2f9e63' : '#26456b'; c.fillText(word[i], x, 44); x += c.measureText(word[i]).width; } }
      c.fillStyle = 'rgba(60,80,110,.2)'; c.fillRect(4, 62, w - 8, 5); c.fillStyle = '#f5a93b'; c.fillRect(4, 62, (w - 8) * (n.f == null ? 1 : n.f), 5);
      seal(w / 2 - 8, h - 14, 9);
    } else if (n && id === 'piano') {
      c.fillStyle = '#2a1d2a'; c.fillRect(0, 0, w, h);
      const L = n.l || 4, lw = w / L, line = h * 0.82;
      for (let i = 1; i < L; i++) { c.fillStyle = 'rgba(255,226,171,.18)'; c.fillRect(i * lw - 0.5, 0, 1, h); }
      c.fillStyle = 'rgba(255,226,171,.35)'; c.fillRect(0, line, w, 1);
      n.t.forEach((t, i) => { const d = t[1] - (n.v || 0) * dt, y = line - d * h * 1.1 - h * 0.2; if (y > h || y < -h * 0.3) return; c.fillStyle = i === 1 || (i === 0 && n.t.length < 8) ? '#ffd15c' : '#f4ead6'; c.fillRect(t[0] * lw + 2, y, lw - 4, h * 0.2); });
      if (n.m) { c.fillStyle = 'rgba(179,65,47,.35)'; c.fillRect(0, 0, w, h); }
    } else {
      // no live picture for this game: a score card
      c.fillStyle = '#26456b'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#9fc2e6'; c.font = '800 11px sans-serif'; c.textAlign = 'center'; c.fillText(gameTitle(id), w / 2, 28, w - 8);
      c.fillStyle = '#ffffff'; c.font = '600 ' + (wide ? 34 : 40) + 'px sans-serif'; c.fillText(String(th.s), w / 2, h / 2 + 12);
      c.fillStyle = '#9fc2e6'; c.font = '800 10px sans-serif'; c.fillText(th.done ? tr('Done') : tr('Playing...'), w / 2, h - 10);
    }
    c.globalAlpha = 1;
    if (th.done || th.gone) { c.fillStyle = 'rgba(20,40,70,.55)'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '800 12px sans-serif'; c.textAlign = 'center'; c.fillText(th.gone && !th.done ? tr('Left') : tr('Done'), w / 2, h / 2); }
  }

  /* the friend's score in the game's top bar */
  function paintRace() {
    let el = $('gVs');
    if (!race || race.state !== 'on' || race.mode === 'coop') { if (el) el.hidden = true; return; }
    if (!pip) startPip();
    if (!el) {
      el = document.createElement('div');
      el.className = 'g-pill pebble g-vs'; el.id = 'gVs';
      const top = document.querySelector('#gamehud .g-top'), quit = $('gQuit');
      top.insertBefore(el, quit);
    }
    el.hidden = false;
    const them = race.them.s, mine = race.me.s, lead = mine > them ? 'ahead' : mine < them ? 'behind' : 'level';
    el.className = 'g-pill pebble g-vs ' + lead;
    el.innerHTML = '<span class="vs-name">' + UI().esc(race.name || (friend ? friend.p.name : '')) + '</span> <b>' + them + '</b>' + (race.them.done ? '<span class="vs-done">' + UI().ic('check') + '</span>' : '');
  }

  /* My game ended (finished or given up). */
  function myEnd(score, quit) {
    if (!race || race.state !== 'on') return;
    race.state = 'over';
    race.me.s = score; race.me.done = true; race.me.quit = !!quit;
    clearInterval(sender);
    send('end', { k: race.k, s: score, quit: !!quit });
    paintRace();
  }

  /* After my game: wait a little for the friend's final score, then say who won. Returns at once if there was no race. */
  async function verdict(coins) {
    if (!race || race.state !== 'over') return 0;
    const r = race;
    if (r.mode === 'coop') { race = null; stopPip(); PN.Games.net = null; return 0; }   // nobody wins a co-op game: the result card shows both seals' share
    r.me.earned = Math.max(0, coins | 0);
    send('earned', { k: r.k, c: r.me.earned });   // what my game paid, for "winner takes it all"
    const needEarn = () => r.mode === 'all' && r.them.earned == null && !r.them.gone;
    if ((!r.them.done && !r.them.gone) || needEarn()) {
      // my game is over but theirs is still going: wait here, with their score as it climbs, until they finish (or I stop waiting)
      const nm = UI().esc(r.name || tr('Your friend'));
      const text = () => tr('{0} is still playing. Score so far: <b>{1}</b>.', nm, r.them.s);
      let closer = null;
      const ping = () => { if ((r.them.done || r.them.gone) && !needEarn() && closer) closer(); };
      r.waiter = () => { const el = document.getElementById('vsWait'); if (el) el.innerHTML = text(); ping(); };
      await UI().modal({ title: tr('Your game is over'), html: (pip ? '<div class="vs-watch" id="vsWatch"></div>' : '') + '<p id="vsWait">' + text() + '</p><p class="note">' + tr('Your score: {0}', r.me.s) + '</p>',
        actions: [{ label: tr('Stop waiting'), value: 0, cls: 'ghost' }],
        onOpen(card) {
          const slot = card.querySelector('#vsWatch');   // still watch their screen while they finish
          if (slot && pip) { pip.watch = true; pip.box.classList.add('watch'); slot.appendChild(pip.box); }
          const t0 = performance.now();
          closer = () => setTimeout(() => { const b = card.querySelector('.actions .btn'); if (b) b.click(); }, Math.max(0, UI().modalDelay + 60 - (performance.now() - t0)));
          setTimeout(() => { if (closer) closer(); }, 5 * 60 * 1000);   // never wait for ever
          ping();
        } });
      r.waiter = null;
    }
    race = null; stopPip(); PN.Games.net = null;
    const name = UI().esc(r.name || tr('Your friend')), a = r.me.s, b = r.them.s;
    let head, line, cls;
    if (r.me.quit && !r.them.quit) { head = tr('{0} wins', name); line = tr('You stopped the game early, so it goes to {0}.', name); cls = 'sad'; }
    else if (r.them.quit && !r.me.quit) { head = tr('You win!'); line = tr('{0} stopped the game early.', name); cls = 'award'; }
    else if (!r.them.done) { head = a > b ? tr('You win!') : a < b ? tr('{0} wins', name) : tr('A draw!'); line = tr('{0} did not send a final score, so this uses the last one heard.', name); cls = a >= b ? 'award' : 'sad'; }
    else if (a > b) { head = tr('You win!'); line = tr('You beat {0}.', name); cls = 'award'; }
    else if (a < b) { head = tr('{0} wins', name); line = tr('So close. Ask for a rematch!'); cls = 'sad'; }
    else { head = tr('A draw!'); line = tr('Exactly the same score.'); cls = 'coin'; }
    let pot = '', adj = 0;
    const out = r.me.quit !== r.them.quit ? (r.me.quit ? -1 : 1) : Math.sign(a - b), win = out > 0, draw = out === 0;
    if (r.mode === 'stake' && r.bet && r.bet.me > 0 && r.bet.them > 0) {
      const stake = Math.min(r.bet.me, r.bet.them);
      if (draw) pot = '<p class="note">' + tr('A draw, so you keep your {0} coins.', stake) + '</p>';
      else { const got = PN.Game.raceCoins(win ? stake : -stake); pot = '<p class="note ' + (win ? 'up' : 'down') + '">' + (win ? tr('You won the stake: +{0} coins.', got) : tr('You lost the stake: −{0} coins.', -got)) + '</p>'; }
    } else if (r.mode === 'all') {
      if (draw) pot = '<p class="note">' + tr('A draw, so you each keep the coins you earned.') + '</p>';
      else if (win) { const got = PN.Game.raceCoins(r.them.earned | 0); adj = got; pot = '<p class="note up">' + tr('Winner takes it all: you also get the {0} coins {1} earned.', got, name) + '</p>'; }
      else { const lost = PN.Game.raceCoins(-r.me.earned); adj = lost; pot = '<p class="note down">' + tr('Winner takes it all: {0} gets the coins you earned.', name) + '</p>'; }
    }
    PN.Audio.play(cls);
    const html = pot + '<div class="vs-board"><div><span>' + tr('You') + '</span><b>' + a + '</b></div><div><span>' + name + '</span><b>' + b + '</b></div></div><p>' + line + '</p>';
    await UI().modal({ title: head, html, actions: [{ label: tr('OK'), value: 1 }] });
    return adj;
  }

  /* The host has picked a game: friendly competition or play against (winner takes it all, or a stake), then the invite goes to the friend. */
  async function startPick(pick) {
    const how = await UI().modal({ title: gameTitle(pick), html: '<p>' + tr('Friendly competition: nothing at stake. Play against: coins are on the line.') + '</p>',
      actions: [{ label: tr('Friendly competition'), value: 'fun' }, { label: tr('Play against'), value: 'against', cls: 'ghost' }, { label: tr('Not now'), value: 0 }] });
    if (!how || !friend) return;
    let mode = 'fun';
    if (how === 'against') {
      const sub = await UI().modal({ title: tr('Play against'), html: '<p>' + tr('Winner takes it all: the winner gets the coins they earn plus the coins the loser would have earned.') + '</p><p>' + tr('Stake: you each pick an amount to put in, and the smaller one counts.') + '</p>',
        actions: [{ label: tr('Winner takes it all'), value: 'all' }, { label: tr('Stake'), value: 'stake', cls: 'ghost' }, { label: tr('Back'), value: 'back', cls: 'ghost' }] });
      if (sub === 'back') return startPick(pick);
      if (!sub || !friend) return;
      if (sub === 'stake' && !myCoins()) { PN.Audio.play('nope'); UI().toast(tr('You have no coins to put in.'), 'globe', 'bad', 3600); return; }
      mode = sub;
    }
    const why = canRace();
    if (why !== true) { PN.Game.raceRefuse(why); return; }
    invite(pick, mode);
  }

  /* ---------- the menu ---------- */
  const Online = PN.Online = {
    get room() { return room; },
    get friend() { return friend ? friend.p : null; },
    get host() { return !!room && amHost(); },
    racing: () => !!(race && (race.state === 'on' || race.state === 'over')),
    raceOk: (id) => !!RACE_GAMES[id],              // games that can be raced against a friend
    coopOk: (id) => COOP_GAMES[id] === 1,              // co-op games that can be played online yet
    myEnd, verdict,
    /* A game tapped on the Play tab while a friend is in the room: nobody plays alone in a room. The host's tap starts a race with
       the friend, the guest is told to wait for the host. Returns true when it has dealt with the tap. */
    autoRace(id) {
      if (!room || !friend) return false;
      if (race) { PN.Audio.play('nope'); return true; }
      if (!amHost()) { PN.Audio.play('nope'); UI().toast(tr('<b>{0}</b> is the host and starts the games. Wait for their invite.', fname()), 'globe', 'bad', 4200); return true; }
      if (COOP_GAMES[id]) {                          // a co-op game: no competition modes to pick, the invite goes straight out
        UI().closeSheet();
        const why = canRace();
        if (why !== true) { PN.Game.raceRefuse(why); return true; }
        invite(id, 'coop');
        return true;
      }
      if (!RACE_GAMES[id]) { PN.Audio.play('nope'); UI().toast(tr('This game cannot be played online yet. Pick another one, or leave the room to play it alone.'), 'globe', 'bad', 4600); return true; }
      UI().closeSheet();
      startPick(id);
      return true;
    },
    /* Called once the game is up: if the app was closed or reloaded a moment ago, go back into the room. */
    joinPending() {
      if (room) return;
      try {                                          // the app was closed or reloaded a moment ago: go back into the room
        const r = JSON.parse(store.get(ROOM_KEY) || 'null');
        if (r && /^[A-Z]{4}$/.test(r.code) && Date.now() - r.at < 20 * 60 * 1000) {
          join(r.code, !!r.host);
          UI().toast(tr('Back in room <b>{0}</b>.', r.code), 'globe', '', 3200);
        }
      } catch (e) { /* nothing saved */ }
    },
    friends: savedFriends,
    join: (code) => join(String(code || '').toUpperCase()),
    leave,
    async open() {
      if (!PN.Game.state) return;
      if (!room) {
        const v = await UI().modal({ title: tr('Play online'), html: '<p>' + tr('Make a room and tell a friend its code, or type in the code a friend gave you.') + '</p>' + (local ? '<p class="note">' + tr('Test mode: rooms only reach other tabs in this browser.') + '</p>' : ''),
          actions: [{ label: tr('Make a room'), value: 'make' }, { label: tr('Join a room'), value: 'join', cls: 'ghost' }, { label: tr('Not now'), value: 0 }] });
        if (v === 'make') {
          const code = WORDS[Math.floor(Math.random() * WORDS.length)];
          join(code, true);
          UI().toast(tr('Your room code is <b>{0}</b>. Tell your friend!', code), 'seal', '', 6000);
        } else if (v === 'join') {
          const code = await UI().modal({ title: tr('Join a room'), html: '<p>' + tr('Type the four-letter word your friend sees.') + '</p><input class="field" id="roomIn" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" style="margin-top:12px;text-transform:uppercase;letter-spacing:.3em;text-align:center;font-size:22px">',
            actions: [{ label: tr('Join'), value: 1 }, { label: tr('Cancel'), value: 0 }],
            onOpen(card) { const i = card.querySelector('#roomIn'); if (i) setTimeout(() => i.focus(), 250); },
            result(val, card) { return val ? String(card.querySelector('#roomIn').value || '').toUpperCase().replace(/[^A-Z]/g, '') : ''; } });
          if (code && code.length === 4) join(code);
          else if (code) { PN.Audio.play('nope'); UI().toast(tr('A room code is four letters.'), 'seal', 'bad'); }
        }
        return;
      }
      const games = roomGames(), boss = amHost();
      const acts = friend && boss && !race && games.length ? [{ label: tr('Play against a friend'), value: 'pick' }] : [];
      const met = savedFriends().filter((f) => !friend || f.oid !== (friend.p && friend.p.oid)).slice(0, 5).map((f) => UI().esc(f.name)).join(', ');
      const names = games.filter(iOwn).map(gameTitle).join(', '), lent = games.filter((id) => !iOwn(id)).map(gameTitle).join(', ');
      const text = (friend ? tr('<b>{0}</b> is on your shore.', fname()) : tr('Waiting for a friend. Your room code is <b>{0}</b>.', room))
        + '</p><p class="note">' + (boss ? tr('You are the host: you start the games, and your friend can play every game you have unlocked.') : tr('{0} is the host and starts the games. You can play every game the host has unlocked.', friend ? fname() : tr('The host')))
        + (friend && names ? '</p><p class="note">' + tr('Games in this room: {0}.', names) : '')
        + (friend && lent ? '</p><p class="note">' + tr('Lent to you for this room only: {0}.', lent) : '')
        + (met ? '</p><p class="note">' + tr('Seals you have met: {0}.', met) : '');
      const how = !friend ? '' : boss ? (race ? '' : '<p class="room-how">' + tr('Tap <b>Play against a friend</b>, or any game on the Play tab, to start.') + '</p>')
        : '<p class="room-how">' + tr('Waiting for <b>{0}</b> to pick a game. You will be asked to join.', fname()) + '</p>';
      const v = await UI().modal({ title: tr('Room {0}', room), html: '<p>' + text + '</p>' + how, actions: acts.concat([{ label: tr('Leave the room'), value: 'leave', cls: 'ghost' }, { label: tr('Close'), value: 0 }]) });
      if (v === 'leave') leave();
      else if (v === 'pick') {
        const pick = await UI().modal({ title: tr('Play against a friend'), html: '<p>' + tr('Both of you play the same game at the same time, and see how the other is doing in a corner of the screen.') + '</p>',
          actions: games.map((id) => ({ label: gameTitle(id), value: id, cls: 'ghost' })).concat([{ label: tr('Not now'), value: 0 }]) });
        if (pick && friend) startPick(pick);
      }
    },
  };
})(window.PN = window.PN || {});
