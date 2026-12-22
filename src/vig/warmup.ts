// Сценки «Разминки», q01-q07. Каждая: покой, отклик на ввод; сворачивание делает index.ts.

import { COLORS, QUESTIONS } from '../questions';
import {
  CREAM, GOLD, INK, LILAC, MINT, PEACH, ROSE, TAU,
  Parts, Spring, clamp, dot, glow, glowE, glowStroke, hash, hexRgb, lerp, mixRgb, picked, rgba, rnd, smooth, spark, words,
  type Scene, type V,
} from './kit';

const opt = (i: number) => QUESTIONS[i].options!;

/** Мелкие звёзды фона внутри круга. */
function starfield(v: V, x: number, y: number, r: number, n: number, a: number, seed = 0): void {
  for (let k = 0; k < n; k++) {
    const ang = hash(k + seed) * TAU, d = Math.sqrt(hash(k * 3.7 + seed)) * r;
    const tw = 0.55 + 0.45 * Math.sin(v.t * (1 + hash(k + 9) * 2) + k);
    dot(v.c, x + Math.cos(ang) * d, y + Math.sin(ang) * d, 0.5 + hash(k + 2) * 0.9, a * tw);
  }
}

function fillGrad(c: CanvasRenderingContext2D, x: number, y0: number, y1: number, stops: [number, string][]): CanvasGradient {
  const g = c.createLinearGradient(x, y0, x, y1);
  stops.forEach(([o, s]) => g.addColorStop(o, s));
  return g;
}

// ---------- q01 портал ----------

type Place = (v: V, r: number, a: number) => void;

const city: Place = (v, r, a) => {
  const { c, cx, cy, t } = v;
  c.fillStyle = fillGrad(c, cx, cy - r, cy + r, [[0, rgba('22,28,78', a)], [0.62, rgba('120,70,140', a)], [0.8, rgba('255,150,120', a)]]);
  c.fillRect(cx - r, cy - r, r * 2, r * 2);
  glow(c, cx, cy + r * 0.45, r * 0.9, PEACH, a * 0.5);
  const base = cy + r * 0.5;
  for (let k = 0; k < 15; k++) {
    const bw = r * (0.09 + hash(k + 1) * 0.08);
    const x = cx - r + (k / 14) * r * 2 - bw / 2;
    const bh = r * (0.2 + hash(k * 2.3) * 0.55) * (1 - 0.5 * Math.abs(k / 14 - 0.5));
    c.fillStyle = rgba('18,16,52', a * 0.96);
    c.fillRect(x, base - bh, bw, bh + r);
    for (let wy = base - bh + 5; wy < base - 3; wy += 6) {
      for (let wx = x + 3; wx < x + bw - 3; wx += 5) {
        const h = hash(wx * 0.37 + wy * 1.7);
        if (h < 0.55) continue;
        const on = 0.6 + 0.4 * Math.sin(t * (0.4 + h) + h * 30);
        c.fillStyle = rgba(h > 0.85 ? '255,236,190' : GOLD, a * on * 0.9);
        c.fillRect(wx, wy, 1.8, 2.4);
      }
    }
  }
  // край крыши, на которой она стоит
  c.fillStyle = rgba('10,10,34', a);
  c.beginPath();
  c.moveTo(cx - r, cy + r * 0.66);
  c.lineTo(cx + r, cy + r * 0.58);
  c.lineTo(cx + r, cy + r);
  c.lineTo(cx - r, cy + r);
  c.fill();
  c.strokeStyle = rgba(PEACH, a * 0.5);
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(cx - r, cy + r * 0.6);
  c.lineTo(cx + r, cy + r * 0.52);
  c.stroke();
  for (let k = 0; k < 9; k++) {
    const x = cx - r + k * r * 0.25;
    c.beginPath();
    c.moveTo(x, cy + r * 0.6 - k * r * 0.01);
    c.lineTo(x, cy + r * 0.66 - k * r * 0.01);
    c.stroke();
  }
  starfield(v, cx, cy - r * 0.55, r * 0.45, 14, a * 0.8, 3);
};

const yurt: Place = (v, r, a) => {
  const { c, cx, cy, t } = v;
  c.fillStyle = fillGrad(c, cx, cy - r, cy + r, [[0, rgba('8,12,44', a)], [0.6, rgba('40,44,110', a)], [0.7, rgba('120,90,150', a)]]);
  c.fillRect(cx - r, cy - r, r * 2, r * 2);
  // Млечный Путь и много звёзд
  for (let k = 0; k < 6; k++) glow(c, cx - r + k * r * 0.4, cy - r * 0.7 + k * r * 0.18, r * 0.35, LILAC, a * 0.14);
  starfield(v, cx, cy - r * 0.2, r * 0.95, 60, a, 11);
  const hz = cy + r * 0.38;
  c.fillStyle = fillGrad(c, cx, hz, cy + r, [[0, rgba('26,22,60', a)], [1, rgba('8,8,26', a)]]);
  c.beginPath();
  c.moveTo(cx - r, hz + 4);
  c.quadraticCurveTo(cx - r * 0.3, hz - 6, cx + r, hz + 2);
  c.lineTo(cx + r, cy + r);
  c.lineTo(cx - r, cy + r);
  c.fill();
  const yw = r * 0.62, wallH = r * 0.2, by = hz + r * 0.16, yx = cx - r * 0.08;
  // стена и купол юрты
  c.fillStyle = fillGrad(c, yx, by - wallH - r * 0.26, by, [[0, rgba('236,226,214', a)], [1, rgba('170,150,160', a)]]);
  c.beginPath();
  c.moveTo(yx - yw / 2, by);
  c.lineTo(yx - yw / 2, by - wallH);
  c.quadraticCurveTo(yx - yw * 0.2, by - wallH - r * 0.26, yx, by - wallH - r * 0.27);
  c.quadraticCurveTo(yx + yw * 0.2, by - wallH - r * 0.26, yx + yw / 2, by - wallH);
  c.lineTo(yx + yw / 2, by);
  c.fill();
  c.strokeStyle = rgba('120,90,110', a * 0.6);
  c.lineWidth = 1;
  for (let k = -3; k <= 3; k++) {
    c.beginPath();
    c.moveTo(yx + k * yw * 0.14 - 6, by - wallH);
    c.lineTo(yx + k * yw * 0.14 + 6, by);
    c.moveTo(yx + k * yw * 0.14 + 6, by - wallH);
    c.lineTo(yx + k * yw * 0.14 - 6, by);
    c.stroke();
  }
  // тёплая дверь
  const dw = yw * 0.2, dh = wallH * 0.9;
  glow(c, yx, by - dh / 2, r * 0.32, GOLD, a * 0.6);
  c.fillStyle = rgba('255,214,140', a);
  c.fillRect(yx - dw / 2, by - dh, dw, dh);
  c.fillStyle = rgba('255,200,120', a * 0.35);
  c.beginPath();
  c.moveTo(yx - dw / 2, by);
  c.lineTo(yx + dw / 2, by);
  c.lineTo(yx + dw * 1.6, by + r * 0.3);
  c.lineTo(yx - dw * 1.4, by + r * 0.3);
  c.fill();
  // дымок
  for (let k = 0; k < 7; k++) {
    const u = ((t * 0.18 + k / 7) % 1);
    glow(c, yx + Math.sin(u * 5 + t * 0.6) * r * 0.06 + u * r * 0.12, by - wallH - r * 0.28 - u * r * 0.5, r * (0.05 + u * 0.1), CREAM, a * 0.22 * (1 - u));
  }
};

const sea: Place = (v, r, a) => {
  const { c, cx, cy, t } = v;
  const hz = cy + r * 0.08;
  c.fillStyle = fillGrad(c, cx, cy - r, hz, [[0, rgba('60,56,140', a)], [0.7, rgba('230,130,150', a)], [1, rgba('255,190,150', a)]]);
  c.fillRect(cx - r, cy - r, r * 2, hz - cy + r);
  c.fillStyle = fillGrad(c, cx, hz, cy + r, [[0, rgba('90,80,150', a)], [1, rgba('20,24,70', a)]]);
  c.fillRect(cx - r, hz, r * 2, cy + r - hz);
  // лунная дорожка и волны
  dot(c, cx + r * 0.3, hz - r * 0.32, r * 0.07, a, CREAM);
  for (let k = 0; k < 16; k++) {
    const y = hz + 3 + k * k * 0.5 + k * 2;
    if (y > cy + r) break;
    const wv = Math.sin(t * 1.4 + k * 1.3) * (2 + k);
    c.fillStyle = rgba(CREAM, a * 0.5 * (1 - k / 16));
    c.fillRect(cx + r * 0.3 - (4 + k * 2) + wv, y, 8 + k * 4, 1.4);
  }
  // гирлянда кафе
  const x0 = cx - r * 0.95, x1 = cx + r * 0.1, y0 = cy - r * 0.5;
  c.strokeStyle = rgba('40,30,60', a * 0.8);
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x0, y0);
  c.quadraticCurveTo((x0 + x1) / 2, y0 + r * 0.22, x1, y0 - r * 0.05);
  c.stroke();
  for (let k = 1; k < 9; k++) {
    const u = k / 9;
    const x = lerp(lerp(x0, (x0 + x1) / 2, u), lerp((x0 + x1) / 2, x1, u), u);
    const y = lerp(lerp(y0, y0 + r * 0.22, u), lerp(y0 + r * 0.22, y0 - r * 0.05, u), u);
    dot(c, x, y + 3, 1.6, a * (0.7 + 0.3 * Math.sin(t * 2 + k)), k % 2 ? GOLD : PEACH);
  }
  // столик с лампой
  const tx = cx - r * 0.45, ty = cy + r * 0.62;
  c.fillStyle = rgba('30,20,50', a);
  c.fillRect(tx - r * 0.2, ty, r * 0.4, 3);
  c.fillRect(tx - 1.5, ty, 3, r * 0.3);
  glow(c, tx, ty - 6, r * 0.25, GOLD, a * 0.7);
  dot(c, tx, ty - 6, 2.4, a, GOLD);
};

const home: Place = (v, r, a) => {
  const { c, cx, cy, t } = v;
  c.fillStyle = fillGrad(c, cx, cy - r, cy + r, [[0, rgba('60,36,70', a)], [1, rgba('30,20,44', a)]]);
  c.fillRect(cx - r, cy - r, r * 2, r * 2);
  glow(c, cx - r * 0.6, cy + r * 0.1, r * 0.8, PEACH, a * 0.3);
  // окно со снегом
  const wx = cx + r * 0.05, wy = cy - r * 0.42, ww = r * 0.82, wh = r * 0.66;
  c.fillStyle = fillGrad(c, wx, wy - wh / 2, wy + wh / 2, [[0, rgba('20,30,90', a)], [1, rgba('70,80,160', a)]]);
  c.fillRect(wx - ww / 2, wy - wh / 2, ww, wh);
  dot(c, wx + ww * 0.25, wy - wh * 0.2, r * 0.06, a, CREAM);
  c.save();
  c.beginPath();
  c.rect(wx - ww / 2, wy - wh / 2, ww, wh);
  c.clip();
  for (let k = 0; k < 26; k++) {
    const x = wx - ww / 2 + hash(k) * ww + Math.sin(t + k) * 4;
    const y = wy - wh / 2 + ((hash(k + 5) * wh + t * (10 + hash(k + 2) * 14)) % wh);
    c.fillStyle = rgba(CREAM, a * 0.8);
    c.beginPath();
    c.arc(x, y, 0.8 + hash(k + 1), 0, TAU);
    c.fill();
  }
  c.restore();
  c.strokeStyle = rgba('120,80,90', a);
  c.lineWidth = 3;
  c.strokeRect(wx - ww / 2, wy - wh / 2, ww, wh);
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(wx, wy - wh / 2);
  c.lineTo(wx, wy + wh / 2);
  c.moveTo(wx - ww / 2, wy);
  c.lineTo(wx + ww / 2, wy);
  c.stroke();
  // плед волнами
  c.fillStyle = fillGrad(c, cx, cy + r * 0.2, cy + r, [[0, rgba('214,140,170', a)], [1, rgba('130,80,130', a)]]);
  c.beginPath();
  c.moveTo(cx - r, cy + r * 0.35);
  for (let k = 0; k <= 8; k++) c.quadraticCurveTo(cx - r + (k - 0.5) * r * 0.25, cy + r * (0.22 + (k % 2) * 0.12), cx - r + k * r * 0.25, cy + r * 0.3 + Math.sin(k) * r * 0.04);
  c.lineTo(cx + r, cy + r);
  c.lineTo(cx - r, cy + r);
  c.fill();
  c.fillStyle = rgba(CREAM, a * 0.35);
  for (let k = 0; k < 14; k++) c.fillRect(cx - r + hash(k + 3) * r * 2, cy + r * (0.45 + hash(k) * 0.45), 2, 2);
  // чашка с паром
  const mx = cx + r * 0.42, my = cy + r * 0.3;
  c.fillStyle = rgba(CREAM, a);
  c.fillRect(mx - r * 0.09, my - r * 0.14, r * 0.18, r * 0.16);
  c.strokeStyle = rgba(CREAM, a);
  c.lineWidth = 2.5;
  c.beginPath();
  c.arc(mx + r * 0.1, my - r * 0.06, r * 0.045, -Math.PI / 2, Math.PI / 2);
  c.stroke();
  for (let k = 0; k < 3; k++) {
    c.strokeStyle = rgba(CREAM, a * 0.35);
    c.lineWidth = 1.5;
    c.beginPath();
    for (let s = 0; s <= 10; s++) {
      const y = my - r * 0.17 - s * r * 0.03;
      const x = mx - r * 0.05 + k * r * 0.05 + Math.sin(s * 0.8 + t * 2 + k) * 3;
      if (s) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.stroke();
  }
};

const PLACES = [city, yurt, sea, home];

function portal(): Scene {
  const options = opt(0);
  const show = PLACES.map(() => new Spring(0, 0, 55, 11));
  const ring = new Spring(0, 0, 70, 8);
  const parts = new Parts(80);
  let last: number | null = null;
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt } = v;
      const n = picked(v.d, options);
      if (last !== null && n !== last && n >= 0) ring.x = 1;
      last = n;
      show.forEach((s, i) => {
        s.to = i === n ? 1 : 0;
        s.step(dt);
      });
      ring.step(dt);
      const r = R * 0.9;
      const shown = Math.max(...show.map((s) => s.x));

      glow(c, cx, cy, r * 1.5, v.acc, 0.1 + 0.08 * v.e);
      c.save();
      c.beginPath();
      c.arc(cx, cy, r, 0, TAU);
      c.clip();
      const g = c.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, rgba('48,34,104', 0.55));
      g.addColorStop(1, rgba(INK, 0.8));
      c.fillStyle = g;
      c.fillRect(cx - r, cy - r, r * 2, r * 2);
      // туманность ждёт выбора и закручивается
      const cols = [LILAC, ROSE, PEACH, MINT, LILAC];
      for (let k = 0; k < 5; k++) {
        const ang = t * 0.45 + (k * TAU) / 5;
        glow(c, cx + Math.cos(ang) * r * 0.42, cy + Math.sin(ang) * r * 0.42, r * 0.7, cols[k], 0.22 * (1 - shown));
      }
      show.forEach((s, i) => s.x > 0.01 && PLACES[i](v, r, clamp(s.x)));
      c.restore();

      const rc = mixRgb(v.acc, PEACH, 0.4);
      glowStroke(c, () => c.arc(cx, cy, r, 0, TAU), 2 + ring.x * 2.5 + v.e, rc, 0.85);
      for (let k = 0; k < 16; k++) {
        const ang = t * (0.35 + hash(k) * 0.5) * (k % 2 ? 1 : -1) + hash(k + 3) * TAU;
        const rr = r * (1 + (hash(k + 7) - 0.5) * 0.09);
        spark(c, cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, 2 + 3.5 * hash(k + 1), 0.45 + 0.45 * Math.sin(t * 3 + k), CREAM, t * 0.5 + k);
      }
      if (!v.still && Math.random() < dt * (5 + v.e * 40)) {
        const ang = rnd(0, TAU);
        parts.add({ x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r, vx: Math.cos(ang) * 24, vy: Math.sin(ang) * 24, max: rnd(0.8, 1.6), r: rnd(0.8, 2), rgb: PEACH });
      }
      parts.step(dt, 0, 0.6);
      for (const p of parts.list) dot(c, p.x, p.y, p.r, Parts.fade(p) * 0.8, p.rgb);
    },
  };
}

// ---------- q02 солнце и луна на одной дуге ----------

function sunMoon(): Scene {
  const p = new Spring(0.5, 0.5, 40, 9);
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, w } = v;
      const touched = typeof v.d.v === 'number';
      p.to = touched ? (v.d.v as number) / 100 : 0.5 + 0.04 * Math.sin(t * 0.8);
      if (v.still) p.x = p.to;
      else p.step(dt);
      const hy = cy + R * 0.42;
      const ax = Math.min(R * 1.55, w * 0.44), ay = R * 1.05;
      const fs = lerp(Math.PI * 0.93, -Math.PI * 0.5, p.x);
      const sun = { x: cx + Math.cos(fs) * ax, y: hy - Math.sin(fs) * ay };
      const fm = fs + Math.PI;
      const moon = { x: cx + Math.cos(fm) * ax, y: hy - Math.sin(fm) * ay };
      const day = clamp(Math.sin(fs) * 1.4 + 0.25);
      const night = clamp(Math.sin(fm) * 1.4 + 0.1);

      const up = (y: number) => smooth(hy + R * 0.12, hy - R * 0.25, y);
      glow(c, sun.x, sun.y, R * 1.3, PEACH, 0.28 * day * up(sun.y));
      glow(c, moon.x, moon.y, R * 1.1, LILAC, 0.22 * night * up(moon.y));
      starfield(v, cx, hy - R * 0.6, R * 1.1, 34, night * 0.9, 21);

      c.setLineDash([3, 7]);
      c.strokeStyle = rgba(CREAM, 0.35);
      c.lineWidth = 1.2;
      c.beginPath();
      c.ellipse(cx, hy, ax, ay, 0, Math.PI, TAU);
      c.stroke();
      c.setLineDash([]);

      // за горизонтом светила прячутся
      c.save();
      c.beginPath();
      c.rect(0, -v.h, v.w, hy + v.h);
      c.clip();
      const sr = R * 0.15;
      c.save();
      c.translate(sun.x, sun.y);
      c.rotate(t * 0.25);
      c.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 12; k++) {
        c.rotate(TAU / 12);
        c.fillStyle = rgba(GOLD, 0.35 * (0.6 + 0.4 * Math.sin(t * 2 + k)) * (1 + v.e));
        c.beginPath();
        c.moveTo(-sr * 0.12, sr * 1.25);
        c.lineTo(0, sr * (1.9 + 0.3 * v.e));
        c.lineTo(sr * 0.12, sr * 1.25);
        c.fill();
      }
      c.restore();
      glow(c, sun.x, sun.y, sr * 3.2, GOLD, 0.7 * up(sun.y));
      c.fillStyle = 'rgb(255,226,160)';
      c.beginPath();
      c.arc(sun.x, sun.y, sr, 0, TAU);
      c.fill();

      const mr = R * 0.13;
      glow(c, moon.x, moon.y, mr * 3, CREAM, 0.45 * up(moon.y));
      c.beginPath();
      c.arc(moon.x, moon.y, mr, 0, TAU);
      c.moveTo(moon.x + mr * 0.55 + mr * 0.9, moon.y - mr * 0.25);
      c.arc(moon.x + mr * 0.55, moon.y - mr * 0.25, mr * 0.9, 0, TAU, true);
      c.fillStyle = 'rgb(255,241,226)';
      c.fill('evenodd');
      c.restore();

      // линия горизонта, к краям тает
      const hg = c.createLinearGradient(cx - ax * 1.1, 0, cx + ax * 1.1, 0);
      const hc = mixRgb(PEACH, LILAC, night);
      hg.addColorStop(0, rgba(hc, 0));
      hg.addColorStop(0.5, rgba(hc, 0.75));
      hg.addColorStop(1, rgba(hc, 0));
      c.strokeStyle = hg;
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(cx - ax * 1.1, hy);
      c.lineTo(cx + ax * 1.1, hy);
      c.stroke();
      glow(c, cx + Math.cos(fs) * ax * 0.6, hy, R * 0.5, PEACH, 0.2 * (1 - Math.abs(Math.sin(fs))));
    },
  };
}

// ---------- q03 шар с погодой ----------

const WEATHER: [string, RegExp][] = [
  ['rain', /дожд|ливн|ливен|морос|капл|жаңбыр|лужа/i],
  ['snow', /снег|снеж|метел|вьюг|сугроб|қар/i],
  ['wind', /ветер|ветр|ветрен|бриз|ураган|сквозняк|\bжел\b/i],
  ['sun', /солн|ясн|жар|зной|лучи|тёпл|тепл|күн/i],
  ['storm', /гроз|молни|гром|шторм|буря|бур[ия]|найзағай/i],
  ['fog', /туман|дымк|мгл|пасмурн|тұман/i],
  ['bow', /радуг|кемпірқосақ/i],
];

function weatherOf(text: string): Set<string> {
  const s = new Set<string>();
  for (const [k, re] of WEATHER) if (re.test(text)) s.add(k);
  return s;
}

function sphere(): Scene {
  const keys = ['rain', 'snow', 'wind', 'sun', 'storm', 'fog', 'bow', 'cloud'];
  const lay: Record<string, Spring> = {};
  keys.forEach((k) => (lay[k] = new Spring(0, 0, 30, 9)));
  let text = '\u0000';
  let set = new Set<string>();
  let nextBolt = 1.5, boltAt = -9;
  return {
    draw(v) {
      const { c, cx, R, t, dt } = v;
      const cy = v.cy - R * 0.08;
      const r = R * 0.82;
      if ((v.d.t ?? '') !== text) {
        text = v.d.t ?? '';
        set = weatherOf(text);
      }
      const none = set.size === 0;
      for (const k of keys) {
        lay[k].to = k === 'cloud' ? (none || set.has('rain') || set.has('snow') || set.has('storm') ? 1 : 0) : set.has(k) ? 1 : 0;
        if (v.still) lay[k].x = lay[k].to;
        else lay[k].step(dt);
      }
      const L = (k: string) => clamp(lay[k].x);

      glow(c, cx, cy, r * 1.5, v.acc, 0.08);
      // подставка
      c.fillStyle = fillGrad(c, cx, cy + r * 0.8, cy + r * 1.12, [[0, rgba('120,80,90', 0.95)], [1, rgba('50,30,50', 0.95)]]);
      c.beginPath();
      c.moveTo(cx - r * 0.55, cy + r * 1.12);
      c.lineTo(cx - r * 0.42, cy + r * 0.84);
      c.lineTo(cx + r * 0.42, cy + r * 0.84);
      c.lineTo(cx + r * 0.55, cy + r * 1.12);
      c.fill();

      c.save();
      c.beginPath();
      c.arc(cx, cy, r, 0, TAU);
      c.clip();
      const storm = L('storm');
      const sun = L('sun');
      c.fillStyle = fillGrad(c, cx, cy - r, cy + r, [
        [0, rgba(mixRgb(mixRgb('34,40,104', '190,110,120', sun), '18,16,40', storm), 0.72)],
        [1, rgba(mixRgb(mixRgb('96,80,160', '255,180,140', sun), '40,34,70', storm), 0.62)],
      ]);
      c.fillRect(cx - r, cy - r, r * 2, r * 2);
      // снежный холмик на дне
      c.fillStyle = rgba(CREAM, 0.25 + 0.5 * L('snow'));
      c.beginPath();
      c.ellipse(cx, cy + r * 0.92, r * 0.95, r * 0.3, 0, 0, TAU);
      c.fill();

      if (sun > 0.01) {
        const sx = cx + r * 0.38, sy = cy - r * 0.38;
        glow(c, sx, sy, r * 0.8, GOLD, 0.6 * sun);
        c.fillStyle = rgba('255,226,160', sun);
        c.beginPath();
        c.arc(sx, sy, r * 0.16, 0, TAU);
        c.fill();
      }
      const bow = L('bow');
      if (bow > 0.01) {
        const bc = ['255,120,120', '255,190,110', '255,236,130', '140,220,150', '130,180,255', '180,140,240'];
        bc.forEach((col, k) => {
          c.strokeStyle = rgba(col, 0.45 * bow);
          c.lineWidth = r * 0.045;
          c.beginPath();
          c.arc(cx, cy + r * 0.55, r * (0.78 - k * 0.045), Math.PI * 1.05, Math.PI * 1.95);
          c.stroke();
        });
      }
      const fog = L('fog');
      if (fog > 0.01) for (let k = 0; k < 5; k++) glow(c, cx + Math.sin(t * 0.3 + k * 2) * r * 0.5, cy - r * 0.3 + k * r * 0.25, r * 0.6, CREAM, 0.22 * fog);

      const cl = L('cloud');
      if (cl > 0.01) {
        const ox = Math.sin(t * 0.35) * r * 0.12, oy = cy - r * 0.32;
        const dark = Math.max(storm, L('rain') * 0.4);
        const puffs: [number, number, number][] = [[-0.36, 0.05, 0.22], [-0.12, -0.08, 0.28], [0.16, -0.04, 0.25], [0.38, 0.06, 0.19], [0, 0.1, 0.24]];
        for (const [px, py, pr] of puffs) {
          c.fillStyle = rgba(mixRgb('250,244,250', '120,110,150', dark), 0.92 * cl);
          c.beginPath();
          c.arc(cx + ox + px * r, oy + py * r, pr * r, 0, TAU);
          c.fill();
        }
        for (const [px, py, pr] of puffs) glow(c, cx + ox + px * r, oy + py * r - pr * r * 0.4, pr * r, CREAM, 0.12 * cl * (1 - dark));
      }
      const rain = L('rain');
      if (rain > 0.01) {
        c.strokeStyle = rgba('214,228,255', 0.85 * rain);
        c.lineWidth = 1.5;
        c.beginPath();
        for (let k = 0; k < 56; k++) {
          const x = cx - r * 0.7 + hash(k) * r * 1.4;
          const y = cy - r * 0.2 + ((hash(k + 3) * r * 1.3 + t * r * 1.6) % (r * 1.3));
          c.moveTo(x, y);
          c.lineTo(x - 2, y + 8);
        }
        c.stroke();
      }
      const snow = L('snow');
      if (snow > 0.01) {
        c.fillStyle = rgba('255,255,255', 0.85 * snow);
        for (let k = 0; k < 46; k++) {
          const x = cx - r + hash(k + 1) * r * 2 + Math.sin(t * 1.1 + k) * 6;
          const y = cy - r + ((hash(k + 8) * r * 2 + t * r * (0.18 + hash(k) * 0.14)) % (r * 2));
          c.beginPath();
          c.arc(x, y, 1 + hash(k + 4) * 1.4, 0, TAU);
          c.fill();
        }
      }
      const wind = L('wind');
      if (wind > 0.01) {
        for (let k = 0; k < 5; k++) {
          const y = cy - r * 0.1 + k * r * 0.17;
          const off = ((t * r * 0.9 + hash(k) * r * 2) % (r * 2.6)) - r * 1.3;
          glowStroke(c, () => {
            c.moveTo(cx + off - r * 0.4, y);
            c.bezierCurveTo(cx + off - r * 0.15, y - 8, cx + off + r * 0.05, y + 8, cx + off + r * 0.25, y - 2);
          }, 1, CREAM, 0.5 * wind);
        }
      }
      if (storm > 0.3 && !v.still) {
        if (t > nextBolt) {
          boltAt = t;
          nextBolt = t + rnd(1.4, 2.6);
        }
        const age = t - boltAt;
        // две вспышки за одну молнию
        const f = age < 0.06 ? 1 : age < 0.12 ? 0.25 : age < 0.18 ? 0.8 : Math.max(0, 0.8 - (age - 0.18) * 3);
        if (f > 0.01) {
          c.fillStyle = rgba('230,235,255', 0.25 * f * storm);
          c.fillRect(cx - r, cy - r, r * 2, r * 2);
          const bx = cx + (hash(Math.floor(boltAt * 10)) - 0.5) * r * 0.6;
          glowStroke(c, () => {
            c.moveTo(bx, cy - r * 0.2);
            for (let s = 1; s <= 6; s++) c.lineTo(bx + (hash(s + boltAt) - 0.5) * r * 0.25, cy - r * 0.2 + s * r * 0.15);
          }, 1.6, LILAC, f * storm);
        }
      }
      c.restore();

      // стекло
      c.strokeStyle = rgba(CREAM, 0.4);
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(cx, cy, r, 0, TAU);
      c.stroke();
      glowStroke(c, () => c.arc(cx, cy, r * 0.86, Math.PI * 1.1, Math.PI * 1.42), 2, CREAM, 0.55);
      glowStroke(c, () => c.arc(cx, cy, r * 0.9, Math.PI * 0.15, Math.PI * 0.3), 1.2, CREAM, 0.3);
      if (v.e > 0.05) glow(c, cx, cy, r * 1.1, v.acc, v.e * 0.12);
    },
  };
}

// ---------- q04 девять капель света ----------

function drops(): Scene {
  const names = COLORS.map((x) => x[0]);
  const rgbs = COLORS.map((x) => hexRgb(x[1]));
  const glowOf = (i: number) => (names[i] === 'Чёрный' ? LILAC : names[i] === 'Белый' ? CREAM : rgbs[i]);
  let sel = -2, since = 0;
  const pool = new Spring(0, 0, 25, 8);
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, w } = v;
      const n = picked(v.d, names);
      if (n !== sel) {
        sel = n;
        since = v.still ? 9 : 0;
      }
      since += dt;
      pool.to = n >= 0 ? 1 : 0;
      if (v.still) pool.x = pool.to;
      else pool.step(dt);
      const span = Math.min(w * 0.86, R * 3.3);
      const floor = cy + R * 0.62;
      const top = cy - R * 0.62;

      // сияние выбранного цвета растекается по дну и поднимается завесой
      if (n >= 0) {
        const col = glowOf(n);
        const spread = clamp((since - 0.45) / 0.8);
        const p = clamp(pool.x) * (v.still ? 1 : spread);
        for (let k = 0; k < 9; k++) {
          const x = cx + (k - 4) * span * 0.1 + Math.sin(t * 0.7 + k) * 8;
          const hgt = R * (0.55 + 0.3 * Math.sin(t * 0.9 + k * 1.7)) * (1 - Math.abs(k - 4) * 0.12);
          glowE(c, x, floor - hgt * 0.45, span * 0.07, hgt * 0.75, col, 0.4 * p);
        }
        glowE(c, cx, floor, span * 0.6 * (0.3 + 0.7 * p), R * 0.2, col, 0.85 * p);
        glow(c, cx, floor, R * 0.35, mixRgb(col, CREAM, 0.5), 0.5 * p);
        if (!v.still && since > 0.45 && since < 1.6) {
          const u = (since - 0.45) / 1.15;
          c.strokeStyle = rgba(col, 0.7 * (1 - u));
          c.lineWidth = 2;
          c.beginPath();
          c.ellipse(cx, floor, span * 0.5 * u, R * 0.1 * u, 0, 0, TAU);
          c.stroke();
        }
      }
      // ровная гладь
      glowStroke(c, () => {
        c.moveTo(cx - span * 0.5, floor);
        c.lineTo(cx + span * 0.5, floor);
      }, 0.8, CREAM, 0.25);

      for (let i = 0; i < 9; i++) {
        const u = i / 8;
        const x = cx - span / 2 + u * span;
        const hang = top + Math.sin(u * Math.PI) * R * 0.32;
        const bob = v.still ? 0 : Math.sin(t * 1.3 + i * 0.9) * 3;
        let y = hang + R * 0.2 + bob;
        let a = 1;
        if (i === n) {
          // выбранная капля срывается и падает
          const f = v.still ? 1 : clamp(since / 0.45);
          y = lerp(y, floor, f * f);
          a = 1 - smooth(0.85, 1, f);
        }
        c.strokeStyle = rgba(CREAM, 0.18);
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x, top - R * 0.2);
        c.lineTo(x, Math.min(y, hang + R * 0.2 + bob) - R * 0.1);
        c.stroke();
        if (a < 0.02) continue;
        const s = R * 0.1 * (i === n ? 1.1 : 1) * (1 + (i === n ? 0 : 0.05 * v.e));
        const col = rgbs[i];
        glow(c, x, y, s * 3.2, glowOf(i), 0.55 * a);
        c.save();
        c.translate(x, y);
        c.beginPath();
        c.moveTo(0, -s * 1.5);
        c.bezierCurveTo(s * 0.5, -s * 0.7, s, -s * 0.1, s, s * 0.25);
        c.arc(0, s * 0.25, s, 0, Math.PI);
        c.bezierCurveTo(-s, -s * 0.1, -s * 0.5, -s * 0.7, 0, -s * 1.5);
        const g = c.createRadialGradient(-s * 0.3, -s * 0.1, s * 0.1, 0, s * 0.2, s * 1.3);
        g.addColorStop(0, rgba(mixRgb(col, '255,255,255', 0.55), a));
        g.addColorStop(1, rgba(col, a));
        c.fillStyle = g;
        c.fill();
        if (names[i] === 'Чёрный') {
          c.strokeStyle = rgba(LILAC, 0.7 * a);
          c.lineWidth = 1.2;
          c.stroke();
        }
        c.fillStyle = rgba('255,255,255', 0.7 * a);
        c.beginPath();
        c.ellipse(-s * 0.35, s * 0.05, s * 0.14, s * 0.26, -0.4, 0, TAU);
        c.fill();
        c.restore();
      }
    },
  };
}

// ---------- q05 сцена и прожектор ----------

type Award = (c: CanvasRenderingContext2D, s: number, t: number) => void;

const gold = (c: CanvasRenderingContext2D, s: number) => {
  const g = c.createLinearGradient(-s, -s, s, s);
  g.addColorStop(0, 'rgb(255,242,190)');
  g.addColorStop(0.5, 'rgb(255,206,120)');
  g.addColorStop(1, 'rgb(214,140,80)');
  return g;
};

const AWARDS: Award[] = [
  // смех: сияющее лицо
  (c, s) => {
    c.fillStyle = gold(c, s);
    c.beginPath();
    c.arc(0, 0, s, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgb(150,80,50)';
    c.lineWidth = s * 0.1;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(-s * 0.35, -s * 0.15, s * 0.16, Math.PI * 1.1, Math.PI * 1.9);
    c.moveTo(s * 0.5, -s * 0.2);
    c.arc(s * 0.35, -s * 0.15, s * 0.16, Math.PI * 1.1, Math.PI * 1.9);
    c.stroke();
    c.fillStyle = 'rgb(150,80,50)';
    c.beginPath();
    c.arc(0, s * 0.15, s * 0.45, 0, Math.PI);
    c.fill();
  },
  // опоздания: часы, у которых стрелки торопятся
  (c, s, t) => {
    c.fillStyle = gold(c, s);
    c.beginPath();
    c.arc(0, 0, s, 0, TAU);
    c.fill();
    c.fillStyle = 'rgb(255,248,230)';
    c.beginPath();
    c.arc(0, 0, s * 0.8, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgb(150,80,50)';
    c.lineCap = 'round';
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      c.lineWidth = s * 0.05;
      c.beginPath();
      c.moveTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62);
      c.lineTo(Math.cos(a) * s * 0.72, Math.sin(a) * s * 0.72);
      c.stroke();
    }
    c.lineWidth = s * 0.08;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(t * 3) * s * 0.55, Math.sin(t * 3) * s * 0.55);
    c.moveTo(0, 0);
    c.lineTo(Math.cos(t * 0.4) * s * 0.35, Math.sin(t * 0.4) * s * 0.35);
    c.stroke();
  },
  // чужое настроение: сердце
  (c, s, t) => {
    const k = 1 + 0.06 * Math.sin(t * 5);
    c.scale(k, k);
    c.fillStyle = gold(c, s);
    c.beginPath();
    c.moveTo(0, s * 0.9);
    c.bezierCurveTo(-s * 1.3, -s * 0.05, -s * 0.6, -s * 1.05, 0, -s * 0.4);
    c.bezierCurveTo(s * 0.6, -s * 1.05, s * 1.3, -s * 0.05, 0, s * 0.9);
    c.fill();
  },
  // спокойствие в буре: зонт, с которого скатываются капли
  (c, s, t) => {
    c.fillStyle = gold(c, s);
    c.beginPath();
    c.moveTo(-s, 0);
    c.arc(0, 0, s, Math.PI, TAU);
    for (let k = 4; k > 0; k--) c.arc(-s + (k - 0.5) * s * 0.5, 0, s * 0.25, 0, Math.PI, true);
    c.fill();
    c.strokeStyle = 'rgb(214,140,80)';
    c.lineWidth = s * 0.09;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, s * 0.95);
    c.arc(-s * 0.18, s * 0.95, s * 0.18, 0, Math.PI);
    c.stroke();
    c.fillStyle = 'rgba(200,220,255,.8)';
    for (let k = 0; k < 6; k++) {
      const u = (t * 0.8 + k / 6) % 1;
      const x = (k % 2 ? 1 : -1) * s * (1.05 + u * 0.3);
      c.beginPath();
      c.arc(x, -s * 0.9 + u * s * 1.9, s * 0.05, 0, TAU);
      c.fill();
    }
  },
];

const cup: Award = (c, s) => {
  c.fillStyle = gold(c, s);
  c.beginPath();
  c.moveTo(-s * 0.7, -s * 0.8);
  c.lineTo(s * 0.7, -s * 0.8);
  c.quadraticCurveTo(s * 0.65, s * 0.15, 0, s * 0.3);
  c.quadraticCurveTo(-s * 0.65, s * 0.15, -s * 0.7, -s * 0.8);
  c.fill();
  c.fillRect(-s * 0.08, s * 0.25, s * 0.16, s * 0.45);
  c.fillRect(-s * 0.4, s * 0.68, s * 0.8, s * 0.16);
  c.strokeStyle = 'rgb(255,206,120)';
  c.lineWidth = s * 0.1;
  c.beginPath();
  c.arc(-s * 0.72, -s * 0.45, s * 0.25, Math.PI * 0.5, Math.PI * 1.5);
  c.moveTo(s * 0.72, -s * 0.7);
  c.arc(s * 0.72, -s * 0.45, s * 0.25, -Math.PI * 0.5, Math.PI * 0.5);
  c.stroke();
};

function award(): Scene {
  const options = opt(4);
  const pop = new Spring(1, 1, 160, 9);
  const conf = new Parts(90);
  let last: number | null = null;
  const CONF = [GOLD, PEACH, ROSE, LILAC, MINT, CREAM];
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt } = v;
      const n = picked(v.d, options);
      if (last !== null && n !== last) {
        pop.x = 0.2;
        if (n >= 0 && !v.still) for (let k = 0; k < (v.low ? 30 : 60); k++) {
          conf.add({ x: cx + rnd(-R * 1.4, R * 1.4), y: cy - R * rnd(1, 1.5), vx: rnd(-20, 20), vy: rnd(10, 60), max: rnd(1.6, 2.6), r: rnd(2, 4), rgb: CONF[k % 6], rot: rnd(0, TAU), vr: rnd(-6, 6) });
        }
      }
      last = n;
      pop.step(dt);
      const floor = cy + R * 0.62;
      const top = cy - R * 0.08;

      // луч прожектора сверху слева
      const lx = cx - R * 1.6, ly = cy - R * 1.2;
      c.save();
      c.globalCompositeOperation = 'lighter';
      const bg = c.createLinearGradient(lx, ly, cx, floor);
      bg.addColorStop(0, rgba('255,240,210', 0.45));
      bg.addColorStop(1, rgba('255,220,180', 0.06));
      c.fillStyle = bg;
      c.beginPath();
      c.moveTo(lx, ly);
      c.lineTo(cx - R * 0.55, floor);
      c.lineTo(cx + R * 0.55, floor);
      c.closePath();
      c.fill();
      c.restore();
      if (!v.still) for (let k = 0; k < 14; k++) {
        const u = (hash(k) + t * 0.05 * (0.5 + hash(k + 1))) % 1;
        const x = lerp(lx, cx + (hash(k + 2) - 0.5) * R, u), y = lerp(ly, floor, u);
        dot(c, x, y, 0.7, 0.5 * Math.sin(u * Math.PI), CREAM);
      }
      // сцена и пьедестал
      c.fillStyle = fillGrad(c, cx, floor - R * 0.1, floor + R * 0.2, [[0, rgba('90,60,120', 0.9)], [1, rgba('30,20,60', 0.9)]]);
      c.beginPath();
      c.ellipse(cx, floor, R * 1.1, R * 0.16, 0, 0, TAU);
      c.fill();
      glow(c, cx, floor, R * 0.7, PEACH, 0.35);
      c.fillStyle = fillGrad(c, cx, top + R * 0.3, floor, [[0, rgba('140,110,170', 1)], [1, rgba('60,40,90', 1)]]);
      c.fillRect(cx - R * 0.28, top + R * 0.36, R * 0.56, floor - top - R * 0.36);
      c.fillStyle = rgba(CREAM, 0.25);
      c.fillRect(cx - R * 0.32, top + R * 0.32, R * 0.64, R * 0.06);

      const s = R * 0.3 * pop.x * (1 + 0.05 * v.e);
      const ay = top - R * 0.05 + (v.still ? 0 : Math.sin(t * 1.4) * 3);
      glow(c, cx, ay, R * 0.9, GOLD, 0.45 + 0.2 * v.e);
      c.save();
      c.translate(cx, ay);
      c.rotate(v.still ? 0 : Math.sin(t * 0.9) * 0.05);
      (n >= 0 ? AWARDS[n] : cup)(c, Math.max(0.1, s), t);
      c.restore();
      spark(c, cx + R * 0.32, ay - R * 0.3, 5, 0.6 + 0.4 * Math.sin(t * 3), CREAM, t);

      conf.step(dt, 40, 0.8);
      for (const p of conf.list) {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillStyle = rgba(p.rgb, Parts.fade(p));
        c.fillRect(-p.r, -p.r * 0.4, p.r * 2, p.r * 0.8);
        c.restore();
      }
    },
  };
}

// ---------- q06 маска героя из звёзд ----------

const MASK: [number, number][] = [
  [-1, -0.12], [-0.78, -0.42], [-0.38, -0.38], [0, -0.22], [0.38, -0.38], [0.78, -0.42], [1, -0.12],
  [0.88, 0.2], [0.55, 0.42], [0.2, 0.3], [0, 0.17], [-0.2, 0.3], [-0.55, 0.42], [-0.88, 0.2],
];

function mask(): Scene {
  const born: number[] = [];
  return {
    draw(v) {
      const { c, cx, R, t } = v;
      const cy = v.cy - R * 0.28;
      const s = R * 0.72;
      const n = Math.min(40, words(v.d).length);
      while (born.length < n) born.push(v.t);
      born.length = n;

      // плащ развевается за маской
      const wave = (u: number) => (v.still ? 0 : Math.sin(t * 2.2 + u * 5) * R * 0.06 * u);
      const capeAt = (u: number, vv: number) => {
        const x0 = lerp(cx - s * 0.7, cx - s * 0.9 - R * 0.2, vv) + R * 0.5 * vv * vv;
        const x1 = lerp(cx + s * 0.7, cx + s * 1.05 + R * 0.35, vv) + R * 0.4 * vv * vv;
        const y = cy + s * 0.1 + vv * R * 1.05 + wave(vv) * Math.sin(u * 6 + t);
        return [lerp(x0, x1, u) + wave(vv), y + Math.sin(u * Math.PI * 3 + t * 2) * R * 0.04 * vv] as const;
      };
      c.beginPath();
      for (let k = 0; k <= 10; k++) {
        const [x, y] = capeAt(0, k / 10);
        if (k) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      for (let k = 0; k <= 16; k++) {
        const [x, y] = capeAt(k / 16, 1);
        c.lineTo(x, y);
      }
      for (let k = 10; k >= 0; k--) {
        const [x, y] = capeAt(1, k / 10);
        c.lineTo(x, y);
      }
      c.closePath();
      c.fillStyle = fillGrad(c, cx, cy, cy + R * 1.1, [[0, rgba(ROSE, 0.5)], [1, rgba(LILAC, 0.12)]]);
      c.fill();
      c.strokeStyle = rgba(CREAM, 0.25);
      c.lineWidth = 1;
      c.stroke();
      // каждое слово добавляет плащу искру
      for (let k = 0; k < n; k++) {
        const [x, y] = capeAt(0.08 + hash(k + 1) * 0.84, 0.12 + hash(k * 1.7 + 4) * 0.82);
        const age = v.still ? 9 : t - born[k];
        const p = clamp(age / 0.5);
        const fx = lerp(cx, x, 1 - (1 - p) * (1 - p)), fy = lerp(cy, y, 1 - (1 - p) * (1 - p));
        spark(c, fx, fy, 2.5 + 2 * hash(k + 9) + (1 - p) * 4, 0.55 + 0.45 * Math.sin(t * 2.5 + k), k % 3 ? CREAM : GOLD, t * 0.3 + k);
      }

      // сама маска: звёзды по контуру, линии между ними
      const pts = MASK.map(([x, y]) => [cx + x * s, cy + y * s] as const);
      c.beginPath();
      pts.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.fillStyle = rgba('30,26,80', 0.6);
      c.fill();
      for (const ex of [-0.45, 0.45]) {
        c.beginPath();
        c.ellipse(cx + ex * s, cy - 0.03 * s, s * 0.24, s * 0.12, ex > 0 ? -0.15 : 0.15, 0, TAU);
        c.fillStyle = rgba(INK, 0.9);
        c.fill();
        glowStroke(c, () => c.ellipse(cx + ex * s, cy - 0.03 * s, s * 0.24, s * 0.12, ex > 0 ? -0.15 : 0.15, 0, TAU), 1, LILAC, 0.6);
      }
      glowStroke(c, () => {
        pts.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.closePath();
      }, 1.1, mixRgb(v.acc, CREAM, 0.5), 0.6 + 0.3 * v.e);
      pts.forEach(([x, y], k) => spark(c, x, y, 3 + 2.5 * hash(k + 2) + v.e * 2, 0.6 + 0.4 * Math.sin(t * 2 + k * 1.3), CREAM, k));
    },
  };
}

// ---------- q07 дверь, за ней свет и музыка ----------

function door(): Scene {
  const open = new Spring(0.08, 0.08, 30, 8);
  const bars = Array.from({ length: 9 }, () => new Spring(0.1, 0.1, 140, 10));
  const notes = new Parts(30);
  let len = -1;
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt } = v;
      const L = (v.d.t ?? '').trim().length;
      if (L !== len) {
        if (len >= 0 && L > len) {
          bars.forEach((b) => (b.x = Math.max(b.x, rnd(0.3, 1))));
          if (!v.still && Math.random() < 0.4) notes.add({ x: cx + rnd(-R * 0.1, R * 0.1), y: cy, vx: rnd(10, 40), vy: rnd(-40, -20), max: rnd(1.2, 2), r: rnd(4, 6), rgb: [GOLD, PEACH, ROSE][Math.floor(rnd(0, 3))], rot: rnd(-0.4, 0.4) });
        }
        len = L;
      }
      open.to = 0.1 + 0.8 * clamp(L / 260);
      if (v.still) open.x = open.to;
      else open.step(dt);
      bars.forEach((b, k) => {
        b.to = 0.12 + 0.1 * Math.sin(t * 2 + k * 0.8);
        b.step(dt);
      });

      const dw = R * 0.62, dh = R * 1.3;
      const x0 = cx - dw / 2, y0 = cy - dh / 2 + R * 0.05, y1 = y0 + dh;
      const o = clamp(open.x);
      // свет из проёма
      glow(c, cx, cy, R * 1.2, GOLD, 0.25 + 0.3 * o);
      c.save();
      c.globalCompositeOperation = 'lighter';
      const fl = c.createLinearGradient(cx, y1, cx, y1 + R * 0.55);
      fl.addColorStop(0, rgba('255,210,150', 0.5 * o + 0.1));
      fl.addColorStop(1, rgba('255,210,150', 0));
      c.fillStyle = fl;
      c.beginPath();
      c.moveTo(x0, y1);
      c.lineTo(x0 + dw, y1);
      c.lineTo(x0 + dw + R * 0.5 * o, y1 + R * 0.55);
      c.lineTo(x0 - R * 0.3, y1 + R * 0.55);
      c.fill();
      c.restore();
      // комната за дверью: тёплый свет и эквалайзер
      c.fillStyle = fillGrad(c, cx, y0, y1, [[0, 'rgb(255,214,160)'], [1, 'rgb(255,170,140)']]);
      c.fillRect(x0, y0, dw, dh);
      const bw = dw / 11;
      bars.forEach((b, k) => {
        const hgt = clamp(b.x, 0.05, 1) * dh * 0.55;
        c.fillStyle = rgba(k % 2 ? '200,90,120' : '150,80,170', 0.75);
        c.fillRect(x0 + bw * (k + 1), y1 - hgt, bw * 0.7, hgt);
      });
      // створка поворачивается к нам
      const ang = o * Math.PI * 0.46;
      const ex = x0 + dw * Math.cos(ang);
      const persp = R * 0.08 * Math.sin(ang);
      c.fillStyle = fillGrad(c, cx, y0, y1, [[0, 'rgb(96,60,96)'], [1, 'rgb(56,34,70)']]);
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(ex, y0 - persp);
      c.lineTo(ex, y1 + persp);
      c.lineTo(x0, y1);
      c.fill();
      c.strokeStyle = rgba(PEACH, 0.35);
      c.lineWidth = 1;
      const pw = ex - x0;
      if (pw > 8) {
        for (const [a, b] of [[0.12, 0.45], [0.55, 0.9]]) {
          c.beginPath();
          c.moveTo(x0 + pw * 0.18, lerp(y0, y1, a));
          c.lineTo(x0 + pw * 0.82, lerp(y0 - persp, y1 + persp, a) - persp * 0.2);
          c.lineTo(x0 + pw * 0.82, lerp(y0 - persp, y1 + persp, b));
          c.lineTo(x0 + pw * 0.18, lerp(y0, y1, b));
          c.closePath();
          c.stroke();
        }
        dot(c, x0 + pw * 0.86, cy + R * 0.08, 1.8, 0.9, GOLD);
      }
      // проём и порог
      c.strokeStyle = rgba(CREAM, 0.55);
      c.lineWidth = 2;
      c.strokeRect(x0, y0, dw, dh);
      glowStroke(c, () => {
        c.moveTo(cx - R * 1.1, y1);
        c.lineTo(cx + R * 1.1, y1);
      }, 0.8, PEACH, 0.3);

      notes.step(dt, -6, 0.3);
      for (const p of notes.list) {
        const a = Parts.fade(p);
        c.fillStyle = rgba(p.rgb, a);
        c.beginPath();
        c.ellipse(p.x, p.y, p.r, p.r * 0.75, -0.4, 0, TAU);
        c.fill();
        c.fillRect(p.x + p.r * 0.75, p.y - p.r * 3, 1.5, p.r * 3);
        glow(c, p.x, p.y, p.r * 3, p.rgb, a * 0.4);
      }
    },
  };
}

export default {
  q01: portal,
  q02: sunMoon,
  q03: sphere,
  q04: drops,
  q05: award,
  q06: mask,
  q07: door,
};
