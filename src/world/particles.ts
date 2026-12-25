// Одна система частиц на GPU. Каждая частица живёт по формуле от своего зерна и времени:
// процессор ничего не пересчитывает между кадрами.
// Виды: 0 ветер, 1 искры на тросах моста, 2 снег, 3 дым, 4 искры костра, 5 пар,
// 6 светлячки, 7 пузыри, 8 рыбы стаи, 9 звёздная пена реки.

import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';

const VERT = /* glsl */ `
attribute vec4 aSeed;
attribute float aKind;
uniform float uTime, uDpr, uCalm, uIntro;
uniform vec2 uRes, uBridgeOff, uFire;
uniform vec4 uCable, uSmoke, uSteam, uArea, uRiver;
uniform vec3 uSchool;
uniform vec3 uColA, uColB, uColC;
varying float vA;
varying vec3 vC;
varying float vKind;
varying float vAng;

vec2 school(float t) {
  // стая ходит по кругу и тянется к точке uSchool
  vec2 c = vec2(uArea.x + uArea.z * (0.5 + 0.32 * sin(t * 0.21)), uArea.y + uArea.w * (0.5 + 0.28 * sin(t * 0.33 + 1.0)));
  vec2 off = vec2(sin(aSeed.x * 40.0 + t * (0.6 + aSeed.y * 0.3)), cos(aSeed.z * 30.0 + t * (0.5 + aSeed.w * 0.3))) * vec2(uArea.z * 0.16, uArea.w * 0.14) * (0.4 + aSeed.y);
  return mix(c, uSchool.xy, uSchool.z) + off * (1.0 - 0.6 * uSchool.z);
}

vec2 cable(float t) {
  float x = mix(uCable.x, uCable.y, t);
  float p0 = mix(uCable.x, uCable.y, 0.2), p1 = mix(uCable.x, uCable.y, 0.8);
  float deck = uCable.z, top = uCable.w, y;
  if (x < p0) y = deck - (x - uCable.x) / (p0 - uCable.x) * (deck - top);
  else if (x > p1) y = deck - (uCable.y - x) / (uCable.y - p1) * (deck - top);
  else { float u = (x - p0) / (p1 - p0); y = top + (deck - 8.0 - top) * (1.0 - pow(2.0 * u - 1.0, 2.0)); }
  return vec2(x, y);
}

void main() {
  vec2 p;
  float a, size;
  if (aKind < 0.5) {
    float sp = 140.0 + aSeed.y * 260.0;
    float span = uRes.x + 240.0;
    float x = mod(aSeed.x * span + uTime * sp, span) - 120.0;
    float y = aSeed.z * uRes.y * 0.92 + sin(uTime * (0.5 + aSeed.w) + aSeed.x * 20.0) * 16.0;
    p = vec2(x, y);
    a = (0.1 + 0.2 * aSeed.w) * (1.0 - 0.9 * uCalm);
    size = 10.0 + aSeed.y * 14.0;
    vC = uColA;
  } else if (aKind < 1.5) {
    float t = fract(aSeed.x + uTime * 0.025 * (aSeed.y - 0.5));
    p = cable(t) + uBridgeOff + vec2(0.0, -0.5);
    float pop = pow(max(0.0, sin(uTime * (1.6 + aSeed.z * 4.0) + aSeed.w * 40.0)), 30.0);
    a = pop * (1.0 - 0.85 * uCalm);
    size = 5.0 + aSeed.y * 7.0;
    vC = uColB;
  } else if (aKind < 2.5) {
    // крупный снег: ближние хлопья больше и быстрее
    float depth = aSeed.z;
    float sp = 16.0 + depth * 58.0;
    float span = uRes.x + 80.0;
    float hh = uRes.y + 60.0;
    float y = mod(aSeed.y * hh + uTime * sp, hh) - 30.0;
    float x = mod(aSeed.x * span + sin(uTime * (0.35 + aSeed.w * 0.5) + aSeed.y * 30.0) * (8.0 + depth * 22.0) + uTime * (5.0 + depth * 12.0), span) - 40.0;
    p = vec2(x, y);
    // под строками шапки снег почти не виден: белые хлопья съедали бы белый текст
    a = (0.22 + 0.62 * depth) * (1.0 - 0.45 * uCalm) * mix(0.1, 1.0, smoothstep(84.0, 130.0, y));
    size = 2.0 + depth * depth * 10.0;
    vC = uColA;
  } else if (aKind < 3.5) {
    float age = fract(aSeed.x + uTime * (0.06 + 0.035 * aSeed.y));
    vec2 src = aSeed.w < 0.5 ? uSmoke.xy : uSmoke.zw;
    p = src + vec2(age * (24.0 + aSeed.z * 30.0) + sin(age * 5.0 + aSeed.y * 9.0) * 7.0 * age, -age * (100.0 + aSeed.z * 60.0));
    a = smoothstep(0.0, 0.12, age) * (1.0 - age) * 0.2;
    size = 8.0 + age * 44.0;
    vC = uColC;
  } else if (aKind < 4.5) {
    float age = fract(aSeed.x + uTime * (0.32 + 0.3 * aSeed.y));
    p = uFire + vec2((aSeed.z - 0.5) * 18.0 + sin(uTime * 3.0 + aSeed.w * 20.0) * 12.0 * age, -age * (80.0 + aSeed.y * 120.0));
    a = pow(1.0 - age, 1.5) * (0.65 + 0.35 * sin(uTime * 20.0 + aSeed.w * 50.0));
    size = 2.5 + aSeed.z * 4.0;
    vC = uColB;
  } else if (aKind > 5.5) {
    if (aKind < 6.5) {
      // светлячок бродит в своей области и мигает
      vec2 o = vec2(sin(uTime * (0.3 + aSeed.y * 0.4) + aSeed.x * 30.0), cos(uTime * (0.25 + aSeed.z * 0.3) + aSeed.w * 20.0));
      p = vec2(uArea.x + uArea.z * (0.5 + 0.5 * (aSeed.x - 0.5) * 2.0 * 0.9) + o.x * 40.0, uArea.y + uArea.w * aSeed.z + o.y * 24.0);
      a = 0.25 + 0.75 * pow(max(0.0, sin(uTime * (0.7 + aSeed.w) + aSeed.y * 30.0)), 3.0);
      size = 5.0 + aSeed.y * 6.0;
      vC = uColB;
    } else if (aKind < 7.5) {
      float age = fract(aSeed.x + uTime * (0.05 + 0.07 * aSeed.y));
      p = vec2(uArea.x + uArea.z * aSeed.z + sin(age * 18.0 + aSeed.w * 9.0) * 6.0, uArea.y + uArea.w * (1.0 - age));
      a = smoothstep(0.0, 0.1, age) * (1.0 - smoothstep(0.85, 1.0, age)) * 0.55;
      size = 3.0 + aSeed.y * 9.0;
      vC = uColC;
    } else if (aKind < 8.5) {
      vec2 p0 = school(uTime), p1 = school(uTime + 0.08);
      p = p0;
      vAng = atan(p1.y - p0.y, p1.x - p0.x);
      a = 0.75;
      size = 9.0 + aSeed.w * 7.0;
      vC = uColA;
    } else {
      // пена вдоль небесной реки: y = y0 + amp * sin(x * freq + phase)
      float x = mod(aSeed.x * (uRes.x + 120.0) + uTime * (8.0 + aSeed.y * 16.0), uRes.x + 120.0) - 60.0;
      float y = uRiver.x - x * uRiver.y + sin(x * uRiver.z + uRiver.w) * 30.0 + (aSeed.z - 0.5) * 90.0 * (0.4 + aSeed.w);
      p = vec2(x, y);
      a = (0.3 + 0.7 * pow(max(0.0, sin(uTime * (1.0 + aSeed.w * 2.0) + aSeed.y * 40.0)), 4.0)) * (1.0 - abs(aSeed.z - 0.5) * 1.4);
      size = 2.0 + aSeed.y * 4.0;
      vC = mix(uColA, uColB, aSeed.w);
    }
  } else {
    float age = fract(aSeed.x + uTime * (0.16 + 0.1 * aSeed.y));
    vec2 src = aSeed.w < 0.5 ? uSteam.xy : uSteam.zw;
    p = src + vec2(sin(age * 6.0 + aSeed.z * 10.0) * 5.0 * age, -age * 50.0);
    a = smoothstep(0.0, 0.15, age) * (1.0 - age) * 0.18;
    size = 5.0 + age * 16.0;
    vC = uColC;
  }
  vA = a * uIntro;
  vKind = aKind;
  if (aKind < 7.5 || aKind > 8.5) vAng = 0.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, -p.y, 0.0, 1.0);
  gl_PointSize = size * uDpr;
}
`;

const FRAG = /* glsl */ `
precision highp float;
varying float vA;
varying vec3 vC;
varying float vKind;
varying float vAng;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  if (vKind > 7.5 && vKind < 8.5) {
    // рыбка: тело-веретено и хвост, повёрнуты по ходу
    float c = cos(vAng), s = sin(vAng);
    vec2 r = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
    float body = smoothstep(1.0, 0.7, length(r / vec2(0.34, 0.11)));
    vec2 tq = r - vec2(-0.36, 0.0);
    float tail = step(abs(tq.y), (-tq.x) * 0.9) * step(-0.14, tq.x) * step(tq.x, 0.0);
    float fa = max(body, tail) * vA;
    if (fa < 0.01) discard;
    gl_FragColor = vec4(vC * (0.7 + 0.5 * step(0.0, r.x)), fa);
    return;
  }
  float a;
  float d = length(q) * 2.0;
  if (vKind < 0.5) a = smoothstep(0.5, 0.0, length(q * vec2(1.0, 9.0))) * (0.6 + q.x);
  else if (vKind < 1.5 || (vKind > 3.5 && vKind < 4.5)) a = smoothstep(1.0, 0.0, d) * 0.5 + smoothstep(0.25, 0.0, d);
  else if (vKind < 2.5) a = smoothstep(1.0, 0.25, d);
  else if (vKind > 6.5 && vKind < 7.5) a = smoothstep(1.0, 0.8, d) * (0.35 + 0.65 * smoothstep(0.55, 0.9, d)) + smoothstep(0.3, 0.0, length(q + 0.18)) * 0.8;
  else if (vKind > 5.5) a = smoothstep(1.0, 0.0, d) * 0.45 + smoothstep(0.3, 0.0, d);
  else a = smoothstep(1.0, 0.0, d) * smoothstep(1.0, 0.0, d);
  a *= vA;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vC, a);
}
`;

export interface Particles {
  points: Points;
  mat: ShaderMaterial;
  setCount(frac: number): void;
  dispose(): void;
}

export interface Counts { wind?: number; sparks?: number; snow?: number; smoke?: number; embers?: number; steam?: number; flies?: number; bubbles?: number; fish?: number; foam?: number }

export function createParticles(common: Record<string, { value: unknown }>, counts: Counts): Particles {
  const order: (keyof Counts)[] = ['wind', 'sparks', 'snow', 'smoke', 'embers', 'steam', 'flies', 'bubbles', 'fish', 'foam'];
  // виды перемешаны, чтобы урезание числа частиц уменьшало все виды поровну
  const kinds: number[] = [];
  order.forEach((k, i) => kinds.push(...Array(counts[k] ?? 0).fill(i)));
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }
  const n = kinds.length;
  const seed = new Float32Array(n * 4), kind = new Float32Array(n), pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    kind[i] = kinds[i];
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new Float32BufferAttribute(seed, 4));
  g.setAttribute('aKind', new Float32BufferAttribute(kind, 1));
  const mat = new ShaderMaterial({
    uniforms: {
      ...common,
      uBridgeOff: { value: new Vector2() },
      uCable: { value: new Vector4() },
      uSmoke: { value: new Vector4() },
      uSteam: { value: new Vector4() },
      uFire: { value: new Vector2() },
      uArea: { value: new Vector4(0, 0, 1, 1) },
      uRiver: { value: new Vector4() },
      uSchool: { value: new Vector3() },
      uColA: { value: new Vector3(1, 0.95, 0.9) },
      uColB: { value: new Vector3(1, 0.9, 0.4) },
      uColC: { value: new Vector3(0.8, 0.78, 0.9) },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const points = new Points(g, mat);
  points.frustumCulled = false;
  return {
    points,
    mat,
    setCount: (frac) => g.setDrawRange(0, Math.round(n * frac)),
    dispose: () => {
      g.dispose();
      mat.dispose();
    },
  };
}
