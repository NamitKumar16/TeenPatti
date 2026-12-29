const Shaders = (() => {
  const NOISE = `
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.3) * 0.28 + noise(p * 4.3 + 1.7) * 0.17; }
  `;

  const PARTY = `
    uniform float uRipe, uDisco, uBeat, uKick, uSpin, uHeat, uNow; uniform vec3 uBall; uniform vec4 uPulse[4]; uniform vec3 uPulseTint[4];
    float chance(vec2 p) { p = fract(p * vec2(127.13, 311.71)); p += dot(p, p + 34.51); return fract(p.x * p.y); }
    vec3 neon(float h) { return pow(clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0), vec3(1.4)) * vec3(1.0, 0.75, 1.1) + 0.02; }
    vec3 flecks(vec3 w) {
      vec3 d = normalize(w - uBall);
      float lat = asin(clamp(d.y, -1.0, 1.0)) * 13.0;
      float row = floor(lat);
      float cols = max(5.0, floor(cos((row + 0.5) / 13.0) * 46.0));
      float lon = fract((atan(d.z, d.x) + uSpin) / 6.28318) * cols;
      float r = chance(vec2(floor(lon), row + 40.0));
      vec2 q = vec2(fract(lon), fract(lat)) - 0.5;
      return neon(r * 7.0) * step(0.42, r) * smoothstep(0.36, 0.16, max(abs(q.x), abs(q.y)) * 0.6 + length(q) * 0.4);
    }
    vec3 pulses(vec3 w) {
      vec3 sum = vec3(0.0);
      if (uRipe < 0.5) return sum;
      for (int i = 0; i < 4; i++) {
        float age = uNow - uPulse[i].z;
        if (age < 0.0 || age > 3.0) continue;
        float front = length(w.xz - uPulse[i].xy) - age * 7.5;
        sum += uPulseTint[i] * (exp(-front * front * 5.0) + 0.35 * exp(-abs(front + 0.9) * 2.0) * step(front, 0.0)) * exp(-age * 1.5) * uPulse[i].w;
      }
      return sum;
    }
    vec3 partyLight(vec3 w) {
      vec3 sum = pulses(w);
      if (uDisco > 0.01) sum += flecks(w) * uDisco * (0.55 + 0.75 * uKick);
      return sum;
    }
  `;

  const sky = {
    vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uFlash; varying vec3 vDir;
      ${NOISE}
      ${PARTY}
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 col = mix(vec3(0.004, 0.026, 0.044), vec3(0.0008, 0.004, 0.012), smoothstep(0.0, 0.5, h));
        col += vec3(0.115, 0.040, 0.014) * exp(-h * 15.0);
        float ang = atan(d.z, d.x);
        float haze = fbm(vec2(ang * 3.0, h * 7.0 - uTime * 0.008));
        col += vec3(0.008, 0.018, 0.026) * haze * exp(-h * 3.5);
        vec2 cell = vec2(ang * 95.0, d.y * 120.0);
        vec2 id = floor(cell);
        float r = hash(id);
        vec2 q = fract(cell) - 0.5 - (vec2(hash(id + 3.1), hash(id + 9.7)) - 0.5) * 0.6;
        float twinkle = 0.65 + 0.35 * sin(uTime * (1.0 + r * 3.0) + r * 60.0);
        col += vec3(0.85, 0.92, 1.0) * step(0.86, r) * step(-0.3, cameraPosition.y) * pow(smoothstep(0.17, 0.0, length(q * vec2(max(0.3, 1.0 - h) * 1.25, 1.0))), 2.0) * twinkle * smoothstep(0.06, 0.3, h) * (r - 0.84) * 6.0;
        col += uFlash * (0.25 + 0.75 * haze) * exp(-h * 1.6);
        float glow = max(uHeat, uDisco);
        if (glow > 0.01) {
          float fold = ang * 3.0 + 1.4 * noise(vec2(ang * 2.0 + uTime * 0.07, uTime * 0.05));
          float curtain = pow(noise(vec2(fold * 2.6, uTime * 0.12)), 2.0) * (0.6 + 0.4 * noise(vec2(fold * 26.0, uTime * 0.5)));
          vec3 tint = mix(vec3(0.05, 0.75, 0.62), vec3(0.95, 0.12, 0.55), smoothstep(0.12, 0.6, h + 0.2 * sin(fold)));
          col += tint * curtain * smoothstep(0.03, 0.2, h) * smoothstep(0.95, 0.25, h) * glow * 0.5;
        }
        if (uDisco > 0.3) {
          float bars = 236.0;
          float at = fract(ang / 6.28318) * bars;
          float bar = floor(at);
          float beat = floor(uBeat * 2.0);
          float now = mix(chance(vec2(bar, beat)), chance(vec2(bar, beat + 1.0)), smoothstep(0.0, 1.0, fract(uBeat * 2.0)));
          float level = (0.05 + 0.21 * now * now) * (0.7 + 0.3 * uKick) * uDisco;
          float led = step(0.16, fract(at)) * step(0.22, fract(h * 120.0));
          col += neon(bar / bars * 4.0 + uBeat * 0.03) * led * step(h, level) * smoothstep(0.3, 0.55, uDisco) * step(0.001, d.y) * (0.16 + 0.75 * smoothstep(0.0, 0.26, h));
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  };

  const water = {
    name: 'NightWater',
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 }, uRipple: { value: null }, uFlash: { value: null } },
    vertexShader: `
      uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWorld;
      void main() {
        vUv = textureMatrix * vec4(position, 1.0);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float uTime; uniform vec4 uRipple[4]; uniform vec3 uFlash;
      varying vec4 vUv; varying vec3 vWorld;
      ${NOISE}
      ${PARTY}
      float swell(vec2 p) {
        float h = fbm(p * 0.55 + vec2(uTime * 0.10, uTime * 0.06)) + 0.5 * noise(p * 1.9 - vec2(uTime * 0.22, uTime * 0.13));
        for (int i = 0; i < 4; i++) {
          float age = uTime - uRipple[i].z;
          if (age < 0.0 || age > 7.0) continue;
          float r = length(p - uRipple[i].xy);
          float front = r - age * 3.4 - 5.6;
          h += sin(front * 4.2) * exp(-front * front * 0.32) * exp(-age * 0.55) * uRipple[i].w;
        }
        return h;
      }
      void main() {
        vec2 p = vWorld.xz;
        float dist = distance(cameraPosition, vWorld);
        float e = 0.06;
        float h = swell(p);
        vec2 grad = vec2(swell(p + vec2(e, 0.0)) - h, swell(p + vec2(0.0, e)) - h) / e;
        grad *= 1.0 / (1.0 + dist * 0.035);
        vec2 uv = vUv.xy / vUv.w;
        vec2 bend = grad * vec2(0.0055, 0.020);
        vec3 refl = vec3(0.0);
        float jitter = hash(gl_FragCoord.xy + fract(uTime)) - 0.5;
        float reachY = 0.014 + 0.030 * smoothstep(60.0, 8.0, dist);
        for (int i = 0; i < 9; i++) {
          float k = (float(i) - 4.0 + jitter) / 4.0;
          refl += texture2D(tDiffuse, uv + bend * (1.0 + 0.6 * k) + vec2(0.0, k * reachY)).rgb;
        }
        refl /= 9.0;
        refl = mix(refl, min(refl, vec3(1.1)) * 0.6, uDisco);
        refl *= 1.0 + 2.2 * (1.0 - 0.85 * uDisco) * smoothstep(0.02, 0.5, refl.r - refl.b * 0.5);
        vec3 view = normalize(cameraPosition - vWorld);
        vec3 n = normalize(vec3(-grad.x * 0.22, 1.0, -grad.y * 0.22));
        float fres = 0.30 + 0.70 * pow(1.0 - max(dot(view, n), 0.0), 3.0);
        vec3 deep = vec3(0.0006, 0.005, 0.008) + vec3(0.001, 0.007, 0.010) * h;
        vec3 col = deep + refl * fres;
        float shore = smoothstep(8.2, 5.4, length(p));
        col += vec3(0.075, 0.026, 0.012) * shore * (0.45 + 0.55 * h);
        col += uFlash * 0.05 * h;
        col += partyLight(vWorld + vec3(grad.x, 0.0, grad.y) * 0.5) * (0.10 + 0.22 * h) * smoothstep(60.0, 12.0, length(p));
        gl_FragColor = vec4(col, 1.0);
      }`,
  };

  const flame = {
    vertexShader: `
      attribute vec3 iPos; attribute vec4 iData;
      varying vec2 vP; varying vec4 vData;
      void main() {
        vP = position.xy; vData = iData;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = normalize(mix(vec3(0.0, 1.0, 0.0), vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), 0.45));
        vec3 w = iPos + (right * position.x + up * position.y) * iData.x;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        if (iData.z < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime; varying vec2 vP; varying vec4 vData;
      ${NOISE}
      void main() {
        float seed = vData.y, level = vData.z;
        vec3 col;
        if (vData.w > 0.5) {
          if (cameraPosition.y < -8.0) discard;
          vec2 q = vP - vec2(0.0, 0.5);
          float w = 0.34 + 0.10 * smoothstep(-0.5, 0.4, q.y);
          float body = smoothstep(w, w - 0.05, abs(q.x)) * smoothstep(-0.46, -0.42, q.y) * smoothstep(0.52, 0.36, q.y + q.x * q.x);
          float lit = exp(-3.0 * length(q - vec2(0.0, -0.34))) * 2.2 + 0.35;
          col = vec3(1.0, 0.42, 0.10) * body * lit + vec3(1.0, 0.35, 0.08) * 0.10 * exp(-4.0 * dot(q, q));
        } else {
          float y = vP.y;
          float flick = 0.88 + 0.24 * noise(vec2(uTime * 5.0 + seed * 9.0, seed * 31.0));
          float sway = (noise(vec2(y * 1.7 - uTime * 1.9, seed * 17.0 + uTime * 0.4)) - 0.5) * 0.55 * smoothstep(0.05, 1.0, y);
          float t = clamp(y / flick, 0.0, 1.0);
          float w = 0.62 * pow(t, 0.55) * pow(1.0 - t, 0.85) + 0.001;
          float d = abs(vP.x + sway) / w;
          float body = smoothstep(1.0, 0.35, d) * step(0.0, y) * step(y, flick);
          float core = smoothstep(0.75, 0.0, d) * smoothstep(1.0, 0.25, t);
          col = mix(vec3(1.0, 0.20, 0.02), vec3(1.0, 0.72, 0.26), core) * body * (1.5 + 2.6 * core);
          col += vec3(0.05, 0.16, 0.55) * smoothstep(0.22, 0.0, t) * body;
          float halo = length((vP - vec2(0.0, 0.32)) * vec2(1.0, 0.8));
          col += vec3(1.0, 0.40, 0.09) * 0.20 * exp(-3.4 * halo) * smoothstep(1.35, 0.6, halo);
          col *= flick;
        }
        gl_FragColor = vec4(col * level, 1.0);
      }`,
  };

  const smoke = {
    vertexShader: `
      attribute vec3 iPos; attribute float iStart; uniform float uTime;
      varying vec2 vP; varying float vAge; varying float vSeed;
      void main() {
        vP = position.xy; vAge = uTime - iStart; vSeed = iPos.x * 3.1 + iPos.z;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 w = iPos + right * position.x * 0.8 + vec3(0.0, position.y * 2.6, 0.0);
        gl_Position = (vAge < 0.0 || vAge > 5.0) ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime; varying vec2 vP; varying float vAge; varying float vSeed;
      ${NOISE}
      void main() {
        float y = vP.y;
        float drift = (noise(vec2(y * 2.4 - uTime * 0.7, vSeed)) - 0.5) * 1.3 * y;
        float w = 0.05 + 0.32 * y;
        float d = abs(vP.x + drift) / w;
        float a = exp(-d * d * 2.2) * smoothstep(0.0, 0.06, y) * smoothstep(1.0, 0.35, y) * smoothstep(vAge * 0.8, vAge * 0.8 - 0.35, y);
        a *= 0.55 + 0.6 * fbm(vec2(vP.x * 3.0 + vSeed, y * 5.0 - uTime * 1.1));
        a *= smoothstep(5.0, 2.0, vAge) * 0.55;
        gl_FragColor = vec4(vec3(0.42, 0.47, 0.52), a);
      }`,
  };

  const fireworks = {
    vertexShader: `
      attribute vec3 aDir; attribute vec3 aSeed;
      uniform float uTime, uScale; uniform vec4 uBurst[BURSTS]; uniform vec3 uTint[BURSTS]; uniform float uKind[BURSTS]; uniform float uCrowd;
      varying vec3 vCol; varying float vFade;
      vec2 leaf(float u) { float t = u * 6.28318; float s = sin(t); return vec2(16.0 * s * s * s, 13.0 * cos(t) - 5.0 * cos(2.0 * t) - 2.0 * cos(3.0 * t) - cos(4.0 * t)) / 16.0; }
      vec2 stem(float u) { float t = u * 3.0; return t < 1.0 ? mix(vec2(0.0, -0.35), vec2(-0.4, -1.1), t) : t < 2.0 ? mix(vec2(-0.4, -1.1), vec2(0.4, -1.1), t - 1.0) : mix(vec2(0.4, -1.1), vec2(0.0, -0.35), t - 2.0); }
      vec2 suit(float kind, float u) {
        if (kind < 1.5) return leaf(u);
        if (kind < 2.5) return u < 0.78 ? leaf(u / 0.78) * vec2(1.0, -1.0) + vec2(0.0, 0.12) : stem((u - 0.78) / 0.22);
        if (kind < 3.5) { float t = fract(u) * 4.0; vec2 a = vec2(0.78 * (1.0 - fract(t)), 1.08 * fract(t)); return t < 1.0 ? a : t < 2.0 ? a * vec2(-1.0, 1.0) : t < 3.0 ? -a : a * vec2(1.0, -1.0); }
        if (u > 0.8) return stem((u - 0.8) / 0.2);
        float k = floor(u / 0.8 * 3.0); float t = fract(u / 0.8 * 3.0) * 6.28318;
        return (k < 0.5 ? vec2(0.0, 0.58) : k < 1.5 ? vec2(-0.5, -0.12) : vec2(0.5, -0.12)) + 0.44 * vec2(cos(t), sin(t));
      }
      void main() {
        int b = int(aSeed.x + 0.5);
        vec4 burst = uBurst[b];
        float age = uTime - burst.w;
        vFade = 0.0; vCol = uTint[b];
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = 0.0;
        if (age < -1.1 || age > 3.4) return;
        vec3 p; float size;
        float kind = uKind[b];
        if (kind > 4.5) {
          float born = aSeed.z * 1.5;
          float t = age - born;
          float life = 0.7 + aSeed.y * 0.75;
          if (t < 0.0 || t > life) return;
          float spread = 0.55 + 0.35 * aSeed.y;
          p = burst.xyz + vec3(aDir.x * spread * t * 1.5, (4.4 + 2.6 * aSeed.y) * t - 4.6 * t * t, aDir.z * spread * t * 1.5);
          vFade = smoothstep(life, life * 0.3, t) * smoothstep(1.7, 1.2, born) * mix(0.8, 0.32, uCrowd);
          vCol = mix(vec3(1.0, 0.86, 0.55), vCol, smoothstep(0.1, 0.8, t / life));
          size = 0.055 + 0.05 * aSeed.y;
        } else if (kind > 0.5 && age >= 0.0) {
          vec2 at = suit(kind, aSeed.y) * (0.95 + 0.1 * aSeed.z) + aDir.xy * 0.03;
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          p = burst.xyz + (right * at.x + vec3(0.0, at.y, 0.0)) * 4.3 * (1.0 - exp(-3.2 * age));
          p.y -= 0.16 * age * age;
          vFade = smoothstep(2.7, 1.3, age) * smoothstep(0.02, 0.2, age) * mix(1.0, 0.55 + 0.45 * sin(uTime * 30.0 + aSeed.z * 90.0), smoothstep(0.9, 1.8, age));
          vCol = mix(vec3(1.0, 0.94, 0.8), vCol * 1.25, smoothstep(0.0, 0.4, age));
          size = 0.23;
        } else if (age < 0.0) {
          float k = age / 1.1 + 1.0 - aSeed.y * 0.16;
          if (aSeed.z > 0.12 || k < 0.0) return;
          p = vec3(burst.x + sin(k * 9.0) * 0.12, mix(0.0, burst.y, 1.0 - pow(1.0 - k, 2.0)), burst.z);
          vFade = (1.0 - aSeed.y) * 0.9; vCol = vec3(1.0, 0.72, 0.36); size = 0.16;
        } else {
          float willow = step(0.5, fract(burst.x * 7.31));
          float drag = mix(1.7, 1.15, willow);
          float speed = mix(9.5, 7.0, willow) * mix(0.82 + 0.18 * aSeed.y, 0.25 + 0.75 * aSeed.y, willow);
          p = burst.xyz + aDir * speed * (1.0 - exp(-drag * age)) / drag;
          p.y -= mix(0.55, 1.15, willow) * age * age;
          float life = mix(2.1, 3.2, willow) * (0.7 + 0.3 * aSeed.z);
          vFade = smoothstep(life, life * 0.35, age);
          float glitter = 0.55 + 0.45 * sin(uTime * 32.0 + aSeed.z * 90.0);
          vFade *= mix(1.0, glitter, smoothstep(0.5, 1.6, age));
          vCol = mix(vec3(1.0, 0.94, 0.8), mix(vCol, vec3(1.0, 0.62, 0.22), willow * 0.75), smoothstep(0.0, 0.45, age));
          size = 0.21; vFade *= smoothstep(0.02, 0.34, age);
        }
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = max(1.5, size * uScale / -mv.z);
      }`,
    fragmentShader: `
      varying vec3 vCol; varying float vFade;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(vCol * vFade * (exp(-d * d * 5.0) * 3.2), 1.0);
      }`,
  };

  const gust = {
    vertexShader: `
      attribute vec3 aColor; attribute vec3 aSeed;
      uniform float uAge, uScale; uniform vec3 uTarget;
      varying vec3 vCol; varying float vFade;
      vec3 curl(vec3 p) { return vec3(sin(p.y * 1.7 + p.z * 1.1) + cos(p.z * 2.3), sin(p.z * 1.9 + p.x * 1.3) * 0.6, sin(p.x * 1.5 + p.y * 2.1) + cos(p.y * 1.2 + p.x)); }
      void main() {
        vec3 p = position;
        float r = length(p.xz);
        float age = uAge - r * 0.20 - aSeed.x * 0.16;
        vCol = aColor;
        vFade = uAge < 0.0 ? 0.0 : smoothstep(4.6, 1.9, age + aSeed.y * 0.8) * step(0.0, uAge);
        if (age > 0.0) {
          float t = age;
          float loose = smoothstep(0.4, 3.2, t);
          float spin = t * t * (0.62 - r * 0.10) + t * (aSeed.y - 0.5) * 0.35 * loose;
          float c = cos(spin), s = sin(spin);
          p.xz = mat2(c, -s, s, c) * p.xz * (1.0 + 0.10 * t * t);
          p.y += t * t * (0.20 + 0.10 * sin(atan(position.z, position.x) * 3.0 + r * 1.6)) + (aSeed.y * aSeed.y) * 1.6 * loose * t * 0.5;
          p += curl(vec3(p.x * 0.55, t * 0.8, p.z * 0.55)) * 0.30 * t * loose;
          p += (aSeed - 0.5) * 0.34 * t * loose;
          p += uTarget * 0.16 * t * t;
        }
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((0.012 + 0.020 * aSeed.z * aSeed.z) * uScale / -mv.z, 1.0, 9.0);
        if (vFade <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vCol; varying float vFade;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.2, d) * vFade;
        gl_FragColor = vec4(vCol * 1.35, a * 0.72);
      }`,
  };

  const grade = {
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uExposure: { value: 1.12 }, uSplit: { value: 0 }, uMandala: { value: 0 }, uTurn: { value: 0 }, uAspect: { value: 1 }, uVivid: { value: 0 }, uFocus: { value: null } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float uTime, uExposure, uSplit, uMandala, uTurn, uAspect, uVivid; uniform vec2 uFocus; varying vec2 vUv;
      ${NOISE}
      vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      void main() {
        vec2 c = vUv - 0.5;
        vec2 at = vUv;
        if (uMandala > 0.001) {
          vec2 q = (vUv - uFocus) * vec2(uAspect, 1.0);
          float far = length(q);
          float slice = 6.28318 / 12.0;
          float a = abs(mod(atan(q.y, q.x) + uTurn, slice) - slice * 0.5) + 1.5708 - uTurn * 0.35;
          vec2 k = uFocus + vec2(cos(a), sin(a)) * far * 0.8 / vec2(uAspect, 1.0);
          k = 1.0 - abs(1.0 - mod(k, 2.0));
          at = mix(at, k, step(far, uMandala * 1.3 * max(uAspect, 1.0)));
        }
        vec2 off = c * uSplit;
        vec3 col = vec3(texture2D(tDiffuse, at + off).r, texture2D(tDiffuse, at).g, texture2D(tDiffuse, at - off).b);
        col = max(vec3(0.0), mix(vec3(dot(col, vec3(0.3, 0.55, 0.15))), col, 1.0 + 0.22 * uVivid) - 0.022 * uVivid);
        col *= uExposure * (1.0 - dot(c, c) * 0.75);
        col = aces(col);
        col = mix(col * 12.92, 1.055 * pow(col, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));
        col += (hash(vUv * 913.0 + fract(uTime) * 17.0) - 0.5) * 0.022;
        gl_FragColor = vec4(col, 1.0);
      }`,
  };

  const mirror = {
    vertexShader: `
      attribute vec3 aFacet; varying vec3 vN; varying vec3 vW; varying float vSeed;
      void main() {
        vN = normalize(mat3(modelMatrix) * aFacet); vSeed = fract(dot(aFacet, vec3(41.3, 17.7, 63.1)));
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      varying vec3 vN; varying vec3 vW; varying float vSeed;
      ${NOISE}
      ${PARTY}
      void main() {
        vec3 view = normalize(vW - cameraPosition);
        vec3 n = normalize(vN + (vec3(vSeed, fract(vSeed * 7.1), fract(vSeed * 13.7)) - 0.5) * 0.10);
        vec3 r = reflect(view, n);
        vec3 col = mix(vec3(0.05, 0.06, 0.09), vec3(0.22, 0.26, 0.34), smoothstep(-0.6, 0.9, r.y));
        col += vec3(0.9, 0.42, 0.12) * smoothstep(0.16, 0.0, abs(r.y + 0.12)) * 0.7;
        for (int i = 0; i < 7; i++) {
          float k = float(i);
          float a = k * 0.8976 + uBeat * 0.10;
          vec3 lamp = normalize(vec3(cos(a), 0.25 + 0.6 * sin(k * 2.4), sin(a)));
          float hit = max(dot(r, lamp), 0.0);
          col += neon(k / 7.0 + 0.05) * (pow(hit, 26.0) * 2.6 + pow(hit, 5.0) * 0.22);
        }
        float spark = step(0.965, chance(vec2(vSeed, floor(uBeat * 2.0) * 0.137)));
        col += vec3(1.0, 0.95, 0.85) * spark * (1.5 + 3.0 * uKick);
        gl_FragColor = vec4(col * (0.55 + 0.45 * uDisco + 0.25 * uKick), 1.0);
      }`,
  };

  const beams = {
    vertexShader: `
      attribute vec4 aBeam; varying vec2 vP; varying vec3 vCol; varying float vSoft;
      ${PARTY}
      void main() {
        float seed = aBeam.y; vec3 from; vec3 dir; float width; float len;
        float sway = uBeat * 0.7854;
        if (aBeam.z < 0.5) {
          float a = aBeam.x * 6.28318 - uSpin; float tilt = -0.95 + 1.5 * seed;
          from = uBall; dir = normalize(vec3(cos(a), tilt, sin(a))); width = 0.30; len = 17.0;
          vCol = neon(seed * 5.0 + floor(uBeat * 0.25) * 0.17) * 0.11; vSoft = 1.0;
        } else {
          float a = 3.66 + aBeam.x * 5.10 + 0.0;
          from = vec3(cos(a) * 14.0, -0.5, sin(a) * 14.0);
          float fan = (seed - 0.5) * 1.5 + 0.55 * sin(sway + aBeam.x * 9.0);
          vec3 side = vec3(-sin(a), 0.0, cos(a));
          dir = normalize(vec3(0.0, 0.85 + 0.35 * sin(sway * 0.5 + aBeam.x * 5.0), 0.0) + side * fan + vec3(-cos(a), 0.0, -sin(a)) * 0.12);
          width = 0.055; len = 46.0;
          vCol = neon(aBeam.x * 2.0 + floor(uBeat * 0.5) * 0.19) * (0.45 + 0.7 * uKick); vSoft = 0.0;
        }
        vP = position.xy;
        vec3 at = from + dir * position.y * len;
        vec3 across = normalize(cross(dir, cameraPosition - at));
        at += across * position.x * width * (1.0 + position.y * (vSoft > 0.5 ? 7.0 : 1.5));
        gl_Position = uDisco < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vP; varying vec3 vCol; varying float vSoft;
      ${PARTY}
      void main() {
        float d = abs(vP.x);
        float a = mix(exp(-d * d * 60.0) * 1.8 + exp(-d * d * 7.0) * 0.30, exp(-d * d * 5.0), vSoft) * smoothstep(1.0, 0.75, d);
        a *= pow(max(0.0, 1.0 - vP.y), vSoft > 0.5 ? 1.6 : 1.0) * smoothstep(0.0, 0.03, vP.y);
        gl_FragColor = vec4(vCol * a * uDisco, 1.0);
      }`,
  };

  const floor = {
    vertexShader: `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float uOpen; varying vec3 vW;
      ${PARTY}
      void main() {
        float r = length(vW.xz);
        float ring = floor(r / 0.62);
        float n = ring < 0.5 ? 1.0 : ring * 8.0;
        float at = fract(atan(vW.z, vW.x) / 6.28318 + ring * 0.013) * n;
        vec2 id = vec2(floor(at), ring);
        vec2 q = vec2((fract(at) - 0.5) * min(6.28318 * r / n, 9.0), (fract(r / 0.62) - 0.5) * 0.62);
        float half_ = 3.14159 * r / n;
        float edge = ring < 0.5 ? smoothstep(0.60, 0.54, r) : smoothstep(0.02, 0.05, half_ - abs(q.x)) * smoothstep(0.02, 0.05, 0.31 - abs(q.y));
        float beat = floor(uBeat);
        float lit = step(0.42, chance(id * 0.37 + beat * 0.071));
        float wave = 0.5 + 0.5 * sin(ring * 1.2 - uBeat * 3.14159);
        vec3 col = neon(chance(id + 3.0) * 0.35 + ring * 0.09 + beat * 0.13) * (lit * (0.30 + 0.75 * uKick) + 0.10 + 0.22 * wave * wave);
        col *= edge * (0.75 + 0.25 * smoothstep(0.3, 0.0, length(q)));
        gl_FragColor = vec4(col * uDisco * smoothstep(uOpen, uOpen - 0.7, r) * smoothstep(4.75, 4.70, r), 1.0);
      }`,
  };

  const confetti = {
    vertexShader: `
      attribute vec4 aSeed; uniform float uAge; varying vec3 vCol; varying float vShine;
      ${PARTY}
      void main() {
        float t = uAge; vec3 p; float grow = 1.0;
        if (aSeed.w < 0.5) {
          float side = aSeed.x < 0.5 ? -1.0 : 1.0;
          t -= aSeed.y * 0.35;
          vec3 v = vec3(-side * (2.0 + 9.0 * aSeed.z), 11.0 + 13.0 * fract(aSeed.x * 17.3), (aSeed.y - 0.5) * 11.0);
          p = vec3(side * 9.0, -0.4, 1.0) + v * (1.0 - exp(-1.5 * t)) / 1.5;
          p.y -= 1.25 * max(0.0, t - 0.4);
        } else {
          t -= aSeed.z * 5.0;
          float drop = max(t, 0.0) * (1.7 + aSeed.y * 1.3);
          p = vec3((aSeed.x - 0.5) * 30.0, 12.5 - mod(drop, 13.2), (fract(aSeed.y * 9.7) - 0.6) * 20.0);
        }
        if (t < 0.0 || p.y < -0.62) grow = 0.0;
        p.xz += vec2(sin(t * 2.1 + aSeed.x * 40.0), cos(t * 1.7 + aSeed.y * 40.0)) * 0.45 * smoothstep(0.3, 1.5, t);
        float a = t * (3.0 + aSeed.z * 6.0) + aSeed.x * 30.0;
        float b = t * (2.0 + aSeed.y * 5.0) + aSeed.z * 30.0;
        vec3 right = vec3(cos(b), 0.0, sin(b));
        vec3 up = normalize(vec3(-sin(b) * sin(a), cos(a), cos(b) * sin(a)));
        p += (right * position.x * 0.10 + up * position.y * 0.17) * grow * smoothstep(0.0, 0.25, uDisco);
        vec3 n = cross(right, up);
        vShine = pow(abs(dot(n, normalize(cameraPosition - p + vec3(0.0, 6.0, 0.0)))), 9.0);
        float pick_ = fract(aSeed.x * 91.7);
        vCol = pick_ < 0.34 ? vec3(1.0, 0.58, 0.13) : pick_ < 0.5 ? vec3(0.8, 0.83, 0.9) : neon(pick_ * 5.0);
        gl_Position = grow == 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `varying vec3 vCol; varying float vShine; void main() { gl_FragColor = vec4(vCol * (0.22 + 2.4 * vShine) + vShine * 0.35, 1.0); }`,
  };

  const chipBody = `
    float cr = length(vLocal.xz) / 0.27;
    float ca = fract(atan(vLocal.z, vLocal.x) / 6.28318 * 8.0);
    float spot = smoothstep(0.30, 0.33, ca) * smoothstep(0.70, 0.67, ca) * smoothstep(0.70, 0.73, cr);
    float line = smoothstep(0.025, 0.012, abs(cr - 0.62));
    float cb = fract(atan(vLocal.z, vLocal.x) / 6.28318 * 6.0) - 0.5;
    float lotus = smoothstep(0.03, 0.0, abs(cr - 0.42 * (1.0 - abs(cb) * 1.1)) - 0.018) * step(cr, 0.6);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.86, 0.72), max(spot, max(line, lotus) * 0.8));`;

  const stoneBody = `
    float sr = length(vLocal.xz);
    float grain = fbm(vLocal.xz * 9.0) * 0.6 + noise(vLocal.xz * 60.0) * 0.4;
    vec2 sp = mat2(0.82, -0.57, 0.57, 0.82) * vLocal.xz;
    float fold = fbm(sp * 0.45 + 4.0) - 0.5;
    float jag = fbm(sp * 1.9 + 11.0) - 0.5;
    float fine = noise(sp * 11.0) - 0.5;
    float v1 = sp.y * 0.34 + sp.x * 0.05 + fold * 1.15 + jag * 0.2 + fine * 0.022;
    float v2 = sp.x * 0.52 - sp.y * 0.38 + fold * 0.9 - jag * 0.36 + fine * 0.035 + 0.3;
    float thick = smoothstep(0.35, 0.8, noise(sp * 0.8 + 31.0));
    float px = max(length(vec2(length(dFdx(sp)), length(dFdy(sp)))), 1e-5);
    float g1 = max(length(vec2(dFdx(v1), dFdy(v1))) / px, 0.22), g2 = max(length(vec2(dFdx(v2), dFdy(v2))) / px, 0.22);
    float d1 = abs(fract(v1) - 0.5) / g1, d2 = abs(fract(v2) - 0.5) / g2;
    float w1 = mix(0.004, 0.034, thick * thick), w2 = 0.005;
    float a1 = min(px, 0.05), a2 = a1;
    float clean = smoothstep(0.6, 0.85, distance(vLocal.xz, vec2(3.12, 3.25)));
    float vein = clean * (1.0 - smoothstep(w1, w1 + a1 + 0.006, d1)) * smoothstep(0.25, 0.6, noise(sp * 0.6 + 8.0)) * smoothstep(0.1, 0.34, length(vec2(dFdx(v1), dFdy(v1))) / px);
    vein = max(vein, (1.0 - smoothstep(w2, w2 + a2 + 0.004, d2)) * 0.6 * smoothstep(0.45, 0.7, noise(sp * 0.9 + 47.0)));
    float haze = exp(-d1 * 6.0) * thick;
    diffuseColor.rgb *= 0.55 + 0.5 * grain + 1.1 * smoothstep(0.35, 0.75, fbm(sp * 0.7 + 60.0));
    diffuseColor.rgb += vec3(0.045, 0.034, 0.022) * haze;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.35, 0.21) * (0.6 + 0.8 * grain), vein * (0.35 + 0.5 * thick));
    float top = step(0.0, vLocal.y);
    float inlay = max(smoothstep(0.035, 0.022, abs(sr - 4.92)), max(smoothstep(0.018, 0.010, abs(sr - 3.12)), smoothstep(0.018, 0.010, abs(sr - 3.02))));
    float sa = abs(fract(atan(vLocal.z, vLocal.x) / 6.28318 * 72.0) - 0.5);
    inlay = max(inlay, smoothstep(0.016, 0.0, abs(sr - 4.79) - 0.055 * (1.0 - sa * 2.0)) * step(sa, 0.42));
    inlay *= top;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.62, 0.22), inlay);`;

  const petalBody = `
    float pu = vColor.a * 2.0 - 1.0;
    float pv = clamp(vLocal.z / 2.1, 0.0, 1.0);
    float ribs = abs(fract(pu * 7.0 + sin(pv * 5.0) * 0.12 * pu) - 0.5) * 2.0;
    float rib = smoothstep(0.75, 1.0, ribs) * (1.0 - pv * 0.7);
    float mid = smoothstep(0.09, 0.0, abs(pu)) * (1.0 - pv);
    diffuseColor.a = 1.0;
    diffuseColor.rgb *= 0.88 + 0.22 * noise(vec2(pu * 38.0, pv * 5.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.32, 0.5), 0.6 * rib + 0.5 * mid);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.72, 0.78), 0.35 * smoothstep(0.72, 1.0, abs(pu)) * smoothstep(0.15, 0.6, pv));
    diffuseColor.rgb *= mix(0.16, 1.0, smoothstep(0.12, 0.62, pv));`;

  const powderBody = `
    float pr = length(vLocal.xz);
    float lump = fbm(vLocal.xz * 7.0);
    float bank = smoothstep(0.13, 0.02, abs(pr - 0.53 - (lump - 0.5) * 0.05));
    float speck = noise(mat2(0.8, -0.6, 0.6, 0.8) * vLocal.xz * 130.0) * 0.6 + noise(vLocal.xz * 57.0) * 0.4;
    diffuseColor.a *= smoothstep(0.0, 0.4, bank * 1.3 - speck * 0.9);
    diffuseColor.rgb *= 0.55 + 0.8 * speck;`;

  const contact = {
    vertexShader: `attribute vec2 aForm; varying vec2 vAt; varying vec2 vForm; void main() { vAt = position.xz; vForm = aForm; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vAt; varying vec2 vForm; void main() { vec2 q = abs(vAt); float d = mix(length(q), pow(dot(pow(q, vec2(5.0)), vec2(1.0)), 0.2), vForm.x); gl_FragColor = vec4(0.0, 0.0, 0.0, vForm.y * smoothstep(1.0, 0.45, d)); }`,
  };

  return { petalBody, powderBody, contact, NOISE, PARTY, mirror, beams, floor, confetti, sky, water, flame, smoke, fireworks, gust, grade, chipBody, stoneBody };
})();

if (typeof module !== 'undefined') module.exports = Shaders;
