const Engine = (() => {
  const MAX_PLAYERS = 10;
  const MAX_UNDO = 60;
  const DEFAULTS = { boot: 10, stack: 1000, style: 'classic', maxBlinds: 2, stakeCap: 0, potLimit: 0, life: 0, sideshow: true, sideshowForced: true };

  const fail = (msg) => { throw new Error(msg); };
  const inr = (n) => '₹' + Number(n).toLocaleString('en-IN');

  function fresh(previous) {
    return {
      v: 1,
      phase: 'setup',
      settings: { ...DEFAULTS },
      players: [],
      nextId: 1,
      dealerId: null,
      roundNo: 0,
      round: null,
      last: null,
      label: '',
      loans: [],
      history: [],
      undo: [],
      draft: previous || { names: ['', '', '', ''], settings: { ...DEFAULTS } },
    };
  }

  function whole(value, min, label) {
    const n = Number(value);
    if (value === '' || !Number.isInteger(n) || n < min || n > 100000000) fail(`${label} must be a whole number of at least ${min}.`);
    return n;
  }

  function cleanSettings(raw) {
    const boot = whole(raw.boot, 1, 'Boot');
    const stack = whole(raw.stack, boot, 'Chips per player');
    const stakeCap = whole(raw.stakeCap || 0, 0, 'Stake cap');
    if (stakeCap && stakeCap < boot) fail('Stake cap must be at least the boot, or 0 for no cap.');
    return {
      boot,
      stack,
      stakeCap,
      maxBlinds: whole(raw.maxBlinds || 0, 0, 'Blind turns'),
      potLimit: whole(raw.potLimit || 0, 0, 'Pot limit'),
      life: whole(raw.life || 0, 0, 'Life cost'),
      style: raw.style === 'classic' ? 'classic' : 'double',
      sideshow: !!raw.sideshow,
      sideshowForced: raw.sideshowForced !== false,
    };
  }

  function cleanName(s, name, selfId) {
    const clean = String(name || '').trim().slice(0, 20);
    if (!clean) fail('Every player needs a name.');
    if (s.players.some((p) => p.id !== selfId && p.name.toLowerCase() === clean.toLowerCase())) fail(`${clean} is already at the table.`);
    return clean;
  }

  const player = (s, id) => s.players.find((p) => p.id === id) || fail('That player is not at the table.');
  const seatOf = (s, id) => s.round.seats.find((x) => x.id === id) || fail('That player is not in this round.');
  const live = (s) => s.round.seats.filter((x) => !x.folded);
  const active = (s) => live(s).filter((x) => !x.allIn);
  const potTotal = (s) => s.round.pots.reduce((sum, p) => sum + p.amount, 0);
  const openPot = (s) => s.round.pots[s.round.pots.length - 1];

  function log(s, text) {
    s.label = text;
    if (s.round) s.round.log.push(text);
  }

  function mark(s, kind, ids, amount = 0) {
    s.round.moves = [...(s.round.moves || []), { kind, ids, amount }];
  }

  function pay(s, seat, amount) {
    const p = player(s, seat.id);
    const paid = Math.min(amount, p.chips);
    p.chips -= paid;
    seat.paid += paid;
    let left = paid;
    s.round.pots.slice(0, -1).forEach((pot) => {
      const owed = (pot.owed && pot.owed[seat.id]) || 0;
      const portion = Math.min(owed, left);
      if (!portion) return;
      pot.amount += portion;
      pot.owed[seat.id] -= portion;
      left -= portion;
    });
    openPot(s).amount += left;
    if (p.chips === 0) seat.allIn = true;
    return { paid, toOpen: left };
  }

  const owedBy = (s, id) => s.round.pots.reduce((sum, pot) => sum + ((pot.owed && pot.owed[id]) || 0), 0);

  // ponytail: an all-in pot takes a match of the all-in from each player who stays; anything above that is a side pot. Per-level side pots would break here because blind and seen players legitimately pay different amounts.
  function closePot(s, match) {
    const ids = active(s).map((x) => x.id);
    if (match) openPot(s).owed = Object.fromEntries(ids.map((id) => [id, match]));
    s.round.pots.push({ amount: 0, eligible: ids });
  }

  function advance(s) {
    const { seats } = s.round;
    let i = seats.findIndex((x) => x.id === s.round.turn);
    for (let step = 0; step < seats.length; step++) {
      i = (i + 1) % seats.length;
      if (!seats[i].folded && !seats[i].allIn) {
        s.round.turn = seats[i].id;
        return;
      }
    }
  }

  function prevLive(s, id) {
    const { seats } = s.round;
    let i = seats.findIndex((x) => x.id === id);
    for (let step = 0; step < seats.length; step++) {
      i = (i - 1 + seats.length) % seats.length;
      if (!seats[i].folded && seats[i].id !== id) return seats[i];
    }
    return null;
  }

  function buildShowdownPots(s) {
    const isLive = (id) => !seatOf(s, id).folded;
    const out = [];
    let carry = 0;
    for (let i = s.round.pots.length - 1; i >= 0; i--) {
      const pot = s.round.pots[i];
      const eligible = pot.eligible.filter(isLive);
      if (!eligible.length) { carry += pot.amount; continue; }
      const amount = pot.amount + carry;
      carry = 0;
      if (!amount) continue;
      const prior = out[out.length - 1];
      if (prior && prior.live.join() === eligible.join()) prior.amount += amount;
      else out.push({ amount, live: eligible });
    }
    return out;
  }

  function finish(s) {
    const r = s.round;
    const payouts = r.seats.filter((x) => x.won).map((x) => ({ name: player(s, x.id).name, id: x.id, won: x.won, net: x.won - x.paid }));
    const total = r.seats.reduce((sum, x) => sum + x.won, 0);
    const text = payouts.length > 1
      ? `${payouts.map((x) => `${x.name} ${inr(x.won)}`).join(', ')}`
      : `${payouts[0].name} won ${inr(total)}`;
    log(s, text);
    mark(s, 'win', payouts.map((x) => x.id), total);
    s.last = { n: r.n, pot: total, text, reason: r.showdown.reason, winners: payouts.map((x) => x.id) };
    s.history.push({ type: 'round', n: r.n, pot: total, text, log: r.log, moves: s.round.moves });
    s.round = null;
    s.phase = 'lobby';
  }

  function resolveUncontested(s) {
    const sd = s.round.showdown;
    while (sd.idx < sd.pots.length && sd.pots[sd.idx].live.length === 1) {
      const pot = sd.pots[sd.idx];
      player(s, pot.live[0]).chips += pot.amount;
      seatOf(s, pot.live[0]).won += pot.amount;
      sd.idx++;
    }
    if (sd.idx >= sd.pots.length) finish(s);
  }

  function toShowdown(s, reason) {
    const { match } = s.round.rules || {};
    const pots = match ? [{ amount: potTotal(s), live: live(s).map((x) => x.id) }] : buildShowdownPots(s);
    s.round.pending = null;
    s.round.showdown = { reason, pots, idx: 0 };
    s.round.pots = [];
    s.phase = 'showdown';
    if (match) return;
    resolveUncontested(s);
  }

  const overLimit = (s) => !!s.settings.potLimit && !(s.round.rules && s.round.rules.match) && potTotal(s) >= s.settings.potLimit;

  function roundEnded(s) {
    if (live(s).length === 1) { toShowdown(s, 'last'); return true; }
    const stillIn = active(s);
    if (stillIn.length === 0 || (stillIn.length === 1 && !owedBy(s, stillIn[0].id))) { toShowdown(s, 'allin'); return true; }
    if (overLimit(s)) { toShowdown(s, 'limit'); return true; }
    return false;
  }

  function options(s) {
    if (s.phase !== 'betting' || s.round.pending) return null;
    const set = { ...s.settings, ...s.round.rules };
    const { stake } = s.round;
    const seat = seatOf(s, s.round.turn);
    const p = player(s, seat.id);
    const base = seat.status === 'seen' ? stake * 2 : stake;
    if (active(s).length === 1) {
      const owed = owedBy(s, seat.id);
      return { id: seat.id, status: seat.status, mustSee: false, matching: true, call: Math.min(owed, p.chips), callAllIn: p.chips <= owed, shortBy: Math.max(0, owed - p.chips), raise: null, show: null, sideshow: null };
    }
    const mustSee = seat.status === 'blind' && set.maxBlinds > 0 && seat.blinds >= set.maxBlinds;
    const cap = s.settings.stakeCap;
    const canRaise = s.settings.style === 'classic' && !mustSee && p.chips >= base * 2 && (!cap || stake * 2 <= cap);
    const liveCount = live(s).length;
    const target = prevLive(s, seat.id);
    const canSideshow = set.sideshow && seat.status === 'seen' && liveCount >= 3 && p.chips > base && target && target.status === 'seen';
    return {
      id: seat.id,
      status: seat.status,
      mustSee,
      call: mustSee ? null : Math.min(base, p.chips),
      callAllIn: p.chips <= base,
      shortBy: mustSee ? 0 : Math.max(0, base - p.chips),
      raise: canRaise ? base * 2 : null,
      show: liveCount === 2 && !mustSee && !set.noShow ? Math.min(base, p.chips) : null,
      sideshow: canSideshow ? { cost: base, target: target.id } : null,
    };
  }

  function raiseStake(s) {
    const next = s.round.stake * 2;
    if (!s.settings.stakeCap || next <= s.settings.stakeCap) s.round.stake = next;
  }

  const inBetting = (s) => { if (s.phase !== 'betting') fail('No betting is open right now.'); };
  const inLobby = (s) => { if (s.phase !== 'lobby') fail('Finish the round first.'); };

  function loansOf(s) {
    if (!s.loans) s.loans = [];
    return s.loans;
  }

  function canTopUp(s, id) {
    if (s.phase !== 'lobby' && s.phase !== 'betting') fail('Chips can only change hands before the showdown.');
    const seat = s.round && s.round.seats.find((x) => x.id === id);
    if (seat && seat.allIn) fail(`${player(s, id).name} is already all-in for this round.`);
  }

  function moveChips(s, from, to, amount) {
    canTopUp(s, to);
    if (from === to) fail('Pick a different player to borrow from.');
    const giver = player(s, from);
    const n = whole(amount, 1, 'Amount');
    const seat = s.round && s.round.seats.find((x) => x.id === from);
    const staysIn = seat && !seat.folded && !seat.allIn;
    if (n > giver.chips || (staysIn && n === giver.chips)) fail(`${giver.name} only has ${inr(staysIn ? giver.chips - 1 : giver.chips)} to give right now.`);
    giver.chips -= n;
    player(s, to).chips += n;
    return n;
  }

  const reducers = {
    start(s, { names, settings }) {
      if (s.phase !== 'setup') fail('The game has already started.');
      s.settings = cleanSettings(settings);
      const entered = names.map((x) => String(x).trim()).filter(Boolean);
      if (entered.length < 2) fail('You need at least 2 players.');
      if (entered.length > MAX_PLAYERS) fail(`The table seats ${MAX_PLAYERS} at most.`);
      entered.forEach((name) => {
        const clean = cleanName(s, name);
        s.players.push({ id: s.nextId++, name: clean, chips: s.settings.stack, buyIn: s.settings.stack, sitting: true });
      });
      s.phase = 'lobby';
      s.label = 'Table opened';
    },

    settings(s, { settings }) {
      inLobby(s);
      s.settings = cleanSettings(settings);
      s.label = 'Rules changed';
    },

    addPlayer(s, { name }) {
      inLobby(s);
      if (s.players.length >= MAX_PLAYERS) fail(`The table seats ${MAX_PLAYERS} at most.`);
      const clean = cleanName(s, name);
      s.players.push({ id: s.nextId++, name: clean, chips: s.settings.stack, buyIn: s.settings.stack, sitting: true });
      s.history.push({ type: 'buyin', name: clean, amount: s.settings.stack });
      s.label = `${clean} joined with ${inr(s.settings.stack)}`;
    },

    rename(s, { id, name }) {
      inLobby(s);
      const p = player(s, id);
      p.name = cleanName(s, name, id);
      s.label = `Renamed to ${p.name}`;
    },

    rebuy(s, { id, amount }) {
      canTopUp(s, id);
      const p = player(s, id);
      const n = whole(amount, 1, 'Amount');
      p.chips += n;
      p.buyIn += n;
      s.history.push({ type: 'buyin', name: p.name, amount: n });
      log(s, `${p.name} added ${inr(n)} in chips`);
    },

    borrow(s, { from, to, amount }) {
      const n = moveChips(s, from, to, amount);
      const reverse = loansOf(s).find((l) => l.from === to && l.to === from);
      if (reverse) reverse.amount -= n;
      else {
        const loan = loansOf(s).find((l) => l.from === from && l.to === to);
        if (loan) loan.amount += n;
        else s.loans.push({ from, to, amount: n });
      }
      s.loans = s.loans.map((l) => (l.amount < 0 ? { from: l.to, to: l.from, amount: -l.amount } : l)).filter((l) => l.amount > 0);
      const text = `${player(s, to).name} borrowed ${inr(n)} from ${player(s, from).name}`;
      s.history.push({ type: 'loan', text });
      log(s, text);
    },

    repay(s, { from, to, amount }) {
      const loan = loansOf(s).find((l) => l.from === to && l.to === from) || fail('There is no loan to repay.');
      if (Number(amount) > loan.amount) fail(`Only ${inr(loan.amount)} is owed on this loan.`);
      const n = moveChips(s, from, to, amount);
      loan.amount -= n;
      s.loans = s.loans.filter((l) => l.amount > 0);
      const text = `${player(s, from).name} repaid ${inr(n)} to ${player(s, to).name}`;
      s.history.push({ type: 'loan', text });
      log(s, text);
    },

    sit(s, { id }) {
      inLobby(s);
      const p = player(s, id);
      p.sitting = !p.sitting;
      s.label = `${p.name} ${p.sitting ? 'sat back in' : 'sat out'}`;
    },

    startRound(s, { rules = {} }) {
      inLobby(s);
      const { boot } = s.settings;
      const entry = rules.entry || boot;
      const ready = s.players.filter((p) => p.sitting && p.chips >= entry);
      if (ready.length < 2) fail(`At least 2 players need ${inr(entry)} or more to start.`);
      const order = s.players.map((p) => p.id);
      const from = order.indexOf(s.dealerId);
      let dealer = null;
      for (let step = 1; step <= order.length && dealer === null; step++) {
        const candidate = order[(from + step + order.length) % order.length];
        if (ready.some((p) => p.id === candidate)) dealer = candidate;
      }
      s.dealerId = dealer;
      s.roundNo++;
      s.last = null;
      s.round = {
        n: s.roundNo,
        rules,
        stake: boot,
        turn: dealer,
        pending: null,
        showdown: null,
        log: [],
        moves: [],
        pots: [{ amount: 0, eligible: ready.map((p) => p.id) }],
        seats: ready.map((p) => ({ id: p.id, status: rules.noBlind ? 'seen' : 'blind', folded: false, allIn: false, blinds: 0, paid: 0, won: 0 })),
      };
      s.phase = 'betting';
      s.round.seats.forEach((seat) => pay(s, seat, boot));
      mark(s, 'boot', ready.map((p) => p.id), boot);
      log(s, `Round ${s.roundNo}: ${inr(boot)} boot from ${ready.length} players`);
      if (s.round.seats.some((x) => x.allIn)) closePot(s, 0);
      if (!roundEnded(s)) advance(s);
    },

    see(s, { id }) {
      inBetting(s);
      const seat = seatOf(s, id);
      if (seat.folded) fail('That player has already packed.');
      if (seat.status === 'seen') fail('Those cards are already seen.');
      seat.status = 'seen';
      mark(s, 'see', [id]);
      log(s, `${player(s, id).name} saw their cards`);
    },

    bet(s, { raise }) {
      inBetting(s);
      const o = options(s) || fail('Answer the side show first.');
      if (o.mustSee) fail('Blind limit reached. See your cards or pack.');
      if (raise && o.raise === null) fail('A raise is not available here.');
      const seat = seatOf(s, o.id);
      const name = player(s, o.id).name;
      const wanted = o.matching ? o.call : raise ? o.raise : (seat.status === 'seen' ? s.round.stake * 2 : s.round.stake);
      const { paid, toOpen } = pay(s, seat, wanted);
      if (seat.status === 'blind') seat.blinds++;
      if (!o.matching && paid === wanted && (raise || s.settings.style === 'double')) raiseStake(s);
      mark(s, seat.allIn ? 'allin' : raise ? 'raise' : seat.status === 'blind' ? 'blind' : 'chaal', [o.id], paid);
      const word = o.matching ? 'called the all-in with' : seat.status === 'blind' ? 'blind' : 'chaal';
      log(s, seat.allIn ? `${name} all-in ${inr(paid)}` : `${name} ${raise ? 'raised' : word} ${inr(paid)}`);
      if (seat.allIn) closePot(s, toOpen);
      if (!roundEnded(s)) advance(s);
    },

    fold(s) {
      inBetting(s);
      options(s) || fail('Answer the side show first.');
      const seat = seatOf(s, s.round.turn);
      seat.folded = true;
      mark(s, 'pack', [seat.id]);
      log(s, `${player(s, seat.id).name} packed`);
      if (!roundEnded(s)) advance(s);
    },

    show(s) {
      inBetting(s);
      const o = options(s);
      if (!o || o.show === null) fail('A show needs exactly 2 players left.');
      const { paid } = pay(s, seatOf(s, o.id), o.show);
      mark(s, 'show', [o.id], paid);
      log(s, `${player(s, o.id).name} paid ${inr(paid)} for a show`);
      toShowdown(s, 'show');
    },

    ante(s, { text }) {
      inBetting(s);
      const seat = seatOf(s, s.round.turn);
      const { paid, toOpen } = pay(s, seat, s.settings.boot);
      mark(s, seat.allIn ? 'allin' : 'chaal', [seat.id], paid);
      log(s, `${player(s, seat.id).name} paid ${inr(paid)} and ${text}`);
      if (seat.allIn) closePot(s, toOpen);
      if (!roundEnded(s)) advance(s);
    },

    drop(s, { ids, text }) {
      inBetting(s);
      ids.forEach((id) => { seatOf(s, id).folded = true; });
      if (ids.length) mark(s, 'pack', ids);
      log(s, text);
      if (ids.length && !roundEnded(s) && ids.includes(s.round.turn)) advance(s);
    },

    turn(s, { id, text }) {
      inBetting(s);
      s.round.turn = seatOf(s, id).id;
      if (text) log(s, text);
    },

    life(s, { id, amount, out }) {
      inBetting(s);
      const seat = seatOf(s, id);
      const p = player(s, id);
      const paid = Math.min(amount, p.chips);
      p.chips -= paid;
      seat.paid += paid;
      openPot(s).amount += paid;
      mark(s, out ? 'pack' : 'chaal', [id], paid);
      log(s, `${p.name} lost ${out ? 'the last life and is out' : 'a life'}. ${inr(paid)} goes in the pot`);
      if (!out) return;
      seat.folded = true;
      if (live(s).length === 1) toShowdown(s, 'lives');
    },

    reveal(s) {
      inBetting(s);
      toShowdown(s, 'reveal');
    },

    sideshow(s) {
      inBetting(s);
      const o = options(s);
      if (!o || !o.sideshow) fail('A side show is not available here.');
      const seat = seatOf(s, o.id);
      pay(s, seat, o.sideshow.cost);
      if (s.settings.style === 'double') raiseStake(s);
      mark(s, 'sideshow', [o.id, o.sideshow.target], o.sideshow.cost);
      log(s, `${player(s, o.id).name} chaal ${inr(o.sideshow.cost)} and asked ${player(s, o.sideshow.target).name} for a side show`);
      if (overLimit(s)) { toShowdown(s, 'limit'); return; }
      s.round.pending = { from: o.id, to: o.sideshow.target, stage: s.settings.sideshowForced === false ? 'ask' : 'judge' };
    },

    sideshowReply(s, { accept }) {
      inBetting(s);
      const pending = s.round.pending;
      if (!pending || pending.stage !== 'ask') fail('No side show is waiting for an answer.');
      if (accept) {
        pending.stage = 'judge';
        log(s, `${player(s, pending.to).name} accepted the side show`);
        return;
      }
      log(s, `${player(s, pending.to).name} refused the side show`);
      s.round.pending = null;
      advance(s);
    },

    sideshowResult(s, { loser }) {
      inBetting(s);
      const pending = s.round.pending;
      if (!pending || pending.stage !== 'judge') fail('No side show is being compared.');
      if (loser !== pending.from && loser !== pending.to) fail('Pick one of the two players.');
      seatOf(s, loser).folded = true;
      mark(s, 'pack', [loser]);
      log(s, `${player(s, loser).name} lost the side show and packed`);
      s.round.pending = null;
      if (!roundEnded(s)) advance(s);
    },

    carry(s, { text }) {
      const r = s.round;
      if (s.phase !== 'showdown' || !r.rules.match) fail('There is no pot to carry.');
      const order = r.seats.map((x) => x.id);
      s.dealerId = order[(order.indexOf(s.dealerId) + 1) % order.length];
      s.round = {
        ...r,
        stake: s.settings.boot,
        turn: s.dealerId,
        showdown: null,
        pots: [{ amount: r.showdown.pots[0].amount, eligible: order }],
        seats: r.seats.map((x) => ({ ...x, status: 'blind', folded: false, allIn: !player(s, x.id).chips, blinds: 0 })),
      };
      s.phase = 'betting';
      log(s, text);
      if (s.round.seats.some((x) => x.allIn)) closePot(s, 0);
      if (!roundEnded(s)) advance(s);
    },

    award(s, { winners, parts = [winners] }) {
      if (s.phase !== 'showdown') fail('There is no pot to award.');
      const sd = s.round.showdown;
      const pot = sd.pots[sd.idx];
      const split = (total, ways) => ways.map((_, i) => Math.floor(total / ways.length) + (i < total % ways.length ? 1 : 0));
      const groups = parts.map((ids) => pot.live.filter((id) => ids.includes(id)));
      if (groups.some((ids) => !ids.length)) fail('Pick who won this pot.');
      split(pot.amount, groups).forEach((total, g) => split(total, groups[g]).forEach((amount, i) => {
        player(s, groups[g][i]).chips += amount;
        seatOf(s, groups[g][i]).won += amount;
      }));
      sd.idx++;
      resolveUncontested(s);
    },
  };

  function audit(s) {
    const pots = !s.round ? 0
      : s.round.showdown ? s.round.showdown.pots.slice(s.round.showdown.idx).reduce((sum, p) => sum + p.amount, 0)
        : potTotal(s);
    const chips = s.players.reduce((sum, p) => sum + p.chips, 0);
    const buyIn = s.players.reduce((sum, p) => sum + p.buyIn, 0);
    return chips + pots === buyIn && s.players.every((p) => Number.isInteger(p.chips) && p.chips >= 0);
  }

  function dispatch(s, action) {
    const reducer = reducers[action.type] || fail(`Unknown action: ${action.type}`);
    const next = structuredClone({ ...s, undo: null, history: null, draft: null });
    next.history = s.history.slice();
    next.draft = s.draft;
    reducer(next, action);
    if (!audit(next)) fail('That move would not add up, so it was cancelled.');
    const snapshot = { ...s, undo: undefined, history: undefined, draft: undefined, historyLen: s.history.length };
    next.undo = action.type === 'start' ? [] : [...s.undo, snapshot].slice(-MAX_UNDO);
    return next;
  }

  function undo(s) {
    if (!s.undo.length) return s;
    const { historyLen, ...snapshot } = s.undo[s.undo.length - 1];
    return { ...snapshot, history: s.history.slice(0, historyLen), undo: s.undo.slice(0, -1), draft: s.draft };
  }

  function netOf(s, p) {
    const loans = s.loans || [];
    const lent = loans.filter((l) => l.from === p.id).reduce((sum, l) => sum + l.amount, 0);
    const owed = loans.filter((l) => l.to === p.id).reduce((sum, l) => sum + l.amount, 0);
    return p.chips - p.buyIn + lent - owed;
  }

  function settle(s) {
    const nets = s.players.map((p) => ({ name: p.name, net: netOf(s, p) }));
    const owes = nets.filter((x) => x.net < 0).map((x) => ({ ...x, left: -x.net })).sort((a, b) => b.left - a.left);
    const gets = nets.filter((x) => x.net > 0).map((x) => ({ ...x, left: x.net })).sort((a, b) => b.left - a.left);
    const transfers = [];
    let i = 0;
    let j = 0;
    while (i < owes.length && j < gets.length) {
      const amount = Math.min(owes[i].left, gets[j].left);
      transfers.push({ from: owes[i].name, to: gets[j].name, amount });
      owes[i].left -= amount;
      gets[j].left -= amount;
      if (!owes[i].left) i++;
      if (!gets[j].left) j++;
    }
    return transfers;
  }

  function isValid(s) {
    try {
      return !!s && s.v === 1 && Array.isArray(s.players) && Array.isArray(s.history) && Array.isArray(s.undo)
        && ['setup', 'lobby', 'betting', 'showdown'].includes(s.phase) && audit(s);
    } catch {
      return false;
    }
  }

  return { DEFAULTS, MAX_PLAYERS, fresh, dispatch, undo, options, audit, settle, netOf, isValid, inr, live, potTotal, seatOf };
})();

if (typeof module !== 'undefined') module.exports = Engine;
