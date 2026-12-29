const Online = (() => {
  const SEATS = 'teen-patti-seat.';
  const HOST = 'teen-patti-host';
  let socket = null;
  let seat = null;
  let history = [];
  let busy = false;
  let retry = 0;
  let deadline = 0;
  let copied = 0;
  let big = null;
  let unanswered = false;

  const store = (area, key, value) => {
    try {
      if (value === undefined) return JSON.parse(area.getItem(key));
      area.setItem(key, JSON.stringify(value));
    } catch {}
    return null;
  };

  function blank() {
    return { ...Engine.fresh(), draft: { names: ['1', '2', '3', '4', '5'], settings: { ...Engine.DEFAULTS } } };
  }

  function connect(first) {
    const mine = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/live`);
    socket = mine;
    busy = true;
    unanswered = false;
    mine.onopen = () => { history = []; mine.send(JSON.stringify(first)); };
    mine.onmessage = (e) => { if (socket !== mine) return; unanswered = false; if (e.data !== 'pong') receive(JSON.parse(e.data)); };
    mine.onclose = () => { if (socket === mine) lost(); };
  }

  function lost() {
    socket = null;
    busy = false;
    if (!state.online) {
      ui.join.busy = false;
      ui.error = location.protocol === 'file:' ? 'Online play needs the server. Run node server.js and open the link it prints.' : 'Could not reach the table. Check your connection and try again.';
      render();
      return;
    }
    state.online.status = 'lost';
    render();
    setTimeout(comeBack, Math.min(8000, 500 * 2 ** retry++));
  }

  // A phone that slept can hold a dead line that still looks open.
  function checkLine() {
    if (!socket || socket.readyState !== 1) return;
    if (unanswered) { const dead = socket; lost(); dead.close(); return; }
    unanswered = true;
    socket.send('ping');
  }

  function comeBack() { connect({ type: 'rejoin', room: seat.room, token: seat.token }); }

  function receive(msg) {
    busy = false;
    if (msg.type === 'joined') {
      seat = { room: msg.room, token: msg.token, name: seat && seat.token === msg.token ? seat.name : ui.join.name };
      store(sessionStorage, SEATS + seat.room, seat);
      store(localStorage, SEATS + seat.room, seat);
      window.history.replaceState(null, '', `?room=${seat.room}`);
    } else if (msg.type === 'view') show(msg);
    else if (msg.type === 'said') bubble(msg);
    else if (msg.type === 'error') refuse(msg.message);
  }

  function bubble({ id, n }) {
    const box = root.querySelector(`[data-seat="${id}"] .plaque`)?.getBoundingClientRect();
    if (!box) return;
    const el = document.createElement('p');
    el.className = 'bubble';
    el.textContent = View.TALK[n];
    el.style.left = `${Math.min(innerWidth - 70, Math.max(70, box.left + box.width / 2))}px`;
    el.style.top = `${Math.max(60, box.top)}px`;
    document.body.append(el);
    setTimeout(() => el.remove(), 3200);
    Sound.tick();
  }

  function refuse(message) {
    if (!state.online || state.online.status) {
      const old = socket;
      socket = null;
      old.close();
      if (seat) sessionStorage.removeItem(SEATS + seat.room);
      ui.join = { ...ui.join, busy: false, seat: null };
      state = blank();
    }
    ui.error = message;
    render();
    Sound.nope();
  }

  function show({ type, cue, state: next, left, ...mine }) {
    retry = 0;
    const prev = state;
    history = history.concat(next.history);
    const from = Math.max(0, next.players.findIndex((p) => p.id === mine.me));
    const players = [...next.players.slice(from), ...next.players.slice(0, from)];
    const was = prev.online;
    const seen = !!(mine.hand && was && (!was.hand || was.hand.cards.join() !== mine.hand.cards.join()));
    const dealt = !!(was && !prev.round && next.round && next.round.seats.some((x) => x.id === mine.me));
    if (big && (seen || dealt || !mine.hand)) dropBig();
    const key = (x) => x && x.result && `${x.result.kind}${x.result.ids}${x.result.amount}`;
    ui.freshResult = !!(mine.result && was && key(was) !== key(mine));
    if (!mine.lap || !mine.hand || !mine.hand.cards.includes(ui.card)) ui.card = null;
    ui.error = '';
    state = { ...next, players, history, undo: [], draft: null, online: mine };
    const mineNow = myTurn(state);
    if (mineNow && !state.round.pending) state.label += '. Your turn.';
    document.title = mineNow ? 'Your turn! Teen Patti' : 'Teen Patti online';
    deadline = left === null ? 0 : performance.now() + left;
    if (cue && cue.type === 'ready' && was && !was.status) {
      render();
      Sound.tick();
    } else if (cue && was && !was.status) {
      landed(prev, cue);
      if (myTurn(state) && !myTurn(prev)) Sound.tick();
    } else render();
    count();
    if (seen || dealt) showBig(seen && !dealt ? 'flip' : 'deal');
  }

  const myCards = () => root.querySelector('.my-hand .faces');

  function showBig(how) {
    const from = myCards();
    if (!from || (how !== 'open' && (calm() || root.querySelector('dialog')))) return;
    dropBig();
    const el = document.createElement('div');
    const name = from.closest('.my-hand').querySelector('.hand-name');
    el.className = `big-hand is-${how}`;
    el.append(from.cloneNode(true));
    if (!from.querySelector('.is-back')) el.append(name.cloneNode(true));
    el.inert = true;
    document.body.append(el);
    document.body.classList.add('has-big');
    big = el;
    if (how !== 'deal') fly(el, 'normal', 380);
    if (how !== 'open') setTimeout(() => putBack(el), how === 'flip' ? 1900 : 1300);
  }

  function fly(el, direction, duration) {
    const cards = el.firstElementChild;
    const to = myCards()?.getBoundingClientRect();
    if (calm() || !to) return null;
    const at = cards.getBoundingClientRect();
    const small = `translate(${to.left + to.width / 2 - at.left - at.width / 2}px, ${to.top + to.height / 2 - at.top - at.height / 2}px) scale(${to.width / at.width})`;
    el.querySelector('.hand-name')?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], { duration, direction, fill: 'both' });
    return cards.animate([{ transform: small }, { transform: 'none' }], { duration, direction, easing: EASE, fill: 'both' });
  }

  function dropBig() {
    if (!big) return;
    big.remove();
    big = null;
    document.body.classList.remove('has-big');
  }

  function putBack(el) {
    if (big !== el || el.leaving) return;
    el.leaving = true;
    const flight = fly(el, 'reverse', 320);
    if (flight) flight.onfinish = () => { if (big === el) dropBig(); };
    else dropBig();
  }

  const myTurn = (s) => !!(s.round && s.online && s.phase === 'betting' && !(s.online.khush && s.online.khush.open) && (s.round.pending ? s.round.pending.to === s.online.me : s.round.turn === s.online.me));

  function count() {
    const seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
    root.querySelectorAll('[data-clock]').forEach((el) => {
      const text = deadline ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : '';
      if (el.textContent !== text) el.textContent = text;
      el.classList.toggle('is-late', seconds <= 10);
    });
  }

  function act({ type, id, ...rest }) {
    if (busy) return;
    if (!socket || socket.readyState !== 1) { ui.error = 'Reconnecting. Try again in a moment.'; render(); return; }
    if (type === 'settings') {
      try { Engine.dispatch(state, { type, ...rest }); ui.error = ''; } catch (e) { ui.error = e.message; render(); return; }
    }
    busy = true;
    socket.send(JSON.stringify({ type: type === 'startRound' ? 'deal' : type, ...rest }));
  }

  function keepTyped() {
    const keyOf = (el) => `${el.form && (el.form.dataset.form + (el.form.dataset.id || el.form.dataset.to || ''))}|${el.name}|${el.type === 'radio' ? el.value : ''}`;
    const fields = () => [...root.querySelectorAll('form[data-form] input[name]')];
    const kept = new Map();
    fields().forEach((el) => {
      const tick = el.type === 'radio' || el.type === 'checkbox';
      if (el === document.activeElement || (tick ? el.checked !== el.defaultChecked : el.value !== el.defaultValue)) kept.set(keyOf(el), { value: el.value, checked: el.checked, focus: el === document.activeElement });
    });
    return () => fields().forEach((el) => {
      const old = kept.get(keyOf(el));
      if (!old) return;
      if (el.type === 'radio' || el.type === 'checkbox') el.checked = old.checked;
      else el.value = old.value;
      if (old.focus) el.focus();
    });
  }

  function enter(form, data, first) {
    if (busy) return;
    ui.join = { ...ui.join, name: data.get('name').trim(), room: (data.get('room') || '').trim().toUpperCase() };
    ui.error = !ui.join.name ? 'Enter your name.' : first.type === 'join' && ui.join.room.length !== 6 ? 'Enter the 6-letter room ID.' : '';
    if (first.settings && !ui.error) {
      try { Engine.dispatch({ ...Engine.fresh(), phase: 'lobby' }, { type: 'settings', settings: first.settings }); } catch (e) { ui.error = e.message; }
    }
    if (ui.error) {
      render();
      const again = root.querySelector('form[data-form]');
      const field = again.elements[/name/.test(ui.error) ? 'name' : 'room'];
      if (field && !first.settings) { field.setAttribute('aria-invalid', 'true'); field.setAttribute('aria-describedby', 'error'); field.focus(); } else pointAtError(again);
      return;
    }
    ui.join.busy = true;
    render();
    connect({ ...first, name: ui.join.name, room: ui.join.room });
  }

  function open() {
    const key = new URLSearchParams(location.hash.slice(1)).get('host');
    if (key) {
      store(localStorage, HOST, key);
      window.history.replaceState(null, '', location.pathname + location.search);
    }
    const room = (new URLSearchParams(location.search).get('room') || '').toUpperCase().slice(0, 6);
    const canHost = !!store(localStorage, HOST);
    const here = room && store(sessionStorage, SEATS + room);
    ui.join = { room, name: '', hosting: canHost && !room, canHost, settings: { ...Engine.DEFAULTS }, seat: room && store(localStorage, SEATS + room), busy: !!here };
    render();
    if (here) { seat = here; comeBack(); }

    forms.join = (form, data) => enter(form, data, { type: 'join' });
    forms.create = (form, data) => {
      ui.join.settings = readRules(form);
      enter(form, data, { type: 'create', key: store(localStorage, HOST), settings: ui.join.settings });
    };
    forms.lend = (form, data) => { commit({ type: 'lend', to: Number(form.dataset.id), amount: data.get('amount') }); };
    handlers.switchJoin = (arg) => { ui.join.hosting = arg === 'create'; ui.error = ''; render(); };
    const pick = (game) => { ui.sheet = null; commit({ type: 'game', game }); };
    handlers.pickGame = pick;
    handlers.surprise = () => {
      const others = Games.list.filter((g) => g.id !== state.online.game.next);
      pick(others[Math.floor(Math.random() * others.length)].id);
    };
    ['ready', 'cancel', 'ok', 'keep', 'swap'].forEach((type) => { handlers[type] = () => commit({ type }); });
    handlers.pickCard = (card) => { ui.card = card; render(); };
    handlers.push = (side) => commit({ type: 'push', card: ui.card, side });
    handlers.bigHand = () => { if (big) putBack(big); else showBig('open'); };
    document.addEventListener('pointerdown', (e) => { if (big && big.matches('.is-open') && !e.target.closest('.big-btn')) putBack(big); });
    document.addEventListener('keydown', (e) => { if (big && e.key === 'Escape') putBack(big); });
    handlers.talk = () => { ui.talk = !ui.talk; render(); };
    handlers.say = (n) => { ui.talk = false; render(); if (socket && socket.readyState === 1) socket.send(JSON.stringify({ type: 'say', n: Number(n) })); };
    handlers.comeBack = () => { if (!busy) { seat = ui.join.seat; ui.join.busy = true; render(); comeBack(); } };
    handlers.topUp = () => { commit({ type: 'rebuy', amount: Math.max(state.settings.boot, state.settings.stack) }); };
    handlers.copyLink = async () => {
      const link = `${location.origin}${location.pathname}?room=${state.online.room}`;
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        try { await navigator.share({ title: 'Teen Patti', text: `Join my table. Room ${state.online.room}`, url: link }); } catch {}
        return;
      }
      try { await navigator.clipboard.writeText(link); } catch { window.prompt('Copy this link', link); return; }
      ui.copied = true;
      render();
      clearTimeout(copied);
      copied = setTimeout(() => { ui.copied = false; render(); }, 2000);
    };
    setInterval(count, 500);
    setInterval(checkLine, 20000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      unanswered = false;
      checkLine();
      setTimeout(() => { if (unanswered) checkLine(); }, 4000);
    });
  }

  return { blank, open, act, keepTyped };
})();
