const World = (() => {
  const SEATS = 10;
  const WATER = -0.62;
  const CHIP = { r: 0.27, h: 0.085 };
  const MAX_CHIPS = 150;
  const BANK = 40;
  const FLOATERS = 230;
  const LANTERNS = 84;
  const BURSTS = 18;
  const DROP = 2;
  const BALL = { r: 1.55, y: 6.8, z: -0.6 };
  const SPARKS = 620;
  const SKY_TINTS = ['#FF8A2B', '#FF3D93', '#3FE0C8', '#FFD84A', '#9BE84A', '#FF5A3C', '#6FA0FF'];

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - (1 - t) ** 4;
  const easeInOut = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);

  function seeded(seed) {
    let a = seed;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function canvasOf(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function suit(ctx, kind, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = kind === 'heart' || kind === 'diamond' ? '#C3122F' : '#10131A';
    ctx.beginPath();
    if (kind === 'diamond') {
      ctx.moveTo(0, -1); ctx.quadraticCurveTo(0.25, -0.35, 0.74, 0); ctx.quadraticCurveTo(0.25, 0.35, 0, 1);
      ctx.quadraticCurveTo(-0.25, 0.35, -0.74, 0); ctx.quadraticCurveTo(-0.25, -0.35, 0, -1);
    } else {
      if (kind === 'spade') ctx.scale(1, -1);
      ctx.moveTo(0, kind === 'spade' ? 1 : 0.95);
      ctx.bezierCurveTo(-0.4, 0.45, -1, 0.1, -0.95, -0.38);
      ctx.bezierCurveTo(-0.9, -0.95, -0.15, -0.95, 0, -0.3);
      ctx.bezierCurveTo(0.15, -0.95, 0.9, -0.95, 0.95, -0.38);
      ctx.bezierCurveTo(1, 0.1, 0.4, 0.45, 0, kind === 'spade' ? 1 : 0.95);
      if (kind === 'spade') { ctx.moveTo(0, -0.2); ctx.quadraticCurveTo(-0.05, -0.8, -0.38, -1.02); ctx.lineTo(0.38, -1.02); ctx.quadraticCurveTo(0.05, -0.8, 0, -0.2); }
    }
    ctx.fill();
    ctx.restore();
  }

  function cardSheet(kind) {
    const W = 384;
    const H = 544;
    const c = canvasOf(W * 2, H);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#F6EBD6';
    ctx.fillRect(0, 0, W * 2, H);
    ctx.fillStyle = '#7C0E3C';
    roundRect(ctx, 20, 20, W - 40, H - 40, 18);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 196, 92, 0.38)';
    ctx.lineWidth = 2;
    for (let i = -H; i < W + H; i += 26) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + H, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + H, 0); ctx.lineTo(i, H); ctx.stroke();
    }
    ctx.fillStyle = '#7C0E3C';
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 152, 0, 7); ctx.fill();
    ctx.restore();
    const art = canvasOf(300, 300);
    Rangoli.draw(art.getContext('2d'), 300, [{ kind: 'boot', ids: [1, 4, 1, 4, 1] }, { kind: 'blind', ids: [4] }, { kind: 'chaal', ids: [1] }]);
    ctx.drawImage(art, W / 2 - 150, H / 2 - 150);
    ctx.strokeStyle = '#FFC45C';
    ctx.lineWidth = 4;
    roundRect(ctx, 30, 30, W - 60, H - 60, 12);
    ctx.stroke();
    if (kind) {
      suit(ctx, kind, W * 1.5, H / 2, 92);
      const corner = (flip) => {
        ctx.save();
        ctx.translate(W * 1.5, H / 2);
        if (flip) ctx.rotate(Math.PI);
        ctx.fillStyle = kind === 'heart' || kind === 'diamond' ? '#C3122F' : '#10131A';
        ctx.font = '700 74px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('A', -W / 2 + 54, -H / 2 + 84);
        suit(ctx, kind, -W / 2 + 54, -H / 2 + 122, 23);
        ctx.restore();
      };
      corner(false);
      corner(true);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  function cardGeometry() {
    const w = 0.35;
    const h = 0.5;
    const r = 0.045;
    const shape = new THREE.Shape();
    shape.moveTo(-w + r, -h);
    shape.lineTo(w - r, -h); shape.quadraticCurveTo(w, -h, w, -h + r);
    shape.lineTo(w, h - r); shape.quadraticCurveTo(w, h, w - r, h);
    shape.lineTo(-w + r, h); shape.quadraticCurveTo(-w, h, -w, h - r);
    shape.lineTo(-w, -h + r); shape.quadraticCurveTo(-w, -h, -w + r, -h);
    const side = (offset) => {
      const g = new THREE.ShapeGeometry(shape, 5);
      const p = g.attributes.position;
      const uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, offset + ((p.getX(i) + w) / (2 * w)) * 0.5, (p.getY(i) + h) / (2 * h));
      return g;
    };
    const back = side(0);
    back.translate(0, 0, 0.005);
    const face = side(0.5);
    face.rotateY(Math.PI);
    face.translate(0, 0, -0.005);
    const ring = shape.getPoints(5);
    const edge = new THREE.PlaneGeometry(1, 1, ring.length - 1, 1);
    ring.forEach((q, i) => {
      [0.005, -0.005].forEach((z, row) => edge.attributes.position.setXYZ(i + row * ring.length, q.x, q.y, z));
    });
    for (let i = 0; i < ring.length * 2; i++) edge.attributes.uv.setXY(i, 0.012, 0.5);
    edge.computeVertexNormals();
    return THREE.mergeGeometries([back, face, edge]);
  }

  function tint(geometry, hex) {
    const c = new THREE.Color(hex);
    const n = geometry.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return geometry;
  }

  function diyaGeometry() {
    const pts = [[0, 0], [0.16, 0], [0.19, 0.025], [0.12, 0.06], [0.20, 0.10], [0.33, 0.20], [0.37, 0.29], [0.345, 0.295], [0.30, 0.21], [0.16, 0.135], [0, 0.125]];
    const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 40);
    return pullSpout(g);
  }

  function oilGeometry() {
    const g = new THREE.CircleGeometry(0.296, 40);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0.215, 0);
    return pullSpout(g);
  }

  function pullSpout(g) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const y = p.getY(i);
      const pull = Math.max(0, z / (Math.hypot(x, z) || 1)) ** 7 * smooth(0.08, 0.29, y);
      p.setXYZ(i, x * (1 - pull * 0.3), y + pull * 0.05, z * (1 + pull * 0.5));
    }
    g.computeVertexNormals();
    return g;
  }

  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  function petalGeometry(length, width, lift) {
    const g = new THREE.PlaneGeometry(1, 1, 10, 18);
    const p = g.attributes.position;
    const colors = new Float32Array(p.count * 4);
    const base = new THREE.Color('#5E0B34');
    const mid = new THREE.Color('#D92A78');
    const tip = new THREE.Color('#FFD0D8');
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2;
      const v = p.getY(i) + 0.5;
      const w = width * Math.sin(Math.PI * Math.min(1, v * 0.88 + 0.12)) ** 0.7 * (1 - v ** 5) + 0.004;
      const x = u * w * 0.5;
      const cup = u * u * 0.22 * w;
      p.setXYZ(i, x, lift * v ** 1.9 + cup - 0.05 * Math.sin(v * Math.PI), v * length);
      c.copy(base).lerp(mid, smooth(0.05, 0.6, v)).lerp(tip, smooth(0.62, 1, v) * 0.85);
      c.toArray(colors, i * 4);
      colors[i * 4 + 3] = u * 0.5 + 0.5;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 4));
    g.computeVertexNormals();
    return g;
  }

  function skylineTexture() {
    const W = 4096;
    const H = 256;
    const c = canvasOf(W, H);
    const ctx = c.getContext('2d');
    const rnd = seeded(77);
    const ink = '#07131A';
    const carve = (x, w, h) => {
      ctx.save();
      ctx.clip();
      const side = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      side.addColorStop(0, 'rgba(0, 4, 8, 0.45)');
      side.addColorStop(0.55, 'rgba(70, 120, 140, 0.05)');
      side.addColorStop(0.88, 'rgba(120, 170, 185, 0.34)');
      side.addColorStop(1, 'rgba(120, 170, 185, 0.12)');
      ctx.fillStyle = side;
      ctx.fillRect(x - w, H - h, w * 2, h);
      ctx.fillStyle = 'rgba(0, 5, 9, 0.28)';
      for (let y = H - h * 0.92; y < H - 30; y += 7) ctx.fillRect(x - w, y, w * 2, 1.6);
      ctx.restore();
    };
    const finial = (x, y) => {
      const was = ctx.fillStyle;
      ctx.fillStyle = '#C98A34';
      ctx.fillRect(x - 0.8, y - 13, 1.6, 14);
      ctx.beginPath();
      ctx.arc(x, y - 3, 2.6, 0, 7);
      ctx.fill();
      ctx.fillStyle = was;
    };
    const tower = (x, w, h) => {
      ctx.beginPath();
      ctx.moveTo(x - w / 2, H);
      ctx.lineTo(x - w / 2, H - h * 0.4);
      ctx.bezierCurveTo(x - w / 2, H - h * 0.75, x - w * 0.12, H - h * 0.88, x - w * 0.07, H - h * 0.94);
      ctx.lineTo(x, H - h);
      ctx.lineTo(x + w * 0.07, H - h * 0.94);
      ctx.bezierCurveTo(x + w * 0.12, H - h * 0.88, x + w / 2, H - h * 0.75, x + w / 2, H - h * 0.4);
      ctx.lineTo(x + w / 2, H);
      ctx.fill();
      carve(x, w, h);
      finial(x, H - h);
    };
    const dome = (x, w, h) => {
      ctx.fillRect(x - w / 2, H - h * 0.55, w, h * 0.55);
      ctx.beginPath();
      ctx.moveTo(x - w * 0.42, H - h * 0.55);
      ctx.bezierCurveTo(x - w * 0.62, H - h * 0.85, x - w * 0.1, H - h * 0.9, x, H - h);
      ctx.bezierCurveTo(x + w * 0.1, H - h * 0.9, x + w * 0.62, H - h * 0.85, x + w * 0.42, H - h * 0.55);
      ctx.fill();
      carve(x, w * 1.05, h);
      finial(x, H - h);
    };
    ctx.fillStyle = '#0C1D28';
    for (let x = 0; x < W; x += 40 + rnd() * 90) {
      const w = 40 + rnd() * 80;
      ctx.fillRect(x, H - 62 - rnd() * 46, w, 120);
      const k = rnd();
      if (k < 0.45) tower(x + w / 2, 34 + rnd() * 34, 130 + rnd() * 108);
      else if (k < 0.6) dome(x + w / 2, 44 + rnd() * 36, 110 + rnd() * 60);
    }
    ctx.fillStyle = ink;
    for (let x = 0; x < W; x += 14 + rnd() * 34) {
      const w = 26 + rnd() * 62;
      const h = 34 + rnd() * 52;
      ctx.fillRect(x, H - h, w, h);
      const k = rnd();
      if (k < 0.16) tower(x + w / 2, 26 + rnd() * 30, 90 + rnd() * 120);
      else if (k < 0.26) dome(x + w / 2, 30 + rnd() * 34, 78 + rnd() * 52);
      for (let i = 0; i < 9; i++) {
        if (rnd() < 0.4) continue;
        ctx.fillStyle = `rgba(255, ${150 + rnd() * 60 | 0}, 70, ${0.35 + rnd() * 0.6})`;
        ctx.fillRect(x + rnd() * w, H - 26 - rnd() * (h - 28), 2, 3.2);
        ctx.fillStyle = ink;
      }
    }
    const wash = ctx.createLinearGradient(0, H - 96, 0, H);
    wash.addColorStop(0, 'rgba(255, 120, 40, 0)');
    wash.addColorStop(1, 'rgba(255, 120, 40, 0.42)');
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = wash;
    ctx.fillRect(0, H - 96, W, 96);
    ctx.globalCompositeOperation = 'source-over';
    for (let row = 0; row < 5; row++) {
      for (let x = 0; x < W; x += 5 + rnd() * 9) {
        if (rnd() < 0.35) continue;
        ctx.fillStyle = `rgba(255, ${140 + rnd() * 70 | 0}, 50, ${0.5 + rnd() * 0.5})`;
        ctx.beginPath();
        ctx.arc(x, H - 3 - row * 5, 1 + rnd() * 0.7, 0, 7);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  }

  function withLocal(material, body, extra = '') {
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLocal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLocal;\n${Shaders.NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>\n${body}`);
      if (extra) shader.fragmentShader = shader.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${extra}`);
    };
    material.customProgramCacheKey = () => body.length + extra;
    return material;
  }

  function mirrorGeometry(radius) {
    const spots = [];
    const facets = [];
    const rows = 26;
    for (let i = 0; i < rows; i++) {
      const a = ((i + 0.5) / rows - 0.5) * Math.PI;
      const n = Math.max(4, Math.round(Math.cos(a) * rows * 2));
      const w = (Math.PI * Math.cos(a) * radius) / n * 0.93;
      const h = (Math.PI * radius) / rows / 2 * 0.93;
      for (let k = 0; k < n; k++) {
        const b = (k / n) * Math.PI * 2;
        const out = new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b));
        const right = new THREE.Vector3(-Math.sin(b), 0, Math.cos(b));
        const up = new THREE.Vector3().crossVectors(right, out);
        [[-1, -1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]].forEach(([x, y]) => {
          spots.push(...out.clone().multiplyScalar(radius).addScaledVector(right, x * w).addScaledVector(up, y * h).toArray());
          facets.push(out.x, out.y, out.z);
        });
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    g.setAttribute('aFacet', new THREE.Float32BufferAttribute(facets, 3));
    return g;
  }

  function flameField(count, uTime) {
    const g = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(2.6, 2.6);
    quad.translate(0, 0.45, 0);
    g.index = quad.index;
    g.setAttribute('position', quad.attributes.position);
    const pos = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    const data = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    pos.setUsage(THREE.DynamicDrawUsage);
    data.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', pos);
    g.setAttribute('iData', data);
    g.instanceCount = count;
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...Shaders.flame, uniforms: { uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    return { mesh, pos, data };
  }

  function create(canvas, { calm = false, breakdown, small = false, light = false } = {}) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: light ? 'default' : 'high-performance' });
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    small = small || light;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 400);
    const uTime = { value: 0 };
    const uScale = { value: 800 };
    const flash = new THREE.Color(0, 0, 0);
    const party = {
      uRipe: { value: 0 }, uDisco: { value: 0 }, uBeat: { value: 0 }, uKick: { value: 0 }, uSpin: { value: 0 }, uHeat: { value: 0 }, uNow: uTime,
      uBall: { value: new THREE.Vector3(0, BALL.y, BALL.z) },
      uPulse: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -100, 0)) },
      uPulseTint: { value: [0, 1, 2, 3].map(() => new THREE.Color('#ffffff')) },
    };
    const partyLit = (material, extra = '') => {
      const inner = material.onBeforeCompile;
      const key = material.customProgramCacheKey();
      material.onBeforeCompile = (shader, r) => {
        inner.call(material, shader, r);
        Object.assign(shader.uniforms, party);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vParty;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 partyAt = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\npartyAt = instanceMatrix * partyAt;\n#endif\nvParty = (modelMatrix * partyAt).xyz;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', `#include <common>\nvarying vec3 vParty;\n${Shaders.PARTY}`)
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += partyLight(vParty) * (0.16 + 0.8 * diffuseColor.rgb);\n${extra}`);
      };
      material.customProgramCacheKey = () => `${key}party${extra}`;
      return material;
    };
    const rnd = seeded(20261108);
    const tmp = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), c: new THREE.Color(), e: new THREE.Euler() };

    const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 24), new THREE.ShaderMaterial({ ...Shaders.sky, uniforms: { uTime, uFlash: { value: flash }, ...party }, side: THREE.BackSide, depthWrite: false }));
    scene.add(sky);

    const skyline = new THREE.Mesh(
      new THREE.CylinderGeometry(150, 150, 17, 96, 1, true),
      new THREE.MeshBasicMaterial({ map: skylineTexture(), transparent: true, side: THREE.BackSide, depthWrite: false }),
    );
    skyline.material.map.repeat.x = 2;
    skyline.material.color.setScalar(1.45);
    skyline.position.y = WATER + 8.3;
    skyline.renderOrder = 1;
    scene.add(skyline);

    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), new THREE.MeshBasicMaterial({ color: '#0A2430', side: THREE.BackSide })));
    const glow = (x, y, z, s, hex, k) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) }));
      m.position.set(x, y, z);
      envScene.add(m);
    };
    for (let i = 0; i < 14; i++) glow(Math.cos(i * 0.449) * 7, 0.7 + (i % 3) * 0.5, Math.sin(i * 0.449) * 7, 0.42, '#FF9A3C', 14);
    glow(0, 8, 0, 1.7, '#FFD9A0', 7);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(envScene, 0.03).texture;
    scene.environmentIntensity = 0.55;

    const hemi = new THREE.HemisphereLight('#4E8CA8', '#2A0E1A', 0.42);
    scene.add(hemi);
    const key = new THREE.SpotLight('#FFE6CC', 400, 40, 0.66, 0.8, 2);
    key.position.set(6.8, 9.8, 2.4);
    key.castShadow = true;
    key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
    key.shadow.camera.near = 5;
    key.shadow.camera.far = 20;
    key.shadow.bias = -0.0003;
    key.shadow.normalBias = 0.006;
    key.shadow.radius = 3;
    scene.add(key, key.target);
    const burstLight = new THREE.PointLight('#ffffff', 0, 0, 1.2);
    burstLight.position.set(0, 14, -14);
    scene.add(burstLight);

    const uRipple = { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -100, 0)) };
    let rippleAt = 0;
    const ripple = (x, z, power) => { uRipple.value[rippleAt++ % 4].set(x, z, uTime.value, power); };
    const water = new THREE.Reflector(new THREE.PlaneGeometry(420, 420), { shader: Shaders.water, textureWidth: 512, textureHeight: 512, multisample: 0, clipBias: 0.002 });
    Object.assign(water.material.uniforms, { uTime, uRipple, uFlash: { value: flash }, ...party });
    const reflect = water.onBeforeRender;
    let frames = 0;
    water.onBeforeRender = (...args) => { if ((light || !busy) && frames % 2) return; reflect.apply(water, args); };
    water.rotation.x = -Math.PI / 2;
    water.position.y = WATER;
    scene.add(water);

    const table = new THREE.Group();
    scene.add(table);
    const stoneProfile = [[0, -0.5], [4.6, -0.5], [4.95, -0.3], [5.04, -0.1], [5.03, -0.03], [4.99, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y));
    const stone = new THREE.Mesh(
      new THREE.LatheGeometry(stoneProfile, 128),
      withLocal(new THREE.MeshPhysicalMaterial({ color: '#081419', roughness: 0.42, metalness: 0.05, clearcoat: 0.38, clearcoatRoughness: 0.2, envMap: scene.environment, envMapIntensity: 0.2 }), Shaders.stoneBody.replace(/step\(0\.0, vLocal\.y\)/, 'step(-0.02, vLocal.y)'), 'metalnessFactor = mix(metalnessFactor, 1.0, inlay); roughnessFactor = mix(roughnessFactor * (0.8 + 0.5 * grain), 0.26, inlay);'),
    );
    partyLit(stone.material);
    stone.receiveShadow = true;
    table.add(stone);

    const petalMat = withLocal(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide, sheen: 0.6, sheenColor: new THREE.Color('#FF9EC0'), emissive: '#4A0A26', emissiveIntensity: 0.32 }), Shaders.petalBody);
    partyLit(petalMat, 'totalEmissiveRadiance += neon(atan(vParty.z, vParty.x) / 3.14159 + uBeat * 0.125) * uDisco * (0.05 + 0.5 * uKick) * smoothstep(5.2, 7.0, length(vParty.xz));');
    [[26, 1.85, 1.32, 0.52, 4.62, -0.42, 0], [26, 2.35, 1.42, 0.24, 4.55, -0.5, 0.5]].forEach(([n, len, wid, lift, r, y, off]) => {
      const mesh = new THREE.InstancedMesh(petalGeometry(len, wid, lift), petalMat, n);
      for (let i = 0; i < n; i++) {
        const a = ((i + off) / n) * Math.PI * 2;
        const k = 0.95 + rnd() * 0.1;
        tmp.m.compose(tmp.p.set(Math.sin(a) * r, y, Math.cos(a) * r), tmp.q.setFromEuler(tmp.e.set(0, a, 0)), tmp.s.set(1, k, k));
        mesh.setMatrixAt(i, tmp.m);
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      table.add(mesh);
    });

    const artCanvas = canvasOf(small ? 1024 : 2048, small ? 1024 : 2048);
    const artPen = artCanvas.getContext('2d');
    const grainCanvas = canvasOf(512, 512);
    const grainPen = grainCanvas.getContext('2d', { willReadFrequently: true });
    let artMoves = [];
    const artTexture = new THREE.CanvasTexture(artCanvas);
    artTexture.colorSpace = THREE.SRGBColorSpace;
    artTexture.anisotropy = 8;
    const artUniforms = { uReveal: { value: 1 }, uEdge: { value: 0 }, uSym: { value: 8 }, uFade: { value: 0 }, uTime };
    const artMat = new THREE.MeshStandardMaterial({ map: artTexture, transparent: true, roughness: 0.95, envMapIntensity: 0.2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    artMat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, artUniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform float uReveal, uEdge, uSym, uFade, uTime;\n${Shaders.NOISE}`)
        .replace('#include <map_fragment>', `
          vec2 ap = vMapUv - 0.5;
          float ar = length(ap) * 2.0;
          float grit = noise(vMapUv * 900.0) * 0.6 + noise(vMapUv * 260.0) * 0.4;
          vec4 art = texture2D(map, vMapUv + (vec2(noise(vMapUv * 420.0), noise(vMapUv * 420.0 + 9.0)) - 0.5) * 0.0022);
          float sector = fract(atan(ap.y, ap.x) / 6.28318 * uSym);
          float fresh = step(uEdge, ar) * step(uReveal, 0.999);
          float shown = mix(1.0, smoothstep(uReveal + 0.02, uReveal - 0.02, sector), fresh);
          float a = art.a * shown * smoothstep(0.10, 0.42, grit + art.a * 0.28);
          float heat = fresh * smoothstep(0.14, 0.0, uReveal - sector) * step(sector, uReveal + 0.02);
          diffuseColor.rgb *= art.rgb * (0.72 + 0.5 * grit);
          diffuseColor.a *= a * uFade;`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += art.rgb * (0.16 + heat * 2.6);');
    };
    partyLit(artMat);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), artMat);
    art.rotation.x = -Math.PI / 2;
    art.position.y = 0.006;
    art.receiveShadow = true;
    art.renderOrder = 1;
    table.add(art);

    const seatGroup = [];
    const brass = new THREE.MeshStandardMaterial({ color: '#E0A040', metalness: 1, roughness: 0.27 });
    const diyaGeo = diyaGeometry();
    const oilGeo = oilGeometry();
    const oil = new THREE.MeshStandardMaterial({ color: '#3A1604', roughness: 0.12, emissive: '#FF7A14', emissiveIntensity: 0.12 });
    const powderGeo = new THREE.RingGeometry(0.36, 0.78, 48);
    powderGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < SEATS; i++) {
      const g = new THREE.Group();
      const lamp = new THREE.Mesh(diyaGeo, brass);
      lamp.castShadow = true;
      lamp.add(new THREE.Mesh(oilGeo, oil));
      const powder = new THREE.Mesh(powderGeo, withLocal(new THREE.MeshStandardMaterial({ color: Rangoli.colorOf(i + 1), emissive: Rangoli.colorOf(i + 1), emissiveIntensity: 0.12, roughness: 1, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), Shaders.powderBody));
      powder.position.y = 0.007;
      powder.receiveShadow = true;
      const light = new THREE.PointLight('#FF9A42', 0, 7.5, 1.7);
      light.position.set(0, 0.85, 0.35);
      g.add(lamp, powder, light);
      g.visible = false;
      table.add(g);
      seatGroup.push({ g, lamp, powder, light, level: 0, goal: 0, angle: 0, id: null, glow: 0, seed: rnd(), wick: new THREE.Vector3() });
    }

    const lampFlames = flameField(SEATS, uTime);
    scene.add(lampFlames.mesh);
    const drift = flameField(FLOATERS + LANTERNS, uTime);
    scene.add(drift.mesh);

    const bowl = new THREE.LatheGeometry([[0, 0], [0.16, 0.01], [0.27, 0.10], [0.30, 0.17], [0.27, 0.165], [0.15, 0.06], [0, 0.05]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
    const garland = new THREE.TorusGeometry(0.27, 0.06, 6, 16);
    garland.rotateX(Math.PI / 2);
    garland.translate(0, 0.15, 0);
    const bowls = new THREE.InstancedMesh(
      THREE.mergeGeometries([tint(bowl.toNonIndexed(), '#24351A'), tint(garland.toNonIndexed(), '#E8720C')]),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: '#FF7A1E', emissiveIntensity: 0.09 }), FLOATERS,
    );
    bowls.frustumCulled = false;
    scene.add(bowls);
    const floaters = [];
    for (let i = 0; i < FLOATERS; i++) {
      const near = i < 46;
      const r = near ? 8.6 + rnd() * 9 : 17 + rnd() ** 1.5 * 100;
      floaters.push({ r, a: rnd() * Math.PI * 2, w: (0.0025 + rnd() * 0.004) * (near ? 1 : 0.35), bob: rnd() * 6.28, size: near ? 0.34 + rnd() * 0.12 : 0.42 + r * 0.006 });
      drift.data.setXYZW(i, floaters[i].size, rnd(), 0.85, 0);
    }
    const lanterns = [];
    for (let i = 0; i < LANTERNS; i++) {
      lanterns.push({ a: rnd() * Math.PI * 2, r: 30 + rnd() * 85, y: rnd() * 46, v: 0.22 + rnd() * 0.3, sway: rnd() * 6.28 });
      drift.data.setXYZW(FLOATERS + i, 1.5 + rnd() * 0.8, rnd(), 0.75, 1);
    }

    const smokeGeo = new THREE.InstancedBufferGeometry();
    const smokeQuad = new THREE.PlaneGeometry(2, 1);
    smokeQuad.translate(0, 0.5, 0);
    smokeGeo.index = smokeQuad.index;
    smokeGeo.setAttribute('position', smokeQuad.attributes.position);
    const smokePos = new THREE.InstancedBufferAttribute(new Float32Array(SEATS * 3), 3);
    const smokeStart = new THREE.InstancedBufferAttribute(new Float32Array(SEATS).fill(-100), 1);
    smokeGeo.setAttribute('iPos', smokePos);
    smokeGeo.setAttribute('iStart', smokeStart);
    smokeGeo.instanceCount = SEATS;
    const smoke = new THREE.Mesh(smokeGeo, new THREE.ShaderMaterial({ ...Shaders.smoke, uniforms: { uTime }, transparent: true, depthWrite: false }));
    smoke.frustumCulled = false;
    smoke.renderOrder = 6;
    scene.add(smoke);

    const chipShape = [[0, 0], [0.245, 0], [0.265, 0.012], [0.27, 0.022], [0.27, 0.063], [0.265, 0.073], [0.245, 0.085], [0.17, 0.082], [0, 0.082]].map(([x, y]) => new THREE.Vector2(x, y - CHIP.h / 2));
    const chipGeo = new THREE.LatheGeometry(chipShape, 40);
    const chipMat = withLocal(new THREE.MeshPhysicalMaterial({ roughness: 0.6, specularIntensity: 0.45, clearcoat: 0.08, clearcoatRoughness: 0.4 }), Shaders.chipBody);
    partyLit(chipMat);
    const instanced = (count) => {
      const mesh = new THREE.InstancedMesh(chipGeo, chipMat, count);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, tmp.c.set('#ffffff'));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      table.add(mesh);
      return mesh;
    };
    const potMesh = instanced(MAX_CHIPS);
    const bankMesh = instanced(SEATS * BANK);

    const cardGeo = cardGeometry();
    const cardMesh = new THREE.InstancedMesh(cardGeo, new THREE.MeshStandardMaterial({ map: cardSheet(), roughness: 0.55 }), SEATS * 3);
    cardMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    cardMesh.castShadow = true;
    cardMesh.receiveShadow = true;
    cardMesh.frustumCulled = false;
    table.add(cardMesh);
    const cards = Array.from({ length: SEATS * 3 }, (_, i) => {
      cardMesh.setColorAt(i, tmp.c.set('#ffffff'));
      return { p: new THREE.Vector3(0, 0.05, 0), q: new THREE.Quaternion(), s: 0, shade: 1, tween: null, pose: '' };
    });

    const contactMax = MAX_CHIPS + SEATS * 14;
    const contactGeo = new THREE.PlaneGeometry(2, 2);
    contactGeo.rotateX(-Math.PI / 2);
    const contactForm = new THREE.InstancedBufferAttribute(new Float32Array(contactMax * 2), 2);
    contactGeo.setAttribute('aForm', contactForm);
    const contact = new THREE.InstancedMesh(contactGeo, new THREE.ShaderMaterial({ ...Shaders.contact, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), contactMax);
    contact.frustumCulled = false;
    contact.renderOrder = 2;
    contact.position.y = 0.0075;
    contact.count = 0;
    table.add(contact);
    const bankFeet = [];

    const hero = new THREE.Group();
    ['heart', 'spade', 'diamond'].forEach((kind, i) => {
      const card = new THREE.Mesh(cardGeo, new THREE.MeshStandardMaterial({ map: cardSheet(kind), roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.05 }));
      card.material.emissiveMap = card.material.map;
      card.scale.setScalar(2.35);
      card.castShadow = true;
      card.receiveShadow = true;
      card.userData.k = i - 1;
      hero.add(card);
    });
    scene.add(hero);
    let heroMix = 0;

    const sparkGeo = new THREE.BufferGeometry();
    const sparkDir = new Float32Array(BURSTS * SPARKS * 3);
    const sparkSeed = new Float32Array(BURSTS * SPARKS * 3);
    for (let i = 0; i < BURSTS * SPARKS; i++) {
      const y = rnd() * 2 - 1;
      const a = rnd() * Math.PI * 2;
      const s = Math.sqrt(1 - y * y);
      sparkDir.set([Math.cos(a) * s, y, Math.sin(a) * s], i * 3);
      sparkSeed.set([Math.floor(i / SPARKS), rnd(), rnd()], i * 3);
    }
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkDir, 3));
    sparkGeo.setAttribute('aDir', new THREE.BufferAttribute(sparkDir, 3));
    sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(sparkSeed, 3));
    const bursts = Array.from({ length: BURSTS }, () => new THREE.Vector4(0, 0, 0, -100));
    const burstKinds = new Array(BURSTS).fill(0);
    const burstTints = Array.from({ length: BURSTS }, () => new THREE.Color('#ffffff'));
    const sparks = new THREE.Points(sparkGeo, new THREE.ShaderMaterial({ ...Shaders.fireworks, defines: { BURSTS }, uniforms: { uTime, uScale, uBurst: { value: bursts }, uTint: { value: burstTints }, uKind: { value: burstKinds }, uCrowd: party.uDisco }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sparks.frustumCulled = false;
    sparks.renderOrder = 4;
    scene.add(sparks);
    let burstAt = 0;

    const GRAINS = small ? 26000 : 110000;
    const gustGeo = new THREE.BufferGeometry();
    ['position', 'aColor', 'aSeed'].forEach((name) => gustGeo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(GRAINS * 3), 3)));
    const gustUniforms = { uAge: { value: -1 }, uScale, uTarget: { value: new THREE.Vector3() } };
    const gust = new THREE.Points(gustGeo, new THREE.ShaderMaterial({ ...Shaders.gust, uniforms: gustUniforms, transparent: true, depthWrite: false }));
    gust.frustumCulled = false;
    gust.visible = false;
    gust.renderOrder = 7;
    table.add(gust);

    const rig = new THREE.Group();
    const ball = new THREE.Mesh(mirrorGeometry(BALL.r), new THREE.ShaderMaterial({ ...Shaders.mirror, uniforms: party }));
    const gilt = new THREE.MeshStandardMaterial({ color: '#E0A040', metalness: 1, roughness: 0.3, emissive: '#5A3208', emissiveIntensity: 0.6 });
    const core = new THREE.Mesh(new THREE.SphereGeometry(BALL.r * 0.985, 32, 20), new THREE.MeshBasicMaterial({ color: '#04070B' }));
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 0.26, 24), gilt);
    cap.position.y = BALL.r + 0.08;
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 24, 6), gilt);
    cord.position.y = BALL.r + 12;
    rig.add(ball, core, cap, cord);
    rig.visible = false;
    scene.add(rig);

    const instances = (quad, count, name, size, fill, shader, uniforms, options) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = quad.index;
      g.setAttribute('position', quad.attributes.position);
      g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: count }, (_, i) => fill(i)).flat()), size));
      g.instanceCount = count;
      const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...shader, uniforms, ...options }));
      mesh.frustumCulled = false;
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    };
    const beamQuad = new THREE.PlaneGeometry(2, 1);
    beamQuad.translate(0, 0.5, 0);
    const beams = instances(beamQuad, 66, 'aBeam', 4, (i) => (i < 26 ? [i / 26, rnd(), 0, 0] : [(Math.floor((i - 26) / 5) + 0.5) / 8, ((i - 26) % 5) / 4, 1, 0]), Shaders.beams, party, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    beams.renderOrder = 4;
    const confettiUniforms = { ...party, uAge: { value: 0 } };
    const confetti = instances(new THREE.PlaneGeometry(1, 1), small ? 900 : 2600, 'aSeed', 4, () => [rnd(), rnd(), rnd(), rnd()], Shaders.confetti, confettiUniforms, { side: THREE.DoubleSide });

    const floorUniforms = { ...party, uOpen: { value: 0 } };
    const floor = new THREE.Mesh(new THREE.CircleGeometry(4.8, 96), new THREE.ShaderMaterial({ ...Shaders.floor, uniforms: floorUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.008;
    floor.renderOrder = 2;
    floor.visible = false;
    table.add(floor);

    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: light ? 2 : 4 });
    const composer = new THREE.EffectComposer(renderer, target);
    const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(4, 4), 0.36, 0.6, 1.0);
    const grade = new THREE.ShaderPass(Shaders.grade);
    grade.uniforms.uFocus.value = new THREE.Vector2(0.5, 0.5);
    composer.addPass(new THREE.RenderPass(scene, camera));
    composer.addPass(bloom);
    composer.addPass(grade);

    let rapier = null;
    let tossedAt = -100;
    let physics = null;
    const pot = [];
    let bankTotals = '';
    let timers = [];
    let shot = 'hero';
    let shotUntil = 0;
    let stage = { x: 0, y: 0, w: 1, h: 1 };
    let size = { w: 1, h: 1, dpr: 1 };
    let labels = [];
    let centre = null;
    let corner = null;
    let compact = false;
    let current = null;
    let artKey = '';
    let artTotal = 0;
    let artRadius = 0;
    let artGoal = 0;
    let artFade = 0;
    let onBoom = () => {};
    let nextIdleBurst = 5;
    let dropAt = 1e9;
    let beatClock = () => null;
    let heat = 0;
    let jolt = 0;
    let hush = 0;
    let pulseAt = 0;
    const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
    const eye = { p: new THREE.Vector3(0, 2.2, 15), t: new THREE.Vector3(0, 1.5, 0), ox: 0, oy: 0, ready: false };

    let busy = true;
    let busyUntil = 1;
    let gliding = false;
    const stir = (sec) => { busyUntil = Math.max(busyUntil, uTime.value + sec); };
    const isBusy = () => {
      const t = uTime.value;
      return t < busyUntil || shot === 'win' || gliding || gust.visible || timers.length > 0 || flying.length > 0
        || (physics && quiet < 30 && t < tossedAt + 9) || heroMix > 0.01 || artUniforms.uReveal.value < 1 || Math.abs(artGoal - artRadius) > 0.004 || Math.abs(artFade - artUniforms.uFade.value) > 0.01
        || cards.some((c) => c.tween) || pot.some((c) => c.tween) || seatGroup.some((s) => Math.abs(s.goal - s.level) > 0.02);
    };

    const after = (sec, fn) => timers.push({ at: uTime.value + sec, fn });

    async function loadPhysics(module) {
      const R = module.default || module;
      await R.init();
      const world = new R.World({ x: 0, y: -16, z: 0 });
      world.createCollider(R.ColliderDesc.cylinder(0.5, 5).setTranslation(0, -0.5, 0).setFriction(0.9).setRestitution(0.12));
      rapier = R;
      physics = world;
      pot.forEach((c) => { if (!c.tween) c.body = bodyAt(c); });
    }

    function bodyAt(c, asleep = true) {
      if (!physics) return null;
      const body = physics.createRigidBody(rapier.RigidBodyDesc.dynamic().setTranslation(c.p.x, c.p.y, c.p.z).setRotation(c.q).setLinearDamping(0.25).setAngularDamping(0.7).setCcdEnabled(true).setSleeping(asleep));
      physics.createCollider(rapier.ColliderDesc.roundCylinder(CHIP.h / 2 - 0.012, CHIP.r - 0.012, 0.012).setFriction(0.62).setRestitution(0.14).setDensity(1.4), body);
      return body;
    }

    function dropChip(c) {
      if (c.body) physics.removeRigidBody(c.body);
      c.body = null;
    }

    function clearPot() {
      pot.forEach(dropChip);
      pot.length = 0;
    }

    const columns = (amount, cols, height) => breakdown(amount, cols, height);

    const tossOf = (amount) => columns(amount, 4, 4).flatMap(({ d, count }) => Array(count).fill(d)).slice(0, 8);

    function stackPot(amount, moves = []) {
      clearPot();
      const spots = [[0, 0], [0.6, 0.05], [-0.29, 0.55], [-0.32, -0.52], [0.32, -0.56], [0.34, 0.6], [-0.62, 0.02]];
      const played = moves.filter((m) => m.amount && m.kind !== 'win').flatMap((m) => (m.kind === 'boot' ? m.ids : [0]).flatMap(() => tossOf(m.amount)));
      const list = (amount ? played : []).sort((a, b) => b.value - a.value).slice(0, 84);
      const rows = Math.ceil(list.length / spots.length);
      list.forEach((d, i) => {
        const [x, z] = spots[Math.floor(i / rows)];
        const c = { p: new THREE.Vector3(x + (rnd() - 0.5) * 0.03, CHIP.h * ((i % rows) + 0.5) + 0.002, z + (rnd() - 0.5) * 0.03), q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6), color: d.top, body: null, tween: null };
        c.body = bodyAt(c);
        pot.push(c);
      });
    }

    function tossChips(seat, amount) {
      const list = tossOf(amount).map((d) => d.top);
      const from = seatPoint(seat.angle, 3.9, 0.72);
      list.forEach((color, i) => after(0.05 + i * 0.055, () => {
        while (pot.length >= MAX_CHIPS) dropChip(pot.shift());
        tossedAt = uTime.value;
        quiet = 0;
        const land = { a: rnd() * 6.28, r: Math.sqrt(rnd()) * 0.62 };
        const c = { p: new THREE.Vector3(from.x + (rnd() - 0.5) * 0.3, 0.6 + rnd() * 0.25, from.z + (rnd() - 0.5) * 0.3), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 0.7, rnd() * 6, rnd() * 0.7)), color, body: null, tween: null };
        const goal = new THREE.Vector3(Math.cos(land.a) * land.r, 0, Math.sin(land.a) * land.r);
        if (physics) {
          c.body = bodyAt(c, false);
          const t = 0.52 + rnd() * 0.08;
          const lift = pot.length > 40 ? 0.9 : 0.35;
          c.body.setLinvel({ x: (goal.x - c.p.x) / t, y: (lift - c.p.y + 8 * t * t) / t, z: (goal.z - c.p.z) / t }, true);
          c.body.setAngvel({ x: (rnd() - 0.5) * 9, y: (rnd() - 0.5) * 7, z: (rnd() - 0.5) * 9 }, true);
        } else {
          goal.y = CHIP.h * (0.5 + Math.floor(pot.length / 9));
          c.tween = { from: c.p.clone(), to: goal, start: uTime.value, dur: 0.55, arc: 1.2, qf: c.q.clone(), qt: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6), end: () => {} };
        }
        pot.push(c);
        if (i === 0) ripple(0, 0, 0.35);
      }));
    }

    function sweepTo(seats, share = 1) {
      if (!seats.length) return;
      const leaving = pot.splice(Math.floor(pot.length * (1 - share)));
      tossedAt = uTime.value;
      quiet = 0;
      leaving.forEach((c, i) => {
        dropChip(c);
        const seat = seats[i % seats.length];
        const to = seatPoint(seat.angle, 4.3, 0.72);
        const start = uTime.value + 0.35 + i * 0.011;
        c.tween = { from: c.p.clone(), to: new THREE.Vector3(to.x + (rnd() - 0.5) * 0.4, 0.1 + rnd() * 0.5, to.z + (rnd() - 0.5) * 0.4), start, dur: 0.75 + rnd() * 0.25, arc: 1.3 + rnd() * 1.3, swirl: 0.9 + rnd() * 0.8, qf: c.q.clone(), qt: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, 0)), end: () => { c.gone = true; } };
        flying.push(c);
      });
    }
    const flying = [];

    function seatPoint(angle, radius, side = 0) {
      return new THREE.Vector3(Math.cos(angle) * radius - Math.sin(angle) * side, 0, Math.sin(angle) * radius + Math.cos(angle) * side);
    }

    function layBanks(players) {
      const key = players.map((p) => `${p.seat}:${p.chips}`).join();
      if (key === bankTotals) return;
      bankTotals = key;
      let n = 0;
      bankFeet.length = 0;
      players.forEach((p) => {
        const seat = seatGroup[p.seat];
        columns(p.chips, 4, 10).forEach(({ d, count }, col) => {
          const at = seatPoint(seat.angle, 4.16 + Math.floor(col / 2) * 0.56, 0.86 + (col % 2) * 0.57);
          if (Math.hypot(at.x, at.z) > 4.66) at.multiplyScalar(4.66 / Math.hypot(at.x, at.z));
          bankFeet.push({ at, s: seat, y: count * CHIP.h });
          for (let i = 0; i < count && n < SEATS * BANK; i++) {
            const j = Math.sin(i * 12.9 + col * 4.1 + p.seat) * 0.018;
            tmp.m.compose(tmp.p.set(at.x + j, CHIP.h * (i + 0.5), at.z - j), tmp.q.setFromEuler(tmp.e.set(0, i * 1.7, 0)), tmp.s.set(1, 1, 1));
            bankMesh.setMatrixAt(n, tmp.m);
            bankMesh.setColorAt(n, tmp.c.set(d.top));
            n++;
          }
        });
      });
      bankMesh.count = n;
      bankMesh.instanceMatrix.needsUpdate = true;
      bankMesh.instanceColor.needsUpdate = true;
    }

    function cardPose(seatIndex, k, kind) {
      const seat = seatGroup[seatIndex];
      const crowd = current && current.count > 7 ? 0.8 : 1;
      const spread = k - 1;
      const yaw = Math.PI / 2 - seat.angle;
      const e = new THREE.Euler(0, 0, 0, 'YXZ');
      let at;
      if (kind === 'seen') {
        const plane = new THREE.Quaternion().setFromEuler(e.set(-1.16, yaw, 0));
        at = new THREE.Vector3(-spread * 0.36, -Math.abs(spread) * 0.07, k * 0.022).multiplyScalar(crowd).applyQuaternion(plane);
        at.add(seatPoint(seat.angle, 3.58, 0));
        at.y += 0.29 * crowd;
        return { p: at, q: new THREE.Quaternion().setFromEuler(e.set(-1.16, yaw, spread * 0.3)), s: crowd, shade: 1 };
      }
      if (kind === 'packed') {
        at = seatPoint(seat.angle, 3.70 + Math.sin(seatIndex * 5 + k * 9) * 0.10, spread * 0.17);
        at.y = 0.016 + k * 0.012;
        e.set(-Math.PI / 2, yaw, Math.sin(seatIndex * 3 + k * 5) * 0.7);
        return { p: at, q: new THREE.Quaternion().setFromEuler(e), s: crowd * 0.94, shade: 0.24 };
      }
      if (kind === 'blind') {
        at = seatPoint(seat.angle, 3.64, spread * 0.34 * crowd);
        at.y = 0.016 + k * 0.012;
        e.set(-Math.PI / 2, yaw, spread * 0.16);
        return { p: at, q: new THREE.Quaternion().setFromEuler(e), s: crowd, shade: 1 };
      }
      return { p: new THREE.Vector3(0, 1.8, 0), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, k)), s: 0, shade: 1 };
    }

    function moveCards(seatIndex, kind, dealDelay, instant) {
      for (let k = 0; k < 3; k++) {
        const c = cards[seatIndex * 3 + k];
        const poseKey = `${kind}${seatGroup[seatIndex].angle.toFixed(3)}`;
        if (c.pose === poseKey) continue;
        const wasAway = c.s < 0.01;
        c.pose = poseKey;
        const to = cardPose(seatIndex, k, kind);
        if (instant) { c.p.copy(to.p); c.q.copy(to.q); c.s = to.s; c.shade = to.shade; c.tween = null; continue; }
        if (wasAway && kind !== 'away') { c.p.set(0, 0.7, 0); c.q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 3)); }
        c.tween = { p: c.p.clone(), q: c.q.clone(), s: wasAway ? to.s : c.s, shade: c.shade, to, start: uTime.value + (wasAway ? dealDelay + k * current.count * 0.055 : k * 0.035), dur: kind === 'seen' ? 0.42 : 0.5, arc: kind === 'packed' ? 0.35 : wasAway ? 1.0 : 0.2, late: wasAway };
      }
    }

    function drawArt(moves, animated) {
      const key = moves.map((m) => m.kind + m.ids).join('|');
      if (key === artKey) return;
      const grew = artKey && key.startsWith(artKey);
      const before = artTotal;
      const known = artKey ? artKey.split('|').length : 0;
      artKey = key;
      artMoves = moves;
      const { rings, total, sym } = Rangoli.draw(artPen, artCanvas.width, moves);
      artTexture.needsUpdate = true;
      artTotal = total;
      artGoal = Math.min(2.94, Math.max(1.9, total * 0.26));
      artUniforms.uFade.value = 1;
      artFade = 1;
      if (grew && animated && before) {
        artRadius = artRadius * (total / before);
        artUniforms.uEdge.value = rings[Math.min(known, rings.length - 1)].r0 / total * Rangoli.MARGIN;
        artUniforms.uSym.value = sym * 2;
        artUniforms.uReveal.value = 0;
      } else {
        artRadius = artGoal;
        artUniforms.uEdge.value = 0;
        artUniforms.uSym.value = sym;
        artUniforms.uReveal.value = animated ? 0 : 1;
      }
    }

    function clearArt() {
      artKey = '';
      artTotal = 0;
      artFade = 0;
    }

    function gatherGrains(px, i, part) {
      const n = grainCanvas.width;
      const pos = gustGeo.attributes.position;
      const col = gustGeo.attributes.aColor;
      const seed = gustGeo.attributes.aSeed;
      const enough = (GRAINS * part) / 8;
      for (let tries = 0; i < enough && tries < GRAINS * 1.2; tries++) {
        const x = (rnd() * n) | 0;
        const y = (rnd() * n) | 0;
        const at = (y * n + x) * 4;
        if (px[at + 3] < 128) continue;
        if (Math.min(px[at], px[at + 1], px[at + 2]) > 150 && rnd() < 0.86) continue;
        pos.setXYZ(i, ((x / n) * 2 - 1) * artGoal, 0.02, ((y / n) * 2 - 1) * artGoal);
        tmp.c.setRGB(px[at] / 255, px[at + 1] / 255, px[at + 2] / 255, THREE.SRGBColorSpace);
        col.setXYZ(i, tmp.c.r, tmp.c.g, tmp.c.b);
        seed.setXYZ(i, rnd(), rnd(), rnd());
        i++;
      }
      if (part < 8) { after(0.03, () => gatherGrains(px, i, part + 1)); return; }
      gustGeo.setDrawRange(0, i);
      [pos, col, seed].forEach((a) => { a.needsUpdate = true; });
    }

    function releaseGust(toward) {
      gustUniforms.uTarget.value.copy(toward).setY(0);
      gustUniforms.uAge.value = 0;
      gust.visible = true;
      clearArt();
      ripple(0, 0, 1.3);
    }

    function pulse(at, hex, power) {
      stir(3);
      const i = pulseAt++ % 4;
      party.uPulse.value[i].set(at.x, at.z, uTime.value, power);
      party.uPulseTint.value[i].set(hex);
    }

    function fountain(at, hex) {
      const i = burstAt++ % BURSTS;
      bursts[i].set(at.x, 0.05, at.z, uTime.value);
      burstTints[i].set(hex).multiplyScalar(1.6);
      burstKinds[i] = 5;
    }

    function launch(x, y, z, hex, kind = 0) {
      if (shot !== 'hero') stir(3);
      const i = burstAt++ % BURSTS;
      burstKinds[i] = kind;
      bursts[i].set(x, y, z, uTime.value + 1.1);
      burstTints[i].set(hex).multiplyScalar(1.15);
      after(1.1, () => {
        flash.add(tmp.c.set(hex).multiplyScalar(shot === 'win' ? 0.007 : 0.022));
        burstLight.color.set(hex);
        burstLight.intensity = shot === 'win' ? 45 : 160;
        burstLight.position.set(x, y, z);
        onBoom(clamp(x / 20, -1, 1), Math.hypot(x, z) / 40);
      });
    }

    function celebrate(ids, scale) {
      const wins = seatGroup.filter((s) => s.id !== null && ids.includes(s.id));
      const tints = [...ids.map((id) => Rangoli.colorOf(id)), ...SKY_TINTS];
      wins.forEach((s) => { s.glow = 1; });
      if (calm) { after(0.1, clearArt); return; }
      const toward = wins.length ? seatPoint(wins[0].angle, 1) : new THREE.Vector3();
      const beats = 16 + Math.round(clamp(scale, 0, 1) * 4) * 2;
      dropAt = uTime.value + DROP;
      shot = 'win';
      shotUntil = dropAt + beats / 2;
      after(0.3, () => {
        Rangoli.draw(grainPen, grainCanvas.width, artMoves);
        const px = grainPen.getImageData(0, 0, grainCanvas.width, grainCanvas.width).data;
        after(0.05, () => gatherGrains(px, 0, 1));
      });
      after(0.85, () => releaseGust(toward));
      after(DROP, () => {
        jolt = 1;
        confettiUniforms.uAge.value = 0;
        wins.forEach((s) => pulse(seatPoint(s.angle, 4.3), Rangoli.colorOf(s.id), 1.6));
        ripple(0, 0, 1.6);
      });
      const burst = (at, kind, hex) => after(at, () => {
        const yaw = Math.atan2(camera.position.x, camera.position.z);
        const x = (rnd() - 0.5) * (kind ? 24 : 38) * Math.min(1, stage.w / stage.h);
        const z = -21 - rnd() * 12;
        launch(x * Math.cos(yaw) + z * Math.sin(yaw), 9.5 + rnd() * 5, z * Math.cos(yaw) - x * Math.sin(yaw), hex, kind);
      });
      for (let i = 0; i < beats - 3; i++) burst(DROP - 1.1 + i * 0.5, i % 2 ? 0 : 1 + ((i / 2) % 4), tints[i % tints.length]);
      const live = seatGroup.filter((s) => s.id !== null);
      for (let i = 0; i < beats - 3; i += 4) live.forEach((s, k) => { if (live.length <= 5 || k % 2 === (i / 4) % 2) after(DROP + i / 2, () => fountain(seatPoint(s.angle, 3.4), Rangoli.colorOf(s.id))); });
    }

    function placeSeats(count) {
      seatGroup.forEach((seat, i) => {
        seat.g.visible = i < count;
        if (i >= count) return;
        seat.angle = Math.PI / 2 + (i * Math.PI * 2) / count;
        const at = seatPoint(seat.angle, 4.40, count > 7 ? -0.42 : -0.35);
        seat.g.position.copy(at);
        seat.lamp.rotation.y = Math.PI / 2 - seat.angle + Math.PI;
        seat.wick.copy(at).add(seatPoint(seat.angle, -0.46)).setY(0.29);
        seat.light.position.set(-Math.cos(seat.angle) * 0.4, 0.95, -Math.sin(seat.angle) * 0.4);
        lampFlames.pos.setXYZ(i, seat.wick.x, seat.wick.y, seat.wick.z);
        smokePos.setXYZ(i, seat.wick.x, seat.wick.y, seat.wick.z);
      });
      lampFlames.pos.needsUpdate = true;
      smokePos.needsUpdate = true;
    }

    function sync(state, prev, live) {
      stir(0.5);
      if (current && current.state === state) return;
      const setup = state.phase === 'setup';
      const people = setup ? state.draft.names.map((n, i) => ({ id: i + 1, on: !!String(n).trim(), chips: 0 })) : state.players;
      const count = Math.max(2, people.length);
      const animated = !!live && !calm;
      const resized = !current || current.count !== count;
      current = { state, count };
      if (resized) placeSeats(count);
      const r = state.round;
      const last = !r && state.last;
      const total = r ? (r.showdown ? r.showdown.pots.slice(r.showdown.idx).reduce((n, p) => n + p.amount, 0) : Engine.potTotal(state)) : 0;

      seatGroup.forEach((seat, i) => {
        const p = people[i];
        const old = seat.id;
        seat.id = p ? p.id : null;
        let goal = 0;
        let pose = 'away';
        let turn = false;
        if (p && setup) goal = p.on ? 1 : 0;
        else if (p) {
          const st = r && r.seats.find((x) => x.id === p.id);
          if (st) {
            const pending = r.pending && (r.pending.from === p.id || r.pending.to === p.id);
            turn = !st.folded && !!(pending || (!r.pending && !r.showdown && r.turn === p.id) || (r.showdown && !st.folded));
            goal = st.folded ? 0 : turn ? 1.5 : 0.62;
            pose = st.folded ? 'packed' : st.status;
          } else goal = r || !p.sitting || p.chips < state.settings.boot ? 0 : last && last.winners.includes(p.id) ? 1.5 : 0.9;
        }
        if (animated && old === seat.id && seat.goal > 0 && goal === 0) {
          smokeStart.setX(i, uTime.value);
          smokeStart.needsUpdate = true;
          ripple(Math.cos(seat.angle) * 0.2, Math.sin(seat.angle) * 0.2, 0.25);
        }
        seat.goal = goal;
        seat.glow = turn ? 1 : last && p && last.winners.includes(p.id) ? 1 : 0;
        seat.powder.visible = !setup || !!(p && p.on);
        moveCards(i, pose, prev && prev.phase === 'lobby' ? 0.25 + i * 0.055 : 0, !animated || resized);
      });

      const won = animated && prev && prev.round && !r && last;
      const dealt = r && (!prev || !prev.round || prev.round.n !== r.n);
      if (dealt || !live) {
        timers = [];
        if (shot === 'win') shotUntil = 0;
        gust.visible = false;
        flying.length = 0;
      }

      if (setup) { clearPot(); drawArt(HERO_ART, false); }
      else if (r) {
        const before = prev && prev.round && prev.round.n === r.n ? prev : null;
        const gained = before ? state.players.filter((p) => p.chips > before.players.find((x) => x.id === p.id).chips) : [];
        if (dealt && animated) { clearPot(); clearArt(); }
        drawArt(r.moves || [], animated);
        if (animated && (before || dealt)) {
          const ups = live.type === 'award' ? gained : [];
          if (ups.length) sweepTo(seatGroup.filter((s) => ups.some((p) => p.id === s.id)), clamp(1 - total / Math.max(1, potShown), 0, 1));
          else if (total > potShown || dealt) r.seats.forEach((st) => {
            const was = before ? before.round.seats.find((x) => x.id === st.id).paid : 0;
            if (st.paid <= was) return;
            const seat = seatGroup.find((s) => s.id === st.id);
            const hex = Rangoli.colorOf(st.id);
            tossChips(seat, st.paid - was);
            if (!before) return;
            pulse(seatPoint(seat.angle, 4), hex, st.allIn || live.raise ? 1 : 0.5);
            if (live.raise || st.allIn) [-0.9, 0.9].forEach((side) => fountain(seatPoint(seat.angle, 3.1, side * 1.4), hex));
            if (st.allIn) {
              jolt = 1;
              after(0.45, () => pulse(new THREE.Vector3(), '#FFC65C', 1.3));
              for (let k = 0; k < 8; k++) after(0.45 + k * 0.05, () => fountain(seatPoint(k * Math.PI / 4, 2.3), k % 2 ? hex : '#FFC65C'));
            }
          });
          else if (total < potShown) stackPot(total, r.moves);
        } else if (total !== potShown || !pot.length) stackPot(total, r.moves);
      } else if (won) {
        const round = state.history[state.history.length - 1];
        drawArt(round.moves || [], true);
        sweepTo(seatGroup.filter((s) => s.id !== null && last.winners.includes(s.id)));
        celebrate(last.winners, Math.log10(1 + last.pot / state.settings.boot) / 3);
      } else if (!live || !animated || prev.phase === 'setup') { clearPot(); clearArt(); }
      potShown = total;
      heat = r ? clamp(Math.log10(1 + total / state.settings.boot) / 3, 0, 1) : 0;
      hush = r && r.showdown ? 1 : 0;

      const banks = () => layBanks(setup ? [] : state.players.map((p, i) => ({ seat: i, chips: p.chips })));
      if (won) after(1.35, banks); else banks();

      if (shot !== 'win' || !shotUntil) shot = setup ? 'hero' : r && r.showdown ? 'showdown' : 'table';
      if (!shotUntil && !won) shotUntil = 0;
    }
    let potShown = 0;

    const HERO_ART = [{ kind: 'boot', ids: [1, 2, 4, 3] }, { kind: 'blind', ids: [4] }, { kind: 'chaal', ids: [2] }, { kind: 'see', ids: [3] }, { kind: 'raise', ids: [1] }, { kind: 'blind', ids: [3] }, { kind: 'chaal', ids: [5] }, { kind: 'win', ids: [2] }];

    const labelReach = (angle) => 6.05 + Math.max(0, -Math.sin(angle)) * 1.25 + Math.cos(angle) ** 2 * 0.6;
    const probe = new THREE.PerspectiveCamera();
    function tableShot() {
      const pitch = compact ? 1.02 : 0.80;
      const lift = shot === 'showdown' ? 0.93 : 1;
      probe.fov = camera.fov;
      probe.aspect = size.w / size.h;
      probe.updateProjectionMatrix();
      const padX = compact ? 6 : 84;
      const padY = compact ? 6 : 46;
      let lo = 9;
      let hi = 70;
      let mid = 0;
      const fits = (d) => {
        probe.position.set(0, Math.sin(pitch) * d, Math.cos(pitch) * d + mid);
        probe.lookAt(0, 0, mid);
        probe.updateMatrixWorld();
        let x = 0;
        let top = -1e9;
        let bottom = 1e9;
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const reach = compact ? 5.5 : labelReach(a);
          const v = tmp.p.set(Math.cos(a) * reach, 0, Math.sin(a) * reach).project(probe);
          x = Math.max(x, Math.abs(v.x) * size.w / 2);
          top = Math.max(top, v.y * size.h / 2);
          bottom = Math.min(bottom, v.y * size.h / 2);
        }
        return { ok: x + padX <= stage.w / 2 && (top - bottom) / 2 + padY <= stage.h / 2, shift: (top + bottom) / 2 };
      };
      for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (fits(m).ok) hi = m; else lo = m; }
      const { shift } = fits(hi);
      const d = hi * lift;
      return { p: [0, Math.sin(pitch) * d, Math.cos(pitch) * d], t: [0, 0, 0], ox: 0, oy: shift };
    }

    function frame(dt) {
      const t = uTime.value;
      const stacked = stage.h < size.h * 0.8;
      const away = (width) => (9.8 * size.h) / (0.6114 * width);
      if (shot === 'hero') return { p: [Math.sin(t * 0.06) * 1.6, stacked ? 5.2 : 3.3, away(Math.min(stage.w, stage.h * 0.96))], t: [0, stacked ? 2.5 : 1.75, 0], ox: 0, oy: 0 };
      if (shot === 'win') {
        const orbit = Math.sin(Math.max(0, t - dropAt) * 0.42) * 0.62;
        const d = Math.max(17.5, away(Math.min(stage.w * 1.05, stage.h * 1.35)));
        return { p: [Math.sin(orbit) * d, 4.3 + 1.1 * Math.sin(Math.max(0, t - dropAt) * 0.6), Math.cos(orbit) * d], t: [0, 4.1, 0], ox: 0, oy: 0 };
      }
      if (!tableView) tableView = tableShot();
      return tableView;
    }
    let tableView = null;

    function updateCamera(dt) {
      if (shot === 'win' && uTime.value > shotUntil) { shotUntil = 0; shot = 'table'; }
      const goal = frame(dt);
      gliding = !eye.ready || (shot !== 'hero' && (eye.p.distanceToSquared(tmp.p.fromArray(goal.p)) > 0.0004 || Math.abs(stage.y + stage.h / 2 - size.h / 2 + goal.oy - eye.oy) > 0.4));
      const k = eye.ready && !calm ? 1 - Math.exp(-dt * (shot === 'win' ? 1.7 : 2.6)) : 1;
      eye.ready = true;
      eye.p.lerp(tmp.p.fromArray(goal.p), k);
      eye.t.lerp(tmp.p.fromArray(goal.t), k);
      eye.ox = lerp(eye.ox, stage.x + stage.w / 2 - size.w / 2, k);
      eye.oy = lerp(eye.oy, stage.y + stage.h / 2 - size.h / 2 + goal.oy, k);
      pointer.sx = lerp(pointer.sx, calm ? 0 : pointer.x, 1 - Math.exp(-dt * 2.2));
      pointer.sy = lerp(pointer.sy, calm ? 0 : pointer.y, 1 - Math.exp(-dt * 2.2));
      const reach = eye.p.distanceTo(eye.t) * 0.035;
      const push = 1 - 0.022 * party.uKick.value * party.uDisco.value - 0.05 * jolt;
      camera.position.set(eye.p.x + pointer.sx * reach, eye.p.y + pointer.sy * reach * 0.5, eye.p.z).sub(eye.t).multiplyScalar(push).add(eye.t);
      camera.lookAt(eye.t);
      camera.setViewOffset(size.w, size.h, -eye.ox, -eye.oy, size.w, size.h);
      camera.updateMatrixWorld();
    }

    const screen = (v) => { v.project(camera); return { x: (v.x * 0.5 + 0.5) * size.w, y: (0.5 - v.y * 0.5) * size.h }; };

    const placed = new WeakMap();
    const place = (el, x, y) => {
      const to = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
      if (placed.get(el) === to) return;
      placed.set(el, to);
      el.style.transform = to;
    };

    function placeLabels() {
      if (!compact) {
        const spread = clamp(stage.w / stage.h / 1.5, 1, 1.26);
        labels.forEach(({ el, seat, w, h }) => {
          const at = screen(seatPoint(seat.angle, labelReach(seat.angle)).setY(0.05));
          const middle = stage.x + stage.w / 2;
          let x = clamp(middle + (at.x - middle) * spread, stage.x + w / 2 + 8, stage.x + stage.w - w / 2 - 8);
          let y = clamp(at.y, stage.y + h / 2 + 6, stage.y + stage.h - h / 2 - 6);
          const right = corner ? corner.right + 8 + w / 2 - x : 0;
          const down = corner ? corner.bottom + 2 + h / 2 - y : 0;
          if (right > 0 && down > 0) { if (right < down) x += right; else y += down; }
          place(el, x, y);
        });
      }
      if (centre) {
        const at = shot === 'win' ? { x: stage.x + stage.w / 2, y: stage.y + stage.h * 0.6 } : screen(tmp.p.set(0, 0.1, 0));
        place(centre, at.x, at.y);
      }
    }

    function bind(root, rect, isCompact) {
      const moved = rect.x !== stage.x || rect.y !== stage.y || rect.w !== stage.w || rect.h !== stage.h || compact !== isCompact;
      stage = rect;
      compact = isCompact;
      if (moved) tableView = null;
      labels = [...root.querySelectorAll('[data-seat]')].map((li) => {
        const el = li.querySelector('.plaque');
        if (compact) el.style.transform = '';
        return { el, seat: seatGroup.find((s) => s.id === Number(li.dataset.seat)), w: el.offsetWidth, h: el.offsetHeight };
      }).filter((l) => l.seat);
      centre = root.querySelector('.center-idle');
      corner = root.querySelector('.game-line')?.getBoundingClientRect();
      camera.updateMatrixWorld();
      placeLabels();
    }

    function resize(w, h, dpr) {
      stir(0.3);
      size = { w, h, dpr };
      tableView = null;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
      water.getRenderTarget().setSize(Math.round(w * dpr * 0.5), Math.round(h * dpr * 0.5));
      camera.aspect = w / h;
      grade.uniforms.uAspect.value = w / h;
      uScale.value = (h * dpr) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    }

    function animateCards() {
      cards.forEach((c, i) => {
        if (c.tween) {
          const w = c.tween;
          const t = clamp((uTime.value - w.start) / w.dur, 0, 1);
          const k = easeOut(t);
          c.p.lerpVectors(w.p, w.to.p, k);
          c.p.y += Math.sin(k * Math.PI) * w.arc;
          c.q.slerpQuaternions(w.q, w.to.q, k);
          c.s = w.late && t === 0 ? 0 : lerp(w.s, w.to.s, k);
          c.shade = lerp(w.shade, w.to.shade, k);
          if (t === 1) { c.tween = null; c.s = w.to.s; }
        }
        cardMesh.setMatrixAt(i, tmp.m.compose(c.p, c.q, tmp.s.setScalar(Math.max(c.s, 0.0001))));
        cardMesh.setColorAt(i, tmp.c.setScalar(c.shade));
      });
      cardMesh.instanceMatrix.needsUpdate = true;
      cardMesh.instanceColor.needsUpdate = true;
    }

    function tweenChip(c) {
      const w = c.tween;
      const t = clamp((uTime.value - w.start) / w.dur, 0, 1);
      const k = easeInOut(t);
      c.p.lerpVectors(w.from, w.to, k);
      c.p.y += Math.sin(k * Math.PI) * w.arc;
      if (w.swirl) {
        const a = Math.sin(k * Math.PI) * w.swirl;
        const { x, z } = c.p;
        c.p.x = x * Math.cos(a) - z * Math.sin(a);
        c.p.z = x * Math.sin(a) + z * Math.cos(a);
      }
      c.q.slerpQuaternions(w.qf, w.qt, k);
      if (t === 1) { c.tween = null; w.end(); }
    }

    // Rapier loses the table contact if a chip is put to sleep by hand, so a settled pile stops the whole simulation instead.
    let quiet = 0;
    let stepLeft = 0;
    function animateChips(dt) {
      if (physics && (quiet < 30 || uTime.value < tossedAt + 0.5) && uTime.value < tossedAt + 9) {
        stepLeft = Math.min(stepLeft + dt, 0.05);
        while (stepLeft >= 1 / 60) {
          physics.timestep = 1 / 60;
          let busy = false;
          pot.forEach(({ body }) => {
            if (!body || body.isSleeping()) return;
            const drift = body.linvel();
            const turn = body.angvel();
            if (Math.hypot(drift.x, drift.y, drift.z) > 0.09 || Math.hypot(turn.x, turn.y, turn.z) > 0.35) busy = true;
            const p = body.translation();
            const r = Math.hypot(p.x, p.z);
            if (r > 1.35 && p.y < 0.5) {
              const v = body.linvel();
              body.setLinvel({ x: v.x * 0.94 - (p.x / r) * 0.12, y: v.y, z: v.z * 0.94 - (p.z / r) * 0.12 }, true);
            }
          });
          physics.step();
          quiet = busy ? 0 : quiet + 1;
          stepLeft -= 1 / 60;
        }
      }
      for (let i = flying.length - 1; i >= 0; i--) { tweenChip(flying[i]); if (flying[i].gone) flying.splice(i, 1); }
      let n = 0;
      const put = (c) => {
        if (n >= MAX_CHIPS) return;
        potMesh.setMatrixAt(n, tmp.m.compose(c.p, c.q, tmp.s.set(1, 1, 1)));
        potMesh.setColorAt(n++, tmp.c.set(c.color));
      };
      pot.forEach((c) => {
        if (c.tween) tweenChip(c);
        else if (c.body) { c.p.copy(c.body.translation()); c.q.copy(c.body.rotation()); }
        put(c);
      });
      flying.forEach(put);
      potMesh.count = n;
      potMesh.instanceMatrix.needsUpdate = true;
      potMesh.instanceColor.needsUpdate = true;
    }

    function groundThings() {
      let n = 0;
      const put = (x, z, y, turn, across, deep, square, dark) => {
        const lift = Math.max(0, y);
        const k = dark * Math.exp(-lift * 3.2);
        if (k < 0.02 || n >= contactMax) return;
        contact.setMatrixAt(n, tmp.m.compose(tmp.p.set(x, 0, z), tmp.q.setFromEuler(tmp.e.set(0, turn, 0)), tmp.s.set(across + lift * 0.4, 1, deep + lift * 0.4)));
        contactForm.setXY(n++, square, k);
      };
      seatGroup.forEach((s) => { if (s.g.visible) put(s.g.position.x, s.g.position.z, 0, 0, 0.42, 0.42, 0, 0.8); });
      const cast = (s, x, z, y, wide, dark) => {
        const dx = x - s.wick.x;
        const dz = z - s.wick.z;
        const far = Math.hypot(dx, dz) || 1;
        const long = 0.2 + y * 0.7;
        put(x + (dx / far) * long, z + (dz / far) * long, 0, Math.atan2(dx, dz), wide, wide + long, 0, dark * Math.min(1, s.level) * smooth(2.4, 0.6, far));
      };
      bankFeet.forEach(({ at, s, y }) => {
        put(at.x, at.z, 0, 0, 0.43, 0.43, 0, 0.75);
        cast(s, at.x, at.z, y, 0.34, 0.8);
      });
      cards.forEach((c, i) => {
        if (c.s < 0.05) return;
        const s = seatGroup[Math.floor(i / 3)];
        if (i % 3 === 1 && c.p.y > 0.15 && c.p.y < 0.6) cast(s, c.p.x, c.p.z, c.p.y, 0.62, 0.8);
        put(c.p.x, c.p.z, c.p.y - 0.02, Math.PI / 2 - seatGroup[Math.floor(i / 3)].angle, 0.5 * c.s, 0.62 * c.s, 1, 0.5);
      });
      pot.forEach((c) => { if (c.p.y < 1) put(c.p.x, c.p.z, c.p.y - CHIP.h / 2, 0, 0.4, 0.4, 0, 0.6); });
      contact.count = n;
      contact.instanceMatrix.needsUpdate = true;
      contactForm.needsUpdate = true;
    }

    function animateLamps(dt) {
      const t = uTime.value;
      seatGroup.forEach((s, i) => {
        s.level += (s.goal - s.level) * (1 - Math.exp(-dt * (s.goal > s.level ? 5 : 9)));
        if (s.goal === 0 && s.level < 0.02) s.level = 0;
        const flick = 0.9 + 0.1 * Math.sin(t * 11 + s.seed * 40) * Math.sin(t * 7.3 + s.seed * 90);
        s.light.intensity = Math.min(1, s.level) * 4.2 * flick * Math.min(1, 5 / (current ? current.count : 5));
        s.powder.material.emissiveIntensity += ((s.glow ? 0.34 + 0.12 * Math.sin(t * 2.6) : 0.1) - s.powder.material.emissiveIntensity) * 0.1;
        lampFlames.data.setXYZW(i, 0.36 + 0.24 * Math.min(1.6, s.level), s.seed, s.g.visible ? Math.min(0.85, s.level * 0.95) : 0, 0);
      });
      lampFlames.data.needsUpdate = true;
      floaters.forEach((f, i) => {
        const a = f.a + t * f.w;
        const y = WATER + 0.01 + Math.sin(t * 0.9 + f.bob) * 0.022;
        const x = Math.cos(a) * f.r;
        const z = Math.sin(a) * f.r;
        drift.pos.setXYZ(i, x, y + 0.09, z);
        bowls.setMatrixAt(i, tmp.m.compose(tmp.p.set(x, y, z), tmp.q.setFromEuler(tmp.e.set(Math.sin(t + f.bob) * 0.04, a, 0)), tmp.s.setScalar(f.size * 2.3)));
      });
      lanterns.forEach((l, i) => {
        const y = (l.y + t * l.v) % 46;
        drift.pos.setXYZ(FLOATERS + i, Math.cos(l.a) * l.r + Math.sin(t * 0.2 + l.sway) * 1.5, y, Math.sin(l.a) * l.r);
        drift.data.setZ(FLOATERS + i, 0.75 * smooth(0, 5, y) * smooth(46, 34, y));
      });
      drift.pos.needsUpdate = true;
      drift.data.needsUpdate = true;
      bowls.instanceMatrix.needsUpdate = true;
    }

    function dance(dt) {
      const t = uTime.value;
      const on = shot === 'win' && t >= dropAt;
      const goal = on ? 1 : shot === 'win' ? 0 : calm ? 0 : hush ? 0.3 : shot === 'hero' ? 0.16 : 0;
      const level = party.uDisco.value + (goal - party.uDisco.value) * (1 - Math.exp(-dt * (on ? 9 : 2.4)));
      party.uDisco.value = level < 0.002 ? 0 : level;
      const beat = beatClock() ?? (t - dropAt) * 2;
      party.uBeat.value = on ? Math.max(0, beat) : t * 2;
      party.uKick.value = on ? Math.exp(-3.6 * (party.uBeat.value % 1)) : 0;
      party.uSpin.value += dt * (0.16 + 0.34 * party.uDisco.value);
      party.uHeat.value += (heat - party.uHeat.value) * (1 - Math.exp(-dt * 1.2));
      jolt *= Math.exp(-dt * 3.2);
      party.uRipe.value = party.uPulse.value.some((p) => t - p.z < 3) ? 1 : 0;

      const showing = shot === 'win' && t > dropAt - DROP + 0.3;
      drop += ((showing ? 1 : 0) - drop) * (1 - Math.exp(-dt * (showing ? 2.6 : 3.4)));
      rig.visible = drop > 0.01;
      rig.position.set(0, BALL.y + 11 * (1 - drop), BALL.z);
      ball.rotation.y = -party.uSpin.value;
      party.uBall.value.copy(rig.visible ? rig.position : tmp.p.set(0, BALL.y, BALL.z));

      const bright = shot === 'win' || party.uDisco.value > 0.32;
      beams.visible = confetti.visible = floor.visible = bright && party.uDisco.value > 0.02;
      confettiUniforms.uAge.value += dt;
      floorUniforms.uOpen.value = on ? Math.min(6, (t - dropAt) * 7) : floorUniforms.uOpen.value;
      const dim = shot === 'win' ? (on ? 0.4 : 0.02) : 1;
      house += (dim - house) * (1 - Math.exp(-dt * 3));
      key.intensity = 400 * house;
      grade.uniforms.uExposure.value = 1.12 * (shot === 'win' ? 0.5 + 0.6 * Math.min(1, house) + 0.12 * party.uKick.value : 0.5 + 0.5 * house);
      scene.environmentIntensity = 0.55 * (0.35 + 0.65 * house);
      stone.material.envMapIntensity = scene.environmentIntensity * 0.36;
      bankMesh.position.y = on ? Math.abs(Math.sin(party.uBeat.value * Math.PI)) * 0.13 : 0;

      const bar = party.uBeat.value % 16;
      const mandala = on && bar >= 8 && bar < 12 ? Math.min(1, (bar - 8) * 1.6, (12 - bar) * 1.6) : 0;
      grade.uniforms.uMandala.value = mandala;
      grade.uniforms.uVivid.value = shot === 'win' ? party.uDisco.value : 0;
      bloom.strength = 0.36 - 0.12 * grade.uniforms.uVivid.value;
      grade.uniforms.uTurn.value = t * 0.35;
      grade.uniforms.uSplit.value = 0.045 * jolt + 0.007 * party.uKick.value * party.uDisco.value;
      const focus = tmp.p.set(0, BALL.y, BALL.z).project(camera);
      grade.uniforms.uFocus.value.set(focus.x * 0.5 + 0.5, focus.y * 0.5 + 0.5);
    }
    let warmed = false;
    let drop = 0;
    let house = 1;

    function tick(elapsed) {
      const dt = calm ? elapsed * 0.3 : elapsed;
      uTime.value += dt;
      grade.uniforms.uTime.value = uTime.value;
      const due = timers.filter((x) => x.at <= uTime.value);
      timers = timers.filter((x) => x.at > uTime.value);
      due.forEach((x) => x.fn());

      if (shot === 'hero' && !calm && uTime.value > nextIdleBurst) {
        nextIdleBurst = uTime.value + 4.5 + rnd() * 5;
        launch((rnd() - 0.5) * 60, 13 + rnd() * 9, -40 - rnd() * 16, SKY_TINTS[(rnd() * 7) | 0]);
      }
      heroMix += ((shot === 'hero' ? 1 : 0) - heroMix) * (calm ? 1 : 1 - Math.exp(-dt * 3.4));
      dance(dt);
      const aces = shot === 'win' ? party.uDisco.value : 0;
      hero.visible = heroMix > 0.01 || aces > 0.02;
      hero.rotation.set(aces > 0.02 ? 0 : -0.06, aces > 0.02 ? 0 : Math.sin(uTime.value * 0.45) * 0.2, 0);
      hero.children.forEach((card) => {
        const { k } = card.userData;
        const t = uTime.value;
        if (aces > 0.02) {
          const a = t * 0.9 + k * 2.094;
          card.position.set(Math.sin(a) * 3.5, BALL.y - 0.1 + Math.sin(party.uBeat.value * Math.PI + k) * 0.3, BALL.z + Math.cos(a) * 3.5);
          card.rotation.set(0.1, t * 2.2 + k, Math.sin(t * 1.7 + k) * 0.25);
          card.scale.setScalar(1.7 * aces);
          return;
        }
        card.position.set(k * 1.0, 1.05 + 1.0 * heroMix - Math.abs(k) * 0.12 + Math.sin(t * 0.9 + k * 0.7) * 0.05, 0.2 + k * 0.075);
        card.rotation.set(0, Math.PI + (1 - heroMix) * 7, k * 0.17);
        card.scale.setScalar(2.35 * Math.max(0.001, heroMix));
      });

      flash.multiplyScalar(Math.exp(-dt * 2.6));
      burstLight.intensity *= Math.exp(-dt * 3);
      if (gust.visible) {
        gustUniforms.uAge.value += dt;
        if (gustUniforms.uAge.value > 6.5) gust.visible = false;
      }
      artUniforms.uReveal.value = Math.min(1, artUniforms.uReveal.value + dt / 0.85);
      artUniforms.uFade.value += (artFade - artUniforms.uFade.value) * (1 - Math.exp(-dt * 5));
      artRadius += (artGoal - artRadius) * (1 - Math.exp(-dt * 4));
      art.visible = artUniforms.uFade.value > 0.01;
      art.scale.setScalar(Math.max(0.01, artRadius));

      const was = busy;
      busy = isBusy();
      frames++;
      animateLamps(dt);
      if (busy || was) {
        animateCards();
        animateChips(dt);
        groundThings();
        renderer.shadowMap.needsUpdate = true;
      }
      updateCamera(dt);
      placeLabels();
      if (!warmed) [beams, confetti, floor, rig, gust].forEach((x) => { x.visible = true; });
      composer.render(dt);
      if (!warmed) gust.visible = false;
      warmed = true;
    }

    return {
      tick,
      sync,
      bind,
      resize,
      loadPhysics,
      renderer,
      camera,
      // Frames a second worth drawing now: full speed while something moves, less for the hero, few when only flames flicker.
      rate: () => (shot !== 'hero' && isBusy() ? 60 : shot === 'hero' || Math.abs(pointer.x - pointer.sx) + Math.abs(pointer.y - pointer.sy) > 0.02 ? 30 : 20),
      look(x, y) { pointer.x = x; pointer.y = y; },
      isCinematic: () => shot === 'win',
      isParty: () => shot === 'win' && uTime.value >= dropAt,
      set beatClock(fn) { beatClock = fn; },
      skip() { if (shot === 'win') shotUntil = 0; },
      set onBoom(fn) { onBoom = fn; },
      set calm(value) { calm = value; },
      stats: () => ({ pot: pot.length, flying: flying.length, awake: physics && quiet < 30 && uTime.value < tossedAt + 9 ? pot.length : 0, far: Math.max(0, ...pot.map((c) => Math.hypot(c.p.x, c.p.z))), low: Math.min(1, ...pot.map((c) => c.p.y)), calls: renderer.info.render.calls }),
      dispose() { composer.dispose(); renderer.dispose(); },
    };
  }

  return { create };
})();

if (typeof module !== 'undefined') module.exports = World;
