const View = (() => {
  const { inr } = Engine;
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const name = (s, id) => esc(s.players.find((p) => p.id === id).name);
  const btn = (label, act, opts = {}) => `<button type="button" class="btn ${opts.cls || ''}" data-do="${act}"${opts.arg !== undefined ? ` data-arg="${esc(opts.arg)}"` : ''}${opts.disabled ? ' disabled' : ''}>${label}</button>`;

  const ICONS = {
    undo: '<path d="M4 7h7a4 4 0 0 1 0 8H7"/><path d="M7 4 4 7l3 3"/>',
    ledger: '<path d="M4 3h9v12H4z"/><path d="M7 6.5h3M7 9.5h3"/>',
    people: '<circle cx="6.5" cy="6" r="2.5"/><path d="M2 15c0-3 2-4.5 4.5-4.5S11 12 11 15"/><path d="M11.5 3.8a2.4 2.4 0 0 1 0 4.5M13 10.8c1.700.5 3 1.900 3 4.200"/>',
    soundOn: '<path d="M3 7v4h3l4 3V4L6 7z"/><path d="M12.500 6.500a3.500 3.500 0 0 1 0 5M14.500 4.500a6.500 6.500 0 0 1 0 9"/>',
    soundOff: '<path d="M3 7v4h3l4 3V4L6 7z"/><path d="m13 7 3.500 4M16.500 7 13 11"/>',
    rules: '<path d="M3 5h7M13 5h2M3 13h2M8 13h7"/><circle cx="11.500" cy="5" r="1.500"/><circle cx="6.500" cy="13" r="1.500"/>',
  };
  const icon = (key) => `<svg class="icon" viewBox="0 0 18 18" aria-hidden="true">${ICONS[key]}</svg>`;

  function cards(kind) {
    return `<span class="cards cards-${kind}" aria-hidden="true"><i></i><i></i><i></i></span>`;
  }

  const DENOMS = [
    { value: 5000, top: '#7A1F3D', side: '#561429', spot: '#F3E6CF' },
    { value: 1000, top: '#D9A21B', side: '#9C7110', spot: '#2A1600' },
    { value: 500, top: '#5B2A86', side: '#3E1B5E', spot: '#F3E6CF' },
    { value: 100, top: '#23232A', side: '#111116', spot: '#F3E6CF' },
    { value: 25, top: '#12803F', side: '#0B5A2B', spot: '#F3E6CF' },
    { value: 5, top: '#C81E24', side: '#8E1216', spot: '#F3E6CF' },
    { value: 1, top: '#EFE8DA', side: '#BDB29E', spot: '#1E4E9E' },
  ];

  function breakdown(amount, maxColumns, maxHeight) {
    const columns = [];
    let left = amount;
    DENOMS.forEach((d) => {
      const count = Math.floor(left / d.value);
      left -= count * d.value;
      if (count) columns.push({ d, count: Math.min(count, maxHeight) });
    });
    return columns.slice(0, maxColumns);
  }

  function chip(x, y, d) {
    const side = `M${x - 20} ${y}v6a20 8 0 0 0 40 0v-6z`;
    return `<path d="${side}" fill="${d.side}"/><path d="M${x - 20} ${y + 3}a20 8 0 0 0 40 0" fill="none" stroke="${d.spot}" stroke-width="6" stroke-dasharray="5 7"/>`
      + `<ellipse cx="${x}" cy="${y}" rx="20" ry="8" fill="${d.top}"/><ellipse cx="${x}" cy="${y}" rx="18.500" ry="7.200" fill="none" stroke="${d.spot}" stroke-width="2.400" stroke-dasharray="4.500 8"/>`
      + `<ellipse cx="${x}" cy="${y}" rx="11" ry="4.200" fill="${d.top}" stroke="${d.spot}" stroke-opacity="0.75" stroke-width="0.800"/>`;
  }

  function chipStack(amount, cls, maxColumns, maxHeight) {
    const columns = breakdown(amount, maxColumns, maxHeight);
    if (!columns.length) return '';
    const height = Math.max(...columns.map((c) => c.count)) * 6 + 18;
    const width = columns.length * 44;
    const parts = columns.map((c, i) => {
      const x = 22 + i * 44;
      let out = `<ellipse cx="${x + 2}" cy="${height - 7}" rx="22" ry="8" fill="rgba(0,20,8,0.45)"/>`;
      for (let n = 0; n < c.count; n++) out += chip(x, height - 11 - n * 6, c.d);
      return out;
    }).join('');
    return `<svg class="${cls}" viewBox="0 0 ${width} ${height}" style="--w:${width}" aria-hidden="true">${parts}</svg>`;
  }

  function rulesFields(set) {
    const number = (field, label, hint, min) => `
      <label class="field"><span class="field-label">${label}</span>
        <input name="${field}" type="number" inputmode="numeric" min="${min}" step="1" value="${esc(set[field] ?? '')}" required>
        ${hint ? `<span class="hint">${hint}</span>` : ''}
      </label>`;
    const style = (value, title, text) => `
      <label class="choice"><input type="radio" name="style" value="${value}"${set.style === value ? ' checked' : ''}>
        <span><strong>${title}</strong><span class="hint">${text}</span></span>
      </label>`;
    return `
      <div class="field-row">
        ${number('boot', 'Boot per round', 'Everyone pays this to get dealt in. It sets the first stake.', 1)}
        ${number('stack', 'Chips per player', 'In rupees, one chip is one rupee.', 1)}
      </div>
      <fieldset class="group"><legend class="field-label">How bets grow</legend>
        ${style('double', 'Every bet doubles', 'On a ₹10 boot the seen bets go ₹20, ₹40, ₹80. Blind players pay half of that.')}
        ${style('classic', 'Chaal or raise', 'On a ₹10 boot a seen player pays ₹20, or raises to ₹40. The stake only moves on a raise.')}
      </fieldset>
      <label class="choice"><input type="checkbox" name="sideshow"${set.sideshow ? ' checked' : ''}>
        <span><strong>Allow side shows</strong><span class="hint">A seen player can ask the seen player before them to compare cards privately.</span></span>
      </label>
      <label class="choice"><input type="checkbox" name="sideshowForced"${set.sideshowForced !== false ? ' checked' : ''}>
        <span><strong>Side show must be accepted</strong><span class="hint">When on, nobody can refuse. Turn it off to let players say no.</span></span>
      </label>
      <details class="more"${Number(set.maxBlinds) || Number(set.stakeCap) || Number(set.potLimit) ? ' open' : ''}><summary>Table limits</summary>
        <p class="hint">Leave any of these at 0 for no limit.</p>
        <div class="field-row three">
          ${number('maxBlinds', 'Blind turns', 'Must see after this many.', 0)}
          ${number('stakeCap', 'Stake cap', 'Stake stops rising here.', 0)}
          ${number('potLimit', 'Pot limit', 'Forces a showdown.', 0)}
        </div>
      </details>`;
  }

  function setup(s, ui) {
    const { names, settings } = s.draft;
    const rows = names.map((value, i) => `
      <li class="name-row">
        <span class="seat-no">${i + 1}</span>
        <input name="player" aria-label="Player ${i + 1} name" placeholder="Name…" maxlength="20" value="${esc(value)}" autocomplete="off" spellcheck="false">
        ${names.length > 2 ? `<button type="button" class="btn-quiet" data-do="draftRemove" data-arg="${i}" aria-label="Remove player ${i + 1}">Remove</button>` : ''}
      </li>`).join('');
    return `
      <main class="setup">
        <header class="setup-head">
          <h1 class="title"><span class="title-hi" lang="hi">तीन पत्ती</span> <span class="title-en">Teen Patti</span></h1>
          <p class="hero-copy">Bring the cards. This keeps the chips, the pot and who owes whom.</p>
          <span class="hero-fan" aria-hidden="true"><i></i><i></i><i></i></span>
          ${chipStack(1630, 'hero-chips', 4, 6)}
        </header>
        <form id="setup" class="setup-grid" novalidate>
          <section>
            <h2>Who is playing</h2>
            <p class="hint">Enter names in seating order. Each one lights a lamp at the table.</p>
            <ol class="names">${rows}</ol>
            ${names.length < Engine.MAX_PLAYERS ? `<button type="button" class="btn" data-do="draftAdd">Add a player</button>` : ''}
          </section>
          <section>
            <h2>House rules</h2>
            ${rulesFields(settings)}
          </section>
          <div class="setup-foot">
            ${ui.error ? `<p class="error" role="alert">${esc(ui.error)}</p>` : ''}
            <button type="submit" class="btn primary big">Open the table</button>
          </div>
        </form>
      </main>`;
  }

  function seat(s, p, i, n) {
    const r = s.round;
    const st = r ? r.seats.find((x) => x.id === p.id) : null;
    const angle = (90 + (i * 360) / n) * (Math.PI / 180);
    const at = (radius, fn) => (50 + fn(angle) * radius).toFixed(2);
    const isTurn = r && !r.showdown && !r.pending && r.turn === p.id;
    const inPending = r && r.pending && (r.pending.from === p.id || r.pending.to === p.id);
    const wonLast = !r && s.last && s.last.winners.includes(p.id);

    let status;
    let kind = 'idle';
    if (st) {
      if (st.folded) { status = 'Packed'; kind = 'packed'; }
      else {
        kind = st.status;
        status = st.status === 'seen' ? 'Seen' : 'Blind';
        if (st.allIn) status += ', all-in';
      }
    } else if (!p.sitting) { status = 'Sitting out'; kind = 'out'; }
    else if (p.chips < s.settings.boot) { status = 'Needs chips'; kind = 'out'; }
    else if (r) { status = 'Not in round'; kind = 'out'; }
    else status = wonLast ? 'Won last round' : 'Ready';

    const canSee = st && !st.folded && st.status === 'blind' && s.phase === 'betting' && !isTurn;
    const classes = ['seat', isTurn ? 'is-turn' : '', inPending ? 'is-pending' : '', kind === 'packed' || kind === 'out' ? 'is-out' : '', wonLast ? 'is-winner' : ''].join(' ');
    return `
      <li class="${classes}" data-seat="${p.id}" style="--x:${at(50, Math.cos)}%;--y:${at(50, Math.sin)}%;--sx:${at(30, Math.cos)}%;--sy:${at(29, Math.sin)}%">
        <div class="plaque">
          <div class="plaque-top">
            <span class="avatar" style="--powder:${Rangoli.colorOf(p.id)}" aria-hidden="true">${esc([...p.name][0].toUpperCase())}</span>
            <span class="seat-name" dir="auto" title="${esc(p.name)}">${esc(p.name)}</span>
            ${s.dealerId === p.id ? '<abbr class="dealer" title="Dealer">D</abbr>' : ''}
          </div>
          <div class="seat-chips${inr(p.chips).length > 9 ? ' is-long' : ''}">${inr(p.chips)}</div>
          <div class="seat-foot">
            <span class="seat-status status-${kind}">${isTurn ? `${status}, to act` : status}</span>
            ${st ? `<span class="seat-bet" aria-hidden="true">${inr(st.paid)} in</span>` : ''}
            ${canSee ? `<button type="button" class="btn-quiet" data-do="see" data-arg="${p.id}" aria-label="Saw cards: ${esc(p.name)}">Saw cards</button>` : ''}
          </div>
        </div>
        ${st ? `<div class="spot">${cards(st.folded ? 'packed' : st.status)}<span class="bet">${chipStack(st.paid, 'bet-chips', 3, 5)}<span class="bet-amount">${inr(st.paid)}<span class="sr-only"> bet this round</span></span></span></div>` : ''}
      </li>`;
  }

  function center(s) {
    const r = s.round;
    if (!r) {
      const headline = s.last ? esc(s.last.text) : 'Place your bets';
      const sub = s.last
        ? `Round ${s.last.n}${s.last.reason === 'last' ? ', everyone else packed' : ''}`
        : `${inr(s.settings.boot)} boot, ${s.settings.style === 'double' ? 'every bet doubles' : 'chaal or raise'}`;
      return `<div class="center center-idle" id="pot"><p class="center-lead">${headline}</p><p class="center-label">${sub}</p></div>`;
    }
    const pots = r.showdown ? r.showdown.pots.slice(r.showdown.idx) : r.pots.filter((p) => p.amount > 0);
    const total = pots.reduce((sum, p) => sum + p.amount, 0);
    return `
      <div class="center" id="pot">
        ${chipStack(total, 'pile', 5, 12)}
        <div class="pot-plate">
          <p class="pot-label">Pot</p>
          <p class="pot-amount">${inr(total)}</p>
          ${pots.length > 1 ? `<p class="center-note">${pots.length} pots after all-ins</p>` : ''}
          ${r.showdown ? '' : `<p class="center-stake"><span>Blind <b>${inr(r.stake)}</b></span><span>Seen <b>${inr(r.stake * 2)}</b></span></p>`}
        </div>
      </div>`;
  }

  function bettingPanel(s) {
    const r = s.round;
    if (r.pending) {
      const { from, to, stage } = r.pending;
      if (stage === 'ask') {
        return `
          <div class="panel-lead"><strong>${name(s, to)}</strong>, ${name(s, from)} wants a side show.</div>
          <div class="panel-actions">
            ${btn('Refuse', 'sideshowReply', { arg: 'no' })}
            ${btn('Accept', 'sideshowReply', { arg: 'yes', cls: 'primary' })}
          </div>`;
      }
      return `
        <div class="panel-lead">Compare privately. Who has the lower hand? <span class="hint">On a tie, ${name(s, from)} packs.</span></div>
        <div class="panel-actions">
          ${btn(`${name(s, from)} lost or tied`, 'sideshowResult', { arg: from })}
          ${btn(`${name(s, to)} lost`, 'sideshowResult', { arg: to })}
        </div>`;
    }
    const o = Engine.options(s);
    const word = o.matching ? 'Call all-in' : o.status === 'blind' ? 'Blind' : 'Chaal';
    const money = (label, amount) => `${label} <b class="btn-amount">${inr(amount)}</b>`;
    const note = o.shortBy ? `Short by ${inr(o.shortBy)}. Go all-in, borrow or add chips.`
      : o.matching ? 'Everyone else is all-in. Match it to see the cards, or pack.'
        : o.mustSee ? 'Blind limit reached. See your cards or pack.' : o.status === 'blind' ? 'Playing blind' : 'Has seen their cards';
    return `
      <div class="panel-lead"><strong>${name(s, o.id)}</strong> to act <span class="hint">${note}</span></div>
      <div class="panel-actions">
        ${btn('Pack', 'fold', { cls: 'pack' })}
        ${o.status === 'blind' ? btn('See cards', 'see', { arg: o.id }) : ''}
        ${o.shortBy ? btn('Borrow or add chips', 'sheet', { arg: 'players', cls: 'outline' }) : ''}
        ${o.sideshow ? btn(money('Side show', o.sideshow.cost), 'sideshow') : ''}
        ${o.show !== null ? btn(money('Show', o.show), 'show') : ''}
        ${o.raise !== null ? btn(money('Raise', o.raise), 'bet', { arg: 'raise', cls: 'outline' }) : ''}
        ${o.call !== null ? btn(money(o.callAllIn ? 'All-in' : word, o.call), 'bet', { arg: 'call', cls: 'primary' }) : ''}
      </div>`;
  }

  function showdownPanel(s, ui) {
    const sd = s.round.showdown;
    const pot = sd.pots[sd.idx];
    const remaining = sd.pots.length - sd.idx;
    const why = { show: 'Show', limit: 'Pot limit reached', allin: 'All bets are in', last: 'Showdown' }[sd.reason];
    const title = remaining > 1 ? `Side pot of ${inr(pot.amount)}` : `Pot of ${inr(pot.amount)}`;
    const picks = pot.live.map((id) => `
      <button type="button" class="pick${ui.selected.includes(id) ? ' on' : ''}" data-do="toggleWinner" data-arg="${id}" aria-pressed="${ui.selected.includes(id)}">${name(s, id)}</button>`).join('');
    const chosen = pot.live.filter((id) => ui.selected.includes(id)).map((id) => name(s, id));
    const label = !chosen.length ? 'Pick the winner'
      : chosen.length === 1 ? `Give ${inr(pot.amount)} to ${chosen[0]}`
        : `Split ${inr(pot.amount)} between ${chosen.length}`;
    return `
      <div class="panel-lead"><strong>${why}.</strong> Who won the ${title.toLowerCase()}? <span class="hint">Tied hands? Pick both to split it.</span></div>
      <div class="panel-actions">
        <div class="picks">${picks}</div>
        ${btn(label, 'award', { cls: 'primary', disabled: !chosen.length })}
      </div>`;
  }

  function lobbyPanel(s) {
    const { boot } = s.settings;
    const ready = s.players.filter((p) => p.sitting && p.chips >= boot).length;
    const short = s.players.filter((p) => p.sitting && p.chips < boot);
    const note = ready < 2
      ? `At least 2 players need ${inr(boot)} or more. Add chips under Players.`
      : short.length ? `${short.map((p) => esc(p.name)).join(', ')} ${short.length > 1 ? 'are' : 'is'} short of the boot. Add chips under Players.`
        : `Collects ${inr(boot * ready)} from ${ready} players.`;
    return `
      <div class="panel-lead"><strong>Ready to deal</strong> <span class="hint">${note}</span></div>
      <div class="panel-actions">
        ${btn(`Deal round ${s.roundNo + 1}`, 'startRound', { cls: 'primary', disabled: ready < 2 })}
      </div>`;
  }

  function header(s, ui) {
    const inRound = !!s.round;
    const canUndo = s.undo.length > 0;
    const round = inRound ? `Round ${s.round.n}` : `Round ${s.roundNo + 1} next`;
    return `
      <header class="topbar">
        <span class="brand">Teen Patti</span>
        <span class="round-tag">${round}</span>
        <button type="button" class="btn-bar undo" data-do="undo"${canUndo ? '' : ' disabled'} title="Undo: ${esc(s.label)}" aria-label="${canUndo ? `Undo: ${esc(s.label)}` : 'Undo'}">
          ${icon('undo')}<span>Undo</span>${canUndo ? `<span class="undo-what">${esc(s.label)}</span>` : ''}
        </button>
        <nav class="top-actions" aria-label="Table">
          <button type="button" class="btn-bar" data-do="toggleSound" aria-pressed="${ui.sound !== false}" aria-label="Sound">${icon(ui.sound === false ? 'soundOff' : 'soundOn')}<span>${ui.sound === false ? 'Sound off' : 'Sound on'}</span></button>
          <button type="button" class="btn-bar" data-do="sheet" data-arg="players" aria-label="Players">${icon('people')}<span>Players</span></button>
          ${inRound ? '' : `<button type="button" class="btn-bar" data-do="sheet" data-arg="rules" aria-label="Rules">${icon('rules')}<span>Rules</span></button>`}
          <button type="button" class="btn-bar" data-do="sheet" data-arg="ledger" aria-label="Ledger">${icon('ledger')}<span>Ledger</span></button>
        </nav>
      </header>`;
  }

  function sheetFrame(title, body) {
    return `
      <dialog class="sheet" id="sheet" aria-label="${esc(title)}">
        <div class="sheet-head"><h2>${esc(title)}</h2><button type="button" class="btn" data-do="closeSheet">Close</button></div>
        <div class="sheet-body">${body}</div>
      </dialog>`;
  }

  function ledgerSheet(s) {
    const netText = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + inr(Math.abs(n));
    const standings = [...s.players].sort((a, b) => Engine.netOf(s, b) - Engine.netOf(s, a)).map((p) => {
      const net = Engine.netOf(s, p);
      return `<tr><th scope="row">${esc(p.name)}</th><td>${inr(p.buyIn)}</td><td>${inr(p.chips)}</td><td class="${net > 0 ? 'up' : net < 0 ? 'down' : ''}">${netText(net)}</td></tr>`;
    }).join('');
    const transfers = Engine.settle(s);
    const loans = s.loans || [];
    const settleUp = s.round
      ? `<p class="hint">Finish round ${s.round.n} to see who pays whom. Chips in the pot aren't counted in the table below yet.</p>`
      : transfers.length
        ? `<ul class="transfers">${transfers.map((t) => `<li><span>${esc(t.from)} pays ${esc(t.to)}</span><strong>${inr(t.amount)}</strong></li>`).join('')}</ul>`
        : '<p class="hint">Everyone is level. Nobody owes anything.</p>';
    const history = [...s.history].reverse().map((h) => (h.type === 'buyin' || h.type === 'loan'
      ? `<li class="hist-plain">${h.type === 'loan' ? esc(h.text) : `${esc(h.name)} added ${inr(h.amount)} in chips`}</li>`
      : `<li><details><summary>${h.moves ? `<canvas class="art-thumb" data-art="${h.n}" width="144" height="144" aria-hidden="true"></canvas>` : ''}<span class="hist-text">Round ${h.n}: ${esc(h.text)}</span><span class="hist-pot">${inr(h.pot)}</span></summary>
        ${h.moves ? `<div class="art-full"><canvas data-art="${h.n}" width="960" height="960" role="img" aria-label="Rangoli drawn by the bets in round ${h.n}"></canvas>${btn('Save this rangoli', 'saveArt', { arg: h.n })}</div>` : ''}
        <ol class="hist-log">${h.log.map((line) => `<li>${esc(line)}</li>`).join('')}</ol></details></li>`)).join('');
    return sheetFrame('Ledger', `
      <h3>Settle up</h3>${settleUp}
      ${loans.length ? `<h3>Open loans</h3><ul class="transfers">${loans.map((l) => `<li><span>${name(s, l.to)} owes ${name(s, l.from)}</span><strong>${inr(l.amount)}</strong></li>`).join('')}</ul><p class="hint">Already counted in Settle up and Net.</p>` : ''}
      <h3>Standings</h3>
      <div class="table-wrap"><table class="standings">
        <thead><tr><th scope="col">Player</th><th scope="col">Bought in</th><th scope="col">Chips</th><th scope="col">Net</th></tr></thead>
        <tbody>${standings}</tbody>
      </table></div>
      <h3>History</h3>
      ${history ? `<p class="hint sheet-note">Each round leaves the rangoli its bets drew. Read it from the middle out, in the players' colours: dots are blind bets, petals are chaals, flames are raises, eyes are cards being seen, and a broken line is a pack.</p><ul class="history">${history}</ul>` : '<p class="hint">Finished rounds show up here, each with the rangoli its bets drew.</p>'}
      <h3>End this game</h3>
      <p class="hint">Clears the table and ledger for a new game. Your player names and rules stay filled in.</p>
      <button type="button" class="btn danger" data-do="newGame">Start a new game</button>`);
  }

  function playersSheet(s) {
    const inRound = !!s.round;
    const o = inRound ? Engine.options(s) : null;
    const ordered = o ? [...s.players].sort((a, b) => (b.id === o.id) - (a.id === o.id)) : s.players;
    const suggested = (p) => (o && o.id === p.id && o.shortBy ? o.shortBy : s.settings.stack);
    const rows = ordered.map((p) => {
      const seat = inRound ? s.round.seats.find((x) => x.id === p.id) : null;
      const locked = s.phase === 'showdown' || (seat && seat.allIn);
      const lenders = s.players.filter((x) => x.id !== p.id && x.chips > 0);
      const lenderOptions = lenders.map((x) => `<option value="${x.id}">${esc(x.name)} (${inr(x.chips)})</option>`).join('');
      return `
      <li class="manage-row${o && o.id === p.id ? ' is-acting' : ''}">
        <div class="manage-head">
          ${inRound ? `<strong class="manage-name">${esc(p.name)}</strong>` : `<input data-rename="${p.id}" autocomplete="off" spellcheck="false" value="${esc(p.name)}" maxlength="20" aria-label="Name for ${esc(p.name)}">`}
          <span class="manage-chips">${inr(p.chips)}</span>
        </div>
        ${locked ? `<p class="hint">${s.phase === 'showdown' ? 'Chips can change again after the showdown.' : 'All-in this round. Chips can change after the showdown.'}</p>` : `
        <form data-form="rebuy" data-id="${p.id}" class="inline-form">
          <input name="amount" type="number" inputmode="numeric" min="1" step="1" value="${suggested(p)}" aria-label="Amount to add for ${esc(p.name)}">
          <button type="submit" class="btn">Add chips</button>
        </form>
        ${lenders.length ? `
        <form data-form="borrow" data-id="${p.id}" class="inline-form borrow-form">
          <select name="from" aria-label="Who ${esc(p.name)} borrows from">${lenderOptions}</select>
          <input name="amount" type="number" inputmode="numeric" min="1" step="1" value="${Math.min(suggested(p), Math.max(...lenders.map((x) => x.chips)))}" aria-label="Amount ${esc(p.name)} borrows">
          <button type="submit" class="btn">Borrow</button>
        </form>` : ''}`}
        ${inRound ? '' : btn(p.sitting ? 'Sit out' : 'Sit back in', 'sit', { arg: p.id })}
      </li>`;
    }).join('');
    const loans = (s.loans || []).map((l, i) => `
      <li class="loan-row">
        <span>${name(s, l.to)} owes ${name(s, l.from)} <strong>${inr(l.amount)}</strong></span>
        <form data-form="repay" data-from="${l.to}" data-to="${l.from}" data-index="${i}" class="inline-form">
          <input name="amount" type="number" inputmode="numeric" min="1" max="${l.amount}" step="1" value="${l.amount}" aria-label="Amount ${name(s, l.to)} repays">
          <button type="submit" class="btn">Repay</button>
        </form>
      </li>`).join('');
    return sheetFrame('Players', `
      ${inRound ? '<p class="hint sheet-note">Borrowing and adding chips stay open during betting, so nobody has to pack for lack of money.</p>' : ''}
      ${loans ? `<h3>Open loans</h3><ul class="loans">${loans}</ul>` : ''}
      <ul class="manage">${rows}</ul>
      ${!inRound && s.players.length < Engine.MAX_PLAYERS ? `
        <form data-form="addPlayer" class="inline-form add">
          <input name="name" placeholder="New player's name…" autocomplete="off" spellcheck="false" maxlength="20" aria-label="New player's name" required>
          <button type="submit" class="btn">Add with ${inr(s.settings.stack)}</button>
        </form>` : ''}
      ${inRound ? '' : '<p class="hint">Anyone leaving early can sit out. Their chips stay in the ledger for settling up.</p>'}`);
  }

  function rulesSheet(s) {
    return sheetFrame('Rules', `
      <form data-form="settings" class="rules-form" novalidate>
        ${rulesFields(s.settings)}
        <button type="submit" class="btn primary">Save for the next round</button>
      </form>
      <h3>Hands, highest first</h3>
      <ol class="hands">
        <li><strong>Trail</strong> three of a kind</li>
        <li><strong>Pure sequence</strong> run in one suit</li>
        <li><strong>Sequence</strong> run in mixed suits</li>
        <li><strong>Colour</strong> three of one suit</li>
        <li><strong>Pair</strong> two of a kind</li>
        <li><strong>High card</strong> anything else</li>
      </ol>
      <h3>Table rules used here</h3>
      <ul class="rule-notes">
        <li>Blind players pay the stake. Seen players pay double the stake.</li>
        <li>A show needs exactly 2 players left. It costs your normal bet, and tied hands split the pot.</li>
        <li>A side show costs your normal bet. If it ties, the player who asked packs.</li>
        <li>Short of the bet? Go all-in, borrow from another player, or add chips. An all-in player wins the pot so far plus a match from each player who stays. Bets above that form a side pot.</li>
        <li>Loans are added to Settle up automatically, whether or not they get repaid at the table.</li>
      </ul>`);
  }

  function table(s, ui) {
    const n = s.players.length;
    const panel = s.phase === 'betting' ? bettingPanel(s) : s.phase === 'showdown' ? showdownPanel(s, ui) : lobbyPanel(s);
    const sheet = ui.sheet === 'ledger' ? ledgerSheet(s) : ui.sheet === 'players' ? playersSheet(s) : ui.sheet === 'rules' && !s.round ? rulesSheet(s) : '';
    return `
      <div class="app">
        ${header(s, ui)}
        <main class="room${n >= 7 ? ' crowded' : ''}">
          <div class="rail" aria-hidden="true">
            <svg class="bulbs" viewBox="0 0 100 100" preserveAspectRatio="none"><ellipse cx="50" cy="50" rx="49.600" ry="49.300" vector-effect="non-scaling-stroke"/></svg>
            <div class="cloth">
            </div>
          </div>
          ${center(s)}
          <ol class="seats">${s.players.map((p, i) => seat(s, p, i, n)).join('')}</ol>
        </main>
        <section class="panel" aria-label="Actions" tabindex="-1">
          ${ui.error && !ui.sheet ? `<p class="error" role="alert">${esc(ui.error)}</p>` : ''}
          ${panel}
        </section>
        ${sheet ? (ui.error ? sheet.replace('<div class="sheet-body">', `<div class="sheet-body"><p class="error" role="alert">${esc(ui.error)}</p>`) : sheet) : ''}
      </div>`;
  }

  function render(s, ui) {
    return s.phase === 'setup' ? setup(s, ui) : table(s, ui);
  }

  return { render, breakdown };
})();

if (typeof module !== 'undefined') module.exports = View;
