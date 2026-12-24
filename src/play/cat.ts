// Активность четвёртого мира: «Поведи огонёк, кошка заметит».
// Под пальцем огонёк. Кошка следит глазами, подходит, приседает и прыгает.
// Если провести пальцем по кошке, она жмурится и мурлычет.

import { haptic } from '../motion';
import { purr, tink } from '../audio';
import { hearthGlow } from '../scene';
import { CREAM, GOLD, LILAC, MINT, Parts, TAU, clamp, dot, glow, rgba, rnd } from '../vig/kit';
import { lane, surface } from './surface';

const cat = { x: 0, y: 0, s: 30, dir: 1, vx: 0, crouch: 0, jump: -1, jx0: 0, jx1: 0, jy: 0, still: 0, purr: 0, blink: 0, tail: 0, step: 0 };
const light = { on: false, x: 0, y: 0, px: 0, py: 0, sp: 0 };
let stroking = false, strokeLen = 0, purrAt = -9, lastX = 0;
const sparks = new Parts(40);
let appear = 0, t = 0, minX = 0, maxX = 0;

function place(w: number, h: number): void {
  const l = lane(w, h, 22);
  cat.s = clamp(Math.min(w, h) * 0.06, 26, 46);
  cat.y = l.y + cat.s * 0.6;
  minX = l.x0 + cat.s;
  maxX = l.x1 - cat.s;
  if (!cat.x || cat.x < minX || cat.x > maxX) cat.x = (minX + maxX) / 2;
}

function onCat(x: number, y: number): boolean {
  const s = cat.s;
  return Math.abs(x - cat.x) < s * 0.9 && y > cat.y - s * 1.3 && y < cat.y + s * 0.2;
}

function draw(c: CanvasRenderingContext2D): void {
  const { s, dir } = cat;
  const jumping = cat.jump >= 0;
  const u = jumping ? cat.jump : 0;
  const x = jumping ? cat.jx0 + (cat.jx1 - cat.jx0) * u : cat.x;
  const y = jumping ? cat.y - Math.sin(u * Math.PI) * cat.jy : cat.y;
  const cr = jumping ? 0 : cat.crouch;
  // лунная кошка: светлая, чтобы её было видно на тёмных крышах
  const ink = 'rgb(222,214,246)';
  c.save();
  c.translate(x, y);
  c.scale(dir, 1);
  if (jumping) c.rotate((0.5 - u) * 0.6);
  glow(c, 0, -s * 0.4, s * 2, LILAC, 0.18 + cat.purr * 0.25);
  c.fillStyle = ink;
  c.strokeStyle = ink;
  c.lineCap = 'round';
  // хвост: ходит из стороны в сторону, перед прыжком дёргается кончик
  const tw = Math.sin(t * (cr > 0.5 ? 9 : 1.6) + cat.tail) * (cr > 0.5 ? 0.15 : 0.35);
  c.lineWidth = s * 0.12;
  c.beginPath();
  c.moveTo(-s * 0.45, -s * 0.35 + cr * s * 0.15);
  c.quadraticCurveTo(-s * 1.0, -s * (0.3 + tw), -s * 0.95, -s * (0.9 + tw * 0.5) + cr * s * 0.5);
  c.stroke();
  // тело: сидит, приседает (длиннее и ниже), в прыжке вытянуто
  const bw = s * (0.5 + cr * 0.12 + (jumping ? 0.15 : 0)), bh = s * (0.32 - cr * 0.08);
  const by = -s * 0.36 + cr * s * 0.14;
  // попа вверх и шевелится перед прыжком
  const wig = cr > 0.6 ? Math.sin(t * 22) * s * 0.03 : 0;
  c.beginPath();
  c.ellipse(wig, by, bw, bh, cr * -0.12, 0, TAU);
  c.fill();
  // лапы
  c.lineWidth = s * 0.12;
  const st = Math.sin(cat.step);
  for (const [lx, ph] of [[-0.32, 1], [-0.18, -1], [0.26, -1], [0.4, 1]] as const) {
    c.beginPath();
    c.moveTo(lx * s, by + bh * 0.4);
    const reach = jumping ? (lx > 0 ? s * 0.25 : -s * 0.25) : st * ph * s * 0.08 * Math.min(1, Math.abs(cat.vx) / 30);
    c.lineTo(lx * s + reach, jumping ? by + bh + s * 0.08 : 0);
    c.stroke();
  }
  // голова смотрит на огонёк
  const hx = s * 0.52, hy = -s * (0.78 - cr * 0.42);
  const look = light.on ? Math.atan2(light.y - (y + hy), (light.x - x) * dir) : 0;
  const tilt = clamp(look, -0.6, 0.6) * 0.4;
  c.save();
  c.translate(hx, hy);
  c.rotate(tilt);
  c.beginPath();
  c.arc(0, 0, s * 0.27, 0, TAU);
  c.fill();
  c.beginPath();
  c.moveTo(-s * 0.2, -s * 0.12);
  c.lineTo(-s * 0.14, -s * 0.44);
  c.lineTo(s * 0.02, -s * 0.24);
  c.moveTo(s * 0.04, -s * 0.24);
  c.lineTo(s * 0.2, -s * 0.44);
  c.lineTo(s * 0.26, -s * 0.1);
  c.fill();
  // глаза: зрачки за огоньком, при мурлыкании жмурятся
  const shut = Math.max(cat.purr, cat.blink);
  for (const ex of [0.02, 0.16]) {
    const ex2 = ex * s, ey = -s * 0.04;
    if (shut > 0.5) {
      c.strokeStyle = 'rgb(60,50,100)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(ex2, ey - s * 0.02, s * 0.05, 0.3, Math.PI - 0.3);
      c.stroke();
    } else {
      glow(c, ex2, ey, s * 0.16, MINT, 0.5);
      c.fillStyle = rgba(MINT, 1);
      c.beginPath();
      c.ellipse(ex2, ey, s * 0.05, s * 0.06, 0, 0, TAU);
      c.fill();
      const pd = light.on ? 1 : 0;
      c.fillStyle = 'rgb(28,24,52)';
      c.beginPath();
      c.ellipse(ex2 + Math.cos(look) * s * 0.015 * pd, ey + Math.sin(look) * s * 0.02 * pd, s * (0.012 + 0.02 * cr), s * 0.05, 0, 0, TAU);
      c.fill();
    }
  }
  c.restore();
  c.restore();
}

const s = surface({
  resize: place,
  down(x, y) {
    if (onCat(x, y)) {
      stroking = true;
      strokeLen = 0;
      lastX = x;
      return;
    }
    light.on = true;
    light.x = light.px = x;
    light.y = light.py = y;
  },
  move(x, y) {
    if (stroking) {
      strokeLen += Math.abs(x - lastX);
      lastX = x;
      if (!onCat(x, y)) strokeLen *= 0.98;
      return;
    }
    light.x = x;
    light.y = y;
  },
  up() {
    light.on = false;
    stroking = false;
  },
  frame(c, w, h, dt, on) {
    t += dt;
    appear = clamp(appear + (on ? dt / 0.8 : -dt / 0.5));
    if (appear <= 0) return false;
    if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) place(w, h);
    c.globalAlpha = appear;
    // гладят: по кошке прошли пальцем, она мурлычет
    if (stroking && strokeLen > cat.s * 1.2) {
      strokeLen = 0;
      cat.purr = 1;
      if (t - purrAt > 1.2) {
        purrAt = t;
        purr();
        hearthGlow();
        haptic([12, 30, 12, 30, 12]);
      }
      for (let i = 0; i < 3; i++) sparks.add({ x: cat.x + rnd(-cat.s, cat.s) * 0.5, y: cat.y - cat.s * rnd(0.4, 1.1), vy: -rnd(10, 25), vx: rnd(-8, 8), max: 1.2, r: rnd(1, 2), rgb: GOLD });
    }
    cat.purr = Math.max(0, cat.purr - dt * 0.45);
    // моргает сама по себе
    cat.blink = (t % 4.3) < 0.14 ? 1 : 0;
    // огонёк: скорость движения пальца
    const d = Math.hypot(light.x - light.px, light.y - light.py);
    light.sp = light.sp * Math.exp(-dt * 6) + (d / Math.max(dt, 0.001)) * (1 - Math.exp(-dt * 6));
    light.px = light.x;
    light.py = light.y;
    if (cat.jump >= 0) {
      cat.jump += dt / 0.55;
      if (cat.jump >= 1) {
        cat.jump = -1;
        cat.x = clamp(cat.jx1, minX, maxX);
        cat.crouch = 0;
        cat.still = 0;
        tink();
        for (let i = 0; i < 6; i++) sparks.add({ x: cat.x + cat.dir * cat.s * 0.6, y: cat.y - cat.s * 0.2, vx: rnd(-40, 40), vy: -rnd(20, 60), max: 0.7, r: rnd(1, 1.8), rgb: CREAM });
      }
    } else if (light.on && cat.purr < 0.3) {
      const dx = light.x - cat.x;
      if (Math.abs(dx) > 6) cat.dir = dx > 0 ? 1 : -1;
      const near = Math.abs(dx) < cat.s * 3.2 && light.y > cat.y - cat.s * 4;
      // далеко: подходит; близко: приседает и ждёт, пока огонёк замрёт или дёрнется
      const want = near ? 0 : clamp(dx * 2.2, -140, 140);
      cat.vx += (want - cat.vx) * (1 - Math.exp(-dt * 5));
      cat.x = clamp(cat.x + cat.vx * dt, minX, maxX);
      cat.step += Math.abs(cat.vx) * dt * 0.25;
      cat.crouch += ((near ? 1 : 0) - cat.crouch) * (1 - Math.exp(-dt * 4));
      cat.still = near ? cat.still + dt : 0;
      if (near && cat.crouch > 0.8 && (cat.still > 1.1 || light.sp > 500)) {
        cat.jump = 0;
        cat.jx0 = cat.x;
        cat.jx1 = clamp(light.x, minX, maxX);
        cat.jy = clamp(cat.y - light.y, cat.s * 0.8, cat.s * 4);
      }
    } else {
      cat.vx *= Math.exp(-dt * 6);
      cat.crouch *= Math.exp(-dt * 3);
      cat.still = 0;
    }
    draw(c);
    if (light.on) {
      glow(c, light.x, light.y, 26, GOLD, 0.6);
      dot(c, light.x, light.y, 3, 1, GOLD);
    }
    sparks.step(dt, 30, 1);
    for (const p of sparks.list) dot(c, p.x, p.y, p.r, Parts.fade(p), p.rgb);
    c.globalAlpha = 1;
    return true;
  },
});

export function start(): void {
  s.start();
}
export const stop = () => s.stop();
export const busy = () => s.holding;
