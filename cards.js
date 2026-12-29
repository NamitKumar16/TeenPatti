const Cards = (() => {
  const RANKS = '23456789TJQKA';
  const SUITS = 'SHDC';
  const NAMES = { 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace' };
  const KINDS = ['High card', 'Pair', 'Colour', 'Sequence', 'Pure sequence', 'Trail'];

  const rank = (card) => RANKS.indexOf(card[0]) + 2;
  const word = (n) => NAMES[n] || String(n);
  const short = (n) => (n > 10 ? word(n)[0] : String(n));

  function below(n) {
    const limit = 0x100000000 - (0x100000000 % n);
    const box = new Uint32Array(1);
    do { crypto.getRandomValues(box); } while (box[0] >= limit);
    return box[0] % n;
  }

  function deck() {
    const cards = [...SUITS].flatMap((s) => [...RANKS].map((r) => r + s));
    for (let i = cards.length - 1; i > 0; i--) {
      const j = below(i + 1);
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  }

  // Score is [kind, ...tie-breakers], compared left to right. A-2-3 is the top sequence by house rule, so it runs as 15.
  function score(cards) {
    const r = cards.map(rank).sort((a, b) => b - a);
    const flush = cards.every((c) => c[1] === cards[0][1]);
    if (r[0] === r[2]) return [5, r[0]];
    const run = r.join() === '14,3,2' ? 15 : r[0] - r[1] === 1 && r[1] - r[2] === 1 ? r[0] : 0;
    if (run) return [flush ? 4 : 3, run];
    if (flush) return [2, ...r];
    if (r[0] === r[1] || r[1] === r[2]) return [1, r[1], r[0] === r[1] ? r[2] : r[0]];
    return [0, ...r];
  }

  function compare(x, y) {
    const i = x.findIndex((n, k) => n !== y[k]);
    return i < 0 ? 0 : x[i] - y[i];
  }

  function describe([kind, top]) {
    if (kind === 5) return `Trail of ${word(top)}s`;
    if (kind >= 3) return `${KINDS[kind]} ${top === 15 ? 'A-2-3' : [top, top - 1, top - 2].map(short).join('-')}`;
    if (kind === 2) return `Colour, ${word(top)} high`;
    if (kind === 1) return `Pair of ${word(top)}s`;
    return `${word(top)} high`;
  }

  return { RANKS, SUITS, below, deck, rank, word, score, compare, describe };
})();

if (typeof module !== 'undefined') module.exports = Cards;
