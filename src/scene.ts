// Небо и степь на одном canvas: градиент, Млечный Путь, звёзды, дымка,
// холмы в три плана, юрта со светом в окне, ковыль на переднем плане, падающие звёзды.

import gsap from 'gsap';
import { clamp, motion, onFrame, quality, rand, tilt } from './motion';

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixc = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

interface Pal {
  top: RGB; mid: RGB; hor: RGB; glow: number; stars: number; mw: number;
  far: RGB; hill: RGB; near: RGB; haze: number; sun: number;
}
const pal = (o: { [K in keyof Pal]: Pal[K] extends RGB ? string : number }): Pal => {
  const out: any = {};
  for (const k in o) out[k] = typeof (o as any)[k] === 'string' ? hex((o as any)[k]) : (o as any)[k];
  return out;
};

// 0: светлый закат до заставки, 1: закат, 2: сумерки, 3: ранняя ночь,
// 4: глубокая ночь с Млечным Путём, 5: предрассветный час, 6: рассвет.
const PAL: Pal[] = [
  pal({ top: '#145463', mid: '#2f7279', hor: '#f09a78', glow: 1, stars: 0, mw: 0, far: '#3b5058', hill: '#1b3d45', near: '#082a32', haze: 0.35, sun: 0.9 }),
  pal({ top: '#0a3843', mid: '#1b5a61', hor: '#e98a6c', glow: 0.9, stars: 0.35, mw: 0, far: '#2d434b', hill: '#13333b', near: '#05222a', haze: 0.3, sun: 0.55 }),
  pal({ top: '#08303a', mid: '#17525a', hor: '#e2806c', glow: 0.7, stars: 0.6, mw: 0.05, far: '#233a42', hill: '#0f2e36', near: '#05222a', haze: 0.26, sun: 0.25 }),
  pal({ top: '#052630', mid: '#0f4049', hor: '#b2665d', glow: 0.45, stars: 0.82, mw: 0.25, far: '#1a323a', hill: '#0b2830', near: '#041e25', haze: 0.2, sun: 0 }),
  pal({ top: '#021820', mid: '#072d36', hor: '#3e5458', glow: 0.18, stars: 1, mw: 1, far: '#12282f', hill: '#081f26', near: '#03181e', haze: 0.16, sun: 0 }),
  pal({ top: '#04202a', mid: '#0f3d48', hor: '#98695d', glow: 0.4, stars: 0.72, mw: 0.4, far: '#182f37', hill: '#0b252d', near: '#041c23', haze: 0.24, sun: 0.1 }),
  pal({ top: '#0c3f4c', mid: '#24606a', hor: '#ffb08a', glow: 1, stars: 0.14, mw: 0, far: '#34505a', hill: '#18393f', near: '#062329', haze: 0.34, sun: 1 }),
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
  t: 1, // положение в палитре
  intro: 1, // 0..1: звёзды проступают по одной
  hills: 1, // 0..1: холмы поднимаются снизу
  flash: 0, // вспышка молнии
  wave: 0, // 0..1: проход волны цвета
  waveColor: [255, 255, 255] as RGB,
};

interface Star { x: number; y: number; r: number; a: number; ph: number; sp: number; ap: number; warm: boolean }
interface Shoot { x: number; y: number; vx: number; vy: number; life: number; age: number }
interface Blade { x: number; h: number; lean: number; ph: number; w: number; plume: boolean }

let cv: HTMLCanvasElement, ctx: CanvasRenderingContext2D;
let W = 0, H = 0, DPR = 1;
let stars: Star[] = [];
let blades: Blade[] = [];
let shoots: Shoot[] = [];
let mw: HTMLCanvasElement | null = null;
let glowSprite: HTMLCanvasElement;
let nextShoot = 0;
const layers: { base: number; amp: number[]; fr: number[]; ph: number[]; depth: number }[] = [];
let profiles: number[][] = [];
const STEP = 10;
const PAD = 48;

function sprite(size: number, inner: string, outer: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner);
  gr.addColorStop(0.25, outer);
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return c;
}

export function initScene(canvas: HTMLCanvasElement): void {
  cv = canvas;
  ctx = cv.getContext('2d', { alpha: false })!;
  glowSprite = sprite(64, 'rgba(255,246,236,1)', 'rgba(255,236,220,.35)');
  const seed = [
    { base: 0.745, amp: [0.034, 0.018, 0.008], fr: [1.3, 3.1, 7.7], depth: 5 },
    { base: 0.8, amp: [0.026, 0.014, 0.006], fr: [1.9, 4.3, 9.1], depth: 10 },
    { base: 0.868, amp: [0.022, 0.01, 0.004], fr: [1.1, 3.7, 11.3], depth: 16 },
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

function resize(): void {
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  const capped = Math.min(devicePixelRatio || 1, quality.level >= 1 ? 2 : quality.level >= 0.5 ? 1.5 : 1);
  if (w === W && h === H && capped === DPR && stars.length) return;
  W = w; H = h; DPR = capped;
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);

  const n = Math.round(clamp((W * H) / 2600, 130, 380) * quality.level);
  stars = Array.from({ length: n }, () => {
    const big = Math.random() < 0.06;
    return {
      x: Math.random() * W,
      y: H * 0.8 * Math.pow(Math.random(), 1.35),
      r: big ? rand(1.2, 1.8) : rand(0.35, 1.05),
      a: big ? rand(0.75, 1) : rand(0.35, 0.9),
      ph: rand(0, Math.PI * 2),
      sp: rand(0.4, 1.6),
      ap: Math.random(),
      warm: Math.random() < 0.5,
    };
  });

  const bn = Math.round((W / 4.2) * quality.level);
  blades = Array.from({ length: bn }, (_, i) => {
    const plume = Math.random() < 0.12;
    return {
      x: (i / bn) * (W + 60) - 30 + rand(-3, 3),
      h: plume ? rand(0.07, 0.12) * H : rand(0.02, 0.065) * H,
      lean: rand(-6, 10),
      ph: rand(0, 6),
      w: rand(1, 2.1),
      plume,
    };
  });

  profiles = layers.map((L) => {
    const pts: number[] = [];
    for (let x = -PAD; x <= W + PAD; x += STEP) {
      const u = x / Math.max(W, 360);
      let y = L.base * H;
      L.amp.forEach((a, k) => (y += Math.sin(u * L.fr[k] * Math.PI + L.ph[k]) * a * H));
      pts.push(y);
    }
    return pts;
  });
  // ровная площадка под юрту на ближнем холме
  const near = profiles[2];
  const yx = yurtX();
  const idx = Math.round((yx + PAD) / STEP);
  const flat = near[idx];
  for (let k = -6; k <= 6; k++) {
    const j = idx + k;
    if (near[j] != null) near[j] = flat + (near[j] - flat) * Math.min(1, Math.abs(k) / 6) ** 2;
  }
  buildMilkyWay();
}

function yurtX(): number {
  return W < 700 ? W * 0.76 : W * 0.8;
}

function buildMilkyWay(): void {
  if (quality.level < 0.4) {
    mw = null;
    return;
  }
  const s = 0.5;
  const c = document.createElement('canvas');
  c.width = Math.round(W * s);
  c.height = Math.round(H * 0.8 * s);
  const g = c.getContext('2d')!;
  g.scale(s, s);
  const x0 = -W * 0.1, y0 = H * 0.78, x1 = W * 1.1, y1 = H * 0.02;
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
  // тёмная пылевая полоса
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

function hillPath(k: number, dx: number, dy: number): void {
  const pts = profiles[k];
  ctx.beginPath();
  ctx.moveTo(-PAD + dx, H + 2);
  for (let i = 0; i < pts.length; i++) ctx.lineTo(-PAD + i * STEP + dx, pts[i] + dy);
  ctx.lineTo(W + PAD + dx, H + 2);
  ctx.closePath();
}

function hillY(k: number, x: number): number {
  const pts = profiles[k];
  const f = (x + PAD) / STEP;
  const i = clamp(Math.floor(f), 0, pts.length - 2);
  return pts[i] + (pts[i + 1] - pts[i]) * (f - i);
}

function draw(t: number, dt: number): void {
  if (!W) return;
  const p = palAt(sky.t);
  const tx = tilt.x, ty = tilt.y;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // небо
  const horizon = H * 0.79;
  const gr = ctx.createLinearGradient(0, 0, 0, horizon);
  gr.addColorStop(0, css(p.top));
  gr.addColorStop(0.58, css(p.mid));
  gr.addColorStop(1, css(p.hor));
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, W, H);

  // свечение у горизонта
  if (p.glow > 0.01) {
    const sx = W * (0.38 + 0.36 * clamp(sky.t - 5)) + tx * 4;
    const rg = ctx.createRadialGradient(sx, horizon, 0, sx, horizon, Math.max(W, H) * 0.7);
    rg.addColorStop(0, css(mixc(p.hor, [255, 226, 196], 0.35), 0.55 * p.glow));
    rg.addColorStop(0.35, css(p.hor, 0.2 * p.glow));
    rg.addColorStop(1, css(p.hor, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  }

  // Млечный Путь
  if (mw && p.mw > 0.01) {
    ctx.globalAlpha = p.mw * 0.9;
    ctx.drawImage(mw, tx * 2, ty * 1, W, H * 0.8);
    ctx.globalAlpha = 1;
  }

  // звёзды
  const sa = p.stars;
  if (sa > 0.01) {
    const still = motion.reduced;
    for (const s of stars) {
      const reveal = clamp((sky.intro - s.ap * 0.92) * 10);
      if (reveal <= 0) continue;
      const tw = still ? 0.8 : 0.55 + 0.45 * Math.sin(t * s.sp + s.ph) * Math.sin(t * s.sp * 0.37 + s.ph * 2);
      const fade = clamp((horizon - s.y) / (H * 0.18));
      const a = s.a * tw * sa * reveal * fade;
      if (a < 0.02) continue;
      const x = s.x + tx * 3, y = s.y + ty * 1.5;
      if (s.r > 1.15) {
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

  // падающие звёзды
  if (!motion.reduced && t > nextShoot && sky.intro >= 1) {
    shootingStar();
    nextShoot = t + rand(15, 25);
  }
  for (let i = shoots.length - 1; i >= 0; i--) {
    const s = shoots[i];
    s.age += dt;
    if (s.age > s.life) {
      shoots.splice(i, 1);
      continue;
    }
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

  // волна выбранного цвета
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
    const r = Math.min(W, H) * 0.055;
    const sx = W * 0.74 + tx * 5;
    const sy = hillY(0, W * 0.74) + r * 0.9 - k * r * 0.75;
    const sg = ctx.createRadialGradient(sx, sy, r * 0.2, sx, sy, r * 4);
    sg.addColorStop(0, `rgba(255,236,206,${0.9 * k})`);
    sg.addColorStop(0.25, `rgba(255,196,150,${0.35 * k})`);
    sg.addColorStop(1, 'rgba(255,180,140,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx - r * 4, sy - r * 4, r * 8, r * 8);
    ctx.fillStyle = `rgba(255,236,206,${k})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // холмы, дымка между планами
  const rise = (1 - sky.hills) * H * 0.32;
  const L = [p.far, p.hill, p.near];
  for (let k = 0; k < 3; k++) {
    const d = layers[k].depth;
    const dy = ty * d * 0.35 + rise * (0.6 + k * 0.3);
    hillPath(k, tx * d, dy);
    // верхняя кромка чуть светлее от свечения неба
    const top = layers[k].base * H - layers[k].amp[0] * H + dy;
    const hg = ctx.createLinearGradient(0, top, 0, top + H * 0.12);
    hg.addColorStop(0, css(mixc(L[k], p.hor, 0.1 * p.glow * (k === 0 ? 1.6 : 0.6))));
    hg.addColorStop(1, css(L[k]));
    ctx.fillStyle = hg;
    ctx.fill();
    if (k < 2) {
      const hy = layers[k + 1].base * H + dy;
      const haze = ctx.createLinearGradient(0, hy - H * 0.07, 0, hy + H * 0.02);
      haze.addColorStop(0, css(mixc(p.mid, p.hor, 0.4), 0));
      haze.addColorStop(0.7, css(mixc(p.mid, p.hor, 0.4), p.haze * (k === 0 ? 0.75 : 0.45)));
      haze.addColorStop(1, css(mixc(p.mid, p.hor, 0.4), 0));
      ctx.fillStyle = haze;
      ctx.fillRect(0, hy - H * 0.07, W, H * 0.09);
    }
    if (k === 2) drawYurt(t, tx * d, dy, p);
  }

  // ковыль и трава
  drawGrass(t, tx * 22, ty * 6 + rise * 1.3, p);

  // вспышка молнии
  if (sky.flash > 0.01) {
    ctx.fillStyle = `rgba(236,250,255,${sky.flash * 0.22})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawYurt(t: number, dx: number, dy: number, p: Pal): void {
  const x = yurtX() + dx;
  const y = hillY(2, yurtX()) + dy + 1;
  const s = clamp(W / 390, 1, 1.5);
  const w = 46 * s, h = 17 * s, dome = 14 * s;
  const body = mixc(p.near, [40, 70, 76], 0.22);
  // тёплый свет на земле
  const flick = motion.reduced ? 1 : 0.9 + 0.1 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1);
  const night = 1 - p.sun * 0.6;
  const lg = ctx.createRadialGradient(x, y, 0, x, y, w * 1.4);
  lg.addColorStop(0, `rgba(255,190,120,${0.22 * flick * night})`);
  lg.addColorStop(1, 'rgba(255,190,120,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(x - w * 1.5, y - w * 1.5, w * 3, w * 3);
  // стены и купол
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
  // шанырак и пояс
  ctx.strokeStyle = css(mixc(body, [255, 230, 200], 0.12));
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 + 1.5 * s, y - h);
  ctx.lineTo(x + w / 2 - 1.5 * s, y - h);
  ctx.moveTo(x - 5 * s, y - h - dome - 1.5 * s);
  ctx.lineTo(x + 5 * s, y - h - dome - 1.5 * s);
  ctx.stroke();
  // окно и дверь
  const warm = `rgba(255,${200 + 20 * flick},${130 + 20 * flick},${0.95 * flick})`;
  const gw = 16 * s;
  ctx.globalAlpha = 0.7 * flick * night + 0.2;
  ctx.drawImage(glowSprite, x - w * 0.22 - gw, y - h * 0.62 - gw, gw * 2, gw * 2);
  ctx.globalAlpha = 1;
  ctx.fillStyle = warm;
  ctx.fillRect(x - w * 0.22 - 3 * s, y - h * 0.78, 6 * s, 4.5 * s);
  ctx.fillRect(x + w * 0.08, y - h * 0.82, 7 * s, h * 0.82);
}

function drawGrass(t: number, dx: number, dy: number, p: Pal): void {
  const base = H + dy;
  const col = css(mixc(p.near, [0, 0, 0], 0.35));
  ctx.fillStyle = col;
  ctx.fillRect(0, base - H * 0.012, W, H * 0.02 + Math.abs(dy) + 4);
  ctx.strokeStyle = col;
  ctx.lineCap = 'round';
  const wind = motion.reduced ? 0 : 1;
  const gust = 0.6 + 0.4 * Math.sin(t * 0.23);
  for (const b of blades) {
    const sway = wind * (Math.sin(t * 1.25 + b.x * 0.013 + b.ph) * 0.14 + Math.sin(t * 0.47 + b.x * 0.004) * 0.1) * gust * b.h;
    const bx = b.x + dx;
    const tipx = bx + b.lean + sway;
    const tipy = base - b.h;
    ctx.lineWidth = b.w;
    ctx.beginPath();
    ctx.moveTo(bx, base + 2);
    ctx.quadraticCurveTo(bx + b.lean * 0.2, base - b.h * 0.55, tipx, tipy);
    ctx.stroke();
    if (b.plume) {
      // перистая метёлка ковыля ловит свет неба
      ctx.strokeStyle = css(mixc(p.hor, [255, 243, 234], 0.6), 0.32 + 0.2 * p.glow);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(tipx, tipy);
      ctx.quadraticCurveTo(tipx + 8 + sway * 0.6, tipy - 4, tipx + 16 + sway * 1.2, tipy + 8);
      ctx.stroke();
      ctx.strokeStyle = col;
    }
  }
}

export function shootingStar(): void {
  if (motion.reduced || !W) return;
  const dir = Math.random() < 0.7 ? 1 : -1;
  const sp = rand(700, 950) * clamp(W / 700, 0.7, 1.4);
  const ang = rand(0.3, 0.55);
  shoots.push({
    x: dir > 0 ? rand(0.05, 0.6) * W : rand(0.4, 0.95) * W,
    y: rand(0.04, 0.3) * H,
    vx: Math.cos(ang) * sp * dir,
    vy: Math.sin(ang) * sp,
    life: rand(0.7, 1.1),
    age: 0,
  });
}

let skyTween: gsap.core.Tween | null = null;
export function setSky(t: number, duration = 3.5): void {
  skyTween?.kill();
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
  gsap.timeline()
    .to(sky, { flash: 1, duration: 0.05 })
    .to(sky, { flash: 0.2, duration: 0.08 })
    .to(sky, { flash: 0.8, duration: 0.04 })
    .to(sky, { flash: 0, duration: 0.5, ease: 'power2.out' });
}

/** Положение палитры для созвездия: закат, сумерки, ранняя ночь, глубокая ночь, поздняя ночь, предрассветный час. */
export const SKY_OF_GROUP = [1, 2, 3, 4, 4.5, 5];
export const SKY_DAWN = 6;
export const SKY_PRE_INTRO = 0;
