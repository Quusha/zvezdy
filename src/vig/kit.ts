// Общие блоки для сценок: свет, искры, частицы, пружины. Из них собираются все 42 сценки.

import type { Draft } from '../store';

export interface V {
  c: CanvasRenderingContext2D;
  /** размер холста в CSS-пикселях */
  w: number;
  h: number;
  /** центр и базовый радиус сценки */
  cx: number;
  cy: number;
  R: number;
  /** время сценки в секундах и шаг кадра */
  t: number;
  dt: number;
  /** черновик ответа, живая ссылка */
  d: Draft;
  /** всплеск отклика: 1 сразу после ввода, затем гаснет */
  e: number;
  /** уменьшенное движение: сценка стоит картиной */
  still: boolean;
  /** слабое устройство: меньше частиц */
  low: boolean;
  /** цвет мира в rgb-строке «r,g,b» */
  acc: string;
}

export interface Scene {
  draw(v: V): void;
  /** свой уход вместо закручивания; вернуть длительность в секундах */
  leave?(): number;
}

export type SceneFactory = () => Scene;

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** Повторяемое случайное число по номеру. */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Пастельные цвета сценок, «r,g,b». */
export const CREAM = '255,243,234';
export const PEACH = '255,184,154';
export const ROSE = '240,138,168';
export const LILAC = '185,168,240';
export const GOLD = '255,228,120';
export const MINT = '159,232,214';
export const INK = '14,18,48';

export const rgba = (rgb: string, a: number) => `rgba(${rgb},${a < 0 ? 0 : a > 1 ? 1 : a})`;

export function hexRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

// ---------- свет ----------

const sprites = new Map<string, HTMLCanvasElement>();
function sprite(rgb: string): HTMLCanvasElement {
  let s = sprites.get(rgb);
  if (s) return s;
  s = document.createElement('canvas');
  s.width = s.height = 64;
  const g = s.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, rgba(rgb, 1));
  gr.addColorStop(0.22, rgba(rgb, 0.55));
  gr.addColorStop(0.55, rgba(rgb, 0.14));
  gr.addColorStop(1, rgba(rgb, 0));
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  sprites.set(rgb, s);
  return s;
}

/** Мягкое пятно света радиуса r. Рисуется сложением. */
export function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, a = 1): void {
  if (a <= 0.003 || r <= 0) return;
  const prev = c.globalCompositeOperation;
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp(a);
  c.drawImage(sprite(rgb), x - r, y - r, r * 2, r * 2);
  c.globalAlpha = 1;
  c.globalCompositeOperation = prev;
}

/** Вытянутое пятно света: завесы, лучи, отражения. */
export function glowE(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rgb: string, a = 1): void {
  if (a <= 0.003 || rx <= 0 || ry <= 0) return;
  const prev = c.globalCompositeOperation;
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp(a);
  c.drawImage(sprite(rgb), x - rx, y - ry, rx * 2, ry * 2);
  c.globalAlpha = 1;
  c.globalCompositeOperation = prev;
}

/** Четырёхлучевая искра с ореолом. */
export function spark(c: CanvasRenderingContext2D, x: number, y: number, r: number, a = 1, rgb = CREAM, rot = 0): void {
  if (a <= 0.003) return;
  glow(c, x, y, r * 2.6, rgb, a * 0.55);
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = rgba('255,250,244', a);
  c.beginPath();
  const k = r * 0.16;
  c.moveTo(0, -r);
  c.quadraticCurveTo(k, -k, r, 0);
  c.quadraticCurveTo(k, k, 0, r);
  c.quadraticCurveTo(-k, k, -r, 0);
  c.quadraticCurveTo(-k, -k, 0, -r);
  c.fill();
  c.restore();
}

/** Звёздочка-точка: ядро и ореол. */
export function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, a = 1, rgb = CREAM): void {
  glow(c, x, y, r * 4, rgb, a * 0.5);
  c.globalAlpha = clamp(a);
  c.fillStyle = rgba('255,250,244', 1);
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
  c.globalAlpha = 1;
}

/** Светящаяся линия: широкое мягкое свечение и тонкая сердцевина. */
export function glowStroke(c: CanvasRenderingContext2D, path: () => void, width: number, rgb: string, a = 1): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [w, al] of [[width * 5, 0.08], [width * 2.4, 0.2], [width, 0.9]] as const) {
    c.strokeStyle = rgba(w === width ? mixRgb(rgb, CREAM, 0.6) : rgb, a * al);
    c.lineWidth = w;
    c.beginPath();
    path();
    c.stroke();
  }
  c.restore();
}

export function mixRgb(a: string, b: string, t: number): string {
  const pa = a.split(',').map(Number), pb = b.split(',').map(Number);
  return pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',');
}

// ---------- частицы ----------

export interface P {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; r: number; rgb: string;
  rot: number; vr: number; kind: number;
}

export class Parts {
  list: P[] = [];
  constructor(public cap = 160) {}
  add(p: Partial<P> & { x: number; y: number }): void {
    if (this.list.length >= this.cap) this.list.shift();
    this.list.push({ vx: 0, vy: 0, life: 0, max: 1, r: 2, rgb: CREAM, rot: 0, vr: 0, kind: 0, ...p });
  }
  /** g: тяжесть вниз, drag: сопротивление в секунду. */
  step(dt: number, g = 0, drag = 0): void {
    const k = Math.exp(-drag * dt);
    this.list = this.list.filter((p) => {
      p.life += dt;
      p.vx *= k;
      p.vy = p.vy * k + g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      return p.life < p.max;
    });
  }
  /** Доля оставшейся жизни с мягким появлением и угасанием. */
  static fade(p: P): number {
    const u = p.life / p.max;
    return Math.min(1, u * 8) * (1 - u * u);
  }
}

// ---------- пружины ----------

/** Пружина: x тянется к to, без линейного движения. */
export class Spring {
  v = 0;
  constructor(public x = 0, public to = x, public k = 90, public damp = 12) {}
  step(dt: number): number {
    const h = Math.min(dt, 1 / 30);
    this.v += ((this.to - this.x) * this.k - this.v * this.damp) * h;
    this.x += this.v * h;
    return this.x;
  }
}

// ---------- текст ответа ----------

export const words = (d: Draft) => (d.t ?? '').trim().split(/\s+/).filter((w) => w.length > 1);

/** Номер выбранного варианта или -1. */
export function picked(d: Draft, options: string[] | undefined): number {
  return options && typeof d.v === 'string' ? options.indexOf(d.v) : -1;
}
