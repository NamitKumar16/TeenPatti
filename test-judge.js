// A second, slower judge written on its own: it tries every card for every joker and must agree with games.js.
const assert = require('node:assert');
const Games = require('./games.js');

const ORDER = '23456789TJQKA';
const val = (x) => ORDER.indexOf(x[0]) + 2;
const count = (x) => (x[0] === 'A' ? 1 : val(x));
const red = (x) => x[1] === 'H' || x[1] === 'D';
const PACK = [...'SHDC'].flatMap((s) => [...ORDER].map((r) => r + s));
const deal = (n) => { const left = [...PACK]; return Array.from({ length: n }, () => left.splice(Math.floor(Math.random() * left.length), 1)[0]); };

// One number per hand: bigger is better.
function worth(a, b, c) {
  const v = [val(a), val(b), val(c)].sort((x, y) => y - x);
  const [x, y, z] = v;
  const suited = a[1] === b[1] && b[1] === c[1];
  const seq = x === 14 && y === 3 && z === 2 ? 15 : x === y + 1 && y === z + 1 ? x : 0;
  const at = (kind, p, q = 0, r = 0) => kind * 1e6 + p * 1e4 + q * 100 + r;
  if (x === y && y === z) return at(5, x);
  if (seq) return at(suited ? 4 : 3, seq);
  if (suited) return at(2, x, y, z);
  if (x === y) return at(1, x, z);
  if (y === z) return at(1, y, x);
  return at(0, x, y, z);
}
function threes(cards) {
  const all = [];
  for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) for (let k = j + 1; k < cards.length; k++) all.push([cards[i], cards[j], cards[k]]);
  return all;
}
function top(cards, jokers) {
  let best = cards.length >= 3 ? Math.max(...threes(cards).map((t) => worth(...t))) : 0;
  if (jokers >= 1) for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) PACK.forEach((x) => { if (x !== cards[i] && x !== cards[j]) best = Math.max(best, worth(cards[i], cards[j], x)); });
  if (jokers >= 2) cards.forEach((c) => { best = Math.max(best, worth(c, c, c)); });
  if (jokers >= 3) best = Math.max(best, worth('AS', 'AH', 'AD'));
  return best;
}
// Every way to use each wild card as itself or as a joker.
function wild(cards, isWild) {
  const options = cards.filter(isWild);
  let best = 0;
  for (let mask = 0; mask < 1 << options.length; mask++) {
    const used = options.filter((_, i) => mask & (1 << i));
    best = Math.max(best, top(cards.filter((x) => !used.includes(x)), used.length));
  }
  return best;
}
// Every way to turn separate groups of cards into one joker each.
function grouped(cards, makesJoker) {
  let best = top(cards, 0);
  const go = (left, jokers) => {
    best = Math.max(best, top(left, jokers));
    for (let mask = 1; mask < 1 << left.length; mask++) {
      const group = left.filter((_, i) => mask & (1 << i));
      if (makesJoker(group)) go(left.filter((x) => !group.includes(x)), jokers + 1);
    }
  };
  go(cards, 0);
  return best;
}
const same = (x, y) => x[0] === y[0];
const inOpen = (cards, open) => wild(cards, (x) => open.some((y) => same(x, y)));
const extreme = (pick) => (cards) => wild(cards, (x) => val(x) === pick(...cards.map(val)));
const near = (x, y) => { const d = Math.abs(val(x) - val(y)); return d < 2 || d === 12; };

const JUDGES = {
  normal: [3, 0, (h) => top(h, 0)],
  muflis: [3, 0, (h) => -top(h, 0)],
  ak47: [3, 0, (h) => wild(h, (x) => 'AK47'.includes(x[0]))],
  love: [3, 0, (h) => wild(h, (x) => 'A942'.includes(x[0]))],
  jacks: [3, 0, (h) => wild(h, (x) => x === 'JS' || x === 'JH')],
  joker: [3, 1, inOpen],
  marriage: [3, 1, (h, o) => wild(h, (x) => near(x, o[0]))],
  middle: [3, 2, (h, o) => wild(h, (x) => val(x) > Math.min(...o.map(val)) && val(x) < Math.max(...o.map(val)))],
  lowest: [3, 0, extreme(Math.min)],
  highest: [3, 0, extreme(Math.max)],
  kinglittle: [3, 0, (h) => wild(h, (x) => x[0] === 'K' || val(x) === Math.min(...h.map(val)))],
  lallan: [3, 0, (h) => wild(h, (x) => h.filter((y) => red(x) === red(y)).length === 1)],
  oddeven: [3, 0, (h, o, i) => wild(h, (x) => count(x) % 2 === i.parity)],
  redblack: [3, 0, (h, o, i) => wild(h, (x) => red(x) === (i.colour === 'red'))],
  hukam: [3, 1, (h, o) => wild(h, (x) => x[1] === o[0][1])],
  packjack: [3, 3, inOpen],
  packer: [3, 1, inOpen],
  mine: [3, 1, inOpen],
  folding: [3, 4, inOpen],
  thumka: [3, 5, inOpen],
  waterfall: [3, 6, (h, o) => Math.max(...[0, 1, 2].map((n) => inOpen(h, [o[n], o[n + 3]])))],
  signal: [3, 6, (h, o) => inOpen(h, [0, 1, 2].filter((n) => !red(o[n + 3])).flatMap((n) => [o[n], o[n + 3]]))],
  laxmi: [3, 0, (h, o, i) => wild(h, (x) => x[0] === i.little || val(x) === Math.min(...h.map(val)))],
  colourburst: [3, 2, (h, o) => wild(h, (x) => same(x, o[0]) || x[1] === o[1][1])],
  assume: [2, 0, (h) => top(h, 1)],
  discard: [4, 0, (h) => top(h, 0)],
  shared: [2, 3, (h, o) => top([...h, ...o], 0)],
  forehead: [3, 0, (h) => top(h, 0)],
  swap: [3, 0, (h) => top(h, 0)],
  highlow: [3, 0, (h) => top(h, 0)],
  faceoff: [3, 0, (h) => top(h, 0)],
  kissing: [5, 0, (h) => grouped(h, (g) => g.length === 2 && Math.abs(count(g[0]) - count(g[1])) <= 2)],
  total: [5, 1, (h, o) => grouped(h, (g) => g.reduce((n, x) => n + count(x), 0) === count(o[0]))],
  pairs: [7, 0, (h) => {
    const ranks = [...new Set(h.map((x) => x[0]))].map((r) => h.filter((x) => x[0] === r));
    const jokers = ranks.reduce((n, g) => n + Math.floor(g.length / 2), 0);
    if (!jokers) return -1;
    const lefts = ranks.filter((g) => g.length % 2).reduce((all, g) => all.flatMap((way) => g.map((x) => [...way, x])), [[]]);
    return Math.max(...lefts.map((left) => top(left, jokers)));
  }],
};
const OWN_RULES = ['skiprun', 'bust', 'burst21', 'c999', 'c888', 'c555', 'khush', 'cobra'];

function yourTrailOfThrees() {
  assert.equal(Games.hand('kissing', ['7C', '6C', '3D', 'KD', 'QD'], { open: [] }).name, 'Trail of 3s');
}

function everyGameHasASecondJudge() {
  Games.list.forEach((g) => assert.ok(g.id in JUDGES || OWN_RULES.includes(g.id), g.id));
}

function bothJudgesAgree() {
  const N = Number(process.env.HANDS) || 400;
  Object.entries(JUDGES).forEach(([id, [size, up, judge]]) => {
    for (let i = 0; i < N; i++) {
      const cards = deal(size * 2 + up);
      const [a, b, open] = [cards.slice(0, size), cards.slice(size, size * 2), cards.slice(size * 2)];
      const info = { open, parity: i % 2, colour: i % 2 ? 'red' : 'black', little: 'JQK'[i % 3] };
      const mine = Math.sign(judge(a, open, info) - judge(b, open, info));
      const app = Games.compare(id, a, b, info);
      const [ha, hb] = [a, b].map((h) => Games.hand(id, h, info));
      if (mine) assert.equal(Math.sign(app), mine, `${id}: ${a} (${ha.name}) against ${b} (${hb.name}), open ${open}`);
      else assert.ok(!app || ha.name === hb.name, `${id}: ${a} and ${b} should only differ in jokers, open ${open}`);
    }
  });
}

// Every card should land in every place in the pack equally often.
function shufflingIsFair() {
  const { deck } = require('./cards.js');
  const N = 40000;
  const seen = Object.fromEntries(PACK.map((x) => [x, new Array(52).fill(0)]));
  for (let n = 0; n < N; n++) deck().forEach((x, i) => { seen[x][i]++; });
  const chi = Object.values(seen).flat().reduce((sum, n) => sum + (n - N / 52) ** 2 / (N / 52), 0);
  const free = 51 * 51;
  assert.ok(Math.abs(chi - free) / Math.sqrt(2 * free) < 5, `chi-square ${chi.toFixed(0)}, expected about ${free}`);
}

let failed = 0;
[shufflingIsFair, yourTrailOfThrees, everyGameHasASecondJudge, bothJudgesAgree].forEach((t) => {
  try { t(); console.log(`ok   ${t.name}`); } catch (e) { failed++; console.log(`FAIL ${t.name}\n     ${e.message.split('\n')[0]}`); }
});
process.exit(failed ? 1 : 0);
