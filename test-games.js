const assert = require('node:assert');
const Games = require('./games.js');
const Room = require('./room.js');
const Engine = require('./engine.js');

const c = (text) => text.split(' ').filter(Boolean);
const name = (game, hand, open = '') => Games.hand(game, c(hand), { open: c(open) }).name;
const beats = (game, a, b, open = '', extra = {}) => {
  const info = { open: c(open), ...extra };
  assert.ok(Games.compare(game, c(a), c(b), info) > 0, `${game}: ${a} should beat ${b}`);
  assert.ok(Games.compare(game, c(b), c(a), info) < 0, `${game}: ${b} should lose to ${a}`);
};

const examples = {
  muflis: () => {
    beats('muflis', '2S 3H 5D', '2S 2H 3D');
    beats('muflis', 'AS KH JD', 'AS AH AD');
    beats('muflis', '2S 3H 5D', '2C 4H 5S');
  },
  ak47: () => {
    assert.equal(name('ak47', 'AS KH 9D'), 'Trail of 9s');
    assert.equal(name('ak47', '4S 7H KD'), 'Trail of Aces');
    assert.equal(name('ak47', '4S 9H 9D'), 'Trail of 9s');
    beats('ak47', '9S 9H 9D', '9C 4H 7D');
  },
  love: () => assert.equal(name('love', '9S 2H QD'), 'Trail of Queens'),
  joker: () => {
    assert.equal(name('joker', 'AH KH 8D', '8C'), 'Pure sequence A-K-Q');
    beats('joker', '5S 5C 8H', 'AH KH 8D', '8C');
  },
  marriage: () => {
    assert.equal(name('marriage', '6D TC JC', '7S'), 'Pure sequence Q-J-10');
    beats('marriage', '8H 8C 2S', '6D TC JC', '7S');
    assert.equal(name('marriage', 'KS 2H 9D', 'AS'), 'Trail of 9s');
  },
  middle: () => {
    beats('middle', 'AH 5C 6D', '4S QD QC', '3C 7D');
    assert.equal(name('middle', '3S 7H 9D', '3C 7D'), '9 high');
  },
  lowest: () => {
    assert.equal(name('lowest', '4S 4H KD'), 'Trail of Kings');
    assert.equal(name('lowest', '4S KS QS'), 'Pure sequence A-K-Q');
  },
  highest: () => assert.equal(name('highest', 'KS 5H 5D'), 'Trail of 5s'),
  kinglittle: () => {
    assert.equal(name('kinglittle', 'KS 9D 4C'), 'Trail of 9s');
    assert.equal(name('kinglittle', 'QH JH 3S'), 'Pure sequence K-Q-J');
    beats('kinglittle', 'KS 9D 4C', 'QH JH 3S');
  },
  lallan: () => {
    assert.equal(name('lallan', '9H 9D 2S'), 'Trail of 9s');
    assert.equal(name('lallan', '9H 9D 2H'), 'Pair of 9s');
  },
  oddeven: () => {
    assert.equal(Games.hand('oddeven', c('AS JH 8D'), { open: [], parity: 1 }).name, 'Trail of 8s');
    assert.equal(Games.hand('oddeven', c('QS TH 9D'), { open: [], parity: 0 }).name, 'Trail of 9s');
    assert.equal(Games.hand('oddeven', c('QS TH 9D'), { open: [], parity: 1 }).name, 'Sequence Q-J-10');
  },
  c888: () => {
    assert.equal(name('c888', '8S 9D KC'), '890');
    beats('c888', '8S 9D KC', '8H 8D 5C');
    beats('c888', '8S 8D 7C', '8H 8C 9D');
    assert.equal(name('c999', 'TS AD 9C'), '910');
    beats('c555', '5S 5D 4C', '5H 5C 6D');
  },
  assume: () => {
    assert.equal(name('assume', '7H 9H'), 'Pure sequence 9-8-7');
    beats('assume', 'QS QD', '7H 9H');
    beats('assume', 'AS KS', 'KD 9D');
    assert.equal(Games.compare('assume', c('7H 9H'), c('7S 9S'), { open: [] }), 0);
    assert.equal(Games.compare('assume', c('AS 9S'), c('KD 9D'), { open: [] }), 0, 'you cannot imagine a card you already hold');
  },
  kissing: () => {
    assert.equal(name('kissing', '7S 7D 4C 5H QS'), 'Trail of Queens');
    assert.equal(name('kissing', '2S 2H 9D 9C KH'), 'Trail of Kings', 'both pairs can become jokers');
    assert.equal(name('kissing', 'KS AD 4C 7H TC'), 'Ace high', 'K-A makes no joker');
    assert.equal(name('kissing', 'AS 2H 7D 9C JH'), 'Trail of Jacks', 'A-2 runs and 7-9 jumps');
  },
  pairs: () => {
    assert.equal(name('pairs', '5S 5D 9C 9H KS QS 3D'), 'Trail of Kings');
    assert.equal(name('pairs', 'AS AH JC TC 7D 4H 2S'), 'Pure sequence Q-J-10');
    beats('pairs', '5S 5D 9C 9H KS QS 3D', 'AS AH JC TC 7D 4H 2S');
    assert.equal(Games.mustPack('pairs', c('2S 4D 6C 8H TS QS 3D')), true);
    beats('pairs', '2S 2D 4C 6H 8S TS QD', 'JD 6H 3D 7S 8D 2D 5C');
    assert.equal(name('pairs', 'JD 6H 3D 7S 8D 2D 5C'), 'No pair');
    assert.equal(Games.mustPack('pairs', c('2S 2D 6C 8H TS QS 3D')), false);
  },
  total: () => {
    assert.equal(name('total', '8D 5S 3C KH 2S', '8C'), 'Trail of Kings');
    beats('total', '8D 5S 3C KH 2S', '6C 2D QS QH 9C', '8C');
  },
  discard: () => assert.equal(name('discard', 'KS KH 2D KC'), 'Trail of Kings'),
  cobra: () => {
    beats('cobra', 'KS', 'QH');
    beats('cobra', 'AS', 'KH');
    assert.equal(name('cobra', '7S'), '7');
  },
  burst21: () => {
    assert.equal(name('burst21', 'KS 7H 4D'), '21');
    assert.equal(name('burst21', 'AS KH QD'), '21', 'an ace drops to 1 when 11 is too much');
    assert.equal(name('burst21', 'AS AH 9D'), '21');
    assert.equal(name('burst21', 'AS 7H 2D'), '20');
    assert.equal(name('burst21', 'KS QH 2D'), 'Burst, 22');
    beats('burst21', 'KS 7H 3D', '9S 8H 2D');
    beats('burst21', '2S 3H 2D', 'KS QH 2D');
    assert.equal(Games.compare('burst21', c('KS 7H 3D'), c('QS 6H 4D'), { open: [] }), 0);
    assert.equal(Games.mustPack('burst21', c('KS QH 2D')), true);
    assert.equal(Games.mustPack('burst21', c('KS QH AD')), false);
  },
  jacks: () => {
    assert.equal(name('jacks', 'JH 9S 9D'), 'Trail of 9s');
    assert.equal(name('jacks', 'JC 9S 9D'), 'Pair of 9s');
  },
  faceoff: () => beats('faceoff', 'AS KS QS', 'KH KD TC'),
  packjack: () => assert.equal(name('packjack', '5S 9H 9D', '5C 6D KH'), 'Trail of 9s'),
  waterfall: () => {
    assert.equal(name('waterfall', '5S 9H QD', '5C 9D 2H'), 'Pair of Queens', 'only one column counts');
    assert.equal(name('waterfall', '5S 9H QD', '5C KD 2H 9C 3D 4H'), 'Trail of Queens');
  },
  signal: () => {
    assert.equal(name('signal', '5S 9H QD', '5C 9D 2H'), 'Pair of Queens', 'only the black card gives jokers');
    assert.equal(name('signal', '5S 9H QD', '5C 9S 2H'), 'Trail of Queens', '2 black and 1 red: both black lines count');
    assert.equal(name('signal', '5S 9H 9C', '5H 9D 2H'), 'Pair of 9s', 'all red: no jokers');
    assert.equal(name('signal', '5S 9H 9C', '5C 7S 2H 4H 3H 2S'), 'Pair of 9s', 'a red card on top switches the line off');
    assert.equal(name('signal', '2D 9H 9C', '5C 7S 2H 4H 3H 2S'), 'Trail of 9s', 'and a black one switches it on');
  },
  laxmi: () => {
    const hand = (cards, little) => Games.hand('laxmi', c(cards), { open: [], little }).name;
    assert.equal(hand('JS 9D 4C', 'J'), 'Trail of 9s');
    assert.equal(hand('JS 9D 4C', 'Q'), 'Sequence J-10-9');
    assert.equal(hand('KS 9D 4C', 'K'), 'Trail of 9s');
  },
  folding: () => assert.equal(name('folding', '9S 9H 4D', '4D KC'), 'Trail of 9s'),
  colourburst: () => {
    assert.equal(name('colourburst', '6S 9H 9D', '6H'), 'Trail of 9s');
    assert.equal(name('colourburst', '2C 9H 9D', '6H 3C'), 'Trail of 9s');
    assert.equal(name('colourburst', '4C 9H 9D', '6H 3S 4S'), 'Pair of 9s', 'the burst card is not a joker');
  },
  thumka: () => assert.equal(name('thumka', '9S 9H 4D', '4C 2S 3S 7D JD'), 'Trail of 9s'),
  khush: () => {
    beats('khush', '2S', 'AS');
    beats('khush', 'KS', 'QS');
  },
  highlow: () => beats('highlow', 'JS JD JC', 'AS KH 9D'),
  hukam: () => {
    assert.equal(name('hukam', '9S 9D 2H', '7H'), 'Trail of 9s');
    assert.equal(name('hukam', '9S 9D 7S', '7H'), 'Pair of 9s', 'the number is not a joker, only the suit');
  },
  redblack: () => {
    assert.equal(Games.hand('redblack', c('9S 9C 2H'), { open: [], colour: 'red' }).name, 'Trail of 9s');
    assert.equal(Games.hand('redblack', c('9S 9C 2H'), { open: [], colour: 'black' }).name, 'Trail of 2s');
  },
  skiprun: () => {
    assert.equal(name('skiprun', '5S 7H 9D'), 'Skip run 9-7-5');
    assert.equal(name('skiprun', '5S 6H 7D'), '7 high', 'a normal run is only a high card');
    assert.equal(name('skiprun', '5S 6S 7S'), 'Colour, 7 high');
    assert.equal(name('skiprun', 'AS 3S 5S'), 'Pure skip run A-3-5');
    beats('skiprun', 'AS 3H 5S', 'AS QH TS');
    beats('skiprun', 'AS QH TS', 'KS JH 9S');
    beats('skiprun', '6S 4H 2D', 'AS KS 9S');
  },
  bust: () => {
    assert.match(name('bust', '7S AH AD', '7C'), /^Bust/);
    beats('bust', '2S 3H 5D', '7S AH AD', '7C');
  },
  shared: () => {
    assert.equal(name('shared', '9S 2H', '9H 9D KC'), 'Trail of 9s');
    beats('shared', '9S 2H', 'KS QH', '9H 9D KC');
  },
  packer: () => assert.equal(name('packer', '9S 9H QD', 'QX'), 'Trail of 9s'),
  mine: () => assert.equal(name('mine', '9S 9H QD', 'QX'), 'Trail of 9s'),
};
Object.entries(examples).forEach(([id, t]) => Object.defineProperty(t, 'name', { value: `example_${id}` }));

const RULES = { ...Engine.DEFAULTS, style: 'classic', maxBlinds: 0 };
let now = 0;
const all = (room) => ({ online: new Set(room.members.map((m) => m.token)), now });
const act = (room, token, type, extra = {}) => {
  Room.act(room, token, { type, ...extra }, all(room));
  if (type === 'deal') room.members.forEach((m) => { if (room.ready) Room.act(room, m.token, { type: 'ready' }, all(room)); });
};
const view = (room, token) => Room.viewFor(room, token, all(room));
const turnToken = (room) => room.members.find((m) => m.id === room.state.round.turn).token;
const due = (room) => { now = room.due.at; return Room.tick(room, now, all(room).online); };
function table(game, n = 3, settings = {}) {
  const names = 'ABCDEFGHIJ'.slice(0, n).split('');
  const room = Room.create({ id: 'TEST22', token: 'A', name: 'A', settings: { ...RULES, ...settings } });
  names.slice(1).forEach((x) => Room.join(room, { token: x, name: x }));
  if (game) act(room, 'A', 'game', { game });
  return room;
}

function hostPicksTheGame() {
  const room = table(null);
  assert.equal(view(room, 'B').game.next, 'normal');
  assert.throws(() => act(room, 'B', 'game', { game: 'ak47' }), /Only the host/);
  assert.throws(() => act(room, 'A', 'game', { game: 'nope' }), /Pick a game/);
  assert.throws(() => act(room, 'A', 'game', { game: 'constructor' }), /Pick a game/);
  act(room, 'A', 'game', { game: 'marriage' });
  act(room, 'A', 'deal');
  const { game } = view(room, 'B');
  assert.equal(game.id, 'marriage');
  assert.equal(game.open.length, 1);
  assert.equal(Object.values(room.hands).flat().includes(game.open[0]), false, 'the open card is not in anyone’s hand');
  act(room, 'A', 'game', { game: 'muflis' });
  assert.equal(view(room, 'B').game.id, 'marriage', 'a new pick waits for the next round');
  assert.equal(view(room, 'B').game.next, 'muflis');
}

function everyGameDealsTheRightCards() {
  Games.list.forEach((g) => {
    const room = table(g.id, 2);
    act(room, 'A', 'deal');
    const dealt = Object.values(room.hands);
    assert.ok(dealt.every((h) => h.length === g.cards), g.id);
    const every = [...dealt.flat(), ...(g.id === 'folding' ? [] : room.game.open)];
    assert.equal(new Set(every).size, every.length, `${g.id} dealt a card twice`);
  });
}

function middleJokersAlwaysHaveAGap() {
  for (let i = 0; i < 300; i++) {
    const { open } = Games.setUp('middle', [...require('./cards.js').deck()]);
    const [a, b] = open.map((x) => '23456789TJQKA'.indexOf(x[0]));
    assert.ok(open.length === 2 && Math.abs(a - b) > 1);
  }
}

function bigHandsLimitTheTable() {
  const room = table('pairs', 8);
  assert.throws(() => act(room, 'A', 'deal'), /7 players at most/);
  act(room, 'H', 'sit');
  act(room, 'A', 'deal');
  assert.equal(room.state.round.seats.length, 7);
}

function noBlindGamesStartSeen() {
  ['discard', 'pairs', 'total'].forEach((g) => {
    const room = table(g);
    act(room, 'A', 'deal');
    assert.ok(room.state.round.seats.every((x) => x.status === 'seen'), g);
    assert.equal(view(room, 'A').hand.cards.length, Games.get(g).cards);
  });
}

function noPairMeansPack() {
  const room = table('pairs');
  act(room, 'A', 'deal');
  room.hands[2] = c('2S 4D 6C 8H TS QS 3D');
  assert.equal(view(room, 'B').mustPack, true);
  assert.throws(() => act(room, 'B', 'bet'), /no pair/i);
  act(room, 'B', 'fold');
  assert.equal(Engine.seatOf(room.state, 2).folded, true);
}

function muflisPaysTheLowestHand() {
  const room = table('muflis', 2);
  act(room, 'A', 'deal');
  room.hands = { 1: c('AS AH AD'), 2: c('2S 3H 5D') };
  act(room, turnToken(room), 'show');
  due(room);
  assert.deepEqual(room.state.last.winners, [2]);
}

function muflisSideShowPacksTheHigherHand() {
  const room = table('muflis');
  act(room, 'A', 'deal');
  room.hands = { 1: c('AS KH 9D'), 2: c('7S 7H 7D'), 3: c('2D 3C 5S') };
  act(room, 'B', 'see');
  act(room, 'B', 'bet');
  act(room, 'C', 'see');
  act(room, 'C', 'sideshow');
  due(room);
  assert.equal(Engine.seatOf(room.state, 2).folded, true);
}

function highLowSplitsThePot() {
  const room = table('highlow', 3, { potLimit: 40, sideshow: true });
  act(room, 'A', 'deal');
  room.hands = { 1: c('JS JD JC'), 2: c('2C 3D 5H'), 3: c('AS KH 9D') };
  act(room, 'B', 'see');
  act(room, 'C', 'see');
  assert.equal(Engine.options(room.state).sideshow, null);
  act(room, 'B', 'bet');
  assert.equal(room.state.phase, 'showdown');
  const pot = room.state.round.showdown.pots[0].amount;
  const before = room.state.players.map((p) => p.chips);
  due(room);
  assert.deepEqual(room.state.players.map((p, i) => p.chips - before[i]), [pot / 2, pot / 2, 0]);
  assert.ok(Engine.audit(room.state));
}

function highLowTiesShareTheirHalf() {
  const room = table('highlow', 3, { potLimit: 40 });
  act(room, 'A', 'deal');
  room.hands = { 1: c('KS QD 9C'), 2: c('KC QH 9D'), 3: c('2S 3H 5D') };
  act(room, 'B', 'bet');
  const pot = room.state.round.showdown.pots[0].amount;
  const before = room.state.players.map((p) => p.chips);
  due(room);
  assert.deepEqual(room.state.players.map((p, i) => p.chips - before[i]), [pot / 4, pot / 4, pot / 2]);
}

function cobraHidesOnlyYourOwnCard() {
  const room = table('cobra', 3, { maxBlinds: 1 });
  act(room, 'A', 'deal');
  const b = view(room, 'B');
  assert.equal(b.hand, null);
  assert.deepEqual(Object.keys(b.hands), ['1', '3']);
  assert.equal(JSON.stringify(b).includes(`"${room.hands[2][0]}"`), false);
  assert.throws(() => act(room, 'B', 'see'), /your own card/);
  assert.throws(() => act(room, 'B', 'fold'), /Nobody packs/);
  room.hands = { 1: c('KS'), 2: c('KD'), 3: c('QH') };
  due(room);
  assert.equal(Engine.seatOf(room.state, 2).paid, 20, 'running out of time bets instead of packing');
  for (let i = 0; i < 5; i++) act(room, turnToken(room), 'bet');
  assert.equal(room.state.phase, 'showdown', 'cards open after everyone has bet twice');
  assert.deepEqual(Object.keys(view(room, 'B').hands), ['1', '2', '3']);
  due(room);
  assert.deepEqual(room.state.last.winners.sort(), [1, 2], 'equal cards split the pot');
}

function burstPlayersMustPackOnceTheyLook() {
  const room = table('burst21');
  act(room, 'A', 'deal');
  room.hands[2] = c('KS QH 2D');
  assert.equal(view(room, 'B').mustPack, false, 'a blind player is not told');
  assert.equal(room.due.at - now, Room.TURN_MS);
  act(room, 'B', 'see');
  assert.equal(view(room, 'B').mustPack, true);
  assert.throws(() => act(room, 'B', 'bet'), /over 21/i);
  act(room, 'B', 'fold');
}

function faceoffUsesOnlyBigCards() {
  const room = table('faceoff', 6);
  act(room, 'A', 'deal');
  assert.ok(Object.values(room.hands).flat().every((x) => 'TJQKA'.includes(x[0])));
}

function packedCardsChangeTheJokers() {
  const room = table('packjack', 4);
  act(room, 'A', 'deal');
  const gone = room.hands[2];
  act(room, 'B', 'fold');
  assert.deepEqual(view(room, 'A').game.open, gone);
  const falls = table('waterfall', 4);
  act(falls, 'A', 'deal');
  const top = falls.game.open;
  act(falls, 'B', 'fold');
  assert.deepEqual(falls.game.open, [...top, ...falls.hands[2]]);
}

function foldingJokerKeepsTheHiddenCardSecret() {
  const room = table('folding', 3);
  act(room, 'A', 'deal');
  assert.deepEqual(room.game.open, [1, 2, 3].map((id) => room.hands[id][2]), 'everyone’s open card is a joker');
  const hidden = room.secret[2];
  assert.equal(JSON.stringify(view(room, 'B')).includes(`"${hidden}"`), false);
  act(room, 'B', 'fold');
  assert.equal(room.game.open.at(-1), hidden);
}

function colourBurstOpensACardEachRound() {
  const room = table('colourburst', 3);
  act(room, 'A', 'deal');
  room.hands = { 1: c('AS KH 9D'), 2: c('4S 7H 3D'), 3: c('8S JH 2D') };
  room.game = { ...room.game, open: c('6H') };
  room.secret = c('3C 4D');
  act(room, 'B', 'bet');
  act(room, 'C', 'bet');
  assert.equal(view(room, 'A').game.open.length, 1);
  assert.equal(JSON.stringify(view(room, 'A')).includes('"3C"'), false);
  act(room, 'A', 'bet');
  assert.deepEqual(view(room, 'A').game.open, c('6H 3C'));
  ['B', 'C', 'A'].forEach((x) => act(room, x, 'bet'));
  assert.deepEqual(view(room, 'A').game.open, c('6H 3C 4D'));
  assert.equal(Engine.seatOf(room.state, 2).folded, true, 'B held a 4');
  assert.equal(room.state.round.turn, 3, 'the turn moves past a burst player');
}

function nobodyBurstsIfEveryoneWould() {
  const room = table('colourburst', 2);
  act(room, 'A', 'deal');
  room.hands = { 1: c('4H KH 9D'), 2: c('4S 7H 3D') };
  room.secret = c('3C 4D');
  for (let i = 0; i < 4; i++) act(room, turnToken(room), 'bet');
  assert.equal(room.game.open.length, 3);
  assert.equal(Engine.live(room.state).length, 2);
}

function thumkaHasTwoCompulsoryRounds() {
  const room = table('thumka', 3);
  act(room, 'A', 'deal');
  room.hands[2] = c('2S 3S 4S 5S 6S');
  room.game = { ...room.game, open: c('9S 9H 9D 9C TS') };
  assert.equal(view(room, 'B').lap, 1);
  ['bet', 'fold', 'show'].forEach((x) => assert.throws(() => act(room, 'B', x), /Add a card/));
  assert.throws(() => act(room, 'C', 'push', { card: room.hands[3][0], side: 'left' }), /not your turn/);
  assert.throws(() => act(room, 'B', 'push', { card: 'KS', side: 'left' }), /your own cards/);
  act(room, 'B', 'push', { card: '2S', side: 'right' });
  assert.deepEqual(room.game.open, c('9H 9D 9C TS 2S'), 'added on the right, the leftmost goes out');
  assert.equal(Engine.seatOf(room.state, 2).paid, 20, 'a boot, then one more boot');
  act(room, 'C', 'push', { card: room.hands[3][0], side: 'left' });
  assert.equal(room.game.open.length, 5);
  assert.deepEqual(room.game.open.slice(1), c('9H 9D 9C TS'));
  due(room);
  assert.equal(room.hands[1].length, 4, 'running out of time adds a card for you');
  assert.equal(view(room, 'B').lap, 2);
  for (let i = 0; i < 3; i++) act(room, turnToken(room), 'push', { card: room.hands[room.state.round.turn][0], side: 'left' });
  assert.equal(view(room, 'B').lap, null);
  assert.deepEqual(Object.values(room.hands).map((h) => h.length), [3, 3, 3]);
  assert.throws(() => act(room, 'B', 'push', { card: room.hands[2][0], side: 'left' }), /already/);
  act(room, 'B', 'bet');
}

function playersNeedEnoughForTheWholeGame() {
  const room = table('thumka', 3, { stack: 25 });
  assert.throws(() => act(room, 'A', 'deal'), /₹30/);
  act(room, 'A', 'rebuy', { amount: 100 });
  act(room, 'C', 'rebuy', { amount: 100 });
  act(room, 'A', 'deal');
  assert.deepEqual(room.state.round.seats.map((x) => x.id), [1, 3]);
}

const khush = (n = 3, settings) => {
  const room = table('khush', n, settings);
  act(room, 'A', 'deal');
  return room;
};

function khushSwapsAndKings() {
  const room = khush(4);
  assert.deepEqual(room.state.players.map((p) => p.chips), [990, 990, 990, 990], 'one boot each');
  room.hands = { 1: c('5S'), 2: c('2S'), 3: c('9S'), 4: c('KS') };
  assert.equal(JSON.stringify(view(room, 'B')).includes('"9S"'), false);
  ['bet', 'fold', 'show', 'sideshow'].forEach((x) => assert.throws(() => act(room, 'B', x), /Khush/));
  assert.throws(() => act(room, 'C', 'swap'), /not your turn/);
  act(room, 'B', 'swap');
  assert.deepEqual([room.hands[2], room.hands[3]], [c('9S'), c('2S')]);
  act(room, 'C', 'swap');
  assert.deepEqual([room.hands[3], room.hands[4]], [c('2S'), c('KS')], 'a King refuses');
  assert.equal(room.state.round.turn, 4, 'and the turn moves on');
  act(room, 'D', 'keep');
  room.khush.deck.push('8H');
  act(room, 'A', 'swap');
  assert.deepEqual(room.hands[1], c('8H'), 'the dealer swaps with the deck');
  assert.deepEqual(view(room, 'B').khush.lives, { 1: 3, 2: 3, 3: 2, 4: 3 });
  assert.equal(Object.keys(view(room, 'B').hands).length, 4, 'all cards open');
  assert.equal(room.state.players[2].chips, 970, 'a life is double the boot');
  assert.equal(Engine.potTotal(room.state), 60);
  assert.throws(() => act(room, 'B', 'keep'), /not your turn/);
  due(room);
  assert.equal(room.khush.dealer, 2, 'the deal moves on');
  assert.equal(room.state.round.turn, 3);
  assert.deepEqual(Object.keys(view(room, 'B').hands), []);
}

function khushDealerKeepsWhenTheDeckHasAKing() {
  const room = khush(2);
  room.hands = { 1: c('5S'), 2: c('6S') };
  act(room, 'B', 'keep');
  room.khush.deck.push('KH');
  act(room, 'A', 'swap');
  assert.deepEqual(room.hands[1], c('5S'));
}

function khushMatchingCardsAreSafe() {
  const lost = (cards) => {
    const room = khush(4);
    room.hands = Object.fromEntries(c(cards).map((x, i) => [i + 1, [x]]));
    ['B', 'C', 'D', 'A'].forEach((x) => act(room, x, 'keep'));
    return room.khush.lost;
  };
  assert.equal(lost('AS AH 7D 9C'), 3);
  assert.equal(lost('AS 2H 7D 9C'), 1, 'an ace is the lowest');
  assert.equal(lost('AS AH 9D 9C'), null);
}

function khushLastPlayerTakesThePot() {
  const room = khush(3, { life: 50 });
  room.khush.lives = { 1: 1, 2: 1, 3: 2 };
  room.hands = { 1: c('2S'), 2: c('6S'), 3: c('9S') };
  ['B', 'C', 'A'].forEach((x) => act(room, x, 'keep'));
  assert.equal(Engine.seatOf(room.state, 1).folded, true);
  assert.equal(room.state.players[0].chips, 940);
  due(room);
  assert.equal(room.hands[1], undefined, 'a player with no lives gets no card');
  assert.equal(room.khush.dealer, 2);
  room.hands = { 2: c('6S'), 3: c('9S') };
  act(room, 'C', 'keep');
  act(room, 'B', 'keep');
  assert.equal(room.state.phase, 'lobby');
  assert.deepEqual(room.state.last.winners, [3]);
  assert.deepEqual(room.state.players.map((p) => p.chips), [940, 940, 1120]);
}

function khushTimeoutKeepsTheCard() {
  const room = khush(3);
  const mine = room.hands[2];
  due(room);
  assert.deepEqual(room.hands[2], mine);
  assert.equal(room.state.round.turn, 3);
}

function resultsAreExplained() {
  const why = (g, a, b, open = '') => Games.why(g, c(a), c(b), { open: c(open) });
  assert.equal(why('normal', '9S 9H 2D', 'AS KH 3D'), 'Pair of 9s beats Ace high.');
  assert.equal(why('normal', '9S 9H KD', '9C 9D 3D'), 'Both have Pair of 9s, so the next card decides: King beats 3.');
  assert.equal(why('ak47', '9S 9H 9D', '8C 8H 4D'), 'Trail of 9s beats Trail of 8s.');
  assert.equal(why('ak47', '9S 9H 9D', '9C 4H 7D'), 'Both have Trail of 9s, but the winner used fewer jokers.');
  assert.equal(why('muflis', '2S 3H 5D', '9S 9H 2D'), '5 high beats Pair of 9s. Lowest hand wins.');
  assert.equal(why('muflis', 'KS 3H 5D', 'KH 9H 2D'), 'Both have King high, so the next card decides: 5 beats 9. Lowest hand wins.');
  assert.equal(why('burst21', 'KS 7H 3D', 'KD 6H 3S'), '20 beats 19. Closest to 21 wins.');
  assert.equal(why('normal', 'KS QH 3D', 'KD QS 3C'), 'Both have King high. It is a tie.');
}

function comparingTakesItsTime() {
  const room = table('normal');
  act(room, 'A', 'deal');
  room.hands = { 1: c('AS KH 9D'), 2: c('7S 7H 3D'), 3: c('7D 7C 3S') };
  act(room, 'B', 'see');
  act(room, 'B', 'bet');
  act(room, 'C', 'see');
  act(room, 'C', 'sideshow');
  assert.equal(room.due.at - now, 15000);
  const { result } = view(room, 'C');
  assert.deepEqual([result.kind, result.loser, result.ids], ['sideshow', 3, [3, 2]]);
  assert.equal(result.why, 'Both have Pair of 7s. It is a tie, so C, who asked, packs.');
  assert.deepEqual(Object.keys(result.hands), ['2', '3']);
  assert.equal(view(room, 'A').result, null, 'the others only hear who packed');
  assert.throws(() => act(room, 'A', 'ok'), /Nothing/);
  act(room, 'C', 'ok');
  assert.ok(room.state.round.pending);
  act(room, 'B', 'ok');
  assert.equal(room.state.round.pending, null, 'it moves on once both have read it');
  assert.equal(Engine.seatOf(room.state, 3).folded, true);
}

function showExplainsTheWinner() {
  const room = table('normal', 3);
  act(room, 'A', 'deal');
  room.hands = { 1: c('AS KH 9D'), 2: c('7S 7H 3D'), 3: c('QD 9C 3S') };
  act(room, 'B', 'fold');
  act(room, 'C', 'show');
  assert.equal(room.due.at - now, 15000);
  const { result } = view(room, 'B');
  assert.deepEqual([result.kind, result.winners, result.why], ['show', [1], 'Ace high beats Queen high.']);
  assert.equal(result.hands[2], undefined, 'a packed hand stays closed');
  ['A', 'B', 'C'].forEach((x) => act(room, x, 'ok'));
  assert.deepEqual(room.state.last.winners, [1]);
}

function tableTalk() {
  const room = table('normal');
  act(room, 'B', 'say', { n: 0 });
  assert.equal(room.said[2], now);
  assert.throws(() => act(room, 'B', 'say', { n: 1 }), /moment/);
  now += 2000;
  act(room, 'B', 'say', { n: 1 });
  [-1, 99, 'x', 0.5, null].forEach((n) => { now += 2000; assert.throws(() => act(room, 'B', 'say', { n }), /Pick/); });
}

function winningRunsAreCounted() {
  const room = table('normal', 2);
  for (let i = 0; i < 3; i++) {
    act(room, 'A', 'deal');
    if (room.state.round.turn === 1) act(room, 'A', 'bet');
    act(room, 'B', 'fold');
    assert.deepEqual(view(room, 'B').streak, { id: 1, n: i + 1 });
  }
}

function everyGameExplainsItself() {
  Games.list.forEach((g) => {
    assert.ok(g.brief && g.how.length && g.how.every((x) => x.endsWith('.')), g.id);
    assert.ok(Games.groups.includes(g.group), g.id);
    assert.ok(g.art.length, g.id);
    if (g.eg) assert.ok(Games.example(g.id).name, g.id);
  });
}

function fuzzEveryGame() {
  let shows = 0;
  Games.list.forEach((g) => {
    for (let n = 2; n <= Math.min(10, g.max); n += 2) {
      const room = table(g.id, n, { stack: 200, style: n % 4 ? 'classic' : 'double', maxBlinds: n % 3 });
      let rounds = 0;
      for (let step = 0; step < 900 && rounds < 6; step++) {
        if (!room.state.round) {
          room.members.forEach((m) => { if (room.state.players.find((p) => p.id === m.id).chips < 100) act(room, m.token, 'rebuy', { amount: 200 }); });
          act(room, 'A', 'deal');
          rounds++;
        } else if (room.picking) {
          const { kind, need, ids } = room.picking;
          const id = need.find((x) => !(x in ids));
          if (Math.random() < 0.1) due(room);
          else act(room, room.members.find((m) => m.id === id).token, 'pick', { value: kind === 'gift' ? room.hands[id][0] : kind === 'swap' ? (Math.random() < 0.5 ? 'yes' : 'no') : '7' });
        } else if (room.state.phase === 'showdown' || room.state.round.pending || (room.khush && room.khush.lost !== undefined)) { shows++; due(room); } else {
          const mine = room.hands[room.state.round.turn];
          const moves = g.id === 'khush' ? ['keep', 'swap'] : view(room, 'A').lap ? ['push'] : ['bet', 'bet', 'see', 'fold', 'show', 'sideshow'];
          const token = turnToken(room);
          try { act(room, token, moves[Math.floor(Math.random() * moves.length)], { card: mine[0], side: Math.random() < 0.5 ? 'left' : 'right' }); } catch (e) {
            if (e.constructor !== Error || /add up|not at the table/.test(e.message)) throw e;
          }
          if (Math.random() < 0.1 && room.due) due(room);
        }
        assert.ok(Engine.audit(room.state), g.id);
        room.members.forEach((m) => {
          const v = view(room, m.token);
          const may = new Set([v.hand && m.id, ...(v.result ? v.result.ids : []), ...room.shown]);
          if (g.id === 'cobra') room.members.forEach((x) => x.id !== m.id && may.add(x.id));
          const text = new Set(JSON.stringify(v).match(/"[2-9TJQKA][SHDC]"/g));
          Object.entries(room.hands).forEach(([id, all]) => { const hand = g.id === 'forehead' && room.state.round ? (Number(id) === m.id ? all.slice(1) : all.slice(0, 1)) : all; if (g.id === 'forehead' ? !(room.shown.includes(Number(id)) || (v.result && v.result.ids.includes(Number(id))) || (!room.state.round && Number(id) === m.id)) : !may.has(Number(id))) assert.ok(!hand.some((x) => !room.game.open.includes(x) && text.has(`"${x}"`)), `${g.id} leaked a card`); });
        });
      }
      assert.ok(rounds > 1, `${g.id} got stuck with ${n}`);
    }
  });
  assert.ok(shows > 100);
}

function seenCardsOpenBig() {
  globalThis.Engine = Engine; globalThis.Games = Games; globalThis.Cards = require('./cards.js'); globalThis.Rangoli = require('./rangoli.js');
  const View = require('./view.js');
  const room = table('normal', 2);
  const html = () => { const { state, hand, left, ...rest } = view(room, 'A'); return View.render({ ...state, draft: null, history: [], undo: [], online: { ...rest, hand } }, { sheet: null, error: '', selected: [] }); };
  act(room, 'A', 'deal');
  assert.equal(html().includes('data-do="bigHand"'), false, 'blind cards are not a button');
  act(room, 'A', 'see');
  assert.match(html(), /data-do="bigHand" aria-label="Show your cards big: \w+ of \w+, \w+ of \w+, \w+ of \w+/);
}

function everyoneCanBrowseTheGames() {
  globalThis.Engine = Engine; globalThis.Games = Games; globalThis.Cards = require('./cards.js'); globalThis.Rangoli = require('./rangoli.js');
  const View = require('./view.js');
  const room = table('normal', 2);
  const page = (token, ui) => { const { state, hand, left, ...rest } = view(room, token); return View.render({ ...state, draft: null, history: [], undo: [], online: { ...rest, hand } }, { sheet: null, error: '', selected: [], ...ui }); };
  const check = (html, who) => {
    Games.list.forEach((g) => assert.ok(html.includes(`data-do="look" data-arg="${g.id}"`), `${who} sees ${g.name}`));
    assert.equal(html.includes('data-do="pickGame"'), false, `${who} only looks`);
  };
  ['A', 'B'].forEach((who) => {
    assert.ok(page(who).includes('data-do="sheet" data-arg="list"'), 'the button is in the header');
    check(page(who, { sheet: 'list' }), who);
  });
  const rule = Games.get('muflis').how[1];
  assert.equal(page('B', { sheet: 'list' }).includes(rule), false);
  assert.ok(page('B', { sheet: 'list', look: ['muflis'] }).includes(rule), 'tapping a game shows its rules');
  act(room, 'A', 'deal');
  check(page('B', { sheet: 'list' }), 'a player in a round');
  const real = Engine.dispatch(Engine.fresh(), { type: 'start', names: ['A', 'B'], settings: { ...Engine.DEFAULTS } });
  assert.ok(View.render(real, { sheet: null, error: '', selected: [] }).includes('data-arg="list"'));
  check(View.render(real, { sheet: 'list', error: '', selected: [], look: Games.list.map((g) => g.id) }), 'the real-cards table');
}

function bustCardPutsYouOut() {
  const room = table('bust', 3);
  act(room, 'A', 'deal');
  room.hands = { 1: c('2S 3H 5D'), 2: c('7S AH AD'), 3: c('KS QH 9D') };
  room.game = { ...room.game, open: c('7C') };
  assert.equal(view(room, 'B').mustPack, false, 'a blind player is not told');
  act(room, 'B', 'see');
  assert.equal(view(room, 'B').mustPack, true);
  assert.throws(() => act(room, 'B', 'bet'), /bust card/);
  act(room, 'B', 'fold');
  act(room, 'C', 'see');
  act(room, 'C', 'bet');
}

function foreheadHidesTwoOfYourOwn() {
  const room = table('forehead', 3);
  act(room, 'A', 'deal');
  room.hands = { 1: c('2S 3H 5D'), 2: c('7S AH AD'), 3: c('KS QH 9D') };
  const seen = (token) => [...new Set(JSON.stringify(view(room, token)).match(/"[2-9TJQKA][SHDC]"/g))].map((x) => x.slice(1, 3)).sort();
  assert.deepEqual(seen('B'), c('7S 3H 5D QH 9D').sort());
  assert.deepEqual(view(room, 'B').hand, { cards: c('7S'), name: '', wild: [], hidden: 2 });
  assert.equal(JSON.stringify(view(room, 'B')).includes('Pair of Aces'), false);
  assert.throws(() => act(room, 'B', 'see'));
  act(room, 'B', 'fold');
  assert.deepEqual(seen('B'), c('7S 3H 5D QH 9D').sort(), 'packing does not show the rest');
  assert.deepEqual(Object.keys(view(room, 'A').hands), ['3'], 'a packed hand is put away');
  act(room, 'C', 'show');
  assert.deepEqual(view(room, 'A').hand.cards, c('2S 3H 5D'), 'a show opens everything');
}

function yourCardIsYourNeighboursJoker() {
  const room = table('mine', 3);
  act(room, 'A', 'deal');
  room.hands = { 1: c('2S 3H 5D'), 2: c('7S AH AD'), 3: c('KS 7H 9D') };
  assert.deepEqual(view(room, 'B').picking, { kind: 'gift', need: [1, 2, 3], done: [], to: 3 });
  assert.throws(() => act(room, 'B', 'bet'), /choosing/);
  assert.throws(() => act(room, 'B', 'pick', { value: 'KS' }), /your own cards/);
  act(room, 'B', 'pick', { value: '7S' });
  assert.throws(() => act(room, 'B', 'pick', { value: 'AH' }), /already/);
  assert.equal(JSON.stringify(view(room, 'C')).includes('7X'), false, 'nobody sees a choice early');
  assert.deepEqual(view(room, 'C').picking.done, [2]);
  act(room, 'A', 'pick', { value: '2S' });
  act(room, 'C', 'pick', { value: '9D' });
  assert.equal(view(room, 'C').picking, null);
  assert.deepEqual(view(room, 'C').game.open, c('7X'));
  assert.deepEqual(view(room, 'C').hand.wild, [], 'finding your own jokers is up to you');
  assert.deepEqual(view(room, 'A').game.open, c('9X'));
  assert.equal(JSON.stringify(view(room, 'A')).includes('7X'), false, 'only you see your joker');
  act(room, 'B', 'fold');
  act(room, 'C', 'show');
  const { result } = view(room, 'B');
  assert.deepEqual([result.hands[1].joker, result.hands[3].joker], ['9', '7'], 'a show explains the jokers');
  assert.deepEqual(result.winners, [3]);
}

function neighbourSwapMovesOneCard() {
  const room = table('swap', 3);
  act(room, 'A', 'deal');
  const before = structuredClone(room.hands);
  assert.throws(() => act(room, 'B', 'pick', { value: 'maybe' }), /Swap or keep/);
  act(room, 'B', 'pick', { value: 'yes' });
  act(room, 'C', 'pick', { value: 'no' });
  assert.deepEqual(room.hands, before, 'nothing moves until everyone has chosen');
  act(room, 'A', 'pick', { value: 'no' });
  const stayed = (id) => room.hands[id].filter((x) => before[id].includes(x)).length;
  assert.deepEqual([stayed(1), stayed(2), stayed(3)], [3, 2, 2]);
  assert.match(room.state.round.log.join(), /B swapped/);
  assert.deepEqual(Object.values(room.hands).flat().sort(), Object.values(before).flat().sort());
  act(room, 'B', 'bet');
}

function whoeverPacksPicksTheJoker() {
  const room = table('packer', 3);
  act(room, 'A', 'deal');
  assert.equal(room.game.open.length, 1);
  assert.equal(view(room, 'B').picking, null);
  act(room, 'B', 'fold');
  assert.deepEqual(view(room, 'A').picking, { kind: 'joker', need: [2], done: [], to: null });
  assert.throws(() => act(room, 'C', 'bet'), /choosing/);
  assert.throws(() => act(room, 'C', 'pick', { value: 'Q' }), /not choosing/);
  assert.throws(() => act(room, 'B', 'pick', { value: 'QS' }), /number/);
  act(room, 'B', 'pick', { value: 'Q' });
  assert.deepEqual(view(room, 'A').game.open, c('QX'));
  act(room, 'C', 'bet');
  act(room, 'A', 'fold');
  assert.equal(room.state.round, null, 'the last pack ends the round');
  assert.equal(view(room, 'A').picking, null);
}

function slowChoosersDoNotStopTheTable() {
  ['mine', 'swap'].forEach((id) => {
    const room = table(id, 3);
    act(room, 'A', 'deal');
    const before = structuredClone(room.hands);
    act(room, 'A', 'pick', { value: id === 'mine' ? room.hands[1][0] : 'no' });
    due(room);
    assert.equal(view(room, 'A').picking, null);
    if (id === 'swap') assert.deepEqual(room.hands, before, 'saying nothing keeps your cards');
    else ['A', 'B', 'C'].forEach((t) => assert.equal(view(room, t).game.open.length, 1));
    act(room, 'B', 'bet');
  });
  const room = table('packer', 3);
  act(room, 'A', 'deal');
  act(room, 'B', 'fold');
  assert.equal(Room.tick(room, now, new Set(['A', 'C'])), true, 'an absent player does not hold up the table');
  assert.equal(room.picking, null);
  assert.match(room.game.open[0], /^[2-9TJQKA]X$/);
}

function choicesAreEasyToMake() {
  globalThis.Engine = Engine; globalThis.Games = Games; globalThis.Cards = require('./cards.js'); globalThis.Rangoli = require('./rangoli.js');
  const View = require('./view.js');
  const html = (room, token, ui) => { const { state, hand, left, ...rest } = view(room, token); return View.render({ ...state, draft: null, history: [], undo: [], online: { ...rest, hand } }, { sheet: null, error: '', selected: [], ...ui }); };
  const mine = table('mine', 3);
  act(mine, 'A', 'deal');
  const [card] = mine.hands[2];
  assert.equal((html(mine, 'B').match(/data-do="pickCard"/g) || []).length, 3);
  assert.match(html(mine, 'B'), /data-do="pick"[^>]* disabled/);
  assert.ok(html(mine, 'B', { card }).includes(`data-do="pick" data-arg="${card}"`));
  act(mine, 'B', 'pick', { value: card });
  assert.equal(html(mine, 'B').includes('data-do="pickCard"'), false);
  assert.ok(html(mine, 'B').includes('1 of 3'));
  assert.equal(html(mine, 'B').includes('is-turn'), false, 'nobody has the turn yet');
  ['A', 'C'].forEach((t) => act(mine, t, 'pick', { value: mine.hands[t === 'A' ? 1 : 3][0] }));
  assert.ok(html(mine, 'C').includes('Your joker'));
  assert.match(html(mine, 'C'), /aria-label="\w+ of any suit"/);
  act(mine, 'B', 'fold');
  act(mine, 'C', 'show');
  assert.equal((html(mine, 'A').match(/Joker: /g) || []).length, 2);
  const swap = table('swap', 3);
  act(swap, 'A', 'deal');
  assert.ok(html(swap, 'B').includes('Swap with C') && html(swap, 'B').includes('data-arg="no"'));
  const packer = table('packer', 3);
  act(packer, 'A', 'deal');
  act(packer, 'B', 'fold');
  assert.equal((html(packer, 'B').match(/data-do="pick"/g) || []).length, 13);
  assert.equal(html(packer, 'C').includes('data-do="pick"'), false);
  assert.ok(html(packer, 'C').includes('is choosing the next joker'));
  const head = table('forehead', 3);
  act(head, 'A', 'deal');
  assert.equal((html(head, 'B').match(/class="face[^"]*" role="img"/g) || []).length, 5, '1 of yours and 2 from each of the others');
  assert.ok(html(head, 'B').includes('Others see the rest'));
  const bust = table('bust', 3);
  act(bust, 'A', 'deal');
  bust.hands[2] = c('7S AH AD');
  bust.game = { ...bust.game, open: c('7C') };
  act(bust, 'B', 'see');
  assert.ok(html(bust, 'B').includes('You hold the bust card'));
}

function hostCanSitAnyoneOut() {
  const room = table('normal', 4);
  const sitting = () => room.state.players.filter((p) => p.sitting).map((p) => p.id);
  assert.throws(() => act(room, 'B', 'sit', { who: 3 }), /Only the host/);
  assert.throws(() => act(room, 'A', 'sit', { who: 99 }), /not at the table/);
  act(room, 'A', 'sit', { who: 3 });
  assert.deepEqual(sitting(), [1, 2, 4]);
  act(room, 'A', 'deal');
  assert.deepEqual(room.state.round.seats.map((x) => x.id), [1, 2, 4]);
  act(room, 'A', 'sit', { who: 2 });
  act(room, 'A', 'sit', { who: 3 });
  assert.deepEqual(view(room, 'B').flips, [2, 3], 'mid-round it waits for the next round');
  act(room, 'D', 'sit');
  act(room, 'D', 'sit');
  assert.equal(room.state.round.seats.length, 3, 'the round is not touched');
  while (room.state.round) act(room, turnToken(room), 'fold');
  act(room, 'A', 'deal');
  assert.deepEqual(room.state.round.seats.map((x) => x.id), [1, 3, 4]);
  assert.deepEqual(view(room, 'B').flips, []);
}

function sittingOutBeatsComingBackOnline() {
  const room = table('normal', 4);
  const ctx = (tokens) => ({ online: new Set(tokens), now });
  const deal = (tokens) => { Room.act(room, 'A', { type: 'deal' }, ctx(tokens)); tokens.forEach((t) => { if (room.ready) Room.act(room, t, { type: 'ready' }, ctx(tokens)); }); };
  deal(['A', 'B', 'C']);
  assert.equal(room.state.players[3].sitting, false, 'D is away');
  while (room.state.round) act(room, turnToken(room), 'fold');
  act(room, 'A', 'sit', { who: 4 });
  act(room, 'A', 'sit', { who: 4 });
  deal(['A', 'B', 'C', 'D']);
  assert.deepEqual(room.state.round.seats.map((x) => x.id), [1, 2, 3], 'the host sat D out, so D stays out');
}

function theAppDoesNotPlayYourHandForYou() {
  Games.list.filter((g) => g.cards > 1).forEach((g) => {
    const room = table(g.id, 3);
    act(room, 'A', 'deal');
    if (room.picking) return;
    if (Engine.seatOf(room.state, 2).status === 'blind') act(room, 'B', 'see');
    const v = view(room, 'B');
    if (v.mustPack) return;
    assert.deepEqual([v.hand.name, v.hand.wild], ['', []], g.id);
  });
  const room = table('kissing', 3);
  act(room, 'A', 'deal');
  room.hands = { 1: c('2S 5H 9D KC JH'), 2: c('7C 6C 3D KD QD'), 3: c('AS AH 4D 9C JH') };
  act(room, 'B', 'see');
  act(room, 'B', 'bet');
  act(room, 'C', 'see');
  act(room, 'C', 'sideshow');
  assert.equal(view(room, 'C').result.hands[2].name, 'Trail of 3s', 'a side show explains both hands');
  assert.equal(view(room, 'A').result, null, 'nobody else sees them');
  assert.deepEqual(Games.hand('discard', c('KS KH 2D KC'), { open: [] }).used.sort(), c('KC KH KS'), 'and which cards play');
}

function movesAreAnnounced() {
  globalThis.Engine = Engine; globalThis.Games = Games; globalThis.Cards = require('./cards.js'); globalThis.Rangoli = require('./rangoli.js');
  const { moments } = require('./view.js');
  const after = (room, token, type, extra) => {
    const prev = structuredClone(view(room, 'A').state);
    act(room, token, type, extra);
    const v = view(room, 'A');
    return moments(prev, v.state, v.cue);
  };
  const said = (list) => list.map((m) => [m.id, m.mood, m.to, !!m.big]);
  const k = khush(4);
  k.hands = { 1: c('5S'), 2: c('2S'), 3: c('9S'), 4: c('KS') };
  assert.deepEqual(said(after(k, 'B', 'swap')), [[2, 'na', 3, true]]);
  assert.deepEqual(said(after(k, 'C', 'swap')), [[3, 'na', 4, true], [4, 'king', 3, true]], 'the King answers');
  assert.deepEqual(said(after(k, 'D', 'keep')), [[4, 'khush', undefined, true]]);
  k.khush.deck.push('8H');
  assert.deepEqual(said(after(k, 'A', 'swap')), [[1, 'na', undefined, true], [3, 'hurt', undefined, true]], 'the dealer’s move and the lost life both show');
  const room = table('normal', 4);
  act(room, 'A', 'deal');
  assert.deepEqual(said(after(room, 'B', 'bet')), [[2, 'cool', undefined, false]], 'a plain bet only marks the seat');
  assert.deepEqual(said(after(room, 'C', 'bet', { raise: true })), [[3, 'rich', undefined, true]]);
  assert.deepEqual(said(after(room, 'D', 'fold')), [[4, 'cry', undefined, true]]);
  act(room, 'C', 'see');
  act(room, 'A', 'see');
  act(room, 'A', 'bet');
  act(room, 'B', 'see');
  room.hands = { 1: c('KS KH KD'), 2: c('2S 3H 7D'), 3: c('4S 8H TD'), 4: c('5S 8D JD') };
  assert.deepEqual(said(after(room, 'B', 'sideshow')), [[2, 'shifty', 1, true]]);
  const prev = structuredClone(view(room, 'C').state);
  due(room);
  const v = view(room, 'C');
  assert.deepEqual(said(moments(prev, v.state, v.cue)), [[2, 'cry', 1, true], [1, 'shifty', 3, true]], 'everyone learns who lost, and who is left');
  assert.equal(JSON.stringify(v).includes('KH'), false, 'but not the cards');
  const swap = table('swap', 3);
  act(swap, 'A', 'deal');
  act(swap, 'A', 'pick', { value: 'no' });
  act(swap, 'C', 'pick', { value: 'no' });
  assert.deepEqual(said(after(swap, 'B', 'pick', { value: 'yes' })), [[2, 'na', 3, true]]);
}

// Everyone but `id` packs, so `id` wins this deal of Mahalaxmi.
function winLittle(room, id) {
  const { n } = room.match;
  while (room.match && room.match.n === n) act(room, turnToken(room), room.state.round.turn === id ? 'bet' : 'fold');
}

function mahalaxmiKeepsThePotUntilOnePlayerHasAllThree() {
  const room = table('laxmi', 3);
  act(room, 'A', 'deal');
  assert.deepEqual(room.match, { n: 1, little: 'J', won: { 1: '', 2: '', 3: '' }, final: false });
  assert.equal(room.game.little, 'J');
  const first = room.state.dealerId;
  winLittle(room, 2);
  assert.deepEqual([room.match.n, room.match.little, room.match.won[2]], [2, 'Q', 'J']);
  assert.equal(view(room, 'C').match.won[2], 'J', 'everyone can follow the race');
  assert.ok(room.state.round.seats.every((x) => !x.folded && x.status === 'blind'), 'packed players are back');
  assert.equal(Engine.potTotal(room.state), room.state.round.seats.reduce((sum, x) => sum + x.paid, 0), 'nothing leaves the pot');
  assert.equal(room.state.round.moves.filter((x) => x.kind === 'boot').length, 1, 'one boot for the whole match');
  assert.notEqual(room.state.dealerId, first, 'the deal moves on');
  assert.equal(view(room, 'C').hand, null, 'the new cards are closed');
  assert.deepEqual(room.shown, [], 'nobody’s old cards were opened');
  winLittle(room, 3);
  winLittle(room, 1);
  winLittle(room, 2);
  assert.equal(room.match.won[2], 'J', 'the same one twice does not count');
  winLittle(room, 2);
  const pot = Engine.potTotal(room.state);
  winLittle(room, 2);
  assert.equal(room.state.round, null);
  assert.deepEqual(room.state.last.winners, [2]);
  assert.ok(room.state.last.pot >= pot, 'the whole pot is paid out');
  assert.equal(room.match, null);
  assert.equal(room.state.history.filter((x) => x.type === 'round').length, 1);
}

function mahalaxmiShowsWhoWonWhich() {
  const room = table('laxmi', 2);
  act(room, 'A', 'deal');
  room.hands = { 1: c('AS AH AD'), 2: c('2S 3H 7D') };
  act(room, turnToken(room), 'show');
  const { result } = view(room, 'A');
  assert.deepEqual([result.little, result.takes], ['J', false]);
  due(room);
  assert.deepEqual([room.match.won, room.cue.type, room.cue.ids], [{ 1: 'J', 2: '' }, 'little', [1]]);
  room.match.won[1] = 'JK';
  room.hands = { 1: c('AS AH AD'), 2: c('2S 3H 7D') };
  act(room, turnToken(room), 'show');
  assert.equal(view(room, 'A').result.takes, true);
  due(room);
  assert.deepEqual(room.state.last.winners, [1]);
}

function mahalaxmiEndsWhenTheChipsAreGone() {
  const room = table('laxmi', 3, { boot: 10, stack: 10 });
  act(room, 'A', 'deal');
  assert.equal(room.match.final, true, 'nobody can bet, so this deal decides');
  assert.equal(room.state.phase, 'showdown');
  room.hands = { 1: c('2S 3H 7D'), 2: c('AS AH AD'), 3: c('2C 4H 8D') };
  assert.equal(view(room, 'A').result.takes, true);
  due(room);
  assert.equal(room.state.round, null);
  assert.deepEqual(room.state.players.map((p) => p.chips), [0, 30, 0]);
}

function thingsCanBeThrown() {
  const room = table('normal', 3);
  const toss = (token, to, n, at = now) => Room.act(room, token, { type: 'throw', to, n }, { ...all(room), now: at });
  assert.deepEqual(toss('B', 1, 0), { type: 'thrown', from: 2, to: 1, n: 0 });
  assert.throws(() => toss('B', 1, 1), /moment/);
  assert.throws(() => toss('A', 1, 1), /someone else/);
  assert.throws(() => toss('A', 9, 1), /not at the table/);
  assert.throws(() => toss('A', 2, 99), /from the list/);
  assert.throws(() => toss('A', 2, '1'), /from the list/);
  assert.deepEqual(toss('B', 3, 1, now + 5000), { type: 'thrown', from: 2, to: 3, n: 1 });
}

function lightsLastTwoAndLittlesAreAnnounced() {
  globalThis.Engine = Engine; globalThis.Games = Games; globalThis.Cards = require('./cards.js'); globalThis.Rangoli = require('./rangoli.js');
  const { moments } = require('./view.js');
  const after = (room, token, type, extra) => {
    const { state, hand, left, cue, ...online } = view(room, 'A');
    const prev = structuredClone({ ...state, online });
    act(room, token, type, extra);
    const { state: next, cue: now, ...more } = view(room, 'A');
    return moments(prev, { ...next, online: more }, now).map((m) => [m.mood, m.word]);
  };
  const lights = table('signal', 4);
  act(lights, 'A', 'deal');
  lights.game = { id: 'signal', open: c('5C 9S 2H') };
  lights.hands[2] = c('4H 3H 8D');
  assert.deepEqual(after(lights, 'B', 'fold'), [['cry', 'Pack!'], ['red', 'Red light!']]);
  lights.hands[3] = c('4S 6H 8C');
  assert.deepEqual(after(lights, 'C', 'fold'), [['cry', 'Pack!'], ['green', 'Green light!'], ['shifty', 'Face off!']]);
  const m = table('laxmi', 2);
  act(m, 'A', 'deal');
  assert.deepEqual(after(m, turnToken(m), 'fold'), [['cry', 'Pack!'], ['king', 'Jack Little!']], 'the last pack and the win both show');
}

function aBigPotIsCalledOut() {
  globalThis.Engine = Engine; globalThis.Games = Games; globalThis.Cards = require('./cards.js'); globalThis.Rangoli = require('./rangoli.js');
  const { moments } = require('./view.js');
  let s = Engine.dispatch(Engine.fresh(), { type: 'start', names: ['A', 'B'], settings: { ...RULES, boot: 10, stack: 5000 } });
  s = Engine.dispatch(s, { type: 'startRound' });
  const words = [];
  for (let i = 0; i < 6; i++) {
    const next = Engine.dispatch(s, { type: 'bet', raise: true });
    words.push(...moments(s, next, { type: 'bet', raise: true }).filter((m) => m.whole).map((m) => m.word));
    s = next;
  }
  assert.deepEqual(words, ['Pot is hot!', 'Jackpot!'], 'once at 25 boots and once at 100, in the real-card game too');
}

function roundsEndWithTitles() {
  globalThis.Engine = Engine; globalThis.Games = Games; globalThis.Cards = require('./cards.js'); globalThis.Rangoli = require('./rangoli.js');
  const { awards } = require('./view.js');
  const all = [1, 2, 3, 4];
  const list = awards([
    { kind: 'boot', ids: all, amount: 10 }, { kind: 'pack', ids: [4], amount: 0 }, { kind: 'blind', ids: [1], amount: 10 }, { kind: 'blind', ids: [2], amount: 10 },
    { kind: 'blind', ids: [2], amount: 10 }, { kind: 'chaal', ids: [3], amount: 200 }, { kind: 'pack', ids: [3], amount: 0 }, { kind: 'pack', ids: [2], amount: 0 }, { kind: 'win', ids: [1], amount: 270 },
  ]);
  assert.deepEqual(list.map((x) => [x.id, x.tag]), [[1, 'Bluff master?'], [3, 'Dil dariya'], [2, 'Andha-dhund'], [4, 'Jaldi mein']]);
  assert.equal(new Set(list.map((x) => x.id)).size, list.length, 'one title each');
  assert.deepEqual(awards(undefined), []);
}

const tests = [mahalaxmiKeepsThePotUntilOnePlayerHasAllThree, mahalaxmiShowsWhoWonWhich, mahalaxmiEndsWhenTheChipsAreGone, thingsCanBeThrown, lightsLastTwoAndLittlesAreAnnounced, aBigPotIsCalledOut, roundsEndWithTitles, hostCanSitAnyoneOut, sittingOutBeatsComingBackOnline, theAppDoesNotPlayYourHandForYou, movesAreAnnounced, choicesAreEasyToMake, bustCardPutsYouOut, foreheadHidesTwoOfYourOwn, yourCardIsYourNeighboursJoker, neighbourSwapMovesOneCard, whoeverPacksPicksTheJoker, slowChoosersDoNotStopTheTable, everyoneCanBrowseTheGames, seenCardsOpenBig, ...Object.values(examples), hostPicksTheGame, everyGameDealsTheRightCards, middleJokersAlwaysHaveAGap, bigHandsLimitTheTable, noBlindGamesStartSeen, noPairMeansPack, muflisPaysTheLowestHand, muflisSideShowPacksTheHigherHand, highLowSplitsThePot, highLowTiesShareTheirHalf, cobraHidesOnlyYourOwnCard, burstPlayersMustPackOnceTheyLook, faceoffUsesOnlyBigCards, packedCardsChangeTheJokers, foldingJokerKeepsTheHiddenCardSecret, colourBurstOpensACardEachRound, nobodyBurstsIfEveryoneWould, thumkaHasTwoCompulsoryRounds, playersNeedEnoughForTheWholeGame, khushSwapsAndKings, khushDealerKeepsWhenTheDeckHasAKing, khushMatchingCardsAreSafe, khushLastPlayerTakesThePot, khushTimeoutKeepsTheCard, resultsAreExplained, comparingTakesItsTime, showExplainsTheWinner, tableTalk, winningRunsAreCounted, everyGameExplainsItself, fuzzEveryGame];
let failed = 0;
tests.forEach((t) => {
  try {
    t();
    console.log(`ok   ${t.name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${t.name}\n     ${e.stack.split('\n').slice(0, 3).join('\n     ')}`);
  }
});
process.exit(failed ? 1 : 0);
