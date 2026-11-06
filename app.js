const KEY = 'teen-patti-table';
const root = document.getElementById('root');
const ui = { sheet: null, error: '', selected: [], returnTo: null, sound: Sound.isOn() };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    if (!raw) return Engine.fresh();
    const saved = JSON.parse(raw);
    if (Engine.isValid(saved)) return saved;
  } catch {}
  try { if (raw) localStorage.setItem(`${KEY}.damaged`, raw); } catch {}
  ui.error = 'The saved game could not be read, so a new one was started. A copy of the old data was kept.';
  return Engine.fresh();
}

let state = load();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    try {
      state = { ...state, undo: state.undo.slice(-5) };
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      ui.error = 'This browser could not save the last move. Keep this tab open, a reload would lose it.';
    }
  }
}

function flyChips(prev) {
  const pot = document.getElementById('pot');
  if (!pot) return;
  const potBox = pot.getBoundingClientRect();
  const centre = { x: potBox.left + potBox.width / 2, y: potBox.top + potBox.height / 2 };
  state.players.forEach((p) => {
    const before = prev.players.find((x) => x.id === p.id);
    const delta = before ? p.chips - before.chips : 0;
    const el = delta && document.querySelector(`[data-seat="${p.id}"] .plaque`);
    if (!el) return;
    const box = el.getBoundingClientRect();
    const seat = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const [from, to] = delta < 0 ? [seat, centre] : [centre, seat];
    const count = delta > 0 ? 8 : 3;
    for (let i = 0; i < count; i++) {
      const chip = document.createElement('i');
      chip.className = 'fly-chip';
      chip.setAttribute('aria-hidden', 'true');
      document.body.append(chip);
      chip.animate(
        [
          { transform: `translate(${from.x - 11}px, ${from.y - 11}px)`, opacity: 1 },
          { transform: `translate(${to.x - 11}px, ${to.y - 11}px)`, opacity: 1 },
        ],
        { duration: 340, delay: i * 45, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' },
      ).onfinish = () => chip.remove();
    }
  });
}

function dealCards() {
  const pot = document.getElementById('pot');
  if (!pot) return;
  const potBox = pot.getBoundingClientRect();
  document.querySelectorAll('.cards').forEach((el, i) => {
    const box = el.getBoundingClientRect();
    const dx = potBox.left + potBox.width / 2 - box.left - box.width / 2;
    const dy = potBox.top + potBox.height / 2 - box.top - box.height / 2;
    el.animate(
      [{ transform: `translate(${dx}px, ${dy}px) scale(0.6)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: 300, delay: i * 50, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' },
    );
  });
}

function celebrate() {
  const room = root.querySelector('.room');
  if (!room) return;
  room.classList.add('celebrate');
  setTimeout(() => room.classList.remove('celebrate'), 3200);
}

function animate(prev) {
  if (!prev || prev.phase === 'setup') return;
  if (prev.round && !state.round) celebrate();
  if (calm() || typeof Element.prototype.animate !== 'function') return;
  if (prev.phase === 'lobby' && state.phase === 'lobby') return;
  if (prev.phase === 'lobby' && state.round) dealCards();
  flyChips(prev);
}

function playCue(action, prev) {
  if (action.type === 'startRound') {
    if (!prev.round && state.round) Sound.deal(state.round.seats.length);
    if (!state.round) Sound.win();
    return;
  }
  if (prev.round && !state.round) { Sound.win(); return; }
  if (action.type === 'show') { Sound.show(); return; }
  if (state.phase === 'showdown' && prev.phase === 'betting') { Sound.allIn(); return; }
  if (action.type === 'bet') {
    const id = prev.round.turn;
    const seat = state.round.seats.find((x) => x.id === id);
    if (seat && seat.allIn) Sound.allIn();
    else if (action.raise) Sound.raise();
    else Sound.bet();
    return;
  }
  const cues = { fold: 'pack', see: 'see', sideshow: 'sideshow', sideshowReply: 'see', sideshowResult: 'pack', rebuy: 'stack', borrow: 'stack', repay: 'stack', award: 'tick' };
  if (cues[action.type]) Sound[cues[action.type]]();
}

function focusSelector(el) {
  if (!el || !el.dataset) return null;
  if (el.dataset.do) return `[data-do="${el.dataset.do}"]${el.dataset.arg !== undefined ? `[data-arg="${el.dataset.arg}"]` : ''}`;
  const form = el.closest('form[data-form]');
  if (form) return `form[data-form="${form.dataset.form}"]${form.dataset.id ? `[data-id="${form.dataset.id}"]` : ''} button[type="submit"]`;
  return null;
}

function closeSheet() {
  ui.returnTo = `[data-do="sheet"][data-arg="${ui.sheet}"]`;
  ui.sheet = null;
  ui.error = '';
  render();
}

function render(prev) {
  const focusKey = ui.returnTo || focusSelector(document.activeElement);
  ui.returnTo = null;
  const sheetBody = root.querySelector('.sheet-body');
  const scroll = sheetBody ? sheetBody.scrollTop : 0;

  root.innerHTML = View.render(state, ui);

  const dialog = root.querySelector('dialog');
  if (dialog) {
    dialog.showModal();
    dialog.querySelector('.sheet-body').scrollTop = scroll;
  }
  const refocus = focusKey && root.querySelector(focusKey);
  if (refocus && !refocus.disabled) refocus.focus();
  else if (!dialog && (prev || ui.error)) (root.querySelector('.panel') || root.querySelector('#setup button[type="submit"]'))?.focus();
  const announce = document.getElementById('announce');
  if (announce.textContent !== state.label) announce.textContent = state.label;
  const turn = root.querySelector('.is-turn, .is-pending');
  if (turn && !dialog) turn.scrollIntoView({ block: 'nearest' });
  try {
    animate(prev);
  } catch {}
}

function commit(action) {
  const prev = state;
  try {
    state = Engine.dispatch(state, action);
    ui.error = '';
    ui.selected = [];
    save();
    render(prev);
    playCue(action, prev);
  } catch (e) {
    ui.error = e.message;
    render();
    Sound.nope();
  }
}

function readRules(form) {
  const data = new FormData(form);
  return {
    boot: data.get('boot'),
    stack: data.get('stack'),
    style: data.get('style'),
    maxBlinds: data.get('maxBlinds'),
    stakeCap: data.get('stakeCap'),
    potLimit: data.get('potLimit'),
    sideshow: data.has('sideshow'),
    sideshowForced: data.has('sideshowForced'),
  };
}

function syncDraft() {
  const form = document.getElementById('setup');
  if (!form) return;
  state = { ...state, draft: { names: new FormData(form).getAll('player'), settings: readRules(form) } };
  save();
}

const handlers = {
  undo() {
    const prev = state;
    state = Engine.undo(prev);
    Sound.tick();
    ui.error = '';
    ui.selected = [];
    save();
    render();
  },
  sheet(arg) { ui.sheet = arg; ui.error = ''; render(); },
  toggleSound() { ui.sound = Sound.toggle(); render(); },
  closeSheet,
  newGame() {
    if (!window.confirm('Start a new game? This clears the table and the ledger.')) return;
    const settings = { ...state.settings };
    const names = state.players.map((p) => p.name);
    state = Engine.fresh({ names, settings });
    ui.sheet = null;
    ui.error = '';
    save();
    render();
  },
  draftAdd() {
    syncDraft();
    state = { ...state, draft: { ...state.draft, names: [...state.draft.names, ''] } };
    save();
    render();
    const inputs = root.querySelectorAll('input[name="player"]');
    inputs[inputs.length - 1].focus();
  },
  draftRemove(arg) {
    syncDraft();
    const names = state.draft.names.filter((_, i) => i !== Number(arg));
    state = { ...state, draft: { ...state.draft, names } };
    save();
    render();
  },
  startRound() { commit({ type: 'startRound' }); },
  see(arg) { commit({ type: 'see', id: Number(arg) }); },
  fold() { commit({ type: 'fold' }); },
  bet(arg) { commit({ type: 'bet', raise: arg === 'raise' }); },
  show() { commit({ type: 'show' }); },
  sideshow() { commit({ type: 'sideshow' }); },
  sideshowReply(arg) { commit({ type: 'sideshowReply', accept: arg === 'yes' }); },
  sideshowResult(arg) { commit({ type: 'sideshowResult', loser: Number(arg) }); },
  sit(arg) { commit({ type: 'sit', id: Number(arg) }); },
  toggleWinner(arg) {
    const id = Number(arg);
    ui.selected = ui.selected.includes(id) ? ui.selected.filter((x) => x !== id) : [...ui.selected, id];
    render();
  },
  award() { commit({ type: 'award', winners: ui.selected }); },
};

function returnToTable() {
  if (state.round && !ui.error) closeSheet();
}

const forms = {
  rebuy(form, data) {
    commit({ type: 'rebuy', id: Number(form.dataset.id), amount: data.get('amount') });
    returnToTable();
  },
  borrow(form, data) {
    commit({ type: 'borrow', from: Number(data.get('from')), to: Number(form.dataset.id), amount: data.get('amount') });
    returnToTable();
  },
  repay(form, data) { commit({ type: 'repay', from: Number(form.dataset.from), to: Number(form.dataset.to), amount: data.get('amount') }); },
  addPlayer(form, data) { commit({ type: 'addPlayer', name: data.get('name') }); },
  settings(form) {
    commit({ type: 'settings', settings: readRules(form) });
    if (!ui.error) ui.sheet = null;
    render();
  },
};

document.addEventListener('click', (e) => {
  Sound.wake();
  const target = e.target.closest('[data-do]');
  if (target && !target.disabled) handlers[target.dataset.do](target.dataset.arg);
});

document.addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.target;
  if (form.id === 'setup') {
    syncDraft();
    commit({ type: 'start', names: state.draft.names, settings: state.draft.settings });
    return;
  }
  forms[form.dataset.form](form, new FormData(form));
});

document.addEventListener('input', (e) => {
  if (e.target.closest('#setup')) syncDraft();
});

document.addEventListener('change', (e) => {
  if (e.target.dataset.rename) commit({ type: 'rename', id: Number(e.target.dataset.rename), name: e.target.value });
});

document.addEventListener('close', (e) => {
  if (e.target.id === 'sheet' && e.target.isConnected) closeSheet();
}, true);

window.addEventListener('storage', (e) => {
  if (e.key !== KEY || !e.newValue) return;
  try {
    const incoming = JSON.parse(e.newValue);
    if (Engine.isValid(incoming)) {
      state = incoming;
      render();
    }
  } catch {}
});

window.addEventListener('error', () => {
  document.getElementById('fatal').hidden = false;
});
window.addEventListener('unhandledrejection', () => {
  document.getElementById('fatal').hidden = false;
});

render();
