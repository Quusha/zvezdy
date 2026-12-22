// Сценки «Какая ты», q22-q28: карты рубашкой вверх, голова и сердце, планеты-слова,
// силуэт и чужая тень, музыкальная шкатулка, луна, которая смеётся, две кошки.

import { QUESTIONS } from '../questions';
import {
  CREAM, GOLD, LILAC, MINT, PEACH, ROSE, TAU,
  Parts, Spring, clamp, dot, glow, glowE, glowStroke, hash, lerp, rgba, rnd, spark,
  type Scene, type V,
} from './kit';

const len = (v: V) => (v.d.t ?? '').trim().length;

function rrect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function sky(v: V, n: number, seed = 0, a = 0.6): void {
  const { c, cx, cy, R, t } = v;
  for (let k = 0; k < n; k++) {
    const x = cx + (hash(k * 2.3 + seed) - 0.5) * R * 2.3, y = cy + (hash(k * 5.1 + seed) - 0.5) * R * 2;
    dot(c, x, y, 0.5 + hash(k + seed) * 1.1, a * (0.35 + 0.4 * Math.sin(t * (0.8 + hash(k) * 1.5) + k) ** 2));
  }
}

// ---------- q22 четыре карты рубашкой вверх ----------

function cards(): Scene {
  const tilt = [0, 1, 2, 3].map(() => new Spring(0, 0, 60, 7));
  let wink = -1, nextAt = 1.2, lastE = 0;
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, e } = v;
      sky(v, v.low ? 14 : 26, 3);
      // одна карта подмигивает: каждый раз другая; печать подталкивает
      const kick = e > 0.6 && lastE <= 0.6;
      lastE = e;
      if (!v.still && (t > nextAt || kick)) {
        let n = Math.floor(rnd(0, 4));
        if (n === wink) n = (n + 1 + Math.floor(rnd(0, 3))) % 4;
        wink = n;
        tilt[n].v += 5;
        nextAt = t + rnd(2.2, 3.6);
      }
      // предложения ответа зажигают по звезде на рубашках
      const said = (v.d.t ?? '').split(/[.!?\n…]+/).filter((s) => s.trim().length > 2).length;
      const cw = R * 0.42, ch = cw * 1.45, gap = cw * 0.18;
      const x0 = cx - (cw * 4 + gap * 3) / 2;
      for (let i = 0; i < 4; i++) {
        const lift = tilt[i].step(dt);
        const x = x0 + i * (cw + gap) + cw / 2, y = cy + Math.abs(i - 1.5) * R * 0.04 - lift * R * 0.04;
        c.save();
        c.translate(x, y);
        c.rotate((i - 1.5) * 0.08 + lift * 0.04);
        // тень
        c.fillStyle = rgba('6,6,24', 0.35);
        rrect(c, -cw / 2 + 3, -ch / 2 + 5, cw, ch, cw * 0.1);
        c.fill();
        const gr = c.createLinearGradient(0, -ch / 2, 0, ch / 2);
        gr.addColorStop(0, '#3a2f7a');
        gr.addColorStop(1, '#231c52');
        c.fillStyle = gr;
        rrect(c, -cw / 2, -ch / 2, cw, ch, cw * 0.1);
        c.fill();
        c.strokeStyle = rgba(GOLD, 0.55);
        c.lineWidth = 1.2;
        rrect(c, -cw / 2 + 4, -ch / 2 + 4, cw - 8, ch - 8, cw * 0.07);
        c.stroke();
        // узор рубашки: ромб и точки
        c.strokeStyle = rgba(LILAC, 0.5);
        c.beginPath();
        c.moveTo(0, -ch * 0.3);
        c.lineTo(cw * 0.26, 0);
        c.lineTo(0, ch * 0.3);
        c.lineTo(-cw * 0.26, 0);
        c.closePath();
        c.stroke();
        const lit = i < said ? 1 : 0.25;
        spark(c, 0, 0, cw * 0.1, 0.35 + 0.6 * lit, i < said ? GOLD : CREAM, t * 0.3);
        // подмигивание: уголок приподнимается, под ним свет
        const w = clamp(lift / 1.4);
        if (w > 0.02) {
          c.fillStyle = rgba('255,240,210', 0.9 * w);
          c.beginPath();
          c.moveTo(cw / 2 - 1, -ch / 2 + ch * 0.22 * w);
          c.lineTo(cw / 2 - cw * 0.22 * w, -ch / 2 + 1);
          c.lineTo(cw / 2 - 1, -ch / 2 + 1);
          c.fill();
          glow(c, cw / 2 - 4, -ch / 2 + 4, cw * 0.5, GOLD, 0.5 * w);
        }
        c.restore();
      }
    },
  };
}

// ---------- q23 голова и сердце ----------

const HEAD: [number, number][] = [[0.1, -0.95], [0.5, -0.8], [0.68, -0.35], [0.6, 0.1], [0.78, 0.3], [0.55, 0.42], [0.5, 0.75], [0.05, 0.85], [-0.2, 0.5], [-0.55, 0.3], [-0.65, -0.3], [-0.4, -0.8]];
const HEART: [number, number][] = [[0, -0.4], [0.35, -0.82], [0.8, -0.65], [0.85, -0.15], [0.45, 0.35], [0, 0.82], [-0.45, 0.35], [-0.85, -0.15], [-0.8, -0.65], [-0.35, -0.82]];

function headHeart(): Scene {
  const flow = new Parts(90);
  const bal = new Spring(0.5, 0.5, 20, 7);
  let beat = 0, acc = 0;
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt } = v;
      const val = typeof v.d.v === 'number' ? v.d.v / 100 : 0.5;
      bal.to = val;
      const b = bal.step(dt);
      sky(v, v.low ? 12 : 22, 23, 0.45);
      const hx = cx - R * 0.62, rx = cx + R * 0.62, s = R * 0.42;
      // сердце бьётся чаще, когда весы ближе к нему
      const rate = 0.9 + b * 1.6;
      beat += dt * rate;
      const pulse = v.still ? 0 : Math.max(0, Math.sin(beat * TAU)) ** 6;
      const hs = s * (1 + pulse * 0.08 * (0.4 + b));
      const draw = (pts: [number, number][], x: number, y: number, sc: number, rgb: string, a: number) => {
        glowStroke(c, () => {
          pts.forEach(([px, py], i) => (i ? c.lineTo(x + px * sc, y + py * sc) : c.moveTo(x + px * sc, y + py * sc)));
          c.closePath();
        }, 1.2, rgb, a * 0.55);
        pts.forEach(([px, py], i) => dot(c, x + px * sc, y + py * sc, 1.4 + (i % 3 === 0 ? 0.8 : 0), a, rgb));
        glow(c, x, y, sc * 1.4, rgb, a * 0.16);
      };
      draw(HEAD, hx, cy, s, LILAC, 0.45 + 0.55 * (1 - b));
      draw(HEART, rx, cy + s * 0.05, hs, ROSE, 0.45 + 0.55 * b + pulse * 0.3);
      // свет течёт к тому, кто сейчас решает
      if (!v.still) {
        acc += dt * (v.low ? 16 : 30);
        while (acc > 1) {
          acc--;
          const toHeart = Math.random() < b;
          const [fx, tx] = toHeart ? [hx, rx] : [rx, hx];
          flow.add({ x: fx, y: cy + rnd(-s * 0.3, s * 0.3), vx: (tx - fx) / 1.6, vy: 0, max: 1.6, r: rnd(1, 2.2), rgb: toHeart ? PEACH : MINT, rot: rnd(0, TAU) });
        }
      }
      flow.step(dt);
      for (const p of flow.list) {
        const u = p.life / p.max;
        dot(c, p.x, p.y + Math.sin(u * Math.PI) * -R * 0.28 + Math.sin(p.rot + u * 6) * 4, p.r, Parts.fade(p) * 0.8, p.rgb);
      }
      void t;
    },
  };
}

// ---------- q24 слова-планеты ----------

function planets(): Scene {
  const opts = QUESTIONS[23].options!;
  const mode = opts.map(() => new Spring(0, 0, 14, 6));
  const ang = opts.map((_, i) => new Spring((i / opts.length) * TAU, (i / opts.length) * TAU, 10, 5));
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, w } = v;
      const chosen = Array.isArray(v.d.v) ? v.d.v : [];
      sky(v, v.low ? 14 : 26, 24, 0.5);
      const fs = clamp(R * 0.1, 10, 14);
      c.font = `500 ${fs}px Golos, system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const mx = cx, my = cy + R * 0.3, mrx = Math.min(R * 1.25, w * 0.5 - 50), mry = R * 0.36;
      const sx = cx, sy = cy - R * 0.5, srx = R * 0.6, sry = R * 0.2;
      const rest = opts.filter((o) => !chosen.includes(o));
      const spin = v.still ? 0 : t * 0.06;
      // большая система: солнце и орбита
      c.strokeStyle = rgba(LILAC, 0.25);
      c.lineWidth = 1;
      c.beginPath();
      c.ellipse(mx, my, mrx, mry, 0, 0, TAU);
      c.stroke();
      glow(c, mx, my, R * 0.3, GOLD, 0.35);
      dot(c, mx, my, R * 0.05, 0.9, GOLD);
      // своя система для трёх выбранных
      const own = clamp(chosen.length / 3);
      c.strokeStyle = rgba(PEACH, 0.35 * own);
      c.beginPath();
      c.ellipse(sx, sy, srx, sry, 0, 0, TAU);
      c.stroke();
      glow(c, sx, sy, R * 0.22 * (0.4 + own), ROSE, 0.15 + 0.35 * own);
      dot(c, sx, sy, R * 0.03 * (0.6 + own), 0.3 + 0.6 * own, PEACH);
      const items = opts.map((o, i) => {
        const ci = chosen.indexOf(o);
        const m = mode[i];
        m.to = ci >= 0 ? 1 : 0;
        const k = m.step(dt);
        const slot = ci >= 0 ? (ci / 3) * TAU - Math.PI / 2 : (rest.indexOf(o) / Math.max(1, rest.length)) * TAU;
        const a = ang[i];
        // кратчайший путь к своему месту на орбите
        let d = slot + spin * (ci >= 0 ? 3 : 1) - a.x;
        d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
        a.to = a.x + d;
        const th = a.step(dt);
        const x = lerp(mx + Math.cos(th) * mrx, sx + Math.cos(th) * srx, k);
        const y = lerp(my + Math.sin(th) * mry, sy + Math.sin(th) * sry, k);
        const depth = Math.sin(th);
        return { o, x, y, k, depth, i };
      });
      items.sort((a, b) => a.depth - b.depth);
      for (const it of items) {
        const pr = R * (0.045 + 0.02 * it.k) * (0.85 + 0.15 * it.depth);
        const col = it.k > 0.5 ? PEACH : [MINT, LILAC, CREAM][it.i % 3];
        glow(c, it.x, it.y, pr * 3, col, 0.25 + 0.3 * it.k);
        c.fillStyle = rgba(col, 0.95);
        c.beginPath();
        c.arc(it.x, it.y, pr, 0, TAU);
        c.fill();
        c.fillStyle = rgba('20,16,50', 0.35);
        c.beginPath();
        c.arc(it.x + pr * 0.35, it.y + pr * 0.2, pr * 0.8, 0, TAU);
        c.fill();
        c.fillStyle = rgba(CREAM, 0.5 + 0.45 * it.k + 0.1 * it.depth);
        c.fillText(it.o, it.x, it.y + pr + fs * 0.75);
      }
    },
  };
}

// ---------- q25 силуэт и тень другой формы ----------

const N25 = 72;
function figure(): [number, number][] {
  const inside = (x: number, y: number) => {
    if (Math.hypot(x, y + 0.6) < 0.22) return true;
    if (y > -0.42 && y < -0.34 && Math.abs(x) < 0.08) return true;
    if (y >= -0.36 && y <= 0.62) {
      // плечи, талия, юбка
      const half = y < -0.05 ? lerp(0.24, 0.15, (y + 0.36) / 0.31) : lerp(0.15, 0.44, ((y + 0.05) / 0.67) ** 0.8);
      return Math.abs(x) < half;
    }
    return false;
  };
  const pts: [number, number][] = [];
  for (let i = 0; i < N25; i++) {
    const th = (i / N25) * TAU;
    let r = 1.2;
    while (r > 0 && !inside(Math.cos(th) * r, Math.sin(th) * r)) r -= 0.01;
    pts.push([Math.cos(th) * r, Math.sin(th) * r]);
  }
  return pts;
}

function shadow(): Scene {
  const me = figure();
  const other = me.map((_, i) => {
    const th = (i / N25) * TAU;
    const r = 0.62 + 0.22 * Math.sin(th * 5 + 0.6) + 0.06 * Math.sin(th * 13);
    return [Math.cos(th) * r * 1.1, Math.sin(th) * r] as [number, number];
  });
  const k = new Spring(0, 0, 10, 6);
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, e } = v;
      k.to = clamp(len(v) / 160) * 0.92 + (len(v) > 0 ? 0.04 : 0);
      const m = clamp(k.step(dt));
      const s = R * 0.62;
      // стена и пол
      const wg = c.createLinearGradient(0, cy - R, 0, cy + R * 0.55);
      wg.addColorStop(0, rgba('60,52,120', 0));
      wg.addColorStop(1, rgba('80,66,140', 0.5));
      c.fillStyle = wg;
      c.fillRect(cx - R * 1.2, cy - R, R * 2.4, R * 1.55);
      // лампа слева
      const lx = cx - R * 1.05, ly = cy - R * 0.1;
      glow(c, lx, ly, R * 0.9, GOLD, 0.4 + e * 0.1);
      dot(c, lx, ly, 3, 0.9, GOLD);
      // тень на стене: сначала чужая форма, потом всё больше похожа на неё саму
      const sx = cx + R * 0.48, sy = cy - R * 0.06, sc = s * 1.18;
      const wob = v.still ? 0 : 1 - m;
      c.fillStyle = rgba('22,16,56', 0.62);
      c.beginPath();
      for (let i = 0; i < N25; i++) {
        const [ax, ay] = other[i], [bx, by] = me[i];
        const j = Math.sin(t * 1.3 + i * 0.7) * 0.025 * wob;
        const x = sx + lerp(ax, bx, m) * sc * (1 + j), y = sy + lerp(ay, by, m) * sc * (1 + j);
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.closePath();
      c.fill();
      // она сама: тёплый силуэт с ободком света
      const fx = cx - R * 0.32, fy = cy + R * 0.02;
      c.fillStyle = rgba('255,214,190', 0.92);
      c.beginPath();
      me.forEach(([x, y], i) => (i ? c.lineTo(fx + x * s, fy + y * s) : c.moveTo(fx + x * s, fy + y * s)));
      c.closePath();
      c.fill();
      glowStroke(c, () => {
        me.forEach(([x, y], i) => (i ? c.lineTo(fx + x * s, fy + y * s) : c.moveTo(fx + x * s, fy + y * s)));
        c.closePath();
      }, 1, PEACH, 0.5);
      c.fillStyle = rgba('40,30,80', 0.6);
      c.fillRect(cx - R * 1.2, fy + s * 0.62, R * 2.4, 1.2);
      if (m > 0.85) spark(c, sx, sy - sc * 0.62, R * 0.06, (m - 0.85) * 5, CREAM, t * 0.4);
    },
  };
}

// ---------- q26 музыкальная шкатулка ----------

function musicBox(): Scene {
  const speed = new Spring(0, 0, 8, 4);
  const notes = new Parts(40);
  let turn = 0, acc = 0;
  return {
    draw(v) {
      const { c, cx, cy, R, dt, e } = v;
      speed.to = clamp(e * 1.2 + (len(v) > 0 ? 0.08 : 0));
      const sp = Math.max(0, speed.step(dt));
      turn += dt * sp * 3;
      const bw = R * 1.1, bh = R * 0.42, bd = R * 0.3;
      const x0 = cx - bw / 2, y0 = cy + R * 0.12;
      // корпус шкатулки: перед, верх, открытая крышка
      c.fillStyle = '#7a4a5e';
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x0 + bd * 0.6, y0 - bd * 0.5);
      c.lineTo(x0 + bw + bd * 0.6, y0 - bd * 0.5);
      c.lineTo(x0 + bw, y0);
      c.fill();
      c.fillStyle = rgba('255,210,160', 0.35 + 0.4 * sp);
      c.beginPath();
      c.moveTo(x0 + 6, y0 - 2);
      c.lineTo(x0 + bd * 0.6 + 4, y0 - bd * 0.5 + 3);
      c.lineTo(x0 + bw + bd * 0.6 - 6, y0 - bd * 0.5 + 3);
      c.lineTo(x0 + bw - 4, y0 - 2);
      c.fill();
      // крышка откинута назад
      c.fillStyle = '#5e3448';
      c.beginPath();
      c.moveTo(x0 + bd * 0.6, y0 - bd * 0.5);
      c.lineTo(x0 + bd * 0.6 + bd * 0.2, y0 - bd * 0.5 - bh * 1.15);
      c.lineTo(x0 + bw + bd * 0.8, y0 - bd * 0.5 - bh * 1.15);
      c.lineTo(x0 + bw + bd * 0.6, y0 - bd * 0.5);
      c.fill();
      c.strokeStyle = rgba(GOLD, 0.6);
      c.lineWidth = 1.2;
      c.strokeRect(x0 + bd * 0.75, y0 - bd * 0.5 - bh * 1.05, bw - bd * 0.1, bh * 0.95);
      const fg = c.createLinearGradient(0, y0, 0, y0 + bh);
      fg.addColorStop(0, '#9a5e72');
      fg.addColorStop(1, '#6a3a50');
      c.fillStyle = fg;
      c.fillRect(x0, y0, bw, bh);
      c.strokeStyle = rgba(GOLD, 0.7);
      c.strokeRect(x0 + 5, y0 + 5, bw - 10, bh - 10);
      // ключик сбоку вращается
      const kx = x0 + bw + 6, ky = y0 + bh * 0.5;
      c.save();
      c.translate(kx, ky);
      c.fillStyle = rgba(GOLD, 0.9);
      c.fillRect(0, -2, R * 0.08, 4);
      c.translate(R * 0.1, 0);
      const kw = Math.abs(Math.cos(turn * 1.5));
      c.beginPath();
      c.ellipse(0, -R * 0.05, R * 0.035, R * 0.05 * 1, 0, 0, TAU);
      c.ellipse(0, R * 0.05, R * 0.035, R * 0.05, 0, 0, TAU);
      c.globalAlpha = 0.5 + 0.5 * kw;
      c.fill();
      c.globalAlpha = 1;
      c.restore();
      // фигурка-звезда на шпинделе кружится
      const fx = x0 + bw / 2 + bd * 0.3, fy = y0 - bd * 0.25;
      c.fillStyle = rgba(GOLD, 0.8);
      c.fillRect(fx - 1, fy - R * 0.3, 2, R * 0.3);
      c.save();
      c.translate(fx, fy - R * 0.42);
      c.scale(Math.cos(turn), 1);
      c.fillStyle = rgba('255,236,200', 1);
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? R * 0.06 : R * 0.15, a = (i / 10) * TAU - Math.PI / 2;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.fill();
      c.restore();
      glow(c, fx, fy - R * 0.42, R * 0.4, GOLD, 0.2 + 0.4 * sp);
      // ноты поднимаются, пока шкатулка играет
      if (!v.still) {
        acc += dt * sp * 4;
        while (acc > 1) {
          acc--;
          notes.add({ x: fx + rnd(-bw * 0.3, bw * 0.3), y: fy, vx: rnd(-8, 8), vy: rnd(-34, -22), max: rnd(1.8, 2.6), r: rnd(3, 5), rgb: [ROSE, LILAC, PEACH][Math.floor(rnd(0, 3))], rot: rnd(0, TAU) });
        }
      }
      notes.step(dt);
      for (const p of notes.list) {
        const a = Parts.fade(p), x = p.x + Math.sin(p.life * 3 + p.rot) * 6;
        glow(c, x, p.y, p.r * 3, p.rgb, a * 0.5);
        c.fillStyle = rgba(CREAM, a);
        c.beginPath();
        c.ellipse(x, p.y, p.r, p.r * 0.75, -0.4, 0, TAU);
        c.fill();
        c.fillRect(x + p.r * 0.8, p.y - p.r * 3, 1.3, p.r * 3);
      }
    },
  };
}

// ---------- q27 луна смеётся ----------

function moonLaugh(): Scene {
  const mood = new Spring(0, 0, 12, 6);
  const fall = new Parts(60);
  let acc = 0;
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt, e } = v;
      const L = len(v);
      mood.to = L === 0 ? 0 : L < 14 ? 0.5 : 1;
      const md = mood.step(dt);
      const laugh = clamp((md - 0.55) / 0.45);
      sky(v, v.low ? 16 : 30, 27);
      const shake = v.still ? 0 : laugh * Math.sin(t * 18) * R * 0.012 * (0.5 + e);
      const mx = cx + shake, my = cy - R * 0.08 + Math.abs(shake) * 0.5, r = R * 0.55;
      glow(c, mx, my, r * 2.1, GOLD, 0.3 + 0.15 * laugh);
      const g = c.createRadialGradient(mx - r * 0.3, my - r * 0.3, r * 0.1, mx, my, r);
      g.addColorStop(0, '#fff6dc');
      g.addColorStop(1, '#f0d9a0');
      c.fillStyle = g;
      c.beginPath();
      c.arc(mx, my, r, 0, TAU);
      c.fill();
      c.fillStyle = rgba('200,170,120', 0.25);
      for (const [a, b, rr] of [[-0.4, -0.35, 0.12], [0.35, 0.3, 0.09], [0.2, -0.5, 0.07], [-0.5, 0.4, 0.08]]) {
        c.beginPath();
        c.arc(mx + a * r, my + b * r, rr * r, 0, TAU);
        c.fill();
      }
      // лицо: спокойное, улыбка, смех с зажмуренными глазами
      c.strokeStyle = rgba('110,80,70', 0.85);
      c.lineWidth = Math.max(1.6, r * 0.04);
      c.lineCap = 'round';
      for (const sx of [-1, 1]) {
        const ex = mx + sx * r * 0.3, ey = my - r * 0.12;
        c.beginPath();
        if (laugh > 0.5) c.arc(ex, ey + r * 0.05, r * 0.1, Math.PI * 1.15, Math.PI * 1.85);
        else c.arc(ex, ey, r * 0.09, Math.PI * 0.1, Math.PI * 0.9);
        c.stroke();
      }
      const smile = Math.min(1, md * 2);
      c.beginPath();
      if (laugh > 0.05) {
        c.fillStyle = rgba('140,70,80', 0.8);
        c.moveTo(mx - r * 0.26, my + r * 0.2);
        c.quadraticCurveTo(mx, my + r * 0.2 + r * 0.42 * laugh * (0.85 + 0.15 * Math.sin(t * 16)), mx + r * 0.26, my + r * 0.2);
        c.closePath();
        c.fill();
        c.stroke();
      } else {
        c.moveTo(mx - r * 0.22, my + r * 0.24);
        c.quadraticCurveTo(mx, my + r * 0.24 + r * 0.2 * smile, mx + r * 0.22, my + r * 0.24);
        c.stroke();
      }
      glow(c, mx - r * 0.45, my + r * 0.18, r * 0.16, ROSE, 0.3 * smile);
      glow(c, mx + r * 0.45, my + r * 0.18, r * 0.16, ROSE, 0.3 * smile);
      // от смеха сыплются звёзды
      if (!v.still && laugh > 0.3) {
        acc += dt * (3 + e * 10) * laugh;
        while (acc > 1) {
          acc--;
          const a = rnd(0.2, Math.PI - 0.2);
          fall.add({ x: mx + Math.cos(a) * r, y: my + Math.sin(a) * r * 0.6, vx: Math.cos(a) * rnd(10, 30), vy: rnd(-30, 0), max: rnd(1.6, 2.4), r: rnd(R * 0.03, R * 0.05), rot: rnd(0, TAU), vr: rnd(-2, 2), rgb: [GOLD, CREAM, PEACH][Math.floor(rnd(0, 3))] });
        }
      }
      fall.step(dt, 60, 0.4);
      for (const p of fall.list) spark(c, p.x, p.y, p.r, Parts.fade(p), p.rgb, p.rot);
    },
  };
}

// ---------- q28 две кошки ----------

function catShape(c: CanvasRenderingContext2D, x: number, y: number, s: number, dir: number, step: number, fill: string | CanvasGradient): void {
  c.save();
  c.translate(x, y);
  c.scale(dir, 1);
  c.fillStyle = fill;
  c.strokeStyle = fill;
  c.lineCap = 'round';
  // лапы
  c.lineWidth = s * 0.1;
  for (const [lx, ph] of [[-0.32, 0], [-0.22, Math.PI], [0.24, Math.PI], [0.34, 0]] as const) {
    const sw = Math.sin(step + ph) * s * 0.08;
    c.beginPath();
    c.moveTo(lx * s, -s * 0.3);
    c.lineTo(lx * s + sw, 0);
    c.stroke();
  }
  c.beginPath();
  c.ellipse(0, -s * 0.42, s * 0.46, s * 0.2, 0, 0, TAU);
  c.fill();
  c.beginPath();
  c.arc(s * 0.48, -s * 0.66, s * 0.17, 0, TAU);
  c.fill();
  c.beginPath();
  c.moveTo(s * 0.36, -s * 0.74);
  c.lineTo(s * 0.4, -s * 0.94);
  c.lineTo(s * 0.5, -s * 0.8);
  c.moveTo(s * 0.5, -s * 0.8);
  c.lineTo(s * 0.62, -s * 0.94);
  c.lineTo(s * 0.64, -s * 0.72);
  c.fill();
  // хвост
  c.lineWidth = s * 0.08;
  c.beginPath();
  c.moveTo(-s * 0.42, -s * 0.48);
  c.quadraticCurveTo(-s * 0.75, -s * 0.5 + Math.sin(step * 0.5) * s * 0.06, -s * 0.66, -s * 0.9);
  c.stroke();
  c.restore();
}

function twoCats(): Scene {
  const near = new Spring(0, 0, 8, 5);
  let step = 0;
  return {
    draw(v) {
      const { c, cx, cy, R, t, dt } = v;
      near.to = clamp(len(v) / 140);
      const prev = near.x;
      const k = clamp(near.step(dt));
      step += Math.abs(k - prev) * 60;
      sky(v, v.low ? 12 : 22, 28, 0.5);
      const s = R * 0.48, gy = cy + R * 0.42;
      c.fillStyle = rgba('40,32,90', 0.5);
      c.fillRect(cx - R * 1.2, gy, R * 2.4, 1.5);
      const gap = lerp(R * 1.05, 0, k);
      const one = clamp((k - 0.9) / 0.1);
      if (one < 1) {
        catShape(c, cx - gap - s * 0.1, gy, s, 1, step, rgba('250,240,232', 0.95 * (1 - one)));
        catShape(c, cx + gap + s * 0.1, gy, s, -1, step + 1, rgba('34,26,64', 0.95 * (1 - one)));
        c.fillStyle = rgba(MINT, 0.9 * (1 - one));
        c.beginPath();
        c.arc(cx - gap - s * 0.1 + s * 0.54, gy - s * 0.68, 1.6, 0, TAU);
        c.arc(cx + gap + s * 0.1 - s * 0.54, gy - s * 0.68, 1.6, 0, TAU);
        c.fill();
      }
      if (one > 0) {
        // одна кошка, светлая и тёмная сразу
        const g = c.createLinearGradient(cx - s * 0.6, 0, cx + s * 0.6, 0);
        g.addColorStop(0.45, rgba('250,240,232', one));
        g.addColorStop(0.55, rgba('34,26,64', one));
        catShape(c, cx - s * 0.06, gy, s * 1.08, 1, step, g);
        glow(c, cx, gy - s * 0.5, R * 0.8, LILAC, 0.3 * one);
        spark(c, cx + s * 0.46, gy - s * 1.15, R * 0.05, one * (0.6 + 0.4 * Math.sin(t * 2)), GOLD, t * 0.3);
      }
      glowE(c, cx, gy + 2, R * (0.4 + 0.5 * k), R * 0.06, LILAC, 0.25);
    },
  };
}

export default {
  q22: cards,
  q23: headHeart,
  q24: planets,
  q25: shadow,
  q26: musicBox,
  q27: moonLaugh,
  q28: twoCats,
};
