// Зимняя ночь над Иртышом на одном canvas.
// Слои: небо, Млечный Путь, северное сияние, звёзды, луна, дальний берег с огнями города,
// подвесной мост, река с отражениями, ближний берег, холм с юртой и шәугімом, сухая трава, снег.

import gsap from 'gsap';
import { clamp, flashes, motion, onFrame, pointer, quality, rand, tilt } from './motion';
import { labToRgb, mixLab, paletteAt, skyMod, type Lab } from './world/palette';

const lab255 = (c: Lab, l = 1): RGB => labToRgb([c[0] * l, c[1], c[2]]).map((v) => v * 255) as RGB;

/** Пока работает трёхмерное небо, эта сцена не рисуется. */
let paused = false;
export function pauseScene(on: boolean): void {
  paused = on;
}
let focus: { x: number; y: number; w: number; h: number } | null = null;
/** Область созвездия: звёзды и снег рядом с ней тусклее вдвое. */
export function setSceneFocus(r: { x: number; y: number; w: number; h: number } | null): void {
  focus = r;
}
const nearFocus = (x: number, y: number) => !!focus && x > focus.x - 40 && x < focus.x + focus.w + 40 && y > focus.y - 40 && y < focus.y + focus.h + 40;

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixc = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

const SNOW: RGB = [226, 240, 242];
const WARM: RGB = [255, 214, 170];
const PEACH: RGB = [255, 205, 178];
const MINT: RGB = [190, 236, 220];
const ROSE: RGB = [244, 198, 200];

interface Pal {
  top: RGB; mid: RGB; hor: RGB; glow: number; stars: number; mw: number; aur: number; moon: number;
  far: RGB; hill: RGB; near: RGB; haze: number; sun: number; city: number;
}
type PalIn = { [K in keyof Pal]: Pal[K] extends RGB ? string : number };
const pal = (o: PalIn): Pal => {
  const out: any = {};
  for (const k in o) out[k] = typeof (o as any)[k] === 'string' ? hex((o as any)[k]) : (o as any)[k];
  return out;
};

// 0: светлый закат до заставки, 1: закат, 2: сумерки, 3: ранняя ночь,
// 4: глубокая ночь с Млечным Путём и сиянием, 5: предрассветный час, 6: рассвет.
const PAL: Pal[] = [
  pal({ top: '#16566a', mid: '#2f7380', hor: '#f3a07c', glow: 1, stars: 0, mw: 0, aur: 0, moon: 0, far: '#55707a', hill: '#3e5c66', near: '#2c4a54', haze: 0.35, sun: 0.85, city: 0 }),
  pal({ top: '#0b3946', mid: '#1c5b65', hor: '#e98a6c', glow: 0.9, stars: 0.35, mw: 0, aur: 0, moon: 0, far: '#46626c', hill: '#33515b', near: '#22404a', haze: 0.3, sun: 0.5, city: 0.35 }),
  pal({ top: '#08303c', mid: '#17525c', hor: '#e2806c', glow: 0.65, stars: 0.6, mw: 0.05, aur: 0, moon: 0.45, far: '#3a5761', hill: '#2a4852', near: '#1b3943', haze: 0.26, sun: 0.2, city: 0.7 }),
  pal({ top: '#052733', mid: '#0f414c', hor: '#9e6a68', glow: 0.4, stars: 0.82, mw: 0.25, aur: 0.25, moon: 0.85, far: '#2e4a54', hill: '#213f49', near: '#16323c', haze: 0.2, sun: 0, city: 1 }),
  pal({ top: '#021a24', mid: '#082e39', hor: '#3d5560', glow: 0.18, stars: 1, mw: 1, aur: 1, moon: 1, far: '#263f49', hill: '#1b3640', near: '#112b35', haze: 0.16, sun: 0, city: 0.9 }),
  pal({ top: '#05222d', mid: '#113f4a', hor: '#a6787a', glow: 0.4, stars: 0.72, mw: 0.4, aur: 0.45, moon: 0.7, far: '#2f4b55', hill: '#23414b', near: '#18343e', haze: 0.24, sun: 0.1, city: 0.8 }),
  pal({ top: '#0d4150', mid: '#2a6570', hor: '#ffc4ae', glow: 1, stars: 0.14, mw: 0, aur: 0.15, moon: 0.2, far: '#6a8892', hill: '#4c6c76', near: '#32525c', haze: 0.34, sun: 1, city: 0.25 }),
];

function palAt(t: number): Pal {
  const i = clamp(Math.floor(t), 0, PAL.length - 1);
  const j = Math.min(i + 1, PAL.length - 1);
  const f = clamp(t - i);
  const a = PAL[i], b = PAL[j];
  const out: any = {};
  for (const k in a) {
    const va = (a as any)[k], vb = (b as any)[k];
    out[k] = Array.isArray(va) ? mixc(va as RGB, vb as RGB, f) : va + (vb - va) * f;
  }
  return out;
}

/** Состояние сцены: всё, что анимирует GSAP. */
export const sky = {
  t: 1,
  /** куда летит небо: мир меняется сразу, не дожидаясь середины перелёта */
  goal: 1,
  intro: 1,
  hills: 1,
  flash: 0,
  wave: 0,
  waveColor: [255, 255, 255] as RGB,
  /** вспышка окон юрты после касания */
  hearth: 0,
  /** созвездие собрано: номер и время (performance.now), мир отвечает своей сценой */
  figure: -1,
  figureAt: 0,
  /** бегущая волна огней по мосту: 0..1, -1 выключено */
  bridgeRun: -1,
  /** финал: небо возвращается домой, к реке и мосту */
  home: false,
};

interface Star { x: number; y: number; r: number; a: number; ph: number; sp: number; ap: number; warm: boolean }
interface Shoot { x: number; y: number; vx: number; vy: number; life: number; age: number }
interface Blade { x: number; h: number; lean: number; ph: number; w: number; plume: boolean }
interface Flake { x: number; y: number; r: number; d: number; vy: number; ph: number; vx: number }
interface Puff { x: number; y: number; vx: number; vy: number; age: number; life: number; r: number; steam: boolean }
interface Light { x: number; y: number; c: RGB; ph: number; sp: number; size: number; bridge: boolean; k: number; ap: number }
interface Glint { x: number; ph: number; sp: number }

let cv: HTMLCanvasElement, ctx: CanvasRenderingContext2D;
let W = 0, H = 0, DPR = 1;
let stars: Star[] = [];
let blades: Blade[] = [];
let shoots: Shoot[] = [];
let flakes: Flake[] = [];
let puffs: Puff[] = [];
let lights: Light[] = [];
let glints: Glint[] = [];
let houses: { x: number; w: number; h: number }[] = [];
let mw: HTMLCanvasElement | null = null;
let aurora: HTMLCanvasElement[] = [];
let glowSprite: HTMLCanvasElement, flakeSprite: HTMLCanvasElement, puffSprite: HTMLCanvasElement;
let nextShoot = 0;
let riverTop = 0;
const layers: { base: number; amp: number[]; fr: number[]; ph: number[]; depth: number }[] = [];
let profiles: number[][] = [];
const STEP = 10;
const PAD = 48;

// области для «секретиков»
let yurtBox = { x: 0, y: 0, w: 0, h: 0 };
let bridgeBox = { x: 0, y: 0, w: 0, h: 0 };
let kettlePos = { x: 0, y: 0 };
let yurtTop = { x: 0, y: 0 };

function sprite(size: number, inner: string, outer: string, stop = 0.25): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner);
  gr.addColorStop(stop, outer);
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return c;
}

export function initScene(canvas: HTMLCanvasElement): void {
  cv = canvas;
  ctx = cv.getContext('2d', { alpha: false })!;
  glowSprite = sprite(64, 'rgba(255,246,236,1)', 'rgba(255,236,220,.35)');
  flakeSprite = sprite(32, 'rgba(245,252,255,1)', 'rgba(235,248,250,.75)', 0.45);
  puffSprite = sprite(64, 'rgba(225,236,238,.55)', 'rgba(225,236,238,.25)', 0.5);
  const seed = [
    { base: 0.72, amp: [0.026, 0.012, 0.005], fr: [1.3, 3.1, 7.7], depth: 5 },
    { base: 0.872, amp: [0.012, 0.006, 0.003], fr: [1.9, 4.3, 9.1], depth: 10 },
    { base: 0.912, amp: [0.018, 0.008, 0.003], fr: [1.1, 3.7, 11.3], depth: 16 },
  ];
  seed.forEach((s, i) => layers.push({ ...s, ph: [i * 1.7 + 0.4, i * 2.3 + 1.1, i * 0.9 + 2.2] }));
  resize();
  let rt = 0;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = window.setTimeout(resize, 120);
  });
  quality.changed.push(resize);
  nextShoot = performance.now() / 1000 + rand(6, 12);
  onFrame(draw);
}

const isPhone = () => W < 700;
const bridgeSpan = () => (isPhone() ? [0.05, 0.6] : [0.1, 0.5]).map((f) => f * W) as [number, number];
const yurtX = () => (isPhone() ? W * 0.76 : W * 0.8);

function resize(): void {
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  const capped = Math.min(devicePixelRatio || 1, quality.level >= 1 ? 2 : quality.level >= 0.5 ? 1.5 : 1);
  if (w === W && h === H && capped === DPR && stars.length) return;
  W = w; H = h; DPR = capped;
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
  riverTop = H * 0.772;
  const q = quality.level;

  const n = Math.round(clamp((W * H) / 2600, 130, 380) * q);
  stars = Array.from({ length: n }, () => {
    const big = Math.random() < 0.06;
    return {
      x: Math.random() * W, y: H * 0.74 * Math.pow(Math.random(), 1.35),
      r: big ? rand(1.2, 1.8) : rand(0.35, 1.05), a: big ? rand(0.75, 1) : rand(0.35, 0.9),
      ph: rand(0, Math.PI * 2), sp: rand(0.4, 1.6), ap: Math.random(), warm: Math.random() < 0.5,
    };
  });

  // сухая трава и ковыль торчат из снега
  const bn = Math.round((W / 7) * q);
  blades = Array.from({ length: bn }, (_, i) => {
    const plume = Math.random() < 0.07;
    return { x: (i / bn) * (W + 60) - 30 + rand(-4, 4), h: plume ? rand(0.045, 0.075) * H : rand(0.012, 0.04) * H, lean: rand(-6, 10), ph: rand(0, 6), w: rand(0.8, 1.6), plume };
  });

  const fn = Math.round(clamp((W * H) / 4200, 70, 260) * q);
  flakes = Array.from({ length: fn }, () => newFlake(true));

  profiles = layers.map((L, k) => {
    const pts: number[] = [];
    for (let x = -PAD; x <= W + PAD; x += STEP) {
      const u = x / Math.max(W, 360);
      let y = L.base * H;
      L.amp.forEach((a, j) => (y += Math.sin(u * L.fr[j] * Math.PI + L.ph[j]) * a * H));
      if (k === 0) y = Math.min(y, riverTop - 3);
      pts.push(y);
    }
    return pts;
  });
  // ровная площадка под юрту
  const near = profiles[2];
  const idx = Math.round((yurtX() + PAD) / STEP);
  const flat = near[idx];
  for (let k = -7; k <= 7; k++) {
    const j = idx + k;
    if (near[j] != null) near[j] = flat + (near[j] - flat) * Math.min(1, Math.abs(k) / 7) ** 2;
  }

  // город на том берегу: невысокие дома и окна
  houses = [];
  lights = [];
  const [b0, b1] = bridgeSpan();
  let x = b1 + W * 0.02;
  while (x < W + 20) {
    const w = rand(8, 22) * clamp(W / 600, 0.8, 1.4);
    const tall = Math.random() < 0.18;
    const hh = (tall ? rand(16, 30) : rand(5, 13)) * clamp(H / 800, 0.8, 1.3);
    houses.push({ x, w, h: hh });
    const rows = Math.max(1, Math.floor(hh / 5));
    for (let r = 0; r < rows; r++) for (let c = 0; c < Math.max(1, Math.floor(w / 5)); c++) {
      if (Math.random() < 0.38) lights.push({ x: x + 2.5 + c * 5, y: riverTop - 3 - hh + 3 + r * 5, c: Math.random() < 0.7 ? WARM : PEACH, ph: rand(0, 6), sp: rand(0.2, 0.9), size: 1.3, bridge: false, k: 0, ap: Math.random() });
    }
    x += w + rand(1, 6);
  }
  // огни моста вдоль главного троса
  const segs = 46;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = cablePoint(t, b0, b1);
    lights.push({ x: p.x, y: p.y, c: i % 3 === 0 ? MINT : i % 3 === 1 ? WARM : ROSE, ph: i * 0.6, sp: 1.2, size: 1.6, bridge: true, k: t, ap: 0.55 + t * 0.4 });
  }
  bridgeBox = { x: b0, y: riverTop - pylonH() - 8, w: b1 - b0, h: pylonH() + 16 };

  glints = Array.from({ length: Math.round(28 * q) }, () => ({ x: Math.random() * W, ph: rand(0, 6), sp: rand(0.6, 1.8) }));
  buildMilkyWay();
  buildAurora();
}

const pylonH = () => clamp(H * 0.085, 48, 90);

/** Точка на главном тросе подвесного моста, t от 0 до 1 по всей длине. */
function cablePoint(t: number, b0: number, b1: number): { x: number; y: number } {
  const deck = riverTop - 6;
  const p0 = b0 + (b1 - b0) * 0.2, p1 = b0 + (b1 - b0) * 0.8;
  const top = deck - pylonH();
  const x = b0 + (b1 - b0) * t;
  let y: number;
  if (x < p0) y = deck - ((x - b0) / (p0 - b0)) * (deck - top);
  else if (x > p1) y = deck - ((b1 - x) / (b1 - p1)) * (deck - top);
  else {
    const u = (x - p0) / (p1 - p0);
    y = top + (deck - 8 - top) * (1 - Math.pow(2 * u - 1, 2));
  }
  return { x, y };
}

function newFlake(anywhere: boolean): Flake {
  const d = Math.random();
  return {
    x: Math.random() * (W + 80) - 40,
    y: anywhere ? Math.random() * H : -10 - Math.random() * 40,
    r: 0.5 + d * d * 1.9, d,
    vy: 14 + d * 34, vx: 0,
    ph: rand(0, 6),
  };
}

function buildMilkyWay(): void {
  if (quality.level < 0.4) { mw = null; return; }
  const s = 0.5;
  const c = document.createElement('canvas');
  c.width = Math.round(W * s);
  c.height = Math.round(H * 0.8 * s);
  const g = c.getContext('2d')!;
  g.scale(s, s);
  const x0 = -W * 0.1, y0 = H * 0.75, x1 = W * 1.1, y1 = H * 0.02;
  const cloud = sprite(128, 'rgba(255,255,255,1)', 'rgba(255,255,255,.4)');
  const tints = ['rgba(255,240,226,', 'rgba(196,232,228,', 'rgba(255,214,196,'];
  for (let i = 0; i < 160; i++) {
    const t = Math.random();
    const off = (Math.random() + Math.random() - 1) * H * 0.09;
    const x = x0 + (x1 - x0) * t + off * 0.6, y = y0 + (y1 - y0) * t + off;
    const r = rand(H * 0.05, H * 0.14);
    g.globalAlpha = rand(0.025, 0.06);
    g.drawImage(cloud, x - r, y - r, r * 2, r * 2);
  }
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 60; i++) {
    const t = Math.random();
    const off = (Math.random() - 0.5) * H * 0.03;
    const x = x0 + (x1 - x0) * t + off, y = y0 + (y1 - y0) * t + off + H * 0.01;
    const r = rand(H * 0.015, H * 0.04);
    g.globalAlpha = 0.2;
    g.drawImage(cloud, x - r, y - r, r * 2, r * 2);
  }
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 1400; i++) {
    const t = Math.random();
    const off = (Math.random() + Math.random() + Math.random() - 1.5) * H * 0.08;
    const x = x0 + (x1 - x0) * t + off * 0.6, y = y0 + (y1 - y0) * t + off;
    g.fillStyle = tints[i % 3] + rand(0.25, 0.8) + ')';
    const r = rand(0.4, 1.1);
    g.fillRect(x, y, r, r);
  }
  mw = c;
}

/** Две ленты сияния: мятная и пыльно-розовая. Рисуются один раз, потом только сдвигаются. */
function buildAurora(): void {
  aurora = [];
  if (quality.level < 0.4) return;
  const make = (col: RGB, seed: number) => {
    const s = 0.35;
    const w = Math.round(W * 1.6 * s), h = Math.round(H * 0.42 * s);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d')!;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const base = h * (0.55 + 0.18 * Math.sin(u * 6.3 + seed) + 0.08 * Math.sin(u * 17 + seed * 2));
      const len = h * (0.35 + 0.25 * Math.sin(u * 9 + seed * 3) ** 2);
      const a = 0.55 * Math.sin(Math.PI * u) ** 1.5 * (0.6 + 0.4 * Math.sin(u * 23 + seed));
      const gr = g.createLinearGradient(0, base - len, 0, base + 4);
      gr.addColorStop(0, css(col, 0));
      gr.addColorStop(0.75, css(col, a * 0.6));
      gr.addColorStop(1, css(col, 0));
      g.fillStyle = gr;
      g.fillRect(x, base - len, 1, len + 4);
    }
    return c;
  };
  aurora = [make(MINT, 0.7), make(ROSE, 2.9)];
}

function hillPath(k: number, dx: number, dy: number, bottom: number): void {
  const pts = profiles[k];
  ctx.beginPath();
  ctx.moveTo(-PAD + dx, bottom);
  for (let i = 0; i < pts.length; i++) ctx.lineTo(-PAD + i * STEP + dx, pts[i] + dy);
  ctx.lineTo(W + PAD + dx, bottom);
  ctx.closePath();
}

function hillY(k: number, x: number): number {
  const pts = profiles[k];
  const f = (x + PAD) / STEP;
  const i = clamp(Math.floor(f), 0, pts.length - 2);
  return pts[i] + (pts[i + 1] - pts[i]) * (f - i);
}

let moon: { x: number; y: number; r: number } | null = null;
function moonPos(p: Pal, tx: number): { x: number; y: number; r: number } {
  const u = clamp((sky.t - 2) / 3.5);
  return { x: W * (0.18 + 0.64 * u) + tx * 3, y: Math.max(126, H * (0.2 - 0.09 * Math.sin(Math.PI * u))), r: clamp(Math.min(W, H) * 0.032, 12, 26) * (0.9 + 0.1 * p.moon) };
}

function draw(t: number, dt: number): void {
  if (!W || paused) return;
  const p = palAt(sky.t);
  // цвета неба и берегов из палитр миров (OKLab), остальное из старой шкалы
  const np = paletteAt(sky.t);
  p.top = lab255(np.top);
  p.mid = lab255(np.mid);
  p.hor = lab255(np.hor);
  const trans = lab255(np.trans);
  p.far = lab255(mixLab(np.mid, np.trans, 0.35), 0.66);
  p.hill = lab255(mixLab(np.top, np.mid, 0.5), 0.6);
  p.near = lab255(mixLab(np.top, np.mid, 0.3), 0.5);
  const tx = tilt.x, ty = tilt.y;
  const still = motion.reduced;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  const horizon = riverTop;

  // небо
  const gr = ctx.createLinearGradient(0, 0, 0, horizon);
  gr.addColorStop(0, css(p.top));
  gr.addColorStop(0.4, css(p.mid));
  gr.addColorStop(0.74, css(trans));
  gr.addColorStop(1, css(p.hor));
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, W, H);

  if (p.glow > 0.01) {
    const sx = W * (0.38 + 0.36 * clamp(sky.t - 5)) + tx * 4;
    const rg = ctx.createRadialGradient(sx, horizon, 0, sx, horizon, Math.max(W, H) * 0.7);
    const dawn = clamp(sky.t - 5);
    rg.addColorStop(0, css(mixc(mixc(p.hor, [255, 226, 196], 0.35), ROSE, dawn * 0.3), 0.55 * p.glow));
    rg.addColorStop(0.35, css(mixc(p.hor, PEACH, dawn * 0.5), 0.2 * p.glow));
    rg.addColorStop(1, css(p.hor, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  }

  // сияние цвета из q04, держится до конца анкеты
  if (skyMod.tintK > 0.01) {
    const tc = lab255(skyMod.tint);
    const band = ctx.createLinearGradient(0, horizon * 0.05, 0, horizon * 0.62);
    band.addColorStop(0, css(tc, 0));
    band.addColorStop(0.45, css(tc, 0.22 * skyMod.tintK));
    band.addColorStop(1, css(tc, 0));
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, W, horizon);
    ctx.globalCompositeOperation = 'source-over';
  }

  if (mw && p.mw > 0.01) {
    ctx.globalAlpha = p.mw * 0.9;
    ctx.drawImage(mw, tx * 2, ty, W, H * 0.8);
    ctx.globalAlpha = 1;
  }

  // северное сияние
  if (aurora.length && p.aur > 0.01) {
    ctx.globalCompositeOperation = 'lighter';
    aurora.forEach((c, k) => {
      const drift = still ? 0 : Math.sin(t * 0.05 + k * 2) * W * 0.18 + Math.sin(t * 0.13 + k) * W * 0.03;
      const breathe = still ? 0.8 : 0.65 + 0.35 * Math.sin(t * 0.21 + k * 1.7);
      ctx.globalAlpha = p.aur * breathe * (k ? 0.75 : 1);
      const y = H * (k ? 0.06 : 0.02) + ty * 2;
      ctx.drawImage(c, -W * 0.3 + drift + tx * 3, y, W * 1.6, H * (0.42 + 0.03 * Math.sin(t * 0.3 + k)));
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // звёзды
  const sa = p.stars;
  if (sa > 0.01) {
    for (const s of stars) {
      const reveal = clamp((sky.intro - s.ap * 0.92) * 10);
      if (reveal <= 0) continue;
      const tw = still ? 0.8 : 0.55 + 0.45 * Math.sin(t * s.sp + s.ph) * Math.sin(t * s.sp * 0.37 + s.ph * 2);
      const fade = clamp((horizon - s.y) / (H * 0.18));
      const x = s.x + tx * 3, y = s.y + ty * 1.5;
      let a = s.a * tw * sa * reveal * fade * (nearFocus(x, y) ? 0.5 : 1);
      // звёзды рядом с курсором разгораются
      const pd = Math.hypot(pointer.x - x, pointer.y - y);
      if (pd < 90) a = Math.min(1, a + (1 - pd / 90) * 0.6 * sa);
      a *= underHeader(x, y);
      if (a < 0.02) continue;
      if (s.r > 1.15 || pd < 50) {
        const g = s.r * 7;
        ctx.globalAlpha = a * 0.55;
        ctx.drawImage(glowSprite, x - g, y - g, g * 2, g * 2);
      }
      ctx.globalAlpha = a;
      ctx.fillStyle = s.warm ? '#fff3ea' : '#e6fbf7';
      ctx.fillRect(x - s.r, y - s.r, s.r * 2, s.r * 2);
    }
    ctx.globalAlpha = 1;
  }

  // луна
  moon = null;
  if (p.moon > 0.02) {
    moon = moonPos(p, tx);
    const { x, y, r } = moon;
    const mg = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 6);
    mg.addColorStop(0, `rgba(255,240,226,${0.22 * p.moon})`);
    mg.addColorStop(1, 'rgba(255,240,226,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
    // пепельный свет тёмной части и сам серп
    ctx.fillStyle = `rgba(220,236,236,${0.08 * p.moon})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = css(mixc([255, 244, 232], PEACH, 0.15), p.moon);
    ctx.beginPath();
    ctx.rect(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2);
    ctx.arc(x + r * 0.42, y - r * 0.18, r * 0.92, 0, Math.PI * 2);
    ctx.fill('evenodd');
    ctx.restore();
  }

  // падающие звёзды
  if (!still && t > nextShoot && sky.intro >= 1) {
    shootingStar();
    nextShoot = t + rand(15, 25);
  }
  for (let i = shoots.length - 1; i >= 0; i--) {
    const s = shoots[i];
    s.age += dt;
    if (s.age > s.life) { shoots.splice(i, 1); continue; }
    const k = s.age / s.life;
    const x = s.x + s.vx * s.age, y = s.y + s.vy * s.age;
    const len = 0.16;
    const lg = ctx.createLinearGradient(x - s.vx * len, y - s.vy * len, x, y);
    const a = Math.sin(Math.PI * k) * Math.max(sa, 0.5);
    lg.addColorStop(0, 'rgba(255,243,234,0)');
    lg.addColorStop(1, `rgba(255,243,234,${a})`);
    ctx.strokeStyle = lg;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - s.vx * len, y - s.vy * len);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.globalAlpha = a;
    ctx.drawImage(glowSprite, x - 8, y - 8, 16, 16);
    ctx.globalAlpha = 1;
  }

  if (sky.wave > 0 && sky.wave < 1) {
    const cx = -W * 0.4 + sky.wave * W * 1.8;
    const lg = ctx.createLinearGradient(cx - W * 0.4, 0, cx + W * 0.4, 0);
    const a = 0.26 * Math.sin(Math.PI * sky.wave);
    lg.addColorStop(0, css(sky.waveColor, 0));
    lg.addColorStop(0.5, css(sky.waveColor, a));
    lg.addColorStop(1, css(sky.waveColor, 0));
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, W, horizon);
  }

  // солнце на рассвете
  if (p.sun > 0.6) {
    const k = (p.sun - 0.6) / 0.4;
    const r = Math.min(W, H) * 0.05;
    const sx = W * 0.74 + tx * 5;
    const sy = hillY(0, W * 0.74) + r * 0.9 - k * r * 0.75;
    const sg = ctx.createRadialGradient(sx, sy, r * 0.2, sx, sy, r * 4);
    sg.addColorStop(0, `rgba(255,232,214,${0.9 * k})`);
    sg.addColorStop(0.25, `rgba(255,200,180,${0.35 * k})`);
    sg.addColorStop(1, 'rgba(255,190,170,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx - r * 4, sy - r * 4, r * 8, r * 8);
    ctx.fillStyle = `rgba(255,236,214,${k})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const rise = (1 - sky.hills) * H * 0.32;

  // ---- дальний берег, город, мост ----
  const d0 = layers[0].depth;
  const fdx = tx * d0, fdy = ty * d0 * 0.35 + rise * 0.6;
  hillPath(0, fdx, fdy, riverTop + fdy + 2);
  const top0 = layers[0].base * H - layers[0].amp[0] * H + fdy;
  const hg0 = ctx.createLinearGradient(0, top0, 0, riverTop + fdy);
  hg0.addColorStop(0, css(mixc(p.far, SNOW, 0.18 + 0.1 * p.moon)));
  hg0.addColorStop(1, css(p.far));
  ctx.fillStyle = hg0;
  ctx.fill();

  const houseCol = css(mixc(p.far, [0, 0, 0], 0.25));
  ctx.fillStyle = houseCol;
  for (const h of houses) ctx.fillRect(h.x + fdx, riverTop - 3 - h.h + fdy, h.w, h.h + 4);
  // снег на крышах
  ctx.fillStyle = css(mixc(p.far, SNOW, 0.45));
  for (const h of houses) ctx.fillRect(h.x + fdx - 0.5, riverTop - 3 - h.h + fdy - 1, h.w + 1, 1.5);

  drawBridge(t, fdx, fdy, p);

  const runK = sky.bridgeRun;
  if (p.city > 0.02) {
    for (const L of lights) {
      let a = L.bridge ? 0.75 + 0.25 * Math.sin(t * L.sp + L.ph) : 0.55 + 0.45 * Math.sin(t * L.sp + L.ph) ** 2;
      if (still) a = 0.85;
      if (L.bridge && runK >= 0) a += Math.max(0, 1 - Math.abs(L.k - runK) * 8) * 1.2;
      // при первом входе окна загораются по одному, потом мост
      a *= p.city * clamp((sky.intro - L.ap * 0.9) * 8);
      if (a < 0.02) continue;
      const x = L.x + fdx, y = L.y + fdy;
      if (L.bridge) {
        ctx.globalAlpha = Math.min(1, a) * 0.5;
        ctx.drawImage(glowSprite, x - 5, y - 5, 10, 10);
      }
      ctx.globalAlpha = Math.min(1, a);
      ctx.fillStyle = css(L.c);
      ctx.fillRect(x - L.size / 2, y - L.size / 2, L.size, L.size);
    }
    ctx.globalAlpha = 1;
  }

  // ---- Иртыш ----
  const riverBottom = H * 0.9;
  const rdx = tx * 7;
  const rgd = ctx.createLinearGradient(0, riverTop + fdy, 0, riverBottom);
  rgd.addColorStop(0, css(mixc(p.hor, p.mid, 0.45)));
  rgd.addColorStop(0.5, css(mixc(p.mid, p.top, 0.4)));
  rgd.addColorStop(1, css(p.top));
  ctx.fillStyle = rgd;
  ctx.fillRect(0, riverTop + fdy, W, riverBottom - riverTop);
  // кромка льда у берега
  ctx.fillStyle = css(mixc(p.far, SNOW, 0.5), 0.55);
  ctx.fillRect(0, riverTop + fdy, W, 1.2);

  // отражения огней: дрожащие вертикальные блики
  if (p.city > 0.02) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < lights.length; i += lights.length > 120 ? 2 : 1) {
      const L = lights[i];
      const depth = riverTop - L.y;
      const ry = riverTop + fdy + depth * 0.6 + 2;
      if (ry > riverBottom) continue;
      const wob = still ? 0 : Math.sin(t * 2.2 + L.x * 0.08) * 1.4;
      const a = 0.22 * p.city * (L.bridge ? 1 : 0.7) * clamp((sky.intro - L.ap * 0.9) * 8);
      ctx.fillStyle = css(L.c, a);
      ctx.fillRect(L.x + fdx + wob - 0.8, ry, 1.6, 5 + depth * 0.12);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  // лунная дорожка
  if (moon && p.moon > 0.05) {
    ctx.globalCompositeOperation = 'lighter';
    const mx = moon.x + rdx;
    for (let k = 0; k < 9; k++) {
      const y = riverTop + fdy + 3 + k * ((riverBottom - riverTop) / 10);
      const w = 6 + k * 3 + (still ? 0 : Math.sin(t * 1.7 + k * 1.3) * 3);
      ctx.fillStyle = `rgba(255,240,226,${0.16 * p.moon * (1 - k / 10)})`;
      ctx.fillRect(mx - w / 2 + (still ? 0 : Math.sin(t * 1.1 + k) * 2), y, w, 1.4);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  // солнечная дорожка на рассвете
  if (p.sun > 0.6) {
    const k = (p.sun - 0.6) / 0.4;
    ctx.globalCompositeOperation = 'lighter';
    const sx = W * 0.74 + rdx;
    for (let j = 0; j < 14; j++) {
      const y = riverTop + fdy + 2 + j * ((riverBottom - riverTop) / 15);
      const w = 8 + j * 5 + (still ? 0 : Math.sin(t * 1.9 + j * 1.7) * 4);
      ctx.fillStyle = `rgba(255,214,170,${0.4 * k * (1 - j / 16)})`;
      ctx.fillRect(sx - w / 2 + (still ? 0 : Math.sin(t * 1.3 + j * 0.9) * 3), y, w, 1.6);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  // рябь
  if (!still) {
    ctx.strokeStyle = css(mixc(p.mid, SNOW, 0.3), 0.18);
    ctx.lineWidth = 1;
    for (let k = 0; k < 7; k++) {
      const y = riverTop + fdy + 5 + k * 4.2;
      const x = ((t * (10 + k * 3) + k * 137) % (W + 120)) - 60 + rdx;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 18 + k * 4, y);
      ctx.stroke();
    }
  }

  // дымка над водой
  const hy = riverTop + fdy;
  const haze = ctx.createLinearGradient(0, hy - H * 0.05, 0, hy + H * 0.03);
  haze.addColorStop(0, css(mixc(p.mid, p.hor, 0.4), 0));
  haze.addColorStop(0.65, css(mixc(p.mid, SNOW, 0.3), p.haze * 0.6));
  haze.addColorStop(1, css(mixc(p.mid, p.hor, 0.4), 0));
  ctx.fillStyle = haze;
  ctx.fillRect(0, hy - H * 0.05, W, H * 0.08);

  // ---- ближний берег и холм с юртой ----
  for (let k = 1; k < 3; k++) {
    const d = layers[k].depth;
    const dy = ty * d * 0.35 + rise * (0.6 + k * 0.3);
    hillPath(k, tx * d, dy, H + 2);
    const top = layers[k].base * H - layers[k].amp[0] * H + dy;
    const col = k === 1 ? p.hill : p.near;
    const hg = ctx.createLinearGradient(0, top, 0, top + H * 0.1);
    const lit = (k === 1 ? 0.22 : 0.27) + 0.1 * p.moon + 0.12 * p.sun;
    hg.addColorStop(0, css(mixc(mixc(col, SNOW, lit), PEACH, 0.12 * p.glow)));
    hg.addColorStop(0.4, css(mixc(col, SNOW, lit * 0.45)));
    hg.addColorStop(1, css(mixc(col, [0, 0, 0], 0.12)));
    ctx.fillStyle = hg;
    ctx.fill();
    // снежная кромка ловит лунный свет
    ctx.strokeStyle = css(mixc(col, SNOW, 0.55), 0.55);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const pts = profiles[k];
    for (let i = 0; i < pts.length; i++) {
      const x = -PAD + i * STEP + tx * d, y = pts[i] + dy;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke();
    if (k === 2) {
      drawYurt(t, dt, tx * d, dy, p);
      // искорки на снегу
      if (!still) for (const g of glints) {
        const a = Math.max(0, Math.sin(t * g.sp + g.ph)) ** 8;
        if (a < 0.05) continue;
        const gx = g.x + tx * d;
        const gy = hillY(2, g.x) + dy + 6 + (g.ph % 1) * H * 0.05;
        ctx.globalAlpha = a * 0.9;
        ctx.drawImage(glowSprite, gx - 3, gy - 3, 6, 6);
      }
      ctx.globalAlpha = 1;
    }
  }

  drawGrass(t, tx * 22, ty * 6 + rise * 1.3, p);
  drawSnow(dt, t);

  if (sky.flash > 0.01) {
    ctx.fillStyle = `rgba(236,250,255,${sky.flash * 0.22})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawBridge(t: number, dx: number, dy: number, p: Pal): void {
  const [b0, b1] = bridgeSpan();
  const deck = riverTop - 6 + dy;
  const col = css(mixc(p.far, [0, 0, 0], 0.35));
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  // настил
  ctx.fillRect(b0 + dx, deck, b1 - b0, 2.2);
  // пилоны: две опоры-рамы с перекладинами
  const ph = pylonH();
  for (const f of [0.2, 0.8]) {
    const x = b0 + (b1 - b0) * f + dx;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x - 3.5, deck + 6);
    ctx.lineTo(x - 2, deck - ph);
    ctx.moveTo(x + 3.5, deck + 6);
    ctx.lineTo(x + 2, deck - ph);
    ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - 3, deck - ph * 0.35);
    ctx.lineTo(x + 3, deck - ph * 0.35);
    ctx.moveTo(x - 2.5, deck - ph * 0.72);
    ctx.lineTo(x + 2.5, deck - ph * 0.72);
    ctx.moveTo(x - 2.5, deck - ph);
    ctx.lineTo(x + 2.5, deck - ph);
    ctx.stroke();
  }
  // главный трос и подвески
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const c = cablePoint(i / 60, b0, b1);
    if (i) ctx.lineTo(c.x + dx, c.y + dy); else ctx.moveTo(c.x + dx, c.y + dy);
  }
  ctx.stroke();
  ctx.lineWidth = 0.6;
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  for (let i = 1; i < 40; i++) {
    const c = cablePoint(i / 40, b0, b1);
    ctx.moveTo(c.x + dx, c.y + dy);
    ctx.lineTo(c.x + dx, deck);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  // отражение моста
  ctx.globalAlpha = 0.18;
  ctx.fillRect(b0 + dx, riverTop + dy + 4, b1 - b0, 1.5);
  ctx.globalAlpha = 1;
}

function drawYurt(t: number, dt: number, dx: number, dy: number, p: Pal): void {
  const x = yurtX() + dx;
  const y = hillY(2, yurtX()) + dy + 1;
  const s = clamp(W / 390, 1, 1.5);
  const w = 46 * s, h = 17 * s, dome = 14 * s;
  const body = mixc(p.near, [60, 92, 100], 0.25);
  const still = motion.reduced;
  const flick = still ? 1 : 0.9 + 0.1 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1);
  const night = 1 - p.sun * 0.6;
  const hearth = sky.hearth;
  const glow = (0.22 + hearth * 0.35) * flick * night;
  const lg = ctx.createRadialGradient(x, y, 0, x, y, w * (1.4 + hearth));
  lg.addColorStop(0, `rgba(255,190,130,${glow})`);
  lg.addColorStop(1, 'rgba(255,190,130,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(x - w * 2.5, y - w * 2.5, w * 5, w * 5);

  ctx.fillStyle = css(body);
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.lineTo(x - w / 2 + 1.5 * s, y - h);
  ctx.quadraticCurveTo(x - w * 0.3, y - h - dome * 0.85, x - 4 * s, y - h - dome);
  ctx.lineTo(x + 4 * s, y - h - dome);
  ctx.quadraticCurveTo(x + w * 0.3, y - h - dome * 0.85, x + w / 2 - 1.5 * s, y - h);
  ctx.lineTo(x + w / 2, y);
  ctx.closePath();
  ctx.fill();
  // снег на куполе
  ctx.fillStyle = css(mixc(body, SNOW, 0.75));
  ctx.beginPath();
  ctx.moveTo(x - w / 2 + 3 * s, y - h - 1);
  ctx.quadraticCurveTo(x - w * 0.3, y - h - dome * 0.85 - 1.5, x - 4 * s, y - h - dome - 1.2);
  ctx.lineTo(x + 4 * s, y - h - dome - 1.2);
  ctx.quadraticCurveTo(x + w * 0.3, y - h - dome * 0.85 - 1.5, x + w / 2 - 3 * s, y - h - 1);
  ctx.quadraticCurveTo(x + w * 0.2, y - h - dome * 0.55, x, y - h - dome * 0.7);
  ctx.quadraticCurveTo(x - w * 0.2, y - h - dome * 0.55, x - w / 2 + 3 * s, y - h - 1);
  ctx.fill();
  // пояс
  ctx.strokeStyle = css(mixc(body, [255, 230, 200], 0.15));
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 + 1.5 * s, y - h);
  ctx.lineTo(x + w / 2 - 1.5 * s, y - h);
  ctx.stroke();
  // окно и дверь
  const warmA = Math.min(1, 0.95 * flick + hearth * 0.4);
  const warm = `rgba(255,${200 + 20 * flick},${135 + 20 * flick},${warmA})`;
  const gw = (16 + hearth * 14) * s;
  ctx.globalAlpha = Math.min(1, 0.7 * flick * night + 0.2 + hearth * 0.5);
  ctx.drawImage(glowSprite, x - w * 0.22 - gw, y - h * 0.62 - gw, gw * 2, gw * 2);
  ctx.globalAlpha = 1;
  ctx.fillStyle = warm;
  ctx.fillRect(x - w * 0.22 - 3 * s, y - h * 0.78, 6 * s, 4.5 * s);
  ctx.fillRect(x + w * 0.08, y - h * 0.82, 7 * s, h * 0.82);
  yurtBox = { x: x - w / 2 - 6, y: y - h - dome - 8, w: w + 40 * s, h: h + dome + 14 };
  yurtTop = { x, y: y - h - dome - 2 };

  // шәугім на треноге с огоньком
  const kx = x + w / 2 + 14 * s, ky = y + 1;
  kettlePos = { x: kx, y: ky - 13 * s };
  const fire = (0.6 + 0.4 * Math.sin(t * 9.1) * Math.sin(t * 5.3 + 2)) * (still ? 0.8 : 1);
  ctx.globalAlpha = 0.55 * fire + hearth * 0.3;
  ctx.drawImage(glowSprite, kx - 9 * s, ky - 9 * s, 18 * s, 18 * s);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = css(body);
  ctx.lineWidth = 1.1 * s;
  ctx.beginPath();
  ctx.moveTo(kx - 6 * s, ky);
  ctx.lineTo(kx, ky - 15 * s);
  ctx.lineTo(kx + 6 * s, ky);
  ctx.moveTo(kx, ky - 15 * s);
  ctx.lineTo(kx, ky - 11 * s);
  ctx.stroke();
  ctx.fillStyle = css(mixc(body, [200, 150, 120], 0.25));
  ctx.beginPath();
  ctx.ellipse(kx, ky - 7.5 * s, 4.2 * s, 3.4 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(kx + 3.5 * s, ky - 9 * s, 3 * s, 1.2 * s);
  ctx.fillStyle = `rgba(255,200,140,${0.9 * fire})`;
  ctx.fillRect(kx - 1.5 * s, ky - 2 * s, 3 * s, 2 * s);

  // дым из шанырака и пар из носика
  if (!still) {
    if (Math.random() < dt * (3 + hearth * 10)) puffs.push({ x: yurtTop.x + rand(-1, 1), y: yurtTop.y, vx: rand(2, 7), vy: rand(-16, -10), age: 0, life: rand(3, 4.5), r: rand(4, 6) * s, steam: false });
    if (Math.random() < dt * (1.6 + hearth * 12)) puffs.push({ x: kettlePos.x + 6.5 * s, y: kettlePos.y - 2 * s, vx: rand(3, 6), vy: rand(-12, -7), age: 0, life: rand(1.4, 2.2), r: rand(2, 3) * s, steam: true });
  }
  for (let i = puffs.length - 1; i >= 0; i--) {
    const f = puffs[i];
    f.age += dt;
    if (f.age > f.life) { puffs.splice(i, 1); continue; }
    const k = f.age / f.life;
    f.x += (f.vx + Math.sin(t * 1.3 + f.y * 0.05) * 4) * dt;
    f.y += f.vy * dt;
    const r = f.r * (1 + k * 2.5);
    ctx.globalAlpha = (f.steam ? 0.55 : 0.4) * Math.sin(Math.PI * k) * (0.5 + 0.5 * night);
    ctx.drawImage(puffSprite, f.x - r, f.y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
}

function drawGrass(t: number, dx: number, dy: number, p: Pal): void {
  const base = H + dy;
  const col = css(mixc(p.near, [0, 0, 0], 0.3));
  ctx.fillStyle = col;
  ctx.fillRect(0, base - H * 0.008, W, H * 0.016 + Math.abs(dy) + 4);
  ctx.strokeStyle = col;
  ctx.lineCap = 'round';
  const wind = motion.reduced ? 0 : 1;
  const gust = 0.6 + 0.4 * Math.sin(t * 0.23);
  const dry = css(mixc(p.near, [214, 196, 168], 0.35));
  for (const b of blades) {
    const sway = wind * (Math.sin(t * 1.25 + b.x * 0.013 + b.ph) * 0.12 + Math.sin(t * 0.47 + b.x * 0.004) * 0.08 + tilt.x * 0.06) * gust * b.h;
    const bx = b.x + dx;
    const tipx = bx + b.lean + sway, tipy = base - b.h;
    ctx.strokeStyle = b.plume ? dry : col;
    ctx.lineWidth = b.w;
    ctx.beginPath();
    ctx.moveTo(bx, base + 2);
    ctx.quadraticCurveTo(bx + b.lean * 0.2, base - b.h * 0.55, tipx, tipy);
    ctx.stroke();
    if (b.plume) {
      ctx.strokeStyle = css(mixc(p.hor, SNOW, 0.6), 0.3 + 0.15 * p.glow);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(tipx, tipy);
      ctx.quadraticCurveTo(tipx + 5 + sway * 0.6, tipy - 2, tipx + 9 + sway * 1.1, tipy + 5);
      ctx.stroke();
    }
  }
}

/** Под строками шапки звёзды и снег почти гаснут, иначе белое съедает белый текст. */
const underHeader = (x: number, y: number) => (x < 260 ? 0.15 + 0.85 * clamp((y - 90) / 40) : 1);

function drawSnow(dt: number, t: number): void {
  if (!flakes.length) return;
  const still = motion.reduced;
  const wind = still ? 0 : 6 + Math.sin(t * 0.17) * 10 + tilt.x * 22;
  for (const f of flakes) {
    if (!still) {
      // курсор раздувает снежинки
      const dx = f.x - pointer.x, dy = f.y - pointer.y;
      const dd = dx * dx + dy * dy;
      if (dd < 8100) {
        const k = (1 - dd / 8100) * 0.06;
        f.vx += pointer.vx * k * (0.4 + f.d);
      }
      f.vx *= Math.exp(-dt * 1.5);
      f.x += (wind * (0.4 + f.d) + f.vx + Math.sin(t * 0.8 + f.ph) * 8) * dt;
      f.y += f.vy * dt;
      if (f.y > H + 10 || f.x < -50 || f.x > W + 50) Object.assign(f, newFlake(false));
    }
    const r = f.r * 2.2;
    ctx.globalAlpha = (0.35 + f.d * 0.55) * (nearFocus(f.x, f.y) ? 0.5 : 1) * underHeader(f.x, f.y);
    ctx.drawImage(flakeSprite, f.x - r, f.y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
}

export function shootingStar(): void {
  if (motion.reduced || !W) return;
  const dir = Math.random() < 0.7 ? 1 : -1;
  const sp = rand(700, 950) * clamp(W / 700, 0.7, 1.4);
  const ang = rand(0.3, 0.55);
  shoots.push({
    x: dir > 0 ? rand(0.05, 0.6) * W : rand(0.4, 0.95) * W, y: rand(0.04, 0.3) * H,
    vx: Math.cos(ang) * sp * dir, vy: Math.sin(ang) * sp, life: rand(0.7, 1.1), age: 0,
  });
}

/** Что под пальцем: юрта, мост или просто небо. */
export function sceneHit(x: number, y: number): 'yurt' | 'bridge' | 'sky' {
  const inBox = (b: { x: number; y: number; w: number; h: number }) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  if (inBox(yurtBox)) return 'yurt';
  if (inBox(bridgeBox)) return 'bridge';
  return 'sky';
}

/** Где на canvas-сцене луна или мост. */
export function sceneAnchor(name: 'moon' | 'bridge'): { x: number; y: number; r: number; w: number } | null {
  if (name === 'moon') return moon ? { x: moon.x, y: moon.y, r: moon.r, w: moon.r * 2 } : null;
  return { x: bridgeBox.x + bridgeBox.w / 2, y: bridgeBox.y + bridgeBox.h / 2, r: bridgeBox.h / 2, w: bridgeBox.w };
}

/** Фигура созвездия ожила: мир показывает свою часть сцены. */
export function figurePulse(g: number): void {
  sky.figure = g;
  sky.figureAt = performance.now();
}

export function hearthGlow(): void {
  gsap.killTweensOf(sky, 'hearth');
  gsap.timeline().to(sky, { hearth: 1, duration: 0.35, ease: 'power2.out' }).to(sky, { hearth: 0, duration: 2.4, ease: 'sine.inOut' });
}

export function bridgeLights(): void {
  if (motion.reduced) return;
  gsap.killTweensOf(sky, 'bridgeRun');
  gsap.fromTo(sky, { bridgeRun: -0.1 }, { bridgeRun: 1.1, duration: 1.6, ease: 'sine.inOut', onComplete: () => { sky.bridgeRun = -1; } });
}

let skyTween: gsap.core.Tween | null = null;
export function setSky(t: number, duration = 3.5): void {
  skyTween?.kill();
  sky.goal = t;
  if (motion.reduced || duration === 0) {
    skyTween = gsap.to(sky, { t, duration: motion.reduced ? 0.6 : 0, ease: 'none' });
    return;
  }
  skyTween = gsap.to(sky, { t, duration, ease: 'sine.inOut' });
}

export function colorWave(color: string): void {
  sky.waveColor = hex(color);
  gsap.killTweensOf(sky, 'wave');
  if (motion.reduced) return;
  gsap.fromTo(sky, { wave: 0.001 }, { wave: 1, duration: 0.8, ease: 'power1.inOut' });
}

export function lightningFlash(): void {
  if (motion.reduced) return;
  const n = flashes(2);
  if (!n) return;
  const tl = gsap.timeline().to(sky, { flash: 1, duration: 0.05 });
  if (n > 1) tl.to(sky, { flash: 0.2, duration: 0.08 }).to(sky, { flash: 0.8, duration: 0.04 });
  tl.to(sky, { flash: 0, duration: 0.5, ease: 'power2.out' });
}

export const SKY_OF_GROUP = [1, 2, 3, 4, 4.5, 5];
export const SKY_DAWN = 6;
export const SKY_PRE_INTRO = 0;
