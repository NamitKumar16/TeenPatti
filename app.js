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

const canvas = document.getElementById('world');
const wide = matchMedia('(min-width: 820px) and (min-height: 700px), (min-width: 1100px) and (min-height: 640px)');
let world = null;
let density = 1;
let lastFrame = 0;
let lastTouch = 0;
let slow = { sum: 0, count: 0 };

function openWorld() {
  try {
    world = World.create(canvas, { calm: calm(), breakdown: View.breakdown, small: !wide.matches });
  } catch {
    canvas.hidden = true;
    return;
  }
  density = Math.min(devicePixelRatio || 1, wide.matches ? 1.75 : 2);
  document.body.classList.add('has-scene');
  world.onBoom = Sound.boom;
  world.beatClock = Sound.beat;
  world.resize(innerWidth, innerHeight, density);
  canvas.addEventListener('webglcontextlost', closeWorld);
  const script = document.createElement('script');
  script.src = 'vendor/rapier.js';
  script.onload = () => world && world.loadPhysics(RapierModule).catch(() => {});
  document.head.append(script);
}

function closeWorld() {
  if (!world) return;
  world = null;
  canvas.hidden = true;
  document.body.classList.remove('has-scene', 'cinematic', 'party');
  Sound.endParty();
  render();
}

function frameWorld() {
  if (!world) return;
  const head = root.querySelector('.setup-head');
  const room = root.querySelector('.room');
  const compact = !wide.matches;
  const box = (head || (compact ? root.querySelector('.rail') : room)).getBoundingClientRect();
  const stage = head
    ? { x: box.left, y: 0, w: box.width, h: Math.min(box.height, innerHeight) }
    : { x: box.left, y: box.top, w: box.width, h: box.height };
  world.bind(root, stage, compact);
}

function watchSpeed(gap) {
  slow.sum += gap;
  slow.count++;
  if (slow.count < 50) return;
  const average = slow.sum / slow.count;
  slow = { sum: 0, count: 0 };
  if (average > 110 && density <= 0.75) closeWorld();
  else if (average > 24 && density > 0.75) {
    density = Math.max(0.75, density * 0.8);
    world.resize(innerWidth, innerHeight, density);
  }
}

function drawFrame(now) {
  if (!world) return;
  requestAnimationFrame(drawFrame);
  const gap = now - lastFrame;
  const resting = now - lastTouch > 25000;
  if (resting && gap < 30) return;
  lastFrame = now;
  if (!resting && gap < 500) watchSpeed(gap);
  if (!world) return;
  try {
    world.tick(Math.min(gap / 1000, 0.05));
    if (document.body.classList.contains('cinematic') && !world.isCinematic()) Sound.endParty();
    document.body.classList.toggle('cinematic', world.isCinematic());
    document.body.classList.toggle('party', world.isParty());
  } catch (e) {
    console.error(e);
    closeWorld();
  }
}

const artOf = new WeakMap();
function paintArt() {
  root.querySelectorAll('canvas[data-art]').forEach((el) => {
    const box = el.closest('details');
    if (el.width > 200 && !box.open) return;
    const round = state.history.find((h) => h.type === 'round' && h.n === Number(el.dataset.art));
    const cached = artOf.get(round) || {};
    if (!cached[el.width]) {
      cached[el.width] = document.createElement('canvas');
      cached[el.width].width = cached[el.width].height = el.width;
      Rangoli.draw(cached[el.width].getContext('2d'), el.width, round.moves);
      artOf.set(round, cached);
    }
    const ctx = el.getContext('2d');
    ctx.clearRect(0, 0, el.width, el.width);
    ctx.drawImage(cached[el.width], 0, 0);
  });
}

async function saveArt(n) {
  const round = state.history.find((h) => h.type === 'round' && h.n === n);
  const poster = document.createElement('canvas');
  poster.width = 1600;
  poster.height = 1920;
  const ctx = poster.getContext('2d');
  const art = document.createElement('canvas');
  art.width = art.height = 1440;
  Rangoli.draw(art.getContext('2d'), 1440, round.moves);
  await Promise.allSettled([document.fonts.load('96px "Yatra One"', 'तीन'), document.fonts.load('700 48px Mukta', '₹1')]);
  ctx.fillStyle = '#081419';
  ctx.fillRect(0, 0, 1600, 1920);
  ctx.drawImage(art, 80, 90);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFC65C';
  ctx.font = '96px "Yatra One"';
  ctx.fillText('तीन पत्ती', 800, 1685);
  ctx.fillStyle = '#F3F5EC';
  ctx.font = '700 48px Mukta, sans-serif';
  ctx.fillText(`Round ${n}: ${round.text}`, 800, 1790, 1480);
  poster.toBlob((blob) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `teen-patti-round-${n}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  });
}

let wakeLock = null;
async function stayAwake() {
  if (state.phase === 'setup' || document.hidden || (wakeLock && !wakeLock.released)) return;
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch {}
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
  setTimeout(() => {
    room.classList.remove('celebrate');
    if (!world && !document.querySelector('.celebrate')) Sound.endParty();
  }, 12000);
}

function animate(prev) {
  if (!prev || prev.phase === 'setup') return;
  if (world) return;
  if (prev.round && !state.round) celebrate();
  if (calm() || typeof Element.prototype.animate !== 'function') return;
  if (prev.phase === 'lobby' && state.phase === 'lobby') return;
  if (prev.phase === 'lobby' && state.round) dealCards();
  flyChips(prev);
}

function winCue() {
  Sound.win();
  if (!calm()) Sound.party();
}

function playCue(action, prev) {
  if (action.type === 'startRound') {
    Sound.endParty();
    if (!prev.round && state.round) Sound.deal(state.round.seats.length);
    if (!state.round) winCue();
    return;
  }
  if (prev.round && !state.round) { winCue(); return; }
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

function render(prev, action) {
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
  if (world) {
    try {
      world.sync(state, prev, action);
      frameWorld();
    } catch (e) {
      console.error(e);
      closeWorld();
      return;
    }
  }
  paintArt();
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
    render(prev, action);
    playCue(action, prev);
    navigator.vibrate?.(prev.round && !state.round ? [30, 60, 30, 60, 90] : 12);
    Sound.tension(state.round ? Math.log10(1 + Engine.potTotal(state) / state.settings.boot) / 3 : 0);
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
  if (world) world.sync(state, state, { type: 'draft' });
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
  saveArt(arg) { saveArt(Number(arg)); },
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
  stayAwake();
  const target = e.target.closest('[data-do]');
  if (target && !target.disabled) handlers[target.dataset.do](target.dataset.arg);
});

document.addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.target;
  if (form.id === 'setup') {
    syncDraft();
    commit({ type: 'start', names: state.draft.names, settings: state.draft.settings });
    if (ui.error) [...root.querySelectorAll('input[name="player"]')].find((el) => /name|players/i.test(ui.error) && !el.value.trim())?.focus();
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

document.addEventListener('toggle', (e) => {
  if (e.target.matches && e.target.matches('.history details')) paintArt();
}, true);

document.addEventListener('visibilitychange', stayAwake);

['pointermove', 'pointerdown', 'keydown'].forEach((type) => window.addEventListener(type, (e) => {
  lastTouch = performance.now();
  if (!world) return;
  if (type === 'pointermove' && e.pointerType === 'mouse') world.look((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  if (type === 'pointerdown' && e.target.closest && e.target.closest('.room')) world.skip();
}, { passive: true }));

window.addEventListener('resize', () => {
  if (!world) return;
  world.resize(innerWidth, innerHeight, density);
  frameWorld();
});

matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => { if (world) world.calm = e.matches; });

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

openWorld();
render();
requestAnimationFrame(drawFrame);
document.fonts?.ready.then(frameWorld);
