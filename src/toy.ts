// Небо после финала: фонарики и птицы. Касание запускает фонарик, смахивание поднимает стаю.
// Свой холст под панелью, кадры из общего цикла.

import { motion, onFrame, rand } from './motion';

interface Lantern { x: number; y: number; vy: number; sway: number; ph: number; age: number; life: number; s: number; warm: number }
interface Bird { x: number; y: number; vx: number; vy: number; ph: number; fr: number; s: number; age: number; life: number }

let cv: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D;
let W = 0, H = 0, DPR = 1;
let glow: HTMLCanvasElement;
const lanterns: Lantern[] = [];
const birds: Bird[] = [];
let dirty = false;
let playing = false;
let down: { x: number; y: number; t: number } | null = null;

function init(): void {
  if (cv) return;
  cv = document.createElement('canvas');
  cv.className = 'toy';
  cv.setAttribute('aria-hidden', 'true');
  document.body.append(cv);
  ctx = cv.getContext('2d')!;
  glow = document.createElement('canvas');
  glow.width = glow.height = 64;
  const g = glow.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,214,150,0.9)');
  gr.addColorStop(0.3, 'rgba(255,170,110,0.35)');
  gr.addColorStop(1, 'rgba(255,150,100,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const resize = () => {
    W = cv!.clientWidth;
    H = cv!.clientHeight;
    DPR = Math.min(devicePixelRatio || 1, 2);
    cv!.width = Math.round(W * DPR);
    cv!.height = Math.round(H * DPR);
  };
  resize();
  addEventListener('resize', resize);
  onFrame(frame);
  addEventListener('pointerdown', onDown);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', () => (down = null));
}

/** Фонарик поднимается из точки. Чем ниже точка, тем он крупнее. */
export function lantern(x: number, y: number, delay = 0): void {
  if (motion.reduced) return;
  init();
  lanterns.push({ x, y, vy: -rand(16, 30), sway: rand(6, 14), ph: rand(0, 6), age: -delay, life: rand(9, 13), s: rand(0.8, 1.15), warm: Math.random() });
}

/** Стая поднимается в сторону взмаха. */
export function flock(x: number, y: number, dx: number, dy: number): void {
  if (motion.reduced) return;
  init();
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = Math.min(-0.35, dy / len);
  const n = 9 + Math.floor(Math.random() * 5);
  for (let k = 0; k < n; k++) {
    const sp = rand(110, 160);
    birds.push({
      x: x + rand(-50, 50), y: y + rand(-30, 30), vx: ux * sp + rand(-15, 15), vy: uy * sp + rand(-15, 10),
      ph: rand(0, 6), fr: rand(7, 10), s: rand(0.7, 1.2), age: -k * 0.06, life: 5,
    });
  }
}

/** После финала небо становится игрушкой. */
export function toyOn(on: boolean): void {
  if (on && motion.reduced) return;
  if (on) init();
  playing = on;
  if (!on) down = null;
}

export function toyBusy(): boolean {
  return lanterns.length > 0 || birds.length > 0;
}

const blocked = (e: Event) => (e.target as Element | null)?.closest?.('#stage, header, button, a, input, textarea, .picklist, .pickable');

function onDown(e: PointerEvent): void {
  if (!playing || blocked(e)) return;
  down = { x: e.clientX, y: e.clientY, t: performance.now() };
}
function onUp(e: PointerEvent): void {
  if (!playing || !down) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y, dt = performance.now() - down.t;
  const d = Math.hypot(dx, dy);
  if (d < 12 && dt < 600) lantern(e.clientX, e.clientY);
  else if (d > 50) flock(down.x, down.y, dx, dy);
  down = null;
}

function drawLantern(L: Lantern, t: number): void {
  const k = L.age / L.life;
  const a = Math.min(1, L.age * 1.5) * (1 - Math.max(0, (k - 0.7) / 0.3));
  if (a <= 0) return;
  // уходя вверх, фонарик уменьшается: он улетает вдаль
  const s = L.s * (1 - k * 0.6);
  const x = L.x + Math.sin(t * 0.9 + L.ph) * L.sway * k;
  const y = L.y;
  const flick = 0.85 + 0.15 * Math.sin(t * 9 + L.ph * 3);
  ctx.globalAlpha = a * flick;
  ctx.globalCompositeOperation = 'lighter';
  const g = 70 * s;
  ctx.drawImage(glow, x - g / 2, y - g / 2, g, g);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = a;
  const w = 9 * s, h = 12 * s;
  const body = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
  body.addColorStop(0, L.warm > 0.5 ? 'rgba(255,190,120,0.95)' : 'rgba(255,170,140,0.95)');
  body.addColorStop(1, 'rgba(255,236,190,1)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.42, y - h / 2);
  ctx.lineTo(x + w * 0.42, y - h / 2);
  ctx.quadraticCurveTo(x + w * 0.62, y, x + w * 0.36, y + h / 2);
  ctx.lineTo(x - w * 0.36, y + h / 2);
  ctx.quadraticCurveTo(x - w * 0.62, y, x - w * 0.42, y - h / 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawBird(b: Bird, t: number): void {
  const a = Math.min(1, b.age * 3) * Math.min(1, (b.life - b.age) * 1.2);
  if (a <= 0) return;
  const f = Math.sin(t * b.fr + b.ph);
  const s = 7 * b.s;
  ctx.globalAlpha = a * 0.85;
  ctx.strokeStyle = 'rgb(48,36,72)';
  ctx.lineWidth = 1.6 * b.s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(b.x - s, b.y - f * s * 0.6);
  ctx.quadraticCurveTo(b.x - s * 0.4, b.y - s * 0.3 - f * s * 0.2, b.x, b.y);
  ctx.quadraticCurveTo(b.x + s * 0.4, b.y - s * 0.3 - f * s * 0.2, b.x + s, b.y - f * s * 0.6);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function frame(t: number, dt: number): void {
  if (!cv) return;
  if (!lanterns.length && !birds.length) {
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
  for (let i = lanterns.length - 1; i >= 0; i--) {
    const L = lanterns[i];
    L.age += dt;
    if (L.age < 0) continue;
    L.y += L.vy * dt;
    if (L.age > L.life || L.y < -40) {
      lanterns.splice(i, 1);
      continue;
    }
    drawLantern(L, t);
  }
  for (let i = birds.length - 1; i >= 0; i--) {
    const b = birds[i];
    b.age += dt;
    if (b.age < 0) continue;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy -= 6 * dt;
    if (b.age > b.life) {
      birds.splice(i, 1);
      continue;
    }
    drawBird(b, t);
  }
}
