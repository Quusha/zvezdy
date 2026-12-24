// Рисунки двенадцати секретов: как каждый выглядит в покое и что делает, когда его коснулись.

import { bridgeRun, chime, chord, dombra, drip, hoot, sprinkle, tink } from '../audio';
import { bridgeLights } from '../scene';
import { CREAM, GOLD, LILAC, MINT, PEACH, ROSE, TAU, clamp, dot, glow, glowStroke, hash, lerp, mixRgb, rgba, smooth, spark } from '../vig/kit';

type C = CanvasRenderingContext2D;
export interface Spot {
  x: number;
  y: number;
  s: number;
  W: number;
  H: number;
  strip: { x0: number; x1: number; y0: number; y1: number };
  a: { x: number; y: number; r: number; w: number } | null;
  /** привязки нет, секрет рисует себя сам */
  spare: boolean;
}
export interface Art {
  id: string;
  world: number;
  /** имя для скринридера */
  name: string;
  /** сторона рисунка в пикселях; кнопка по умолчанию 0.7 от неё, но не меньше 48 */
  size: number;
  hit?: number;
  /** место в полосе неба (0..1) на телефоне и на широком экране */
  phone: [number, number];
  wide: [number, number];
  /** прижат к левому краю экрана */
  edge?: boolean;
  /** привязан к точке мира, своего рисунка в покое нет */
  anchor?: 'moon' | 'bridge';
  first?: boolean;
  dur: number;
  /** поза для уменьшенного движения, 0..1 */
  pose?: number;
  sound(): void;
  /** рисунок на своём холсте, центр в нуле; r: -1 покой, 0..1 ход сценки */
  draw(c: C, t: number, r: number, o: { spot: Spot; known: boolean; nudge: number }): void;
  /** часть сценки на всём небе */
  sky?(c: C, r: number, sec: number, o: Spot): void;
}

/** Куда лететь: к середине свободной полосы. */
const inward = (o: Spot) => (o.x < (o.strip.x0 + o.strip.x1) / 2 ? 1 : -1);
const span = (o: Spot) => o.strip.x1 - o.strip.x0;

/** Замкнутый полёт с петлёй: начинается и кончается на своём месте. */
function loop(o: Spot, u: number, curls: number, tall: number): [number, number] {
  const L = Math.min(span(o) * 0.72, 420), h = Math.min(tall, (o.strip.y1 - o.strip.y0) * 0.3), d = inward(o);
  const k = TAU * u, e = Math.sin(Math.PI * u);
  return [
    o.x + d * (L * (1 - Math.cos(k)) * 0.5 + Math.sin(k * curls) * 30 * e),
    o.y + h * (1 - Math.cos(k)) * 0.35 + Math.sin(k) * h * 0.6 + (1 - Math.cos(k * curls)) * 20 * e,
  ];
}

function star5(c: C, r: number, soft = 0.5): void {
  c.beginPath();
  for (let i = 0; i <= 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? r * soft : r;
    c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  c.closePath();
}

/** Звезда-шутница с глазками. */
function joker(c: C, x: number, y: number, r: number, rot: number, open: number, sx = 1): void {
  glow(c, x, y, r * 3, GOLD, 0.5);
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(1 / sx, sx);
  c.lineJoin = 'round';
  c.fillStyle = c.strokeStyle = 'rgb(255,226,138)';
  c.lineWidth = r * 0.36;
  star5(c, r, 0.56);
  c.fill();
  c.stroke();
  c.fillStyle = 'rgb(74,48,60)';
  for (const e of [-1, 1]) {
    c.beginPath();
    c.ellipse(e * r * 0.27, -r * 0.02, r * 0.1, r * 0.17 * Math.max(0.12, open), 0, 0, TAU);
    c.fill();
  }
  c.strokeStyle = 'rgb(74,48,60)';
  c.lineWidth = r * 0.09;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(0, r * 0.2, r * 0.2, 0.25, Math.PI - 0.25);
  c.stroke();
  c.restore();
}

const horses = new Map<string, HTMLCanvasElement>();
/** Лошадь на скаку. Рисуется один раз на цвет: полупрозрачные ноги иначе накладывались бы на тело. */
function horseShape(rgb: string): HTMLCanvasElement {
  let cv = horses.get(rgb);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = 330;
  cv.height = 210;
  const c = cv.getContext('2d')!;
  c.scale(3, 3);
  c.fillStyle = c.strokeStyle = `rgb(${rgb})`;
  c.lineCap = c.lineJoin = 'round';
  // круп, спина, крутая шея, вытянутая голова, грудь, подтянутый живот
  c.fill(new Path2D('M29 30 C33 23 42 24 50 26 C57 27 62 23 66 17 C69 12 73 9 77 8 L78 4 L81 8 C84 10 87 15 91 19 C93 21 92 24 89 24 C86 24 83 21 80 20 C77 21 75 25 74 30 C73 37 69 42 62 43 C55 43 50 40 44 40 C39 42 33 43 30 39 C27 36 27 33 29 30 Z'));
  const leg = (w: number, d: string) => {
    c.lineWidth = w;
    c.stroke(new Path2D(d));
  };
  leg(6, 'M33 36 L27 43');
  leg(2.7, 'M27 43 L18 45 L9 53 M9 53 L6 53');
  leg(5.5, 'M37 38 L36 46');
  leg(2.7, 'M36 46 L26 51 L20 59 M20 59 L17 59.5');
  leg(4.6, 'M67 37 L77 39');
  leg(2.5, 'M77 39 L87 39 L96 45 M96 45 L98 47');
  leg(4.4, 'M64 39 L71 46');
  leg(2.5, 'M71 46 L80 50 L76 57 M76 57 L78 59');
  // хвост и грива летят назад
  c.fill(new Path2D('M30 29 C22 22 13 24 3 31 C11 28 16 30 20 32 C14 33 10 36 7 40 C16 36 24 37 30 35 Z'));
  c.fill(new Path2D('M78 8 C70 4 64 6 57 12 C62 11 64 12 65 13 C59 14 55 17 51 22 C57 20 60 21 62 23 C67 20 70 14 78 8 Z'));
  horses.set(rgb, cv);
  return cv;
}
function horse(c: C, x: number, y: number, k: number, flip: number, rgb: string, a: number): void {
  if (a <= 0.004) return;
  c.save();
  c.translate(x, y);
  c.scale(k * flip * 0.6, k * 0.6);
  c.globalAlpha *= clamp(a);
  c.drawImage(horseShape(rgb), -52, -32, 110, 70);
  c.restore();
}

/** Кружевная снежинка: grow 0..1 дорисовывает ветви. */
function lace(c: C, R: number, grow: number, a: number, fine: number): void {
  c.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    c.save();
    c.rotate((i * Math.PI) / 3);
    c.strokeStyle = rgba('226,240,255', a);
    c.lineWidth = Math.max(1, R * 0.028);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -R * grow);
    for (let j = 1; j <= fine; j++) {
      const at = j / (fine + 0.6);
      const g = clamp((grow - at) * 4);
      if (g <= 0) continue;
      const len = R * 0.34 * (1 - at * 0.55) * g;
      for (const s of [-1, 1]) {
        c.moveTo(0, -R * at);
        c.lineTo(s * len * 0.86, -R * at - len * 0.6);
      }
    }
    c.stroke();
    c.restore();
  }
}

function owl(c: C, t: number, r: number): void {
  const wake = r < 0 ? 0 : smooth(0, 0.1, r) * (1 - smooth(0.86, 1, r));
  const breathe = Math.sin(t * 1.5) * 0.7;
  const turn = r < 0 ? 0 : Math.sin(smooth(0.16, 0.8, r) * TAU) * 0.42;
  const flap = r < 0 ? 0 : Math.max(0, Math.sin(clamp((r - 0.1) * 5) * Math.PI)) * 0.9;
  // ветка от края экрана, на ней снег
  c.lineCap = 'round';
  c.strokeStyle = 'rgb(30,24,48)';
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(-62, 40);
  c.quadraticCurveTo(-10, 28, 40, 34);
  c.stroke();
  c.lineWidth = 3.5;
  c.beginPath();
  c.moveTo(18, 32);
  c.lineTo(42, 20);
  c.moveTo(-34, 33);
  c.lineTo(-24, 46);
  c.stroke();
  c.strokeStyle = 'rgba(232,240,255,0.92)';
  c.lineWidth = 4.5;
  c.beginPath();
  c.moveTo(-62, 35.5);
  c.quadraticCurveTo(-10, 23.5, 38, 30);
  c.stroke();
  // тело
  const body = c.createLinearGradient(-20, -26, 18, 30);
  body.addColorStop(0, 'rgb(176,160,196)');
  body.addColorStop(1, 'rgb(92,78,124)');
  for (const s of [-1, 1]) {
    c.save();
    c.translate(s * 15, -2);
    c.rotate(-s * (0.12 + flap));
    c.fillStyle = 'rgb(108,94,142)';
    c.beginPath();
    c.ellipse(s * 2, 13, 7.5, 18, 0, 0, TAU);
    c.fill();
    c.restore();
  }
  c.fillStyle = body;
  c.beginPath();
  c.ellipse(0, 7, 18 + breathe * 0.4, 23 + breathe, 0, 0, TAU);
  c.fill();
  c.strokeStyle = 'rgba(238,230,250,0.75)';
  c.lineWidth = 1.5;
  for (let row = 0; row < 3; row++) for (let i = -1; i <= 1; i++) {
    if (row === 2 && i) continue;
    c.beginPath();
    c.arc(i * 8 + (row % 2) * 0, 9 + row * 6, 3, 0.2, Math.PI - 0.2);
    c.stroke();
  }
  // голова: сперва дремлет, наклонившись, потом крутит ею
  c.save();
  c.translate(turn * 5, -13 + (1 - wake) * 2.5);
  c.rotate(turn + (1 - wake) * 0.14);
  c.fillStyle = 'rgb(158,142,182)';
  c.beginPath();
  c.moveTo(-17, -4);
  c.lineTo(-17, -19);
  c.quadraticCurveTo(-9, -12, 0, -12);
  c.quadraticCurveTo(9, -12, 17, -19);
  c.lineTo(17, -4);
  c.quadraticCurveTo(17, 13, 0, 13);
  c.quadraticCurveTo(-17, 13, -17, -4);
  c.fill();
  const blink = r > 0.52 && r < 0.57 ? 0.1 : 1;
  for (const s of [-1, 1]) {
    c.fillStyle = 'rgb(226,218,240)';
    c.beginPath();
    c.arc(s * 7.6, -1, 7.6, 0, TAU);
    c.fill();
    if (wake > 0.05) {
      c.fillStyle = 'rgb(255,206,96)';
      c.beginPath();
      c.ellipse(s * 7.6, -1, 5.6, 5.6 * wake * blink, 0, 0, TAU);
      c.fill();
      c.fillStyle = 'rgb(38,26,52)';
      c.beginPath();
      c.ellipse(s * 7.6 + turn * 3, -1, 2.9, 2.9 * wake * blink, 0, 0, TAU);
      c.fill();
      if (blink === 1) {
        c.fillStyle = '#fff';
        c.fillRect(s * 7.6 + turn * 3 - 2, -3.4, 1.7, 1.7);
      }
    } else {
      c.strokeStyle = 'rgb(82,68,108)';
      c.lineWidth = 1.7;
      c.beginPath();
      c.arc(s * 7.6, -2, 4.2, 0.35, Math.PI - 0.35);
      c.stroke();
    }
  }
  c.fillStyle = 'rgb(240,176,110)';
  c.beginPath();
  c.moveTo(-2.8, 2);
  c.lineTo(2.8, 2);
  c.lineTo(0, 7.5);
  c.fill();
  c.restore();
  // коготки
  c.strokeStyle = 'rgb(240,176,110)';
  c.lineWidth = 2.4;
  for (const x of [-9, -5, 5, 9]) {
    c.beginPath();
    c.moveTo(x, 27);
    c.lineTo(x, 31.5);
    c.stroke();
  }
  // снег осыпается с ветки
  if (r > 0.05) for (let i = 0; i < 14; i++) {
    const k = (r - 0.06 - hash(i) * 0.16) * 2.4;
    if (k > 0 && k < 1) dot(c, -46 + hash(i + 9) * 84, 34 + k * k * 34, 1.3, (1 - k) * 0.9, '226,238,255');
  }
}

/** Бумажный фонарь с лошадками, как в старой игрушке: внутри горит, тени бегут по кругу. */
function lamp(c: C, t: number, lit: number, sway: number): void {
  c.save();
  c.translate(0, -58);
  c.rotate(sway);
  c.strokeStyle = 'rgba(255,226,190,0.5)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, 30);
  c.stroke();
  spark(c, 0, 1, 5, 0.7, GOLD);
  c.translate(0, 60);
  glow(c, 0, 0, 58, PEACH, 0.6 * lit);
  const g = c.createLinearGradient(0, -26, 0, 26);
  g.addColorStop(0, mixRgbCss('96,58,84', '255,186,118', lit));
  g.addColorStop(0.55, mixRgbCss('122,74,98', '255,226,160', lit));
  g.addColorStop(1, mixRgbCss('86,50,80', '255,168,112', lit));
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-17, -26);
  c.quadraticCurveTo(-29, 0, -17, 26);
  c.lineTo(17, 26);
  c.quadraticCurveTo(29, 0, 17, -26);
  c.closePath();
  c.fill();
  c.save();
  c.clip();
  for (let i = 0; i < 4; i++) {
    const a = t * 1.1 * lit + (i * TAU) / 4, z = Math.cos(a);
    // задние тени бледнее: бумага просвечивает
    horse(c, Math.sin(a) * 25, 3 + Math.sin(t * 7 + i * 2) * 1.2 * lit, 0.44, z > 0 ? 1 : -1, '92,40,58', (z > 0 ? 0.75 : 0.2) * (0.35 + 0.65 * lit));
  }
  c.restore();
  c.fillStyle = 'rgb(74,40,66)';
  c.fillRect(-19, -30, 38, 5);
  c.fillRect(-19, 25, 38, 5);
  c.strokeStyle = 'rgba(255,200,150,0.7)';
  c.lineWidth = 1.2;
  for (const x of [-10, 0, 10]) {
    c.beginPath();
    c.moveTo(x, 30);
    c.lineTo(x + Math.sin(t * 1.6 + x) * 1.4, 40);
    c.stroke();
  }
  c.restore();
}
const mixRgbCss = (a: string, b: string, k: number) => `rgb(${mixRgb(a, b, k)})`;

/** Жар-птица; flap: взмах, k: размер. Перья цвета углей, по краям искры. */
function firebird(c: C, x: number, y: number, k: number, flap: number, dir: number, a: number, t: number): void {
  if (a <= 0.004) return;
  glow(c, x, y, 85 * k, PEACH, 0.55 * a);
  c.save();
  c.translate(x, y);
  c.scale(k * dir, k);
  c.globalAlpha = clamp(a);
  /** перо от корня под углом an: длина L, ширина w */
  const plume = (rx: number, ry: number, an: number, L: number, w: number, from: string, to: string) => {
    c.save();
    c.translate(rx, ry);
    c.rotate(an);
    const g = c.createLinearGradient(0, 0, L, 0);
    g.addColorStop(0, from);
    g.addColorStop(1, to);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(L * 0.5, -w, L, 0);
    c.quadraticCurveTo(L * 0.5, w, 0, 0);
    c.fill();
    c.restore();
  };
  // хвост: три длинных пера с глазками на концах
  for (let f = -1; f <= 1; f++) {
    const sway = Math.sin(t * 4 + f) * 0.1, an = Math.PI + f * 0.24 + sway;
    plume(-12, 5, an, 66 - Math.abs(f) * 8, 6, 'rgb(255,196,92)', 'rgb(222,74,92)');
    const L = 60 - Math.abs(f) * 8, ex = -12 + Math.cos(an) * L, ey = 5 + Math.sin(an) * L;
    c.fillStyle = 'rgb(255,232,150)';
    c.beginPath();
    c.arc(ex, ey, 5, 0, TAU);
    c.fill();
    c.fillStyle = 'rgb(206,58,96)';
    c.beginPath();
    c.arc(ex, ey, 2.4, 0, TAU);
    c.fill();
  }
  const wing = (rx: number, ry: number, size: number, dark: boolean) => {
    for (let i = 6; i >= 0; i--) {
      const an = -Math.PI * 0.5 * flap * 1.05 - i * 0.2 * (0.5 + 0.5 * Math.abs(flap)) * Math.sign(flap || 1) - 0.12;
      // крыло раскрывается назад, поэтому угол отсчитывается от хвоста
      plume(rx - i * 1.2, ry, Math.PI - an * 0.9 - 0.35 * i * 0.2, size * (1 - i * 0.07), 6.5, dark ? 'rgb(226,104,84)' : 'rgb(255,214,112)', dark ? 'rgb(178,48,92)' : 'rgb(236,88,86)');
    }
  };
  wing(4, -2, 46, true);
  // тело, шея и голова одной каплей
  const g = c.createLinearGradient(-16, 8, 28, -20);
  g.addColorStop(0, 'rgb(240,112,84)');
  g.addColorStop(0.5, 'rgb(255,186,92)');
  g.addColorStop(1, 'rgb(255,234,158)');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-18, 5);
  c.bezierCurveTo(-8, -7, 6, -7, 13, -13);
  c.bezierCurveTo(16, -20, 26, -22, 28, -15);
  c.lineTo(36, -12);
  c.lineTo(27, -9.5);
  c.bezierCurveTo(22, 4, 10, 14, -2, 12);
  c.bezierCurveTo(-10, 11, -14, 8, -18, 5);
  c.fill();
  c.fillStyle = 'rgb(92,24,48)';
  c.beginPath();
  c.arc(24, -14.5, 1.4, 0, TAU);
  c.fill();
  // хохолок
  c.lineCap = 'round';
  c.strokeStyle = c.fillStyle = 'rgb(255,150,96)';
  c.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    const hx = 17 - i * 4.5, hy = -29 + i * 3;
    c.beginPath();
    c.moveTo(20, -18);
    c.quadraticCurveTo(19 - i * 2, hy + 4, hx, hy);
    c.stroke();
    c.beginPath();
    c.arc(hx, hy, 1.6, 0, TAU);
    c.fill();
  }
  wing(0, 0, 54, false);
  c.restore();
}

function plane(c: C, x: number, y: number, rot: number, k: number, flip: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(k, k * flip);
  c.lineJoin = 'round';
  c.fillStyle = 'rgb(250,244,255)';
  c.beginPath();
  c.moveTo(22, 0);
  c.lineTo(-18, -13);
  c.lineTo(-9, 0);
  c.fill();
  c.fillStyle = 'rgb(196,186,226)';
  c.beginPath();
  c.moveTo(22, 0);
  c.lineTo(-9, 0);
  c.lineTo(-13, 9);
  c.fill();
  c.fillStyle = 'rgb(226,218,244)';
  c.beginPath();
  c.moveTo(22, 0);
  c.lineTo(-13, 9);
  c.lineTo(-6, 12);
  c.fill();
  c.restore();
}

/** Щука: нос в точке x, тело уходит назад. */
function pike(c: C, x: number, y: number, k: number, wave: number, wink: number): void {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  const bend = (u: number) => Math.sin(wave - u * 3.4) * 7 * u;
  const half = (u: number) => (u < 0.2 ? lerp(1.6, 10, Math.pow(u / 0.2, 0.7)) : u < 0.62 ? 11 : lerp(11, 3.4, (u - 0.62) / 0.38));
  const N = 22, L = 165;
  const g = c.createLinearGradient(0, -12, 0, 12);
  g.addColorStop(0, 'rgb(26,92,92)');
  g.addColorStop(0.55, 'rgb(74,152,132)');
  g.addColorStop(1, 'rgb(188,224,196)');
  c.fillStyle = 'rgb(34,104,100)';
  // плавники и хвост
  const fin = (u: number, s: number, h: number, w: number) => {
    const fx = -u * L, fy = bend(u) + s * half(u) * 0.8;
    c.beginPath();
    c.moveTo(fx + w * 0.4, fy);
    c.quadraticCurveTo(fx, fy + s * h, fx - w, fy + s * h * 0.8);
    c.lineTo(fx - w * 0.6, fy);
    c.fill();
  };
  fin(0.8, -1, 12, 14);
  fin(0.8, 1, 11, 13);
  fin(0.3, 1, 8, 9);
  const ty = bend(1);
  c.beginPath();
  c.moveTo(-L + 4, ty - 3);
  c.quadraticCurveTo(-L - 12, ty - 8, -L - 24, ty - 15);
  c.quadraticCurveTo(-L - 15, ty, -L - 24, ty + 15);
  c.quadraticCurveTo(-L - 12, ty + 8, -L + 4, ty + 3);
  c.fill();
  c.fillStyle = g;
  c.beginPath();
  for (let i = 0; i <= N; i++) c.lineTo((-i / N) * L, bend(i / N) - half(i / N));
  for (let i = N; i >= 0; i--) c.lineTo((-i / N) * L, bend(i / N) + half(i / N) * 0.9);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(214,240,190,0.5)';
  for (let i = 0; i < 26; i++) {
    const u = 0.24 + hash(i) * 0.62;
    c.beginPath();
    c.ellipse(-u * L, bend(u) + (hash(i + 40) - 0.6) * half(u) * 1.1, 2.6, 1.3, 0, 0, TAU);
    c.fill();
  }
  c.strokeStyle = 'rgba(16,60,64,0.8)';
  c.lineWidth = 1.3;
  c.beginPath();
  c.moveTo(-1, 1.5);
  c.quadraticCurveTo(-14, 5.5, -26, 3);
  c.stroke();
  c.fillStyle = 'rgb(255,224,130)';
  c.beginPath();
  c.ellipse(-25, -4.4, 4, 4 * (1 - wink * 0.85), 0, 0, TAU);
  c.fill();
  if (wink < 0.6) {
    c.fillStyle = 'rgb(14,40,48)';
    c.beginPath();
    c.arc(-24, -4.4, 1.9, 0, TAU);
    c.fill();
  }
  c.restore();
}

function bubble(c: C, r: number, t: number, inside: number): void {
  if (r < 1) return;
  c.save();
  c.rotate(Math.sin(t * 0.7) * 0.2);
  c.scale(1 + Math.sin(t * 2.1) * 0.025, 1 - Math.sin(t * 2.1) * 0.025);
  const g = c.createRadialGradient(0, 0, r * 0.5, 0, 0, r);
  g.addColorStop(0, 'rgba(190,255,240,0.03)');
  g.addColorStop(1, 'rgba(190,255,240,0.32)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.fill();
  c.strokeStyle = 'rgba(214,255,246,0.75)';
  c.lineWidth = 1.3;
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.85)';
  c.lineWidth = 2.4;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(0, 0, r * 0.76, Math.PI * 1.08, Math.PI * 1.36);
  c.stroke();
  c.restore();
  if (inside > 0) {
    c.save();
    c.translate(Math.sin(t * 0.9) * 2, Math.cos(t * 1.1) * 2);
    c.rotate(Math.sin(t * 0.6) * 0.4);
    c.fillStyle = rgba(GOLD, inside * 0.95);
    star5(c, r * 0.36);
    c.fill();
    c.restore();
    glow(c, 0, 0, r * 0.95, GOLD, 0.35 * inside);
  }
}

const SWAN: [number, number][] = [[-44, -20], [-33, -27], [-26, -8], [-8, 7], [20, 6], [42, -6], [6, -24]];
const SWAN_E: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [3, 6], [6, 4]];
function swan(c: C, x: number, y: number, k: number, dir: number, draw: number, fill: number, flap: number, a: number): void {
  c.save();
  c.translate(x, y);
  c.scale(k * dir, k);
  const wing = -24 - flap * 24, wx = 8 + flap * 7;
  const p = SWAN.map((q, i) => (i === 6 ? [wx, wing] : q));
  if (fill > 0) {
    c.fillStyle = rgba('250,246,255', 0.8 * fill);
    c.beginPath();
    c.moveTo(-46, -19);
    c.quadraticCurveTo(-40, -31, -31, -29);
    c.quadraticCurveTo(-22, -26, -24, -14);
    c.quadraticCurveTo(-26, -4, -12, -3);
    c.quadraticCurveTo(14, -8, 44, -8);
    c.quadraticCurveTo(28, 14, 4, 13);
    c.quadraticCurveTo(-26, 13, -31, -4);
    c.quadraticCurveTo(-33, -14, -32, -20);
    c.quadraticCurveTo(-37, -22, -46, -19);
    c.fill();
    c.fillStyle = rgba('224,214,250', 0.85 * fill);
    for (let f = 0; f < 4; f++) {
      c.beginPath();
      c.moveTo(-8 + f * 3, 0);
      c.quadraticCurveTo(wx - 14 + f * 6, wing * 0.7 + f * 4, wx + 2 + f * 8, wing + f * 7);
      c.quadraticCurveTo(wx + 14 + f * 5, wing * 0.4 + f * 5, 20 + f * 3, 2);
      c.fill();
    }
  }
  SWAN_E.forEach(([i, j], n) => {
    const g = clamp(draw * SWAN_E.length - n);
    if (g <= 0) return;
    glowStroke(c, () => {
      c.beginPath();
      c.moveTo(p[i][0], p[i][1]);
      c.lineTo(lerp(p[i][0], p[j][0], g), lerp(p[i][1], p[j][1], g));
    }, 1.1, LILAC, 0.8 * a);
  });
  p.forEach((q, i) => dot(c, q[0], q[1], i === 1 ? 2.1 : 1.6, a));
  c.restore();
}

function comet(c: C, x: number, y: number, tail: [number, number][], k: number): void {
  const cols = [CREAM, GOLD, PEACH, ROSE, LILAC, MINT];
  tail.forEach(([tx, ty], i) => {
    const u = (i + 1) / tail.length;
    dot(c, tx, ty, (3.4 - 2.8 * u) * k, (1 - u) * 0.85, cols[Math.min(5, Math.floor(u * 6))]);
  });
  spark(c, x, y, 11 * k, 1, GOLD);
  dot(c, x, y, 3.6 * k, 1);
}

/** Огонёк-уголёк, из которого вылетает жар-птица. */
function ember(c: C, t: number, a: number): void {
  const p = 0.75 + 0.25 * Math.sin(t * 2.3);
  glow(c, 0, 0, 26, PEACH, 0.6 * p * a);
  // свёрнутая птичка: капля с хвостиком
  c.fillStyle = rgba(GOLD, 0.95 * a);
  c.beginPath();
  c.moveTo(0, -10 - p * 2);
  c.quadraticCurveTo(8, -1, 5, 5);
  c.quadraticCurveTo(0, 10, -5, 5);
  c.quadraticCurveTo(-7, -2, 0, -10 - p * 2);
  c.fill();
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.5 + i / 3) % 1;
    dot(c, Math.sin(t * 2 + i * 2) * 5, -10 - u * 20, 1, (1 - u) * 0.8 * a, PEACH);
  }
}

export const ART: Art[] = [
  {
    id: 'joker', world: 0, name: 'Звезда', size: 72, phone: [1, 0], wide: [0.93, 0.02], first: true, dur: 4.2, pose: 0.3,
    sound: () => [0, 0.62, 1.15, 1.6].forEach((s, i) => setTimeout(() => chime([4, 2, 1, 5][i]), s * 1000)),
    draw(c, t, r, o) {
      if (r >= 0) return;
      const tw = 0.7 + 0.3 * Math.sin(t * 1.7);
      if (o.known) joker(c, 0, 0, 8, Math.sin(t) * 0.12, 0.1);
      else spark(c, 0, 0, 6 + 1.5 * tw + 8 * o.nudge, 0.6 * tw + 0.25 + 0.2 * o.nudge, GOLD, 0.2);
      glow(c, 0, 0, 34, GOLD, 0.55 * o.nudge);
    },
    sky(c, r, _s, o) {
      const d = inward(o), floor = o.strip.y1 - 20, L = Math.min(span(o) * 0.8, 380);
      const at = (u: number): [number, number, number] => {
        if (u < 0.12) return [o.x + Math.sin(u * 130) * 2, o.y, 0];
        if (u < 0.72) {
          // три прыжка по краю панели, каждый ниже прежнего
          const v = (u - 0.12) / 0.6, n = v < 0.36 ? 0 : v < 0.7 ? 1 : 2;
          const a = [0, 0.36, 0.7][n], b = [0.36, 0.7, 1][n], w = (v - a) / (b - a);
          const top = n ? floor - (n === 1 ? 74 : 40) * 4 * w * (1 - w) : lerp(o.y, floor, w * w);
          return [o.x + d * L * v, top, v * 9 * d];
        }
        const v = smooth(0.72, 1, u);
        return [lerp(o.x + d * L, o.x, v), lerp(floor, o.y, v) - Math.sin(v * Math.PI) * 26, 9 * d * (1 - v)];
      };
      for (let i = 10; i > 0; i--) {
        const [x, y] = at(Math.max(0, r - i * 0.007));
        dot(c, x, y, 1.6 - i * 0.1, (1 - i / 11) * 0.5, GOLD);
      }
      const [x, y, rot] = at(r);
      const near = r > 0.12 && r < 0.72 ? clamp(1 - (floor - y) / 10) : 0;
      joker(c, x, y, lerp(5, 13, smooth(0, 0.1, r)) * lerp(1, 0.62, smooth(0.86, 1, r)), rot, Math.abs(r - 0.8) < 0.02 ? 0.1 : 1, 1 - near * 0.24);
    },
  },
  {
    id: 'bridge', world: 0, name: 'Мост', size: 84, hit: 56, phone: [0.02, 0.96], wide: [0.5, 1], anchor: 'bridge', dur: 3.4, pose: 0.4,
    sound: () => {
      bridgeLights();
      bridgeRun();
    },
    draw(c, t, r, o) {
      if (!o.spot.spare) return;
      c.fillStyle = 'rgba(255,236,206,0.5)';
      c.fillRect(-34, 13, 68, 1.4);
      for (const x of [-16, 16]) c.fillRect(x - 0.8, -14, 1.6, 34);
      for (let i = 0; i <= 16; i++) {
        const u = i / 16, x = (u - 0.5) * 66;
        const y = Math.abs(x) <= 16 ? 9 - 23 * (x / 16) ** 2 : 12 - 26 * ((33 - Math.abs(x)) / 17) ** 2;
        const on = r < 0 ? 0.55 + 0.25 * Math.sin(t * 1.6 + i * 0.9) : 1;
        dot(c, x, y, 1.2, on, GOLD);
      }
    },
    sky(c, r, _s, o) {
      if (!o.a) return;
      const n = 34;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), x = o.a.x + (u - 0.5) * o.a.w;
        if (x < -20 || x > o.W + 20) continue;
        const k = clamp((r - u * 0.34) / 0.62);
        if (k <= 0 || k >= 1) continue;
        // огни отрываются от вантов и всплывают в небо
        const y = o.a.y + o.a.r * (1 - 1.6 * Math.abs(Math.cos(u * Math.PI * 3))) - smooth(0, 1, k) * o.H * (0.2 + 0.16 * hash(i));
        spark(c, x + Math.sin(k * 5 + i) * 10, y, 5 + 4 * Math.sin(k * Math.PI), Math.sin(k * Math.PI), i % 3 ? GOLD : ROSE);
      }
    },
  },
  {
    id: 'owl', world: 1, name: 'Спящая сова', size: 124, hit: 74, phone: [0.1, 0.9], wide: [0.05, 0.24], edge: true, dur: 4.6, pose: 0.16,
    sound: hoot,
    draw: (c, t, r) => owl(c, t, r),
  },
  {
    id: 'flake', world: 1, name: 'Снежинка', size: 72, phone: [1, 0.04], wide: [0.95, 0.72], dur: 4.4, pose: 0.5,
    sound: () => sprinkle(true, 0.14),
    draw(c, t, r) {
      if (r >= 0 && r < 0.92) return;
      const k = r < 0 ? 1 : (r - 0.92) / 0.08;
      glow(c, 0, 0, 24, '190,216,255', 0.35 * k);
      c.save();
      c.rotate(t * 0.22);
      lace(c, 15 * k, 1, 0.95 * k, 2);
      c.restore();
    },
    sky(c, r, sec, o) {
      const R = Math.min(104, (o.strip.y1 - o.strip.y0) * 0.38, span(o) * 0.3), go = smooth(0, 0.3, r);
      const x = o.x + inward(o) * (R + 14) * go, y = lerp(o.y, clamp(o.y, o.strip.y0 + R + 8, o.strip.y1 - R - 8), go);
      const out = smooth(0.7, 0.86, r);
      c.save();
      c.translate(x, y);
      glow(c, 0, 0, R * 1.3 * go, '170,200,255', 0.4 * (1 - out));
      c.rotate(sec * 0.22 + go * 0.5);
      if (out < 1) lace(c, lerp(15, R, go), lerp(0.45, 1, smooth(0.08, 0.55, r)), 1 - out, 5);
      c.restore();
      // кружево рассыпается мелким снегом
      if (r > 0.68) for (let i = 0; i < 46; i++) {
        const a = (i * Math.PI) / 3 + sec * 0.1, q = Math.sqrt(hash(i)) * R, k = (r - 0.68) / 0.32;
        dot(c, x + Math.cos(a) * q + Math.sin(k * 5 + i) * 6, y + Math.sin(a) * q + k * k * 90, 1.5, Math.sin(k * Math.PI) * 0.9, '222,236,255');
      }
    },
  },
  {
    id: 'lamp', world: 2, name: 'Фонарь с лошадками', size: 124, hit: 64, phone: [1, 0.1], wide: [0.94, 0.06], dur: 6, pose: 0.5,
    sound: () => dombra(1),
    draw(c, t, r, o) {
      const on = r < 0 ? 0 : smooth(0, 0.08, r) * (1 - smooth(0.88, 1, r));
      lamp(c, t, Math.max(o.known ? 0.42 : 0.1, on), Math.sin(t * 1.1) * 0.035 + (r < 0 ? 0 : Math.sin(r * 34) * 0.16 * (1 - r)));
    },
    sky(c, r, sec, o) {
      // тени лошадей бегут по небу вокруг фонаря
      const a = smooth(0.06, 0.2, r) * (1 - smooth(0.8, 1, r));
      const mx = (o.strip.x0 + o.strip.x1) / 2, my = lerp(o.strip.y0, o.strip.y1, 0.62), rx = span(o) * 0.56;
      for (let i = 0; i < 4; i++) {
        const u = (((sec * 0.16 + i / 4) % 1) + 1) % 1, x = mx + (u * 2 - 1) * rx;
        const y = my - Math.sin(u * Math.PI) * 34 + Math.sin(sec * 8 + i * 2) * 4;
        horse(c, x, y, 1.45, 1, GOLD, 0.42 * a * Math.sin(u * Math.PI));
      }
    },
  },
  {
    id: 'firebird', world: 2, name: 'Искра', size: 80, phone: [0, 0.94], wide: [0.14, 0.7], dur: 5.2, pose: 0.42,
    sound: () => {
      tink();
      setTimeout(() => sprinkle(true, 0.12), 400);
    },
    draw(c, t, r) {
      ember(c, t, r < 0 ? 1 : r > 0.9 ? (r - 0.9) * 10 : 0);
    },
    sky(c, r, sec, o) {
      const u = smooth(0.04, 0.96, r);
      const at = (v: number) => loop(o, v, 1, -190);
      const [x, y] = at(u), [x2] = at(Math.min(1, u + 0.01));
      const dir = Math.abs(x2 - x) < 0.05 ? inward(o) : Math.sign(x2 - x);
      const k = Math.sin(clamp(r * 1.02) * Math.PI) ** 0.5;
      for (let i = 1; i < 26; i++) {
        const v = u - i * 0.012;
        if (v <= 0) break;
        const [tx, ty] = at(v);
        dot(c, tx + Math.sin(i * 7) * 7, ty + i * 0.9 + Math.cos(i * 5) * 7, 1.3, (1 - i / 26) * 0.6 * k, i % 2 ? GOLD : ROSE);
      }
      firebird(c, x, y, 0.25 + 0.75 * k, Math.sin(sec * 7) * 0.75 + 0.35, dir, Math.min(1, k * 1.4), sec);
    },
  },
  {
    id: 'moon', world: 3, name: 'Луна', size: 48, hit: 84, phone: [0.8, 0], wide: [0.8, 0], anchor: 'moon', dur: 4.4, pose: 0.42,
    sound: () => {
      chime(0);
      setTimeout(() => chime(3), 1900);
    },
    draw() {},
    sky(c, r, sec, o) {
      if (!o.a) return;
      const { x, y, r: R } = o.a;
      const a = smooth(0, 0.12, r) * (1 - smooth(0.84, 1, r));
      const open = smooth(0.12, 0.2, r) * (1 - smooth(0.78, 0.86, r));
      const wink = smooth(0.42, 0.47, r) * (1 - smooth(0.56, 0.61, r));
      glow(c, x, y, R * 1.9, GOLD, 0.35 * a);
      c.save();
      c.translate(x, y - R * 0.12);
      c.rotate(-0.1 + wink * 0.12);
      c.lineCap = 'round';
      c.strokeStyle = c.fillStyle = rgba('84,74,112', 0.9 * a);
      c.lineWidth = Math.max(1.8, R * 0.05);
      for (const s of [-1, 1]) {
        const k = s > 0 ? open * (1 - wink) : open;
        c.beginPath();
        if (k > 0.15) {
          c.ellipse(s * R * 0.33, -R * 0.12, R * 0.085, R * 0.15 * k, 0, 0, TAU);
          c.fill();
        } else {
          c.arc(s * R * 0.33, -R * 0.16, R * 0.13, 0.3, Math.PI - 0.3);
          c.stroke();
        }
      }
      c.beginPath();
      c.arc(0, R * 0.08, R * (0.2 + 0.08 * open), 0.35, Math.PI - 0.35);
      c.stroke();
      c.fillStyle = rgba('240,130,150', 0.3 * a);
      for (const s of [-1, 1]) {
        c.beginPath();
        c.ellipse(s * R * 0.55, R * 0.1, R * 0.13, R * 0.08, 0, 0, TAU);
        c.fill();
      }
      c.restore();
      // подмигнула: из глаза вылетели искры
      if (r > 0.45 && r < 0.75) for (let i = 0; i < 5; i++) {
        const k = (r - 0.45) / 0.3, an = -0.9 + i * 0.35;
        spark(c, x + R * 0.4 + Math.cos(an) * k * R * 1.1, y - R * 0.3 + Math.sin(an) * k * R * 1.1, 6, Math.sin(k * Math.PI), i % 2 ? GOLD : LILAC, sec);
      }
    },
  },
  {
    id: 'plane', world: 3, name: 'Бумажный самолётик', size: 76, phone: [0, 0.03], wide: [0.1, 0.14], dur: 4.6, pose: 0.4,
    sound: () => sprinkle(false, 0.13),
    draw(c, t, r) {
      if (r < 0) plane(c, Math.sin(t * 0.8) * 3, Math.sin(t * 1.3) * 3, -0.28 + Math.sin(t * 1.3 + 1) * 0.09, 0.8, 1);
    },
    sky(c, r, _s, o) {
      const u = smooth(0, 1, r), at = (v: number) => loop(o, v, 3, 170);
      c.fillStyle = 'rgba(250,244,255,0.75)';
      for (let i = 3; i < 34; i++) {
        const v = u - i * 0.013;
        if (v <= 0) break;
        const [x, y] = at(v);
        c.globalAlpha = 1 - i / 34;
        c.beginPath();
        c.arc(x, y, 1.3, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
      const [x, y] = at(u), [px, py] = at(Math.max(0, u - 0.006)), [nx, ny] = at(Math.min(1, u + 0.006));
      const e = Math.min(1, r * 8, (1 - r) * 8);
      const rot = Math.atan2(ny - py, nx - px);
      plane(c, x, y, lerp(-0.28, rot, e), 0.8 + 0.2 * e, Math.cos(rot) < 0 && e > 0.5 ? -1 : 1);
    },
  },
  {
    id: 'pike', world: 4, name: 'Щука', size: 132, hit: 76, phone: [0.08, 0.96], wide: [0.05, 0.82], edge: true, dur: 5.4, pose: 0.3,
    sound: () => {
      drip();
      setTimeout(drip, 260);
      setTimeout(drip, 620);
    },
    draw(c, t, r) {
      if (r >= 0 && r < 0.8) return;
      const back = r < 0 ? 1 : smooth(0.8, 0.98, r);
      pike(c, 36 - (1 - back) * 110 + Math.sin(t * 0.7) * 3, Math.sin(t * 0.9) * 2, 0.95, t * 1.6, r > 0.94 && r < 0.99 ? 1 : 0);
    },
    sky(c, r, sec, o) {
      if (r >= 0.8) return;
      const go = smooth(0.12, 0.78, r), k = 0.95 + 0.3 * Math.sin(go * Math.PI);
      const x = o.x + 36 + go * (o.W + 320), y = o.y - Math.sin(go * Math.PI) * Math.min(110, (o.strip.y1 - o.strip.y0) * 0.4);
      const wink = smooth(0.02, 0.05, r) * (1 - smooth(0.09, 0.12, r));
      for (let i = 0; i < 16; i++) {
        const u = go - i * 0.03;
        if (u <= 0.02) break;
        dot(c, o.x + u * (o.W + 320) - 60 + hash(i) * 30, y + 14 - hash(i + 5) * 34 - i * 1.6, 1.8 + hash(i + 2) * 2, (1 - i / 16) * 0.6, '190,255,236');
      }
      pike(c, x, y, k, sec * 9, wink);
    },
  },
  {
    id: 'bubble', world: 4, name: 'Пузырь со звездой', size: 84, phone: [1, 0.92], wide: [0.95, 0.5], dur: 4.8, pose: 0.4,
    sound: () => {
      drip();
      setTimeout(() => chime(6), 700);
      setTimeout(() => chime(3), 1500);
    },
    draw(c, t, r) {
      const bob = Math.sin(t * 1.2) * 3;
      c.translate(0, bob);
      if (r < 0) bubble(c, 24, t, 1);
      else if (r < 0.06) bubble(c, 24 * (1 + r * 4), t, 1);
      else if (r > 0.78) bubble(c, 24 * smooth(0.78, 0.98, r), t, smooth(0.9, 1, r));
      if (r > 0.06 && r < 0.2) {
        const k = (r - 0.06) / 0.14;
        c.strokeStyle = rgba(MINT, 1 - k);
        c.lineWidth = 2;
        for (let i = 0; i < 9; i++) {
          c.beginPath();
          c.arc(0, 0, 25 + k * 14, (i / 9) * TAU, (i / 9) * TAU + 0.3);
          c.stroke();
        }
      }
    },
    sky(c, r, sec, o) {
      if (r < 0.06) return;
      const u = smooth(0.06, 0.8, r), a = 1 - smooth(0.8, 0.95, r);
      const y = lerp(o.y, o.strip.y0 + 6, u), x = o.x + inward(o) * u * Math.min(120, span(o) * 0.24) + Math.sin(u * 9) * 16;
      for (let i = 1; i < 12; i++) {
        const v = Math.max(0, u - i * 0.03);
        dot(c, o.x + inward(o) * v * Math.min(120, span(o) * 0.24) + Math.sin(v * 9) * 16 + Math.sin(i * 3) * 8, lerp(o.y, o.strip.y0 + 6, v), 1.8, (1 - i / 12) * 0.6 * a, MINT);
      }
      glow(c, x, y, 46 + 40 * smooth(0.6, 0.85, r), GOLD, 0.6 * a);
      c.save();
      c.translate(x, y);
      c.rotate(sec * 1.4);
      c.fillStyle = rgba(GOLD, a);
      star5(c, 13);
      c.fill();
      c.restore();
    },
  },
  {
    id: 'swan', world: 5, name: 'Созвездие лебедя', size: 116, hit: 80, phone: [0.98, 0.06], wide: [0.62, 0.02], dur: 5.6, pose: 0.4,
    sound: () => {
      chord();
      setTimeout(() => chime(5), 1300);
    },
    draw(c, t, r, o) {
      const d = inward(o.spot) > 0 ? -1 : 1;
      if (r < 0) swan(c, 0, 0, 0.9, d, o.known ? 1 : 0, 0, 0, 0.6 + 0.25 * Math.sin(t * 1.4));
      else if (r > 0.9) swan(c, 0, 0, 0.9, d, 1, 0, 0, (r - 0.9) * 8);
    },
    sky(c, r, sec, o) {
      const go = smooth(0.22, 0.9, r), [x, y] = loop(o, go, 1, 120), [x2] = loop(o, Math.min(1, go + 0.01), 1, 120);
      const side = Math.abs(x2 - x) < 0.05 ? inward(o) : Math.sign(x2 - x);
      const fly = smooth(0.2, 0.32, r) * (1 - smooth(0.82, 0.92, r));
      const a = 1 - smooth(0.92, 1, r);
      for (let i = 1; i < 16; i++) {
        const v = go - i * 0.016;
        if (v <= 0) break;
        const [tx, ty] = loop(o, v, 1, 120);
        dot(c, tx, ty + 10 + Math.sin(i * 4) * 6, 1.2, (1 - i / 16) * 0.6 * fly, LILAC);
      }
      swan(c, x, y, 0.9 + 0.15 * fly, -side, smooth(0, 0.2, r), fly, (Math.sin(sec * 5.4) * 0.8 + 0.2) * fly, a);
    },
  },
  {
    id: 'comet', world: 5, name: 'Маленькая комета', size: 80, phone: [0, 0.08], wide: [0.08, 0.14], dur: 4.6, pose: 0.45,
    sound: () => [0, 1, 2, 3, 4, 5, 6].forEach((n) => setTimeout(() => chime(n), n * 190)),
    draw(c, t, r, o) {
      if (r >= 0) return;
      const d = inward(o.spot);
      const tail: [number, number][] = [];
      for (let i = 1; i < 10; i++) tail.push([-d * i * 3.2, -i * 2.2 + Math.sin(t * 2.4 - i * 0.5) * i * 0.25]);
      comet(c, 0, 0, tail, 0.62);
    },
    sky(c, r, _s, o) {
      const u = smooth(0, 1, r), tail: [number, number][] = [];
      for (let i = 1; i < 48; i++) {
        const v = u - i * 0.0065;
        if (v <= 0) break;
        tail.push(loop(o, v, 4, 150));
      }
      const [x, y] = loop(o, u, 4, 150);
      comet(c, x, y, tail, 0.62 + 0.5 * Math.sin(r * Math.PI));
    },
  },
];
