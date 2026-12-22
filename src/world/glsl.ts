// Общие куски шейдеров. Координаты везде в CSS-пикселях, y растёт вниз (vPos).

export const NOISE = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; }
  return v;
}
float fbm3(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * noise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; }
  return v;
}
`;

/** OKLab в sRGB (гамма), как в CSS. */
export const OKLAB = /* glsl */ `
vec3 lab2rgb(vec3 c) {
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  vec3 lin = vec3(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);
  lin = clamp(lin, 0.0, 1.0);
  vec3 lo = lin * 12.92;
  vec3 hi = 1.055 * pow(lin, vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), lin));
}
`;

export const VERT = /* glsl */ `
varying vec2 vPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPos = vec2(wp.x, -wp.y);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

/** Небо: градиент в OKLab, солнце, звёзды, грозовые облака, завесы дождя, вспышки. */
export const SKY_FRAG = /* glsl */ `
precision highp float;
varying vec2 vPos;
uniform vec2 uRes;
uniform float uTime, uCalm, uIntro, uFlash, uHorizon, uStars, uCloud, uSunA, uRain, uTintA;
uniform vec2 uFlashPos, uSun;
uniform vec3 uTint;
uniform vec3 uTop, uMid, uTrans, uHor, uAccent;
uniform vec4 uFocus;
${NOISE}
${OKLAB}

float starLayer(vec2 p, float cell, float seed, float fill) {
  vec2 g = floor(p / cell);
  vec2 f = p - g * cell;
  float r = hash(g + seed);
  vec2 c = (vec2(hash(g + seed + 3.1), hash(g + seed + 7.7)) * 0.8 + 0.1) * cell;
  float d = length(f - c);
  float size = mix(0.45, 1.25, pow(hash(g + seed + 11.3), 4.0));
  float tw = 0.62 + 0.38 * sin(uTime * (0.7 + r * 2.2) + r * 40.0);
  float reveal = clamp((uIntro - hash(g + seed + 5.0) * 0.92) * 9.0, 0.0, 1.0);
  return step(1.0 - fill, r) * tw * reveal * smoothstep(size + 0.6, size * 0.2, d) * (0.45 + 0.55 * hash(g + seed + 2.0));
}

void main() {
  float h = clamp(vPos.y / uHorizon, 0.0, 1.25);
  vec3 lab = h < 0.4 ? mix(uTop, uMid, smoothstep(0.0, 0.4, h))
    : h < 0.74 ? mix(uMid, uTrans, smoothstep(0.4, 0.74, h))
    : mix(uTrans, uHor, smoothstep(0.74, 1.0, h));
  vec3 col = lab2rgb(lab);

  // солнце садится за горизонт
  vec2 sd = (vPos - uSun) / uRes.y;
  float sg = exp(-dot(sd * vec2(0.6, 1.4), sd * vec2(0.6, 1.4)) * 26.0) * uSunA;
  vec3 sunCol = lab2rgb(mix(uHor, uAccent, 0.35));
  col += sunCol * sg * 0.32;
  float disc = smoothstep(0.024, 0.021, length(sd)) * uSunA;
  col = mix(col, lab2rgb(mix(uAccent, vec3(0.97, 0.0, 0.02), 0.45)), disc * 0.9);

  // звёзды, тусклее рядом с созвездием
  float sv = (1.0 - smoothstep(0.25, 0.82, h)) * uStars;
  if (sv > 0.01) {
    vec2 sp = vPos;
    float s = starLayer(sp, 23.0, 1.0, 0.5) + starLayer(sp, 61.0, 17.0, 0.65) * 1.2;
    vec2 fc = clamp(vPos, uFocus.xy, uFocus.xy + uFocus.zw);
    float near = 1.0 - smoothstep(0.0, 60.0, length(vPos - fc));
    s *= 1.0 - 0.5 * near * step(1.0, uFocus.z);
    col += vec3(1.0, 0.96, 0.92) * s * sv;
  }

  // грозовые облака: быстрые, снизу подсвечены закатом
  if (uCloud > 0.01) {
    vec2 q = vPos / uRes.y;
    float tm = uTime * 0.022;
    float band = smoothstep(0.06, 0.3, h) * (1.0 - smoothstep(0.6, 0.9, h));
    vec2 cq = q * vec2(1.7, 4.2) + vec2(tm, 0.0);
    float n = fbm(cq + vec2(fbm3(cq * 0.6 + tm * 0.5) * 0.6, 0.0));
    float n2 = fbm(cq + vec2(0.0, 0.11));
    float dens = smoothstep(0.38, 0.7, n + band * 0.32 - 0.12) * band * uCloud;
    float under = clamp((n - n2) * 5.0 + 0.45, 0.0, 1.0);
    vec3 dark = lab2rgb(mix(uTop, uMid, 0.5)) * 0.62;
    vec3 rim = lab2rgb(mix(uTrans, uHor, 0.35 + 0.55 * h));
    vec3 cc = mix(dark, rim, under * (0.25 + 0.75 * h));
    float fd = length((vPos - uFlashPos) / uRes.y);
    cc += vec3(1.0, 0.97, 0.92) * uFlash * exp(-fd * fd * 10.0) * (0.5 + 0.9 * n);
    col = mix(col, cc, dens * 0.93);

    // завесы дождя под тучей вдали
    float curtain = smoothstep(0.55, 0.8, h) * (1.0 - smoothstep(0.96, 1.0, h));
    float where = smoothstep(0.5, 0.72, fbm3(vec2(q.x * 2.4 + tm * 1.3, 3.0)));
    float streak = noise(vec2(vPos.x * 0.32 + vPos.y * 0.14, vPos.y * 0.015 - uTime * 1.8));
    col = mix(col, dark * 1.25, curtain * where * uRain * (0.22 + 0.18 * streak));
  }

  // сияние выбранного цвета: мягкие завесы высоко в небе
  if (uTintA > 0.01) {
    vec2 q = vPos / uRes.y;
    float tm = uTime * 0.03;
    float wave = fbm3(vec2(q.x * 1.3 + tm, tm * 0.7));
    float y0 = 0.2 + 0.16 * wave;
    float band = smoothstep(y0 - 0.16, y0, h) * (1.0 - smoothstep(y0, y0 + 0.34, h));
    float rays = 0.55 + 0.45 * noise(vec2(vPos.x * 0.025 + wave * 6.0, tm * 3.0));
    float a = band * rays * uTintA * (1.0 - 0.4 * uCalm);
    col += uTint * a * 0.3;
  }

  col += uFlash * 0.05 * vec3(0.9, 0.92, 1.0);
  gl_FragColor = vec4(col, 1.0);
}
`;

/** Вода: отражение того, что над горизонтом, с рябью; без отражения просто градиент. */
export const WATER_FRAG = /* glsl */ `
precision highp float;
varying vec2 vPos;
uniform vec2 uRes;
uniform float uTime, uHorizon, uBank, uReflOn, uFlash, uCalm;
uniform sampler2D uRefl;
uniform vec3 uTop, uMid, uTrans, uHor, uAccent;
${NOISE}
${OKLAB}
void main() {
  float dy = max(vPos.y - uHorizon, 0.0);
  float depth = clamp(dy / (uBank - uHorizon), 0.0, 1.0);
  float speed = 1.0 - 0.6 * uCalm;
  vec2 w = vec2(
    (noise(vec2(vPos.x * 0.015, dy * 0.07 - uTime * 0.6 * speed)) - 0.5) * (1.2 + dy * 0.045),
    (noise(vec2(vPos.x * 0.05 + 3.0, dy * 0.25 + uTime * 0.7 * speed)) - 0.5) * 1.6);
  vec2 src = vec2(vPos.x + w.x, uHorizon - dy * 1.05 + w.y);
  vec3 refl;
  if (uReflOn > 0.5) refl = texture2D(uRefl, vec2(src.x / uRes.x, 1.0 - src.y / uRes.y)).rgb;
  else refl = lab2rgb(mix(uHor, uTrans, smoothstep(0.0, 0.7, depth)));
  vec3 deep = lab2rgb(mix(uTop, uMid, 0.35)) * 0.75;
  vec3 col = mix(refl * 0.88, deep, smoothstep(0.05, 1.0, depth) * 0.6);
  float rip = smoothstep(0.72, 1.0, noise(vec2(vPos.x * 0.012 - uTime * 0.12 * speed, dy * 0.4)));
  col += rip * 0.12 * lab2rgb(mix(uHor, uAccent, 0.3)) * (1.0 - depth);
  col += uFlash * 0.08;
  // кромка у дальнего берега
  col = mix(col, lab2rgb(uHor) * 0.9, smoothstep(2.0, 0.0, dy) * 0.5);
  gl_FragColor = vec4(col, 1.0);
}
`;

/** Заливка силуэта: вертикальный градиент между двумя цветами. */
export const FILL_FRAG = /* glsl */ `
precision highp float;
varying vec2 vPos;
uniform vec3 uA, uB;
uniform float uY0, uY1, uRim;
uniform vec3 uRimCol;
void main() {
  float k = clamp((vPos.y - uY0) / max(1.0, uY1 - uY0), 0.0, 1.0);
  vec3 c = mix(uA, uB, k);
  gl_FragColor = vec4(c, 1.0);
}
`;

/** Огни: окна, фонари, мост. Мягкое ядро и ореол, складываются светом. */
export const LIGHT_VERT = /* glsl */ `
attribute float aSize;
attribute float aPhase;
attribute float aKind;
attribute float aK;
attribute float aAp;
attribute vec3 aColor;
uniform float uTime, uDpr, uIntro, uRun, uCalm, uGlow;
varying vec3 vColor;
varying float vA;
void main() {
  float a;
  if (aKind < 0.5) a = 0.55 + 0.45 * pow(sin(uTime * 0.3 + aPhase), 2.0);
  else if (aKind < 1.5) a = 0.8 + 0.2 * sin(uTime * 1.3 + aPhase);
  else a = 0.92 + 0.08 * sin(uTime * 9.0 + aPhase) * sin(uTime * 3.1 + aPhase);
  float run = uRun >= 0.0 && aKind > 0.5 && aKind < 1.5 ? max(0.0, 1.0 - abs(aK - uRun) * 7.0) : 0.0;
  a = (a + run * 1.4) * clamp((uIntro - aAp * 0.9) * 8.0, 0.0, 1.0);
  vA = a;
  vColor = mix(aColor, vec3(1.0), run * 0.5);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * wp;
  gl_PointSize = aSize * uDpr * uGlow * (1.0 + run * 0.8);
}
`;

export const LIGHT_FRAG = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vA;
uniform float uGlow;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float core = smoothstep(1.0 / uGlow * 1.2, 0.0, d);
  float halo = exp(-d * d * 6.0) * 0.45;
  float a = (core + halo) * vA;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vColor, a);
}
`;

/** Мостовая набережной: плитка уходит к зрителю, под фонарями тёплые пятна и блики. */
export const PAVE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vPos;
uniform vec3 uA, uB, uLampCol;
uniform float uY0, uY1, uN;
uniform vec2 uOff;
uniform float uLamps[12];
void main() {
  float k = clamp((vPos.y - uY0) / max(1.0, uY1 - uY0), 0.0, 1.0);
  vec3 c = mix(uA, uB, pow(k, 0.7));
  float row = fract(log(1.0 + k * 9.0) * 4.0);
  c *= 1.0 - 0.1 * smoothstep(0.86, 1.0, row) * (1.0 - k * 0.5);
  float light = 0.0, streak = 0.0;
  for (int i = 0; i < 12; i++) {
    if (float(i) >= uN) break;
    float lx = uLamps[i] + uOff.x;
    vec2 d = (vPos - vec2(lx, uY0 + 14.0 + uOff.y)) / vec2(120.0, 52.0);
    light += exp(-dot(d, d) * 1.4);
    streak += exp(-pow((vPos.x - lx) / 5.0, 2.0)) * exp(-k * 5.0);
  }
  c += uLampCol * (light * 0.32 + streak * 0.22);
  gl_FragColor = vec4(c, 1.0);
}
`;

/** Земля мира: снег или степь. Тёплые пятна от окон и огня, искорки инея. */
export const GROUND_FRAG = /* glsl */ `
precision highp float;
varying vec2 vPos;
uniform vec3 uA, uB, uPoolCol;
uniform float uY0, uY1, uN, uGlit, uTime, uPoolK;
uniform vec2 uOff;
uniform float uPx[8];
uniform float uPy[8];
uniform float uPr[8];
${NOISE}
void main() {
  float k = clamp((vPos.y - uY0) / max(1.0, uY1 - uY0), 0.0, 1.0);
  vec3 c = mix(uA, uB, pow(k, 0.8));
  // мягкие волны сугробов или кочек
  float n = noise(vec2(vPos.x * 0.012, vPos.y * 0.05));
  c *= 0.92 + 0.12 * n;
  float light = 0.0;
  for (int i = 0; i < 8; i++) {
    if (float(i) >= uN) break;
    vec2 d = (vPos - vec2(uPx[i], uPy[i]) - uOff) / vec2(uPr[i], uPr[i] * 0.38);
    light += exp(-dot(d, d) * 1.6);
  }
  c += uPoolCol * light * uPoolK;
  // иней блестит то здесь, то там
  if (uGlit > 0.0) {
    vec2 cell = floor(vPos / 3.0);
    float h = hash(cell);
    float tw = pow(max(0.0, sin(uTime * (0.8 + h * 3.0) + h * 60.0)), 24.0);
    c += vec3(1.0, 0.97, 0.92) * step(0.994, h) * tw * uGlit * (0.25 + 0.6 * k);
  }
  gl_FragColor = vec4(c, 1.0);
}
`;

/** Костёр: язык пламени из шума, складывается светом. */
export const FIRE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vPos;
uniform vec4 uBox;
uniform float uTime, uBoost;
${NOISE}
void main() {
  float cx = (uBox.x + uBox.z) * 0.5, hw = (uBox.z - uBox.x) * 0.5;
  vec2 uv = vec2((vPos.x - cx) / hw, (uBox.w - vPos.y) / (uBox.w - uBox.y));
  float n = fbm3(vec2(uv.x * 2.2, uv.y * 2.6 - uTime * 2.6));
  float w = (1.0 - uv.y) * 0.75 + 0.12;
  float d = abs(uv.x + (n - 0.5) * 0.7 * uv.y) / w;
  float shape = smoothstep(1.0, 0.25, d) * smoothstep(1.0, 0.45, uv.y * (0.85 - 0.2 * uBoost) + (n - 0.5) * 0.55);
  shape *= smoothstep(-0.02, 0.08, uv.y);
  vec3 col = mix(vec3(1.0, 0.3, 0.08), vec3(1.0, 0.78, 0.35), smoothstep(0.2, 0.9, shape));
  col = mix(col, vec3(1.0, 0.97, 0.85), smoothstep(0.8, 1.0, shape) * (1.0 - uv.y));
  float a = shape * (0.9 + 0.3 * uBoost);
  if (a < 0.003) discard;
  gl_FragColor = vec4(col, a);
}
`;

/** Скатерть дастархана: тёплый фон и узорная кайма. */
export const CLOTH_FRAG = /* glsl */ `
precision highp float;
varying vec2 vPos;
uniform vec3 uA, uB, uGold;
uniform vec4 uBox;
uniform float uFire;
uniform vec2 uFirePos;
void main() {
  float u = (vPos.x - uBox.x) / (uBox.z - uBox.x);
  float v = (vPos.y - uBox.y) / (uBox.w - uBox.y);
  vec3 c = mix(uA, uB, v);
  float edge = min(min(u, 1.0 - u) * 6.0, min(v, 1.0 - v));
  float band = smoothstep(0.1, 0.08, edge) * smoothstep(0.02, 0.04, edge);
  // ромбы по кайме
  float px = fract(vPos.x / 14.0), py = fract(vPos.y / 7.0);
  float dia = step(abs(px - 0.5) + abs(py - 0.5), 0.32);
  c = mix(c, uGold, band * (0.35 + 0.4 * dia));
  float fl = exp(-length((vPos - uFirePos) / vec2(420.0, 160.0)));
  c += uGold * fl * 0.25 * uFire;
  gl_FragColor = vec4(c, 1.0);
}
`;

/** Большая луна: диск с морями, мягкий ореол. */
export const MOON_FRAG = /* glsl */ `
precision highp float;
varying vec2 vPos;
uniform vec2 uC;
uniform float uR, uGlowK;
uniform vec3 uCol, uHalo;
${NOISE}
void main() {
  vec2 d = (vPos - uC) / uR;
  float r = length(d);
  float disc = smoothstep(1.0, 0.985, r);
  float maria = fbm3(d * 2.2 + 3.0);
  vec3 c = uCol * (0.9 - 0.1 * smoothstep(0.4, 0.75, maria));
  c *= 1.0 - 0.2 * smoothstep(0.3, 1.0, r) * smoothstep(-0.4, 0.8, d.x + d.y);
  float halo = exp(-max(r - 1.0, 0.0) * 2.6) * 0.38 * uGlowK + exp(-max(r - 1.0, 0.0) * 9.0) * 0.3;
  float a = max(disc, halo);
  if (a < 0.003) discard;
  gl_FragColor = vec4(mix(uHalo, c, disc), a);
}
`;

/** Лучи света сквозь лёд: полосы шума сверху вниз, складываются светом. */
export const RAYS_FRAG = /* glsl */ `
precision highp float;
varying vec2 vPos;
uniform vec2 uRes;
uniform float uTime, uTop, uK;
uniform vec3 uCol;
${NOISE}
void main() {
  float y = (vPos.y - uTop) / uRes.y;
  float x = vPos.x / uRes.x + y * 0.22;
  float n = noise(vec2(x * 9.0, uTime * 0.12)) * noise(vec2(x * 23.0 + 4.0, uTime * 0.2));
  float a = smoothstep(0.15, 0.6, n) * exp(-y * 2.4) * smoothstep(0.0, 0.05, y) * uK;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uCol, a * 0.5);
}
`;

/** Каустика на дне: сетка светлых прожилок. */
export const CAUSTIC_FRAG = /* glsl */ `
precision highp float;
varying vec2 vPos;
uniform vec3 uA, uB, uLight;
uniform float uY0, uY1, uTime, uK;
uniform vec2 uOff;
${NOISE}
void main() {
  float k = clamp((vPos.y - uY0) / max(1.0, uY1 - uY0), 0.0, 1.0);
  vec3 c = mix(uA, uB, k);
  vec2 p = (vPos - uOff) * 0.018;
  float n1 = noise(p + vec2(uTime * 0.15, 0.0)), n2 = noise(p * 1.7 - vec2(0.0, uTime * 0.12));
  float v = pow(1.0 - abs(n1 - n2) * 2.0, 8.0);
  c += uLight * v * uK * (1.0 - k * 0.6);
  gl_FragColor = vec4(c, 1.0);
}
`;

/** Небесная река: светлая лента из шума и звёздной пыли. */
export const RIVER_FRAG = /* glsl */ `
precision highp float;
varying vec2 vPos;
uniform vec2 uRes;
uniform vec4 uRiver;
uniform float uTime, uK;
uniform vec3 uA, uB, uC;
${NOISE}
void main() {
  float yc = uRiver.x - vPos.x * uRiver.y + sin(vPos.x * uRiver.z + uRiver.w) * 30.0;
  float w = uRes.y * 0.16;
  float d = (vPos.y - yc) / w;
  float band = exp(-d * d * 1.8);
  float n = fbm3(vec2(vPos.x * 0.004 - uTime * 0.01, vPos.y * 0.012));
  float dust = fbm3(vec2(vPos.x * 0.011 + uTime * 0.02, vPos.y * 0.03));
  vec3 col = mix(uA, uB, smoothstep(0.3, 0.8, n)) + uC * smoothstep(0.55, 0.9, dust) * 0.6;
  // тёмная прожилка посередине, как в настоящем Млечном Пути
  float lane = 1.0 - 0.45 * exp(-pow((d + 0.15 * sin(vPos.x * 0.006)) * 3.2, 2.0)) * smoothstep(0.35, 0.7, n);
  float a = band * (0.35 + 0.65 * n) * lane * uK;
  float st = step(0.996, hash(floor(vPos / 2.0))) * band * 1.2;
  if (a + st < 0.003) discard;
  gl_FragColor = vec4(col + vec3(st * 1.5), clamp(a + st, 0.0, 1.0));
}
`;
