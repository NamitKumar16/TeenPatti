const View = (() => {
  const { inr } = Engine;
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const name = (s, id) => esc(s.players.find((p) => p.id === id).name);
  const btn = (label, act, opts = {}) => `<button type="button" class="btn ${opts.cls || ''}" data-do="${act}"${opts.focus ? ' autofocus' : ''}${opts.arg !== undefined ? ` data-arg="${esc(opts.arg)}"` : ''}${opts.disabled ? ' disabled' : ''}>${label}</button>`;

  const ICONS = {
    undo: '<path d="M4 7h7a4 4 0 0 1 0 8H7"/><path d="M7 4 4 7l3 3"/>',
    ledger: '<path d="M4 3h9v12H4z"/><path d="M7 6.5h3M7 9.5h3"/>',
    people: '<circle cx="6.5" cy="6" r="2.5"/><path d="M2 15c0-3 2-4.5 4.5-4.5S11 12 11 15"/><path d="M11.5 3.8a2.4 2.4 0 0 1 0 4.5M13 10.8c1.700.5 3 1.900 3 4.200"/>',
    soundOn: '<path d="M3 7v4h3l4 3V4L6 7z"/><path d="M12.500 6.500a3.500 3.500 0 0 1 0 5M14.500 4.500a6.500 6.500 0 0 1 0 9"/>',
    soundOff: '<path d="M3 7v4h3l4 3V4L6 7z"/><path d="m13 7 3.500 4M16.500 7 13 11"/>',
    talk: '<path d="M3 4h12v8H9l-3.500 3v-3H3z"/><path d="M6.500 8h.01M9 8h.01M11.500 8h.01"/>',
    games: '<rect x="2.500" y="4.500" width="7" height="10" rx="1.500"/><path d="M7 2.800h7a1.500 1.500 0 0 1 1.500 1.500v8a1.500 1.500 0 0 1-1.500 1.500h-2"/>',
    rules: '<path d="M3 5h7M13 5h2M3 13h2M8 13h7"/><circle cx="11.500" cy="5" r="1.500"/><circle cx="6.500" cy="13" r="1.500"/>',
  };
  const MODES = [
    { id: 'online', href: 'online.html', title: 'Play online', text: 'Everyone on their own phone. The app deals.', art: '<rect x="2.500" y="4" width="7" height="11" rx="1.500"/><rect x="9.500" y="2.500" width="6" height="10" rx="1.500"/><path d="M5 12.800h2M11.500 10.500h2"/>' },
    { id: 'real', href: 'index.html', title: 'Real cards', text: 'You deal by hand. This keeps the chips.', art: '<ellipse cx="9" cy="5" rx="6" ry="2.500"/><path d="M3 5v4c0 1.400 2.700 2.500 6 2.500s6-1.100 6-2.500V5M3 9v4c0 1.400 2.700 2.500 6 2.500s6-1.100 6-2.500V9"/>' },
  ];
  const modeSwitch = (current) => `<nav class="modes" aria-label="How to play">${MODES.map((m) => `<a class="mode" href="${m.href}"${m.id === current ? ' aria-current="page"' : ''}><svg class="icon" viewBox="0 0 18 18" aria-hidden="true">${m.art}</svg><span><strong>${m.title}</strong><span class="hint">${m.text}</span></span></a>`).join('')}</nav>`;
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

  function rulesFields(set, online) {
    const number = (field, label, hint, min) => `
      <label class="field"><span class="field-label">${label}</span>
        <input name="${field}" type="number" inputmode="numeric" min="${min}" step="1" value="${esc(set[field] ?? '')}"${min ? ' required' : ''}>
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
        ${online ? number('life', 'Khush Na Khush life', 'What each lost life puts in the pot. At 0 it is double the boot.', 0) : ''}
      </details>`;
  }

  function setup(s, ui) {
    const { names, settings } = s.draft;
    const rows = names.map((value, i) => `
      <li class="name-row">
        <span class="seat-no">${i + 1}</span>
        <input name="player" aria-label="Player ${i + 1} name" placeholder="Name…" maxlength="20" value="${esc(value)}" autocomplete="off" spellcheck="false" enterkeyhint="${i < names.length - 1 ? 'next' : 'done'}">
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
          ${modeSwitch('real')}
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
            ${ui.error ? `<p class="error" id="error" role="alert">${esc(ui.error)}</p>` : ''}
            <button type="submit" class="btn primary big">Open the table</button>
          </div>
        </form>
      </main>`;
  }

  function seat(s, p, i, n, ui) {
    const r = s.round;
    const st = r ? r.seats.find((x) => x.id === p.id) : null;
    const angle = (90 + (i * 360) / n) * (Math.PI / 180);
    const at = (radius, fn) => (50 + fn(angle) * radius).toFixed(2);
    const khush = r && s.online ? s.online.khush : null;
    const picking = r && s.online ? s.online.picking : null;
    const isTurn = r && !r.showdown && !r.pending && r.turn === p.id && !(khush && khush.open) && !picking;
    const inPending = r && ((r.pending && (r.pending.from === p.id || r.pending.to === p.id)) || (picking && picking.need.includes(p.id) && !picking.done.includes(p.id)));
    const wonLast = !r && s.last && s.last.winners.includes(p.id);
    const streak = s.online && s.online.streak;

    let status;
    let kind = 'idle';
    if (st) {
      if (st.folded) { status = khush ? 'Out' : 'Packed'; kind = 'packed'; }
      else {
        kind = st.status;
        status = khush ? `${khush.lives[p.id]} ${khush.lives[p.id] === 1 ? 'life' : 'lives'}` : st.status === 'seen' ? 'Seen' : 'Blind';
        if (st.allIn) status += ', all-in';
      }
    } else if (!p.sitting) { status = 'Sitting out'; kind = 'out'; }
    else if (p.chips < (s.online ? Games.entry(s.online.game.next, s.settings) : s.settings.boot)) { status = 'Needs chips'; kind = 'out'; }
    else if (r) { status = 'Not in round'; kind = 'out'; }
    else status = wonLast ? (streak && streak.id === p.id && streak.n > 1 ? `${streak.n} wins in a row` : 'Won last round') : 'Ready';
    if (s.online && s.online.away.includes(p.id) && kind !== 'packed') status = 'Away';
    const shown = s.online && s.online.hands[p.id];

    if (s.online && s.online.flips.includes(p.id)) status += p.sitting ? ', sits out next' : ', back next round';
    const said = (!r || (st && !isTurn)) && ui.said && ui.said[p.id];
    const match = st && s.online ? s.online.match : null;

    const canSee = !s.online && st && !st.folded && st.status === 'blind' && s.phase === 'betting' && !isTurn;
    const classes = ['seat', isTurn ? 'is-turn' : '', inPending ? 'is-pending' : '', kind === 'packed' || kind === 'out' ? 'is-out' : '', wonLast ? 'is-winner' : '', khush && khush.lost === p.id ? 'is-loser' : '', Math.sin(angle) < -0.8 ? 'is-top' : ''].join(' ');
    return `
      <li class="${classes}" data-seat="${p.id}" style="--x:${at(50, Math.cos)}%;--y:${at(50, Math.sin)}%;--sx:${at(30, Math.cos)}%;--sy:${at(29, Math.sin)}%">
        <div class="plaque">
          ${said ? `<span class="said said-${said.mood}${said.fresh ? ' is-new' : ''}" style="--powder:${Rangoli.colorOf(p.id)}">${mood(said.mood)}${said.tag}</span>` : ''}
          <div class="plaque-top">
            <span class="avatar" style="--powder:${Rangoli.colorOf(p.id)}" aria-hidden="true">${esc([...p.name][0].toUpperCase())}</span>
            <span class="seat-name" dir="auto" title="${esc(p.name)}">${esc(p.name)}${s.online && s.online.me === p.id ? ' (you)' : ''}</span>
            ${(khush ? khush.dealer : s.dealerId) === p.id ? '<abbr class="dealer" title="Dealer">D</abbr>' : ''}
          </div>
          <div class="seat-chips${inr(p.chips).length > 9 ? ' is-long' : ''}">${inr(p.chips)}</div>
          <div class="seat-foot">
            <span class="seat-status status-${kind}">${khush && !st?.folded && st ? `<span class="lives" aria-hidden="true">${[1, 2, 3].map((n) => `<i${n > khush.lives[p.id] ? ' class="is-lost"' : ''}></i>`).join('')}</span>` : ''}${khush && khush.lost === p.id ? 'Lost a life' : isTurn && !khush ? `${status}, to act` : status}</span>
            ${st ? `<span class="seat-bet" aria-hidden="true">${inr(st.paid)} in</span>` : ''}
            ${canSee ? `<button type="button" class="btn-quiet" data-do="see" data-arg="${p.id}" aria-label="Saw cards: ${esc(p.name)}">Saw cards</button>` : ''}
          </div>
          ${match ? `<div class="littles" role="img" aria-label="${match.won[p.id] ? `Won ${[...match.won[p.id]].map(rankName).join(' and ')} Little` : 'No Littles won yet'}">${[...'JQK'].map((x) => `<i${match.won[p.id].includes(x) ? ' class="is-won"' : ''}>${x}</i>`).join('')}</div>` : ''}
          ${s.online && s.online.me !== null && s.online.me !== p.id ? `<button type="button" class="aim" data-do="aim" data-arg="${p.id}" aria-label="Throw something at ${esc(p.name)}"></button>` : ''}
          ${shown ? `<div class="seat-hand">${faces(shown.cards, false, shown.wild)}${shown.name ? `<span class="hand-name">${esc(shown.name)}</span>` : ''}</div>` : ''}
        </div>
        ${st ? `<div class="spot">${cards(st.folded ? 'packed' : st.status)}<span class="bet">${chipStack(st.paid, 'bet-chips', 3, 5)}<span class="bet-amount">${inr(st.paid)}<span class="sr-only"> bet this round</span></span></span></div>` : ''}
      </li>`;
  }

  function middleCards({ id, open }) {
    if (!open.length) return '';
    const closed = Games.get(id).burst ? '<span class="face is-back" role="img" aria-label="Closed card"></span>'.repeat(3 - open.length) : '';
    if (id === 'signal') return `<div class="middle-cards is-long is-lines">${Games.linesOf(open).map((x) => `<span class="line ${Games.isGreen(x) ? 'is-go' : 'is-stop'}"><i class="lamp" role="img" aria-label="${Games.isGreen(x) ? 'Green light, these are jokers' : 'Red light, no jokers'}"></i>${faces(x)}</span>`).join('')}</div>`;
    const lines = id === 'waterfall' && open.length > 3 ? Games.linesOf(open) : [open];
    return `<div class="middle-cards${lines.length > 1 ? ' is-long is-lines' : open.length > 5 ? ' is-long' : open.length > 3 ? ' is-row' : ''}">${lines.map((x) => faces(x)).join('')}${closed}</div>`;
  }

  function gameLine(game) {
    const g = Games.get(game.id);
    return `<div class="game-line"><button type="button" class="game-name" data-do="sheet" data-arg="how" aria-label="How to play ${g.name}"><b>${g.name}</b><span class="ask" aria-hidden="true">?</span></button>${game.parity === undefined ? '' : `<p>${game.parity ? 'Odd' : 'Even'} cards are jokers</p>`}${game.colour ? `<p>${game.colour === 'red' ? 'Red' : 'Black'} cards are jokers</p>` : ''}${game.little ? `<p>${rankName(game.little)} Little: ${rankName(game.little)}s and your lowest card</p>` : ''}${game.id === 'mine' && game.open.length ? '<p>Your joker</p>' : ''}${middleCards(game)}</div>`;
  }

  function center(s) {
    const r = s.round;
    if (!r) {
      const headline = s.last ? esc(s.last.text) : 'Place your bets';
      const sub = s.last
        ? `Round ${s.last.n}${s.last.reason === 'last' ? ', everyone else packed' : ''}`
        : s.online ? `Next game: ${Games.get(s.online.game.next).name}` : `${inr(s.settings.boot)} boot, ${s.settings.style === 'double' ? 'every bet doubles' : 'chaal or raise'}`;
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
          ${r.showdown || (s.online && s.online.khush) ? '' : `<p class="center-stake"><span>Blind <b>${inr(r.stake)}</b></span><span>Seen <b>${inr(r.stake * 2)}</b></span></p>`}
          ${s.online ? gameLine(s.online.game) : ''}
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
    const cobra = s.round.rules && s.round.rules.cobra;
    const word = o.matching ? 'Call all-in' : o.status === 'blind' ? 'Blind' : 'Chaal';
    const money = (label, amount) => `${label} <b class="btn-amount">${inr(amount)}</b>`;
    const note = o.shortBy ? `Short by ${inr(o.shortBy)}. Go all-in${s.online ? '' : ', borrow'} or add chips.`
      : o.matching ? 'Everyone else is all-in. Match it to see the cards, or pack.'
        : o.mustSee ? 'Blind limit reached. See your cards or pack.' : cobra ? 'You see every card except your own. Cards open after everyone bets twice.' : s.online && s.online.hand && s.online.hand.hidden ? 'You see only one of your cards' : o.status === 'blind' ? 'Playing blind' : s.online ? 'You have seen your cards' : 'Has seen their cards';
    if (s.online && s.online.mustPack) {
      return `
        <div class="panel-lead"><strong>${s.online.game.id === 'pairs' ? 'No pair' : esc(s.online.hand.name)}</strong> ${clock()} <span class="hint">${s.online.game.id === 'pairs' ? 'In this game you need a pair to play, so you must pack.' : s.online.game.id === 'bust' ? 'You hold the bust card, so you must pack.' : 'You went over 21, so you must pack.'}</span></div>
        <div class="panel-actions">${btn('Pack', 'fold', { cls: 'pack' })}</div>`;
    }
    return `
      <div class="panel-lead">${s.online ? `<strong>Your turn</strong> ${clock()}` : `<strong>${name(s, o.id)}</strong> to act`} <span class="hint">${note}</span></div>
      <div class="panel-actions">
        ${cobra ? '' : btn('Pack', 'fold', { cls: 'pack' })}
        ${o.status === 'blind' && !cobra ? btn('See cards', 'see', { arg: o.id }) : ''}
        ${o.shortBy ? btn(s.online ? 'Add chips' : 'Borrow or add chips', 'sheet', { arg: 'players', cls: 'outline' }) : ''}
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
        ${btn(label, 'award', { cls: 'primary award', disabled: !chosen.length })}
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
        ${s.online ? `<button type="button" class="btn-bar room-tag" data-do="copyLink" aria-label="Copy the link to room ${esc(s.online.room)}">Room <b>${esc(s.online.room)}</b><span class="undo-what">${ui.copied ? 'Link copied' : 'Copy link'}</span></button>` : `<button type="button" class="btn-bar undo" data-do="undo"${canUndo ? '' : ' disabled'} title="Undo: ${esc(s.label)}" aria-label="${canUndo ? `Undo: ${esc(s.label)}` : 'Undo'}">
          ${icon('undo')}<span>Undo</span>${canUndo ? `<span class="undo-what">${esc(s.label)}</span>` : ''}
        </button>`}
        <nav class="top-actions" aria-label="Table">
          ${s.online ? `<button type="button" class="btn-bar" data-do="talk" aria-expanded="${!!ui.talk}" aria-label="Say something">${icon('talk')}<span>Say</span></button>` : ''}
          <button type="button" class="btn-bar" data-do="toggleSound" aria-pressed="${ui.sound !== false}" aria-label="Sound">${icon(ui.sound === false ? 'soundOff' : 'soundOn')}<span>Sound</span></button>
          <button type="button" class="btn-bar" data-do="sheet" data-arg="players" aria-label="Players">${icon('people')}<span>Players</span></button>
          <button type="button" class="btn-bar" data-do="sheet" data-arg="list" aria-label="Games">${icon('games')}<span>Games</span></button>
          <button type="button" class="btn-bar" data-do="sheet" data-arg="rules" aria-label="Rules">${icon('rules')}<span>Rules</span></button>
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
      <div class="table-wrap" role="region" aria-label="Standings" tabindex="0"><table class="standings">
        <thead><tr><th scope="col">Player</th><th scope="col">Bought in</th><th scope="col">Chips</th><th scope="col">Net</th></tr></thead>
        <tbody>${standings}</tbody>
      </table></div>
      <h3>History</h3>
      ${history ? `<p class="hint sheet-note">Each round leaves the rangoli its bets drew. Read it from the middle out, in the players' colours: dots are blind bets, petals are chaals, flames are raises, eyes are cards being seen, and a broken line is a pack.</p><ul class="history">${history}</ul>` : '<p class="hint">Finished rounds show up here, each with the rangoli its bets drew.</p>'}
      ${s.online ? '' : `<h3>End this game</h3>
      <p class="hint">Clears the table and ledger for a new game. Your player names and rules stay filled in.</p>
      <button type="button" class="btn danger" data-do="newGame">Start a new game</button>`}`);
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

  function rulesSheet(s, ui) {
    return sheetFrame('Rules', `
      ${s.online && !s.online.isHost ? `<p class="hint sheet-note">${inr(s.settings.boot)} boot. ${s.settings.style === 'double' ? 'Every bet doubles' : 'Chaal or raise'}. Only ${esc(s.online.host)} can change the rules.</p>` : s.round ? '<p class="hint sheet-note">House rules can change once this round is over.</p>' : `<form data-form="settings" class="rules-form" novalidate>
        ${rulesFields(ui.rules || s.settings, s.online)}
        <button type="submit" class="btn primary">Save for the next round</button>
      </form>`}
      ${s.online ? `<p class="hint">If two hands are the same, the one made without a joker wins.</p>` : ''}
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
        ${s.online ? `<li>The best sequence is A-2-3, then A-K-Q, down to 4-3-2.</li>
        <li>You have 2 minutes for each turn. After that you pack.</li>` : ''}
        <li>A show needs exactly 2 players left. It costs your normal bet${s.online ? '. If the hands are equal, the player who asked for the show loses.' : ', and tied hands split the pot.'}</li>
        <li>A side show costs your normal bet. If it ties, the player who asked packs.</li>
        <li>Short of the bet? Go all-in, ${s.online ? 'ask someone to lend you chips' : 'borrow from another player'}, or add chips. An all-in player wins the pot so far plus a match from each player who stays. Bets above that form a side pot.</li>
        <li>Loans are added to Settle up automatically, whether or not they get repaid at the table.</li>
      </ul>`);
  }

  const SUITS = { S: ['♠', 'spades'], H: ['♥', 'hearts'], D: ['♦', 'diamonds'], C: ['♣', 'clubs'], X: ['', 'any suit'] };
  const RANKS = { T: '10', J: 'Jack', Q: 'Queen', K: 'King', A: 'Ace' };
  const rankName = (r) => RANKS[r] || r;
  function faces(cards, fresh, wild = [], hidden = 0, used = cards) {
    return `<span class="faces${fresh ? ' is-fresh' : ''}${cards.length > 4 ? ' is-many' : ''}">${cards.map(([r, suit]) => `
      <span class="face${'HD'.includes(suit) ? ' is-red' : ''}${wild.includes(r + suit) ? ' is-joker' : ''}${used.includes(r + suit) ? '' : ' is-spare'}" role="img" aria-label="${RANKS[r] || r} of ${SUITS[suit][1]}${wild.includes(r + suit) ? ', used as a joker' : used.includes(r + suit) ? '' : ', not used'}"><b>${r === 'T' ? '10' : r}</b><i>${SUITS[suit][0]}</i></span>`).join('')}${'<span class="face is-back"></span>'.repeat(hidden)}</span>`;
  }
  const ago = (cards, extra = '') => `<span class="fan${extra}" aria-hidden="true">${cards.map((x) => (x === '?' ? '<span class="face is-back"></span>' : `<span class="face${'HD'.includes(x[1]) ? ' is-red' : ''}"><b>${x[0] === 'T' ? '10' : x[0]}</b><i>${SUITS[x[1]][0]}</i></span>`)).join('')}</span>`;
  const fan = (g) => ago(g.art.split(' '));
  const facts = (g) => [`${g.cards} ${g.cards > 1 ? 'cards' : 'card'}`, g.max < 10 ? `up to ${g.max} players` : '', g.noBlind ? 'no blind play' : ''].filter(Boolean).join(', ');

  function howTo(s, g) {
    const eg = Games.example(g.id);
    const cost = g.lives ? `<p class="how-cost">Boot ${inr(s.settings.boot)} once. Each lost life costs ${inr(Games.lifeCost(s.settings))}.</p>` : g.laps ? `<p class="how-cost">Boot ${inr(s.settings.boot)}, then ${inr(s.settings.boot)} in each of the ${g.laps} compulsory rounds.</p>` : '';
    return `
      <ul class="how">${g.how.map((x) => `<li>${x}</li>`).join('')}</ul>
      ${cost}
      ${eg ? `<div class="how-eg">
        ${eg.open.length ? `<div><p class="hint">Open in the middle</p>${faces(eg.open)}</div>` : ''}
        <div><p class="hint">If you hold</p>${faces(eg.cards, false, eg.wild)}</div>
        <div><p class="hint">You have</p><p class="how-hand">${esc(eg.name)}</p></div>
      </div>${eg.wild.length ? '<p class="hint">Cards with a gold edge are the jokers.</p>' : ''}` : ''}`;
  }

  function mustSee(s, ui) {
    const { me, isHost, ready, result, game } = s.online;
    const frame = (key, cls, title, body, foot) => `
      <dialog class="must ${cls}" id="must" data-key="${key}" aria-labelledby="must-title">
        <div class="sheet-body"><h2 id="must-title">${title}</h2>${body}</div>
        <div class="must-foot">${foot}</div>
      </dialog>`;
    if (ready && ready.need.includes(me)) {
      const g = Games.get(game.next);
      const done = ready.ids.includes(me);
      const people = ready.need.map((id) => `<li${ready.ids.includes(id) ? ' class="is-ready"' : ''}>${id === me ? 'You' : name(s, id)}<span class="sr-only">${ready.ids.includes(id) ? ' ready' : ' still reading'}</span></li>`).join('');
      return frame(`ready-${s.roundNo}-${g.id}`, 'is-rules', g.name, `<div class="must-art">${fan(g)}<p>${g.brief}</p></div>${howTo(s, g)}`, `
        <ul class="readers">${people}</ul>
        <div class="must-actions"><p class="hint">${ready.ids.length} of ${ready.need.length} ready. Starts by itself in ${clock()}</p>${isHost ? btn('Change game', 'cancel') : ''}${btn(done ? 'You are ready' : 'I’m ready', 'ready', { cls: 'primary', focus: true, disabled: done })}</div>`);
    }
    if (result) {
      const sideshow = result.kind === 'sideshow';
      const won = (id) => result.winners.includes(id);
      const seen = result.seen.includes(me);
      const mayClose = result.need.includes(me);
      const verdict = sideshow ? (result.loser === me ? 'You pack' : `${name(s, result.loser)} packs`)
        : result.little && !result.takes ? `${result.winners.map((id) => (id === me ? 'You' : name(s, id))).join(' and ')} ${result.winners.length > 1 || result.winners[0] === me ? 'win' : 'wins'} ${rankName(result.little)} Little. The pot stays`
        : `${result.winners.map((id) => (id === me ? 'You' : name(s, id))).join(' and ')} ${result.winners.length > 1 ? 'share' : result.winners[0] === me ? 'win' : 'wins'} ${inr(result.amount)}`;
      const hands = result.ids.map((id) => `
        <li class="versus-hand ${won(id) ? 'is-best' : 'is-beaten'}"><strong>${id === me ? 'You' : name(s, id)}</strong>${faces(result.hands[id].cards, ui.freshResult, result.hands[id].wild, 0, result.hands[id].used)}<span class="hand-name">${esc(result.hands[id].name)}</span>${result.hands[id].joker ? `<span class="hint">Joker: ${rankName(result.hands[id].joker)}</span>` : ''}</li>`).join('');
      return frame(`${result.kind}-${s.round.n}-${result.ids.join('-')}-${result.amount || ''}-${s.online.match ? s.online.match.n : ''}`, `is-result${ui.freshResult ? ' is-fresh-result' : ''}`, sideshow ? 'Side show' : 'Show', `
        ${game.open.length && game.id !== 'mine' ? `<div class="versus-open"><p class="hint">${Games.get(game.id).name}</p>${middleCards(game)}</div>` : `<p class="hint">${Games.get(game.id).name}${sideshow ? '. Only you two can see this.' : ''}</p>`}
        <ul class="versus">${hands}</ul>
        <div class="verdict" role="status"><p class="verdict-lead">${verdict}</p><p>${esc(result.why)}</p></div>`, `
        <div class="must-actions"><p class="hint">Moves on in ${clock()}</p>${mayClose ? btn(seen ? 'Waiting for the others' : 'Got it', 'ok', { cls: 'primary', focus: true, disabled: seen }) : ''}</div>`);
    }
    return '';
  }

  const gameGrids = (cls, item) => Games.groups.map((group) => `<h3>${group}</h3><ul class="game-grid${cls}">${Games.list.filter((g) => g.group === group).map((g) => `
        <li>${item(g)}</li>`).join('')}</ul>`).join('');
  const tile = (g) => `${fan(g)}<span class="tile-text"><strong>${g.name}</strong><span>${g.brief}</span><span class="hint">${facts(g)}</span></span>`;

  function gamesSheet(s) {
    const now = s.online.game.next;
    return sheetFrame('Pick a game', `
      <button type="button" class="surprise" data-do="surprise">${ago(['?', '?', '?'])}<span><strong>Surprise us</strong><span class="hint">Picks any game at random</span></span></button>
      ${gameGrids('', (g) => `<button type="button" class="game-tile" data-do="pickGame" data-arg="${g.id}" aria-pressed="${g.id === now}">${tile(g)}</button>`)}`);
  }

  function listSheet(s, ui) {
    const open = ui.look || [];
    return sheetFrame('Games', `
      <p class="hint sheet-note">${Games.list.length} games. Tap one to see how it is played.${s.online && !s.online.isHost ? ` ${esc(s.online.host)} picks the next one, so call out your favourite.` : ''}</p>
      ${gameGrids(' is-list', (g) => `<button type="button" class="game-tile" data-do="look" data-arg="${g.id}" aria-expanded="${open.includes(g.id)}">${tile(g)}</button>${open.includes(g.id) ? `<div class="game-rules">${howTo(s, g)}</div>` : ''}`)}`);
  }

  function howSheet(s) {
    const g = Games.get(s.round ? s.online.game.id : s.online.game.next);
    return sheetFrame(g.name, `<div class="must-art">${fan(g)}<p>${g.brief}</p></div>${howTo(s, g)}<p class="hint">If two hands are the same, the one made with fewer jokers wins.</p>`);
  }

  const FACES = {
    khush: '<g class="f-ink"><path d="M34 55q9-13 18 0M68 55q9-13 18 0"/></g><path class="f-mouth" d="M34 70h52q-3 27-26 27T34 70z"/><path fill="#FF7A70" d="M46 91q14-12 28 0-6 6-14 6t-14-6z"/><g class="f-spark"><path d="m14 22 4-10 4 10 10 4-10 4-4 10-4-10-10-4z"/><path d="m100 14 3-8 3 8 8 3-8 3-3 8-3-8-8-3z"/></g>',
    na: '<g class="f-ink"><path d="m30 42 22 9M90 42l-22 9"/><path d="M38 84q8-10 15-2t15 0 15 2"/></g><circle cx="44" cy="61" r="5.500"/><circle cx="76" cy="61" r="5.500"/><g class="f-steam"><path d="M6 44q-8-10 2-16-3-10 8-10"/><path d="M114 44q8-10-2-16 3-10-8-10"/></g>',
    cry: '<g class="f-ink"><path d="m32 48 18-7M88 48l-18-7M33 57q8 8 16 0M71 57q8 8 16 0"/></g><path class="f-mouth" d="M42 92q18-26 36 0-18-7-36 0z"/><g class="f-tears"><path d="M40 66q-8 12 0 15 8-3 0-15z"/><path d="M80 66q-8 12 0 15 8-3 0-15z"/></g>',
    king: '<g class="f-ink"><path d="M34 60q9-11 18 0M68 60q9-11 18 0"/></g><path class="f-mouth" d="M36 73h48q-3 23-24 23T36 73z"/><path class="f-crown" d="M26 30 20 0l20 14L60-6l20 20L100 0l-6 30q-34-10-68 0z"/>',
    shock: '<g class="f-ink"><path d="M32 34q9-9 18-3M88 34q-9-9-18-3"/></g><g class="f-pop"><circle cx="43" cy="55" r="13" fill="#FFF"/><circle cx="77" cy="55" r="13" fill="#FFF"/><circle cx="43" cy="55" r="5"/><circle cx="77" cy="55" r="5"/></g><ellipse class="f-mouth" cx="60" cy="90" rx="10" ry="14"/>',
    rich: '<g class="f-rupee"><text x="42" y="68">₹</text><text x="78" y="68">₹</text></g><path class="f-mouth" d="M34 78h52q-6 20-26 20T34 78z"/><path fill="#FFF" d="M37 78h46l-2 7H39z"/>',
    shifty: '<circle cx="43" cy="56" r="13" fill="#FFF"/><circle cx="77" cy="56" r="13" fill="#FFF"/><g class="f-look"><circle cx="43" cy="58" r="6"/><circle cx="77" cy="58" r="6"/></g><g class="f-ink"><path d="M28 48h30M62 48h30M46 86q18 6 30-6"/></g>',
    sweat: '<g class="f-ink"><path d="m30 38 20 6M90 38l-20 6"/></g><circle cx="43" cy="57" r="6"/><circle cx="77" cy="57" r="6"/><rect class="f-mouth" x="36" y="76" width="48" height="17" rx="6"/><path stroke="#FFF" stroke-width="3" d="M40 84.500h40M50 78v13M60 78v13M70 78v13"/><g class="f-tears"><path d="M98 26q-9 14 0 17 9-3 0-17z"/></g>',
    hurt: '<g class="f-ink"><path d="m36 48 14 14M50 48 36 62M70 56h16M38 88q22-16 44 0"/></g><path class="f-mouth" d="M62 82h15v11q-7 9-15 0z" style="fill:#FF7A70"/><path fill="#F7EFDF" d="m66 14 32 18-5 9-32-18z"/><path stroke="#B9A98A" stroke-width="3" d="m76 24 7 8M84 22l-9 9"/>',
    green: '<rect x="37" y="10" width="46" height="102" rx="17"/><circle cx="60" cy="32" r="12" fill="#5B2420"/><circle cx="60" cy="57" r="12" fill="#5C4718"/><circle class="f-lamp" cx="60" cy="88" r="17" fill="#3BE28A"/><path fill="none" stroke="#0B3B22" stroke-width="3.5" d="M52 84v2M68 84v2M52 92q8 8 16 0"/>',
    red: '<rect x="37" y="10" width="46" height="102" rx="17"/><circle class="f-lamp" cx="60" cy="34" r="17" fill="#FF5A4A"/><path fill="none" stroke="#4A0D08" stroke-width="3.5" d="m49 27 8 4M71 27l-8 4M52 45q8-8 16 0"/><circle cx="60" cy="65" r="12" fill="#5C4718"/><circle cx="60" cy="91" r="12" fill="#174A31"/>',
    cool: '<path d="M24 46h72l-4 17q-3 8-13 8t-14-11h-10q-4 11-14 11t-13-8z"/><path class="f-glint" stroke="#FFF" stroke-width="4" d="m36 60 8-10M78 60l8-10"/><path class="f-ink" d="M44 86q18 12 32-4"/>',
  };
  const mood = (kind) => `<svg class="mood mood-${kind}" viewBox="-6 -10 132 134" aria-hidden="true"><circle class="f-head" cx="60" cy="62" r="54"/>${FACES[kind]}</svg>`;

  const QUIPS = {
    pack: ['Patte hi bekaar the', 'Tata, bye bye', 'Aaj luck nahi hai', 'Bas, ho gaya', 'Mujhse na ho payega', 'Agli baar pakka', 'Yeh patte kisne baante?'],
    raise: ['Dum hai toh aao', 'Paisa phenk, tamasha dekh', 'Garmi badh gayi', 'Ab aayega mazaa', 'Darr gaye kya?'],
    allin: ['Aar ya paar', 'Sab kuch daav par', 'Ghar bhi laga doon?'],
    faceoff: ['Ab hogi takkar', 'Do sher, ek shikaar', 'Mukabla shuru'],
    little: ['Ek toh aa gaya', 'Lakshmi ji khush hain', 'Baaki bhi aayenge'],
    hot: ['Paisa hi paisa', 'Lakshmi ji aa gayi', 'Itna paisa!'],
    keep: ['Mogambo khush hua', 'Yeh patta mera hai', 'Full khush'],
    swap: ['Yeh patta nahi chahiye', 'Dil nahi maana', 'Lo, aap rakho'],
    king: ['Badshah nahi hilega', 'Raja mana karta hai'],
    show: ['Patte dikhao', 'Ab hoga faisla'],
    side: ['Zara patte dikhao', 'Dekhte hain kiska dum hai'],
    refuse: ['Abhi nahi, boss', 'Itni jaldi kya hai'],
    beaten: ['Galat panga le liya', 'Khel ho gaya'],
    life: ['Ek life gayi', 'Yeh toh dukh gaya'],
    out: ['Khel khatam', 'Alvida, doston'],
    burst: ['Phat gaya', 'Dhadaam'],
  };

  // What the table should notice about one move. `big` ones take the middle of the screen, the rest only mark the seat.
  function moments(prev, s, cue) {
    const before = prev.round;
    const r = s.round;
    if (!cue || !before || !r || before.n !== r.n) return [];
    const list = movesOf(prev, s, cue);
    const table = (id, kind, word, sub, quip, rest) => list.push({ id, mood: kind, big: true, whole: true, word, sub, quip: quip ? QUIPS[quip][r.log.length % QUIPS[quip].length] : '', ...rest });
    const open = s.online && s.online.game.id === 'signal' ? s.online.game.open : null;
    if (open && prev.online && prev.online.game.open.length !== open.length) {
      const green = Games.linesOf(open).flatMap((x, i) => (Games.isGreen(x) ? [i + 1] : []));
      table(null, green.length ? 'green' : 'red', green.length ? 'Green light!' : 'Red light!', !green.length ? 'No jokers for anyone' : green.length === 3 ? 'All 3 lines are jokers' : green.length === 2 ? `Lines ${green.join(' and ')} are jokers` : `Only line ${green[0]} gives jokers`);
    }
    const boots = (x) => Engine.potTotal(x) / s.settings.boot;
    if (cue.type === 'bet' && s.phase === 'betting') {
      if (boots(prev) < 100 && boots(s) >= 100) table(null, 'rich', 'Jackpot!', `${Engine.inr(Engine.potTotal(s))} in the pot`, 'hot');
      else if (boots(prev) < 25 && boots(s) >= 25) table(null, 'rich', 'Pot is hot!', `${Engine.inr(Engine.potTotal(s))} in the pot`, 'hot');
    }
    const left = r.seats.filter((x) => !x.folded).map((x) => x.id);
    if (left.length === 2 && s.phase === 'betting' && before.seats.filter((x) => !x.folded).length > 2) table(left[0], 'shifty', 'Face off!', `${left.map((id) => s.players.find((p) => p.id === id).name).join(' against ')}`, 'faceoff', { to: left[1], toMood: 'shifty' });
    return list;
  }

  // Titles for the round that just ended, from the public moves alone. One each.
  function awards(moves = []) {
    const did = (...kinds) => moves.filter((x) => kinds.includes(x.kind));
    const [boot] = did('boot');
    const [win] = did('win');
    if (!boot || !win) return [];
    const count = (id, ...kinds) => did(...kinds).filter((x) => x.ids[0] === id).length;
    const put = (id) => moves.filter((x) => !['boot', 'win'].includes(x.kind) && x.ids[0] === id).reduce((sum, x) => sum + x.amount, 0);
    const top = (score, least) => boot.ids.filter((id) => !given.has(id) && score(id) >= least).sort((a, b) => score(b) - score(a))[0];
    const given = new Map();
    const give = (id, kind, tag, why) => { if (id !== undefined && !given.has(id)) given.set(id, { id, mood: kind, tag, why }); };
    const packs = did('pack').flatMap((x) => x.ids);
    if (win.ids.length === 1 && packs.length === boot.ids.length - 1) give(win.ids[0], 'cool', 'Bluff master?', 'won without showing a card');
    win.ids.forEach((id) => give(id, 'khush', 'Baazigar', 'took the pot'));
    give(top(put, 1), 'cry', 'Dil dariya', 'gave the most to the pot');
    give(top((id) => count(id, 'blind'), 2), 'cool', 'Andha-dhund', 'kept betting without looking');
    give(top((id) => count(id, 'raise'), 2), 'rich', 'Garam dimaag', 'could not stop raising');
    give(top((id) => count(id, 'sideshow'), 1), 'shifty', 'Jasoos', 'had to see someone’s cards');
    give(packs[0], 'sweat', 'Jaldi mein', 'packed first');
    return [...given.values()];
  }

  const awardsOf = (s) => {
    const round = !s.round && s.last && s.history.findLast((h) => h.type === 'round');
    return round && round.n === s.last.n && !(s.online && s.online.game.id === 'khush') ? awards(round.moves) : [];
  };
  const awardStrip = (s) => {
    const list = awardsOf(s);
    return list.length ? `<ul class="awards" aria-label="Titles for round ${s.last.n}">${list.map((x) => `<li style="--powder:${Rangoli.colorOf(x.id)}">${mood(x.mood)}<span><b>${x.tag}</b> ${name(s, x.id)} ${x.why}</span></li>`).join('')}</ul>` : '';
  };

  function movesOf(prev, s, cue) {
    const before = prev.round;
    const r = s.round;
    const say = (id, kind, tag, rest) => ({ id, mood: kind, tag, ...rest });
    const loud = (id, kind, tag, word, sub, quip, rest) => say(id, kind, tag, { big: true, word, sub, quip: quip ? QUIPS[quip][r.log.length % QUIPS[quip].length] : '', ...rest });
    const called = (id) => s.players.find((p) => p.id === id).name;
    const actor = before.turn;
    const seat = r.seats.find((x) => x.id === actor);
    const paid = Engine.inr(seat.paid - before.seats.find((x) => x.id === actor).paid);
    const life = cue.lost ? [loud(cue.lost, 'hurt', cue.out ? 'Out' : 'Lost a life', cue.out ? 'Out!' : 'Ouch!', cue.out ? 'lost the last life' : 'loses a life', cue.out ? 'out' : 'life')] : [];
    switch (cue.type) {
      case 'fold': return [loud(actor, 'cry', 'Packed', 'Pack!', 'is out of this round', 'pack')];
      case 'bet':
        if (seat.allIn) return [loud(actor, 'sweat', 'All-in', 'All in!', `puts in ${paid}`, 'allin')];
        if (cue.raise) return [loud(actor, 'rich', `Raised ${paid}`, 'Raise!', `makes it ${paid}`, 'raise')];
        return [say(actor, 'cool', `${seat.status === 'blind' ? 'Blind' : 'Chaal'} ${paid}`)];
      case 'see': return [say(cue.id, 'shock', 'Saw cards')];
      case 'show': return [loud(actor, 'shock', 'Show', 'Show!', 'wants all cards open', 'show')];
      case 'sideshow': return [loud(actor, 'shifty', 'Side show', 'Side show!', `asks ${called(r.pending.to)} to compare cards`, 'side', { to: r.pending.to, toMood: 'shock' })];
      case 'sideshowReply': {
        const { from, to } = before.pending;
        return cue.accept ? [say(to, 'shifty', 'Accepted')] : [loud(to, 'cool', 'Refused', 'No way!', `refuses ${called(from)}’s side show`, 'refuse')];
      }
      case 'sideshowResult': {
        const { from, to } = before.pending;
        const winner = cue.loser === from ? to : from;
        return [loud(cue.loser, 'cry', 'Packed', 'Pack!', `loses the side show to ${called(winner)}`, 'beaten', { to: winner, toMood: 'khush' })];
      }
      case 'little': {
        const [id, to] = cue.ids;
        return [...(cue.out ? [loud(cue.out, 'cry', 'Packed', 'Pack!', 'is out of this deal', 'pack')] : []),
          loud(id, 'king', `${rankName(cue.little)} Little`, `${rankName(cue.little)} Little!`, `wins it. ${rankName('QKJ'['JQK'.indexOf(cue.little)])} Little is next`, 'little', to ? { to, toMood: 'king' } : {})];
      }
      case 'ante': return [say(actor, 'cool', 'Added a card')];
      case 'keep': return [loud(cue.id, 'khush', 'Khush', 'Khush!', 'keeps the card', 'keep'), ...life];
      case 'swap': return [
        loud(cue.id, 'na', 'Na khush', 'Na khush!', cue.to ? `${cue.ok ? 'swaps' : 'wants to swap'} with ${called(cue.to)}` : cue.ok ? 'swaps with the deck' : 'gets a King from the deck, so no swap', 'swap', cue.to ? { to: cue.to, toMood: 'shock', cards: cue.ok } : {}),
        ...(cue.to && !cue.ok ? [loud(cue.to, 'king', 'Refused', 'King!', `refuses ${called(cue.id)}`, 'king', { to: cue.id, toMood: 'cry' })] : []), ...life];
      case 'drop':
        if (cue.swaps && cue.swaps.length) return cue.swaps.map(([id, to]) => loud(id, 'na', 'Swapped', 'Swap!', `swaps a card with ${called(to)}`, 'swap', { to, toMood: 'shock', cards: true }));
        return [{ id: cue.id, mood: 'shock', big: true, word: cue.news, sub: cue.text, whole: true }, ...cue.ids.map((id) => loud(id, 'hurt', 'Burst', 'Burst!', 'had the burst card', 'burst'))];
      default: return [];
    }
  }

  const TALK = ['😂', '😎', '😱', '🔥', '🙏', '👏', 'Chal!', 'Dum hai?', 'Bluff!', 'Jaldi karo!', 'Arre yaar!', 'Ab dekho!'];
  const THROWS = [
    { icon: '🍅', name: 'Tomato', mood: 'hurt', says: 'Phachaak!' },
    { icon: '🩴', name: 'Chappal', mood: 'hurt', says: 'Dhishoom!' },
    { icon: '🧻', name: 'Tissue', mood: 'cry', says: 'Ro mat, yaar' },
    { icon: '🌹', name: 'Rose', mood: 'khush', says: 'Waah waah!' },
    { icon: '🍿', name: 'Popcorn', mood: 'shifty', says: 'Kya drama hai!' },
    { icon: '💸', name: 'Cash', mood: 'rich', says: 'Shagun lo!' },
  ];
  const talkTray = (s, ui) => (ui.aim && s.players.some((p) => p.id === ui.aim) ? `<div class="talk" role="group" aria-label="Throw something at ${name(s, ui.aim)}"><p class="talk-lead">Throw at <strong>${name(s, ui.aim)}</strong></p>${THROWS.map((x, i) => `<button type="button" class="btn" data-do="throw" data-arg="${i}" aria-label="${x.name}">${x.icon}</button>`).join('')}<button type="button" class="btn-quiet" data-do="aim" data-arg="${ui.aim}">Cancel</button></div>`
    : ui.talk ? `<div class="talk" role="group" aria-label="Say something">${TALK.map((x, i) => `<button type="button" class="btn" data-do="say" data-arg="${i}">${x}</button>`).join('')}<p class="hint">Tap a player at the table to throw something at them.</p></div>` : '');

  function khushPanel(s, say) {
    const { me, khush } = s.online;
    const { turn } = s.round;
    if (khush.open) return say(khush.lost === null ? '<strong>Everyone is safe</strong>' : khush.lost === me ? '<strong>You lose a life</strong>' : `<strong>${name(s, khush.lost)}</strong> loses a life`, khush.lost === null ? 'Every card has a match.' : `The lowest card without a match. ${inr(Games.lifeCost(s.settings))} goes in the pot.`);
    if (turn !== me) return say(`<strong>${name(s, turn)}</strong> to choose ${clock()}`, khush.dealer === turn ? 'The dealer plays last and can swap with the deck.' : `Khush, or swap with ${khush.to === me ? 'you' : name(s, khush.to)}?`);
    return say(`<strong>Are you khush?</strong> ${clock()}`, khush.to ? `If not, you swap with ${name(s, khush.to)}. A King can refuse.` : 'You are the dealer, so you swap with the deck.', btn('Na khush, swap', 'swap', { cls: 'outline' }) + btn('Khush, keep it', 'keep', { cls: 'primary' }));
  }

  function thumkaPanel(s, ui, say) {
    const { hand, lap } = s.online;
    const picked = hand.cards.includes(ui.card) ? ui.card : null;
    const [r, suit] = picked || '';
    return say(`<strong>Add a card to the row</strong> ${clock()}`, picked ? `Left pushes out the last card, right pushes out the first. Costs ${inr(s.settings.boot)}.` : `Compulsory round ${lap} of 2. Tap one of your cards.`, ['left', 'right'].map((side) => btn(`${picked ? `${r === 'T' ? '10' : r}${SUITS[suit][0]} on the` : 'Add on the'} ${side}`, 'push', { arg: side, cls: 'outline', disabled: !picked })).join(''));
  }

  function choicePanel(s, ui, say) {
    const { me, hand, picking } = s.online;
    const { kind, need, done, to } = picking;
    if (kind === 'joker') {
      if (need[0] !== me) return say(`<strong>${name(s, need[0])}</strong> is choosing the next joker ${clock()}`, 'Whoever packs picks the new number.');
      return `${say(`<strong>You packed. Choose the next joker</strong> ${clock()}`)}<div class="rank-pick">${[...Cards.RANKS].reverse().map((r) => `<button type="button" class="btn" data-do="pick" data-arg="${r}" aria-label="${rankName(r)}">${r === 'T' ? '10' : r}</button>`).join('')}</div>`;
    }
    if (!need.includes(me) || done.includes(me)) return say(`<strong>${done.length} of ${need.length} have chosen</strong> ${clock()}`, 'Betting starts when everyone has.');
    if (kind === 'swap') return say(`<strong>Swap one card with ${name(s, to)}?</strong> ${clock()}`, 'Both cards are picked at random.', btn('Keep my cards', 'pick', { arg: 'no', cls: 'outline' }) + btn(`Swap with ${name(s, to)}`, 'pick', { arg: 'yes', cls: 'primary' }));
    const card = hand.cards.includes(ui.card) ? ui.card : null;
    return say(`<strong>Choose a joker for ${name(s, to)}</strong> ${clock()}`, card ? 'You keep the card. They get its number as a joker.' : 'Tap one of your cards.', btn(card ? `Give ${name(s, to)} the ${rankName(card[0])}` : 'Give a joker', 'pick', { arg: card || '', cls: 'primary', disabled: !card }));
  }

  const clock = () => '<span class="clock" data-clock></span>';

  function myHand(s, ui) {
    const { me, hand, lap, picking } = s.online;
    const mine = s.round && s.round.seats.find((x) => x.id === me);
    if ((!hand && !mine) || (mine && mine.folded && s.online.khush)) return '';
    const count = Games.get(s.online.game.id).cards;
    const label = hand && hand.hidden ? 'Others see the rest' : hand ? `${s.round ? '' : 'Last round: '}${esc(hand.name || 'Your cards')}` : mine.folded ? 'Packed' : count > 1 ? 'Your cards' : 'Your card';
    const pick = mine && ((lap && s.round.turn === me) || (picking && picking.kind === 'gift' && picking.need.includes(me) && !picking.done.includes(me)));
    const shown = !hand ? `<span class="faces${count > 4 ? ' is-many' : ''}" role="img" aria-label="${count > 1 ? `Your ${count} cards` : 'Your card'}, face down">${'<span class="face is-back"></span>'.repeat(count)}</span>`
      : pick ? `<span class="faces is-pick">${hand.cards.map(([r, suit]) => `<button type="button" class="face${'HD'.includes(suit) ? ' is-red' : ''}${hand.wild.includes(r + suit) ? ' is-joker' : ''}" data-do="pickCard" data-arg="${r + suit}" aria-pressed="${ui.card === r + suit}" aria-label="${RANKS[r] || r} of ${SUITS[suit][1]}"><b>${r === 'T' ? '10' : r}</b><i>${SUITS[suit][0]}</i></button>`).join('')}</span>`
        : `<button type="button" class="big-btn" data-do="bigHand" aria-label="Show your cards big: ${hand.cards.map(([r, suit]) => `${RANKS[r] || r} of ${SUITS[suit][1]}`).join(', ')}">${faces(hand.cards, false, hand.wild, hand.hidden)}</button>`;
    return `<div class="hands-row"><div class="hand my-hand">${shown}<span class="hand-name">${label}</span></div>${s.round && s.online.game.open.length ? `<div class="hand on-table">${middleCards(s.online.game)}<span class="hand-name">${s.online.game.id === 'mine' ? 'Your joker' : Games.get(s.online.game.id).name}</span></div>` : ''}</div>`;
  }

  function onlinePanel(s, ui) {
    const { me, isHost, host, waiting, away, status } = s.online;
    const r = s.round;
    const mine = r && r.seats.find((x) => x.id === me);
    const say = (lead, hint = '', actions = '') => `<div class="panel-lead">${lead}${hint ? ` <span class="hint">${hint}</span>` : ''}</div>${actions ? `<div class="panel-actions">${actions}</div>` : ''}`;
    const see = mine && !r.rules.cobra && !mine.folded && mine.status === 'blind' && s.phase === 'betting' ? btn('See cards', 'see', { arg: me }) : '';
    let body;
    if (status) body = say('<strong>Reconnecting…</strong>', 'Your seat and cards are kept.');
    else if (!r) {
      const boot = Games.entry(s.online.game.next, s.settings);
      const ready = s.players.filter((p) => p.sitting && p.chips >= boot && !away.includes(p.id)).length + waiting.length;
      const next = Games.get(s.online.game.next);
      const picker = `<div class="next-game">${fan(next)}<div class="next-text"><strong>${next.name}</strong><span class="hint">${next.brief}</span><span class="next-links">${isHost ? '<button type="button" class="btn-quiet" data-do="sheet" data-arg="games">Change game</button>' : ''}<button type="button" class="btn-quiet" data-do="sheet" data-arg="how">How to play</button></span></div></div>`;
      const invite = btn(ui.copied ? 'Link copied' : 'Invite players', 'copyLink');
      const reading = s.online.ready ? say('<strong>Reading the rules</strong>', `${s.online.ready.ids.length} of ${s.online.ready.need.length} ready. ${me === null || !s.online.ready.need.includes(me) ? 'You are not in this round.' : ''}`) : '';
      const broke = s.players.filter((p) => p.sitting && p.chips < boot && !away.includes(p.id));
      const others = broke.filter((p) => p.id !== me).map((p) => esc(p.name));
      const iAmShort = broke.some((p) => p.id === me);
      const shortNote = [
        iAmShort ? `You need at least ${inr(boot)} to play.` : '',
        others.length ? `${others.join(', ')} ${others.length > 1 ? 'need' : 'needs'} more chips. They can add some, or you can lend.` : '',
      ].filter(Boolean).join(' ');
      const gone = s.players.filter((p) => away.includes(p.id)).map((p) => esc(p.name));
      const topUp = iAmShort ? btn(`Add ${inr(Math.max(boot, s.settings.stack))}`, 'topUp', { cls: isHost && ready > 1 ? 'outline' : 'primary' }) : '';
      const lend = others.length && !iAmShort ? btn('Lend chips', 'sheet', { arg: 'players', cls: 'outline' }) : '';
      const back = me !== null && !s.players.find((p) => p.id === me).sitting ? btn('Sit back in', 'sit', { arg: me }) : '';
      if (reading) body = reading;
      else if (!isHost) body = say(`Waiting for <strong>${esc(host)}</strong> to start round ${s.roundNo + 1}`, me === null ? 'You join from the next round.' : shortNote || `Only the host starts a round. ${ready} ready to play.`, back + lend + topUp);
      else if (ready < 2 && s.players.length + waiting.length > 1) body = say(`<strong>Round ${s.roundNo + 1} needs 2 players</strong>`, shortNote || (gone.length ? `${gone.join(', ')} ${gone.length > 1 ? 'are' : 'is'} away. Deal when they are back.` : 'Someone is sitting out.'), invite + back + lend + topUp + btn(`Start round ${s.roundNo + 1}`, 'startRound', { cls: 'primary', disabled: true }));
      else if (ready < 2) body = say(`<strong>Room ${esc(s.online.room)}</strong>`, 'Send your friends the link or this room ID. They can join at any time.', back + btn(ui.copied ? 'Link copied' : 'Invite players', 'copyLink', { cls: 'primary' }));
      else body = say(`<strong>${ready} players ready</strong>`, `${inr(s.settings.boot)} boot each. ${shortNote}`, invite + back + lend + topUp + btn(`Start round ${s.roundNo + 1}`, 'startRound', { cls: 'primary' }));
      body = picker + body;
    } else if (s.phase === 'showdown') body = say(`<strong>${{ show: 'Show', limit: 'Pot limit reached', allin: 'All bets are in', reveal: 'Cards open' }[r.showdown.reason]}</strong>`, 'Cards are on the table.');
    else if (r.pending && r.pending.stage === 'judge') body = say(`<strong>${name(s, r.pending.from)}</strong> and <strong>${name(s, r.pending.to)}</strong> are comparing cards`, 'Only those two can see them.');
    else if (r.pending && r.pending.to === me) body = say(`<strong>${name(s, r.pending.from)}</strong> wants a side show ${clock()}`, 'If you accept, you both see each other’s cards and the lower hand packs.', btn('Refuse', 'sideshowReply', { arg: 'no' }) + btn('Accept', 'sideshowReply', { arg: 'yes', cls: 'primary' }));
    else if (r.pending) body = say(`Waiting for <strong>${name(s, r.pending.to)}</strong> to answer the side show ${clock()}`, '', see);
    else if (s.online.picking) body = choicePanel(s, ui, say);
    else if (s.online.khush) body = khushPanel(s, say);
    else if (s.online.lap) body = r.turn === me ? thumkaPanel(s, ui, say) : say(`<strong>${name(s, r.turn)}</strong> is adding a card ${clock()}`, `Compulsory round ${s.online.lap} of 2.`);
    else if (r.turn === me) body = bettingPanel(s);
    else body = say(`<strong>${name(s, r.turn)}</strong> to act ${clock()}`, me === null || !mine ? 'You join from the next round.' : mine.folded ? 'You packed this round.' : mine.allIn ? 'You are all-in.' : '', see);
    return talkTray(s, ui) + (r ? '' : awardStrip(s)) + myHand(s, ui) + body;
  }

  function onlinePlayersSheet(s) {
    const { me, isHost, waiting, flips } = s.online;
    const loans = s.loans.map((l) => `
      <li class="loan-row">
        <span>${name(s, l.to)} owes ${name(s, l.from)} <strong>${inr(l.amount)}</strong></span>
        ${l.to === me ? `<form data-form="repay" data-from="${l.to}" data-to="${l.from}" class="inline-form">
          <input name="amount" type="number" inputmode="numeric" min="1" max="${l.amount}" step="1" value="${l.amount}" aria-label="Amount you repay ${name(s, l.from)}">
          <button type="submit" class="btn">Repay</button>
        </form>` : ''}
      </li>`).join('');
    const sitButton = (p) => {
      const flip = flips.includes(p.id);
      const label = flip ? 'Undo' : p.sitting ? 'Sit out' : p.id === me ? 'Sit back in' : 'Bring back';
      return `<div class="sit-row">${btn(`${label}${s.round && !flip ? ' next round' : ''}`, 'sit', { arg: p.id })}${flip ? `<span class="hint">${p.sitting ? 'Sits out from the next round.' : 'Comes back next round.'}</span>` : ''}</div>`;
    };
    const rows = [...s.players].sort((a, b) => (b.id === me) - (a.id === me)).map((p) => {
      const seat = s.round && s.round.seats.find((x) => x.id === p.id);
      const locked = s.phase === 'showdown' || (seat && seat.allIn);
      const form = p.id === me ? ['rebuy', 'Add chips', 'Amount to add for yourself', s.settings.stack] : ['lend', 'Lend', `Amount to lend ${esc(p.name)}`, s.settings.boot * 10];
      return `
      <li class="manage-row${p.id === me ? ' is-acting' : ''}">
        <div class="manage-head"><strong class="manage-name">${esc(p.name)}${p.id === me ? ' (you)' : ''}</strong><span class="manage-chips">${inr(p.chips)}</span></div>
        ${me === null ? '' : locked ? '<p class="hint">Chips can change again after the showdown.</p>' : `
        <form data-form="${form[0]}" data-id="${p.id}" class="inline-form">
          <input name="amount" type="number" inputmode="numeric" min="1" step="1" value="${form[3]}" aria-label="${form[2]}">
          <button type="submit" class="btn">${form[1]}</button>
        </form>`}
        ${p.id === me || isHost ? sitButton(p) : ''}
      </li>`;
    }).join('');
    return sheetFrame('Players', `
      <p class="hint sheet-note">Room ${esc(s.online.room)}, hosted by ${isHost ? 'you' : esc(s.online.host)}. Chips are for play only.</p>
      ${loans ? `<h3>Open loans</h3><ul class="loans">${loans}</ul>` : ''}
      <ul class="manage">${rows}</ul>
      ${waiting.length ? `<p class="hint">Joining from the next round: ${waiting.map(esc).join(', ')}.</p>` : ''}`);
  }

  function joinScreen(s, ui) {
    const j = ui.join;
    const nameField = `
      <label class="field"><span class="field-label">Your name</span>
        <input name="name" value="${esc(j.name)}" maxlength="20" autocomplete="nickname" spellcheck="false" placeholder="Asha" required>
      </label>`;
    const error = ui.error ? `<p class="error" id="error" role="alert">${esc(ui.error)}</p>` : '';
    const go = (label) => `<button type="submit" class="btn primary big"${j.busy ? ' disabled' : ''}>${j.busy ? 'Connecting…' : label}</button>`;
    const body = j.hosting ? `
          <section><h2>Create a room</h2>
            <p class="hint">You are the host and you also play. Friends join with the room ID you get next.</p>
            ${nameField}
          </section>
          <section><h2>House rules</h2>${rulesFields(j.settings, true)}</section>
          <div class="setup-foot">${error}${go('Create the room')}</div>` : `
          <section><h2>Join a room</h2>
            <p class="hint">Your host has the room ID. You get your own cards, and nobody else can see them.</p>
            ${j.seat ? `<div class="come-back">${btn(`Come back as ${esc(j.seat.name)}`, 'comeBack', { cls: 'outline' })}</div>` : ''}
            <label class="field"><span class="field-label">Room ID</span>
              <input name="room" class="room-input" value="${esc(j.room)}" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7PM4X" required>
            </label>
            ${nameField}
          </section>
          <div class="setup-foot">${error}${go('Join the table')}</div>`;
    return `
      <main class="setup">
        <header class="setup-head">
          <h1 class="title"><span class="title-hi" lang="hi">तीन पत्ती</span> <span class="title-en">Teen Patti</span></h1>
          <p class="hero-copy">Play with friends, each on your own phone. Play chips only.</p>
          <span class="hero-fan" aria-hidden="true"><i></i><i></i><i></i></span>
          ${chipStack(1630, 'hero-chips', 4, 6)}
        </header>
        <form data-form="${j.hosting ? 'create' : 'join'}" class="setup-grid join-grid" novalidate>
          ${modeSwitch('online')}
          ${j.canHost ? `<div class="sides" role="group" aria-label="Create or join">${[[true, 'Create a room'], [false, 'Join a room']].map(([hosting, label]) => `<button type="button" class="side" data-do="switchJoin" data-arg="${hosting ? 'create' : 'join'}" aria-pressed="${j.hosting === hosting}">${label}</button>`).join('')}</div>` : ''}
          ${body}
        </form>
      </main>`;
  }

  function table(s, ui) {
    const n = s.players.length;
    const panel = s.online ? onlinePanel(s, ui) : s.phase === 'betting' ? bettingPanel(s) : s.phase === 'showdown' ? showdownPanel(s, ui) : awardStrip(s) + lobbyPanel(s);
    const sheet = ui.sheet === 'ledger' ? ledgerSheet(s) : ui.sheet === 'players' ? (s.online ? onlinePlayersSheet(s) : playersSheet(s)) : ui.sheet === 'rules' ? rulesSheet(s, ui) : ui.sheet === 'games' ? gamesSheet(s) : ui.sheet === 'list' ? listSheet(s, ui) : ui.sheet === 'how' ? howSheet(s) : '';
    const must = s.online && !s.online.status ? mustSee(s, ui) : '';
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
          <ol class="seats">${s.players.map((p, i) => seat(s, p, i, n, ui)).join('')}</ol>
        </main>
        <section class="panel" aria-label="Actions" tabindex="-1">
          ${ui.error && !ui.sheet ? `<p class="error" id="error" role="alert">${esc(ui.error)}</p>` : ''}
          ${panel}
        </section>
        ${must || !sheet ? must : (ui.error ? sheet.replace('<div class="sheet-body">', `<div class="sheet-body"><p class="error" id="error" role="alert">${esc(ui.error)}</p>`) : sheet)}
      </div>`;
  }

  function render(s, ui) {
    if (s.phase === 'setup') return ui.join ? joinScreen(s, ui) : setup(s, ui);
    return table(s, ui);
  }

  return { render, breakdown, moments, awards, awardsOf, mood, TALK, THROWS };
})();

if (typeof module !== 'undefined') module.exports = View;
