// Сценки «Моменты», q29-q35: солнечные часы, фото под водой, четыре пузыря памяти,
// рыбка и добрый кит, развилка из камешков, сад из упавшей звезды, две лампочки.

import { QUESTIONS } from '../questions';
import {
  CREAM, GOLD, LILAC, MINT, PEACH, ROSE, TAU,
  Parts, Spring, clamp, dot, glow, glowE, glowStroke, hash, lerp, mixRgb, picked, rgba, rnd, spark,
  type Scene, type V,
} from './kit';

const len = (v: V) => (v.d.t ?? '').trim().length;

function bubblesUp(v: V, n: number, seed: number, a = 0.5): void {
  const { c, cx, cy, R, t } = v;
  for (let k = 0; k < n; k++) {
    const sp = 0.05 + hash(k + seed) * 0.07;
    const x = cx + (hash(k * 3.3 + seed) - 0.5) * R * 2.2 + Math.sin(t * 1.4 + k) * 4;
    const y = cy + R - ((hash(k * 7.1 + seed) + t * sp) % 1) * R * 2.1;
    const r = 1.5 + hash(k + 9) * 2.5;
    c.strokeStyle = rgba(MINT, a * 0.7);
    c.lineWidth = 1;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.stroke();
  }
}

// ---------- q29 солнечные часы ----------

function sundial(): Scene {
  const day = new Spring(0, 0, 6, 4);
  return {
    draw(v) {
      const { c, cx, cy, R, dt } = v;
      day.to = clamp(len(v) / 220) * 0.98;
      const d = clamp(day.step(dt));
      // небо сценки: рассвет, полдень, вечер
      const sky = d < 0.5 ? mixRgb('255,170,170', '255,226,160', d * 2) : mixRgb('255,226,160', '170,130,230', (d - 0.5) * 2);
      glowE(c, cx, cy - R * 0.2, R * 1.3, R * 0.9, sky, 0.35);
      // солнце идёт по дуге слева направо
      const a = Math.PI * (1 - d);
      const sx = cx + Math.cos(a) * R * 1.0, sy = cy + R * 0.15 - Math.sin(a) * R * 0.85;
      glow(c, sx, sy, R * 0.5, d < 0.8 ? GOLD : PEACH, 0.6);
      dot(c, sx, sy, R * 0.07, 1, GOLD);
      // циферблат в перспективе
      const dx = cx, dy = cy + R * 0.48, rx = R * 0.75, ry = R * 0.26;
      c.fillStyle = rgba('60,50,90', 0.9);
      c.beginPath();
      c.ellipse(dx, dy + 8, rx, ry, 0, 0, TAU);
      c.fill();
      const g = c.createLinearGradient(0, dy - ry, 0, dy + ry);
      g.addColorStop(0, '#e9dcc8');
      g.addColorStop(1, '#bba98e');
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(dx, dy, rx, ry, 0, 0, TAU);
      c.fill();
      c.strokeStyle = rgba('120,100,80', 0.6);
      c.lineWidth = 1;
      for (let i = 0; i <= 12; i++) {
        const h = Math.PI + (i / 12) * Math.PI;
        c.beginPath();
        c.moveTo(dx + Math.cos(h) * rx * 0.78, dy + Math.sin(h) * ry * 0.78);
        c.lineTo(dx + Math.cos(h) * rx * 0.92, dy + Math.sin(h) * ry * 0.92);
        c.stroke();
      }
      // тень гномона ложится от солнца
      const sh = Math.PI * 2 - a;
      c.fillStyle = rgba('70,50,70', 0.55);
      c.beginPath();
      c.moveTo(dx - 3, dy);
      c.lineTo(dx + Math.cos(sh + Math.PI) * rx * 0.85, dy - Math.sin(sh + Math.PI) * ry * 0.85 * -1);
      c.lineTo(dx + 3, dy);
      c.fill();
      // гномон
      c.fillStyle = '#8a6a5a';
      c.beginPath();
      c.moveTo(dx - 2, dy);
      c.lineTo(dx + 2, dy);
      c.lineTo(dx + 2, dy - R * 0.32);
      c.closePath();
      c.fill();
      glow(c, dx, dy, R * 0.6, sky, 0.18);
    },
  };
}

// ---------- q30 фото под водой ----------

function photo(): Scene {
  const blobs = Array.from({ length: 14 }, (_, i) => ({ x: hash(i * 3.1) - 0.5, y: hash(i * 5.7) - 0.5, r: 0.18 + hash(i * 1.9) * 0.22, rgb: [PEACH, LILAC, MINT, GOLD, ROSE][i % 5], a: new Spring(0, 0, 8, 5) }));
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt } = v;
      bubblesUp(v, v.low ? 8 : 16, 30);
      const L = len(v);
      const sway = v.still ? 0 : Math.sin(t * 0.8) * 0.06;
      const fw = R * 0.95, fh = R * 1.1;
      c.save();
      c.translate(cx, cy + (v.still ? 0 : Math.sin(t * 1.1) * 4));
      c.rotate(sway);
      c.fillStyle = rgba('240,236,228', 0.92);
      c.fillRect(-fw / 2, -fh / 2, fw, fh);
      const iw = fw * 0.84, ih = fh * 0.7, iy = -fh / 2 + fw * 0.08;
      c.fillStyle = '#1d2346';
      c.fillRect(-iw / 2, iy, iw, ih);
      // снимок проявляется пятнами света, но не становится чётким
      c.save();
      c.beginPath();
      c.rect(-iw / 2, iy, iw, ih);
      c.clip();
      blobs.forEach((b, i) => {
        b.a.to = clamp(L / 12 - i);
        const a = clamp(b.a.step(dt));
        const x = b.x * iw * 0.9 + Math.sin(t * 0.5 + i) * 3, y = iy + ih / 2 + b.y * ih * 0.9;
        glow(c, x, y, b.r * iw * (0.8 + 0.2 * a), b.rgb, 0.55 * a);
      });
      // рябь воды по стеклу
      c.strokeStyle = rgba(MINT, 0.12);
      c.lineWidth = 2;
      for (let k = 0; k < 5; k++) {
        c.beginPath();
        for (let x = -iw / 2; x <= iw / 2; x += 6) c.lineTo(x, iy + ih * (0.15 + k * 0.18) + Math.sin(x * 0.06 + t * 1.6 + k) * 3);
        c.stroke();
      }
      c.restore();
      c.restore();
      // свет сверху сквозь воду
      glowE(c, cx - R * 0.3, cy - R * 0.9, R * 0.25, R * 0.9, MINT, 0.12);
      glowE(c, cx + R * 0.4, cy - R * 0.9, R * 0.2, R * 0.9, MINT, 0.1);
    },
  };
}

// ---------- q31 четыре пузыря ----------

function memory(): Scene {
  const opts = QUESTIONS[30].options!;
  const size = opts.map(() => new Spring(1, 1, 30, 7));
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, w } = v;
      const p = picked(v.d, opts);
      const span = Math.min(R * 2.3, w - 30);
      opts.forEach((_, i) => {
        size[i].to = p < 0 ? 1 : p === i ? 1.35 : 0.72;
        const s = size[i].step(dt);
        const r = (span / 8.6) * s;
        const x = cx - span / 2 + (span * (i + 0.5)) / 4, y = cy + Math.sin(t * 1.2 + i * 1.7) * R * 0.05 + (i % 2 ? R * 0.12 : -R * 0.08);
        const on = p < 0 ? 0.7 : p === i ? 1 : 0.4;
        c.save();
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.clip();
        c.fillStyle = rgba('30,40,90', 0.5);
        c.fillRect(x - r, y - r, r * 2, r * 2);
        if (i === 0) {
          // запах: завиток дыма
          glowStroke(c, () => {
            for (let k = 0; k <= 30; k++) {
              const u = k / 30;
              c.lineTo(x + Math.sin(u * 9 + t * 1.5) * r * 0.3 * u, y + r * 0.7 - u * r * 1.4);
            }
          }, 1.4, PEACH, on);
        } else if (i === 1) {
          // голос и музыка: волна звучит
          glowStroke(c, () => {
            for (let k = 0; k <= 40; k++) {
              const u = k / 40 - 0.5;
              c.lineTo(x + u * r * 1.7, y + Math.sin(u * 14 - t * 5) * r * 0.32 * Math.cos(u * Math.PI));
            }
          }, 1.3, MINT, on);
        } else if (i === 2) {
          // лица из точек мерцают
          const pts: [number, number][] = [[-0.3, -0.2], [0.3, -0.2], [0, 0.08], [-0.28, 0.32], [-0.1, 0.42], [0.1, 0.42], [0.28, 0.32]];
          for (let k = 0; k < 24; k++) {
            const a = (k / 24) * TAU;
            pts.push([Math.cos(a) * 0.62, Math.sin(a) * 0.72]);
          }
          pts.forEach(([px, py], k) => dot(c, x + px * r * 0.8, y + py * r * 0.8, 1.1, on * (0.4 + 0.6 * Math.sin(t * 2.5 + k * 1.3) ** 2), LILAC));
        } else {
          // слова, сказанные вовремя, светятся строчками
          for (let k = 0; k < 3; k++) {
            const lw = r * (1.1 - k * 0.25), yy = y - r * 0.3 + k * r * 0.3;
            const sh = clamp((Math.sin(t * 1.3 - k * 0.8) + 1) / 2);
            glowStroke(c, () => {
              c.moveTo(x - lw / 2, yy);
              c.lineTo(x - lw / 2 + lw * (0.3 + 0.7 * sh), yy);
            }, 1.6, GOLD, on);
          }
        }
        c.restore();
        // оболочка пузыря и блик
        c.strokeStyle = rgba(CREAM, 0.35 + 0.4 * on);
        c.lineWidth = 1.2;
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.stroke();
        c.fillStyle = rgba(CREAM, 0.5 * on);
        c.beginPath();
        c.ellipse(x - r * 0.4, y - r * 0.45, r * 0.18, r * 0.09, -0.6, 0, TAU);
        c.fill();
        glow(c, x, y, r * 1.6, [PEACH, MINT, LILAC, GOLD][i], 0.12 + 0.2 * (p === i ? 1 : 0));
      });
    },
  };
}

// ---------- q32 рыбка и большая тень ----------

function whale(): Scene {
  const go = new Spring(0, 0, 7, 5);
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt } = v;
      go.to = clamp(len(v) / 150);
      const k = clamp(go.step(dt));
      bubblesUp(v, v.low ? 6 : 12, 32, 0.4);
      // тень: сначала тёмная громада, потом добрый кит
      const wx = cx + R * 0.38, wy = cy + R * 0.05, wr = R * 0.75;
      const body = () => {
        c.beginPath();
        c.moveTo(wx - wr, wy);
        c.bezierCurveTo(wx - wr, wy - wr * 0.62, wx + wr * 0.4, wy - wr * 0.62, wx + wr * 0.8, wy - wr * 0.15);
        c.quadraticCurveTo(wx + wr * 1.1, wy - wr * 0.5, wx + wr * 1.25, wy - wr * 0.45);
        c.quadraticCurveTo(wx + wr * 1.05, wy - wr * 0.05, wx + wr * 1.25, wy + wr * 0.3);
        c.quadraticCurveTo(wx + wr * 1.05, wy + wr * 0.25, wx + wr * 0.8, wy + wr * 0.1);
        c.bezierCurveTo(wx + wr * 0.4, wy + wr * 0.48, wx - wr, wy + wr * 0.45, wx - wr, wy);
        c.closePath();
      };
      c.fillStyle = rgba(mixRgb('16,18,50', '90,110,190', k), 0.85);
      body();
      c.fill();
      if (k > 0.3) {
        const a = clamp((k - 0.3) / 0.5);
        // светлое брюхо, глаз, улыбка, пятнышки
        c.save();
        body();
        c.clip();
        c.fillStyle = rgba('190,210,240', 0.5 * a);
        c.beginPath();
        c.ellipse(wx - wr * 0.2, wy + wr * 0.38, wr * 0.8, wr * 0.22, 0, 0, TAU);
        c.fill();
        c.restore();
        c.strokeStyle = rgba('40,40,80', 0.8 * a);
        c.lineWidth = 2;
        c.lineCap = 'round';
        c.beginPath();
        c.arc(wx - wr * 0.62, wy + wr * 0.02, wr * 0.07, 0.2, Math.PI - 0.2);
        c.stroke();
        c.beginPath();
        c.arc(wx - wr * 0.72, wy + wr * 0.12, wr * 0.22, 0.4, 1.3);
        c.stroke();
        glow(c, wx - wr * 0.5, wy + wr * 0.2, wr * 0.12, ROSE, 0.4 * a);
        for (let i = 0; i < 7; i++) dot(c, wx - wr * 0.2 + i * wr * 0.15, wy - wr * 0.3 + Math.sin(i) * wr * 0.08, 1.3, a * (0.5 + 0.5 * Math.sin(t * 2 + i)), MINT);
      }
      // рыбка плывёт вперёд
      const fx = lerp(cx - R * 1.0, wx - wr * 1.25, k) + (v.still ? 0 : Math.sin(t * 2) * 3), fy = cy + (v.still ? 0 : Math.sin(t * 1.6) * 5) - R * 0.05;
      const fs = R * 0.09;
      glow(c, fx, fy, fs * 4, GOLD, 0.45);
      c.fillStyle = rgba('255,200,120', 1);
      c.beginPath();
      c.ellipse(fx, fy, fs, fs * 0.55, 0, 0, TAU);
      c.fill();
      const tw = v.still ? 0 : Math.sin(t * 9) * fs * 0.25;
      c.beginPath();
      c.moveTo(fx - fs * 0.8, fy);
      c.lineTo(fx - fs * 1.6, fy - fs * 0.6 + tw);
      c.lineTo(fx - fs * 1.6, fy + fs * 0.6 + tw);
      c.fill();
      c.fillStyle = '#2a2050';
      c.beginPath();
      c.arc(fx + fs * 0.5, fy - fs * 0.1, 1.6, 0, TAU);
      c.fill();
    },
  };
}

// ---------- q33 дорожка из камешков и развилка ----------

function fork(): Scene {
  const turn = new Spring(0, 0, 10, 5);
  const flow = new Parts(80);
  let acc = 0;
  return {
    draw(v) {
      const { c, cx, cy, R, dt } = v;
      const L = len(v);
      turn.to = L > 30 ? 1 : 0;
      const k = clamp(turn.step(dt));
      // дорожка: снизу к развилке, дальше влево и вправо
      const base = (u: number): [number, number] => [cx + Math.sin(u * 2.4) * R * 0.15, cy + R * 0.85 - u * R * 0.9];
      const fy = cy - R * 0.05;
      const branch = (side: number, u: number): [number, number] => [cx + Math.sin(2.4) * R * 0.15 + side * u * R * 0.95, fy - u * R * 0.65 + side * Math.sin(u * 3) * R * 0.05];
      const stones = (fn: (u: number) => [number, number], n: number, sc: number, seed: number) => {
        for (let i = 0; i <= n; i++) {
          const [x, y] = fn(i / n);
          const r = R * 0.05 * sc * (1 - (i / n) * 0.45);
          for (const sd of [-1, 1]) {
            c.fillStyle = rgba(mixRgb('120,110,160', '200,190,220', hash(i + seed + sd)), 0.85);
            c.beginPath();
            c.ellipse(x + sd * R * 0.11 * (1 - (i / n) * 0.4), y, r, r * 0.6, 0, 0, TAU);
            c.fill();
          }
        }
      };
      stones(base, 9, 1, 1);
      stones((u) => branch(-1, u), 7, 0.65, 20);
      stones((u) => branch(1, u), 7, 0.65, 40);
      // один камешек на развилке: сдвигается и поворачивает поток
      const px = cx + Math.sin(2.4) * R * 0.15 + lerp(R * 0.08, -R * 0.08, k), py = fy + R * 0.02;
      glow(c, px, py, R * 0.18, GOLD, 0.25 + 0.4 * k);
      c.fillStyle = '#f2d79a';
      c.beginPath();
      c.ellipse(px, py, R * 0.06, R * 0.04, 0.3, 0, TAU);
      c.fill();
      // поток света течёт по дорожке
      if (!v.still) {
        acc += dt * 12;
        while (acc > 1) {
          acc--;
          flow.add({ x: 0, y: 0, max: 3, r: rnd(1.2, 2.2), rot: Math.random() < k ? 1 : -1, rgb: Math.random() < 0.5 ? MINT : CREAM });
        }
      }
      flow.step(dt);
      for (const p of flow.list) {
        const u = p.life / p.max;
        const [x, y] = u < 0.5 ? base(u * 2) : branch(p.rot, (u - 0.5) * 2);
        dot(c, x + Math.sin(p.life * 7 + p.r * 9) * 2, y, p.r, Parts.fade(p) * 0.9, p.rgb);
      }
    },
  };
}

// ---------- q34 упавшая звезда и сад ----------

function garden(): Scene {
  const grow = new Spring(0, 0, 6, 4);
  const stems = Array.from({ length: 11 }, (_, i) => ({
    x: (hash(i * 4.1) - 0.5) * 1.9, h: 0.35 + hash(i * 2.7) * 0.55, bend: (hash(i * 6.3) - 0.5) * 0.5,
    rgb: [MINT, PEACH, LILAC, GOLD, ROSE][i % 5], at: Math.abs(hash(i * 4.1) - 0.5) * 1.2 + hash(i) * 0.2,
  }));
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt } = v;
      grow.to = clamp(len(v) / 180) * 1.25;
      const g = grow.step(dt);
      const gy = cy + R * 0.55;
      c.fillStyle = rgba('30,40,80', 0.6);
      c.beginPath();
      c.ellipse(cx, gy + R * 0.1, R * 1.2, R * 0.18, 0, 0, TAU);
      c.fill();
      // звезда лежит на дне
      spark(c, cx, gy, R * (0.1 + 0.04 * g), 0.6 + 0.4 * Math.min(1, g), GOLD, 0.2);
      glow(c, cx, gy, R * (0.3 + 0.5 * g), GOLD, 0.25);
      // сад растёт от неё во все стороны
      for (const s of stems) {
        const k = clamp((g - s.at) * 2.2);
        if (k <= 0) continue;
        const x0 = cx + s.x * R * 0.6, h = s.h * R * k;
        const sw = v.still ? 0 : Math.sin(t * 1.1 + s.x * 3) * R * 0.03;
        const tx = x0 + s.bend * R * 0.4 * k + sw, ty = gy - h;
        glowStroke(c, () => {
          c.moveTo(x0, gy);
          c.quadraticCurveTo(x0 + s.bend * R * 0.1, gy - h * 0.6, tx, ty);
        }, 1.1, MINT, 0.5 + 0.3 * k);
        // бутон раскрывается в цветок
        const op = clamp(k * 1.4 - 0.4);
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * TAU + t * 0.2;
          glow(c, tx + Math.cos(a) * R * 0.035 * op, ty + Math.sin(a) * R * 0.035 * op, R * 0.035 * (0.4 + op), s.rgb, 0.6);
        }
        dot(c, tx, ty, 1.6, 0.6 + 0.4 * op, s.rgb);
      }
    },
  };
}

// ---------- q35 две лампочки ----------

function bulbs(): Scene {
  const a = new Spring(0.3, 0.3, 7, 4.5), b = new Spring(0.3, 0.3, 7, 4.5);
  let lastE = 0, next = 1.5;
  const q: { at: number; who: 0 | 1 }[] = [];
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, e } = v;
      // печать зажигает одну, вторая отвечает; без печати они переговариваются сами
      if (!v.still) {
        if (e > lastE + 0.25 || t > next) {
          q.push({ at: t, who: 0 }, { at: t + 0.55, who: 1 });
          next = t + rnd(1.6, 2.6);
        }
      }
      lastE = e;
      while (q.length && q[0].at <= t) {
        const ev = q.shift()!;
        (ev.who ? b : a).x = 1;
      }
      a.to = b.to = 0.3;
      const la = clamp(a.step(dt)), lb = clamp(b.step(dt));
      for (const [i, l] of [[0, la], [1, lb]] as const) {
        const x = cx + (i ? 1 : -1) * R * 0.5, top = cy - R, y = cy + (i ? R * 0.05 : -R * 0.05);
        c.strokeStyle = rgba('120,110,160', 0.7);
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(x, top);
        c.lineTo(x, y - R * 0.2);
        c.stroke();
        c.fillStyle = '#4a4466';
        c.fillRect(x - R * 0.06, y - R * 0.22, R * 0.12, R * 0.1);
        glow(c, x, y, R * (0.5 + 0.5 * l), i ? PEACH : GOLD, 0.15 + 0.6 * l);
        c.fillStyle = rgba(mixRgb('70,70,110', '255,236,190', l), 0.55 + 0.4 * l);
        c.beginPath();
        c.arc(x, y, R * 0.13, 0, TAU);
        c.fill();
        c.strokeStyle = rgba(mixRgb('150,140,170', '255,200,120', l), 0.9);
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(x - R * 0.04, y - R * 0.1);
        c.lineTo(x - R * 0.03, y);
        for (let k = 0; k < 4; k++) c.lineTo(x - R * 0.03 + k * R * 0.02, y + (k % 2 ? -R * 0.02 : R * 0.01));
        c.lineTo(x + R * 0.04, y - R * 0.1);
        c.stroke();
      }
      // между ними пробегает искорка ответа
      const run = clamp(lb > 0.4 ? 1 : la > 0.4 ? (1 - la) * 2 : 0);
      if (run > 0 && run < 1) dot(c, lerp(cx - R * 0.5, cx + R * 0.5, run), cy - R * 0.4 * Math.sin(run * Math.PI) * 0.4, 1.6, 0.8, CREAM);
    },
  };
}

export default {
  q29: sundial,
  q30: photo,
  q31: memory,
  q32: whale,
  q33: fork,
  q34: garden,
  q35: bulbs,
};
