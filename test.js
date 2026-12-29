const assert = require('node:assert');
globalThis.Engine = require('./engine.js');
globalThis.Rangoli = require('./rangoli.js');
const View = require('./view.js');

const { dispatch, fresh, undo, options, settle, audit } = Engine;
const ui = { sheet: null, error: '', selected: [] };
const play = (s, ...actions) => actions.reduce((acc, a) => dispatch(acc, typeof a === 'string' ? { type: a } : a), s);
const open = (names, settings = {}) => play(fresh(), { type: 'start', names, settings: { ...Engine.DEFAULTS, style: 'double', maxBlinds: 0, ...settings } });
const chips = (s) => Object.fromEntries(s.players.map((p) => [p.name, p.chips]));
const see = (s, id) => dispatch(s, { type: 'see', id });

function doublingMatchesTheTable() {
  let s = play(open(['A', 'B', 'C']), 'startRound');
  assert.equal(Engine.potTotal(s), 30);
  assert.equal(s.dealerId, 1);
  assert.equal(s.round.turn, 2);
  s = see(s, 2);
  assert.equal(options(s).call, 20);
  s = play(s, { type: 'bet' });
  s = see(s, 3);
  assert.equal(options(s).call, 40);
  s = play(s, { type: 'bet' });
  assert.equal(options(s).call, 40, 'blind pays half of the next seen bet');
  s = play(s, { type: 'bet' });
  s = play(s, 'fold');
  assert.equal(chips(s).C, 950);
  assert.equal(options(s).call, 160, 'seen pays double the stake, which has doubled 3 times');
}

function classicHoldsStakeUntilRaised() {
  let s = play(open(['A', 'B', 'C'], { style: 'classic' }), 'startRound');
  assert.equal(options(s).call, 10);
  assert.equal(options(s).raise, 20);
  s = play(s, { type: 'bet' });
  assert.equal(s.round.stake, 10);
  s = see(s, 3);
  assert.equal(options(s).call, 20);
  assert.equal(options(s).raise, 40);
  s = play(s, { type: 'bet', raise: true });
  assert.equal(s.round.stake, 20);
  assert.equal(options(s).call, 20, 'blind now pays the raised stake');
}

function lastPlayerTakesPotAndDealerRotates() {
  let s = play(open(['A', 'B', 'C']), 'startRound', 'fold', 'fold');
  assert.equal(s.phase, 'lobby');
  assert.deepEqual(chips(s), { A: 1020, B: 990, C: 990 });
  s = play(s, 'startRound');
  assert.equal(s.dealerId, 2);
  assert.equal(s.round.turn, 3);
}

function showAndTieSplit() {
  let s = play(open(['A', 'B'], { style: 'classic' }), 'startRound');
  assert.equal(options(s).show, 10);
  s = play(s, 'show');
  assert.equal(s.phase, 'showdown');
  assert.equal(s.round.showdown.pots[0].amount, 30);
  s = dispatch(s, { type: 'award', winners: [1, 2] });
  assert.equal(s.phase, 'lobby');
  assert.equal(chips(s).A + chips(s).B, 2000);
  assert.ok(Math.abs(chips(s).A - chips(s).B) <= 10);
}

function sideshowFlow() {
  let s = play(open(['A', 'B', 'C', 'D'], { style: 'classic', sideshowForced: false }), 'startRound');
  s = see(see(s, 2), 3);
  s = play(s, { type: 'bet' });
  assert.equal(options(s).sideshow.target, 2);
  const asked = play(s, 'sideshow');
  assert.equal(chips(asked).C, 970);
  const refused = dispatch(asked, { type: 'sideshowReply', accept: false });
  assert.equal(refused.round.turn, 4);
  assert.equal(Engine.seatOf(refused, 3).folded, false);
  let accepted = dispatch(asked, { type: 'sideshowReply', accept: true });
  accepted = dispatch(accepted, { type: 'sideshowResult', loser: 3 });
  assert.equal(Engine.seatOf(accepted, 3).folded, true);
  assert.equal(accepted.round.turn, 4);
  const blindTarget = see(play(open(['A', 'B', 'C']), 'startRound'), 2);
  assert.equal(options(blindTarget).sideshow, null, 'cannot ask a blind player');
  assert.throws(() => play(blindTarget, 'sideshow'), /not available/);
}

function allInIsMatchedByPlayersWhoStay() {
  let s = play(open(['A', 'B', 'C'], { style: 'classic', stack: 100 }), 'startRound');
  s.players[1].chips = 15;
  s.players[1].buyIn -= 75;
  assert.ok(audit(s));
  s = see(s, 2);
  assert.equal(options(s).callAllIn, true);
  assert.equal(options(s).shortBy, 5);
  s = play(s, { type: 'bet' });
  assert.equal(chips(s).B, 0);
  assert.equal(s.round.pots[0].amount, 45);
  s = see(s, 3);
  s = play(s, { type: 'bet' }, { type: 'bet', raise: true });
  assert.equal(s.round.pots[0].amount, 75, 'each player who stays matches the 15');
  assert.equal(s.round.pots[1].amount, 10);
  s = play(s, 'fold');
  assert.equal(s.phase, 'showdown');
  assert.equal(chips(s).A, 80, 'side pot went straight to its only live player');
  assert.equal(s.round.showdown.pots[s.round.showdown.idx].amount, 75);
  s = dispatch(s, { type: 'award', winners: [2] });
  assert.equal(chips(s).B, 75);
  assert.ok(audit(s));
}

function lastOpponentMustMatchAllInBeforeShow() {
  let s = play(open(['A', 'B'], { style: 'classic', stack: 100 }), 'startRound');
  s.players[1].chips = 15;
  s.players[1].buyIn -= 75;
  s = see(s, 2);
  s = play(s, { type: 'bet' });
  assert.equal(s.phase, 'betting', 'no free show');
  assert.equal(s.round.turn, 1);
  const o = options(s);
  assert.equal(o.matching, true);
  assert.equal(o.call, 15);
  assert.equal(o.show, null);
  assert.equal(o.raise, null);
  const packed = play(s, 'fold');
  assert.equal(chips(packed).B, 35, 'packing hands over the pot without matching');
  s = play(s, { type: 'bet' });
  assert.equal(s.phase, 'showdown');
  assert.equal(s.round.showdown.pots[0].amount, 50);
}

function borrowAndAddChips() {
  let s = play(open(['A', 'B', 'C'], { style: 'classic', stack: 100 }), 'startRound');
  s.players[1].chips = 5;
  s.players[1].buyIn -= 85;
  s = see(s, 2);
  assert.equal(options(s).shortBy, 15);
  s = dispatch(s, { type: 'borrow', from: 3, to: 2, amount: 15 });
  assert.equal(chips(s).B, 20);
  assert.equal(chips(s).C, 75);
  assert.equal(options(s).shortBy, 0);
  assert.equal(options(s).callAllIn, true);
  assert.throws(() => dispatch(s, { type: 'borrow', from: 3, to: 2, amount: 75 }), /only has/, 'a player still in cannot lend their last chip');
  s = dispatch(s, { type: 'rebuy', id: 2, amount: 50 });
  assert.equal(chips(s).B, 70);
  s = play(s, { type: 'bet' }, 'fold', 'fold');
  assert.equal(s.phase, 'lobby');
  const before = settle(s);
  assert.ok(before.every((x) => x.amount > 0));
  assert.deepEqual(s.loans, [{ from: 3, to: 2, amount: 15 }]);
  s = dispatch(s, { type: 'repay', from: 2, to: 3, amount: 15 });
  assert.deepEqual(s.loans, []);
  assert.deepEqual(settle(s), before, 'repaying never changes who owes whom overall');
  assert.equal(undo(s).loans.length, 1);
  assert.throws(() => dispatch(s, { type: 'repay', from: 2, to: 3, amount: 1 }), /no loan/);
}

function sideshowMustBeAcceptedWhenEnabled() {
  let s = play(open(['A', 'B', 'C', 'D']), 'startRound');
  s = see(see(s, 2), 3);
  s = play(s, { type: 'bet' }, 'sideshow');
  assert.equal(s.round.pending.stage, 'judge', 'no chance to refuse');
  assert.throws(() => dispatch(s, { type: 'sideshowReply', accept: false }), /No side show/);
}

function bootAllInAndShortStacksSitOut() {
  let s = open(['A', 'B', 'C'], { stack: 10 });
  s = play(s, 'startRound');
  assert.equal(s.phase, 'showdown');
  s = dispatch(s, { type: 'award', winners: [2] });
  assert.deepEqual(chips(s), { A: 0, B: 30, C: 0 });
  assert.throws(() => play(s, 'startRound'), /At least 2 players/);
  s = dispatch(s, { type: 'rebuy', id: 1, amount: 500 });
  s = play(s, 'startRound');
  assert.equal(s.round.seats.length, 2);
  assert.deepEqual(s.round.seats.map((x) => x.id), [1, 2]);
}

function limitsAreEnforced() {
  let s = play(open(['A', 'B', 'C'], { maxBlinds: 1, potLimit: 70 }), 'startRound');
  s = play(s, { type: 'bet' });
  s = play(s, { type: 'bet' });
  assert.equal(s.phase, 'betting');
  s = play(s, { type: 'bet' });
  assert.equal(s.phase, 'showdown', 'pot limit forces showdown');
  let t = play(open(['A', 'B', 'C'], { maxBlinds: 1 }), 'startRound', { type: 'bet' }, { type: 'bet' }, { type: 'bet' });
  assert.equal(options(t).mustSee, true);
  assert.throws(() => play(t, { type: 'bet' }), /Blind limit/);
  t = see(t, t.round.turn);
  assert.equal(options(t).mustSee, false);
  const capped = play(open(['A', 'B'], { stakeCap: 20 }), 'startRound', { type: 'bet' }, { type: 'bet' }, { type: 'bet' });
  assert.equal(capped.round.stake, 20);
}

function undoRestoresEverything() {
  let s = play(open(['A', 'B', 'C']), 'startRound', 'fold', 'fold');
  const finished = s;
  assert.equal(s.history.length, 1);
  s = undo(s);
  assert.equal(s.phase, 'betting');
  assert.equal(s.history.length, 0);
  assert.deepEqual(chips(s), { A: 990, B: 1000 - 10, C: 990 });
  assert.equal(chips(finished).A, 1020, 'older state is untouched');
}

function settleBalances() {
  const players = [
    { id: 1, name: 'A', chips: 1500, buyIn: 1000 },
    { id: 2, name: 'B', chips: 200, buyIn: 1000 },
    { id: 3, name: 'C', chips: 1300, buyIn: 1000 },
  ];
  assert.deepEqual(settle({ players, loans: [] }), [
    { from: 'B', to: 'A', amount: 500 },
    { from: 'B', to: 'C', amount: 300 },
  ]);
}

function setupRejectsBadInput() {
  assert.throws(() => open(['A']), /at least 2/);
  assert.throws(() => open(['A', 'a']), /already at the table/);
  assert.throws(() => open(['A', 'B'], { boot: 0 }), /Boot/);
  assert.throws(() => open(['A', 'B'], { boot: '1.5' }), /Boot/);
  assert.throws(() => open(['A', 'B'], { stack: 5 }), /Chips per player/);
  assert.equal(View.render(open(['<b>x</b>', 'B']), ui).includes('<b>x</b>'), false, 'names are escaped');
}

function legalActions(s) {
  const out = [];
  if (s.phase === 'lobby') {
    out.push({ type: 'startRound' });
    s.players.forEach((p) => {
      if (p.chips < s.settings.boot) out.push({ type: 'rebuy', id: p.id, amount: 300 });
    });
    out.push({ type: 'sit', id: s.players[Math.floor(Math.random() * s.players.length)].id });
  } else if (s.phase === 'showdown') {
    const { live } = s.round.showdown.pots[s.round.showdown.idx];
    out.push({ type: 'award', winners: [live[Math.floor(Math.random() * live.length)]] }, { type: 'award', winners: live });
  } else if (s.round.pending) {
    const { from, to, stage } = s.round.pending;
    if (stage === 'ask') out.push({ type: 'sideshowReply', accept: true }, { type: 'sideshowReply', accept: false });
    else out.push({ type: 'sideshowResult', loser: from }, { type: 'sideshowResult', loser: to });
  } else {
    const o = options(s);
    out.push({ type: 'fold' });
    if (o.status === 'blind') out.push({ type: 'see', id: o.id });
    if (o.shortBy) {
      const giver = s.players.find((p) => p.id !== o.id && p.chips > 1);
      if (giver) out.push({ type: 'borrow', from: giver.id, to: o.id, amount: 1 });
      out.push({ type: 'rebuy', id: o.id, amount: o.shortBy });
    }
    if (o.call !== null) out.push({ type: 'bet' }, { type: 'bet' }, { type: 'bet' });
    if (o.raise !== null) out.push({ type: 'bet', raise: true });
    if (o.show !== null) out.push({ type: 'show' });
    if (o.sideshow) out.push({ type: 'sideshow' }, { type: 'sideshow' });
  }
  return out;
}

function fuzzThousandsOfMoves() {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  let moves = 0;
  let rounds = 0;
  for (let game = 0; game < 60; game++) {
    const count = 2 + Math.floor(Math.random() * 9);
    let s = open(Array.from({ length: count }, (_, i) => `P${i}`), {
      style: pick(['double', 'classic']),
      boot: pick([1, 5, 10, 25]),
      stack: pick([25, 100, 333, 1000]),
      maxBlinds: pick([0, 0, 2, 4]),
      stakeCap: pick([0, 0, 25, 160]),
      potLimit: pick([0, 0, 200, 1024]),
      sideshow: pick([true, false]),
      sideshowForced: pick([true, false]),
    });
    for (let step = 0; step < 250; step++) {
      const list = legalActions(s);
      let action = pick(list);
      if (Math.random() < 0.03) s = undo(s);
      else {
        try {
          s = dispatch(s, action);
        } catch (e) {
          if (action.type === 'startRound' && /At least 2 players/.test(e.message)) {
            s = s.players.filter((p) => !p.sitting).reduce((acc, p) => dispatch(acc, { type: 'sit', id: p.id }), s);
            continue;
          }
          throw new Error(`${action.type} failed in ${s.phase}: ${e.message}`);
        }
        moves++;
        if (action.type === 'startRound') rounds++;
      }
      assert.ok(audit(s), `chips must balance after ${action.type}`);
      assert.ok(Engine.isValid(JSON.parse(JSON.stringify(s))), 'state must survive a save and reload');
      if (s.round && s.phase === 'betting' && !s.round.pending) {
        const seat = Engine.seatOf(s, s.round.turn);
        assert.ok(!seat.folded && !seat.allIn, 'turn must be on someone who can act');
      }
      const html = View.render(s, { sheet: pick(['ledger', 'players', 'rules', null]), error: '', selected: [] });
      const bad = html.search(/undefined|NaN|Infinity/);
      assert.ok(bad < 0, `render leaked a bad value in ${s.phase}: ${html.slice(bad - 40, bad + 40)}`);
    }
  }
  console.log(`  fuzz: ${moves} moves over ${rounds} rounds`);
}

function everyMoveDrawsARing() {
  let s = play(open(['A', 'B', 'C']), 'startRound', { type: 'bet' });
  s = play(see(s, 3), { type: 'bet' }, 'fold', { type: 'bet' }, 'show', { type: 'award', winners: [3] });
  const { moves } = s.history[s.history.length - 1];
  assert.deepEqual(moves.map((m) => m.kind), ['boot', 'blind', 'see', 'chaal', 'pack', 'blind', 'show', 'win']);
  const { rings, total } = Rangoli.layout(moves);
  assert.equal(rings.length, moves.length);
  rings.forEach((ring, i) => assert.equal(ring.r0, i ? rings[i - 1].r1 : 0, 'rings must touch without overlapping'));
  assert.equal(rings[rings.length - 1].r1, total);
}

function savedGameSurvivesReload() {
  const s = play(open(['A', 'B', 'C']), 'startRound', { type: 'bet' });
  const restored = JSON.parse(JSON.stringify(s));
  assert.ok(Engine.isValid(restored));
  const next = dispatch(restored, { type: 'bet' });
  assert.equal(undo(next).round.turn, s.round.turn);
  assert.equal(Engine.isValid({ v: 1, phase: 'lobby' }), false);
  assert.equal(Engine.isValid(null), false);
  const tampered = JSON.parse(JSON.stringify(s));
  tampered.players[0].chips += 5;
  assert.equal(Engine.isValid(tampered), false);
}

function rulesStayReadableDuringARound() {
  const lobby = open(['A', 'B', 'C']);
  const sheet = { ...ui, sheet: 'rules' };
  assert.ok(View.render(lobby, sheet).includes('data-form="settings"'));
  const html = View.render(play(lobby, 'startRound'), sheet);
  assert.ok(html.includes('Hands, highest first'));
  assert.equal(html.includes('data-form="settings"'), false, 'rules cannot change mid-round');
}

function ruleErrorsUseTheFieldNames() {
  const start = (settings) => () => open(['A', 'B'], settings);
  assert.throws(start({ stack: 5 }), /^Error: Chips per player/);
  assert.throws(start({ maxBlinds: -1 }), /^Error: Blind turns/);
}

const tests = [doublingMatchesTheTable, classicHoldsStakeUntilRaised, lastPlayerTakesPotAndDealerRotates, showAndTieSplit, sideshowFlow, allInIsMatchedByPlayersWhoStay, lastOpponentMustMatchAllInBeforeShow, borrowAndAddChips, sideshowMustBeAcceptedWhenEnabled, bootAllInAndShortStacksSitOut, limitsAreEnforced, undoRestoresEverything, settleBalances, setupRejectsBadInput, everyMoveDrawsARing, savedGameSurvivesReload, rulesStayReadableDuringARound, ruleErrorsUseTheFieldNames, fuzzThousandsOfMoves];
let failed = 0;
tests.forEach((t) => {
  try {
    t();
    console.log(`ok   ${t.name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${t.name}\n     ${e.message}`);
  }
});
process.exit(failed ? 1 : 0);
