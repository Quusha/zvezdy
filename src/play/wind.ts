// Активность шестого мира: «Смахни, чтобы поймать ветер».
// Смахивание надувает парус, кораблик идёт сквозь звёзды, каждая задетая звенит.

import { haptic } from '../motion';
import { chime, chord } from '../audio';
import { hearthGlow } from '../scene';
import { CREAM, GOLD, LILAC, PEACH, Parts, TAU, clamp, dot, glow, rgba, rnd, spark } from '../vig/kit';
import { worldCharge } from '../world';
import { lane, surface } from './surface';

interface Star { x: number; y: number; hit: number; n: number }
const stars: Star[] = [];
const ship = { x: 0, y: 0, v: 0, dir: 1, s: 30 };
const gust: { x: number; y: number; vx: number; vy: number; t: number }[] = [];
const sparks = new Parts(80);
let wind = 0, fill = 0;
let band = { x0: 0, x1: 0, y: 0 };
let last: { x: number; y: number; at: number } | null = null;
let appear = 0, t = 0, rung = 0;

function place(w: number, h: number): void {
  const l = lane(w, h, 24);
  ship.s = clamp(Math.min(w, h) * 0.06, 26, 44);
  band = { x0: l.x0, x1: l.x1, y: l.y - ship.s * 0.2 };
  ship.y = band.y;
  if (!ship.x || ship.x < band.x0 || ship.x > band.x1) ship.x = band.x0 + (band.x1 - band.x0) * 0.25;
  if (!stars.length) for (let i = 0; i < 9; i++) stars.push({ x: 0, y: 0, hit: 0, n: i });
  stars.forEach((st, i) => {
    st.x = band.x0 + ((band.x1 - band.x0) * (i + 0.5)) / stars.length;
    st.y = band.y - ship.s * (0.6 + (i % 3) * 0.35);
  });
}

const s = surface({
  resize: place,
  down(x, y) {
    last = { x, y, at: t };
  },
  move(x, y) {
    if (!last) return;
    const dt = Math.max(t - last.at, 1 / 120);
    const vx = (x - last.x) / dt, vy = (y - last.y) / dt;
    // смахивание: горизонтальная скорость становится ветром
    wind = clamp(wind + vx * 0.0009, -1.6, 1.6);
    if (Math.hypot(vx, vy) > 120 && gust.length < 30) gust.push({ x, y, vx, vy, t: 0 });
    last = { x, y, at: t };
  },
  up() {
    last = null;
  },
  frame(c, w, h, dt, on) {
    t += dt;
    appear = clamp(appear + (on ? dt / 0.8 : -dt / 0.5));
    if (appear <= 0) return false;
    if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) place(w, h);
    c.globalAlpha = appear;
    wind *= Math.exp(-dt * 0.5);
    fill += (Math.min(1, Math.abs(wind)) - fill) * (1 - Math.exp(-dt * 4));
    if (Math.abs(wind) > 0.05) ship.dir = wind > 0 ? 1 : -1;
    ship.v += (wind * 160 - ship.v) * (1 - Math.exp(-dt * 1.5));
    ship.x += ship.v * dt;
    // уплыл за край: возвращается с другой стороны
    const span = band.x1 - band.x0;
    if (ship.x > band.x1 + ship.s) ship.x -= span + ship.s * 2;
    if (ship.x < band.x0 - ship.s) ship.x += span + ship.s * 2;
    const bob = Math.sin(t * 1.6) * 3;
    // полоса звёздной реки
    const g = c.createLinearGradient(0, band.y - ship.s * 1.6, 0, band.y + ship.s * 0.4);
    g.addColorStop(0, rgba(LILAC, 0));
    g.addColorStop(0.7, rgba(LILAC, 0.12));
    g.addColorStop(1, rgba(LILAC, 0));
    c.fillStyle = g;
    c.fillRect(band.x0 - 20, band.y - ship.s * 1.6, span + 40, ship.s * 2);
    // звёзды: парус задел, звезда звенит своей нотой
    for (const st of stars) {
      st.hit = Math.max(0, st.hit - dt * 0.35);
      const top = ship.y + bob - ship.s * 1.3;
      if (st.hit < 0.2 && Math.abs(st.x - ship.x) < ship.s * 0.45 && st.y > top - 6 && Math.abs(ship.v) > 20) {
        st.hit = 1;
        chime(st.n);
        haptic(10);
        for (let k = 0; k < 8; k++) {
          const a = rnd(0, TAU);
          sparks.add({ x: st.x, y: st.y, vx: Math.cos(a) * rnd(20, 60), vy: Math.sin(a) * rnd(20, 60), max: 0.8, r: rnd(1, 2), rgb: GOLD });
        }
        if (++rung % 9 === 0) {
          chord();
          hearthGlow();
        }
      }
      spark(c, st.x, st.y, 4 + 5 * st.hit, 0.55 + 0.45 * st.hit, st.hit > 0.1 ? GOLD : CREAM, t * 0.3 + st.n);
    }
    // порывы ветра: светлые штрихи вдоль смахивания
    for (let i = gust.length - 1; i >= 0; i--) {
      const gs = gust[i];
      gs.t += dt;
      if (gs.t > 0.6) {
        gust.splice(i, 1);
        continue;
      }
      const u = gs.t / 0.6, k = 0.05;
      c.strokeStyle = rgba(CREAM, (1 - u) * 0.5);
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(gs.x + gs.vx * k * u, gs.y + gs.vy * k * u);
      c.lineTo(gs.x + gs.vx * k * (u + 0.25), gs.y + gs.vy * k * (u + 0.25));
      c.stroke();
    }
    // кораблик: корпус, мачта, парус надувается от ветра
    const S = ship.s;
    c.save();
    c.translate(ship.x, ship.y + bob);
    c.rotate(Math.sin(t * 1.3) * 0.04 + ship.v * 0.0004);
    c.scale(ship.dir, 1);
    glow(c, 0, -S * 0.6, S * 1.8, PEACH, 0.2 + 0.2 * fill);
    c.fillStyle = 'rgb(80,46,70)';
    c.beginPath();
    c.moveTo(-S * 0.62, -S * 0.12);
    c.lineTo(S * 0.7, -S * 0.14);
    c.lineTo(S * 0.42, S * 0.1);
    c.lineTo(-S * 0.44, S * 0.1);
    c.fill();
    c.fillStyle = 'rgb(60,36,56)';
    c.fillRect(-S * 0.03, -S * 1.25, S * 0.06, S * 1.12);
    const belly = S * (0.06 + 0.4 * fill);
    c.fillStyle = 'rgb(250,240,228)';
    c.beginPath();
    c.moveTo(S * 0.04, -S * 1.2);
    c.quadraticCurveTo(S * 0.2 + belly, -S * 0.75, S * 0.04, -S * 0.22);
    c.lineTo(S * 0.55, -S * 0.22);
    c.quadraticCurveTo(S * 0.42 + belly * 0.6, -S * 0.6, S * 0.04, -S * 1.2);
    c.fill();
    c.fillStyle = 'rgb(232,218,236)';
    c.beginPath();
    c.moveTo(-S * 0.04, -S * 1.05);
    c.quadraticCurveTo(-S * 0.18 - belly * 0.5, -S * 0.6, -S * 0.04, -S * 0.24);
    c.lineTo(-S * 0.45, -S * 0.24);
    c.fill();
    c.restore();
    dot(c, ship.x - ship.dir * S * 0.55, ship.y + bob - S * 0.25, 1.8, 0.9, GOLD);
    sparks.step(dt, 0, 2);
    for (const p of sparks.list) dot(c, p.x, p.y, p.r, Parts.fade(p), p.rgb);
    c.globalAlpha = 1;
    return true;
  },
});

// пока играешь, кораблик мира уступает место кораблику под пальцем
export function start(): void {
  s.start();
  worldCharge(0, 0, -1);
}
export function stop(): void {
  s.stop();
  worldCharge(0, 0, 0);
}
export const busy = () => s.holding;
