// Сценки «Дальше», q36-q42: трап и песочные часы, глобус и билет, дверь в рассвет,
// лестница в небо, кораблик-письмо, маленький огонёк, последняя пустая звезда.

import { QUESTIONS } from '../questions';
import {
  CREAM, GOLD, LILAC, MINT, PEACH, ROSE, TAU,
  Parts, Spring, clamp, dot, glow, glowE, glowStroke, hash, lerp, mixRgb, picked, rgba, rnd, spark,
  type Scene, type V,
} from './kit';

const len = (v: V) => (v.d.t ?? '').trim().length;
const phrases = (v: V) => (v.d.t ?? '').split(/[.,!?;:\n…]+/).filter((s) => s.trim().length > 1).length;

function stars(v: V, n: number, seed: number, a = 0.55): void {
  const { c, cx, cy, R, t } = v;
  for (let k = 0; k < n; k++) {
    const x = cx + (hash(k * 2.9 + seed) - 0.5) * R * 2.4, y = cy + (hash(k * 4.3 + seed) - 0.5) * R * 2.1;
    dot(c, x, y, 0.5 + hash(k + seed) * 1.1, a * (0.35 + 0.45 * Math.sin(t * (0.7 + hash(k) * 1.4) + k) ** 2));
  }
}

// ---------- q36 трап и песочные часы ----------

function gangway(): Scene {
  const opts = QUESTIONS[35].options!;
  const jump = opts.map(() => new Spring(0, 0, 9, 5));
  let flip = 0;
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt } = v;
      const p = picked(v.d, opts);
      stars(v, v.low ? 10 : 18, 36, 0.4);
      // борт корабля справа, причал слева, между ними трап
      const deckY = cy - R * 0.1, pierY = cy + R * 0.5;
      const hx = cx + R * 0.45;
      c.fillStyle = '#4a3050';
      c.beginPath();
      c.moveTo(hx, deckY);
      c.lineTo(cx + R * 1.3, deckY);
      c.lineTo(cx + R * 1.3, cy + R * 0.9);
      c.quadraticCurveTo(hx + R * 0.1, cy + R * 0.9, hx, deckY);
      c.fill();
      c.strokeStyle = rgba(GOLD, 0.6);
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(hx, deckY);
      c.lineTo(cx + R * 1.3, deckY);
      c.stroke();
      for (let i = 0; i < 3; i++) glow(c, hx + R * (0.25 + i * 0.25), deckY + R * 0.25, R * 0.06, GOLD, 0.5);
      c.fillStyle = '#2c2448';
      c.fillRect(cx - R * 1.3, pierY, R * 1.25, R * 0.06);
      c.strokeStyle = rgba('200,180,210', 0.8);
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(cx - R * 0.08, pierY);
      c.lineTo(hx + 4, deckY);
      c.stroke();
      for (let i = 1; i < 8; i++) {
        const u = i / 8, x = lerp(cx - R * 0.08, hx + 4, u), y = lerp(pierY, deckY, u);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x, y - R * 0.1);
        c.stroke();
      }
      // песочные часы: песок сыплется и часы переворачиваются, время не кончается
      if (!v.still) flip += dt / 6;
      const ph = flip % 1, turning = clamp((ph - 0.9) / 0.1);
      const hx2 = cx - R * 0.9, hy = cy - R * 0.55, hs = R * 0.2;
      c.save();
      c.translate(hx2, hy);
      c.rotate(turning * Math.PI);
      c.strokeStyle = rgba(CREAM, 0.8);
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(-hs * 0.55, -hs);
      c.lineTo(hs * 0.55, -hs);
      c.lineTo(hs * 0.08, 0);
      c.lineTo(hs * 0.55, hs);
      c.lineTo(-hs * 0.55, hs);
      c.lineTo(-hs * 0.08, 0);
      c.closePath();
      c.stroke();
      const sand = clamp(ph / 0.9);
      c.fillStyle = rgba(GOLD, 0.85);
      const top = (1 - sand) * hs * 0.85;
      c.beginPath();
      c.moveTo(-hs * 0.08 - top * 0.5, -top);
      c.lineTo(hs * 0.08 + top * 0.5, -top);
      c.lineTo(0, 0);
      c.fill();
      const bot = sand * hs * 0.85;
      c.beginPath();
      c.moveTo(-hs * 0.5, hs);
      c.lineTo(hs * 0.5, hs);
      c.lineTo(hs * 0.5 - bot * 0.3, hs - bot * 0.6);
      c.lineTo(-hs * 0.5 + bot * 0.3, hs - bot * 0.6);
      c.fill();
      if (turning === 0) c.fillRect(-0.6, 0, 1.2, hs * 0.95);
      c.restore();
      glow(c, hx2, hy, hs * 1.8, GOLD, 0.15);
      // четыре вещи на причале; выбранная прыгает на борт
      opts.forEach((_, i) => {
        jump[i].to = p === i ? 1 : 0;
        const k = clamp(jump[i].step(dt));
        const x0 = cx - R * (1.15 - i * 0.28), y0 = pierY;
        const x1 = hx + R * (0.3 + 0.15 * i), y1 = deckY;
        const x = lerp(x0, x1, k), y = lerp(y0, y1, k) - Math.sin(k * Math.PI) * R * 0.5;
        const s = R * 0.09;
        c.save();
        c.translate(x, y);
        c.rotate(k * TAU * (k < 1 ? 1 : 0));
        if (i === 0) {
          c.fillStyle = '#c86a6a';
          c.fillRect(-s, -s * 1.3, s * 2, s * 1.3);
          c.fillStyle = rgba(CREAM, 0.9);
          c.fillRect(-s * 0.85, -s * 1.2, s * 1.7, s * 0.2);
        } else if (i === 1) {
          c.fillStyle = '#7a6ab0';
          c.fillRect(-s * 1.1, -s * 1.1, s * 2.2, s * 1.1);
          c.fillStyle = rgba(CREAM, 0.8);
          c.fillRect(-s * 0.7, -s * 0.9, s * 0.6, s * 0.55);
          c.fillRect(s * 0.1, -s * 0.9, s * 0.6, s * 0.55);
        } else if (i === 2) {
          c.fillStyle = '#d8b36a';
          c.beginPath();
          c.arc(0, -s * 0.8, s * 0.8, 0, TAU);
          c.fill();
          c.fillStyle = '#3a2f5a';
          c.beginPath();
          c.arc(0, -s * 0.8, s * 0.62, 0, TAU);
          c.fill();
          c.fillStyle = '#e46a6a';
          c.beginPath();
          c.moveTo(0, -s * 1.35);
          c.lineTo(s * 0.12, -s * 0.8);
          c.lineTo(-s * 0.12, -s * 0.8);
          c.fill();
        } else {
          spark(c, 0, -s * 0.8, s * 0.9, 0.5 + 0.5 * k, CREAM, t * 0.5);
        }
        c.restore();
        if (k > 0.95) glow(c, x, y - s * 0.6, R * 0.25, GOLD, 0.35);
      });
    },
  };
}

// ---------- q37 глобус и билет ----------

function globe(): Scene {
  const route = new Spring(0, 0, 6, 4);
  let spin = 0;
  return {
    draw(v) {
      const { c, cx, cy, R, dt, e } = v;
      route.to = clamp(len(v) / 220) * 1.6;
      const r1 = route.step(dt);
      spin += dt * (0.25 + e * 0.8);
      stars(v, v.low ? 12 : 22, 37, 0.45);
      const gx = cx - R * 0.2, gy = cy - R * 0.05, gr = R * 0.62;
      glow(c, gx, gy, gr * 1.6, LILAC, 0.2);
      const g = c.createRadialGradient(gx - gr * 0.3, gy - gr * 0.3, gr * 0.1, gx, gy, gr);
      g.addColorStop(0, '#5c8ad8');
      g.addColorStop(1, '#2a3a86');
      c.fillStyle = g;
      c.beginPath();
      c.arc(gx, gy, gr, 0, TAU);
      c.fill();
      c.save();
      c.beginPath();
      c.arc(gx, gy, gr, 0, TAU);
      c.clip();
      // материки едут вместе с вращением
      c.fillStyle = rgba('140,210,170', 0.7);
      for (let i = 0; i < 6; i++) {
        const lon = (hash(i * 3.3) * TAU + spin) % TAU, lat = (hash(i * 7.1) - 0.5) * 1.6;
        const x = Math.sin(lon) * Math.cos(lat), z = Math.cos(lon);
        if (z < 0) continue;
        c.beginPath();
        c.ellipse(gx + x * gr, gy + Math.sin(lat) * gr, gr * 0.22 * z, gr * 0.14, hash(i) * 2, 0, TAU);
        c.fill();
      }
      c.strokeStyle = rgba(CREAM, 0.18);
      c.lineWidth = 1;
      for (let m = 0; m < 6; m++) {
        const a = ((m / 6) * Math.PI + spin) % Math.PI;
        c.beginPath();
        c.ellipse(gx, gy, Math.abs(Math.cos(a)) * gr, gr, 0, 0, TAU);
        c.stroke();
      }
      c.restore();
      // маршрут: пунктир бежит вокруг глобуса всё дальше
      if (r1 > 0.01) {
        const pts: [number, number][] = [];
        const n = Math.ceil(r1 * 60);
        for (let i = 0; i <= n; i++) {
          const u = (i / 60) * TAU * 0.9;
          pts.push([gx + Math.cos(u + 2.4) * gr * 1.18, gy + Math.sin(u + 2.4) * gr * 0.5 - Math.sin(u * 0.5) * gr * 0.2]);
        }
        c.setLineDash([5, 5]);
        glowStroke(c, () => pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))), 1.3, GOLD, 0.9);
        c.setLineDash([]);
        const [tx, ty] = pts[pts.length - 1];
        spark(c, tx, ty, R * 0.06, 1, GOLD, spin);
      }
      // билет
      const bx = cx + R * 0.75, by = cy + R * 0.45, bw = R * 0.62, bh = R * 0.3;
      c.save();
      c.translate(bx, by);
      c.rotate(-0.15);
      c.fillStyle = rgba('255,236,214', 0.95);
      c.fillRect(-bw / 2, -bh / 2, bw, bh);
      c.strokeStyle = rgba(ROSE, 0.8);
      c.setLineDash([3, 3]);
      c.beginPath();
      c.moveTo(bw * 0.18, -bh / 2);
      c.lineTo(bw * 0.18, bh / 2);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = rgba(ROSE, 0.8);
      for (let i = 0; i < 3; i++) c.fillRect(-bw * 0.42, -bh * 0.28 + i * bh * 0.22, bw * (0.45 - i * 0.1), 2);
      c.restore();
    },
  };
}

// ---------- q38 дверь среди звёзд ----------

/** Арка: прямые стороны и круглый верх. */
function arch(c: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number): void {
  c.beginPath();
  c.moveTo(x0, y0 + h);
  c.lineTo(x0, y0 + w / 2);
  c.arc(x0 + w / 2, y0 + w / 2, w / 2, Math.PI, 0);
  c.lineTo(x0 + w, y0 + h);
  c.closePath();
}

function door(): Scene {
  const open = new Spring(0, 0, 8, 5);
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt } = v;
      open.to = clamp(0.12 + len(v) / 160) * 0.95;
      const o = clamp(open.step(dt));
      stars(v, v.low ? 16 : 30, 38);
      const dw = R * 0.95, dh = R * 1.35, x0 = cx - dw / 2, y0 = cy - dh * 0.56 + (v.still ? 0 : Math.sin(t * 0.8) * R * 0.02);
      const foot = y0 + dh;
      glow(c, cx, cy, R * (0.7 + 0.7 * o), PEACH, 0.12 + 0.35 * o);
      // внутри арки рассвет
      c.save();
      arch(c, x0, y0, dw, dh);
      c.clip();
      const g = c.createLinearGradient(0, y0, 0, foot);
      g.addColorStop(0, '#9a8ae0');
      g.addColorStop(0.55, '#ffb4a0');
      g.addColorStop(1, '#ffe2a0');
      c.fillStyle = g;
      c.fillRect(x0, y0, dw, dh);
      const sun = y0 + dh * (1.02 - 0.42 * o);
      glow(c, cx, sun, dw * 0.8, GOLD, 0.9);
      c.fillStyle = rgba('255,246,220', 1);
      c.beginPath();
      c.arc(cx, sun, dw * 0.13, 0, TAU);
      c.fill();
      c.fillStyle = rgba('120,90,150', 0.6);
      c.beginPath();
      c.moveTo(x0, foot);
      c.lineTo(x0, y0 + dh * 0.9);
      c.quadraticCurveTo(cx, y0 + dh * 0.8, x0 + dw, y0 + dh * 0.9);
      c.lineTo(x0 + dw, foot);
      c.fill();
      c.restore();
      // две створки расходятся от середины, каждая на своих петлях
      const turn = Math.cos(o * Math.PI * 0.46);
      for (const side of [-1, 1]) {
        c.save();
        c.translate(cx + (side * dw) / 2, 0);
        c.scale(-side * turn, 1);
        c.beginPath();
        c.rect(0, y0 - 2, dw / 2, dh + 4);
        c.clip();
        arch(c, 0, y0, dw, dh);
        c.fillStyle = '#41336f';
        c.fill();
        // на створках месяц и звёзды
        c.strokeStyle = rgba(LILAC, 0.55);
        c.lineWidth = 1.2;
        arch(c, dw * 0.07, y0 + dw * 0.07, dw * 0.86, dh * 0.86);
        c.stroke();
        for (let i = 0; i < 6; i++) dot(c, dw * (0.14 + 0.28 * hash(i * 5.1 + side)), y0 + dh * (0.34 + 0.09 * i), 1.1 + hash(i) * 0.9, 0.8, i % 2 ? GOLD : CREAM);
        dot(c, dw * 0.44, y0 + dh * 0.6, 2.6, 1, GOLD);
        c.restore();
      }
      // свет льётся наружу
      c.fillStyle = rgba('255,210,170', 0.2 * o);
      c.beginPath();
      c.moveTo(x0, foot);
      c.lineTo(x0 + dw, foot);
      c.lineTo(x0 + dw + R * 0.45 * o, foot + R * 0.3);
      c.lineTo(x0 - R * 0.45 * o, foot + R * 0.3);
      c.fill();
      // рама и звёзды, выложенные по арке
      arch(c, x0, y0, dw, dh);
      c.strokeStyle = rgba(CREAM, 0.8);
      c.lineWidth = 2;
      c.stroke();
      for (let i = 0; i <= 6; i++) {
        const a = Math.PI + (i / 6) * Math.PI;
        const tw = v.still ? 0.8 : 0.65 + 0.35 * Math.sin(t * 1.6 + i * 1.3);
        spark(c, cx + Math.cos(a) * dw * 0.6, y0 + dw / 2 + Math.sin(a) * dw * 0.6, R * (i === 3 ? 0.075 : 0.045), tw, i === 3 ? GOLD : CREAM, 0);
      }
      glowE(c, cx, foot + 4, dw * 0.8, R * 0.05, LILAC, 0.4);
    },
  };
}

// ---------- q39 лестница в небо ----------

function stairs(): Scene {
  const steps = Array.from({ length: 12 }, () => new Spring(0, 0, 30, 7));
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, e } = v;
      stars(v, v.low ? 14 : 26, 39);
      const n = phrases(v);
      const sw = R * 0.24, sh = R * 0.15;
      const x0 = cx - R * 1.05, y0 = cy + R * 0.75;
      let topX = x0, topY = y0;
      // будущие ступени намечены пунктиром, ближайшая зовёт сильнее
      c.lineWidth = 1.2;
      c.setLineDash([3, 4]);
      for (let i = n; i < steps.length; i++) {
        const near = i === n ? 0.35 + (v.still ? 0 : 0.2 * Math.sin(t * 2.2)) : 0;
        c.strokeStyle = rgba(CREAM, 0.34 - i * 0.012 + near);
        c.strokeRect(x0 + i * sw * 0.78, y0 - i * sh, sw, sh * 0.45);
      }
      c.setLineDash([]);
      steps.forEach((s, i) => {
        s.to = i < n ? 1 : 0;
        const k = clamp(s.step(dt));
        if (k < 0.01) return;
        const x = x0 + i * sw * 0.78, y = y0 - i * sh - (1 - k) * R * 0.2;
        c.globalAlpha = k;
        c.fillStyle = rgba(mixRgb('190,170,240', '255,226,180', i / 11), 0.9);
        c.fillRect(x, y, sw, sh * 0.32);
        c.fillStyle = rgba('90,70,150', 0.5);
        c.fillRect(x, y + sh * 0.32, sw, sh * 0.25);
        c.globalAlpha = 1;
        glowE(c, x + sw / 2, y, sw * 0.7, sh * 0.5, GOLD, 0.25 * k);
        topX = x + sw / 2;
        topY = y;
      });
      // наверху ждёт звезда; новая ступенька подсвечивается
      const sx = x0 + 11 * sw * 0.78 + sw / 2, sy = y0 - 11 * sh - R * 0.15;
      spark(c, Math.min(sx, cx + R * 1.1), Math.max(sy, cy - R * 1), R * 0.1, 0.7 + 0.3 * Math.sin(t * 1.5), GOLD, t * 0.2);
      if (n > 0) glow(c, topX, topY, R * 0.3, PEACH, 0.3 + e * 0.4);
    },
  };
}

// ---------- q40 бумажный кораблик-письмо ----------

function letterBoat(): Scene {
  const go = new Spring(0, 0, 6, 4);
  const wake = new Parts(60);
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt } = v;
      go.to = clamp(len(v) / 140);
      const k = go.step(dt);
      // звёздная река наискосок; кораблик плывёт по ней назад, в прошлое
      const ry = (x: number) => cy + (x - cx) * 0.35 + Math.sin(x * 0.02 + t * 0.6) * R * 0.04;
      for (let i = 0; i < (v.low ? 40 : 80); i++) {
        const x = cx - R * 1.3 + ((hash(i * 3.7) * R * 2.6 + t * 12 * (0.5 + hash(i))) % (R * 2.6));
        dot(c, x, ry(x) + (hash(i * 9.1) - 0.5) * R * 0.3, 0.6 + hash(i) * 1, 0.4 + 0.4 * hash(i * 2), hash(i) < 0.5 ? LILAC : MINT);
      }
      glowE(c, cx, cy, R * 1.3, R * 0.2, LILAC, 0.18);
      const bx = lerp(cx + R * 0.85, cx - R * 0.85, k), by = ry(bx) - R * 0.02 + (v.still ? 0 : Math.sin(t * 2) * 2);
      if (!v.still && Math.abs(go.v) > 0.01 && Math.random() < 0.6) wake.add({ x: bx + R * 0.1, y: by + R * 0.02, vx: rnd(10, 25), vy: rnd(-6, 6), max: 1.2, r: rnd(1, 1.8), rgb: CREAM });
      wake.step(dt, 0, 1);
      for (const p of wake.list) dot(c, p.x, p.y, p.r, Parts.fade(p) * 0.8, p.rgb);
      const s = R * 0.2;
      c.save();
      c.translate(bx, by);
      c.rotate(0.3 + (v.still ? 0 : Math.sin(t * 1.7) * 0.05));
      c.fillStyle = rgba('250,244,236', 0.97);
      c.beginPath();
      c.moveTo(-s, -s * 0.1);
      c.lineTo(s, -s * 0.1);
      c.lineTo(s * 0.65, s * 0.35);
      c.lineTo(-s * 0.65, s * 0.35);
      c.fill();
      c.fillStyle = rgba('225,215,235', 0.97);
      c.beginPath();
      c.moveTo(-s * 0.55, -s * 0.1);
      c.lineTo(0, -s * 0.95);
      c.lineTo(s * 0.55, -s * 0.1);
      c.fill();
      c.strokeStyle = rgba(ROSE, 0.55);
      c.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(-s * 0.25, -s * (0.25 + i * 0.17));
        c.lineTo(s * 0.25 - i * s * 0.06, -s * (0.25 + i * 0.17));
        c.stroke();
      }
      c.restore();
      glow(c, bx, by - s * 0.3, s * 2, PEACH, 0.25);
    },
  };
}

// ---------- q41 маленький огонёк ----------

function flame(): Scene {
  const warm = new Spring(0.75, 0.75, 6, 4);
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, e } = v;
      const L = len(v);
      // короткий конкретный ответ греет сильнее всего; длинный тоже греет, просто ровнее
      warm.to = L === 0 ? 0.55 : L < 70 ? 1 : lerp(1, 0.82, clamp((L - 70) / 200));
      const w = warm.step(dt);
      const jx = cx, jy = cy + R * 0.35;
      // баночка-подсвечник
      c.fillStyle = rgba('200,210,240', 0.16);
      c.strokeStyle = rgba(CREAM, 0.45);
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(jx - R * 0.28, jy - R * 0.2);
      c.lineTo(jx - R * 0.25, jy + R * 0.32);
      c.quadraticCurveTo(jx, jy + R * 0.38, jx + R * 0.25, jy + R * 0.32);
      c.lineTo(jx + R * 0.28, jy - R * 0.2);
      c.fill();
      c.stroke();
      c.fillStyle = rgba('250,236,220', 0.85);
      c.fillRect(jx - R * 0.2, jy + R * 0.05, R * 0.4, R * 0.24);
      c.fillStyle = '#3a2a3a';
      c.fillRect(jx - 1, jy - R * 0.02, 2, R * 0.08);
      const fl = v.still ? 0 : Math.sin(t * 9) * 0.06 + Math.sin(t * 13.7) * 0.04 + e * 0.1;
      const fh = R * (0.2 + 0.18 * w) * (1 + fl), fw = R * (0.06 + 0.04 * w);
      const col = mixRgb('180,200,255', '255,190,110', w);
      glow(c, jx, jy - fh * 0.5, R * (0.5 + 0.9 * w), mixRgb(col, GOLD, 0.4), 0.25 + 0.45 * w);
      const fy = jy - R * 0.01;
      c.fillStyle = rgba(col, 0.95);
      c.beginPath();
      c.moveTo(jx, fy - fh);
      c.quadraticCurveTo(jx + fw * 1.4 + fl * fw * 3, fy - fh * 0.3, jx, fy);
      c.quadraticCurveTo(jx - fw * 1.4 + fl * fw * 3, fy - fh * 0.3, jx, fy - fh);
      c.fill();
      c.fillStyle = rgba('255,250,235', 0.95);
      c.beginPath();
      c.ellipse(jx, fy - fh * 0.3, fw * 0.45, fh * 0.28, 0, 0, TAU);
      c.fill();
      // тёплые ладошки света вокруг
      glowE(c, jx, jy + R * 0.42, R * (0.5 + 0.5 * w), R * 0.08, PEACH, 0.3 * w);
    },
  };
}

// ---------- q42 последняя пустая звезда ----------

function lastStar(): Scene {
  const pts = Array.from({ length: 41 }, (_, i) => {
    const a = i * 2.39996, r = 0.42 + 0.58 * Math.sqrt((i + 0.5) / 41);
    return { x: Math.cos(a) * r * 1.15, y: Math.sin(a) * r * 0.85, rnd: hash(i * 5.3) * TAU, ang: new Spring(hash(i * 5.3) * TAU, hash(i * 5.3) * TAU, 6, 4) };
  });
  const fill = new Spring(0, 0, 6, 4);
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, e } = v;
      const L = len(v);
      fill.to = clamp(L / 120);
      const f = clamp(fill.step(dt));
      const turn = L > 0 ? 1 : 0;
      for (const p of pts) {
        const x = cx + p.x * R, y = cy + p.y * R;
        const to = Math.atan2(cy - y, cx - x);
        let d = (turn ? to : p.rnd + Math.sin(t * 0.3 + p.rnd) * 0.6) - p.ang.x;
        d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
        p.ang.to = p.ang.x + d;
        const a = p.ang.step(dt);
        const ray = R * (0.05 + 0.05 * turn * (0.5 + f));
        glowStroke(c, () => {
          c.moveTo(x, y);
          c.lineTo(x + Math.cos(a) * ray, y + Math.sin(a) * ray);
        }, 0.9, LILAC, 0.35 + 0.4 * turn);
        dot(c, x, y, 1.2 + hash(p.rnd) * 0.8, 0.55 + 0.35 * turn + e * 0.1, [CREAM, MINT, PEACH][Math.floor(hash(p.rnd * 3) * 3)]);
      }
      // пустая звезда в середине наполняется светом
      const r = R * 0.16;
      c.strokeStyle = rgba(CREAM, 0.7);
      c.lineWidth = 1.4;
      c.beginPath();
      for (let i = 0; i <= 10; i++) {
        const rr = i % 2 ? r * 0.45 : r, a = (i / 10) * TAU - Math.PI / 2;
        c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      c.stroke();
      if (f > 0.01) {
        glow(c, cx, cy, r * (2 + 3 * f), GOLD, 0.6 * f);
        spark(c, cx, cy, r * 0.9 * f + 2, f, GOLD, t * 0.1);
      }
    },
  };
}

export default {
  q36: gangway,
  q37: globe,
  q38: door,
  q39: stairs,
  q40: letterBoat,
  q41: flame,
  q42: lastStar,
};
