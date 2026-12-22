// Сценки «Откуда ты», q08-q14: дом детства, воздушные змеи, коробка сокровищ,
// следы в снегу, небо мелом, звёздная пыль над табличкой, круг света над столом.

import { QUESTIONS } from '../questions';
import {
  CREAM, GOLD, INK, LILAC, MINT, PEACH, ROSE, TAU,
  Parts, Spring, clamp, dot, glow, glowE, glowStroke, hash, lerp, rgba, rnd, spark, words,
  type Scene, type V,
} from './kit';

const len = (v: V) => (v.d.t ?? '').trim().length;
const grad = (c: CanvasRenderingContext2D, x: number, y0: number, y1: number, stops: [number, string][]) => {
  const g = c.createLinearGradient(x, y0, x, y1);
  stops.forEach(([o, s]) => g.addColorStop(o, s));
  return g;
};

/** Сугроб: мягкий холм снега снизу сценки. */
function snowHill(v: V, y: number, a = 1): void {
  const { c, cx, R } = v;
  c.fillStyle = grad(c, cx, y - R * 0.1, y + R * 0.5, [[0, rgba('214,220,248', 0.9 * a)], [1, rgba('120,120,190', 0.0)]]);
  c.beginPath();
  c.moveTo(cx - R * 1.3, y + R * 0.6);
  c.quadraticCurveTo(cx - R * 0.6, y - R * 0.12, cx, y);
  c.quadraticCurveTo(cx + R * 0.6, y + R * 0.1, cx + R * 1.3, y - R * 0.04);
  c.lineTo(cx + R * 1.3, y + R * 0.6);
  c.fill();
}

function flakes(v: V, n: number, a: number, seed = 0): void {
  const { c, cx, cy, R, t } = v;
  for (let k = 0; k < n; k++) {
    const sp = 0.06 + hash(k + seed) * 0.08;
    const x = cx - R * 1.1 + ((hash(k * 3.1 + seed) * 2.2 * R + Math.sin(t * 0.7 + k) * R * 0.05) % (R * 2.2));
    const y = cy - R * 1.05 + ((hash(k * 7.7 + seed) + t * sp) % 1) * R * 2.1;
    dot(c, x, y, 0.8 + hash(k + 4) * 1.6, a * (0.4 + 0.5 * hash(k + 8)));
  }
}

// ---------- q08 дверь дома детства ----------

function home(): Scene {
  const open = new Spring(0.06, 0.06, 26, 8);
  const motes = new Parts(70);
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, e } = v;
      open.to = clamp(0.06 + len(v) / 140, 0.06, 0.92) + e * 0.05;
      const o = open.step(dt);
      flakes(v, v.low ? 18 : 34, 0.7);
      // стена дома и крыльцо
      const dw = R * 0.5, dh = R * 0.95;
      const x0 = cx - dw / 2, y0 = cy - dh * 0.55, y1 = y0 + dh;
      c.fillStyle = grad(c, cx, cy - R, cy + R * 0.5, [[0, rgba('70,46,60', 0.0)], [0.2, rgba('70,46,60', 0.85)], [1, rgba('48,32,48', 0.95)]]);
      c.fillRect(cx - R * 0.95, cy - R * 0.85, R * 1.9, R * 1.3);
      c.strokeStyle = rgba('30,20,36', 0.5);
      c.lineWidth = 1;
      for (let y = cy - R * 0.8; y < cy + R * 0.45; y += R * 0.11) {
        c.beginPath();
        c.moveTo(cx - R * 0.95, y);
        c.lineTo(cx + R * 0.95, y);
        c.stroke();
      }
      // тёплый свет изнутри: клин на снегу растёт вместе с щелью
      const gap = dw * o;
      c.fillStyle = rgba('255,214,150', 0.95);
      c.fillRect(x0, y0, gap, dh);
      glow(c, x0 + gap / 2, y0 + dh * 0.5, R * (0.4 + o * 0.9), GOLD, 0.25 + o * 0.45);
      c.fillStyle = grad(c, cx, y1, y1 + R * 0.7, [[0, rgba('255,206,140', 0.55 * o + 0.1)], [1, rgba('255,206,140', 0)]]);
      c.beginPath();
      c.moveTo(x0, y1);
      c.lineTo(x0 + gap, y1);
      c.lineTo(x0 + gap + R * 0.5 * o + R * 0.1, y1 + R * 0.7);
      c.lineTo(x0 - R * 0.2 * o, y1 + R * 0.7);
      c.fill();
      snowHill(v, y1 + R * 0.04, 0.85);
      // полотно двери поворачивается к нам
      const leafW = dw * Math.cos(o * Math.PI * 0.48);
      const lx = x0 + gap;
      c.fillStyle = grad(c, lx, y0, y1, [[0, '#8a5a52'], [1, '#5c3a3e']]);
      c.beginPath();
      c.moveTo(lx, y0);
      c.lineTo(lx + Math.max(leafW, dw - gap), y0 - o * R * 0.04);
      c.lineTo(lx + Math.max(leafW, dw - gap), y1 + o * R * 0.04);
      c.lineTo(lx, y1);
      c.fill();
      const fw = Math.max(leafW, dw - gap);
      c.strokeStyle = rgba('40,24,30', 0.6);
      c.lineWidth = 1.2;
      c.strokeRect(lx + fw * 0.15, y0 + dh * 0.08, fw * 0.7, dh * 0.36);
      c.strokeRect(lx + fw * 0.15, y0 + dh * 0.52, fw * 0.7, dh * 0.4);
      dot(c, lx + fw * 0.85, y0 + dh * 0.52, 2.2, 0.9, GOLD);
      // косяк, козырёк в снегу, фонарь
      c.fillStyle = rgba('36,24,34', 0.95);
      c.fillRect(x0 - 5, y0 - 6, dw + 10, 6);
      c.fillRect(x0 - 5, y0, 5, dh);
      c.fillRect(x0 + dw, y0, 5, dh);
      c.fillStyle = rgba('232,236,255', 0.9);
      c.beginPath();
      c.ellipse(cx, y0 - 8, dw * 0.75, 6, 0, Math.PI, TAU);
      c.fill();
      const lx2 = x0 + dw + R * 0.18, ly = y0 + dh * 0.15;
      c.fillStyle = rgba('255,226,160', 0.95);
      c.fillRect(lx2 - 4, ly - 6, 8, 11);
      glow(c, lx2, ly, R * 0.35, GOLD, 0.45 + 0.05 * Math.sin(t * 3));
      // пылинки в луче, на каждое слово ещё горсть
      if (e > 0.6 && !v.still) for (let k = 0; k < 3; k++) motes.add({ x: x0 + rnd(0, gap + 6), y: y0 + rnd(0, dh), vx: rnd(4, 18), vy: rnd(-8, 4), max: rnd(1.2, 2.4), r: rnd(0.7, 1.6), rgb: GOLD });
      if (!v.still && Math.random() < dt * 6 * o) motes.add({ x: x0 + rnd(0, gap), y: y0 + rnd(0, dh), vx: rnd(2, 10), vy: rnd(-4, 2), max: rnd(1.6, 3), r: rnd(0.6, 1.3), rgb: GOLD });
      motes.step(dt, 0, 0.4);
      for (const p of motes.list) dot(c, p.x, p.y, p.r, Parts.fade(p) * 0.9, p.rgb);
      // запах хлеба: тёплые завитки из щели
      if (o > 0.2) {
        for (let k = 0; k < 2; k++) {
          const ph = (t * 0.35 + k * 0.5) % 1;
          glowStroke(c, () => {
            const bx = x0 + gap * 0.5 + ph * R * 0.4, by = y0 + dh * 0.3 - ph * R * 0.5;
            c.moveTo(bx, by);
            c.bezierCurveTo(bx + 10, by - 12, bx - 8, by - 22, bx + 4, by - 34);
          }, 1.4, PEACH, (1 - ph) * ph * 2 * (o - 0.2));
        }
      }
    },
  };
}

// ---------- q09 воздушные змеи со словами ----------

const KITE_RGB = [PEACH, ROSE, LILAC, MINT, GOLD];

function kites(): Scene {
  const opts = QUESTIONS[8].options!;
  const lift = opts.map(() => new Spring(0, 0, 18, 6));
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt } = v;
      const chosen = Array.isArray(v.d.v) ? v.d.v : [];
      const fs = clamp(R * 0.075, 9, 13);
      c.font = `500 ${fs}px Golos, system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const hand = { x: cx, y: cy + R * 1.15 };
      // обычные позади, выбранные впереди
      const order = opts.map((_, i) => i).sort((a, b) => Number(chosen.includes(opts[a])) - Number(chosen.includes(opts[b])));
      for (const i of order) {
        const on = chosen.includes(opts[i]);
        lift[i].to = on ? 1 : 0;
        const L = lift[i].step(dt);
        const col = i % 5, row = Math.floor(i / 5);
        // три выбранных взлетают выше всех, каждый на своё место
        const slot = Math.max(0, chosen.indexOf(opts[i]));
        const gx = R * (row ? -0.76 + col * 0.38 : -0.84 + col * 0.42), gy = R * (row ? 0.5 : 0.12) + hash(i + 3) * R * 0.06;
        const bx = cx + lerp(gx, R * (slot - 1) * 0.62, L);
        const by = cy + lerp(gy, -R * (0.62 - (slot === 1 ? 0.08 : 0)), L);
        const sway = v.still ? 0 : Math.sin(t * (1 + hash(i) * 0.6) + i) * R * 0.03 * (1 + L);
        const x = bx + sway, y = by + (v.still ? 0 : Math.cos(t * 0.9 + i * 2) * R * 0.015);
        const s = R * (0.075 + 0.03 * L);
        const a = 0.45 + 0.55 * L;
        const rgb = KITE_RGB[i % KITE_RGB.length];
        // нитка к земле
        c.strokeStyle = rgba(CREAM, 0.12 + 0.25 * L);
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(x, y + s * 1.3);
        c.quadraticCurveTo(lerp(x, hand.x, 0.5) + sway * 3, lerp(y, hand.y, 0.6), hand.x + (i - 4.5) * 2, hand.y);
        c.stroke();
        // хвост с бантиками
        c.strokeStyle = rgba(rgb, a * 0.8);
        c.beginPath();
        for (let k = 0; k <= 10; k++) {
          const u = k / 10;
          const tx = x + Math.sin(t * 3 + u * 6 + i) * s * 0.5 * u, ty = y + s * 1.3 + u * s * 2.6;
          if (k) c.lineTo(tx, ty);
          else c.moveTo(tx, ty);
        }
        c.stroke();
        if (L > 0.3) glow(c, x, y, s * 3.5, rgb, 0.35 * L);
        c.fillStyle = rgba(rgb, a);
        c.beginPath();
        c.moveTo(x, y - s * 1.2);
        c.lineTo(x + s * 0.8, y);
        c.lineTo(x, y + s * 1.3);
        c.lineTo(x - s * 0.8, y);
        c.closePath();
        c.fill();
        c.strokeStyle = rgba(INK, 0.35);
        c.beginPath();
        c.moveTo(x, y - s * 1.2);
        c.lineTo(x, y + s * 1.3);
        c.moveTo(x - s * 0.8, y);
        c.lineTo(x + s * 0.8, y);
        c.stroke();
        c.fillStyle = rgba(CREAM, 0.5 + 0.5 * L);
        c.font = `500 ${fs * (0.86 + 0.14 * L)}px Golos, system-ui, sans-serif`;
        c.fillText(opts[i], x, y + s * 1.3 + fs * (0.9 + (col % 2) * 0.95 * (1 - L)));
      }
      glow(c, hand.x, hand.y, R * 0.12, GOLD, 0.5);
    },
  };
}

// ---------- q10 жестяная коробка сокровищ ----------

function tin(): Scene {
  const lid = new Spring(0, 0, 30, 7);
  const treasures = new Parts(40);
  let lastW = 0;
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, e } = v;
      const n = words(v.d).length;
      lid.to = clamp(len(v) / 110, 0, 1) * 0.75 + e * 0.08;
      const o = lid.step(dt);
      if (n > lastW && !v.still) {
        for (let k = 0; k < 2; k++) treasures.add({ x: cx + rnd(-R * 0.3, R * 0.3), y: cy + R * 0.05, vx: rnd(-14, 14), vy: rnd(-60, -36), max: rnd(1.6, 2.4), r: rnd(2, 3.5), rgb: [GOLD, ROSE, MINT, LILAC][k + (n % 3)], kind: Math.floor(rnd(0, 3)), vr: rnd(-3, 3) });
      }
      lastW = n;
      const bw = R * 1.1, bh = R * 0.5, x0 = cx - bw / 2, top = cy + R * 0.02;
      glowE(c, cx, top + bh + 6, bw * 0.7, R * 0.08, INK, 0.5);
      // свечение изнутри
      glow(c, cx, top, R * (0.3 + o * 0.9), GOLD, 0.15 + o * 0.6);
      c.fillStyle = grad(c, cx, top - R * 0.7 * o, top, [[0, rgba(GOLD, 0)], [1, rgba('255,220,150', 0.45 * o)]]);
      c.beginPath();
      c.moveTo(x0 + bw * 0.08, top);
      c.lineTo(x0 - bw * 0.1 * o, top - R * 0.8 * o);
      c.lineTo(x0 + bw * (1 + 0.1 * o), top - R * 0.8 * o);
      c.lineTo(x0 + bw * 0.92, top);
      c.fill();
      // коробка: тусклая жесть с узором
      c.fillStyle = grad(c, cx, top, top + bh, [[0, '#7d8fb8'], [1, '#4b5682']]);
      c.beginPath();
      c.roundRect(x0, top, bw, bh, 6);
      c.fill();
      c.strokeStyle = rgba(CREAM, 0.25);
      c.lineWidth = 1;
      c.strokeRect(x0 + 6, top + 6, bw - 12, bh - 12);
      for (let k = 0; k < 5; k++) {
        const fx = x0 + bw * (0.18 + k * 0.16), fy = top + bh * 0.55;
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * TAU + k;
          dot(c, fx + Math.cos(a) * 4, fy + Math.sin(a) * 4, 2.2, 0.5, k % 2 ? ROSE : PEACH);
        }
        dot(c, fx, fy, 1.6, 0.8, GOLD);
      }
      // крышка откидывается назад
      const ang = -o * 1.9;
      c.save();
      c.translate(x0, top);
      c.rotate(ang * 0.55);
      const lh = R * 0.12;
      c.fillStyle = grad(c, 0, -lh, 0, [[0, '#9fb0d8'], [1, '#6a78a8']]);
      c.beginPath();
      c.roundRect(-3, -lh, bw + 6, lh, 5);
      c.fill();
      c.strokeStyle = rgba(CREAM, 0.3);
      c.beginPath();
      c.moveTo(4, -lh * 0.5);
      c.lineTo(bw, -lh * 0.5);
      c.stroke();
      c.restore();
      // сокровища взлетают и мерцают
      treasures.step(dt, 46, 0.5);
      for (const p of treasures.list) {
        const a = Parts.fade(p);
        if (p.kind === 0) spark(c, p.x, p.y, p.r * 2.2, a, p.rgb, p.rot);
        else if (p.kind === 1) {
          c.strokeStyle = rgba(p.rgb, a);
          c.lineWidth = 1.4;
          c.beginPath();
          c.arc(p.x, p.y, p.r, 0, TAU);
          c.stroke();
          dot(c, p.x - 1, p.y - 1, 0.7, a);
        } else {
          dot(c, p.x, p.y, p.r, a, p.rgb);
          glow(c, p.x, p.y, p.r * 4, p.rgb, a * 0.4);
        }
      }
      for (let k = 0; k < 5; k++) {
        const ph = (t * 0.4 + k / 5) % 1;
        dot(c, cx + Math.sin(k * 7 + t) * bw * 0.3, top - ph * R * 0.6 * o, 1.2, (1 - ph) * o, GOLD);
      }
    },
  };
}

// ---------- q11 следы на снегу, кто-то за сугробом ----------

function steps(): Scene {
  const shown = new Spring(0, 0, 20, 7);
  const peek = new Spring(0, 0, 40, 9);
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, e } = v;
      // ночной снег целиком
      glowE(c, cx, cy + R * 0.35, R * 1.3, R * 0.85, '190,196,245', 0.75);
      flakes(v, v.low ? 16 : 30, 0.55, 5);
      const total = 12;
      shown.to = clamp(words(v.d).length * 1.4 + (len(v) ? 2 : 0.6), 0, total);
      const nShown = shown.step(dt);
      // дорожка от нас вглубь, к сугробу
      const path = (u: number) => ({
        x: cx + Math.sin(u * 3.2 + 0.4) * R * 0.45 * (1 - u * 0.5) + R * 0.1,
        y: cy + R * 0.95 - u * R * 1.25,
        s: 1 - u * 0.6,
      });
      for (let k = 0; k < total; k++) {
        const a = clamp(nShown - k);
        if (a <= 0) break;
        const u = k / total;
        const p = path(u), q = path(u + 0.01);
        const dir = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2;
        const side = k % 2 ? 1 : -1;
        const fx = p.x + Math.cos(dir + Math.PI / 2) * side * 7 * p.s, fy = p.y + Math.sin(dir + Math.PI / 2) * side * 7 * p.s;
        c.save();
        c.translate(fx, fy);
        c.rotate(dir);
        c.fillStyle = rgba('70,74,160', 0.8 * a);
        c.beginPath();
        c.ellipse(0, 0, 3.8 * p.s, 7 * p.s, 0, 0, TAU);
        c.fill();
        c.beginPath();
        c.ellipse(0, -9.5 * p.s, 3 * p.s, 3.6 * p.s, 0, 0, TAU);
        c.fill();
        c.restore();
        if (k === Math.floor(nShown) - 1) glow(c, fx, fy, 14 * p.s, CREAM, 0.25 * (0.6 + e));
      }
      // сугроб и тот, кто за ним прячется
      const end = path(1);
      const dx = end.x + R * 0.04, dy = end.y + R * 0.02;
      const full = nShown > total - 1.5;
      peek.to = full ? (v.still ? 0.8 : 0.5 + 0.5 * Math.max(0, Math.sin(t * 1.1))) : 0;
      const pk = peek.step(dt);
      // голова в шапке с помпоном
      const hy = dy - R * 0.02 - pk * R * 0.2;
      c.fillStyle = rgba('255,220,200', 0.95);
      c.beginPath();
      c.arc(dx + R * 0.1, hy, R * 0.075, 0, TAU);
      c.fill();
      c.fillStyle = rgba(ROSE, 0.95);
      c.beginPath();
      c.arc(dx + R * 0.1, hy - R * 0.02, R * 0.08, Math.PI, TAU);
      c.fill();
      dot(c, dx + R * 0.1, hy - R * 0.11, R * 0.03, 1, CREAM);
      dot(c, dx + R * 0.075, hy + R * 0.01, 1.4, pk, INK);
      dot(c, dx + R * 0.125, hy + R * 0.01, 1.4, pk, INK);
      c.fillStyle = grad(c, dx, dy - R * 0.12, dy + R * 0.1, [[0, 'rgb(236,238,255)'], [1, 'rgb(170,176,230)']]);
      c.beginPath();
      c.ellipse(dx, dy, R * 0.34, R * 0.13, 0, Math.PI, TAU);
      c.ellipse(dx + R * 0.16, dy - R * 0.02, R * 0.2, R * 0.12, 0, Math.PI, TAU);
      c.fill();
      if (full) for (let k = 0; k < 5; k++) spark(c, dx - R * 0.2 + k * R * 0.1, dy - R * 0.14 - hash(k) * R * 0.06, 3, 0.4 + 0.4 * Math.sin(t * 3 + k), CREAM);
    },
  };
}

// ---------- q12 небо, нарисованное мелом ----------

/** Меловая линия: двойной неровный штрих. */
function chalk(c: CanvasRenderingContext2D, pts: [number, number][], a: number, w = 2, rgb = CREAM, seed = 0): void {
  for (let pass = 0; pass < 2; pass++) {
    c.strokeStyle = rgba(rgb, a * (pass ? 0.35 : 0.8));
    c.lineWidth = pass ? w * 2.2 : w;
    c.lineCap = 'round';
    c.beginPath();
    pts.forEach(([x, y], i) => {
      const j = pass ? 0 : (hash(i * 3.3 + seed) - 0.5) * 1.2;
      if (i) c.lineTo(x + j, y + j);
      else c.moveTo(x + j, y + j);
    });
    c.stroke();
  }
}

/** Часть линии: меловая кисть доходит только до доли u. */
function part(pts: [number, number][], u: number): [number, number][] {
  const n = Math.max(1, Math.floor(pts.length * clamp(u)));
  return pts.slice(0, n);
}

function circlePts(x: number, y: number, r: number, n = 28, a0 = 0, a1 = TAU): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  return out;
}

function chalkSky(): Scene {
  const drawn = new Spring(0.25, 0.25, 14, 6);
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, e } = v;
      drawn.to = clamp(0.3 + len(v) / 120, 0, 1.2) + e * 0.05;
      const u = drawn.step(dt);
      // асфальт-доска, мягкий круг
      c.fillStyle = grad(c, cx, cy - R, cy + R, [[0, rgba('46,52,92', 0.0)], [0.2, rgba('46,52,92', 0.75)], [0.8, rgba('38,42,80', 0.8)], [1, rgba('38,42,80', 0)]]);
      c.beginPath();
      c.ellipse(cx, cy, R * 1.15, R, 0, 0, TAU);
      c.fill();
      // солнце с лицом, лучи крутятся
      const sx = cx - R * 0.45, sy = cy - R * 0.4, sr = R * 0.2;
      const su = clamp(u * 2.2);
      chalk(c, part(circlePts(sx, sy, sr), su), 0.95, 2.2, GOLD, 1);
      const spin = v.still ? 0 : t * 0.4;
      for (let k = 0; k < 10; k++) {
        if (k / 10 > su * 1.2 - 0.2) break;
        const a = (k / 10) * TAU + spin, w = Math.sin(t * 2 + k) * 2;
        chalk(c, [[sx + Math.cos(a) * sr * 1.3, sy + Math.sin(a) * sr * 1.3], [sx + Math.cos(a) * (sr * 1.75 + w), sy + Math.sin(a) * (sr * 1.75 + w)]], 0.85, 2, GOLD, k);
      }
      if (su > 0.8) {
        const blink = v.still || (t % 3.2) > 0.14 ? 1 : 0.15;
        chalk(c, [[sx - sr * 0.4, sy - sr * 0.15], [sx - sr * 0.4, sy - sr * 0.15 + 3 * blink]], 0.9, 2.4, GOLD);
        chalk(c, [[sx + sr * 0.4, sy - sr * 0.15], [sx + sr * 0.4, sy - sr * 0.15 + 3 * blink]], 0.9, 2.4, GOLD);
        chalk(c, circlePts(sx, sy + sr * 0.05, sr * 0.5, 12, 0.3, Math.PI - 0.3), 0.9, 2, GOLD, 4);
      }
      // облако, в нём плывёт кит
      const wu = clamp(u * 1.6 - 0.35);
      const drift = v.still ? 0 : Math.sin(t * 0.5) * R * 0.06;
      const kx = cx + R * 0.3 + drift, ky = cy + R * 0.05;
      const cloud: [number, number][] = [];
      for (let k = 0; k <= 40; k++) {
        const a = (k / 40) * TAU;
        const bump = 1 + 0.18 * Math.abs(Math.sin(a * 3.5));
        cloud.push([kx + Math.cos(a) * R * 0.55 * bump, ky + Math.sin(a) * R * 0.3 * bump]);
      }
      chalk(c, part(cloud, wu), 0.55, 1.8, LILAC, 7);
      if (wu > 0.4) {
        const ku = clamp((wu - 0.4) / 0.6);
        const bob = v.still ? 0 : Math.sin(t * 1.3) * 3;
        const body: [number, number][] = [];
        for (let k = 0; k <= 30; k++) {
          const a = (k / 30) * TAU;
          body.push([kx - R * 0.05 + Math.cos(a) * R * 0.26, ky + bob + Math.sin(a) * R * 0.12 * (a < Math.PI ? 1 : 0.8)]);
        }
        chalk(c, part(body, ku * 1.2), 0.95, 2.2, MINT, 9);
        if (ku > 0.7) {
          const tail = kx + R * 0.2, tb = ky + bob;
          const flap = v.still ? 0 : Math.sin(t * 2.2) * 6;
          chalk(c, [[tail, tb], [tail + R * 0.12, tb - R * 0.08 + flap], [tail + R * 0.08, tb], [tail + R * 0.12, tb + R * 0.06 + flap]], 0.9, 2, MINT, 11);
          dot(c, kx - R * 0.2, ky + bob - R * 0.02, 2, 0.95);
          // фонтанчик
          const fh = v.still ? 1 : 0.6 + 0.4 * Math.sin(t * 1.7);
          for (const s of [-1, 0, 1]) chalk(c, [[kx - R * 0.08, ky + bob - R * 0.12], [kx - R * 0.08 + s * R * 0.06, ky + bob - R * 0.12 - R * 0.14 * fh]], 0.7, 1.6, MINT, s + 20);
        }
      }
      // звёздочки-каракули по краю
      for (let k = 0; k < 5; k++) {
        if (k / 5 > u - 0.4) break;
        const x = cx + R * (-0.8 + k * 0.38), y = cy + R * (0.55 + 0.12 * Math.sin(k * 2));
        spark(c, x, y, 6 + Math.sin(t * 2 + k) * 1.5, 0.75, [ROSE, CREAM, GOLD][k % 3], k);
      }
    },
  };
}

// ---------- q13 звёздная пыль над пустой табличкой ----------

function dust(): Scene {
  const N = 150;
  const seeds = Array.from({ length: N }, (_, i) => ({ a: hash(i) * TAU, r: hash(i + 50), sp: 0.4 + hash(i + 90), gx: hash(i * 1.7), gy: hash(i * 2.9) }));
  const pull = new Spring(0, 0, 10, 5);
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, e } = v;
      // табличка остаётся пустой: имя мы не пишем никогда
      const pw = R * 1.3, ph = R * 0.42, px = cx - pw / 2, py = cy + R * 0.18;
      c.fillStyle = grad(c, cx, py, py + ph, [[0, rgba('255,240,220', 0.16)], [1, rgba('255,240,220', 0.06)]]);
      c.strokeStyle = rgba(GOLD, 0.55);
      c.lineWidth = 1.5;
      c.beginPath();
      c.roundRect(px, py, pw, ph, 10);
      c.fill();
      c.stroke();
      c.strokeStyle = rgba(GOLD, 0.2);
      c.beginPath();
      c.roundRect(px + 6, py + 6, pw - 12, ph - 12, 7);
      c.stroke();
      dot(c, px + 12, py + ph / 2, 2, 0.6, GOLD);
      dot(c, px + pw - 12, py + ph / 2, 2, 0.6, GOLD);
      // пыль кружит и тянется к местам, где могли бы быть буквы
      pull.to = clamp(len(v) / 60, 0, 1) * 0.75 + e * 0.15;
      const k = pull.step(dt);
      const n = v.low ? 80 : N;
      for (let i = 0; i < n; i++) {
        const s = seeds[i];
        const ang = s.a + t * s.sp * (0.5 + k);
        const orbit = R * (0.25 + 0.55 * s.r);
        const ox = cx + Math.cos(ang) * orbit * 1.1, oy = cy - R * 0.2 + Math.sin(ang) * orbit * 0.45;
        // «почти буквы»: штрихи по сетке, которые не складываются в слово
        const col = Math.floor(s.gx * 7);
        const gx = px + pw * (0.14 + col * 0.12) + Math.sin(s.gy * 12 + t) * 6;
        const gy = py + ph * (0.25 + s.gy * 0.5) + Math.cos(s.gx * 9 + t * 1.3) * 5;
        const m = k * (0.55 + 0.25 * Math.sin(t * 0.7 + i));
        const x = lerp(ox, gx, m), y = lerp(oy, gy, m);
        const tw = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7);
        dot(c, x, y, 0.7 + s.r * 1.1, 0.35 + 0.5 * tw, i % 4 ? CREAM : GOLD);
      }
      glow(c, cx, py + ph / 2, R * 0.6, GOLD, 0.12 + 0.25 * k);
    },
  };
}

// ---------- q14 круг света от лампы, вокруг слушатели ----------

function lamp(): Scene {
  const lit = new Spring(0, 0, 16, 6);
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, e } = v;
      const n = 6;
      lit.to = clamp(words(v.d).length / 3, 0, n) + (len(v) ? 0.4 : 0);
      const L = lit.step(dt);
      const ly = cy - R * 0.62, ty = cy + R * 0.3;
      const sway = v.still ? 0 : Math.sin(t * 0.8) * 0.03;
      const lx = cx + Math.sin(sway) * R * 0.3;
      // шнур и абажур
      c.strokeStyle = rgba(CREAM, 0.3);
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(cx, cy - R * 1.1);
      c.lineTo(lx, ly - R * 0.08);
      c.stroke();
      const flick = v.still ? 1 : 0.94 + 0.06 * Math.sin(t * 9) * Math.sin(t * 3.1);
      // конус света
      c.fillStyle = grad(c, cx, ly, ty, [[0, rgba('255,214,150', 0.35 * flick)], [1, rgba('255,214,150', 0.05)]]);
      c.beginPath();
      c.moveTo(lx - R * 0.14, ly);
      c.lineTo(lx + R * 0.14, ly);
      c.lineTo(cx + R * 0.7, ty);
      c.lineTo(cx - R * 0.7, ty);
      c.fill();
      glowE(c, cx, ty, R * 0.95, R * 0.28, GOLD, 0.55 * flick + e * 0.15);
      c.fillStyle = rgba('255,190,120', 0.95);
      c.beginPath();
      c.moveTo(lx - R * 0.07, ly - R * 0.08);
      c.lineTo(lx + R * 0.07, ly - R * 0.08);
      c.lineTo(lx + R * 0.16, ly);
      c.lineTo(lx - R * 0.16, ly);
      c.fill();
      glow(c, lx, ly + 3, R * 0.2, GOLD, 0.8 * flick);
      // слушатели: силуэты по кругу проступают из темноты один за другим
      const seats = [-0.75, -0.48, -0.18, 0.18, 0.48, 0.75];
      seats.forEach((sx, i) => {
        const a = clamp(L - i);
        const far = i % 2 === 0;
        const hx = cx + sx * R * 0.95, hy = ty - R * (far ? 0.2 : 0.06) + Math.abs(sx) * R * 0.08;
        const s = R * (far ? 0.1 : 0.12);
        const nod = v.still ? 0 : Math.sin(t * 1.2 + i * 1.7) * 1.5 * a;
        const rgb = a > 0 ? '255,206,150' : '120,120,180';
        const al = 0.18 + 0.7 * a;
        c.fillStyle = rgba(a > 0.05 ? '70,50,70' : '30,30,64', 0.85);
        c.beginPath();
        c.ellipse(hx, hy + s * 1.5, s * 1.3, s * 1.1, 0, Math.PI, TAU);
        c.fill();
        c.beginPath();
        c.arc(hx, hy + nod, s * 0.7, 0, TAU);
        c.fill();
        // свет касается щеки и плеча со стороны лампы
        c.strokeStyle = rgba(rgb, al);
        c.lineWidth = 1.6;
        const side = sx < 0 ? 0 : Math.PI;
        c.beginPath();
        c.arc(hx, hy + nod, s * 0.7, side - 1.1 + Math.PI * (sx < 0 ? 0 : 0), side + 1.1);
        c.stroke();
        if (a > 0.5) glow(c, hx, hy, s * 2.2, GOLD, 0.15 * a);
      });
      // стол с чашками
      c.fillStyle = rgba('60,40,50', 0.9);
      c.beginPath();
      c.ellipse(cx, ty, R * 0.62, R * 0.14, 0, 0, TAU);
      c.fill();
      c.strokeStyle = rgba(GOLD, 0.35);
      c.stroke();
      for (const k of [-0.3, 0.05, 0.32]) {
        dot(c, cx + k * R, ty - 2, 4, 0.9, CREAM);
        const ph = (t * 0.5 + k) % 1;
        dot(c, cx + k * R + Math.sin(ph * 6) * 3, ty - 8 - ph * 18, 1.6, (1 - ph) * 0.5, CREAM);
      }
    },
  };
}

export default {
  q08: home,
  q09: kites,
  q10: tin,
  q11: steps,
  q12: chalkSky,
  q13: dust,
  q14: lamp,
};
