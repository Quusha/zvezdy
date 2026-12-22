// Активность второго мира: «Нарисуй что-нибудь на стекле».
// Экран затягивает иней от краёв. Палец оттаивает линию, за ней тёплая комната:
// лампа, окно, гирлянда. Иней медленно затягивает рисунок обратно.

import { hearthGlow } from '../scene';
import { tink } from '../audio';
import { CREAM, GOLD, PEACH, rgba, rnd } from '../vig/kit';
import { surface } from './surface';

const S = 0.5; // слои в половинном разрешении: дёшево и мягко
let frost: HTMLCanvasElement, room: HTMLCanvasElement, mask: HTMLCanvasElement, mix: HTMLCanvasElement;
let fw = 0, fh = 0;
let appear = 0;
let last: [number, number] | null = null;
let drawn = 0;
let tinkAt = 0;
let regrow = 0;

const mk = () => document.createElement('canvas');
const ctx = (cv: HTMLCanvasElement) => cv.getContext('2d')!;

/** Иней: густой по краям, с ветками-папоротниками, прозрачнее к середине. */
function paintFrost(w: number, h: number): void {
  const c = ctx(frost);
  c.clearRect(0, 0, w, h);
  const g = c.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.15, w / 2, h * 0.45, Math.hypot(w, h) * 0.6);
  g.addColorStop(0, 'rgba(220,230,255,0.16)');
  g.addColorStop(0.6, 'rgba(225,234,255,0.42)');
  g.addColorStop(1, 'rgba(235,242,255,0.8)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  // ветки инея растут от краёв к середине
  const n = Math.round((w + h) / 14);
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const side = Math.floor(rnd(0, 4));
    let x = side === 0 ? 0 : side === 1 ? w : rnd(0, w);
    let y = side === 2 ? 0 : side === 3 ? h : rnd(0, h);
    let a = Math.atan2(h / 2 - y, w / 2 - x) + rnd(-0.6, 0.6);
    const L = rnd(0.12, 0.34) * Math.min(w, h);
    fern(c, x, y, a, L, 3);
    x = y = a = 0;
  }
  // мелкая искристая крупа
  for (let i = 0; i < (w * h) / 90; i++) {
    const x = rnd(0, w), y = rnd(0, h);
    const edge = Math.max(Math.abs(x / w - 0.5), Math.abs(y / h - 0.5)) * 2;
    c.fillStyle = `rgba(255,255,255,${0.08 + 0.4 * edge * Math.random()})`;
    c.fillRect(x, y, 1, 1);
  }
}

function fern(c: CanvasRenderingContext2D, x: number, y: number, a: number, L: number, depth: number): void {
  const steps = 8;
  c.strokeStyle = `rgba(250,252,255,${0.18 + depth * 0.08})`;
  c.lineWidth = 0.4 + depth * 0.35;
  let px = x, py = y;
  for (let i = 1; i <= steps; i++) {
    a += rnd(-0.18, 0.18);
    const nx = px + Math.cos(a) * (L / steps), ny = py + Math.sin(a) * (L / steps);
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(nx, ny);
    c.stroke();
    if (depth > 0 && i % 2 === 0) {
      fern(c, nx, ny, a + 0.9, L * 0.32, depth - 1);
      fern(c, nx, ny, a - 0.9, L * 0.32, depth - 1);
    }
    px = nx;
    py = ny;
  }
}

/** Тёплая комната за стеклом: стена, лампа, окно напротив, гирлянда, полка с чашками. */
function paintRoom(w: number, h: number): void {
  const c = ctx(room);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#5a3046');
  g.addColorStop(0.55, '#a8574e');
  g.addColorStop(1, '#e09a63');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  // ковёр-узор на стене
  c.strokeStyle = 'rgba(255,210,150,0.18)';
  c.lineWidth = 1.5;
  const step = Math.max(26, w / 14);
  for (let y = step / 2; y < h * 0.62; y += step) {
    for (let x = (y / step) % 2 ? step / 2 : 0; x < w + step; x += step) {
      c.beginPath();
      c.moveTo(x, y - step * 0.32);
      c.lineTo(x + step * 0.32, y);
      c.lineTo(x, y + step * 0.32);
      c.lineTo(x - step * 0.32, y);
      c.closePath();
      c.stroke();
    }
  }
  // лампы и тёплые пятна
  const lamps: [number, number, number][] = [[0.2, 0.25, 0.35], [0.78, 0.32, 0.3], [0.5, 0.7, 0.45]];
  for (const [lx, ly, lr] of lamps) {
    const r = Math.min(w, h) * lr;
    const lg = c.createRadialGradient(lx * w, ly * h, 0, lx * w, ly * h, r);
    lg.addColorStop(0, 'rgba(255,236,180,0.85)');
    lg.addColorStop(0.3, 'rgba(255,190,120,0.35)');
    lg.addColorStop(1, 'rgba(255,170,110,0)');
    c.fillStyle = lg;
    c.fillRect(0, 0, w, h);
  }
  // гирлянда по верху
  for (let i = 0; i < 24; i++) {
    const x = (i / 23) * w, y = h * 0.08 + Math.sin((i / 23) * Math.PI) * h * 0.06;
    const rgb = [GOLD, PEACH, CREAM][i % 3];
    const bg = c.createRadialGradient(x, y, 0, x, y, 10);
    bg.addColorStop(0, rgba(rgb, 0.95));
    bg.addColorStop(1, rgba(rgb, 0));
    c.fillStyle = bg;
    c.fillRect(x - 10, y - 10, 20, 20);
  }
  // полка с пиалами
  c.fillStyle = 'rgba(70,36,40,0.8)';
  c.fillRect(w * 0.08, h * 0.5, w * 0.34, 4);
  for (let i = 0; i < 4; i++) {
    c.fillStyle = 'rgba(255,240,226,0.85)';
    c.beginPath();
    c.ellipse(w * (0.12 + i * 0.08), h * 0.5 - 6, 8, 6, 0, Math.PI, Math.PI * 2);
    c.fill();
  }
}

function brush(x: number, y: number, r: number, a = 1): void {
  const c = ctx(mask);
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,255,255,${a})`);
  g.addColorStop(0.55, `rgba(255,255,255,${a * 0.85})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function stroke(x: number, y: number): void {
  const sx = x * S, sy = y * S;
  const r = Math.max(7, Math.min(fw, fh) * 0.024);
  if (last) {
    const [lx, ly] = last;
    const d = Math.hypot(sx - lx, sy - ly);
    const n = Math.max(1, Math.ceil(d / (r * 0.35)));
    for (let i = 1; i <= n; i++) brush(lx + ((sx - lx) * i) / n, ly + ((sy - ly) * i) / n, r);
    drawn += d;
  } else brush(sx, sy, r);
  last = [sx, sy];
  const now = performance.now();
  if (drawn > 120 && now - tinkAt > 900) {
    tinkAt = now;
    drawn = 0;
    tink();
  }
}

const s = surface({
  resize(w, h) {
    fw = Math.max(1, Math.round(w * S));
    fh = Math.max(1, Math.round(h * S));
    for (const cv of [frost, room, mask, mix]) {
      cv.width = fw;
      cv.height = fh;
    }
    paintFrost(fw, fh);
    paintRoom(fw, fh);
  },
  down(x, y) {
    last = null;
    stroke(x, y);
  },
  move(x, y) {
    stroke(x, y);
  },
  up() {
    last = null;
    // дыхание на стекле: окна домика чуть разгораются
    hearthGlow();
  },
  frame(c, w, h, dt, on) {
    appear = Math.max(0, Math.min(1, appear + (on ? dt / 1.2 : -dt / 0.6)));
    // иней медленно затягивает рисунок: шагами, чтобы малые доли не терялись в 8 битах
    regrow += dt;
    if (regrow > 0.3) {
      const m = ctx(mask);
      m.globalCompositeOperation = 'destination-out';
      m.fillStyle = `rgba(0,0,0,${Math.min(1, regrow * 0.17)})`;
      m.fillRect(0, 0, fw, fh);
      m.globalCompositeOperation = 'source-over';
      regrow = 0;
    }
    // комната там, где оттаяло; иней везде, кроме оттаявшего
    const x = ctx(mix);
    x.globalCompositeOperation = 'copy';
    x.drawImage(room, 0, 0);
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(mask, 0, 0);
    x.globalCompositeOperation = 'source-over';
    c.globalAlpha = appear;
    c.imageSmoothingEnabled = true;
    c.drawImage(mix, 0, 0, w, h);
    x.globalCompositeOperation = 'copy';
    x.drawImage(frost, 0, 0);
    x.globalCompositeOperation = 'destination-out';
    x.drawImage(mask, 0, 0);
    x.globalCompositeOperation = 'source-over';
    c.drawImage(mix, 0, 0, w, h);
    // капли по краю линии: стекло влажное
    c.globalAlpha = 1;
    return appear > 0;
  },
});

export function start(): void {
  if (!frost) {
    frost = mk();
    room = mk();
    mask = mk();
    mix = mk();
  }
  s.start();
}
export const stop = () => s.stop();
export const busy = () => s.holding;
