// Сценки «Твои люди», q15-q21: стол на пятерых, хоровод огоньков, звуковая волна,
// две звезды на краях неба, расстояние между ними, светлячок в ладонях, открытка.

import { QUESTIONS } from '../questions';
import {
  CREAM, GOLD, INK, LILAC, MINT, PEACH, ROSE, TAU,
  Parts, Spring, clamp, dot, glow, glowE, glowStroke, lerp, picked, rgba, rnd, smooth, spark, words,
  type Scene, type V,
} from './kit';

const len = (v: V) => (v.d.t ?? '').trim().length;
const grad = (c: CanvasRenderingContext2D, x: number, y0: number, y1: number, stops: [number, string][]) => {
  const g = c.createLinearGradient(x, y0, x, y1);
  stops.forEach(([o, s]) => g.addColorStop(o, s));
  return g;
};

function star(v: V, x: number, y: number, r: number, rgb: string, a = 1, phase = 0): void {
  const tw = v.still ? 1 : 0.85 + 0.15 * Math.sin(v.t * 2.3 + phase);
  glow(v.c, x, y, r * 5, rgb, 0.45 * a * tw);
  spark(v.c, x, y, r * 2.4 * tw, a, rgb, phase);
  dot(v.c, x, y, r * 0.6, a);
}

// ---------- q15 стол на пять мест ----------

function table(): Scene {
  const lit = new Spring(0, 0, 14, 6);
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, e } = v;
      // места загораются по ходу письма: имена через запятую или просто слова
      const names = (v.d.t ?? '').split(/[,;\n]| и /).filter((s) => s.trim().length > 1).length;
      lit.to = clamp(Math.max(names, words(v.d).length / 3), 0, 5) + (len(v) ? 0.3 : 0);
      const L = lit.step(dt);
      const ty = cy + R * 0.1, rx = R * 0.72, ry = R * 0.32;
      glowE(c, cx, ty + R * 0.12, rx * 1.2, ry * 0.9, INK, 0.5);
      c.fillStyle = grad(c, cx, ty - ry, ty + ry, [[0, '#a5566a'], [1, '#6f3550']]);
      c.beginPath();
      c.ellipse(cx, ty, rx, ry, 0, 0, TAU);
      c.fill();
      c.strokeStyle = rgba(GOLD, 0.5);
      c.setLineDash([3, 5]);
      c.beginPath();
      c.ellipse(cx, ty, rx * 0.9, ry * 0.86, 0, 0, TAU);
      c.stroke();
      c.setLineDash([]);
      // свеча в центре
      const fl = v.still ? 1 : 0.9 + 0.1 * Math.sin(t * 11) * Math.sin(t * 4.1);
      c.fillStyle = rgba(CREAM, 0.95);
      c.fillRect(cx - 3, ty - R * 0.16, 6, R * 0.14);
      glow(c, cx, ty - R * 0.2, R * (0.35 + 0.12 * L), GOLD, 0.6 * fl);
      c.fillStyle = rgba('255,214,120', fl);
      c.beginPath();
      c.ellipse(cx, ty - R * 0.2, 2.6, 6 * fl, 0, 0, TAU);
      c.fill();
      // пять мест: тарелка, пиала, подушка
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU - Math.PI / 2 + Math.PI / 5;
        const px = cx + Math.cos(a) * rx * 0.68, py = ty + Math.sin(a) * ry * 0.64;
        const on = clamp(L - i);
        const back = Math.sin(a) < 0;
        const sx = cx + Math.cos(a) * rx * 1.18, sy = ty + Math.sin(a) * ry * 1.35;
        // подушка за столом, у кого-то светится
        if (back) {
          c.fillStyle = rgba(on > 0.05 ? '240,160,170' : '90,80,140', 0.35 + 0.5 * on);
          c.beginPath();
          c.ellipse(sx, sy, R * 0.13, R * 0.05, 0, 0, TAU);
          c.fill();
        }
        c.fillStyle = rgba(CREAM, 0.25 + 0.6 * on);
        c.beginPath();
        c.ellipse(px, py, R * 0.1, R * 0.045, 0, 0, TAU);
        c.fill();
        c.strokeStyle = rgba(GOLD, 0.2 + 0.6 * on);
        c.stroke();
        if (on > 0) {
          glow(c, px, py, R * 0.3, GOLD, 0.35 * on + e * 0.1);
          star(v, px, py - R * 0.18 - on * R * 0.04, 2.2, i % 2 ? PEACH : GOLD, on, i);
        }
        if (!back) {
          c.fillStyle = rgba(on > 0.05 ? '240,160,170' : '90,80,140', 0.35 + 0.5 * on);
          c.beginPath();
          c.ellipse(sx, sy, R * 0.13, R * 0.05, 0, 0, TAU);
          c.fill();
        }
      }
    },
  };
}

// ---------- q16 хоровод четырёх огоньков ----------

const ROLE_RGB = [GOLD, ROSE, MINT, LILAC];

function dance(): Scene {
  const opts = QUESTIONS[15].options!;
  const pos = Array.from({ length: 4 }, () => ({ x: new Spring(0, 0, 30, 8), y: new Spring(0, 0, 30, 8) }));
  const fx = new Parts(60);
  let was = -1, since = 0, init = false;
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt } = v;
      const n = picked(v.d, opts);
      if (n !== was) {
        was = n;
        since = 0;
      }
      since += dt;
      const spin = v.still ? 0 : t * 0.6;
      const rr = R * 0.5;
      // земля хоровода
      glowE(c, cx, cy + rr * 0.55, rr * 1.4, rr * 0.35, LILAC, 0.18);
      const ring = (i: number) => {
        const a = (i / 4) * TAU + spin;
        return { x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr * 0.45 + Math.sin(t * 3 + i) * 3 };
      };
      for (let i = 0; i < 4; i++) {
        let { x, y } = ring(i);
        const me = ring(n >= 0 ? n : 0);
        if (n === 0 && i !== 0) {
          // собирает всех: огоньки слетаются ближе
          x = lerp(x, cx + (x - cx) * 0.35, 0.8);
          y = lerp(y, cy + (y - cy) * 0.35, 0.8);
        }
        if (n === 0 && i === 0) {
          x = cx;
          y = cy - R * 0.22 + Math.sin(t * 2) * 3;
        }
        if (n === 1 && i !== 1) y -= Math.abs(Math.sin(t * 7 + i * 1.3)) * R * 0.12;
        if (n === 2 && i !== 2) {
          // слушает: другие склоняются к ней
          x = lerp(x, me.x, 0.35);
          y = lerp(y, me.y, 0.35);
        }
        if (n === 3 && i === 3) {
          const u = (since * 0.18) % 1;
          x = lerp(me.x, cx + R * 0.95, smooth(0, 1, u));
          y = lerp(me.y, cy - R * 0.9, smooth(0, 1, u));
        }
        if (!init) {
          pos[i].x.x = x;
          pos[i].y.x = y;
        }
        pos[i].x.to = x;
        pos[i].y.to = y;
      }
      init = true;
      // нить хоровода между огоньками
      c.strokeStyle = rgba(CREAM, 0.18);
      c.lineWidth = 1;
      c.beginPath();
      for (let i = 0; i <= 4; i++) {
        const p = pos[i % 4];
        if (n === 3 && i % 4 === 3) continue;
        if (i) c.lineTo(p.x.x, p.y.x);
        else c.moveTo(p.x.x, p.y.x);
      }
      c.stroke();
      for (let i = 0; i < 4; i++) {
        const x = pos[i].x.step(dt), y = pos[i].y.step(dt);
        const chosen = i === n;
        let a = n < 0 || chosen ? 1 : 0.6;
        if (n === 3 && i === 3) a *= 1 - smooth(0.7, 1, (since * 0.18) % 1);
        star(v, x, y, R * (chosen ? 0.045 : 0.032), ROLE_RGB[i], a, i);
        if (chosen && n === 1 && !v.still && Math.random() < dt * 8) fx.add({ x, y, vx: rnd(-30, 30), vy: rnd(-50, -20), max: 0.9, r: 2, rgb: ROSE });
        if (chosen && n === 2) {
          for (let k = 0; k < 2; k++) {
            const ph = (t * 0.6 + k * 0.5) % 1;
            c.strokeStyle = rgba(MINT, (1 - ph) * 0.5);
            c.beginPath();
            c.arc(x, y, 6 + ph * R * 0.3, 0, TAU);
            c.stroke();
          }
        }
        if (chosen && n === 0) glow(c, x, y, R * 0.6, GOLD, 0.25);
        if (chosen && n === 3) dot(c, pos[i].x.x - 6, pos[i].y.x + 6, 1.3, a * 0.5, LILAC);
      }
      fx.step(dt, 60, 0.4);
      for (const p of fx.list) spark(c, p.x, p.y, 4, Parts.fade(p), p.rgb, p.life * 4);
    },
  };
}

// ---------- q17 звуковая волна в ритме набора ----------

function wave(): Scene {
  const N = 64;
  const hist = new Float32Array(N);
  let acc = 0;
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, e } = v;
      acc += dt;
      while (acc > 0.05) {
        acc -= 0.05;
        hist.copyWithin(0, 1);
        hist[N - 1] = e;
      }
      const w = R * 2.1, x0 = cx - w / 2;
      const base = 0.1 + Math.min(0.25, len(v) / 400);
      // лёгкие волны позади
      for (let layer = 2; layer >= 0; layer--) {
        const amp = R * (0.12 + layer * 0.05);
        glowStroke(c, () => {
          for (let i = 0; i <= 80; i++) {
            const u = i / 80;
            const k = hist[Math.floor(u * (N - 1))];
            const env = Math.sin(u * Math.PI);
            const y = cy + Math.sin(u * (12 + layer * 3) - t * (2 + layer) + layer) * amp * env * (base + k * 0.9);
            if (i) c.lineTo(x0 + u * w, y);
            else c.moveTo(x0 + u * w, y);
          }
        }, 1.6 - layer * 0.3, [GOLD, PEACH, LILAC][layer], 0.9 - layer * 0.25);
      }
      // столбики эквалайзера: история ударов клавиш
      const bw = w / N;
      for (let i = 0; i < N; i++) {
        const k = hist[i];
        const h = R * (0.03 + k * 0.55) * Math.sin(((i + 0.5) / N) * Math.PI);
        c.fillStyle = rgba(i > N - 6 ? GOLD : CREAM, 0.12 + k * 0.5);
        c.fillRect(x0 + i * bw + 1, cy - h, Math.max(1, bw - 2), h * 2);
      }
      glow(c, cx + w / 2 - bw * 2, cy, R * 0.15, GOLD, 0.2 + e * 0.6);
    },
  };
}

// ---------- q18 две звезды сближаются и кружат вместе ----------

function pair(): Scene {
  const near = new Spring(0, 0, 8, 5);
  let orbit = 0;
  return {
    draw(v) {
      const { c, cx, cy, R, dt, e } = v;
      near.to = clamp(len(v) / 120) + e * 0.04;
      const k = near.step(dt);
      const together = smooth(0.75, 1, k);
      orbit += dt * (0.4 + together * 1.4);
      const dx = lerp(R * 1.0, R * 0.16, smooth(0, 0.85, k));
      const tilt = -0.25;
      const a = orbit * together;
      const ox = Math.cos(a) * dx, oy = Math.sin(a) * dx * 0.4;
      const ax = cx - ox * Math.cos(tilt) + oy * Math.sin(tilt), ay = cy - ox * Math.sin(tilt) - oy * Math.cos(tilt);
      const bx = cx + ox * Math.cos(tilt) - oy * Math.sin(tilt), by = cy + ox * Math.sin(tilt) + oy * Math.cos(tilt);
      // следы орбиты
      if (together > 0.05) {
        c.strokeStyle = rgba(GOLD, 0.2 * together);
        c.lineWidth = 1;
        c.beginPath();
        c.ellipse(cx, cy, dx, dx * 0.4, tilt, 0, TAU);
        c.stroke();
      }
      glow(c, cx, cy, R * 0.5, PEACH, 0.25 * together);
      star(v, ax, ay, R * 0.04, GOLD, 1, 0);
      star(v, bx, by, R * 0.04, ROSE, 1, 2);
      // тонкая пыль за каждой
      for (let i = 1; i < 8; i++) {
        const b = a - i * 0.12 * together;
        const tx = Math.cos(b) * dx, ty = Math.sin(b) * dx * 0.4;
        dot(c, cx - tx * Math.cos(tilt) + ty * Math.sin(tilt), cy - tx * Math.sin(tilt) - ty * Math.cos(tilt), 1, (1 - i / 8) * 0.5 * together, GOLD);
        dot(c, cx + tx * Math.cos(tilt) - ty * Math.sin(tilt), cy + tx * Math.sin(tilt) + ty * Math.cos(tilt), 1, (1 - i / 8) * 0.5 * together, ROSE);
      }
    },
  };
}

// ---------- q19 расстояние между двумя звёздами ----------

function distance(): Scene {
  const d = new Spring(0.5, 0.5, 40, 10);
  let thread = 0;
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt } = v;
      const touched = typeof v.d.v === 'number';
      d.to = touched ? (v.d.v as number) / 100 : 0.4 + 0.06 * Math.sin(t * 0.7);
      const k = d.step(dt);
      const half = lerp(R * 1.0, R * 0.14, k);
      const ax = cx - half, bx = cx + half, y = cy + Math.sin(t * 0.6) * 3;
      // нить вспыхивает у края «один вечер», не чаще раза в секунду
      const target = smooth(0.82, 0.97, k);
      thread = lerp(thread, target, 1 - Math.exp(-dt * 4));
      if (thread > 0.02) {
        const pulse = v.still ? 1 : 0.7 + 0.3 * Math.sin(t * 2.4);
        glowStroke(c, () => {
          c.moveTo(ax, y);
          c.quadraticCurveTo(cx, y + 10 * (1 - thread), bx, y);
        }, 1.4, GOLD, thread * pulse);
      }
      // меры: «годы» отмечены кольцами
      for (let i = 1; i <= 3; i++) {
        c.strokeStyle = rgba(LILAC, 0.1 * (1 - k));
        c.beginPath();
        c.ellipse(cx, y, half * (i / 3), half * 0.18 * (i / 3), 0, 0, TAU);
        c.stroke();
      }
      // дорога между ними: огоньки стоят через равный шаг, чем дальше звёзды, тем их больше
      const gap = R * 0.13, arc = half * 0.42;
      for (let i = 0, n = Math.floor((half - R * 0.12) / gap); i <= n; i++) {
        for (const s of i ? [-1, 1] : [1]) {
          const q = (s * i * gap) / half;
          const run = v.still ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2 - s * i * 0.6);
          dot(c, cx + q * half, y + arc * (1 - q * q), 1.3 + run * 0.7, (0.4 + 0.4 * run) * (1 - thread), PEACH);
        }
      }
      star(v, ax, y, R * 0.04, GOLD, 1, 0);
      star(v, bx, y, R * 0.04, MINT, 1, 3);
    },
  };
}

// ---------- q20 светлячок в ладонях ----------

function firefly(): Scene {
  const bright = new Spring(0.15, 0.15, 12, 6);
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, e } = v;
      bright.to = clamp(0.15 + len(v) / 110) + e * 0.08;
      const b = bright.step(dt);
      const open = smooth(0.35, 1, b);
      const hy = cy + R * 0.25;
      // светлячок: поднимается, когда ладони раскрываются
      const fx = cx + (v.still ? 0 : Math.sin(t * 1.7) * R * 0.05 * (0.3 + open)), fy = hy - R * 0.08 - open * R * 0.4 + (v.still ? 0 : Math.sin(t * 2.3) * 4);
      glow(c, fx, fy, R * (0.3 + b * 0.8), '220,255,150', 0.25 + b * 0.55);
      dot(c, fx, fy, 2.5 + b * 1.5, 1, '240,255,190');
      // крылышки
      const flap = v.still ? 0.6 : Math.abs(Math.sin(t * 22));
      c.fillStyle = rgba(CREAM, 0.35 * open);
      c.beginPath();
      c.ellipse(fx - 4, fy - 3, 4, 2 * flap + 0.5, -0.5, 0, TAU);
      c.ellipse(fx + 4, fy - 3, 4, 2 * flap + 0.5, 0.5, 0, TAU);
      c.fill();
      // две ладони лодочкой: закрыты, светлячок светит сквозь пальцы; потом раскрываются
      for (const sd of [-1, 1]) {
        c.save();
        c.translate(cx, hy + R * 0.28);
        c.rotate(sd * (-0.12 + open * 0.55));
        c.scale(-sd, 1);
        const g = c.createLinearGradient(0, -R * 0.45, 0, 0);
        g.addColorStop(0, rgba('255,214,190', 0.96));
        g.addColorStop(1, rgba('200,140,150', 0.96));
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(-R * 0.02, 0);
        c.bezierCurveTo(-R * 0.3, -R * 0.02, -R * 0.42, -R * 0.2, -R * 0.36, -R * 0.4);
        // кончики пальцев: четыре мягких бугорка
        for (let f = 0; f < 4; f++) {
          const x0 = -R * (0.36 - f * 0.08), x1 = -R * (0.28 - f * 0.08);
          c.quadraticCurveTo((x0 + x1) / 2, -R * (0.47 - f * 0.012), x1, -R * (0.4 - f * 0.01));
        }
        c.bezierCurveTo(-R * 0.03, -R * 0.3, -R * 0.02, -R * 0.12, -R * 0.02, 0);
        c.fill();
        c.strokeStyle = rgba('170,110,120', 0.4);
        c.lineWidth = 1;
        for (let f = 1; f < 4; f++) {
          c.beginPath();
          c.moveTo(-R * (0.36 - f * 0.08), -R * (0.4 - f * 0.01));
          c.lineTo(-R * (0.33 - f * 0.07), -R * (0.27 - f * 0.01));
          c.stroke();
        }
        c.restore();
      }
      // тёплый отсвет на ладонях
      glow(c, fx, hy, R * 0.45, '220,255,150', 0.25 * b * (1 - open * 0.5));
      for (let k = 0; k < 6; k++) {
        const ph = (t * 0.3 + k / 6) % 1;
        dot(c, fx + Math.sin(k * 5 + t) * R * 0.4 * ph, fy - ph * R * 0.5, 1.1, (1 - ph) * open * 0.7, '230,255,170');
      }
    },
  };
}

// ---------- q21 открытка, улетает самолётиком ----------

function postcard(): Scene {
  let leaving = -1;
  return {
    leave() {
      leaving = 0;
      return 0.55;
    },
    draw(v) {
      const { c, cx, cy, R, t, dt } = v;
      const L = len(v);
      const cw = R * 1.5, ch = R * 0.95;
      if (leaving >= 0) {
        // складывается в самолётик и улетает вверх вправо
        leaving += dt;
        const u = clamp(leaving / 0.55);
        const fold = smooth(0, 0.4, u), fly = smooth(0.3, 1, u);
        const px = cx + fly * R * 1.6, py = cy - fly * R * 1.1;
        const s = lerp(1, 0.35, fold);
        c.save();
        c.translate(px, py);
        c.rotate(-0.55 * fly);
        c.fillStyle = rgba(CREAM, 0.95);
        c.beginPath();
        c.moveTo(cw * 0.5 * s, 0);
        c.lineTo(-cw * 0.5 * s, -ch * 0.5 * s * (1 - fold * 0.6));
        c.lineTo(-cw * 0.3 * s, 0);
        c.lineTo(-cw * 0.5 * s, ch * 0.5 * s * (1 - fold * 0.6));
        c.closePath();
        c.fill();
        c.strokeStyle = rgba('200,170,170', 0.9);
        c.beginPath();
        c.moveTo(cw * 0.5 * s, 0);
        c.lineTo(-cw * 0.3 * s, 0);
        c.stroke();
        c.restore();
        for (let k = 1; k < 6; k++) dot(c, px - k * 8 * fly, py + k * 5.5 * fly, 1.2, (1 - k / 6) * fly, GOLD);
        return;
      }
      const tilt = v.still ? -0.05 : -0.05 + Math.sin(t * 0.7) * 0.02;
      c.save();
      c.translate(cx, cy);
      c.rotate(tilt);
      glowE(c, 4, ch * 0.55, cw * 0.6, ch * 0.12, INK, 0.5);
      c.fillStyle = grad(c, 0, -ch / 2, ch / 2, [[0, 'rgb(255,246,236)'], [1, 'rgb(244,226,214)']]);
      c.beginPath();
      c.roundRect(-cw / 2, -ch / 2, cw, ch, 6);
      c.fill();
      // марка с зубчиками: юрта под звездой
      const sw = cw * 0.2, sh = ch * 0.32, sx = cw / 2 - sw - 10, sy = -ch / 2 + 10;
      c.fillStyle = rgba('255,255,255', 1);
      c.beginPath();
      for (let k = 0; k <= 8; k++) {
        c.moveTo(sx + (k / 8) * sw + 2, sy);
        c.arc(sx + (k / 8) * sw, sy, 2, 0, TAU);
        c.moveTo(sx + (k / 8) * sw + 2, sy + sh);
        c.arc(sx + (k / 8) * sw, sy + sh, 2, 0, TAU);
      }
      c.fill();
      c.fillStyle = rgba('120,110,200', 0.9);
      c.fillRect(sx + 3, sy + 3, sw - 6, sh - 6);
      c.fillStyle = rgba(CREAM, 0.95);
      c.beginPath();
      c.ellipse(sx + sw / 2, sy + sh - 6, sw * 0.25, sh * 0.22, 0, Math.PI, TAU);
      c.fill();
      spark(c, sx + sw * 0.7, sy + sh * 0.3, 4, 1, GOLD);
      // штемпель
      c.strokeStyle = rgba(ROSE, 0.5);
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(sx - 6, sy + sh * 0.6, sh * 0.42, 0, TAU);
      c.stroke();
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        for (let i = 0; i <= 10; i++) c.lineTo(sx - 6 - sh * 0.8 + i * sh * 0.16, sy + sh * (0.45 + k * 0.15) + Math.sin(i * 1.4) * 2);
        c.stroke();
      }
      // строчки письма растут вместе с ответом: только каракули, сам текст не рисуем
      const lines = 5, lw = cw * 0.52;
      let left = L * 2.2;
      c.strokeStyle = rgba('90,70,120', 0.7);
      c.lineWidth = 1.3;
      for (let i = 0; i < lines; i++) {
        const y = -ch / 2 + ch * (0.3 + i * 0.13);
        c.strokeStyle = rgba('200,180,200', 0.6);
        c.beginPath();
        c.moveTo(-cw / 2 + 14, y + 4);
        c.lineTo(-cw / 2 + 14 + lw, y + 4);
        c.stroke();
        const w = Math.min(lw, left);
        left -= lw;
        if (w <= 0) continue;
        c.strokeStyle = rgba('90,70,140', 0.75);
        c.beginPath();
        for (let x = 0; x <= w; x += 2) c.lineTo(-cw / 2 + 14 + x, y + Math.sin(x * 0.55 + i * 3) * 2.2 + Math.sin(x * 0.13 + i) * 1.2);
        c.stroke();
      }
      // адрес справа: строчки «куда», без букв
      for (let i = 0; i < 3; i++) {
        c.strokeStyle = rgba('200,180,200', 0.6);
        c.beginPath();
        c.moveTo(cw * 0.05, ch * (0.08 + i * 0.12));
        c.lineTo(cw / 2 - 12, ch * (0.08 + i * 0.12));
        c.stroke();
      }
      c.strokeStyle = rgba('210,190,200', 0.7);
      c.beginPath();
      c.moveTo(0, -ch / 2 + 14);
      c.lineTo(0, ch / 2 - 14);
      c.stroke();
      c.restore();
      if (L > 0) glow(c, cx + cw * 0.3, cy - ch * 0.2, R * 0.3, GOLD, 0.15 + Math.min(0.25, L / 300));
    },
  };
}

export default {
  q15: table,
  q16: dance,
  q17: wave,
  q18: pair,
  q19: distance,
  q20: firefly,
  q21: postcard,
};
