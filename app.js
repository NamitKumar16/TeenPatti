const KEY = 'teen-patti-table';
const root = document.getElementById('root');
const online = typeof Online !== 'undefined';
const ui = { sheet: null, error: '', selected: [], returnTo: null, sound: Sound.isOn() };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function load() {
  if (online) return Online.blank();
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
  if (online) return;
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
let resized = false;
let napping = 0;
let lastRate = 0;

function weakGraphics() {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return navigator.deviceMemory <= 4 || (navigator.hardwareConcurrency <= 4 && !/Apple/.test(name))
    || /Intel(?!.*Arc)|Mali|PowerVR|Adreno.* [3-6]\d\d|SwiftShader|llvmpipe|Basic Render|Radeon\(TM\) Graphics/.test(name);
}

function openWorld() {
  const light = weakGraphics();
  try {
    world = World.create(canvas, { calm: calm(), breakdown: View.breakdown, small: !wide.matches, light });
  } catch {
    canvas.hidden = true;
    return;
  }
  density = Math.min(devicePixelRatio || 1, light ? 1 : 1.5);
  document.body.classList.add('has-scene');
  world.onBoom = Sound.boom;
  world.beatClock = Sound.beat;
  world.resize(innerWidth, innerHeight, density);
  canvas.addEventListener('webglcontextlost', closeWorld);
  const script = document.createElement('script');
  script.src = 'vendor/rapier.js';
  script.onload = () => world && world.loadPhysics(RapierModule).catch(() => {});
  if (!light) (window.requestIdleCallback || setTimeout)(() => document.head.append(script));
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

function watchSpeed(gap, want) {
  slow.sum += gap - want;
  slow.count++;
  if (slow.count < 24) return;
  const late = slow.sum / slow.count;
  slow = { sum: 0, count: 0 };
  if (late > 45 && density <= 0.65) closeWorld();
  else if (late > 8 && density > 0.65) {
    density = Math.max(0.65, density * Math.max(0.6, Math.sqrt(want / (want + late))));
    world.resize(innerWidth, innerHeight, density);
  }
}

function wake() {
  if (!napping) return;
  clearTimeout(napping);
  napping = 0;
  requestAnimationFrame(drawFrame);
}

function drawFrame(now) {
  if (!world) return;
  const gap = now - lastFrame;
  let rate = world.rate();
  if (rate < 60 && (now - lastTouch > 25000 || root.querySelector('dialog'))) rate = 15;
  if (rate >= 30) requestAnimationFrame(drawFrame);
  else napping = setTimeout(() => { napping = 0; requestAnimationFrame(drawFrame); }, 1000 / rate - 12);
  if (gap < 1000 / rate - 6) return;
  lastFrame = now;
  if (rate >= 30 && rate === lastRate && gap < 500) watchSpeed(gap, 1000 / rate);
  lastRate = rate;
  if (!world) return;
  try {
    if (resized) {
      resized = false;
      world.resize(innerWidth, innerHeight, density);
      frameWorld();
    }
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
        { duration: 340, delay: i * 45, easing: EASE, fill: 'backwards' },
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
      { duration: 300, delay: i * 50, easing: EASE, fill: 'backwards' },
    );
  });
}

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

function slideIn(dialog) {
  if (calm()) return;
  dialog.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], { duration: 320, easing: EASE });
  dialog.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out', pseudoElement: '::backdrop' });
}

function riseIn(dialog) {
  if (calm()) return;
  dialog.animate([{ opacity: 0, transform: 'translateY(16px) scale(0.98)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: EASE });
}

function slideOut(dialog, from, scroll) {
  const scrim = document.createElement('div');
  scrim.className = 'leaving';
  scrim.inert = true;
  dialog.removeAttribute('id');
  scrim.append(dialog);
  document.body.append(scrim);
  dialog.querySelector('.sheet-body').scrollTop = scroll;
  dialog.animate([{ transform: from }, { transform: 'translateX(100%)' }], { duration: 220, easing: EASE, fill: 'forwards' });
  scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out', fill: 'forwards' }).onfinish = () => scrim.remove();
}

const amountOf = (el) => Number(el.textContent.replace(/\D/g, ''));
function readAmounts() {
  return new Map([...root.querySelectorAll('.pot-amount, .seat-chips')].map((el) => [el.closest('[data-seat]')?.dataset.seat || 'pot', { el, amount: amountOf(el) }]));
}

function rollAmount(el, from, to) {
  const start = performance.now();
  const step = (now) => {
    if (!el.isConnected) return;
    const t = Math.min(1, Math.max(0, (now - start) / 350));
    el.textContent = Engine.inr(Math.round(from + (to - from) * (1 - (1 - t) ** 3)));
    if (t < 1) requestAnimationFrame(step);
  };
  step(start);
}

function showChange(shown) {
  readAmounts().forEach(({ el, amount }, key) => {
    const old = shown.get(key);
    if (old && old.amount !== amount) rollAmount(el, old.amount, amount);
  });
  root.querySelector('.panel-lead')?.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 150, easing: 'ease-out' });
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
    if (state.round && (!prev.round || prev.online?.khush)) Sound.deal(state.round.seats.length);
    if (!state.round) winCue();
    return;
  }
  if (prev.round && !state.round) { winCue(); return; }
  if (action.type === 'little') { Sound.deal(state.round.seats.length); return; }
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
  const cues = { fold: 'pack', see: 'see', sideshow: 'sideshow', sideshowReply: 'see', sideshowResult: 'pack', rebuy: 'stack', borrow: 'stack', repay: 'stack', award: 'tick', ante: 'bet', drop: 'pack', life: 'pack', keep: 'see', swap: 'sideshow' };
  if (cues[action.type]) Sound[cues[action.type]]();
}

function focusSelector(el) {
  if (!el || !el.dataset || (online && el.matches('input'))) return null;
  if (el.dataset.do) return `[data-do="${el.dataset.do}"]${el.dataset.arg !== undefined ? `[data-arg="${el.dataset.arg}"]` : ''}`;
  const form = el.closest('form[data-form]');
  if (form) return `form[data-form="${form.dataset.form}"]${form.dataset.id ? `[data-id="${form.dataset.id}"]` : ''} button[type="submit"]`;
  return null;
}

function closeSheet() {
  const dialog = root.querySelector('#sheet[open]');
  const from = dialog && getComputedStyle(dialog).transform;
  const scroll = dialog && dialog.querySelector('.sheet-body').scrollTop;
  ui.returnTo = `[data-do="sheet"][data-arg="${ui.sheet}"]`;
  ui.sheet = null;
  ui.rules = null;
  ui.error = '';
  render();
  if (dialog && !calm()) slideOut(dialog, from, scroll);
}

function render(prev, action) {
  const focusKey = ui.returnTo || focusSelector(document.activeElement);
  ui.returnTo = null;
  const sheetBody = root.querySelector('.sheet-body');
  const scroll = sheetBody ? sheetBody.scrollTop : 0;
  const dialogKey = (el) => el && (el.dataset.key || el.id);
  const wasOpen = dialogKey(root.querySelector('dialog'));

  const shown = prev && prev.phase !== 'setup' && state.phase !== 'setup' && !calm() ? readAmounts() : null;

  const typed = online ? Online.keepTyped() : null;
  root.innerHTML = View.render(state, ui);

  const dialog = root.querySelector('dialog');
  if (dialog) {
    dialog.showModal();
    const same = wasOpen === dialogKey(dialog);
    if (same) dialog.querySelector('.sheet-body').scrollTop = scroll;
    else if (dialog.id === 'must') riseIn(dialog);
    else slideIn(dialog);
  }
  if (typed) typed();
  if (shown) showChange(shown);
  const refocus = focusKey && root.querySelector(focusKey);
  if (refocus && !refocus.disabled) refocus.focus();
  else if (!dialog && !document.activeElement?.closest('form') && (prev || ui.error)) (root.querySelector('.panel') || root.querySelector('#setup button[type="submit"]'))?.focus();
  if (world) {
    try {
      world.sync(state, prev, action);
      wake();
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

const calls = [];
let calling = null;

const plaqueOf = (id) => root.querySelector(`[data-seat="${id}"] .plaque`)?.getBoundingClientRect();

const dealNo = (s) => s.online?.khush?.n ?? s.online?.match?.n;

function markSeats(prev, moments) {
  const same = state.round && prev.round && prev.round.n === state.round.n && dealNo(prev) === dealNo(state);
  ui.said = same ? Object.fromEntries(Object.entries(ui.said || {}).map(([id, x]) => [id, { ...x, fresh: false }])) : {};
  if (!state.round) View.awardsOf(state).forEach((x) => { ui.said[x.id] = { mood: x.mood, tag: x.tag, fresh: !!prev.round }; });
  moments.filter((m) => m.tag).forEach((m) => { ui.said[m.id] = { mood: m.mood, tag: m.tag, fresh: true }; });
}

function announceMoves(moments) {
  if (!state.round) { calls.length = 0; if (calling) hangUp(calling, true); return; }
  const big = moments.filter((m) => m.big);
  if (big.length && root.querySelector('.must.is-result')) {
    calls.length = 0;
    if (calling) hangUp(calling, true);
  }
  calls.push(...big);
  calls.splice(0, calls.length - Math.max(3, big.length));
  if (!calling) nextCall();
}

function nextCall() {
  const m = calls.shift();
  if (!m) return;
  const who = (id) => state.players.find((p) => p.id === id);
  const face = (id, kind) => {
    const el = document.createElement('span');
    el.className = 'call-face';
    el.style.setProperty('--powder', id ? Rangoli.colorOf(id) : 'var(--gold-hi)');
    el.innerHTML = View.mood(kind);
    return el;
  };
  const line = (cls, text) => {
    const el = document.createElement('p');
    el.className = cls;
    el.textContent = text;
    return el;
  };
  const el = document.createElement('div');
  const card = document.createElement('div');
  const faces = document.createElement('div');
  el.className = `call call-${m.mood}`;
  el.popover = 'manual';
  el.setAttribute('aria-hidden', 'true');
  card.className = 'call-card';
  faces.className = 'call-faces';
  faces.append(face(m.id, m.mood));
  if (m.to) faces.append(face(m.to, m.toMood));
  const name = m.id && who(m.id) ? (m.id === state.online?.me ? 'You' : who(m.id).name) : '';
  card.append(faces, line('call-word', m.word), line('call-sub', m.whole ? m.sub : name === 'You' ? youSay(m.sub) : `${name} ${m.sub}`));
  if (m.quip) card.append(line('call-quip', m.quip));
  el.append(card);
  const room = root.querySelector(wide.matches ? '.room' : '.rail').getBoundingClientRect();
  el.style.setProperty('--at', `${Math.max(150, room.top + room.height / 2)}px`);
  document.body.append(el);
  el.showPopover?.();
  document.body.classList.add('is-calling');
  calling = el;
  el.from = m.id && plaqueOf(m.id);
  Sound.mood(m.mood);
  if (!calm()) {
    card.animate([{ opacity: 0, transform: toSeat(card, el.from) }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)', fill: 'backwards' });
    if (m.cards) setTimeout(() => flyCards(m.id, m.to), 500);
  }
  setTimeout(() => hangUp(el), calls.length > 1 ? 1200 : 2100);
}

const youSay = (text) => `You ${text.replace(/^(\w+)/, (verb) => ({ is: 'are', loses: 'lose', keeps: 'keep', wants: 'want', swaps: 'swap', refuses: 'refuse', puts: 'put', makes: 'make', gets: 'get', asks: 'ask', wins: 'win' }[verb] || verb))}`;

function toSeat(card, seat) {
  if (!seat) return 'scale(0.8)';
  const at = card.getBoundingClientRect();
  return `translate(${seat.left + seat.width / 2 - at.left - at.width / 2}px, ${seat.top + seat.height / 2 - at.top - at.height / 2}px) scale(0.2)`;
}

function hangUp(el, now) {
  if (calling !== el || (el.leaving && !now)) return;
  el.leaving = true;
  const done = () => {
    if (calling !== el) return;
    el.remove();
    calling = null;
    if (!calls.length) document.body.classList.remove('is-calling');
    nextCall();
  };
  if (now || calm()) { done(); return; }
  const card = el.firstElementChild;
  card.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: toSeat(card, el.from) }], { duration: 240, easing: EASE, fill: 'forwards' }).onfinish = done;
}

function flyCards(a, b) {
  const [from, to] = [a, b].map(plaqueOf);
  if (!from || !to) return;
  const mid = (box) => ({ x: box.left + box.width / 2 - 24, y: box.top + box.height / 2 - 34 });
  [[mid(from), mid(to), -1], [mid(to), mid(from), 1]].forEach(([p, q, side]) => {
    const card = document.createElement('i');
    card.className = 'fly-card';
    card.popover = 'manual';
    document.body.append(card);
    card.showPopover?.();
    const lift = { x: (p.x + q.x) / 2 + side * 50, y: (p.y + q.y) / 2 + side * 50 };
    card.animate([
      { transform: `translate(${p.x}px, ${p.y}px)` },
      { transform: `translate(${lift.x}px, ${lift.y}px) rotate(${side * 180}deg) scale(1.35)` },
      { transform: `translate(${q.x}px, ${q.y}px) rotate(${side * 360}deg)` },
    ], { duration: 900, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'both' }).onfinish = () => card.remove();
  });
}

function landed(prev, action) {
  const moments = View.moments(prev, state, action);
  markSeats(prev, moments);
  render(prev, action);
  announceMoves(moments);
  playCue(action, prev);
  navigator.vibrate?.(prev.round && !state.round ? [30, 60, 30, 60, 90] : 12);
  Sound.tension(state.round ? Math.log10(1 + Engine.potTotal(state) / state.settings.boot) / 3 : 0);
}

function commit(action) {
  if (online) { Online.act(action); return; }
  const prev = state;
  try {
    state = Engine.dispatch(state, action);
    ui.error = '';
    ui.selected = [];
    save();
    landed(prev, action);
  } catch (e) {
    ui.error = e.message;
    render();
    Sound.nope();
  }
}

const RULE_FIELDS = { Boot: 'boot', 'Chips per player': 'stack', 'Stake cap': 'stakeCap', 'Blind turns': 'maxBlinds', 'Pot limit': 'potLimit' };
function pointAtError(form) {
  const rule = Object.keys(RULE_FIELDS).find((label) => ui.error.startsWith(label));
  const field = form && (rule ? form.elements[RULE_FIELDS[rule]] : (/name|players/i.test(ui.error) && [...form.querySelectorAll('input[name="player"]')].find((el) => !el.value.trim())));
  if (!field) return;
  const more = field.closest('details');
  if (more) more.open = true;
  field.setAttribute('aria-invalid', 'true');
  field.setAttribute('aria-describedby', 'error');
  field.focus();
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
    life: data.get('life'),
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
  sheet(arg) { ui.sheet = arg; ui.look = []; ui.error = ''; render(); },
  look(id) { ui.look = ui.look.includes(id) ? ui.look.filter((x) => x !== id) : [...ui.look, id]; render(); },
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
    ui.rules = readRules(form);
    commit({ type: 'settings', settings: ui.rules });
    if (ui.error) pointAtError(root.querySelector('form[data-form="settings"]'));
    else closeSheet();
  },
};

let pressed = null;
document.addEventListener('pointerdown', (e) => { pressed = e.target; }, true);

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing || e.target.name !== 'player') return;
  const inputs = [...root.querySelectorAll('input[name="player"]')];
  const next = inputs[inputs.indexOf(e.target) + 1];
  if (!next) return;
  e.preventDefault();
  next.focus();
});

document.addEventListener('click', (e) => {
  Sound.wake();
  stayAwake();
  if (e.target.id === 'sheet' && pressed === e.target) { closeSheet(); return; }
  const target = e.target.closest('[data-do]');
  if (target && !target.disabled) handlers[target.dataset.do](target.dataset.arg);
});

document.addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.target;
  if (form.id === 'setup') {
    syncDraft();
    commit({ type: 'start', names: state.draft.names, settings: state.draft.settings });
    if (ui.error) pointAtError(root.querySelector('#setup'));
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

window.addEventListener('resize', () => { resized = true; });

matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => { if (world) world.calm = e.matches; });

document.addEventListener('cancel', (e) => { if (e.target.id === 'must') e.preventDefault(); }, true);

document.addEventListener('close', (e) => {
  if (e.target.id === 'sheet' && e.target.isConnected) closeSheet();
}, true);

window.addEventListener('storage', (e) => {
  if (online || e.key !== KEY || !e.newValue) return;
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
if (online) Online.open();
document.fonts?.ready.then(frameWorld);
