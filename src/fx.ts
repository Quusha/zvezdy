// Частицы поверх интерфейса: искра со шлейфом, вспышка, кольцо света, звёздный дождь.

import { clamp, motion, onFrame, quality, rand } from './motion';

type Pt = { x: number; y: number };
interface Flight { from: Pt; to: () => Pt; t: number; dur: number; bend: number; hit: () => void; done: boolean; last: Pt }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; age: number; size: number; warm: boolean; drag: number }
interface Ring { x: number; y: number; age: number; life: number; r: number }
interface Drop { x: number; y: number; vx: number; vy: number; len: number; age: number; life: number }

let cv: HTMLCanvasElement, ctx: CanvasRenderingContext2D;
let W = 0, H = 0, DPR = 1;
let glow: HTMLCanvasElement, warmGlow: HTMLCanvasElement;
const flights: Flight[] = [];
const sparks: Spark[] = [];
const rings: Ring[] = [];
const drops: Drop[] = [];
let rainUntil = 0;
let rainAcc = 0;
let dirty = false;

function sprite(c0: string, c1: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, c0);
  gr.addColorStop(0.22, c1);
  gr.addColorStop(1, 'rgba(255,200,170,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return c;
}

export function initFx(canvas: HTMLCanvasElement): void {
  cv = canvas;
  ctx = cv.getContext('2d')!;
  glow = sprite('rgba(255,250,244,1)', 'rgba(255,238,224,.45)');
  warmGlow = sprite('rgba(255,236,214,1)', 'rgba(255,157,135,.4)');
  const resize = () => {
    W = cv.clientWidth;
    H = cv.clientHeight;
    DPR = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
  };
  resize();
  addEventListener('resize', resize);
  onFrame(frame);
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function bez(a: Pt, c: Pt, b: Pt, t: number): Pt {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

/** Искра летит по дуге к живой точке (звезда может сдвигаться при прокрутке). */
export function flySpark(from: Pt, to: () => Pt, dur: number, hit: () => void): void {
  if (motion.reduced) {
    hit();
    return;
  }
  flights.push({ from, to, t: 0, dur, bend: Math.random() < 0.5 ? -1 : 1, hit, done: false, last: from });
}

export function burst(x: number, y: number, n = 22): void {
  if (motion.reduced) return;
  const count = Math.round(n * quality.level);
  for (let i = 0; i < count; i++) {
    const a = rand(0, Math.PI * 2);
    const sp = rand(40, 170);
    sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.35, 0.8), age: 0, size: rand(3, 7), warm: i % 3 === 0, drag: 3.2 });
  }
  rings.push({ x, y, age: 0, life: 0.55, r: 46 });
  rings.push({ x, y, age: -0.08, life: 0.7, r: 26 });
}

/** Маленькая россыпь искр: от касания неба или от набора текста. */
export function twinkle(x: number, y: number, n = 6, spread = 60): void {
  if (motion.reduced) return;
  for (let i = 0; i < n; i++) {
    const a = rand(-Math.PI, 0);
    const sp = rand(spread * 0.3, spread);
    sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.4, 0.9), age: 0, size: rand(3, 6), warm: Math.random() < 0.4, drag: 2.4 });
  }
}

/** Кольцо света там, где коснулись. */
export function ring(x: number, y: number, r = 34): void {
  if (motion.reduced) return;
  rings.push({ x, y, age: 0, life: 0.6, r });
}

export function rain(seconds: number): void {
  if (motion.reduced) return;
  rainUntil = performance.now() / 1000 + seconds;
}

/** Пропуск сцены касанием: все искры сразу попадают в цель. */
export function finishFlights(): void {
  for (const f of flights) if (!f.done) {
    f.done = true;
    f.hit();
  }
  flights.length = 0;
}

function frame(t: number, dt: number): void {
  const raining = t < rainUntil;
  if (!flights.length && !sparks.length && !rings.length && !drops.length && !raining) {
    if (dirty) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      dirty = false;
    }
    return;
  }
  dirty = true;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';

  for (let i = flights.length - 1; i >= 0; i--) {
    const f = flights[i];
    f.t += dt / f.dur;
    const end = f.to();
    const k = ease(clamp(f.t));
    const dx = end.x - f.from.x, dy = end.y - f.from.y;
    const dist = Math.hypot(dx, dy);
    // контрольная точка дуги: перпендикуляр к пути, всегда выгнутый вверх
    let px = -dy / (dist || 1), py = dx / (dist || 1);
    if (py > 0 || (py === 0 && f.bend < 0)) { px = -px; py = -py; }
    const ctrl = { x: (f.from.x + end.x) / 2 + px * dist * 0.32, y: (f.from.y + end.y) / 2 + py * dist * 0.32 };
    const p = bez(f.from, ctrl, end, k);
    // шлейф: частицы вдоль пройденного отрезка
    const seg = Math.hypot(p.x - f.last.x, p.y - f.last.y);
    const n = Math.min(8, Math.ceil(seg / 5)) * (quality.level < 0.6 ? 0.5 : 1);
    for (let j = 0; j < n; j++) {
      const q = j / Math.max(1, n);
      sparks.push({
        x: f.last.x + (p.x - f.last.x) * q + rand(-1.5, 1.5),
        y: f.last.y + (p.y - f.last.y) * q + rand(-1.5, 1.5),
        vx: rand(-12, 12), vy: rand(-6, 14), life: rand(0.25, 0.55), age: 0, size: rand(4, 9), warm: Math.random() < 0.55, drag: 1.5,
      });
    }
    f.last = p;
    ctx.globalAlpha = 1;
    ctx.drawImage(warmGlow, p.x - 18, p.y - 18, 36, 36);
    ctx.drawImage(glow, p.x - 7, p.y - 7, 14, 14);
    if (f.t >= 1) {
      flights.splice(i, 1);
      if (!f.done) {
        f.done = true;
        f.hit();
      }
    }
  }

  if (raining) {
    rainAcc += dt * 26 * quality.level;
    while (rainAcc > 1) {
      rainAcc--;
      const sp = rand(380, 720);
      const a = rand(1.0, 1.25);
      drops.push({ x: rand(-0.2, 1) * W, y: rand(-0.1, 0.35) * H, vx: Math.cos(a - 0.6) * sp, vy: Math.sin(a) * sp, len: rand(0.06, 0.12), age: 0, life: rand(0.6, 1.2) });
    }
  }
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.age += dt;
    if (d.age > d.life) {
      drops.splice(i, 1);
      continue;
    }
    const x = d.x + d.vx * d.age, y = d.y + d.vy * d.age;
    const a = Math.sin((Math.PI * d.age) / d.life) * 0.85;
    const g = ctx.createLinearGradient(x - d.vx * d.len, y - d.vy * d.len, x, y);
    g.addColorStop(0, 'rgba(255,243,234,0)');
    g.addColorStop(1, `rgba(255,243,234,${a})`);
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x - d.vx * d.len, y - d.vy * d.len);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.globalAlpha = a;
    ctx.drawImage(glow, x - 5, y - 5, 10, 10);
    ctx.globalAlpha = 1;
  }

  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.age += dt;
    if (s.age > s.life) {
      sparks.splice(i, 1);
      continue;
    }
    const k = 1 - s.age / s.life;
    s.vx *= 1 - s.drag * dt;
    s.vy *= 1 - s.drag * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    ctx.globalAlpha = k * k;
    const z = s.size * (0.4 + 0.6 * k);
    ctx.drawImage(s.warm ? warmGlow : glow, s.x - z, s.y - z, z * 2, z * 2);
  }

  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.age += dt;
    if (r.age > r.life) {
      rings.splice(i, 1);
      continue;
    }
    if (r.age < 0) continue;
    const k = r.age / r.life;
    const e = 1 - Math.pow(1 - k, 3);
    ctx.globalAlpha = (1 - k) * 0.8;
    ctx.strokeStyle = '#ffe7da';
    ctx.lineWidth = 2 * (1 - k) + 0.5;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 4 + r.r * e, 0, Math.PI * 2);
    ctx.stroke();
    if (k < 0.3) {
      const fz = 30 * (1 - k / 0.3);
      ctx.globalAlpha = 1 - k / 0.3;
      ctx.drawImage(glow, r.x - fz, r.y - fz, fz * 2, fz * 2);
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
