// Активность первого мира: «Заряди облако и отпусти».
// Водить пальцем по небу: облако под ним наливается светом. Отпустить: молния
// рисует ветвистый узор, каждый раз новый. Проиграть нельзя, «Дальше» видна всегда.

import { motion, onFrame } from '../motion';
import { bridgeLights } from '../scene';
import { engineOn, worldCharge, worldFlash, worldTap } from '../world';
import { chime } from '../audio';
import { CREAM, GOLD, LILAC, Parts, TAU, dot, glow, rgba, rnd } from '../vig/kit';

let cv: HTMLCanvasElement | null = null;
let c: CanvasRenderingContext2D;
let W = 0, H = 0, DPR = 1;
let active = false;
let off: (() => void) | null = null;

const hold = { on: false, id: -1, x: 0, y: 0, k: 0, sx: 0, sy: 0 };
let lastRelease = -9;
let crackAt = 0;
let cracks: [number, number][][] = [];
const parts = new Parts(70);

interface Bolt { lines: { pts: [number, number][]; w: number }[]; t: number; k: number }
const bolts: Bolt[] = [];

export const charging = () => active && (hold.on || bolts.length > 0);

function resize(): void {
  if (!cv) return;
  W = innerWidth;
  H = innerHeight;
  DPR = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
}

const inUi = (t: EventTarget | null) => !!(t as Element | null)?.closest?.('#stage, header, button, a, input, textarea, .skip-tip');

function down(e: PointerEvent): void {
  if (!active || hold.on || inUi(e.target) || e.button > 0) return;
  hold.on = true;
  hold.id = e.pointerId;
  hold.x = hold.sx = e.clientX;
  hold.y = hold.sy = e.clientY;
  hold.k = 0.05;
}

function move(e: PointerEvent): void {
  if (!hold.on || e.pointerId !== hold.id) return;
  const d = Math.hypot(e.clientX - hold.x, e.clientY - hold.y);
  hold.k = Math.min(1, hold.k + d * 0.0032);
  hold.x = e.clientX;
  hold.y = e.clientY;
}

function up(e: PointerEvent): void {
  if (!hold.on || e.pointerId !== hold.id) return;
  hold.on = false;
  const now = performance.now() / 1000;
  // не больше трёх вспышек в секунду: одна молния даёт две
  if (hold.k > 0.12 && now - lastRelease > 0.7) {
    lastRelease = now;
    release(hold.x, hold.y, hold.k);
  }
  hold.k = 0;
  worldCharge(0, 0, 0);
}

/** Ветвистая молния: середины отрезков смещаются, от излома отходят ветки. */
function boltPath(ax: number, ay: number, bx: number, by: number, rough: number, depth: number): [number, number][] {
  let pts: [number, number][] = [[ax, ay], [bx, by]];
  let off = Math.hypot(bx - ax, by - ay) * rough;
  for (let k = 0; k < depth; k++) {
    const next: [number, number][] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const nx = -(y1 - y0), ny = x1 - x0, nl = Math.hypot(nx, ny) || 1;
      const s = rnd(-off, off);
      next.push([(x0 + x1) / 2 + (nx / nl) * s, (y0 + y1) / 2 + (ny / nl) * s], pts[i]);
    }
    pts = next;
    off *= 0.52;
  }
  return pts;
}

function release(x: number, y: number, k: number): void {
  const portrait = H > W;
  const tx = x + rnd(-0.25, 0.25) * W * 0.5;
  const ty = H * (portrait ? rnd(0.58, 0.64) : rnd(0.6, 0.66));
  const main = boltPath(x, y, tx, ty, 0.22, 7);
  const lines = [{ pts: main, w: 1.6 + 1.6 * k }];
  const nb = Math.round(2 + k * 7);
  for (let b = 0; b < nb; b++) {
    const i = Math.floor(rnd(0.12, 0.8) * main.length);
    const [bx, by] = main[i];
    const ang = Math.atan2(ty - y, tx - x) + rnd(-1.1, 1.1);
    const len = Math.hypot(tx - x, ty - y) * rnd(0.15, 0.4) * (0.6 + k * 0.6);
    const br = boltPath(bx, by, bx + Math.cos(ang) * len, by + Math.sin(ang) * len, 0.3, 5);
    lines.push({ pts: br, w: 0.7 + k * 0.6 });
    if (k > 0.6 && Math.random() < 0.5) {
      const j = Math.floor(br.length * rnd(0.3, 0.7));
      const a2 = ang + rnd(-0.9, 0.9);
      lines.push({ pts: boltPath(br[j][0], br[j][1], br[j][0] + Math.cos(a2) * len * 0.45, br[j][1] + Math.sin(a2) * len * 0.45, 0.3, 4), w: 0.5 });
    }
  }
  bolts.push({ lines, t: 0, k });
  worldFlash(x, y, 0.5 + 0.5 * k);
  // попала в мост: по огням бежит волна
  if (worldTap(tx, ty) === 'bridge' && !engineOn()) bridgeLights();
  if (k > 0.7) bridgeLights();
  chime(Math.floor(rnd(0, 7)));
  navigator.vibrate?.(12);
}

function frame(_t: number, dt: number): void {
  if (!cv) return;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.clearRect(0, 0, W, H);
  const now = performance.now() / 1000;

  if (hold.on) {
    hold.k = Math.min(1, hold.k + dt * 0.22);
    worldCharge(hold.x, hold.y, hold.k);
    const k = hold.k;
    glow(c, hold.x, hold.y, 70 + 110 * k, LILAC, 0.22 + 0.35 * k);
    glow(c, hold.x, hold.y, 26 + 50 * k, CREAM, 0.18 + 0.5 * k);
    // свет стягивается к пальцу
    if (Math.random() < dt * (10 + 40 * k)) {
      const a = rnd(0, TAU), r = rnd(80, 150);
      parts.add({ x: hold.x + Math.cos(a) * r, y: hold.y + Math.sin(a) * r, vx: -Math.cos(a) * r * 1.6, vy: -Math.sin(a) * r * 1.6, max: 0.55, r: rnd(0.8, 1.8), rgb: Math.random() < 0.3 ? GOLD : CREAM });
    }
    // мелкие разряды внутри тучи
    if (k > 0.3 && now - crackAt > 0.08) {
      crackAt = now;
      cracks = [];
      const n = Math.round(1 + k * 3);
      for (let i = 0; i < n; i++) {
        const a = rnd(0, TAU), r = rnd(20, 40 + 50 * k);
        cracks.push(boltPath(hold.x + rnd(-8, 8), hold.y + rnd(-8, 8), hold.x + Math.cos(a) * r, hold.y + Math.sin(a) * r, 0.3, 3));
      }
    }
    if (k > 0.3) for (const p of cracks) stroke(p, 0.8, (k - 0.3) * 1.2);
  }
  parts.step(dt, 0, 0);
  for (const p of parts.list) dot(c, p.x, p.y, p.r, Parts.fade(p), p.rgb);

  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i];
    b.t += dt;
    const a = b.t < 0.06 ? 1 : b.t < 0.13 ? 0.3 : b.t < 0.19 ? 0.95 : Math.max(0, 0.95 - (b.t - 0.19) * 1.6);
    if (a <= 0) {
      bolts.splice(i, 1);
      continue;
    }
    for (const l of b.lines) stroke(l.pts, l.w, a);
    const end = b.lines[0].pts[b.lines[0].pts.length - 1];
    glow(c, end[0], end[1], 60 + 60 * b.k, CREAM, a * 0.6);
  }
  if (!active && !bolts.length && !parts.list.length) teardown();
}

function stroke(pts: [number, number][], w: number, a: number): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [lw, al, col] of [[w * 7, 0.1, LILAC], [w * 2.6, 0.35, '220,210,255'], [w, 1, '255,252,246']] as const) {
    c.strokeStyle = rgba(col, a * al);
    c.lineWidth = lw;
    c.beginPath();
    pts.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }
  c.restore();
}

function teardown(): void {
  off?.();
  off = null;
  cv?.remove();
  cv = null;
  removeEventListener('resize', resize);
}

export function startCharge(_group: number): void {
  if (active || motion.reduced) return;
  active = true;
  document.documentElement.classList.add('charge-on');
  if (!cv) {
    cv = document.createElement('canvas');
    cv.className = 'play';
    cv.setAttribute('aria-hidden', 'true');
    document.body.append(cv);
    c = cv.getContext('2d')!;
    resize();
    addEventListener('resize', resize);
    off = onFrame(frame);
  }
  addEventListener('pointerdown', down);
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
}

export function stopCharge(): void {
  if (!active) return;
  active = false;
  hold.on = false;
  worldCharge(0, 0, 0);
  document.documentElement.classList.remove('charge-on');
  removeEventListener('pointerdown', down);
  removeEventListener('pointermove', move);
  removeEventListener('pointerup', up);
  removeEventListener('pointercancel', up);
}
