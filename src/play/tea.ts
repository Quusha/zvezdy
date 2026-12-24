// Активность третьего мира: «Разлей чай по пиалам».
// Пять пиал в ряд над панелью. Держишь палец над пиалой: из чайника льётся чай.
// Полная пиала звенит своей нотой, пять полных звучат аккордом, пар становится огоньками.

import { haptic } from '../motion';
import { chime, chord } from '../audio';
import { bridgeLights, hearthGlow } from '../scene';
import { CREAM, GOLD, PEACH, Parts, TAU, clamp, dot, glow, rgba, rnd } from '../vig/kit';
import { surface } from './surface';

interface Cup { x: number; y: number; r: number; fill: number; full: number }
const cups: Cup[] = Array.from({ length: 5 }, () => ({ x: 0, y: 0, r: 20, fill: 0, full: 0 }));
const pot = { on: false, x: 0, y: 0, tilt: 0 };
const drops = new Parts(90);
let appear = 0;
let chordAt = -1;
let t = 0;

function place(w: number, h: number): void {
  const st = document.getElementById('stage')?.getBoundingClientRect();
  const side = st && st.left > w * 0.4;
  const r = clamp(Math.min(w, h) * 0.035, 16, 30);
  let x0 = w * 0.1, x1 = w * 0.9, y = h * 0.4;
  if (st && side) {
    x0 = w * 0.08;
    x1 = Math.max(x0 + r * 12, st.left - 50);
    y = h * 0.8;
  } else if (st) y = Math.max(h * 0.28, st.top - r * 2.2);
  cups.forEach((c, i) => {
    c.x = x0 + ((x1 - x0) * (i + 0.5)) / 5;
    c.y = y + (i % 2 ? r * 0.25 : 0);
    c.r = r;
  });
}

function drawCup(c: CanvasRenderingContext2D, cup: Cup, i: number): void {
  const { x, y, r } = cup;
  const f = cup.fill;
  if (cup.full > 0) glow(c, x, y - r * 0.2, r * (2.5 + cup.full), GOLD, 0.35 * cup.full);
  // тень и блюдце
  c.fillStyle = 'rgba(20,10,30,0.35)';
  c.beginPath();
  c.ellipse(x, y + r * 0.62, r * 1.15, r * 0.2, 0, 0, TAU);
  c.fill();
  // пиала: белая, с синим ободком
  c.fillStyle = 'rgb(250,244,238)';
  c.beginPath();
  c.moveTo(x - r, y - r * 0.2);
  c.bezierCurveTo(x - r * 0.95, y + r * 0.55, x + r * 0.95, y + r * 0.55, x + r, y - r * 0.2);
  c.fill();
  c.fillStyle = 'rgb(232,222,216)';
  c.fillRect(x - r * 0.35, y + r * 0.38, r * 0.7, r * 0.2);
  c.strokeStyle = rgba('90,110,200', 0.8);
  c.lineWidth = 1.4;
  c.beginPath();
  c.ellipse(x, y - r * 0.2, r, r * 0.26, 0, 0, TAU);
  c.stroke();
  // чай внутри: уровень поднимается к ободку
  c.fillStyle = 'rgb(236,228,224)';
  c.beginPath();
  c.ellipse(x, y - r * 0.2, r * 0.96, r * 0.23, 0, 0, TAU);
  c.fill();
  if (f > 0.02) {
    const lv = 0.45 + 0.55 * f;
    c.fillStyle = `rgba(${Math.round(190 - 40 * f)},${Math.round(110 - 30 * f)},50,0.95)`;
    c.beginPath();
    c.ellipse(x, y - r * 0.2 + (1 - f) * r * 0.08, r * 0.92 * lv, r * 0.21 * lv, 0, 0, TAU);
    c.fill();
    dot(c, x - r * 0.25 * lv, y - r * 0.24, r * 0.08, 0.6 * f, CREAM);
  }
  // узор на боку
  for (let k = -1; k <= 1; k++) dot(c, x + k * r * 0.4, y + r * 0.12, 1.6, 0.7, '90,110,200');
  // пар: у полной он поднимается огоньками
  if (cup.full > 0) {
    for (let k = 0; k < 4; k++) {
      const ph = (t * 0.4 + k / 4 + i * 0.13) % 1;
      const sx = x + Math.sin(ph * 6 + i + k) * r * 0.35, sy = y - r * 0.4 - ph * r * 3.2;
      dot(c, sx, sy, 1.6 + 1.4 * (1 - ph), (1 - ph) * cup.full, k % 2 ? GOLD : CREAM);
    }
  }
}

function drawPot(c: CanvasRenderingContext2D): void {
  const { x, y, tilt } = pot;
  const s = cups[0].r * 1.4;
  c.save();
  c.translate(x, y);
  c.rotate(-tilt * 0.7);
  glow(c, 0, 0, s * 2.2, PEACH, 0.25);
  c.fillStyle = 'rgb(214,160,96)';
  c.beginPath();
  c.ellipse(0, 0, s * 0.75, s * 0.55, 0, 0, TAU);
  c.fill();
  c.fillStyle = 'rgb(240,196,128)';
  c.beginPath();
  c.ellipse(-s * 0.2, -s * 0.15, s * 0.3, s * 0.18, -0.3, 0, TAU);
  c.fill();
  // носик влево вниз, ручка справа, крышка
  c.strokeStyle = 'rgb(214,160,96)';
  c.lineWidth = s * 0.16;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-s * 0.6, s * 0.1);
  c.quadraticCurveTo(-s * 0.95, 0, -s * 1.1, -s * 0.3);
  c.stroke();
  c.lineWidth = s * 0.1;
  c.beginPath();
  c.arc(s * 0.8, 0, s * 0.3, -1.3, 1.3);
  c.stroke();
  c.fillStyle = 'rgb(190,130,80)';
  c.fillRect(-s * 0.25, -s * 0.68, s * 0.5, s * 0.16);
  dot(c, 0, -s * 0.74, s * 0.08, 1, GOLD);
  c.restore();
}

/** Конец носика в координатах экрана. */
function spout(): [number, number] {
  const s = cups[0].r * 1.4;
  const a = -pot.tilt * 0.7;
  const lx = -s * 1.1, ly = -s * 0.3;
  return [pot.x + lx * Math.cos(a) - ly * Math.sin(a), pot.y + lx * Math.sin(a) + ly * Math.cos(a)];
}

const s = surface({
  resize: place,
  down(x, y) {
    pot.on = true;
    pot.x = x;
    pot.y = y;
  },
  move(x, y) {
    pot.x = x;
    pot.y = y;
  },
  up() {
    pot.on = false;
  },
  frame(c, w, h, dt, on) {
    t += dt;
    appear = clamp(appear + (on ? dt / 0.8 : -dt / 0.5));
    if (appear <= 0) return false;
    if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) place(w, h);
    c.globalAlpha = appear;
    // носик над какой-то пиалой: наклон и струя
    const [sx, sy] = spout();
    const target = pot.on ? cups.find((cup) => Math.abs(sx - cup.x) < cup.r * 1.1 && sy < cup.y - cup.r * 0.2) : undefined;
    pot.tilt += ((target ? 1 : pot.on ? 0.15 : 0) - pot.tilt) * (1 - Math.exp(-dt * 10));
    if (target && pot.tilt > 0.6) {
      const [ex, ey] = spout();
      const ty = target.y - target.r * 0.2;
      // струя чая: тёплая дуга
      c.strokeStyle = 'rgba(200,120,60,0.9)';
      c.lineWidth = 3;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(ex, ey);
      c.quadraticCurveTo(ex - 6, (ey + ty) / 2, target.x + (ex - target.x) * 0.3, ty);
      c.stroke();
      c.strokeStyle = 'rgba(255,220,160,0.5)';
      c.lineWidth = 1;
      c.stroke();
      if (Math.random() < dt * 30) drops.add({ x: target.x + rnd(-4, 4), y: ty, vx: rnd(-30, 30), vy: rnd(-60, -20), max: 0.35, r: 1.4, rgb: GOLD });
      if (target.fill < 1) {
        target.fill = Math.min(1, target.fill + dt * 0.55);
        if (target.fill >= 1) {
          target.full = 0.01;
          const i = cups.indexOf(target);
          chime([0, 1, 2, 4, 5][i]);
          hearthGlow();
          haptic(10);
          if (cups.every((cup) => cup.fill >= 1)) chordAt = t + 0.5;
        }
      }
    }
    if (chordAt > 0 && t >= chordAt) {
      chordAt = -1;
      chord();
      bridgeLights();
    }
    for (const cup of cups) if (cup.full > 0) cup.full = Math.min(1, cup.full + dt * 1.5);
    // все пять полны: через время чай выпит, можно наливать снова
    if (cups.every((cup) => cup.full >= 1) && chordAt < 0) {
      for (const cup of cups) {
        cup.fill = Math.max(0, cup.fill - dt * 0.06);
        if (cup.fill < 0.02) cup.full = 0;
      }
    }
    cups.forEach((cup, i) => drawCup(c, cup, i));
    drops.step(dt, 220, 0);
    for (const p of drops.list) dot(c, p.x, p.y, p.r, Parts.fade(p), p.rgb);
    if (pot.on || pot.tilt > 0.05) drawPot(c);
    c.globalAlpha = 1;
    return true;
  },
});

export function start(): void {
  s.start();
}
export const stop = () => s.stop();
export const busy = () => s.holding;
