// Активность пятого мира: «Коснись воды».
// Касание пускает по воде светящийся круг. Пока палец на воде, стая собирается к нему
// и рисует за собой светлый след.

import { drip } from '../audio';
import { worldCharge } from '../world';
import { CREAM, GOLD, MINT, TAU, clamp, glow, rgba, rnd } from '../vig/kit';
import { lane, surface } from './surface';

interface Fish { x: number; y: number; vx: number; vy: number; ph: number; trail: [number, number][] }
interface Ring { x: number; y: number; t: number }
const fish: Fish[] = [];
const rings: Ring[] = [];
const finger = { on: false, x: 0, y: 0 };
let home = { x: 0, y: 0, rx: 100, ry: 40 };
let appear = 0, t = 0, lastRing = -9;

function place(w: number, h: number): void {
  const l = lane(w, h, 24);
  home = { x: (l.x0 + l.x1) / 2, y: l.side ? h * 0.6 : l.y - 30, rx: (l.x1 - l.x0) * 0.35, ry: l.side ? h * 0.18 : Math.min(60, l.y * 0.3) };
  if (!fish.length) {
    for (let i = 0; i < 26; i++) fish.push({ x: home.x + rnd(-home.rx, home.rx), y: home.y + rnd(-home.ry, home.ry), vx: rnd(-20, 20), vy: 0, ph: rnd(0, TAU), trail: [] });
  }
}

function ring(x: number, y: number): void {
  rings.push({ x, y, t: 0 });
  if (rings.length > 8) rings.shift();
  if (t - lastRing > 0.12) {
    lastRing = t;
    drip();
  }
}

const s = surface({
  resize: place,
  down(x, y) {
    finger.on = true;
    finger.x = x;
    finger.y = y;
    ring(x, y);
    worldCharge(x, y, 1);
  },
  move(x, y) {
    finger.x = x;
    finger.y = y;
    worldCharge(x, y, 1);
    if (t - lastRing > 0.45) ring(x, y);
  },
  up() {
    finger.on = false;
    worldCharge(0, 0, 0);
  },
  frame(c, w, h, dt, on) {
    t += dt;
    appear = clamp(appear + (on ? dt / 0.8 : -dt / 0.5));
    if (appear <= 0) return false;
    if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) place(w, h);
    c.globalAlpha = appear;
    // круги по воде
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.t += dt;
      if (r.t > 1.8) {
        rings.splice(i, 1);
        continue;
      }
      const u = r.t / 1.8;
      for (const k of [1, 0.62]) {
        c.strokeStyle = rgba(MINT, (1 - u) * 0.7 * k);
        c.lineWidth = 2 * (1 - u) + 0.5;
        c.beginPath();
        c.ellipse(r.x, r.y, u * 120 * k, u * 120 * k * 0.55, 0, 0, TAU);
        c.stroke();
      }
      glow(c, r.x, r.y, 50 * (1 - u), MINT, 0.4 * (1 - u));
    }
    // стая: держится вместе, палец зовёт к себе
    const tx = finger.on ? finger.x : home.x + Math.sin(t * 0.3) * home.rx, ty = finger.on ? finger.y : home.y + Math.sin(t * 0.47) * home.ry;
    for (const f of fish) {
      const ox = Math.cos(t * 0.8 + f.ph) * (finger.on ? 26 : 60), oy = Math.sin(t * 1.1 + f.ph * 1.7) * (finger.on ? 18 : 30);
      const ax = (tx + ox - f.x) * (finger.on ? 3.2 : 0.9), ay = (ty + oy - f.y) * (finger.on ? 3.2 : 0.9);
      f.vx += (ax - f.vx * (finger.on ? 1.6 : 1.0)) * dt;
      f.vy += (ay - f.vy * (finger.on ? 1.6 : 1.0)) * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.trail.push([f.x, f.y]);
      if (f.trail.length > (finger.on ? 22 : 8)) f.trail.shift();
      // след: светлая полоса за рыбкой
      if (f.trail.length > 2) {
        c.strokeStyle = rgba(finger.on ? GOLD : MINT, finger.on ? 0.35 : 0.15);
        c.lineWidth = 1.4;
        c.beginPath();
        f.trail.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.stroke();
      }
      const a = Math.atan2(f.vy, f.vx), sz = 6;
      c.save();
      c.translate(f.x, f.y);
      c.rotate(a);
      c.fillStyle = rgba(CREAM, 0.95);
      c.beginPath();
      c.ellipse(0, 0, sz, sz * 0.38, 0, 0, TAU);
      c.fill();
      const wag = Math.sin(t * 14 + f.ph) * sz * 0.25;
      c.beginPath();
      c.moveTo(-sz * 0.8, 0);
      c.lineTo(-sz * 1.5, -sz * 0.45 + wag);
      c.lineTo(-sz * 1.5, sz * 0.45 + wag);
      c.fill();
      c.restore();
      glow(c, f.x, f.y, 10, MINT, 0.25);
    }
    if (finger.on) glow(c, finger.x, finger.y, 34, MINT, 0.35);
    c.globalAlpha = 1;
    return true;
  },
});

export function start(): void {
  s.start();
}
export function stop(): void {
  s.stop();
  worldCharge(0, 0, 0);
}
export const busy = () => s.holding;
