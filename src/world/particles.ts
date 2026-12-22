// Одна система частиц на GPU. Каждая частица живёт по формуле от своего зерна и времени:
// процессор ничего не пересчитывает между кадрами.
// Виды: 0 ветер, 1 искры на тросах моста, 2 снег, 3 дым, 4 искры костра, 5 пар.

import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';

const VERT = /* glsl */ `
attribute vec4 aSeed;
attribute float aKind;
uniform float uTime, uDpr, uCalm, uIntro;
uniform vec2 uRes, uBridgeOff, uFire;
uniform vec4 uCable, uSmoke, uSteam;
uniform vec3 uColA, uColB, uColC;
varying float vA;
varying vec3 vC;
varying float vKind;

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
    a = (0.22 + 0.62 * depth) * (1.0 - 0.45 * uCalm);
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
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, -p.y, 0.0, 1.0);
  gl_PointSize = size * uDpr;
}
`;

const FRAG = /* glsl */ `
precision highp float;
varying float vA;
varying vec3 vC;
varying float vKind;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float a;
  float d = length(q) * 2.0;
  if (vKind < 0.5) a = smoothstep(0.5, 0.0, length(q * vec2(1.0, 9.0))) * (0.6 + q.x);
  else if (vKind < 1.5 || (vKind > 3.5 && vKind < 4.5)) a = smoothstep(1.0, 0.0, d) * 0.5 + smoothstep(0.25, 0.0, d);
  else if (vKind < 2.5) a = smoothstep(1.0, 0.25, d);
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

export interface Counts { wind?: number; sparks?: number; snow?: number; smoke?: number; embers?: number; steam?: number }

export function createParticles(common: Record<string, { value: unknown }>, counts: Counts): Particles {
  const order: (keyof Counts)[] = ['wind', 'sparks', 'snow', 'smoke', 'embers', 'steam'];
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
