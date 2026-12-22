// Палитры шести миров. Смешивание в OKLab: между холодным верхом и тёплым горизонтом
// стоит фиолетово-розовая ступень, поэтому середина неба не уходит в серый.
// Между мирами цвета идут по OKLCh, по короткой дуге тона: насыщенность не проваливается.

export type Lab = [number, number, number];
export type RGB = [number, number, number];

export interface Pal {
  top: Lab;
  mid: Lab;
  trans: Lab;
  hor: Lab;
  accent: Lab;
}

const hexRgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGam = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.max(c, 0) ** (1 / 2.4) - 0.055);

export function rgbToLab([r0, g0, b0]: RGB): Lab {
  const r = toLin(r0), g = toLin(g0), b = toLin(b0);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function labToRgb([L, a, b]: Lab): RGB {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const c = (v: number) => Math.min(1, Math.max(0, toGam(v)));
  return [
    c(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    c(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    c(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

export const hexLab = (h: string): Lab => rgbToLab(hexRgb(h));

export function mixLab(a: Lab, b: Lab, t: number): Lab {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Смешивание по OKLCh: светлота и насыщенность линейно, тон по короткой дуге. */
export function mixLch(a: Lab, b: Lab, t: number): Lab {
  const ca = Math.hypot(a[1], a[2]), cb = Math.hypot(b[1], b[2]);
  const ha = Math.atan2(a[2], a[1]), hb = Math.atan2(b[2], b[1]);
  let dh = hb - ha;
  if (dh > Math.PI) dh -= 2 * Math.PI;
  if (dh < -Math.PI) dh += 2 * Math.PI;
  // у почти серого цвета тон случаен: берём тон второго
  const h = ca < 0.02 ? hb : cb < 0.02 ? ha : ha + dh * t;
  const c = ca + (cb - ca) * t;
  return [a[0] + (b[0] - a[0]) * t, c * Math.cos(h), c * Math.sin(h)];
}

export function css(c: Lab, alpha = 1): string {
  const [r, g, b] = labToRgb(c);
  return `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${alpha})`;
}

const P = (top: string, mid: string, trans: string, hor: string, accent: string): Pal => ({
  top: hexLab(top), mid: hexLab(mid), trans: hexLab(trans), hor: hexLab(hor), accent: hexLab(accent),
});

/** Шесть миров по ТЗ, в порядке созвездий. */
export const WORLD_PAL: Pal[] = [
  P('#0B1E4B', '#3A2C7A', '#B0478F', '#FF8A5C', '#FFE45C'),
  P('#0A1838', '#1E2F6B', '#6A4A9C', '#E88BA0', '#FFB65C'),
  P('#120F33', '#3B1F5E', '#8E3563', '#F2784B', '#FFD08A'),
  P('#060A24', '#16205A', '#3C2F8F', '#7A5BC7', '#8CFFD2'),
  P('#02122B', '#05324F', '#0A6A7D', '#2FC4B2', '#B8FFF1'),
  P('#101A52', '#4A3A9E', '#E0709A', '#FFC58F', '#FFF1C9'),
];

/** Заставка: закат ещё светлый. */
const PRE = P('#1B3270', '#5A3F94', '#D0609A', '#FFA070', '#FFE45C');
/** Рассвет финала. */
const DAWN = P('#22357E', '#6A5BB8', '#F08AA8', '#FFD2A6', '#FFF1C9');

// Ключи совпадают со шкалой sky.t в scene.ts: 0 заставка, 1..5 миры, 6 рассвет.
const KEYS: [number, Pal][] = [
  [0, PRE],
  [1, WORLD_PAL[0]],
  [2, WORLD_PAL[1]],
  [3, WORLD_PAL[2]],
  [4, WORLD_PAL[3]],
  [4.5, WORLD_PAL[4]],
  [5, WORLD_PAL[5]],
  [6, DAWN],
];

/** Глубокая ночь для шкалы «когда просыпаешься» (q02). */
const NIGHT = P('#040820', '#0C1646', '#1E2A66', '#3A3F7E', '#CFD8FF');

/**
 * Временные влияния на всё небо.
 * day: 0 рассвет, 0.5 как есть, 1 полночь; dayK: насколько сильно.
 * tint: цвет из q04, остаётся до конца анкеты; tintK: сила сияния.
 */
export const skyMod = { day: 0.5, dayK: 0, tint: [0.8, 0, 0] as Lab, tintK: 0 };

const mixPal = (a: Pal, b: Pal, e: number): Pal => ({
  top: mixLch(a.top, b.top, e),
  mid: mixLch(a.mid, b.mid, e),
  trans: mixLch(a.trans, b.trans, e),
  hor: mixLch(a.hor, b.hor, e),
  accent: mixLch(a.accent, b.accent, e),
});

export function paletteAt(t: number): Pal {
  const base = basePalette(t);
  if (skyMod.dayK < 0.002) return base;
  const d = skyMod.day;
  const to = d < 0.5 ? mixPal(DAWN, base, d * 2) : mixPal(base, NIGHT, (d - 0.5) * 2);
  return mixPal(base, to, skyMod.dayK);
}

function basePalette(t: number): Pal {
  if (t <= KEYS[0][0]) return KEYS[0][1];
  for (let i = 1; i < KEYS.length; i++) {
    const [tb, b] = KEYS[i];
    if (t <= tb) {
      const [ta, a] = KEYS[i - 1];
      const f = (t - ta) / (tb - ta);
      return mixPal(a, b, f * f * (3 - 2 * f));
    }
  }
  return KEYS[KEYS.length - 1][1];
}

/** Номер мира (0..5) для шкалы sky.t. */
export function worldAt(t: number): number {
  if (t < 1.5) return 0;
  if (t < 2.5) return 1;
  if (t < 3.5) return 2;
  if (t < 4.25) return 3;
  if (t < 4.75) return 4;
  return 5;
}
