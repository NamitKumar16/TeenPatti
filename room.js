// One online table. A room is plain data, holds every player's cards, and must only ever leave the server through viewFor().
const Engine = require('./engine.js');
const Cards = require('./cards.js');
const Games = require('./games.js');

const READY_MS = 60000;
const TURN_MS = 120000;
const AWAY_MS = 20000;
const COMPARE_MS = 15000;
const REVEAL_MS = 15000;
const KHUSH_MS = 7000;
const TALK_MS = 1500;
const TALK = 12;
const THROWS = 6;
const PACK_MS = 5000;
const CHOOSE_MS = 60000;
const JOKER_MS = 20000;
const COBRA_BETS = 2;

const fail = (msg) => { throw new Error(msg); };
const seatOf = (s, id) => s.round && s.round.seats.find((x) => x.id === id);

const COUNTED = ['bet', 'sideshow', 'ante'];

function apply(room, action) {
  const before = room.state.round;
  room.state = { ...Engine.dispatch(room.state, action), undo: [] };
  room.cue = action;
  const { round, last } = room.state;
  if (before && COUNTED.includes(action.type)) room.turns[before.turn]++;
  if (before && !round) {
    const [id] = last.winners;
    room.streak = last.winners.length > 1 ? null : { id, n: room.streak && room.streak.id === id ? room.streak.n + 1 : 1 };
  }
  const { packed, packPicks } = Games.get(room.game.id);
  if (!before || !round) return;
  const out = round.seats.filter((x) => x.folded && !before.seats.find((y) => y.id === x.id).folded);
  if (packPicks && out.length && room.state.phase === 'betting') room.picking = { kind: 'joker', need: [out[0].id], ids: {} };
  if (!packed) return;
  out.forEach(({ id }) => {
    room.game = { ...room.game, open: packed(room.game.open, room.hands[id], room.secret && room.secret[id]) };
  });
}

function create({ id, token, name, settings }) {
  const room = { id, host: token, members: [], state: { ...Engine.fresh(), phase: 'lobby' }, hands: {}, game: { id: 'normal', open: [] }, secret: null, next: 'normal', ready: null, turns: {}, khush: null, match: null, picking: null, gifts: null, shown: [], seen: [], said: {}, streak: null, cue: null, due: null, gone: null };
  apply(room, { type: 'settings', settings });
  join(room, { token, name });
  return room;
}

function join(room, { token, name }) {
  if (room.members.length >= Engine.MAX_PLAYERS) fail(`This room is full. It seats ${Engine.MAX_PLAYERS}.`);
  const clean = String(name || '').trim().slice(0, 20);
  if (!clean) fail('Enter your name.');
  if (room.members.some((m) => m.name.toLowerCase() === clean.toLowerCase())) fail(`${clean} is already in this room. Pick another name.`);
  const member = { token, name: clean, id: null, away: false };
  if (room.state.phase === 'lobby') seat(room, member);
  room.members.push(member);
  return member;
}

function seat(room, member) {
  apply(room, { type: 'addPlayer', name: member.name });
  member.id = room.state.players.at(-1).id;
}

function gather(room, online) {
  if (room.state.phase !== 'lobby') fail('Finish the round first.');
  const next = structuredClone(room);
  next.members.filter((m) => m.id === null).forEach((m) => seat(next, m));
  next.members.forEach((m) => {
    const here = online.has(m.token);
    const { sitting } = next.state.players.find((p) => p.id === m.id);
    const stays = m.flip ? !sitting : sitting || m.away;
    const want = here && stays;
    m.away = !here && stays;
    m.flip = false;
    if (want !== sitting) apply(next, { type: 'sit', id: m.id });
  });
  const game = Games.get(next.next);
  const playing = playersFor(next).length;
  if (playing > game.max) fail(`${game.name} seats ${game.max} players at most. Pick another game or ask someone to sit out.`);
  return next;
}

const playersFor = (room) => room.state.players.filter((p) => p.sitting && p.chips >= Games.entry(room.next, room.state.settings)).map((p) => p.id);

function readers(room, online) {
  const here = new Set(room.members.filter((m) => online.has(m.token)).map((m) => m.id));
  return playersFor(room).filter((id) => here.has(id));
}

function call(room, online) {
  if (room.ready) fail('Everyone is reading the rules.');
  const next = gather(room, online);
  Engine.dispatch(next.state, { type: 'startRound', rules: Games.rules(next.next, next.state.settings) });
  next.ready = { ids: [], n: next.state.roundNo + 1 };
  next.cue = { type: 'ready' };
  Object.assign(room, next);
}

function deal(room, online) {
  const next = gather(room, online);
  const game = Games.get(next.next);
  Object.assign(next, { ready: null, hands: {}, shown: [], seen: [], turns: {}, secret: null, khush: null, match: null, picking: null, gifts: null, game: { id: game.id, open: [] } });
  apply(next, { type: 'startRound', rules: Games.rules(game.id, next.state.settings) });
  const ids = next.state.round.seats.map((x) => x.id);
  ids.forEach((id) => { next.turns[id] = 0; });
  if (game.lives) {
    next.khush = { n: 0, dealer: next.state.dealerId, lives: Object.fromEntries(ids.map((id) => [id, game.lives])), deck: [], lost: undefined };
    dealOne(next);
  } else if (game.match) dealMatch(next, 1, Object.fromEntries(ids.map((id) => [id, ''])));
  else {
    const deck = Games.deck(game.id);
    ids.forEach((id) => { next.hands[id] = deck.splice(0, game.cards); });
    const { secret, ...info } = Games.setUp(game.id, deck, ids.map((id) => next.hands[id]));
    next.game = { id: game.id, ...info };
    next.secret = !secret ? null : game.packed ? Object.fromEntries(ids.map((id, i) => [id, secret[i]])) : secret;
    if (game.choose) next.picking = { kind: game.choose, need: ids, ids: {} };
  }
  Object.assign(room, next);
}

function startIfReady(room, online) {
  if (!readers(room, online).every((id) => room.ready.ids.includes(id))) return false;
  deal(room, online);
  return true;
}

// Khush Na Khush: one card each, in turn, until one player has lives left.
const nameOf = (room, id) => room.state.players.find((p) => p.id === id).name;

function nextIn(room, id) {
  const { seats } = room.state.round;
  const at = seats.findIndex((x) => x.id === id);
  return [...seats.slice(at + 1), ...seats.slice(0, at)].find((x) => !x.folded).id;
}

function dealOne(room) {
  const k = room.khush;
  k.n++;
  k.lost = undefined;
  k.deck = Games.deck('khush');
  room.shown = [];
  room.seen = [];
  room.hands = Object.fromEntries(Engine.live(room.state).map((x) => [x.id, [k.deck.pop()]]));
  room.state = { ...Engine.dispatch(room.state, { type: 'turn', id: nextIn(room, k.dealer) }), undo: [] };
}

function khushMove(room, swap) {
  const k = room.khush;
  const { turn } = room.state.round;
  const me = nameOf(room, turn);
  const last = turn === k.dealer;
  const to = last ? turn : nextIn(room, turn);
  let text = `${me} is khush and keeps the card`;
  let ok = true;
  if (swap && last) {
    const card = k.deck.pop();
    text = card[0] === 'K' ? `The deck showed a King, so ${me} keeps the old card` : `${me} swapped with the deck`;
    ok = card[0] !== 'K';
    if (ok) room.hands[turn] = [card];
  } else if (swap) {
    text = room.hands[to][0][0] === 'K' ? `${nameOf(room, to)} has a King and refused ${me}` : `${me} swapped with ${nameOf(room, to)}`;
    ok = room.hands[to][0][0] !== 'K';
    if (ok) [room.hands[turn], room.hands[to]] = [room.hands[to], room.hands[turn]];
  }
  apply(room, { type: 'turn', id: to, text });
  const cue = { type: swap ? 'swap' : 'keep', id: turn, to: last ? null : to, ok };
  room.cue = cue;
  if (!last) return;
  const ids = Engine.live(room.state).map((x) => x.id);
  room.shown = ids;
  const alone = ids.filter((id) => ids.every((x) => x === id || room.hands[x][0][0] !== room.hands[id][0][0]));
  k.lost = alone.length ? alone.reduce((a, b) => (versus(room, a, b) < 0 ? a : b)) : null;
  if (k.lost === null) return;
  k.lives[k.lost]--;
  apply(room, { type: 'life', id: k.lost, amount: Games.lifeCost(room.state.settings), out: !k.lives[k.lost] });
  room.cue = { ...cue, lost: k.lost, out: !k.lives[k.lost] };
}

// Mahalaxmi: Jack, Queen and King Little in turn, one pot, until a player has won all three.
const littleName = (letter) => `${Cards.word(Cards.rank(letter))} Little`;

function dealMatch(room, n, won) {
  const little = 'JQK'[(n - 1) % 3];
  const deck = Games.deck('laxmi');
  room.match = { n, little, won, final: room.state.phase === 'showdown' };
  room.game = { id: 'laxmi', open: [], little };
  room.hands = Object.fromEntries(room.state.round.seats.map((x) => [x.id, deck.splice(0, 3)]));
  room.shown = [];
  room.seen = [];
}

const takersOf = ({ match }, winners) => (match.final ? winners : winners.filter((id) => new Set(match.won[id] + match.little).size === 3));

function settleMatch(room) {
  const { n, little, won } = room.match;
  const { winners } = winnersOf(room);
  const takers = takersOf(room, winners);
  if (takers.length) {
    apply(room, { type: 'award', winners: takers });
    room.match = null;
    return;
  }
  const { showdown, turn } = room.state.round;
  const next = Object.fromEntries(Object.entries(won).map(([id, got]) => [id, winners.includes(Number(id)) && !got.includes(little) ? got + little : got]));
  const names = winners.map((id) => nameOf(room, id)).join(' and ');
  apply(room, { type: 'carry', text: `${names} won ${littleName(little)}. The pot stays for ${littleName('JQK'[n % 3])}` });
  dealMatch(room, n + 1, next);
  room.cue = { type: 'little', ids: winners, little, out: showdown.reason === 'last' ? turn : null };
}

const infoOf = (room, id) => (room.gifts && room.gifts[id]) || room.game;
const versus = (room, a, b) => Games.compare(room.game.id, room.hands[a], room.hands[b], infoOf(room, a), infoOf(room, b));
const whyOf = (room, a, b) => Games.why(room.game.id, room.hands[a], room.hands[b], infoOf(room, a), infoOf(room, b));

// Some games stop for a choice: a joker to give, a swap, or a new joker from whoever packed.
const CHOICES = {
  gift: { ok: (room, id, value) => room.hands[id].includes(value) || fail('Pick one of your own cards.'), none: (room, id) => room.hands[id][Cards.below(room.hands[id].length)] },
  swap: { ok: (room, id, value) => ['yes', 'no'].includes(value) || fail('Swap or keep?'), none: () => 'no' },
  joker: { ok: (room, id, value) => (typeof value === 'string' && value.length === 1 && Cards.RANKS.includes(value)) || fail('Pick a number for the joker.'), none: () => Cards.RANKS[Cards.below(Cards.RANKS.length)] },
};

function choose(room) {
  const { kind, need, ids } = room.picking;
  const chosen = (id) => ids[id] ?? CHOICES[kind].none(room, id);
  room.picking = null;
  if (kind === 'gift') {
    room.gifts = Object.fromEntries(need.map((id) => [nextIn(room, id), { open: [`${chosen(id)[0]}X`] }]));
    apply(room, { type: 'drop', ids: [], news: 'Jokers are out', text: 'Everyone has a joker from the player before them' });
  } else if (kind === 'joker') {
    const value = chosen(need[0]);
    room.game = { ...room.game, open: [`${value}X`] };
    apply(room, { type: 'drop', ids: [], id: need[0], news: `Joker is ${value === 'T' ? '10' : value}`, text: `${nameOf(room, need[0])} packed and made every ${Cards.word(Cards.rank(value))} a joker` });
  } else {
    const { turn } = room.state.round;
    const from = need.indexOf(turn);
    const swaps = [...need.slice(from), ...need.slice(0, from)].filter((id) => chosen(id) === 'yes');
    swaps.forEach((id) => {
      const to = nextIn(room, id);
      const [a, b] = [id, to].map((x) => Cards.below(room.hands[x].length));
      const [mine, theirs] = [room.hands[id][a], room.hands[to][b]];
      room.hands[id] = room.hands[id].with(a, theirs);
      room.hands[to] = room.hands[to].with(b, mine);
    });
    apply(room, { type: 'drop', ids: [], swaps: swaps.map((id) => [id, nextIn(room, id)]), news: 'Nobody swapped', text: swaps.length ? swaps.map((id) => `${nameOf(room, id)} swapped with ${nameOf(room, nextIn(room, id))}`).join(', ') : 'Nobody swapped' });
  }
}

function chooseIfReady(room, online) {
  const { need, ids } = room.picking;
  if (!need.every((id) => id in ids || !online.has(room.members.find((m) => m.id === id).token))) return false;
  choose(room);
  return true;
}

function winnersOf(room) {
  const { showdown, turn } = room.state.round;
  const { live } = showdown.pots[showdown.idx];
  const top = (sign) => {
    const best = live.reduce((held, id) => (versus(room, id, held) * sign > 0 ? id : held));
    const tied = live.filter((id) => versus(room, id, best) === 0);
    return showdown.reason === 'show' && tied.length > 1 ? tied.filter((id) => id !== turn) : tied;
  };
  const parts = Games.get(room.game.id).split ? [top(1), top(-1)] : [top(1)];
  return { winners: parts.flat(), parts };
}

const stuck = (room, id) => seatOf(room.state, id).status === 'seen' && !!room.hands[id] && Games.mustPack(room.game.id, room.hands[id], room.game);
const mustAdd = (room) => room.turns[room.state.round.turn] < (Games.get(room.game.id).laps || 0);

function push(room, card, side) {
  const { turn } = room.state.round;
  const { open } = room.game;
  room.hands[turn] = room.hands[turn].filter((x) => x !== card);
  room.game = { ...room.game, open: side === 'right' ? [...open.slice(1), card] : [card, ...open.slice(0, -1)] };
  apply(room, { type: 'ante', text: `added ${card[0] === 'T' ? '10' : card[0]}${{ S: '♠', H: '♥', D: '♦', C: '♣' }[card[1]]} on the ${side}` });
}

function openNext(room) {
  const { round, phase } = room.state;
  if (!round || phase !== 'betting' || round.pending || !Games.get(room.game.id).burst || room.game.open.length > 2) return;
  const laps = Math.min(...round.seats.filter((x) => !x.folded && !x.allIn).map((x) => room.turns[x.id]));
  if (laps < room.game.open.length || laps === Infinity) return;
  const card = room.secret.shift();
  room.game = { ...room.game, open: [...room.game.open, card] };
  const word = Cards.word(Cards.rank(card));
  if (room.game.open.length === 2) {
    apply(room, { type: 'drop', ids: [], news: 'New jokers', text: `${{ S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' }[card[1]]} are jokers now` });
    return;
  }
  const live = Engine.live(room.state).map((x) => x.id);
  const hit = live.filter((id) => room.hands[id].some((x) => x[0] === card[0]));
  const ids = hit.length === live.length ? [] : hit;
  const names = ids.map((id) => nameOf(room, id)).join(', ');
  apply(room, { type: 'drop', ids, news: `Burst card ${card[0] === 'T' ? '10' : card[0]}`, text: `The burst card is ${word}. ${names ? `${names} burst` : hit.length ? 'Everyone has one, so nobody is out' : 'Nobody is out'}` });
}

function sideshowResult(room) {
  const { from, to } = room.state.round.pending;
  const by = versus(room, from, to);
  const loser = by > 0 ? to : from;
  const winner = by > 0 ? from : to;
  const why = whyOf(room, winner, loser);
  return { kind: 'sideshow', ids: [from, to], winners: [winner], loser, why: by ? why : `${why.slice(0, -1)}, so ${nameOf(room, from)}, who asked, packs.` };
}

function showResult(room) {
  const { showdown, turn } = room.state.round;
  const { live, amount } = showdown.pots[showdown.idx];
  const { winners, parts } = winnersOf(room);
  const others = live.filter((id) => !winners.includes(id));
  const called = (id) => faceUp(room, id).name;
  let why;
  if (parts.length > 1) why = `${parts[0].map((id) => nameOf(room, id)).join(' and ')} ${parts[0].length > 1 ? 'take' : 'takes'} the high half with ${called(parts[0][0])}. ${parts[1].map((id) => nameOf(room, id)).join(' and ')} ${parts[1].length > 1 ? 'take' : 'takes'} the low half with ${called(parts[1][0])}.`;
  else if (!others.length) why = `Everyone has ${called(winners[0])}, so the pot is shared.`;
  else {
    const second = others.reduce((a, b) => (versus(room, b, a) > 0 ? b : a));
    why = whyOf(room, winners[0], second);
    if (!versus(room, winners[0], second)) why = `${why.slice(0, -1)}, so ${nameOf(room, turn)}, who asked for the show, loses.`;
    else if (winners.length > 1) why += ' Equal hands share the pot.';
  }
  return { kind: 'show', ids: live, winners, amount, why, ...(room.match && { little: room.match.little, takes: takersOf(room, winners).length > 0 }) };
}

function resultOf(room) {
  const { round, phase } = room.state;
  if (!round) return null;
  if (phase === 'showdown') return showResult(room);
  return round.pending && round.pending.stage === 'judge' ? sideshowResult(room) : null;
}

const watching = (room, online) => {
  const { round, phase } = room.state;
  const ids = phase === 'showdown' ? round.seats.map((x) => x.id) : [round.pending.from, round.pending.to];
  return room.members.filter((m) => ids.includes(m.id) && online.has(m.token)).map((m) => m.id);
};

function schedule(room, now) {
  openNext(room);
  if (room.match && room.state.phase === 'showdown' && room.state.round.showdown.pots[0].live.length === 1) settleMatch(room);
  const { state } = room;
  const r = state.round;
  const part = room.match ? `:${room.match.n}` : '';
  const wait = (key, ms) => { if (!room.due || room.due.key !== key) { room.due = { key, at: now + ms }; room.seen = []; room.gone = null; } };
  if (!r) {
    if (room.ready) wait(`ready:${room.ready.n}`, READY_MS);
    else room.due = null;
    return;
  }
  if (state.phase === 'showdown') {
    room.shown = [...new Set(r.showdown.pots.flatMap((p) => p.live))];
    wait(`show:${r.n}:${r.showdown.idx}${part}`, REVEAL_MS);
    return;
  }
  if (room.picking) {
    wait(`pick:${r.n}:${room.picking.kind}:${room.picking.need[0]}`, room.picking.kind === 'joker' ? JOKER_MS : CHOOSE_MS);
    return;
  }
  if (room.khush) {
    const open = room.khush.lost !== undefined;
    wait(`khush:${r.n}:${room.khush.n}:${open || r.turn}`, open ? KHUSH_MS : TURN_MS);
    return;
  }
  const comparing = r.pending && r.pending.stage === 'judge';
  const pack = !comparing && !r.pending && stuck(room, r.turn);
  wait(`${r.n}:${r.turn}:${r.pending ? r.pending.stage : ''}:${seatOf(state, r.turn).paid}:${pack}${part}`, comparing ? COMPARE_MS : pack ? PACK_MS : TURN_MS);
}

function bet(room, { raise }) {
  apply(room, { type: 'bet', raise: raise === true });
  const r = room.state.round;
  if (room.state.phase === 'betting' && r.rules.cobra && r.seats.every((x) => x.allIn || x.blinds >= COBRA_BETS)) room.state = { ...Engine.dispatch(room.state, { type: 'reveal' }), undo: [] };
}

function awayTooLong(room, now, online) {
  const { round, phase } = room.state;
  if (phase !== 'betting' || room.picking || (room.khush && room.khush.lost !== undefined)) return false;
  const who = round.pending ? round.pending.to : round.turn;
  if (online.has(room.members.find((m) => m.id === who).token)) { room.gone = null; return false; }
  room.gone ||= now;
  return now - room.gone >= AWAY_MS;
}

const wakeAt = (room) => (room.due ? Math.min(room.due.at, room.gone ? room.gone + AWAY_MS : Infinity) : null);

function tick(room, now, online) {
  if (!room.due) return false;
  if (room.ready) {
    try {
      if (now >= room.due.at) deal(room, online);
      else if (!startIfReady(room, online)) return false;
    } catch { Object.assign(room, { ready: null, cue: null }); }
    schedule(room, now);
    return true;
  }
  if (room.picking && now < room.due.at) {
    if (!chooseIfReady(room, online)) return false;
  } else if (now < room.due.at && !awayTooLong(room, now, online)) return false;
  else moveOn(room);
  schedule(room, now);
  return true;
}

function moveOn(room) {
  const { round, phase } = room.state;
  if (room.picking) choose(room);
  else if (phase === 'showdown' && room.match) settleMatch(room);
  else if (phase === 'showdown') apply(room, { type: 'award', ...winnersOf(room) });
  else if (round.pending && round.pending.stage === 'judge') apply(room, { type: 'sideshowResult', loser: sideshowResult(room).loser });
  else if (round.pending) apply(room, { type: 'sideshowReply', accept: false });
  else if (room.khush && room.khush.lost !== undefined) {
    room.khush.dealer = nextIn(room, room.khush.dealer);
    dealOne(room);
    room.cue = { type: 'startRound' };
  } else if (room.khush) khushMove(room, false);
  else if (mustAdd(room)) push(room, room.hands[round.turn].reduce((a, b) => (Cards.rank(b) < Cards.rank(a) ? b : a)), 'right');
  else if (round.rules.cobra) bet(room, {});
  else apply(room, { type: 'fold' });
}

const MOVES = {
  fold: () => ({ type: 'fold' }),
  show: () => ({ type: 'show' }),
  sideshow: () => ({ type: 'sideshow' }),
};

const OWN = {
  see: (msg, id) => ({ type: 'see', id }),
  rebuy: (msg, id) => ({ type: 'rebuy', id, amount: msg.amount }),
  lend: (msg, id) => ({ type: 'borrow', from: id, to: Number(msg.to), amount: msg.amount }),
  repay: (msg, id) => ({ type: 'repay', from: id, to: Number(msg.to), amount: msg.amount }),
};

function act(room, token, msg, { online, now }) {
  const me = room.members.find((m) => m.token === token) || fail('Join the room first.');
  const { round, phase } = room.state;
  const type = String(msg.type);
  const myTurn = phase === 'betting' && round.turn === me.id && !round.pending && !(room.khush && room.khush.lost !== undefined);
  if (type === 'sit' && (msg.who !== undefined || me.id !== null)) {
    const who = msg.who === undefined ? me.id : msg.who;
    if (who !== me.id && token !== room.host) fail('Only the host can sit someone else out.');
    const member = room.members.find((m) => m.id !== null && m.id === who) || fail('That player is not at the table.');
    if (round) { member.flip = !member.flip; room.cue = { type }; }
    else { member.away = false; apply(room, { type, id: who }); }
  } else if (type === 'deal' || type === 'settings' || type === 'game' || type === 'cancel') {
    if (token !== room.host) fail('Only the host can do that.');
    if (type !== 'deal') room.ready = null;
    if (type === 'deal') call(room, online);
    else if (type === 'cancel') room.cue = { type };
    else if (type === 'game') {
      if (!Games.list.some((g) => g.id === msg.game)) fail('Pick a game from the list.');
      room.next = msg.game;
      room.cue = { type };
    }
    else apply(room, { type, settings: Object(msg.settings) });
  } else if (me.id === null) fail('You join from the next round.');
  else if (type === 'ready') {
    if (!room.ready) fail('Nothing to get ready for yet.');
    room.ready.ids = [...new Set([...room.ready.ids, me.id])];
    room.cue = { type };
    startIfReady(room, online);
  } else if (type === 'ok') {
    if (!resultOf(room) || !watching(room, online).includes(me.id)) fail('Nothing to close.');
    room.seen = [...new Set([...room.seen, me.id])];
    room.cue = null;
    if (watching(room, online).every((id) => room.seen.includes(id))) moveOn(room);
  } else if (type === 'say') {
    if (!Number.isInteger(msg.n) || msg.n < 0 || msg.n >= TALK) fail('Pick something from the list.');
    if (me.id in room.said && now - room.said[me.id] < TALK_MS) fail('Give it a moment.');
    room.said[me.id] = now;
    return { type: 'said', id: me.id, n: msg.n };
  } else if (type === 'throw') {
    if (!Number.isInteger(msg.n) || msg.n < 0 || msg.n >= THROWS) fail('Pick something from the list.');
    if (!room.state.players.some((p) => p.id === msg.to)) fail('That player is not at the table.');
    if (msg.to === me.id) fail('Throw it at someone else.');
    if (me.id in room.said && now - room.said[me.id] < TALK_MS) fail('Give it a moment.');
    room.said[me.id] = now;
    return { type: 'thrown', from: me.id, to: msg.to, n: msg.n };
  } else if (type === 'pick') {
    const { kind, need, ids } = room.picking || fail('Nothing to choose now.');
    if (!need.includes(me.id)) fail('You are not choosing now.');
    if (me.id in ids) fail('You have already chosen.');
    CHOICES[kind].ok(room, me.id, msg.value);
    ids[me.id] = msg.value;
    room.cue = { type };
    chooseIfReady(room, online);
  } else if (type === 'keep' || type === 'swap') {
    if (!room.khush) fail('That is only for Khush Na Khush.');
    if (!myTurn) fail('It is not your turn.');
    khushMove(room, type === 'swap');
  } else if (type === 'push') {
    if (!myTurn) fail('It is not your turn.');
    if (!mustAdd(room)) fail('The compulsory rounds are already over.');
    if (!room.hands[me.id].includes(msg.card)) fail('Pick one of your own cards.');
    push(room, msg.card, msg.side === 'left' ? 'left' : 'right');
  }
  else if (round && round.rules.cobra && type === 'see') fail('You can’t look at your own card in Cobra.');
  else if (type === 'bet' || Object.hasOwn(MOVES, type)) {
    if (room.khush) fail('In Khush Na Khush you keep your card or swap it.');
    if (room.picking) fail('Someone is still choosing.');
    if (!myTurn) fail('It is not your turn.');
    if (mustAdd(room)) fail('Add a card to the row first.');
    if (type === 'fold' && round.rules.cobra) fail('Nobody packs in Cobra.');
    if (type !== 'fold' && stuck(room, me.id)) fail(room.game.id === 'pairs' ? 'You have no pair, so you must pack.' : room.game.id === 'bust' ? 'You hold the bust card, so you must pack.' : 'You are over 21, so you must pack.');
    if (type === 'bet') bet(room, msg);
    else apply(room, MOVES[type](msg));
  } else if (type === 'sideshowReply') {
    if (!round || !round.pending || round.pending.to !== me.id) fail('No side show is waiting for you.');
    apply(room, { type, accept: msg.accept === true });
  } else if (Object.hasOwn(OWN, type)) apply(room, OWN[type](msg, me.id));
  else fail('Unknown move.');
  schedule(room, now);
  return null;
}

function faceUp(room, id) {
  const cards = room.hands[id];
  const { name, wild, used } = Games.hand(room.game.id, cards, infoOf(room, id));
  return { cards, name, wild, used, ...(room.gifts && { joker: room.gifts[id].open[0][0] }) };
}

function viewFor(room, token, { online, now }) {
  const me = room.members.find((m) => m.token === token);
  const { undo, draft, ...state } = room.state;
  const { round } = state;
  const mine = round && seatOf(state, me.id);
  const canLook = room.hands[me.id] && (round ? mine && (mine.status === 'seen' || room.shown.includes(me.id)) : true);
  const forehead = round && Games.get(room.game.id).forehead;
  const cardsOf = (id) => {
    const cards = room.hands[id];
    if (!round || room.shown.includes(id) || cards.length < 2 || (id === me.id && stuck(room, id))) return faceUp(room, id);
    if (!forehead) return { cards, name: '', wild: [] };
    return id === me.id ? { cards: cards.slice(0, 1), name: '', wild: [], hidden: 2 } : { cards: cards.slice(1), name: '', wild: [] };
  };
  const open = forehead ? round.seats.filter((x) => room.shown.includes(x.id) || (x.id !== me.id && !x.folded)).map((x) => x.id) : round && round.rules.cobra ? round.seats.map((x) => x.id).filter((id) => id !== me.id || room.shown.includes(id)) : room.shown;
  const found = resultOf(room);
  const result = found && (found.kind === 'show' || found.ids.includes(me.id)) ? { ...found, hands: Object.fromEntries(found.ids.map((id) => [id, faceUp(room, id)])), seen: room.seen, need: watching(room, online) } : null;
  const k = room.khush;
  return {
    type: 'view',
    room: room.id,
    me: me.id,
    host: room.members.find((m) => m.token === room.host).name,
    isHost: token === room.host,
    waiting: room.members.filter((m) => m.id === null).map((m) => m.name),
    flips: room.members.filter((m) => m.flip).map((m) => m.id),
    away: room.members.filter((m) => !online.has(m.token)).map((m) => m.id),
    state,
    cue: room.cue,
    game: { ...room.game, ...(me.id !== null && infoOf(room, me.id)), next: room.next },
    picking: room.picking && { kind: room.picking.kind, need: room.picking.need, done: Object.keys(room.picking.ids).map(Number), to: room.picking.kind !== 'joker' && room.picking.need.includes(me.id) ? nextIn(room, me.id) : null },
    ready: room.ready && { ids: room.ready.ids, need: readers(room, online) },
    lap: round && state.phase === 'betting' && mustAdd(room) ? room.turns[round.turn] + 1 : null,
    match: room.match,
    khush: k && { n: k.n, dealer: k.dealer, lives: k.lives, lost: k.lost, open: k.lost !== undefined, to: round && round.turn !== k.dealer && k.lost === undefined ? nextIn(room, round.turn) : null },
    result,
    streak: room.streak,
    mustPack: !!(round && mine && !mine.folded && stuck(room, me.id)),
    hand: canLook ? cardsOf(me.id) : null,
    hands: Object.fromEntries(open.map((id) => [id, cardsOf(id)])),
    left: room.due ? Math.max(0, room.due.at - now) : null,
  };
}

module.exports = { wakeAt, create, join, act, tick, viewFor, TURN_MS, READY_MS };
