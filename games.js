const Games = (() => {
  const Deck = typeof require === 'undefined' ? Cards : require('./cards.js');
  const { rank, score, describe } = Deck;
  const ALL = [...Deck.SUITS].flatMap((s) => [...Deck.RANKS].map((r) => r + s));
  const low = (card) => (rank(card) === 14 ? 1 : rank(card));
  const isRed = (card) => 'HD'.includes(card[1]);

  function choose(items, n) {
    if (!n) return [[]];
    return items.flatMap((x, i) => choose(items.slice(i + 1), n - 1).map((rest) => [x, ...rest]));
  }
  const without = (cards, gone) => cards.filter((x) => !gone.includes(x));
  const better = (a, b) => (!a || Deck.compare(b.score, a.score) > 0 ? b : a);

  // The last number in a score is minus the jokers used, so an equal hand without a joker wins.
  function withJokers(cards, jokers) {
    if (jokers === 0) return [...score(cards), 0];
    if (jokers === 3) return [5, 14, -3];
    if (jokers === 2) return [5, rank(cards[0]), -2];
    return ALL.filter((x) => !cards.includes(x)).map((x) => [...score([...cards, x]), -1]).reduce((a, b) => (Deck.compare(b, a) > 0 ? b : a));
  }

  // Each way is { cards, jokers, wild }: cards left to play, how many jokers were made, and which cards made them.
  function best(ways) {
    const top = ways.flatMap(({ cards, jokers = 0, wild = [] }) => [0, 1, 2, 3]
      .filter((n) => n <= jokers && 3 - n <= cards.length)
      .flatMap((n) => choose(cards, 3 - n).map((picked) => ({ score: withJokers(picked, n), wild: n ? wild : [], used: [...picked, ...(n ? wild : [])] }))))
      .reduce(better, null);
    return { ...top, name: describe(top.score) };
  }

  const subsets = (cards) => cards.reduce((all, x) => all.concat(all.map((s) => [...s, x])), [[]]);
  const wildCards = (isWild) => (cards, info) => best(subsets(cards.filter((x) => isWild(x, cards, info))).map((wild) => ({ cards: without(cards, wild), jokers: wild.length, wild })));
  const ranks = (letters) => wildCards((x) => letters.includes(x[0]));
  const lowest = (cards) => Math.min(...cards.map(rank));
  const highest = (cards) => Math.max(...cards.map(rank));
  const nextTo = (a, b) => [0, 1, 12].includes(Math.abs(rank(a) - rank(b)));

  function closestTo(target) {
    return (cards) => {
      const digit = (x) => (low(x) > 9 ? 0 : low(x));
      const numbers = choose(cards, 1).flatMap(([a]) => without(cards, [a]).map((b) => digit(a) * 100 + digit(b) * 10 + digit(without(cards, [a, b])[0])));
      const top = numbers.map((n) => ({ n, score: [-Math.abs(n - target), -n] })).reduce(better, null);
      return { score: top.score, name: String(top.n).padStart(3, '0'), wild: [] };
    };
  }

  function kissing(cards) {
    const kinds = choose(cards, 2).map((pair) => ({ pair, gap: Math.abs(low(pair[0]) - low(pair[1])) })).filter((x) => x.gap <= 2);
    const twos = choose(kinds, 2).filter(([a, b]) => !a.pair.some((x) => b.pair.includes(x)));
    return best([{ cards }, ...[...kinds.map((x) => [x]), ...twos].map((made) => {
      const wild = made.flatMap((x) => x.pair);
      return { cards: without(cards, wild), jokers: made.length, wild };
    })]);
  }

  const byRank = (cards) => Object.values(cards.reduce((all, x) => ({ ...all, [x[0]]: [...(all[x[0]] || []), x] }), {}));

  const noPair = (cards) => byRank(cards).every((same) => same.length < 2);

  function pairs(cards) {
    if (noPair(cards)) return { score: [-1], name: 'No pair', wild: [] };
    const ways = byRank(cards).reduce((all, same) => all.flatMap((way) => {
      const spare = same.length % 2 ? same : [null];
      return spare.map((left) => {
        const paired = same.filter((x) => x !== left);
        return { cards: left ? [...way.cards, left] : way.cards, jokers: way.jokers + paired.length / 2, wild: [...way.wild, ...paired] };
      });
    }), [{ cards: [], jokers: 0, wild: [] }]);
    return best(ways);
  }

  function total(cards, { open }) {
    const sums = subsets(cards).filter((s) => s.length && s.reduce((n, x) => n + low(x), 0) === low(open[0]));
    const ways = (way, from) => [way, ...sums.slice(from).flatMap((s, i) => (s.every((x) => way.cards.includes(x)) ? ways({ cards: without(way.cards, s), jokers: way.jokers + 1, wild: [...way.wild, ...s] }, from + i + 1) : []))];
    return best(ways({ cards, jokers: 0, wild: [] }, 0));
  }

  const turnUp = (n) => (deck) => ({ open: deck.splice(0, n) });

  function middleCards(deck) {
    let open;
    do open = deck.splice(0, 2); while (nextTo(...open));
    return { open };
  }
  const between = (x, cards, { open }) => rank(x) > lowest(open) && rank(x) < highest(open);

  const plain = (cards) => best([{ cards }]);
  const single = ([x]) => ({ score: [rank(x)], name: Deck.word(rank(x)), wild: [] });
  const openRanks = wildCards((x, cards, { open }) => open.some((y) => y[0] === x[0]));

  function burst21(cards) {
    const aces = cards.filter((x) => x[0] === 'A').length;
    let n = cards.reduce((sum, x) => sum + Math.min(10, low(x)), 0);
    if (aces && n + 10 <= 21) n += 10;
    return n > 21 ? { score: [-1], name: `Burst, ${n}`, wild: [] } : { score: [n], name: String(n), wild: [] };
  }

  const linesOf = (open) => [0, 1, 2].map((col) => open.filter((_, i) => i % 3 === col));
  const isGreen = (line) => !isRed(line[line.length - 1]);
  const waterfall = (cards, { open }) => linesOf(open).map((line) => openRanks(cards, { open: line })).reduce(better, null);
  const colourBurst = wildCards((x, cards, { open }) => x[0] === open[0][0] || (open[1] && x[1] === open[1][1]));

  const bustCard = (cards, { open }) => cards.some((x) => x[0] === open[0][0]);

  function skipRun(cards) {
    const r = cards.map(rank).sort((a, b) => b - a);
    const flush = cards.every((x) => x[1] === cards[0][1]);
    const top = r.join() === '14,5,3' ? 15 : r[0] - r[1] === 2 && r[1] - r[2] === 2 ? r[0] : 0;
    if (top) return { score: [flush ? 4 : 3, top, 0], name: `${flush ? 'Pure skip run' : 'Skip run'} ${top === 15 ? 'A-3-5' : [top, top - 2, top - 4].map((n) => (n > 10 ? Deck.word(n)[0] : n)).join('-')}`, wild: [] };
    const own = score(cards);
    const made = own[0] === 3 || own[0] === 4 ? [flush ? 2 : 0, ...r] : own;
    return { score: [...made, 0], name: describe(made), wild: [] };
  }

  const groups = ['Classic', 'Jokers', 'Jokers that change', 'More cards', 'Closest number', 'Something different'];
  const [CLASSIC, JOKERS, MOVING, MORE, NUMBERS, OTHER] = groups;
  const NUMBER_HOW = (n) => [`Put your 3 cards in any order to make a number. The closest to ${n} wins, and going over is fine.`, 'A is 1. 10, J, Q and K are 0.', 'If two numbers are equally close, the smaller one wins.'];

  const list = [
    { id: 'normal', name: 'Normal', group: CLASSIC, brief: 'No jokers, best hand wins', hand: plain, art: 'AS KS QS', eg: '9S 9H KD',
      how: ['Everyone gets 3 cards. The best hand wins.', 'Trail is highest, then pure sequence, sequence, colour, pair and high card.'] },
    { id: 'muflis', name: 'Muflis', group: CLASSIC, brief: 'Lowest hand wins', hand: plain, low: true, goal: 'Lowest hand wins.', art: '2S 3H 5D', eg: '2S 3H 5D',
      how: ['Everything is upside down: the lowest hand wins.', 'The best hand you can hold is 5-3-2 in mixed suits. A trail of Aces is the worst.', 'A counts high here.'] },
    { id: 'highlow', name: 'High-Low Split', group: CLASSIC, brief: 'Highest and lowest hands share the pot', split: true, hand: plain, art: 'AH AS 2C 3D', eg: '2S 3H 5D',
      how: ['Half the pot goes to the highest hand and half to the lowest.', 'There are no side shows.'] },
    { id: 'faceoff', name: 'Face-off', group: CLASSIC, brief: 'Only 10, J, Q, K and A are dealt', max: 6, from: 'TJQKA', hand: plain, art: 'TS JH QC KD AS', eg: 'KS KH QD',
      how: ['All the cards from 2 to 9 are taken out, so almost everyone has something good.', 'Pairs and sequences turn up all the time. The best hand wins.'] },

    { id: 'skiprun', name: 'Skip Run', group: CLASSIC, brief: 'A sequence skips a number, like 5-7-9', hand: skipRun, art: '5S 7H 9D', eg: '5S 7H 9D',
      how: ['A sequence has to skip one number each time. 5-7-9 counts, but 5-6-7 does not.', 'A-3-5 is the best, then A-Q-10, then K-J-9, down to 6-4-2.', 'Everything else is as usual.'] },

    { id: 'hukam', name: 'Hukam', group: JOKERS, brief: 'The open card’s whole suit is jokers', hand: wildCards((x, cards, { open }) => x[1] === open[0][1]), setUp: turnUp(1), art: '7H 2H KH', eg: '9S 9D 2H', egOpen: '7H',
      how: ['One card is opened in the middle.', 'Every other card of its suit is a joker. That makes 12 jokers, so big hands come often.'] },
    { id: 'redblack', name: 'Red or Black', group: JOKERS, brief: 'All red or all black cards are jokers, picked at random', hand: wildCards((x, cards, { colour }) => isRed(x) === (colour === 'red')), setUp: (deck) => ({ open: [], colour: isRed(deck.pop()) ? 'red' : 'black' }), art: '5H 9D 5S 9C', eg: '9S 9C 2H', egColour: 'red',
      how: ['Each round, either all the red cards or all the black cards become jokers.', 'Half the pack is jokers, so you need something really good to win.'] },
    { id: 'ak47', name: 'AK47', group: JOKERS, brief: 'A, K, 4 and 7 are jokers', hand: ranks('AK47'), art: 'AS KH 4D 7C', eg: '9S 4H QD',
      how: ['Every A, K, 4 and 7 is a joker. A joker becomes any card you need.', 'Three jokers make a trail of Aces.'] },
    { id: 'love', name: '1942 Love Story', group: JOKERS, brief: 'A, 9, 4 and 2 are jokers', hand: ranks('A942'), art: 'AH 9H 4H 2H', eg: 'QS 9H QD',
      how: ['Every A, 9, 4 and 2 is a joker, from the name 1-9-4-2.'] },
    { id: 'jacks', name: 'One-Eyed Jacks', group: JOKERS, brief: 'J♥ and J♠ are jokers', hand: wildCards((x) => x === 'JH' || x === 'JS'), art: 'JH JS', eg: '9S JH 9D',
      how: ['The two Jacks drawn from the side, J♥ and J♠, are jokers.', 'J♦ and J♣ are normal cards.'] },
    { id: 'joker', name: 'Joker', group: JOKERS, brief: 'Cards matching the open card are jokers', hand: wildCards((x, cards, { open }) => x[0] === open[0][0]), setUp: turnUp(1), art: '8C 8H', eg: 'AH KH 8D', egOpen: '8C',
      how: ['One card is opened in the middle.', 'Every card with the same number is a joker.'] },
    { id: 'marriage', name: 'Marriage Joker', group: JOKERS, brief: 'The open card, one above and one below are jokers', hand: wildCards((x, cards, { open }) => nextTo(x, open[0])), setUp: turnUp(1), art: '6D 7S 8C', eg: '6D TC JC', egOpen: '7S',
      how: ['One card is opened in the middle.', 'That number, the one above it and the one below it are all jokers.', 'If an A opens, the jokers are K, A and 2.'] },
    { id: 'middle', name: 'Jokers in the Middle', group: JOKERS, brief: 'Every number between the open cards is a joker', hand: wildCards(between), setUp: middleCards, art: '3C ? 7D', eg: '4S QD QC', egOpen: '3C 7D',
      how: ['Two cards are opened in the middle.', 'Every number between them is a joker. The two open numbers are not.'] },
    { id: 'lowest', name: 'Lowest Joker', group: JOKERS, brief: 'Your lowest card and its pair are jokers', hand: wildCards((x, cards) => rank(x) === lowest(cards)), art: '4S KD QS', eg: '4S KS QS',
      how: ['The lowest card in your own hand is a joker.', 'If your lowest card is a pair, both are jokers.'] },
    { id: 'highest', name: 'Highest Joker', group: JOKERS, brief: 'Your highest card and its pair are jokers', hand: wildCards((x, cards) => rank(x) === highest(cards)), art: 'KS 5H 5D', eg: 'KS 5H 5D',
      how: ['The highest card in your own hand is a joker.', 'If your highest card is a pair, both are jokers.'] },
    { id: 'kinglittle', name: 'King Little', group: JOKERS, brief: 'Kings and your lowest card are jokers', hand: wildCards((x, cards) => x[0] === 'K' || rank(x) === lowest(cards)), art: 'KH 4C', eg: 'KS 9D 4C',
      how: ['Every King is a joker.', 'The lowest card in your own hand is a joker too. If it is a pair, both are.'] },
    { id: 'lallan', name: 'Lallan Kallan', group: JOKERS, brief: 'Your odd-coloured card is a joker', hand: wildCards((x, cards) => cards.filter((y) => isRed(y) === isRed(x)).length === 1), art: '9H 9D 2S', eg: '9H 9D 2S',
      how: ['Look at the colours in your hand. With 2 red and 1 black, the black card is a joker. With 2 black and 1 red, the red one is.', 'If all 3 are the same colour you have no joker.'] },
    { id: 'oddeven', name: 'Odd-Even', group: JOKERS, brief: 'Odd or even cards are jokers, picked at random each round', hand: wildCards((x, cards, { parity }) => low(x) % 2 === parity), setUp: (deck) => ({ open: [], parity: low(deck.pop()) % 2 }), art: '3S 5H 7C 9D', eg: 'AS JH 8D', egParity: 1,
      how: ['Each round, either all the odd cards or all the even cards become jokers.', 'A is 1, J is 11, Q is 12 and K is 13. So J and K are odd, and Q is even.'] },

    { id: 'packjack', name: 'Pack Jack', group: MOVING, brief: '3 open jokers. When someone packs, their cards replace them', hand: openRanks, setUp: turnUp(3), packed: (open, cards) => cards, art: '3S 6H 7D', eg: 'AS AD 3H', egOpen: '3S 6H 7D',
      how: ['Three cards are opened. Their numbers are jokers.', 'When someone packs, their 3 cards replace the open ones, so everyone’s jokers change.', 'A bad hand can turn into a great one, so think before you pack.'] },
    { id: 'waterfall', name: 'Waterfall', group: MOVING, brief: 'Packed cards fall into 3 lines. One line is your jokers', hand: waterfall, setUp: turnUp(3), packed: (open, cards) => [...open, ...cards], art: '5C 9D 2H KD', eg: 'QS 9H QD', egOpen: '5C 9D 2H',
      how: ['Three cards are opened. Each one starts a line.', 'When someone packs, their 3 cards fall into the lines, one in each.', 'One line is your jokers. The best line for your hand is picked for you.'] },
    { id: 'signal', name: 'Red Light Green Light', group: MOVING, brief: 'Packed cards fall into 3 lines. Black on top is green, red is stop', hand: (cards, { open }) => openRanks(cards, { open: linesOf(open).filter(isGreen).flat() }), setUp: turnUp(3), packed: (open, cards) => [...open, ...cards], art: '5C 9S 2H', eg: '5S 9H QD', egOpen: '5C 9S 2H',
      how: ['Three cards are opened. Each one starts a line with its own light.', 'If the newest card in a line is black, the light is green and every number in that line is a joker.', 'If it is red, the light is red and that line gives no jokers.', 'With 2 black and 1 red, both black lines are your jokers. With 3 red, nobody has any.', 'When someone packs, their 3 cards fall into the lines, one in each. The lights can all change.'] },
    { id: 'folding', name: 'Folding Joker', group: MOVING, brief: '2 closed cards, 1 open. Everyone’s open card is a joker', hand: openRanks, art: '9S ? 4D', eg: '9S 9H 4D', egOpen: '4D KC',
      setUp: (deck, hands) => ({ open: hands.map((h) => h[2]), secret: hands.map(() => deck.pop()) }), packed: (open, cards, hidden) => [...open, hidden],
      how: ['You get 2 closed cards and 1 open card. Those 3 are your hand.', 'Everyone’s open card is a joker for the whole table, including your own.', 'Each player also has a hidden card at the side. When someone packs, theirs opens and becomes one more joker.'] },
    { id: 'colourburst', name: 'Colour Burst', group: MOVING, brief: '3 cards open one by one: joker number, joker suit, then the burst card', hand: colourBurst, art: '6H ? ?', eg: '2C 9H 9D', egOpen: '6H 3C',
      setUp: (deck) => ({ open: deck.splice(0, 1), secret: deck.splice(0, 2) }), burst: true,
      how: ['The first card is open. Its number is a joker.', 'After everyone has bet once, the second card opens. Its whole suit is jokers.', 'After everyone has bet again, the third card opens. Anyone holding that number bursts and is out.', 'If it would put everyone out, nobody is out.'] },
    { id: 'packer', name: 'Packer’s Joker', group: MOVING, brief: '1 open joker. Whoever packs picks the next one', hand: openRanks, setUp: turnUp(1), packPicks: true, art: '7S ? QH', eg: '9S 9H QD', egOpen: 'QC',
      how: ['One card is opened. Its number is the joker.', 'Whoever packs chooses a new joker number for everyone still playing.', 'If they take too long, a number is picked at random.'] },
    { id: 'mine', name: 'What’s Mine Is Yours', group: MOVING, brief: 'Your card becomes the next player’s joker', noBlind: true, hand: openRanks, choose: 'gift', art: '7S 7H 7D', eg: '9S 9H QD', egOpen: 'QC',
      how: ['Everyone looks at their cards and chooses one of them.', 'Its number becomes the joker for the next player. You keep the card.', 'Only you can see your joker, and the player who gave it to you knows it too.', 'If you take too long, a card is picked at random.'] },
    { id: 'thumka', name: 'Thumka', group: MOVING, brief: '5 cards each. Push 2 into the middle row to change the jokers', cards: 5, max: 9, noBlind: true, laps: 2, hand: openRanks, setUp: turnUp(5), art: '9S 9H TD 4C 2S', eg: '9S 9H 4D', egOpen: '4C 2S 3S 7D JD',
      how: ['Everyone gets 5 cards and 5 cards are opened in a row. The numbers in the row are the jokers.', 'There are two compulsory rounds. In each one you pay one boot and add a card from your hand to the row.', 'Add it on the right and the leftmost card goes out. Add it on the left and the rightmost goes out.', 'Nobody can pack until both rounds are over. Then you play your last 3 cards as usual.'] },

    { id: 'shared', name: 'Shared Cards', group: MORE, brief: '2 cards each and 3 open for everyone. Your best 3 of the 5 play', cards: 2, hand: (cards, { open }) => best([{ cards: [...cards, ...open] }]), setUp: turnUp(3), art: '9S 2H 9D', eg: '9S 2H', egOpen: '9H 9D KC',
      how: ['You get 2 cards of your own. 3 more are opened in the middle for everyone.', 'Your best 3 out of those 5 are used.'] },
    { id: 'assume', name: 'Assume 1', group: MORE, brief: '2 cards, imagine the third', cards: 2, hand: (cards) => best([{ cards, jokers: 1 }]), art: '7H 9H ?', eg: '7H 9H',
      how: ['You get 2 cards. Imagine any third card to make your best hand.', 'You can’t imagine a card you already hold.'] },
    { id: 'discard', name: 'Discard One', group: MORE, brief: '4 cards, your best 3 play', cards: 4, noBlind: true, hand: plain, art: 'KS KH 2D KC', eg: 'KS KH 2D KC',
      how: ['Everyone gets 4 cards. Your best 3 are used.'] },
    { id: 'kissing', name: 'Kissing Running Jumping', group: MORE, brief: '5 cards. A pair, two in a row or a gap of one makes a joker', cards: 5, hand: kissing, art: '7S 7D 4C 5H QS', eg: '7S 7D 4C 5H QS',
      how: ['Two cards together can make one joker, in 3 ways.', 'Kissing is a pair, like 7-7. Running is two in a row, like 4-5. Jumping has a gap of one, like 4-6.', 'You can make up to 2 jokers, and both can be the same kind. 6-7 and Q-K make two.', 'A is low: A-2 runs and A-3 jumps, but K-A does nothing.'] },
    { id: 'total', name: 'Total Joker', group: MORE, brief: '5 cards. Cards adding up to the open card make a joker', cards: 5, noBlind: true, hand: total, setUp: turnUp(1), art: '5S 3C 8D', eg: '8D 5S 3C KH 2S', egOpen: '8C',
      how: ['One card is opened in the middle.', 'A card with that number is a joker. So is any group of your cards that adds up to it.', 'A is 1, J is 11, Q is 12 and K is 13.'] },
    { id: 'pairs', name: 'Pairs Are Jokers', group: MORE, brief: '7 cards. Each pair is a joker. No pair, you pack', cards: 7, max: 7, noBlind: true, hand: pairs, stuck: noPair, art: '5S 5D 9C 9H KS', eg: '5S 5D 9C 9H KS QS 3D',
      how: ['Everyone gets 7 cards. Each pair turns into one joker.', 'If you have no pair at all, you must pack.'] },

    { id: 'burst21', name: '21 Burst', group: NUMBERS, brief: 'Closest to 21 wins. Over 21, you are out', hand: burst21, goal: 'Closest to 21 wins.', stuck: (cards) => burst21(cards).score[0] < 0, art: 'KS 7H 4D', eg: 'KS 7H 4D',
      how: ['Add up your 3 cards. The closest to 21 wins.', 'J, Q and K are 10. A is 1 or 11, whichever helps you. The rest count as their number.', 'Go over 21 and you are burst. Once you have seen your cards you must pack.', 'You can still play blind and hope.'] },
    { id: 'c999', name: 'Close to 999', group: NUMBERS, brief: 'Make a number closest to 999. A is 1, 10 J Q K are 0', hand: closestTo(999), goal: 'Closest to 999 wins.', art: '9S 9H 9D', eg: 'TS AD 9C', how: NUMBER_HOW(999) },
    { id: 'c888', name: 'Close to 888', group: NUMBERS, brief: 'Make a number closest to 888. A is 1, 10 J Q K are 0', hand: closestTo(888), goal: 'Closest to 888 wins.', art: '8S 8H 8D', eg: '8S 9D KC', how: NUMBER_HOW(888) },
    { id: 'c555', name: 'Close to 555', group: NUMBERS, brief: 'Make a number closest to 555. A is 1, 10 J Q K are 0', hand: closestTo(555), goal: 'Closest to 555 wins.', art: '5S 5H 5D', eg: '5H 5C 6D', how: NUMBER_HOW(555) },

    { id: 'bust', name: 'Bust Card', group: OTHER, brief: 'One card opens. Hold that number and you are out', hand: (cards, info) => (bustCard(cards, info) ? { score: [-1], name: `Bust, has the ${Deck.word(rank(info.open[0]))}`, wild: [] } : plain(cards)), stuck: bustCard, setUp: turnUp(1), art: '7S 7H', eg: 'KS KH QD', egOpen: '7C',
      how: ['One card is opened in the middle. It is the bust card.', 'If you hold that number you are out. Once you have seen your cards you must pack.', 'You can still play blind and hope.'] },
    { id: 'forehead', name: 'Forehead', group: OTHER, brief: 'You see 1 of your cards. Everyone else sees your other 2', noBlind: true, forehead: true, hand: plain, art: 'KS ? ?', eg: 'KS KH QD',
      how: ['Everyone gets 3 cards. You see only the first one of yours.', 'Your other 2 are on your forehead: everyone sees them except you.', 'Bet on what you can see and how the others behave. A side show opens your cards to both of you.'] },
    { id: 'swap', name: 'Neighbour Swap', group: OTHER, brief: 'You may swap one card with the next player, both picking blind', noBlind: true, hand: plain, choose: 'swap', art: '4S ? KH', eg: 'KS KH QD',
      how: ['Everyone looks at their cards and says swap or keep, once, before the betting.', 'If you swap, one of your cards and one of the next player’s change places. Both are picked at random.', 'The player before you may swap with you too, so your cards can change even if you keep.', 'If you take too long, you keep.'] },
    { id: 'khush', name: 'Khush Na Khush', group: OTHER, brief: '1 card and 3 lives. Keep it or swap it. Last one standing takes the pot', cards: 1, lives: 3, hand: ([x]) => ({ score: [low(x)], name: Deck.word(rank(x)), wild: [] }), art: 'KH AS',
      how: ['Everyone pays the boot once, gets 1 card and has 3 lives. A is the lowest card and K is the highest.', 'On your turn say Khush to keep your card, or Na khush to swap it with the next player.', 'Only a King can refuse a swap. Then the turn just moves on.', 'The dealer plays last and swaps with the deck. If the deck shows a King, the dealer keeps the old card.', 'All cards open. The lowest card loses a life, and that life’s chips go in the pot. Two cards of the same number are both safe.', 'The last player with a life left takes the whole pot.'] },
    { id: 'laxmi', name: 'Mahalaxmi', group: OTHER, brief: 'One pot. Win Jack, Queen and King Little to take it', match: true, hand: wildCards((x, cards, { little = 'J' }) => x[0] === little || rank(x) === lowest(cards)), art: 'JH QH KH', eg: 'JS 9D 4C',
      how: ['Everyone pays the boot once. Then you play Jack Little, Queen Little and King Little, again and again.', 'In Jack Little, every Jack and the lowest card in your hand are jokers. Queen Little uses Queens and King Little uses Kings.', 'Winning a round does not win the pot. It wins you that Little, and the pot keeps growing.', 'The first player to win all three takes everything. Any order is fine, but the same one twice does not count.', 'If you pack, you are back in the next round. The deal moves on each time.', 'If fewer than 2 players have chips left to bet, the next hand decides the whole pot.'] },
    { id: 'cobra', name: 'Cobra', group: OTHER, brief: '1 card. You see everyone’s except your own', cards: 1, cobra: true, hand: single, art: '? KD', 
      how: ['Everyone gets 1 card, as if it were stuck to your forehead. You see all the others, but not your own.', 'Nobody packs. Everyone bets twice, then all the cards open.', 'The highest card wins and A is the highest. Equal cards share the pot.'] },
  ].map((g) => ({ cards: 3, max: 10, ...g }));

  const get = (id) => list.find((g) => g.id === id);
  const made = new WeakMap();
  function hand(id, cards, info) {
    const old = made.get(cards);
    if (old && old.id === id && old.info === info) return old.result;
    const result = get(id).hand(cards, info);
    made.set(cards, { id, info, result });
    return result;
  }
  const split = (text) => (text || '').split(' ').filter(Boolean);

  function compare(id, a, b, info, infoB = info) {
    const by = Deck.compare(hand(id, a, info).score, hand(id, b, infoB).score);
    return get(id).low ? -by : by;
  }

  function why(id, winner, loser, info, infoB = info) {
    const a = hand(id, winner, info);
    const b = hand(id, loser, infoB);
    const goal = get(id).goal ? ` ${get(id).goal}` : '';
    const i = a.score.findIndex((n, k) => n !== b.score[k]);
    if (i < 0) return `Both have ${a.name}. It is a tie.`;
    if (a.name !== b.name) return `${a.name} beats ${b.name}.${goal}`;
    if (i === a.score.length - 1) return `Both have ${a.name}, but the winner used fewer jokers.`;
    return `Both have ${a.name}, so the next card decides: ${Deck.word(a.score[i])} beats ${Deck.word(b.score[i])}.${goal}`;
  }

  function example(id) {
    const { eg, egOpen, egParity, egColour } = get(id);
    if (!eg) return null;
    const cards = split(eg);
    const info = { open: split(egOpen), parity: egParity, colour: egColour };
    return { cards, open: info.open, ...hand(id, cards, info) };
  }

  const deck = (id) => Deck.deck().filter((x) => !get(id).from || get(id).from.includes(x[0]));
  const mustPack = (id, cards, info) => !!get(id).stuck && get(id).stuck(cards, info);
  const setUp = (id, cards, hands = []) => (get(id).setUp ? get(id).setUp(cards, hands) : { open: [] });
  const lifeCost = (settings) => settings.life || settings.boot * 2;

  function entry(id, settings) {
    const g = get(id);
    return settings.boot * (1 + (g.laps || 0)) + (g.lives || 0) * lifeCost(settings);
  }

  function rules(id, settings) {
    const g = get(id);
    const own = g.lives ? { lives: g.lives, noBlind: true, sideshow: false, noShow: true }
      : g.cobra ? { cobra: true, maxBlinds: 0, sideshow: false, noShow: true } : g.split ? { sideshow: false } : g.match ? { match: true } : g.noBlind ? { noBlind: true } : {};
    return { ...own, entry: entry(id, settings) };
  }

  return { linesOf, isGreen, list, groups, get, hand, compare, why, example, deck, mustPack, setUp, lifeCost, entry, rules };
})();

if (typeof module !== 'undefined') module.exports = Games;
