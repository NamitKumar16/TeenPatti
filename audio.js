const Sound = (() => {
  const KEY = 'teen-patti-sound';
  let ctx = null;
  let master = null;
  const buffers = {};
  let score = null;
  let on = true;
  let mix = null;
  let party = null;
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
      if (on && !score) score = startScore();
      if (!mix) mix = mixParty();
    } catch {}
  }

  function pluck(out, at, freq, rate, gain) {
    const n = Math.round(rate / freq);
    const line = new Float32Array(n);
    let smooth = 0;
    for (let i = 0; i < n; i++) {
      smooth += (Math.random() * 2 - 1 - smooth) * 0.5;
      line[i] = smooth;
    }
    const length = Math.min(out.length, Math.floor(rate * 7));
    const decay = 0.5 ** (1 / (freq * 1.6));
    for (let i = 0, k = 0; i < length; i++) {
      const next = (k + 1) % n;
      const v = line[k];
      line[k] = (v * 0.62 + line[next] * 0.38) * decay;
      out[(at + i) % out.length] += Math.tanh(v * 2.2) * gain * Math.min(1, i / 400) * Math.min(1, (length - i) / 4000);
      k = next;
    }
  }

  function startScore() {
    const rate = 22050;
    const beat = 1.2;
    const buffer = ctx.createBuffer(2, Math.floor(rate * beat * 8), rate);
    const jobs = [103.83, 138.59, 138.89, 69.3, 103.83, 138.59, 138.3, 69.3].flatMap((freq, i) => [0, 1].map((side) => () => pluck(buffer.getChannelData(side), Math.floor(i * beat * rate) + side * 80, freq * (1 + side * 0.0006), rate, 0.24)));
    const mine = {};
    const work = () => {
      if (score !== mine) return;
      const job = jobs.shift();
      if (job) { job(); setTimeout(work, 12); } else playScore(mine, buffer);
    };
    setTimeout(work, 300);
    return mine;
  }

  function playScore(mine, buffer) {
    mine.drone = ctx.createBufferSource();
    mine.tone = ctx.createBiquadFilter();
    mine.level = ctx.createGain();
    mine.drone.buffer = buffer;
    mine.drone.loop = true;
    mine.tone.type = 'lowpass';
    mine.tone.frequency.value = 700;
    mine.level.gain.setValueAtTime(0.0001, ctx.currentTime);
    mine.level.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 4);
    mine.drone.connect(mine.tone).connect(mine.level).connect(master);
    mine.drone.start();
  }

  function stopScore() {
    const { drone, level } = score || {};
    score = null;
    if (!drone) return;
    level.gain.cancelScheduledValues(ctx.currentTime);
    level.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    drone.stop(ctx.currentTime + 1.2);
    drone.onended = () => { drone.disconnect(); level.disconnect(); };
  }

  function mixParty() {
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Offline) return {};
    const made = {};
    setTimeout(() => {
      try {
        const o = new Offline(2, PARTY.rate * PARTY.length, PARTY.rate);
        writeParty(o);
        o.oncomplete = (e) => { made.buffer = e.renderedBuffer; };
        o.startRendering()?.catch?.(() => {});
      } catch {}
    }, 2600);
    return made;
  }

  // The beat must stay at 120 a minute: world.js and the party styles count two beats a second.
  const PARTY = { rate: 32000, length: 20, lead: 2 };
  function writeParty(o) {
    const bus = o.createDynamicsCompressor();
    bus.threshold.value = -20;
    bus.ratio.value = 5;
    const out = o.createGain();
    out.gain.value = 1.15;
    bus.connect(out).connect(o.destination);
    const noise = o.createBuffer(1, o.sampleRate * 2, o.sampleRate);
    const grit = noise.getChannelData(0);
    for (let i = 0; i < grit.length; i++) grit[i] = Math.random() * 2 - 1;

    const env = (at, peak, length, attack = 0.003) => {
      const g = o.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(peak, at + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, at + length);
      return g;
    };
    const filter = (type, freq, q = 0.7) => {
      const f = o.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      return f;
    };
    const place = (node, pan) => {
      const p = o.createStereoPanner();
      p.pan.value = pan;
      node.connect(p).connect(bus);
    };
    const hiss = (at, peak, length, type, freq, pan = 0, q = 0.7) => {
      const n = o.createBufferSource();
      const g = env(at, peak, length);
      n.buffer = noise;
      n.connect(filter(type, freq, q)).connect(g);
      place(g, pan);
      n.start(at, Math.random());
      n.stop(at + length);
    };
    const thump = (at, from, to, peak, length, fall = 0.07, pan = 0) => {
      const s = o.createOscillator();
      const g = env(at, peak, length);
      s.frequency.setValueAtTime(from, at);
      s.frequency.exponentialRampToValueAtTime(to, at + fall);
      s.connect(g);
      place(g, pan);
      s.start(at);
      s.stop(at + length);
    };
    const saw = (at, freq, peak, length, cutoff, pan = 0, detune = 0) => {
      const s = o.createOscillator();
      const g = env(at, peak, length, 0.006);
      const f = filter('lowpass', cutoff, 3);
      f.frequency.setValueAtTime(cutoff, at);
      f.frequency.exponentialRampToValueAtTime(cutoff * 0.3, at + length);
      s.type = 'sawtooth';
      s.frequency.value = freq;
      s.detune.value = detune;
      s.connect(f).connect(g);
      place(g, pan);
      s.start(at);
      s.stop(at + length);
    };
    const strings = {};
    const sitar = (at, freq, peak, pan) => {
      if (!strings[freq]) {
        strings[freq] = o.createBuffer(1, Math.floor(o.sampleRate * 0.9), o.sampleRate);
        pluck(strings[freq].getChannelData(0), 0, freq, o.sampleRate, 0.8);
      }
      const s = o.createBufferSource();
      const g = o.createGain();
      s.buffer = strings[freq];
      s.playbackRate.setValueAtTime(0.965, at);
      s.playbackRate.linearRampToValueAtTime(1, at + 0.05);
      g.gain.value = peak;
      s.connect(filter('highpass', 260)).connect(g);
      place(g, pan);
      s.start(at);
    };

    const rise = o.createBufferSource();
    const sweep = filter('bandpass', 300, 1.6);
    const swell = o.createGain();
    rise.buffer = noise;
    sweep.frequency.exponentialRampToValueAtTime(7000, PARTY.lead);
    swell.gain.setValueAtTime(0.001, 0);
    swell.gain.exponentialRampToValueAtTime(0.55, PARTY.lead - 0.06);
    swell.gain.linearRampToValueAtTime(0, PARTY.lead - 0.02);
    rise.connect(sweep).connect(swell).connect(bus);
    rise.start(0);
    rise.stop(PARTY.lead);
    for (let t = 0.4, gap = 0.25; t < PARTY.lead - 0.12; t += gap, gap = Math.max(0.055, gap * 0.87)) thump(t, 210, 130, 0.12 + t * 0.22, 0.12, 0.05, Math.sin(t * 9) * 0.5);

    const note = (n) => 138.59 * 2 ** (n / 12);
    const roots = [0, 0, -4, -2];
    const chords = [[12, 15, 19], [12, 15, 19], [8, 12, 15], [10, 14, 17]];
    const tune = [
      [12, null, 15, 17, null, 19, null, 17, 15, null, 17, 15, 12, null, 10, null],
      [12, null, 15, 17, null, 19, 22, null, 24, null, 22, 19, 17, null, 19, null],
      [20, null, 19, 17, null, 15, null, 17, 19, null, 17, 15, 12, null, 15, null],
      [17, null, 17, 19, null, 22, null, 19, 17, 15, 14, null, 10, null, 14, null],
    ];
    hiss(PARTY.lead, 0.32, 2.4, 'highpass', 5200);
    thump(PARTY.lead, 120, 34, 0.45, 1.1, 0.4);
    for (let bar = 0; bar < 9; bar++) {
      const start = PARTY.lead + bar * 2;
      const part = bar % 4;
      for (let beat = 0; beat < 4; beat++) {
        const at = start + beat * 0.5;
        thump(at, 165, 46, 0.95, 0.32);
        hiss(at + 0.25, 0.26, 0.16, 'highpass', 7600, 0.15);
        if (beat % 2) { hiss(at, 0.5, 0.2, 'bandpass', 1700, 0, 0.9); hiss(at + 0.012, 0.3, 0.12, 'bandpass', 2400, -0.2, 1.1); }
        [0, 0.125, 0.25, 0.375].forEach((off, k) => {
          saw(at + off, note(roots[part] - 12 + (k % 2 ? 12 : 0)), k % 2 ? 0.2 : 0.27, 0.12, 900);
          hiss(at + off, k === 2 ? 0.02 : 0.05, 0.04, 'highpass', 9500, -0.35);
        });
        chords[part].forEach((n, k) => [-9, 9].forEach((cents) => saw(at + 0.25, note(n), 0.05, 0.2, 3200, (k - 1) * 0.5, cents)));
      }
      [0, 3, 6, 8, 11, 14].forEach((step) => thump(start + step * 0.125, 128, 78, 0.42, 0.2, 0.06, -0.3));
      [2, 3, 5, 6, 10, 11, 13, 15].forEach((step) => { thump(start + step * 0.125, 460, 390, 0.15, 0.07, 0.03, 0.4); hiss(start + step * 0.125, 0.09, 0.03, 'bandpass', 3000, 0.4); });
      tune[part].forEach((n, step) => { if (n !== null) sitar(start + step * 0.125, note(n + 12), 0.5, step % 2 ? 0.25 : -0.1); });
    }
  }

  function endParty(fade = 0.35) {
    if (!party) return;
    const { source, level } = party;
    party = null;
    level.gain.cancelScheduledValues(ctx.currentTime);
    level.gain.setTargetAtTime(0, ctx.currentTime, fade);
    source.stop(ctx.currentTime + fade * 5);
    if (score && score.level) score.level.gain.setTargetAtTime(0.16, ctx.currentTime + fade, 1);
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
      if (on) { wake(); sample('chip-lay'); } else { endParty(0.05); stopScore(); }
      return on;
    },
    tension(amount) {
      if (score && score.tone) score.tone.frequency.setTargetAtTime(700 + 2600 * Math.min(1, amount), ctx.currentTime, 1.2);
    },
    party() {
      if (!on || !ctx || !mix?.buffer) return;
      try {
        endParty(0.05);
        const source = ctx.createBufferSource();
        const level = ctx.createGain();
        source.buffer = mix.buffer;
        level.gain.value = 0.62;
        source.connect(level).connect(master);
        source.onended = () => { source.disconnect(); level.disconnect(); };
        source.start();
        party = { source, level, at: ctx.currentTime };
        if (score && score.level) score.level.gain.setTargetAtTime(0.02, ctx.currentTime, 0.3);
      } catch {}
    },
    endParty,
    beat: () => (party && ctx.state === 'running' ? (ctx.currentTime - party.at - PARTY.lead) * 2 : null),
    boom(pan, distance) {
      if (!on || !ctx) return;
      try {
        const start = ctx.currentTime + distance * 0.35;
        const size = Math.floor(ctx.sampleRate * 1.6);
        const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < size; i++) {
          const t = i / ctx.sampleRate;
          const crackle = t > 0.35 && Math.random() < 0.004 ? 0.5 * Math.exp(-(t - 0.35) * 3) : 0;
          data[i] = (Math.random() * 2 - 1) * (Math.exp(-t * 6) + crackle);
        }
        const source = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        const level = ctx.createGain();
        const side = ctx.createStereoPanner();
        source.buffer = buffer;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1400, start);
        filter.frequency.exponentialRampToValueAtTime(220, start + 0.5);
        level.gain.value = (party ? 0.22 : 0.5) / (1 + distance);
        side.pan.value = pan * 0.8;
        source.connect(filter).connect(level).connect(side).connect(master);
        source.onended = () => side.disconnect();
        source.start(start);
      } catch {}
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
    mood(kind) {
      const tunes = {
        khush: [[523, 0, 0.14], [659, 0.1, 0.14], [784, 0.2, 0.14], [1047, 0.3, 0.4]],
        na: [[196, 0, 0.16], [185, 0.18, 0.16], [139, 0.36, 0.5]],
        cry: [[392, 0, 0.24], [370, 0.24, 0.24], [349, 0.48, 0.24], [311, 0.72, 0.7]],
        king: [[392, 0, 0.12], [392, 0.13, 0.12], [523, 0.26, 0.16], [784, 0.42, 0.5]],
        rich: [[988, 0, 0.08], [1319, 0.08, 0.3]],
        sweat: [[220, 0, 0.2], [233, 0.2, 0.2], [247, 0.4, 0.2], [262, 0.6, 0.5]],
        shifty: [[330, 0, 0.12], [311, 0.22, 0.12], [330, 0.44, 0.4]],
        cool: [[659, 0, 0.1], [494, 0.12, 0.3]],
        hurt: [[440, 0, 0.1], [220, 0.1, 0.12], [110, 0.22, 0.5]],
        shock: [[440, 0, 0.1], [880, 0.1, 0.4]],
        green: [[523, 0, 0.1], [784, 0.12, 0.1], [1047, 0.24, 0.35]],
        red: [[165, 0, 0.18], [165, 0.24, 0.18], [131, 0.48, 0.45]],
      };
      tunes[kind].forEach(([freq, at, length]) => tone(freq, at, length, 0.16, ['cry', 'na', 'sweat', 'red'].includes(kind) ? 'sawtooth' : 'triangle'));
    },
    heart() { tone(62, 0, 0.16, 0.7, 'sine'); tone(52, 0.2, 0.2, 0.55, 'sine'); },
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
