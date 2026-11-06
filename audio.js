const Sound = (() => {
  const KEY = 'teen-patti-sound';
  let ctx = null;
  let master = null;
  const buffers = {};
  let on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch {}

  function decode(name) {
    const raw = atob(SFX_DATA[name]);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return ctx.decodeAudioData(bytes.buffer).then((buffer) => { buffers[name] = buffer; });
  }

  function wake() {
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      if (!ctx) {
        ctx = new Ctor();
        master = ctx.createGain();
        master.gain.value = 0.9;
        master.connect(ctx.destination);
        Object.keys(SFX_DATA).forEach((name) => decode(name).catch(() => {}));
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch {}
  }

  function sample(prefix, delay = 0, gain = 1) {
    if (!on || !ctx) return;
    try {
      const names = Object.keys(buffers).filter((n) => n.startsWith(prefix));
      if (!names.length) return;
      const source = ctx.createBufferSource();
      source.buffer = buffers[names[Math.floor(Math.random() * names.length)]];
      const level = ctx.createGain();
      level.gain.value = gain;
      source.connect(level).connect(master);
      source.onended = () => { source.disconnect(); level.disconnect(); };
      source.start(ctx.currentTime + delay);
    } catch {}
  }

  function tone(freq, delay, length, gain, type = 'triangle') {
    if (!on || !ctx) return;
    try {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const level = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      level.gain.setValueAtTime(0.0001, start);
      level.gain.exponentialRampToValueAtTime(gain, start + 0.01);
      level.gain.exponentialRampToValueAtTime(0.0001, start + length);
      osc.connect(level).connect(master);
      osc.onended = () => { osc.disconnect(); level.disconnect(); };
      osc.start(start);
      osc.stop(start + length + 0.02);
    } catch {}
  }

  function drum(delay, gain, length = 0.09) {
    if (!on || !ctx) return;
    try {
      const size = Math.floor(ctx.sampleRate * length);
      const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < size; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (size * 0.28));
      const source = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const level = ctx.createGain();
      source.buffer = buffer;
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      level.gain.value = gain;
      source.connect(filter).connect(level).connect(master);
      source.onended = () => { source.disconnect(); filter.disconnect(); level.disconnect(); };
      source.start(ctx.currentTime + delay);
    } catch {}
  }

  return {
    wake,
    isOn: () => on,
    toggle() {
      on = !on;
      try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {}
      if (on) { wake(); sample('chip-lay'); }
      return on;
    },
    deal(seats) {
      sample('card-shuffle', 0, 0.7);
      sample('chips-handle', 0.1, 0.8);
      for (let i = 0; i < Math.min(seats, 10); i++) sample('card-slide', 0.45 + i * 0.12, 0.8);
    },
    bet() { sample('chip-lay'); sample('chips-stack', 0.08, 0.7); },
    raise() { sample('chips-handle'); sample('chips-stack', 0.18); },
    allIn() {
      sample('chips-collide');
      sample('chips-handle', 0.12);
      tone(70, 0.02, 0.7, 0.5, 'sine');
      tone(105, 0.02, 0.6, 0.25, 'sine');
    },
    show() {
      sample('card-fan', 0, 0.8);
      for (let i = 0; i < 14; i++) drum(0.1 + i * 0.055, 0.12 + i * 0.03);
      drum(0.95, 0.9, 0.28);
      tone(196, 0.95, 0.5, 0.25, 'sawtooth');
      sample('card-place', 0.95);
    },
    sideshow() { sample('chip-lay'); sample('card-slide', 0.14); },
    see() { sample('card-fan', 0, 0.9); },
    pack() { sample('card-shove'); },
    stack() { sample('chips-stack'); sample('chips-handle', 0.1, 0.6); },
    tick() { sample('card-place', 0, 0.6); },
    nope() { tone(150, 0, 0.14, 0.18, 'sine'); },
    win() {
      sample('chips-collide');
      sample('chips-handle', 0.16);
      sample('chips-stack', 0.42);
      [659, 784, 988, 1319, 988, 1319, 1568].forEach((f, i) => {
        tone(f, 0.25 + i * 0.1, 0.32, 0.13);
        tone(f * 2, 0.25 + i * 0.1, 0.16, 0.04, 'sine');
      });
    },
  };
})();
