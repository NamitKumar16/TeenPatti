const Rangoli = (() => {
  const POWDERS = ['#FF8A00', '#E8177D', '#12A79D', '#FFD21F', '#74C22B', '#E0321C', '#3D74F0', '#FF9EC0', '#A6EBD8', '#A94BD1'];
  const CHALK = '#FFF6E4';
  const TAU = Math.PI * 2;
  const WIDTH = { boot: 2.6, blind: 0.85, chaal: 1.15, raise: 1.6, allin: 1.9, see: 0.7, pack: 0.45, sideshow: 1.2, show: 1.3, win: 1.5 };
  const MARGIN = 0.96;

  const colorOf = (id) => POWDERS[(id - 1) % POWDERS.length];

  function layout(moves) {
    let r = 0;
    const rings = moves.filter((m) => WIDTH[m.kind]).map((move) => {
      const r0 = r;
      r += WIDTH[move.kind];
      return { move, r0, r1: r };
    });
    return { rings, total: r || 1 };
  }

  function symmetry(moves) {
    const boot = moves.find((m) => m.kind === 'boot');
    const n = boot ? boot.ids.length : 6;
    return n < 4 ? n * 4 : n < 7 ? n * 2 : n;
  }

  function mix(hex, other, t) {
    const at = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
    return `rgb(${[0, 1, 2].map((i) => Math.round(at(hex, i) * (1 - t) + at(other, i) * t)).join(',')})`;
  }

  function petal(ctx, r0, r1, half, belly = 0.55, tip = 1) {
    const mid = r0 + (r1 - r0) * belly;
    const w = Math.tan(half) * mid;
    ctx.beginPath();
    ctx.moveTo(r0, 0);
    ctx.bezierCurveTo(r0 + (mid - r0) * 0.3, w, mid, w * 1.25, r1 * tip, 0);
    ctx.bezierCurveTo(mid, -w * 1.25, r0 + (mid - r0) * 0.3, -w, r0, 0);
    ctx.closePath();
  }

  function dot(ctx, r, radius, fill) {
    ctx.beginPath();
    ctx.arc(r, 0, radius, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function around(ctx, count, offset, fn) {
    for (let i = 0; i < count; i++) {
      ctx.save();
      ctx.rotate(((i + offset) / count) * TAU);
      fn(i);
      ctx.restore();
    }
  }

  function circle(ctx, r, width, color) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  function wave(ctx, r, amp, count, phase, width, color) {
    ctx.beginPath();
    const steps = count * 24;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * TAU;
      const d = r + Math.sin(a * count + phase) * amp;
      ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  const MOTIFS = {
    boot(ctx, { r1 }, ids) {
      const n = ids.length < 5 ? ids.length * 4 : ids.length * 2;
      const half = Math.PI / n;
      ctx.lineWidth = 0.07;
      ctx.strokeStyle = CHALK;
      around(ctx, n, 0.5, (i) => {
        petal(ctx, 0.7, r1, half * 1.05, 0.6);
        ctx.fillStyle = mix(colorOf(ids[i % ids.length]), '#1A0A10', 0.28);
        ctx.fill();
        ctx.stroke();
      });
      around(ctx, n, 0, (i) => {
        petal(ctx, 0.3, r1 * 0.8, half * 1.1, 0.6);
        ctx.fillStyle = colorOf(ids[i % ids.length]);
        ctx.fill();
        ctx.stroke();
        dot(ctx, r1 * 0.55, 0.07, CHALK);
      });
      dot(ctx, 0, 0.55, CHALK);
      dot(ctx, 0, 0.42, '#FFB21A');
      around(ctx, 8, 0, () => dot(ctx, 0.24, 0.055, CHALK));
    },
    blind(ctx, { r0, r1, n }, [id]) {
      const r = (r0 + r1) / 2;
      const size = Math.min(0.32, (Math.PI * r) / n * 0.62);
      around(ctx, n, 0, () => { dot(ctx, r, size, CHALK); dot(ctx, r, size * 0.8, colorOf(id)); });
      around(ctx, n, 0.5, () => dot(ctx, r, 0.085, CHALK));
    },
    chaal(ctx, { r0, r1, n }, [id]) {
      const c = colorOf(id);
      ctx.lineWidth = 0.06;
      ctx.strokeStyle = CHALK;
      around(ctx, n, 0, () => {
        petal(ctx, r0 + 0.03, r1, Math.PI / n, 0.45);
        ctx.fillStyle = c;
        ctx.fill();
        ctx.stroke();
        petal(ctx, r0 + 0.2, r1 - 0.38, Math.PI / n * 0.45, 0.5);
        ctx.fillStyle = mix(c, CHALK, 0.6);
        ctx.fill();
      });
      around(ctx, n, 0.5, () => dot(ctx, r1 - 0.2, 0.08, CHALK));
    },
    raise(ctx, { r0, r1, n }, [id]) {
      const c = colorOf(id);
      ctx.lineWidth = 0.06;
      ctx.strokeStyle = CHALK;
      around(ctx, n, 0.5, () => {
        petal(ctx, r0 + 0.03, r1 - 0.5, Math.PI / n * 1.1, 0.4);
        ctx.fillStyle = mix(c, '#1A0A10', 0.35);
        ctx.fill();
      });
      around(ctx, n, 0, () => {
        petal(ctx, r0 + 0.03, r1 - 0.18, Math.PI / n * 0.95, 0.36);
        ctx.fillStyle = c;
        ctx.fill();
        ctx.stroke();
        petal(ctx, r0 + 0.12, r1 - 0.7, Math.PI / n * 0.5, 0.42);
        ctx.fillStyle = '#FFD75A';
        ctx.fill();
        dot(ctx, r1 - 0.06, 0.085, CHALK);
      });
    },
    allin(ctx, { r0, r1, n }, [id]) {
      const c = colorOf(id);
      circle(ctx, r0 + 0.45, 0.8, c);
      circle(ctx, r0 + 0.06, 0.07, CHALK);
      circle(ctx, r0 + 0.86, 0.07, CHALK);
      around(ctx, n * 2, 0, () => dot(ctx, r0 + 0.45, 0.13, CHALK));
      around(ctx, n * 2, 0.5, (i) => {
        ctx.beginPath();
        const w = Math.tan(Math.PI / (n * 2)) * (r0 + 0.95) * 0.9;
        ctx.moveTo(r0 + 0.92, w);
        ctx.lineTo(r1 - (i % 2 ? 0.05 : 0.35), 0);
        ctx.lineTo(r0 + 0.92, -w);
        ctx.closePath();
        ctx.fillStyle = i % 2 ? '#FFC93A' : c;
        ctx.fill();
      });
    },
    see(ctx, { r0, r1, n }, [id]) {
      const r = (r0 + r1) / 2;
      const w = Math.min(0.62, (Math.PI * r) / n * 0.88);
      around(ctx, n, 0.5, () => {
        ctx.beginPath();
        ctx.moveTo(r, w);
        ctx.quadraticCurveTo(r + 0.5, 0, r, -w);
        ctx.quadraticCurveTo(r - 0.5, 0, r, w);
        ctx.fillStyle = CHALK;
        ctx.fill();
        dot(ctx, r, 0.17, colorOf(id));
        dot(ctx, r, 0.07, '#140810');
      });
    },
    pack(ctx, { r0, r1, n }, [id]) {
      const r = (r0 + r1) / 2;
      ctx.lineCap = 'round';
      around(ctx, n * 2, 0, () => {
        ctx.beginPath();
        ctx.arc(0, 0, r, -0.28 * TAU / (n * 2), 0.28 * TAU / (n * 2));
        ctx.lineWidth = 0.1;
        ctx.strokeStyle = mix(colorOf(id), '#6F6A66', 0.55);
        ctx.stroke();
      });
    },
    sideshow(ctx, { r0, r1, n }, [from, to]) {
      const r = (r0 + r1) / 2;
      wave(ctx, r, 0.36, n, 0, 0.3, CHALK);
      wave(ctx, r, 0.36, n, 0, 0.2, colorOf(from));
      wave(ctx, r, 0.36, n, Math.PI, 0.3, CHALK);
      wave(ctx, r, 0.36, n, Math.PI, 0.2, colorOf(to));
    },
    show(ctx, { r0, r1, n }, [id]) {
      ctx.lineWidth = 0.06;
      ctx.strokeStyle = CHALK;
      around(ctx, n, 0, () => {
        const w = Math.min(0.55, (Math.PI * r0) / n * 0.8);
        ctx.beginPath();
        ctx.moveTo(r0 + 0.5, w);
        ctx.quadraticCurveTo(r0 - 0.15, 0, r0 + 0.5, -w);
        ctx.closePath();
        ctx.fillStyle = colorOf(id);
        ctx.fill();
        ctx.stroke();
        petal(ctx, r0 + 0.52, r1 - 0.08, 0.16 / (r0 + 0.8), 0.4);
        ctx.fillStyle = '#FFC02E';
        ctx.fill();
      });
    },
    win(ctx, { r0, r1, n }, ids) {
      circle(ctx, r0 + 0.12, 0.09, CHALK);
      around(ctx, n * 2, 0, (i) => {
        const w = (Math.PI * (r0 + 0.3)) / (n * 2);
        ctx.beginPath();
        ctx.arc(r0 + 0.3, 0, w, -Math.PI / 2, Math.PI / 2);
        ctx.closePath();
        ctx.fillStyle = colorOf(ids[i % ids.length]);
        ctx.fill();
        ctx.lineWidth = 0.07;
        ctx.strokeStyle = CHALK;
        ctx.stroke();
        dot(ctx, r0 + 0.3 + w * 0.4, w * 0.25, CHALK);
        dot(ctx, Math.min(r1 - 0.08, r0 + 0.3 + w + 0.2), 0.08, '#FFD75A');
      });
    },
  };

  function draw(ctx, size, moves) {
    const { rings, total } = layout(moves);
    const sym = symmetry(moves);
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.scale((size / 2) * MARGIN / total, (size / 2) * MARGIN / total);
    ctx.rotate(Math.PI / 2);
    rings.forEach(({ move, r0, r1 }) => {
      const n = sym * Math.max(1, Math.round((TAU * (r0 + 0.5)) / (sym * 1.25)));
      MOTIFS[move.kind](ctx, { r0, r1, n }, move.ids);
    });
    ctx.restore();
    return { rings, total, sym };
  }

  return { POWDERS, MARGIN, colorOf, layout, draw };
})();

if (typeof module !== 'undefined') module.exports = Rangoli;
