const assert = require('node:assert');
const Cards = require('./cards.js');
const Room = require('./room.js');
const Engine = require('./engine.js');
const { start } = require('./server.js');

const RULES = { ...Engine.DEFAULTS, style: 'double', maxBlinds: 0 };
const c = (text) => text.split(' ');
const rate = (a, b) => Cards.compare(Cards.score(c(a)), Cards.score(c(b)));
let now = 0;
const all = (room) => ({ online: new Set(room.members.map((m) => m.token)), now });
const act = (room, token, type, extra = {}) => {
  Room.act(room, token, { type, ...extra }, all(room));
  if (type === 'deal') room.members.forEach((m) => { if (room.ready) Room.act(room, m.token, { type: 'ready' }, all(room)); });
};
const view = (room, token) => Room.viewFor(room, token, all(room));
const turnToken = (room) => room.members.find((m) => m.id === room.state.round.turn).token;
function table(names, settings = {}) {
  const room = Room.create({ id: 'TEST22', token: names[0], name: names[0], settings: { ...RULES, ...settings } });
  names.slice(1).forEach((name) => Room.join(room, { token: name, name }));
  return room;
}
function due(room) { now = room.due.at; return Room.tick(room, now, all(room).online); }

function handsRankInOrder() {
  const order = ['2S 3H 5D', 'AS KH JD', '2S 2H 3D', 'AS AH KD', '2S 3S 5S', 'AS KS JS', '4S 3H 2D', 'KS QH JD', 'AS KH QD', 'AS 2H 3D', '4S 3S 2S', 'AS KS QS', 'AS 2S 3S', '2S 2H 2D', 'AS AH AD'];
  order.forEach((x, i) => order.slice(i + 1).forEach((y) => assert.ok(rate(x, y) < 0 && rate(y, x) > 0, `${x} < ${y}`)));
  assert.equal(rate('AS KH 9D', 'AD KC 9S'), 0, 'suits never break a tie');
  assert.equal(Cards.score(c('KS AH 2D'))[0], 0, '2-A-K is not a sequence');
  assert.equal(Cards.describe(Cards.score(c('9S KH KD'))), 'Pair of Kings');
  assert.equal(Cards.describe(Cards.score(c('3S AS 2S'))), 'Pure sequence A-2-3');
  const deck = Cards.deck();
  assert.equal(new Set(deck).size, 52);
}

function allHandsAppearAtTheRightRate() {
  const deck = Cards.deck();
  const count = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 52; i++) for (let j = i + 1; j < 52; j++) for (let k = j + 1; k < 52; k++) count[Cards.score([deck[i], deck[j], deck[k]])[0]]++;
  assert.deepEqual(count, [16440, 3744, 1096, 720, 48, 52]);
}

function cardsStayPrivate() {
  const room = table(['A', 'B', 'C']);
  act(room, 'A', 'deal');
  const dealt = Object.values(room.hands).flat();
  assert.equal(new Set(dealt).size, 9);
  const leaked = (token, allowed) => {
    const text = JSON.stringify(view(room, token));
    return Object.entries(room.hands).filter(([id, hand]) => !allowed.includes(Number(id)) && hand.some((card) => text.includes(`"${card}"`)));
  };
  ['A', 'B', 'C'].forEach((t) => assert.equal(leaked(t, []).length, 0, 'blind players see nothing, not even their own'));
  act(room, 'B', 'see');
  assert.deepEqual(view(room, 'B').hand.cards, room.hands[2]);
  assert.equal(leaked('B', [2]).length, 0);
  assert.equal(leaked('A', []).length, 0);
  assert.equal(JSON.stringify(view(room, 'A')).includes('"token"'), false);
  assert.throws(() => act(room, 'A', 'fold'), /not your turn/);
  assert.throws(() => act(room, 'B', 'deal'), /Only the host/);
  assert.throws(() => act(room, 'stranger', 'see'), /Join the room/);
  assert.throws(() => act(room, 'B', 'award', { winners: [2] }), /Unknown move/);
  assert.throws(() => act(room, 'B', 'constructor'), /Unknown move/);
}

function sideShowIsOnlyForTheTwoPlayers() {
  const room = table(['A', 'B', 'C']);
  act(room, 'A', 'deal');
  room.hands = { 1: c('AS KH 9D'), 2: c('7S 7H 3D'), 3: c('7D 7C 3S') };
  act(room, 'B', 'see');
  act(room, 'B', 'bet');
  act(room, 'C', 'see');
  act(room, 'C', 'sideshow');
  assert.deepEqual(view(room, 'C').result.hands[2].cards, room.hands[2]);
  assert.deepEqual(view(room, 'B').result.hands[3].cards, room.hands[3]);
  assert.equal(view(room, 'A').result, null);
  assert.throws(() => act(room, 'C', 'bet'), /not your turn/);
  due(room);
  assert.equal(Engine.seatOf(room.state, 3).folded, true, 'a tie packs the player who asked');
}

function showRevealsAndPays() {
  const room = table(['A', 'B', 'C']);
  act(room, 'A', 'deal');
  room.hands = { 1: c('2S 5H 9D'), 2: c('8S 8H 3D'), 3: c('8D 8C 3S') };
  act(room, 'B', 'bet');
  act(room, 'C', 'bet');
  act(room, 'A', 'fold');
  act(room, 'B', 'show');
  assert.equal(room.state.phase, 'showdown');
  assert.deepEqual(Object.keys(view(room, 'A').hands), ['2', '3'], 'a packed hand is never shown');
  due(room);
  assert.deepEqual(room.state.last.winners, [3], 'on a tie the player who paid for the show loses');
  assert.deepEqual(view(room, 'A').hand.cards, room.hands[1], 'you can look at your own hand afterwards');
}

function lastPlayerWinsWithoutShowing() {
  const room = table(['A', 'B']);
  act(room, 'A', 'deal');
  act(room, turnToken(room), 'fold');
  assert.equal(room.state.phase, 'lobby');
  assert.deepEqual(view(room, 'A').hands, {});
  assert.deepEqual(view(room, 'B').hands, {});
}

function slowPlayersPack() {
  const room = table(['A', 'B', 'C']);
  act(room, 'A', 'deal');
  const at = room.due.at;
  now += 5000;
  act(room, 'C', 'see');
  assert.equal(room.due.at, at, 'someone else looking at cards does not add time');
  assert.equal(Room.tick(room, at - 1, all(room).online), false);
  assert.equal(Room.tick(room, at, all(room).online), true);
  assert.equal(Engine.seatOf(room.state, 2).folded, true);
  assert.equal(room.state.round.turn, 3);
}

function lateAndAwayPlayers() {
  const room = table(['A', 'B', 'C']);
  act(room, 'A', 'deal');
  Room.join(room, { token: 'D', name: 'D' });
  assert.equal(view(room, 'D').me, null);
  assert.deepEqual(view(room, 'A').waiting, ['D']);
  assert.throws(() => act(room, 'D', 'see'), /next round/);
  assert.throws(() => Room.join(room, { token: 'E', name: ' d ' }), /already in this room/);
  while (room.state.round) act(room, turnToken(room), 'fold');
  Room.act(room, 'A', { type: 'deal' }, { online: new Set(['A', 'B', 'D']), now });
  ['A', 'B', 'D'].forEach((x) => Room.act(room, x, { type: 'ready' }, { online: new Set(['A', 'B', 'D']), now }));
  assert.deepEqual(room.state.round.seats.map((x) => x.id), [1, 2, 4], 'away players are skipped, late ones dealt in');
  while (room.state.round) act(room, turnToken(room), 'fold');
  act(room, 'A', 'deal');
  assert.equal(room.state.round.seats.length, 4, 'back online means back in');
  while (room.state.round) act(room, turnToken(room), 'fold');
  const before = JSON.stringify(room);
  assert.throws(() => Room.act(room, 'A', { type: 'deal' }, { online: new Set(['A']), now }), /At least 2/);
  assert.equal(JSON.stringify(room), before, 'a failed deal changes nothing');
}

function brokePlayerCanComeBack() {
  const room = Room.create({ id: 'TEST22', token: 'A', name: 'A', settings: Engine.DEFAULTS });
  Room.join(room, { token: 'B', name: 'B' });
  assert.deepEqual([room.state.settings.style, room.state.settings.maxBlinds], ['classic', 2]);
  act(room, 'B', 'lend', { to: 1, amount: 1000 });
  assert.throws(() => act(room, 'A', 'deal'), /At least 2/);
  act(room, 'B', 'rebuy', { amount: 1000 });
  act(room, 'A', 'deal');
  assert.equal(room.state.round.seats.length, 2);
  for (let i = 0; i < 4; i++) act(room, turnToken(room), 'bet');
  assert.equal(room.state.round.stake, 10, 'the stake holds until someone raises');
  assert.throws(() => act(room, turnToken(room), 'bet'), /Blind limit/);
}

function moneyIsYourOwn() {
  const room = table(['A', 'B', 'C']);
  act(room, 'B', 'lend', { to: 1, amount: 100, from: 3 });
  assert.deepEqual(room.state.players.map((p) => p.chips), [1100, 900, 1000]);
  act(room, 'A', 'repay', { to: 2, amount: 40 });
  assert.equal(room.state.loans[0].amount, 60);
  act(room, 'C', 'rebuy', { id: 1, amount: 50 });
  assert.equal(room.state.players[2].chips, 1050);
  ['x', -5, 1.5, null, {}, [7, 8]].forEach((amount) => assert.throws(() => act(room, 'C', 'rebuy', { amount })));
}

function turnsLastTwoMinutes() {
  const room = table(['A', 'B', 'C']);
  act(room, 'A', 'deal');
  assert.equal(room.due.at - now, 120000);
}

function everyoneReadsTheRulesFirst() {
  const room = table(['A', 'B', 'C']);
  const online = new Set(['A', 'B', 'C']);
  const send = (token, type) => Room.act(room, token, { type }, { online, now });
  send('A', 'deal');
  assert.equal(room.state.round, null, 'no cards until people are ready');
  assert.deepEqual(view(room, 'B').ready, { ids: [], need: [1, 2, 3] });
  assert.equal(view(room, 'B').left, 60000);
  assert.throws(() => send('A', 'deal'), /reading the rules/);
  send('A', 'ready');
  send('B', 'ready');
  send('B', 'ready');
  assert.deepEqual(view(room, 'C').ready.ids, [1, 2]);
  assert.equal(room.state.round, null);
  send('C', 'ready');
  assert.equal(room.state.round.seats.length, 3);
  assert.equal(view(room, 'A').ready, null);
  assert.throws(() => send('B', 'ready'), /Nothing to get ready/);
}

function slowReadersAreReadyAfterAMinute() {
  const room = table(['A', 'B', 'C']);
  Room.act(room, 'A', { type: 'deal' }, all(room));
  assert.equal(Room.tick(room, now + 59999, all(room).online), false);
  assert.equal(Room.tick(room, now + 60000, all(room).online), true);
  assert.equal(room.state.round.seats.length, 3);
}

function awayPlayersDoNotHoldUpTheStart() {
  const room = table(['A', 'B', 'C']);
  Room.act(room, 'A', { type: 'deal' }, all(room));
  ['A', 'B'].forEach((x) => Room.act(room, x, { type: 'ready' }, all(room)));
  assert.equal(room.state.round, null);
  assert.equal(Room.tick(room, now + 200, new Set(['A', 'B'])), true);
  assert.deepEqual(room.state.round.seats.map((x) => x.id), [1, 2]);
}

function startIsCalledOffWhenEveryoneLeaves() {
  const room = table(['A', 'B']);
  Room.act(room, 'A', { type: 'deal' }, all(room));
  Room.tick(room, now + 60000, new Set(['A']));
  assert.equal(room.ready, null);
  assert.equal(room.state.phase, 'lobby');
  assert.equal(room.due, null);
}

function hostCanChangeTheGameWhilePeopleRead() {
  const room = table(['A', 'B']);
  Room.act(room, 'A', { type: 'deal' }, all(room));
  assert.throws(() => act(room, 'B', 'cancel'), /Only the host/);
  act(room, 'A', 'cancel');
  assert.equal(room.ready, null);
  Room.act(room, 'A', { type: 'deal' }, all(room));
  act(room, 'B', 'ready');
  act(room, 'A', 'game', { game: 'muflis' });
  assert.equal(room.ready, null, 'new rules need reading again');
}

function awayPlayersGetTwentySeconds() {
  const room = table(['A', 'B', 'C']);
  act(room, 'A', 'deal');
  const here = new Set(['A', 'C']);
  const from = now + 50000;
  assert.equal(Room.tick(room, from, here), false);
  assert.equal(Room.tick(room, from + 19000, here), false);
  assert.equal(Room.tick(room, from + 19500, all(room).online), false);
  assert.equal(Room.tick(room, from + 21000, here), false, 'coming back starts the count again');
  assert.equal(Room.tick(room, from + 41000, here), true);
  assert.equal(Engine.seatOf(room.state, 2).folded, true);
}

function fuzzRooms() {
  let rounds = 0;
  let shows = 0;
  for (let g = 0; g < 40; g++) {
    const names = 'ABCDEFGHIJ'.slice(0, 2 + (g % 9)).split('');
    const room = table(names, { style: g % 2 ? 'classic' : 'double', stack: 300, sideshowForced: g % 3 !== 0, potLimit: g % 5 ? 0 : 900, maxBlinds: g % 4 });
    for (let step = 0; step < 250; step++) {
      if (!room.state.round) {
        room.members.forEach((m) => { if (room.state.players.find((p) => p.id === m.id).chips < 10) act(room, m.token, 'rebuy', { amount: 300 }); });
        act(room, 'A', 'deal');
        rounds++;
      } else {
        const { round, phase } = room.state;
        const pending = round.pending;
        if (phase === 'showdown' || (pending && pending.stage === 'judge')) { if (phase === 'showdown') shows++; due(room); continue; }
        if (pending) { act(room, room.members.find((m) => m.id === pending.to).token, 'sideshowReply', { accept: Math.random() < 0.6 }); continue; }
        const token = turnToken(room);
        const moves = ['bet', 'bet', 'bet', 'see', 'fold', 'show', 'sideshow'];
        try { act(room, token, moves[Math.floor(Math.random() * moves.length)], { raise: Math.random() < 0.3 }); } catch (e) {
          if (/add up|not at the table|undefined/.test(e.message)) throw e;
        }
      }
      assert.ok(Engine.audit(room.state));
      const r = room.state.round;
      if (r && room.state.phase === 'betting') room.members.forEach((m) => {
        const v = view(room, m.token);
        const text = new Set(JSON.stringify(v).match(/"[2-9TJQKA][SHDC]"/g));
        const may = new Set([v.hand && m.id, ...(v.result ? v.result.ids : [])]);
        Object.entries(room.hands).forEach(([id, hand]) => { if (!may.has(Number(id))) assert.ok(!hand.some((x) => text.has(`"${x}"`)), 'leak'); });
      });
    }
  }
  assert.ok(rounds > 300 && shows > 50, `${rounds} rounds, ${shows} shows`);
}

async function realConnections() {
  const { server, port, hostKey } = await start({ port: 0 });
  const open = async () => {
    const ws = new WebSocket(`ws://localhost:${port}/live`, { headers: { origin: `http://localhost:${port}` } });
    const inbox = [];
    let wake = () => {};
    ws.onmessage = (e) => { inbox.push(JSON.parse(e.data)); wake(); };
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    const next = async (type) => {
      const end = Date.now() + 4000;
      while (Date.now() < end) {
        const i = inbox.findIndex((m) => m.type === type);
        if (i >= 0) return inbox.splice(0, i + 1).pop();
        await new Promise((ok) => { wake = ok; setTimeout(ok, 100); });
      }
      throw new Error(`no ${type} message`);
    };
    return { ws, next, send: (m) => ws.send(JSON.stringify(m)) };
  };
  try {
    const host = await open();
    host.send({ type: 'create', key: 'guess', name: 'Host', settings: RULES });
    assert.match((await host.next('error')).message, /Only the host/);
    host.send({ type: 'create', key: hostKey, name: 'Host', settings: RULES });
    const { room } = await host.next('joined');
    assert.match(room, /^[A-Z2-9]{6}$/);
    const guest = await open();
    guest.send({ type: 'join', room: 'ZZZZZZ', name: 'Guest' });
    assert.match((await guest.next('error')).message, /No room/);
    guest.send({ type: 'join', room: room.toLowerCase(), name: 'Guest' });
    const { token } = await guest.next('joined');
    await guest.next('view');
    host.send({ type: 'deal' });
    let v;
    do v = await guest.next('view'); while (!v.ready);
    host.send({ type: 'ready' });
    guest.send({ type: 'ready' });
    do v = await guest.next('view'); while (!v.state.round);
    assert.equal(v.hand, null);
    guest.send({ type: 'see' });
    do v = await guest.next('view'); while (!v.hand);
    assert.equal(v.hand.cards.length, 3);
    guest.ws.close();
    do v = await host.next('view'); while (!v.away.length);
    const back = await open();
    back.send({ type: 'rejoin', room, token });
    const again = await back.next('view');
    assert.equal(again.state.history.length, 2, 'a fresh connection gets the whole ledger');
    assert.equal(again.hand.cards.length, 3, 'same cards after reconnecting');
    const thief = await open();
    thief.send({ type: 'rejoin', room, token: 'x' });
    assert.match((await thief.next('error')).message, /not found/);
    thief.ws.send('{{{');
    await thief.next('error');
    const pong = new Promise((ok) => { thief.ws.onmessage = (e) => ok(e.data); });
    thief.ws.send('ping');
    assert.equal(await pong, 'pong', 'phones can check that the line is alive');
    const status = async (p) => (await fetch(`http://localhost:${port}${p}`)).status;
    assert.deepEqual(await Promise.all(['/', '/view.js', '/room.js', '/server.js', '/.git/config', '/assets/..%2froom.js', '/assets/'].map(status)), [200, 200, 404, 404, 404, 404, 404]);
    const evil = new WebSocket(`ws://localhost:${port}/live`, { headers: { origin: 'http://evil.test' } });
    await new Promise((ok, no) => { evil.onerror = ok; evil.onopen = () => no(new Error('other sites must not connect')); });
    [host, back, thief].forEach((x) => x.ws.close());
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

async function filesAreSmallAndCached() {
  const { server, port } = await require('./server.js').start({ port: 0 });
  try {
    const url = `http://localhost:${port}/vendor/three.js`;
    const first = await fetch(url);
    assert.equal(first.headers.get('content-encoding'), 'gzip');
    assert.ok((await first.text()).length > 500000, 'the file still arrives whole');
    const again = await fetch(url, { headers: { 'if-none-match': first.headers.get('etag') } });
    assert.equal(again.status, 304);
    assert.equal((await fetch(url, { headers: { 'accept-encoding': 'identity' } })).headers.get('content-encoding'), null);
  } finally { server.closeAllConnections(); server.close(); }
}

function wakesUpWhenSomethingIsDue() {
  const room = Room.create({ id: 'WAKE22', token: 'A', name: 'A', settings: RULES });
  Room.join(room, { token: 'B', name: 'B' });
  assert.equal(Room.wakeAt(room), null, 'nothing to wait for in the lobby');
  const ctx = (tokens, now) => ({ online: new Set(tokens), now });
  Room.act(room, 'A', { type: 'deal' }, ctx(['A', 'B'], 1000));
  assert.equal(Room.wakeAt(room), 61000, 'the reading minute');
  ['A', 'B'].forEach((t) => { if (room.ready) Room.act(room, t, { type: 'ready' }, ctx(['A', 'B'], 2000)); });
  assert.equal(Room.wakeAt(room), 122000, 'a two-minute turn');
  const turn = room.members.find((m) => m.id === room.state.round.turn).token;
  Room.tick(room, 5000, new Set(['A', 'B'].filter((t) => t !== turn)));
  assert.equal(Room.wakeAt(room), 25000, 'an away player gets 20 seconds');
}

const tests = [wakesUpWhenSomethingIsDue, filesAreSmallAndCached, handsRankInOrder, allHandsAppearAtTheRightRate, cardsStayPrivate, sideShowIsOnlyForTheTwoPlayers, showRevealsAndPays, lastPlayerWinsWithoutShowing, slowPlayersPack, lateAndAwayPlayers, brokePlayerCanComeBack, moneyIsYourOwn, turnsLastTwoMinutes, everyoneReadsTheRulesFirst, slowReadersAreReadyAfterAMinute, awayPlayersDoNotHoldUpTheStart, startIsCalledOffWhenEveryoneLeaves, hostCanChangeTheGameWhilePeopleRead, awayPlayersGetTwentySeconds, fuzzRooms, realConnections];
(async () => {
  let failed = 0;
  for (const t of tests) {
    try {
      await t();
      console.log(`ok   ${t.name}`);
    } catch (e) {
      failed++;
      console.log(`FAIL ${t.name}\n     ${e.stack}`);
    }
  }
  process.exit(failed ? 1 : 0);
})();
