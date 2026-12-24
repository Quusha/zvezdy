// Двенадцать секретов, по два в каждом мире. Секрет это настоящая кнопка в свободной полосе неба:
// до него можно дотянуться пальцем на любом экране, с клавиатуры и без трёхмерного неба.
// Найденное хранится только в этом браузере (z42:secrets) и на сервер не уходит.

import { haptic, motion, onFrame, quality } from '../motion';
import { calm } from '../world';
import { storage } from '../store';
import { ART, type Art, type Spot } from './art';

const KEY = 'z42:secrets';
const IDS = ART.map((a) => a.id);

/** Найденные секреты; всё незнакомое в хранилище отбрасывается. */
export function found(): string[] {
  const raw = storage.get<unknown>(KEY, []);
  return Array.isArray(raw) ? IDS.filter((id) => raw.includes(id)) : [];
}

interface Live { art: Art; btn: HTMLButtonElement; cv: HTMLCanvasElement; c: CanvasRenderingContext2D; k: number; x: number; y: number; at: number; set: boolean }

let where: () => number = () => -1;
let hint: () => boolean = () => false;
let anchor: (n: 'moon' | 'bridge') => { x: number; y: number; r: number; w: number } | null = () => null;
/** номера найденных: мир = n >> 1, место в мире = n & 1 */
let changed: (list: number[]) => void = () => {};
let box: HTMLElement;
let toast: HTMLElement;
let sky: HTMLCanvasElement | null = null;
let skyC: CanvasRenderingContext2D;
let W = 0, H = 0, DPR = 1;
let lives: Live[] = [];
let world = -1;
let mine = new Set<string>();
let layoutIn = 0;
let toastTimer = 0;
/** полоса неба, свободная от шапки и панели */
const strip = { x0: 0, x1: 0, y0: 0, y1: 0 };
/** левый и верхний край панели без прокрутки */
const panel = { x: 0, y: 0 };

/** На запасном небе телефона мост целиком за панелью: вместо него маленький мост из огней. */
const spare = (art: Art) => art.id === 'bridge' && quality.tier === 0 && strip.x1 === W;
const anchorOf = (l: Live) => (!l.art.anchor ? null : spare(l.art) ? { x: l.x, y: l.y, r: 15, w: 66 } : anchor(l.art.anchor));

const reacting = (l: Live) => l.at >= 0;

export function initSecrets(o: {
  /** мир, секреты которого сейчас можно показать, или -1 */
  where: () => number;
  /** пора ли едва заметно подсказать первый секрет */
  hint: () => boolean;
  anchor: typeof anchor;
  changed: typeof changed;
}): void {
  ({ where, hint, anchor, changed } = o);
  mine = new Set(found());
  box = document.createElement('div');
  box.className = 'secrets';
  toast = document.createElement('p');
  toast.className = 'toast';
  toast.setAttribute('role', 'status');
  document.body.append(box, toast);
  const resize = () => {
    W = innerWidth;
    H = innerHeight;
    DPR = Math.min(devicePixelRatio || 1, 2);
    layoutIn = 0;
    if (sky) sizeSky();
  };
  resize();
  addEventListener('resize', resize);
  tell();
  onFrame(frame);
}

const tell = () => changed(IDS.flatMap((id, n) => (mine.has(id) ? [n] : [])));

function sizeSky(): void {
  sky!.width = Math.round(W * DPR);
  sky!.height = Math.round(H * DPR);
}

function measure(): void {
  const st = document.getElementById('stage')!.getBoundingClientRect();
  const top = document.getElementById('top')!.getBoundingClientRect();
  const wide = st.left > W * 0.4;
  panel.x = st.left;
  panel.y = st.top + scrollY;
  strip.x0 = 0;
  strip.x1 = wide ? st.left : W;
  // координаты без прокрутки: небо стоит, а панель наезжает сверху
  strip.y0 = Math.max(76, top.bottom + scrollY);
  strip.y1 = wide ? H * 0.82 : Math.max(strip.y0 + 120, st.top + scrollY);
}

function build(w: number): void {
  lives.forEach((l) => l.btn.remove());
  lives = [];
  world = w;
  if (w < 0) return;
  measure();
  for (const art of ART.filter((a) => a.world === w)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'secret quiet' + (art.anchor ? ' anchored' : '');
    btn.dataset.secret = art.id;
    btn.setAttribute('aria-label', art.name);
    const cv = document.createElement('canvas');
    cv.width = cv.height = Math.round(art.size * DPR);
    cv.style.width = cv.style.height = art.size + 'px';
    btn.style.width = btn.style.height = Math.max(48, art.hit ?? art.size * 0.7) + 'px';
    btn.append(cv);
    const l: Live = { art, btn, cv, c: cv.getContext('2d')!, k: 0, x: 0, y: 0, at: -1, set: false };
    btn.onclick = () => open(l);
    box.append(btn);
    lives.push(l);
  }
}

/** Мост нажимают прямо на холсте мира: кнопка у него только для клавиатуры. */
export function openSecret(id: string): boolean {
  const l = lives.find((v) => v.art.id === id);
  return !!l && open(l);
}

function open(l: Live): boolean {
  if (reacting(l) || where() !== world) return false;
  l.at = 0;
  l.art.sound();
  haptic(12);
  if (mine.has(l.art.id)) return true;
  mine.add(l.art.id);
  storage.set(KEY, IDS.filter((id) => mine.has(id)));
  tell();
  toast.style.left = (strip.x0 + strip.x1) / 2 + 'px';
  toast.textContent = 'Ты нашла секрет';
  toast.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.remove('on');
    toastTimer = window.setTimeout(() => (toast.textContent = ''), 500);
  }, 2600);
  return true;
}

function place(l: Live, dt: number): void {
  let x: number, y: number;
  const free = spare(l.art);
  if (l.art.anchor) l.btn.classList.toggle('free', free);
  if (l.art.anchor && !free) {
    const a = anchor(l.art.anchor);
    // луна может зайти за панель: кнопка держится на той части, что видна
    x = a?.x ?? 0;
    y = a?.y ?? 0;
    if (a && x > panel.x - 10) y = Math.min(y, panel.y - l.btn.offsetHeight / 2);
    // видно слишком мало или мир сменился: секрета пока нет
    const gone = !a || y < a.y - a.r * 0.95 || x > W;
    if (l.btn.hidden !== gone) l.btn.hidden = gone;
    if (gone) return;
  } else {
    const wide = strip.x1 < W;
    const [fx, fy] = wide ? l.art.wide : l.art.phone;
    const m = l.art.edge ? 0 : Math.max(26, l.art.size * 0.36);
    x = strip.x0 + m + (strip.x1 - strip.x0 - m * 2) * fx;
    y = strip.y0 + 22 + (strip.y1 - strip.y0 - 54) * fy;
  }
  const f = l.set ? 1 - Math.exp(-dt * 8) : 1;
  if (free) l.btn.hidden = false;
  l.x += (x - l.x) * f;
  l.y += (y - l.y) * f;
  l.set = true;
  l.btn.style.transform = `translate(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px) translate(-50%, -50%)`;
}

function frame(t: number, dt: number): void {
  const w = where();
  if (w !== world) {
    // прежние секреты гаснут, новые появляются, когда мир на месте
    lives.forEach((l) => (l.k = Math.max(0, l.k - dt * 3)));
    if (lives.every((l) => l.k <= 0)) build(w);
  } else if (w >= 0) lives.forEach((l) => (l.k = Math.min(1, l.k + dt * 0.9)));
  if (!lives.length) {
    if (sky) {
      sky.remove();
      sky = null;
    }
    return;
  }
  if ((layoutIn -= dt) <= 0) {
    layoutIn = 0.3;
    measure();
  }
  const still = motion.reduced;
  const busy = lives.some((l) => reacting(l) && l.art.sky);
  if (busy && !sky) {
    sky = document.createElement('canvas');
    sky.className = 'secret-sky';
    sky.setAttribute('aria-hidden', 'true');
    document.body.append(sky);
    skyC = sky.getContext('2d')!;
    sizeSky();
  } else if (!busy && sky) {
    sky.remove();
    sky = null;
  }
  if (sky) {
    skyC.setTransform(DPR, 0, 0, DPR, 0, 0);
    skyC.clearRect(0, 0, W, H);
  }
  // подсказка: редкое дыхание света, раз в четыре секунды, и только пока ничего не найдено
  const nudge = !still && !mine.size && hint() ? Math.pow(Math.max(0, Math.sin((t * Math.PI) / 2)), 6) : 0;
  for (const l of lives) {
    place(l, dt);
    if (reacting(l)) {
      l.at += dt;
      if (l.at >= l.art.dur) l.at = -1;
    }
    const r = reacting(l) ? l.at / l.art.dur : -1;
    // без движения: одна поза, которая мягко проступает и гаснет
    const pose = r >= 0 && still ? (l.art.pose ?? 0.5) : r;
    const fade = r < 0 ? 1 : still ? Math.min(1, r * 5, (1 - r) * 5) : 1;
    const s = l.art.size;
    const spot: Spot = { x: l.x, y: l.y, s, W, H, strip, a: anchorOf(l), spare: spare(l.art) };
    const { c } = l;
    c.setTransform(DPR, 0, 0, DPR, (s / 2) * DPR, (s / 2) * DPR);
    c.clearRect(-s / 2, -s / 2, s, s);
    c.globalAlpha = l.k * (1 - 0.6 * calm.k);
    l.art.draw(c, still ? 1.3 : t, pose, { spot, known: mine.has(l.art.id), nudge: l.art.first ? nudge : 0 });
    if (r >= 0 && l.art.sky && sky) {
      skyC.save();
      skyC.globalAlpha = l.k * fade;
      l.art.sky(skyC, pose, still ? 1.3 : l.at, spot);
      skyC.restore();
    }
  }
}
